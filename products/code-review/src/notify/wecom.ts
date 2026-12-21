async function postWecom(webhookUrl: string, payload: unknown): Promise<string | undefined> {
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => undefined)) as { errcode?: number; errmsg?: string } | undefined;
  if (!res.ok || body?.errcode !== 0) return body?.errmsg ?? `HTTP ${res.status}`;
  return undefined;
}

export async function sendWecomMarkdown(webhookUrl: string, content: string): Promise<string> {
  const error = await postWecom(webhookUrl, {
    msgtype: 'markdown',
    markdown: { content: content.slice(0, 4000) },
  });
  return error ? `企业微信通知失败：${error}` : '已发送企业微信通知';
}

export async function sendWecomCard(webhookUrl: string, card: Record<string, unknown>): Promise<string> {
  const error = await postWecom(webhookUrl, { msgtype: 'template_card', template_card: card });
  return error ? `企业微信卡片失败：${error}` : '已发送企业微信卡片';
}
