/** 给公开工作台发短期门牌。脚本仍能领取，但必须先拿到服务端签名，且门牌绑定领取时的 IP。 */
import { readServerEnv } from '../core/env.ts';

const GATE_TTL_MS = 5 * 60 * 1000;

function gateSecret(): string {
  return readServerEnv('XAI_API_KEY');
}

function bytesToB64url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

async function hmac(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return bytesToB64url(new Uint8Array(sig));
}

async function ipKey(ip: string, secret: string): Promise<string> {
  return (await hmac(`ip.${ip}`, secret)).slice(0, 22);
}

function safeEqual(a: string, b: string): boolean {
  const aa = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= (aa[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

export async function issueAgentGate(ip: string): Promise<{ token: string; expiresAt: string } | null> {
  const secret = gateSecret();
  if (!secret) return null;
  const exp = Date.now() + GATE_TTL_MS;
  const payload = `agent.${exp}.${await ipKey(ip, secret)}`;
  return { token: `${payload}.${await hmac(payload, secret)}`, expiresAt: new Date(exp).toISOString() };
}

export async function agentGateValid(token: string, ip: string): Promise<boolean> {
  const secret = gateSecret();
  if (!secret) return false;
  const parts = token.split('.');
  if (parts.length !== 4) return false;
  const [role, expRaw, boundIp, sig] = parts;
  if (role !== 'agent' || !expRaw || !boundIp || !sig) return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  if (!safeEqual(boundIp, await ipKey(ip, secret))) return false;
  return safeEqual(sig, await hmac(`${role}.${expRaw}.${boundIp}`, secret));
}
