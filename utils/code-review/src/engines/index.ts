import { cursorEngine } from './cursor.js';
import { noneEngine } from './none.js';
import type { ReviewEngine } from './types.js';
import { workbuddyEngine } from './workbuddy.js';

const engines: Record<string, ReviewEngine> = {
  cursor: cursorEngine,
  none: noneEngine,
  workbuddy: workbuddyEngine,
};

export function getEngine(id: string): ReviewEngine {
  return engines[id] ?? noneEngine;
}
