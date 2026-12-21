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

export async function getLLMOutput(
  userContent: UserMessageContent,
  onDelta: (delta: LLMStreamDelta) => void,
): Promise<void> {
  const gate = await apiServer.agentGate();
  const token = gate.data?.token;
  if (!token) throw new Error('没有拿到对话门牌');
  let sseError: unknown;
  let gotDelta = false;
  const { stream } = await apiServer.agentChat({
    body: { content: userContent },
    headers: { 'X-Agent-Gate': token },
    bodySerializer: (body) => JSON.stringify(body),
    sseMaxRetryAttempts: 1,
    onSseError: (error) => {
      sseError = error;
    },
  });
  for await (const event of stream) {
    if (event === '[DONE]') continue;
    const chunk = event as { choices?: Array<{ delta?: LLMStreamDelta }> };
    const delta = chunk.choices?.[0]?.delta;
    if (!delta) continue;
    gotDelta = true;
    onDelta(delta);
  }
  if (sseError) throw sseError instanceof Error ? sseError : new Error(String(sseError));
  if (!gotDelta) throw new Error('没有收到模型回复');
}

/** 流式正文（不含思考；豆包等模型的思考在 {@link deltaToReasoning}） */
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

/** 流式思考片段（如豆包 `reasoning_content`） */
export function deltaToReasoning(delta: LLMStreamDelta): string {
  return typeof delta.reasoning_content === 'string' ? delta.reasoning_content : '';
}

/** 仅正文，用于拼接助手回复（与思考过程分离） */
export function deltaToText(delta: LLMStreamDelta): string {
  return deltaToContent(delta);
}
