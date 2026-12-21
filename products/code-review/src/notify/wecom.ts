export async function sendWecomMarkdown(webhookUrl: string, content: string): Promise<string> {
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      msgtype: 'markdown',
      markdown: { content: content.slice(0, 4000) },
    }),
  });
  const body = (await res.json().catch(() => undefined)) as { errcode?: number; errmsg?: string } | undefined;
  if (!res.ok || body?.errcode !== 0) {
    return `企业微信通知失败：${body?.errmsg ?? `HTTP ${res.status}`}`;
  }
  return '已发送企业微信通知';
}
