export interface CollectionTheme {
  accent: string;
  vars: Record<string, string>;
}

function theme(input: {
  accent: string;
  bg: string;
  paper: string;
  soft: string;
  line: string;
  muted: string;
  ink: string;
  start: string;
  mid: string;
  end: string;
  glow: string;
  glowB: string;
  grid: string;
}): CollectionTheme {
  return {
    accent: input.accent,
    vars: {
      '--poetry-bg': input.bg,
      '--poetry-paper': input.paper,
      '--poetry-soft': input.soft,
      '--poetry-line': input.line,
      '--poetry-muted': input.muted,
      '--poetry-ink': input.ink,
      '--poetry-accent': input.accent,
      '--poetry-glow': input.glow,
      '--poetry-glow-b': input.glowB,
      '--poetry-grid': input.grid,
      '--sc-app-radial': input.glow,
      '--sc-app-gradient-start': input.start,
      '--sc-app-gradient-mid': input.mid,
      '--sc-app-gradient-end': input.end,
      '--sc-blog-bg-start': input.start,
      '--sc-blog-bg-mid': input.mid,
      '--sc-blog-bg-end': input.end,
      '--sc-blog-bg-radial-a': input.glow,
      '--sc-blog-bg-radial-b': input.glowB,
      '--sc-header-border': input.line,
      '--sc-header-menu-text': input.muted,
      '--sc-header-menu-text-hover': input.accent,
      '--sc-header-menu-accent': input.accent,
      '--sc-header-select-border': input.line,
      '--sc-header-select-text': input.ink,
    },
  };
}

/** 每套文集一种纸色和点缀色。顶栏读同一组变量。 */
export const collectionThemes: Record<string, CollectionTheme> = {
  songci300: theme({
    accent: '#8f3d32',
    bg: '#f6efe6',
    paper: '#fffdf8',
    soft: '#f3ddd4',
    line: '#e4d3c4',
    muted: '#8a6a5c',
    ink: '#1c1915',
    start: '#f8f1ea',
    mid: '#f3e4d8',
    end: '#efe0d4',
    glow: 'rgba(143, 61, 50, 0.18)',
    glowB: 'rgba(196, 122, 92, 0.16)',
    grid: 'rgba(143, 61, 50, 0.08)',
  }),
  songsi300: theme({
    accent: '#3d5c45',
    bg: '#eef2ea',
    paper: '#fbfdf8',
    soft: '#dce6d6',
    line: '#c9d5c4',
    muted: '#5f6e62',
    ink: '#1a211c',
    start: '#f4f7f1',
    mid: '#e7eee4',
    end: '#dfe8da',
    glow: 'rgba(61, 92, 69, 0.16)',
    glowB: 'rgba(120, 148, 110, 0.14)',
    grid: 'rgba(61, 92, 69, 0.08)',
  }),
  yuanci100: theme({
    accent: '#2f5d73',
    bg: '#eef3f6',
    paper: '#f8fbfc',
    soft: '#d5e4ec',
    line: '#c5d5de',
    muted: '#5d6e78',
    ink: '#172026',
    start: '#f3f7f8',
    mid: '#e4eef2',
    end: '#dce7ee',
    glow: 'rgba(47, 93, 115, 0.16)',
    glowB: 'rgba(110, 150, 168, 0.14)',
    grid: 'rgba(47, 93, 115, 0.08)',
  }),
  yuanshi100: theme({
    accent: '#8a5a2b',
    bg: '#f6f0e4',
    paper: '#fffdf8',
    soft: '#f0e0c8',
    line: '#e2d2b6',
    muted: '#7a6a55',
    ink: '#241c14',
    start: '#f8f4ea',
    mid: '#f3ead8',
    end: '#efe2cc',
    glow: 'rgba(138, 90, 43, 0.16)',
    glowB: 'rgba(184, 140, 78, 0.14)',
    grid: 'rgba(138, 90, 43, 0.08)',
  }),
  yuanqu300: theme({
    accent: '#7a3e62',
    bg: '#f4eef3',
    paper: '#fdfafc',
    soft: '#eddde6',
    line: '#e0ced8',
    muted: '#74606c',
    ink: '#241820',
    start: '#f8f3f6',
    mid: '#f0e4ec',
    end: '#eadce6',
    glow: 'rgba(122, 62, 98, 0.16)',
    glowB: 'rgba(168, 110, 140, 0.14)',
    grid: 'rgba(122, 62, 98, 0.08)',
  }),
  shijing: theme({
    accent: '#8a6a1f',
    bg: '#f7f3df',
    paper: '#fffdf4',
    soft: '#efe4bc',
    line: '#e4d7a4',
    muted: '#75684a',
    ink: '#242014',
    start: '#faf6e8',
    mid: '#f3ecc8',
    end: '#efe6b8',
    glow: 'rgba(138, 106, 31, 0.16)',
    glowB: 'rgba(186, 160, 72, 0.16)',
    grid: 'rgba(138, 106, 31, 0.08)',
  }),
  chuci: theme({
    accent: '#1f6b58',
    bg: '#e8f3ee',
    paper: '#f7fcfa',
    soft: '#cfe6dc',
    line: '#bdd4ca',
    muted: '#4e6b62',
    ink: '#14211c',
    start: '#f1f8f5',
    mid: '#dff0e8',
    end: '#d4ebe2',
    glow: 'rgba(31, 107, 88, 0.16)',
    glowB: 'rgba(78, 150, 128, 0.14)',
    grid: 'rgba(31, 107, 88, 0.08)',
  }),
  hanshi: theme({
    accent: '#4d6240',
    bg: '#f0f1e8',
    paper: '#fbfbf6',
    soft: '#e0e3d2',
    line: '#d0d4c2',
    muted: '#666b5c',
    ink: '#1c2118',
    start: '#f6f6ef',
    mid: '#e9ebdf',
    end: '#e1e4d4',
    glow: 'rgba(77, 98, 64, 0.16)',
    glowB: 'rgba(140, 148, 96, 0.14)',
    grid: 'rgba(77, 98, 64, 0.08)',
  }),
  weijinshi: theme({
    accent: '#3e6b62',
    bg: '#eef3ef',
    paper: '#f8fbf9',
    soft: '#d5e6e0',
    line: '#c5d6d0',
    muted: '#5c6d68',
    ink: '#16211e',
    start: '#f3f7f4',
    mid: '#e3eeea',
    end: '#d9e8e3',
    glow: 'rgba(62, 107, 98, 0.16)',
    glowB: 'rgba(110, 150, 142, 0.14)',
    grid: 'rgba(62, 107, 98, 0.08)',
  }),
  nanbeishi: theme({
    accent: '#6d4c86',
    bg: '#f3eef6',
    paper: '#fcfafd',
    soft: '#e4d8ee',
    line: '#d8cbe2',
    muted: '#6d6274',
    ink: '#1e1824',
    start: '#f7f4f9',
    mid: '#eee6f3',
    end: '#e6dced',
    glow: 'rgba(109, 76, 134, 0.16)',
    glowB: 'rgba(156, 120, 176, 0.14)',
    grid: 'rgba(109, 76, 134, 0.08)',
  }),
  mingshi100: theme({
    accent: '#a33b32',
    bg: '#f8efe9',
    paper: '#fffaf7',
    soft: '#f6ddd6',
    line: '#ead0c6',
    muted: '#7d655c',
    ink: '#241816',
    start: '#fbf4f0',
    mid: '#f6e6df',
    end: '#f3ddd4',
    glow: 'rgba(163, 59, 50, 0.16)',
    glowB: 'rgba(196, 112, 92, 0.14)',
    grid: 'rgba(163, 59, 50, 0.08)',
  }),
  mingci50: theme({
    accent: '#7a5b32',
    bg: '#f4efe4',
    paper: '#fffdf8',
    soft: '#eadfc8',
    line: '#e0d2b8',
    muted: '#736656',
    ink: '#221c14',
    start: '#f8f4ea',
    mid: '#f0e7d4',
    end: '#e9dec6',
    glow: 'rgba(122, 91, 50, 0.16)',
    glowB: 'rgba(176, 140, 84, 0.14)',
    grid: 'rgba(122, 91, 50, 0.08)',
  }),
};

const themeKeys = Object.keys(collectionThemes.songci300.vars);

export function collectionTheme(id: string | undefined): CollectionTheme | undefined {
  if (!id) return undefined;
  return collectionThemes[id];
}

export function applyCollectionTheme(id: string | undefined) {
  const next = collectionTheme(id);
  const root = document.documentElement;
  if (!id || !next) {
    clearCollectionTheme();
    return;
  }
  root.dataset.poetryCollection = id;
  for (const [key, value] of Object.entries(next.vars)) root.style.setProperty(key, value);
}

export function clearCollectionTheme() {
  const root = document.documentElement;
  delete root.dataset.poetryCollection;
  for (const key of themeKeys) root.style.removeProperty(key);
}

export function collectionIdFromPath(pathname: string): string {
  const prefix = '/poetry/';
  if (!pathname.startsWith(prefix)) return '';
  const id = pathname.slice(prefix.length).split('/')[0] ?? '';
  return collectionThemes[id] ? id : '';
}
