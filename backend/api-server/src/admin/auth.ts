/**
 * 管理后台登录：账号密码只在接口里比对，不落库。
 * 默认 admin / Promise123，可用 ADMIN_USERNAME、ADMIN_PASSWORD 覆盖。
 * 令牌是 HMAC，服务重启后仍然有效，不需要会话表。
 */
import type { Context } from "hono";
import { readServerEnv } from "../core/env.ts";

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function adminUsername(): string {
  const raw = readServerEnv("ADMIN_USERNAME");
  return raw.length > 0 ? raw : "admin";
}

function adminPassword(): string {
  const raw = readServerEnv("ADMIN_PASSWORD");
  return raw.length > 0 ? raw : "Promise123";
}

function tokenSecret(): string {
  const raw = readServerEnv("ADMIN_TOKEN_SECRET");
  return raw.length > 0 ? raw : "promise-zhangbo-admin-token";
}

function bytesToB64url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function hmac(payload: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(tokenSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return new Uint8Array(sig);
}

function safeEqual(a: string, b: string): boolean {
  const aa = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= (aa[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

export function credentialsMatch(username: string, password: string): boolean {
  return safeEqual(username, adminUsername()) && safeEqual(password, adminPassword());
}

export async function issueAdminToken(): Promise<{ token: string; expiresAt: string }> {
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = `admin.${exp}`;
  const token = `${payload}.${bytesToB64url(await hmac(payload))}`;
  return { token, expiresAt: new Date(exp).toISOString() };
}

export async function adminTokenValid(token: string): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [role, expRaw, sig] = parts;
  if (role !== "admin" || !expRaw || !sig) return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  const payload = `${role}.${expRaw}`;
  const expected = bytesToB64url(await hmac(payload));
  return safeEqual(sig, expected);
}

export async function requireAdmin(c: Context): Promise<boolean> {
  const header = c.req.header("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match?.[1]) return false;
  return await adminTokenValid(match[1]);
}
