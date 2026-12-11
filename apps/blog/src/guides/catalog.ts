export type GuideChapter = {
  id: string;
  title: string;
  markdown: string;
};

export type GuideSeries = {
  id: string;
  title: string;
  summary: string;
  chapters: GuideChapter[];
};

export const GUIDE_GROUPS = [
  {
    key: 'lang',
    label: '语言与框架',
    series: [
      'typescript',
      'reactjs',
      'react-source',
      'vue2',
      'vue3',
    ],
  },
  {
    key: 'build',
    label: '构建与规范',
    series: [
      'vite',
      'webpack',
      'rolldown',
      'rollup',
      'tsup',
      'eslint',
      'prettier',
      'oxlint',
      'oxfmt',
    ],
  },
  {
    key: 'ops',
    label: '容器与编排',
    series: ['docker', 'kubernetes', 'k3s'],
  },
] as const;

const rawModules = import.meta.glob('./**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function stripGuideLabel(text: string) {
  return text
    .replace(/从\s*0\s*到\s*1/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function heading(markdown: string, fallback: string) {
  const raw = markdown.match(/^#\s+(.+)$/m)?.[1]?.trim() || fallback;
  return stripGuideLabel(raw) || fallback;
}

function displayMarkdown(markdown: string) {
  return markdown.replace(/^(#{1,6}\s+.*?)\s*从\s*0\s*到\s*1\s*$/gm, '$1');
}

function summaryOf(markdown: string) {
  const body = markdown.replace(/^#\s+.+\n+/, '');
  const paragraph = body
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .find((block) => block && !block.startsWith('#') && !block.startsWith('|') && !block.startsWith('```'));
  if (!paragraph) return '从 0 到 1 的入门教程。';
  return paragraph
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 140);
}

function chapterRank(id: string) {
  if (id === 'README') return '';
  return id;
}

function buildSeries(): GuideSeries[] {
  const bySeries = new Map<string, GuideChapter[]>();
  for (const [path, markdown] of Object.entries(rawModules)) {
    const match = path.match(/^\.\/([^/]+)\/([^/]+)\.md$/);
    if (!match) continue;
    const [, seriesId, chapterId] = match;
    const chapters = bySeries.get(seriesId) ?? [];
    chapters.push({ id: chapterId, title: heading(markdown, chapterId), markdown: displayMarkdown(markdown) });
    bySeries.set(seriesId, chapters);
  }

  return [...bySeries.entries()]
    .map(([id, chapters]) => {
      chapters.sort((a, b) => chapterRank(a.id).localeCompare(chapterRank(b.id)));
      const readme = chapters.find((chapter) => chapter.id === 'README') ?? chapters[0];
      return {
        id,
        title: heading(readme.markdown, id),
        summary: summaryOf(readme.markdown),
        chapters,
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title, 'zh'));
}

export const guideSeries = buildSeries();

const seriesById = new Map(guideSeries.map((series) => [series.id, series]));

export function findSeries(id: string) {
  return seriesById.get(id);
}

export function seriesInGroup(ids: readonly string[]) {
  return ids.flatMap((id) => {
    const series = seriesById.get(id);
    return series ? [series] : [];
  });
}

/** 把教程里的相对 .md 链接改成站内章节地址。外部链接原样返回 null。 */
export function guideHref(fromSeries: string, href: string) {
  let pathPart = href.split('#')[0]?.trim();
  const hash = href.includes('#') ? href.slice(href.indexOf('#')) : '';
  if (!pathPart || /^(https?:|mailto:)/.test(pathPart)) return null;
  if (!pathPart.endsWith('.md')) pathPart = `${pathPart.replace(/\/$/, '')}/README.md`;

  const stack = [fromSeries];
  for (const part of pathPart.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  const series = stack[0];
  const file = stack.at(-1);
  if (!series || !file || !seriesById.has(series)) return null;
  return `/blog/guide/${series}/${file.replace(/\.md$/, '')}${hash}`;
}
