import { OpenApiApiServer } from '@packages/openapi';
import type { AgentChatRequest } from '@packages/openapi/api-server-gen-types';

export type LLMStreamDelta = {
  content?: string | null | Array<{ text?: string }>;
  refusal?: string | null;
  reasoning_content?: string;
};

/** 与 OpenAI 兼容的多模态 user content（字符串或 text + image_url 片段） */
export type UserMessageContent = AgentChatRequest['content'];

const apiServer = OpenApiApiServer({
  BASE: import.meta.env.VITE_API_SERVER_BASE?.trim() || 'https://api-server.promise-zb.workers.dev',
  errorHandling: { reporter: () => {}, debounceMs: 200 },
});

let gateCache: { token: string; expiresAt: number } | null = null;

function apiMessage(result: unknown): string | undefined {
  const body = result as {
    data?: { message?: unknown };
    error?: { message?: unknown };
    response?: { data?: { message?: unknown } };
  };
  const message = body.data?.message ?? body.error?.message ?? body.response?.data?.message;
  return typeof message === 'string' && message.trim() ? message : undefined;
}

async function agentGateToken(): Promise<string> {
  const now = Date.now();
  if (gateCache && gateCache.expiresAt - now > 10_000) return gateCache.token;
  const gate = await apiServer.agentGate();
  const token = gate.data?.token;
  if (!token) throw new Error(apiMessage(gate) || '没有拿到对话门牌');
  const expiresAt = gate.data?.expiresAt ? Date.parse(gate.data.expiresAt) : now + 5 * 60_000;
  gateCache = { token, expiresAt: Number.isFinite(expiresAt) ? expiresAt : now + 5 * 60_000 };
  return token;
}

export async function getLLMOutput(
  userContent: UserMessageContent,
  onDelta: (delta: LLMStreamDelta) => void,
): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await agentGateToken();
    let sseError: unknown;
    let gotResponse = false;
    try {
      const { stream } = await apiServer.agentChat({
        body: { content: userContent },
        headers: { 'X-Agent-Gate': token },
        bodySerializer: (body) => JSON.stringify(body),
        sseMaxRetryAttempts: 1,
        // 生成类型没列出 fetch，但 SSE 运行时会把它传给 createSseClient。
        fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
          const response = await fetch(input, init);
          if (response.ok) return response;
          const text = await response.text();
          let message = '';
          try {
            const body = JSON.parse(text) as { message?: unknown };
            if (typeof body.message === 'string') message = body.message;
          } catch {
            /* 非 JSON 时退回原文 */
          }
          throw new Error(message || text.trim() || `HTTP ${response.status}`);
        },
        onSseError: (error) => {
          sseError = error;
        },
      } as Parameters<typeof apiServer.agentChat>[0]);
      for await (const event of stream) {
        if (event === '[DONE]') continue;
        const chunk = event as { choices?: Array<{ delta?: LLMStreamDelta; finish_reason?: string | null }> };
        const choice = chunk.choices?.[0];
        const delta = choice?.delta;
        if (delta) {
          onDelta(delta);
          if (deltaToContent(delta) || deltaToReasoning(delta)) gotResponse = true;
        }
        if (choice?.finish_reason) gotResponse = true;
      }
    } catch (error) {
      sseError ??= error;
    }
    if (sseError) {
      const err = sseError instanceof Error ? sseError : new Error(String(sseError));
      if (attempt === 0 && /invalid agent gate|\b403\b/i.test(err.message)) {
        gateCache = null;
        continue;
      }
      throw err;
    }
    if (!gotResponse) throw new Error('没有收到模型回复');
    return;
  }
}

/** 流式正文（不含思考；Grok 等模型的思考在 {@link deltaToReasoning}） */
export function deltaToContent(delta: LLMStreamDelta): string {
  if (delta.refusal) {
    return typeof delta.refusal === 'string' ? delta.refusal : '';
  }
  const c = delta.content;
  if (typeof c === 'string') {
    return c;
  }
  if (Array.isArray(c)) {
    return c
      .map((part) => {
        if (typeof part === 'object' && part !== null && 'text' in part) {
          return String(part.text ?? '');
        }
        return '';
      })
      .join('');
  }
  return '';
}

/** 流式思考片段（如 Grok `reasoning_content`） */
export function deltaToReasoning(delta: LLMStreamDelta): string {
  return typeof delta.reasoning_content === 'string' ? delta.reasoning_content : '';
}
