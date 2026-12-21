import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { ReviewConfig } from './types.js';

export const defaultIgnore = [
  'pnpm-lock.yaml',
  'package-lock.json',
  'yarn.lock',
  'Cargo.lock',
  'dist/**',
  'node_modules/**',
  '*.min.js',
  '*.min.css',
];

export const defaultConfig: ReviewConfig = {
  engine: 'cursor',
  rules: ['generic', 'javascript', 'go', 'rust'],
  ignore: defaultIgnore,
  notify: true,
  publish: true,
};

export async function loadConfig(cwd: string): Promise<ReviewConfig> {
  for (const name of ['.review.yml', '.review.yaml']) {
    try {
      const raw = await readFile(join(cwd, name), 'utf8');
      return mergeConfig(parse(raw));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
  }
  return defaultConfig;
}

export function mergeConfig(input: unknown): ReviewConfig {
  const data = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  return {
    engine: typeof data.engine === 'string' ? data.engine : defaultConfig.engine,
    rules: Array.isArray(data.rules) ? data.rules.filter((item) => typeof item === 'string') : defaultConfig.rules,
    ignore: Array.isArray(data.ignore)
      ? [...defaultIgnore, ...data.ignore.filter((item) => typeof item === 'string')]
      : defaultConfig.ignore,
    notify: data.notify === false ? false : true,
    publish: data.publish === false ? false : true,
  };
}
