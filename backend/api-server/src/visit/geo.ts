/** 用 IP 查城市。失败时返回 null，不挡住访问计数。 */

function isPrivateIp(ip: string): boolean {
  if (!ip || ip === "unknown" || ip === "localhost" || ip === "::1") return true;
  if (ip.startsWith("127.") || ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("169.254.")) {
    return true;
  }
  const rfc1918 = /^172\.(\d+)\./.exec(ip);
  if (rfc1918) {
    const n = Number(rfc1918[1]);
    if (n >= 16 && n <= 31) return true;
  }
  const lower = ip.toLowerCase();
  return lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80");
}

type IpApiBody = {
  status?: string;
  country?: string;
  regionName?: string;
  city?: string;
};

/** 返回「国家 省 市」，查不到则为 null。手动补城市时把超时放宽。 */
export async function lookupCity(ip: string, timeoutMs = 2000): Promise<string | null> {
  if (isPrivateIp(ip)) return null;
  try {
    const url = `http://ip-api.com/json/${encodeURIComponent(ip)}?lang=zh-CN&fields=status,country,regionName,city`;
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const data = (await res.json()) as IpApiBody;
    if (data.status !== "success") return null;
    const parts: string[] = [];
    for (const piece of [data.country, data.regionName, data.city]) {
      const text = piece?.trim() ?? "";
      if (text && !parts.includes(text)) parts.push(text);
    }
    return parts.length > 0 ? parts.join(" ") : null;
  } catch {
    return null;
  }
}
