import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseEngineFindings } from './parse.js';

test('parseEngineFindings 读取 FINDINGS_JSON', () => {
  const findings = parseEngineFindings(
    '前言\nFINDINGS_JSON:\n[{"severity":"high","file":"a.ts","line":3,"title":"空指针","detail":"x 可能为空","snippet":"return x.a","suggestion":"先判断 x 是否存在"}]',
  );
  assert.equal(findings.length, 1);
  assert.equal(findings[0]?.title, '空指针');
  assert.equal(findings[0]?.line, 3);
  assert.equal(findings[0]?.snippet, 'return x.a');
  assert.equal(findings[0]?.suggestion, '先判断 x 是否存在');
});
