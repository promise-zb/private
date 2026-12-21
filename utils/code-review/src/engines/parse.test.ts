import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseEngineFindings } from './parse.js';

test('parseEngineFindings 读取 FINDINGS_JSON', () => {
  const findings = parseEngineFindings(
    '前言\nFINDINGS_JSON:\n[{"severity":"P1","file":"a.ts","line":3,"title":"空指针","detail":"x 可能为空","snippet":"return x.a","suggestion":"先判断 x 是否存在"}]',
  );
  assert.equal(findings.length, 1);
  assert.equal(findings[0]?.severity, 'P1');
  assert.equal(findings[0]?.title, '空指针');
  assert.equal(findings[0]?.line, 3);
  assert.equal(findings[0]?.snippet, 'return x.a');
  assert.equal(findings[0]?.suggestion, '先判断 x 是否存在');
});

test('parseEngineFindings 把旧严重程度映射到 P1-P3', () => {
  const findings = parseEngineFindings(
    'FINDINGS_JSON:\n[{"severity":"high","file":"a.ts","line":1,"title":"高"},{"severity":"low","file":"b.ts","line":2,"title":"低"},{"severity":"nit","file":"c.ts","line":3,"title":"备注"}]',
  );
  assert.deepEqual(
    findings.map((item) => item.severity),
    ['P1', 'P3', 'P3'],
  );
});
