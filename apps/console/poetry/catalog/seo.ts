import type { CollectionDetail, Piece } from './types.ts';

export const SITE_NAME = '诗词赏析';

export const SITE_DESCRIPTION =
  '诗经、楚辞、汉魏六朝诗，以及宋词、宋诗、元词、元诗、元曲与明清诗词的鉴赏阅读，含原文、注释、译文与赏析。';

export function configuredSiteOrigin(): string {
  const raw = process.env.SITE_URL || process.env.URL || process.env.DEPLOY_PRIME_URL || '';
  if (!raw) return '';
  try {
    return new URL(raw).origin;
  } catch {
    return '';
  }
}

export function absoluteUrl(origin: string, path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!origin) return normalized;
  return new URL(normalized, `${origin}/`).href;
}

export function pagePath(collectionId: string, pieceId?: string): string {
  const base = `/poetry/${encodeURIComponent(collectionId)}`;
  if (!pieceId) return base;
  return `${base}/${encodeURIComponent(pieceId)}`;
}

export function clipText(text: string, max = 110): string {
  const flat = text.replace(/\s+/gu, ' ').trim();
  const chars = Array.from(flat);
  if (chars.length <= max) return flat;
  return `${chars.slice(0, max - 1).join('')}…`;
}

export function pieceDescription(piece: Pick<Piece, 'title' | 'author' | 'intro' | 'body'>): string {
  const intro = piece.intro.trim();
  if (intro) return clipText(intro);
  const prose = piece.body
    .split(/\n/u)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line &&
        !/^《[^》]+》$/u.test(line) &&
        !/^\[[^\]]+\]/u.test(line) &&
        !/^【[^】]+】$/u.test(line) &&
        !/^「[^」]*」$/u.test(line) &&
        !/^“[^”]*”$/u.test(line),
    );
  const text = prose.slice(0, 6).join('');
  if (text) return clipText(text);
  const who = piece.author ? `${piece.author}《${piece.title}》` : `《${piece.title}》`;
  return clipText(`${who}的原文、注释与赏析。`);
}

export function collectionDescription(title: string, blurb: string, count: number): string {
  const brief = blurb.trim();
  if (brief) return clipText(`${title}。${brief}`);
  return clipText(`${title}，共 ${count} 篇。原文、注释、译文与赏析。`);
}

export function escapeHtml(text: string): string {
  return text.replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;').replace(/"/gu, '&quot;');
}

export interface SitemapEntry {
  path: string;
}

export function renderSitemap(origin: string, entries: SitemapEntry[]): string {
  const urls = entries
    .map((entry) => `  <url><loc>${escapeHtml(absoluteUrl(origin, entry.path))}</loc></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function renderRobots(origin: string): string {
  const lines = ['User-agent: *', 'Allow: /', 'Disallow: /*?*q=', 'Disallow: /*?*page=', ''];
  if (origin) lines.push(`Sitemap: ${absoluteUrl(origin, '/poetry/sitemap.xml')}`, '');
  return `${lines.join('\n')}\n`;
}

export function collectionJsonLd(origin: string, detail: CollectionDetail): unknown {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: detail.title,
    description: collectionDescription(detail.title, detail.blurb, detail.pieces.length),
    inLanguage: 'zh-CN',
    url: absoluteUrl(origin, pagePath(detail.id)),
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: absoluteUrl(origin, '/poetry') },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: detail.pieces.length,
      itemListElement: detail.pieces.map((piece, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: piece.author ? `${piece.title} ${piece.author}` : piece.title,
        url: absoluteUrl(origin, pagePath(detail.id, piece.id)),
      })),
    },
  };
}

export function pieceJsonLd(origin: string, detail: CollectionDetail, piece: Piece): unknown {
  const image = piece.cover
    ? absoluteUrl(origin, `/poetry/media/${encodeURIComponent(detail.id)}/${encodeURIComponent(piece.cover)}`)
    : undefined;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: piece.heading || piece.title,
    name: piece.title,
    description: pieceDescription(piece),
    inLanguage: 'zh-CN',
    url: absoluteUrl(origin, pagePath(detail.id, piece.id)),
    ...(piece.author ? { author: { '@type': 'Person', name: piece.author } } : {}),
    ...(image ? { image } : {}),
    isPartOf: {
      '@type': 'CollectionPage',
      name: detail.title,
      url: absoluteUrl(origin, pagePath(detail.id)),
    },
  };
}

export function firstCover(detail: CollectionDetail): string | undefined {
  const piece = detail.pieces.find((item) => item.cover);
  if (!piece?.cover) return undefined;
  return `/poetry/media/${encodeURIComponent(detail.id)}/${encodeURIComponent(piece.cover)}`;
}
