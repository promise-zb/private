export interface SourceLocation {
  readonly file: string;
  readonly line: number;
}

const rustArrow = /-->\s+([^\s:]+):(\d+):\d+/;
const fileLine = /(?:^|\n)\s*([^\s:]+\.[A-Za-z0-9]+):(\d+)(?::\d+)?/;
const timedFile = /(?:^|\n)(\S+\.[A-Za-z0-9]+)\s+\(/;
const bareFile = /(?:^|\n)(\S+\.(?:rs|go|ts|tsx|js|jsx|mjs|cjs|mts|cts))\s*$/m;

export function locateFromOutput(output: string): SourceLocation {
  const text = output.trim();
  const arrow = rustArrow.exec(text);
  if (arrow?.[1] && arrow[2]) return { file: arrow[1], line: Number(arrow[2]) };
  const lined = fileLine.exec(text);
  if (lined?.[1] && lined[2]) return { file: lined[1], line: Number(lined[2]) };
  const timed = timedFile.exec(text);
  if (timed?.[1]) return { file: timed[1], line: 0 };
  const bare = bareFile.exec(text);
  if (bare?.[1]) return { file: bare[1], line: 0 };
  return { file: '', line: 0 };
}
