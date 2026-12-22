/** Agent 对话代理。API Key 只从服务端环境变量读取。工作台是公开页，所以校验来源、门牌并按 IP 限流。 */
import { Hono, type Context } from 'hono';
import { getRuntimeName, readServerEnv } from '../core/env.ts';
import { jsonBad } from '../core/http.ts';
import { agentAllowedOrigin } from '../core/origin.ts';
import { currentRequestScope } from '../core/runtime-env.ts';
import { clientIp as proxyClientIp } from '../visit/ip.ts';
import { agentGateValid, issueAgentGate } from './gate.ts';

// 官方当前入口是 api.grok.com；api.x.ai 仍可用，但默认主机已经切到这里。
const GROK_URL = 'https://api.grok.com/v1/chat/completions';
const GROK_MODEL = 'grok-4.7';
const GROK_SYSTEM = '你是 AI 工作台里的助手。用用户使用的语言回答，内容准确、直接。';
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 30;
const MAX_BODY_BYTES = 2_000_000;
const hits = new Map<string, number[]>();

export const agentRoutes = new Hono();

agentRoutes.get('/agent/gate', async (c) => {
  const origin = c.req.header('Origin') ?? '';
  if (!agentAllowedOrigin(origin)) return c.json({ error: 'forbidden', message: 'Origin is not allowed' }, 403);
  const ip = agentClientIp(c);
  if (!ip) return c.json({ error: 'bad_request', message: 'Client IP unavailable' }, 400);
  const limited = await rejectIfLimited(c, ip);
  if (limited) return limited;
  const gate = await issueAgentGate(ip);
  if (!gate) return c.json({ error: 'not_configured', message: 'XAI_API_KEY is not set' }, 503);
  return c.json(gate);
});

agentRoutes.post('/agent/chat', async (c) => {
  const origin = c.req.header('Origin') ?? '';
  if (!agentAllowedOrigin(origin)) return c.json({ error: 'forbidden', message: 'Origin is not allowed' }, 403);

  const ip = agentClientIp(c);
  if (!ip) return c.json({ error: 'bad_request', message: 'Client IP unavailable' }, 400);
  const limited = await rejectIfLimited(c, ip);
  if (limited) return limited;

  const gate = c.req.header('X-Agent-Gate') ?? '';
  if (!(await agentGateValid(gate, ip))) return c.json({ error: 'forbidden', message: 'Invalid agent gate' }, 403);

  const apiKey = readServerEnv('XAI_API_KEY');
  if (!apiKey) return c.json({ error: 'not_configured', message: 'XAI_API_KEY is not set' }, 503);

  const declared = Number(c.req.header('content-length') ?? '');
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return c.json({ error: 'payload_too_large', message: 'Request body is too large' }, 413);
  }
  const raw = await readBodyUpTo(c.req.raw, MAX_BODY_BYTES);
  if (raw === null) {
    return c.json({ error: 'payload_too_large', message: 'Request body is too large' }, 413);
  }
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonBad(c, 400, 'Request body must be a JSON object');
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonBad(c, 400, 'Request body must be JSON');
  }
  if (!isUserContent(body.content)) return jsonBad(c, 400, 'Body must include content');

  let upstream: Response;
  try {
    upstream = await fetch(GROK_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: GROK_MODEL,
        messages: [
          { role: 'system', content: GROK_SYSTEM },
          { role: 'user', content: body.content },
        ],
        stream: true,
      }),
    });
  } catch (error) {
    return c.json(
      { error: 'upstream_error', message: error instanceof Error ? error.message : 'grok request failed' },
      503,
    );
  }

  if (!upstream.ok || !upstream.body) {
    const detail = (await upstream.text()).slice(0, 300);
    return c.json({ error: 'upstream_error', message: detail || `grok status ${upstream.status}` }, 503);
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
});

function agentClientIp(c: Context): string | null {
  const cf = c.req.header('cf-connecting-ip')?.trim();
  if (cf) return cf;
  if (getRuntimeName() === 'cloudflare-workers') return null;
  const local = proxyClientIp(c);
  return local === 'unknown' ? 'local' : local;
}

async function rejectIfLimited(c: Context, ip: string) {
  const limiter = currentRequestScope()?.agentRateLimit;
  if (!limiter && getRuntimeName() === 'cloudflare-workers') {
    return c.json({ error: 'not_configured', message: 'AGENT_RATE_LIMITER is not set' }, 503);
  }
  if (!(await allowHit(ip))) return c.json({ error: 'rate_limited', message: 'Too many requests' }, 429);
  return null;
}

async function allowHit(ip: string): Promise<boolean> {
  const limiter = currentRequestScope()?.agentRateLimit;
  if (limiter) return (await limiter.limit({ key: ip })).success;
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((at) => now - at < WINDOW_MS);
  if (recent.length >= MAX_HITS) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

function isUserContent(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every((part) => {
    if (typeof part === 'string') return part.trim().length > 0;
    if (!part || typeof part !== 'object') return false;
    const item = part as { text?: unknown; image_url?: { url?: unknown } };
    if ('text' in item) return typeof item.text === 'string' && item.text.trim().length > 0;
    if ('image_url' in item) {
      const url = item.image_url?.url;
      return typeof url === 'string' && /^(https:\/\/|data:image\/)/i.test(url);
    }
    return false;
  });
}

async function readBodyUpTo(request: Request, maxBytes: number): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}
