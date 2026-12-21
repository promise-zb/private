import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scanPatch } from './generic.js';

test('scanPatch 能发现新增私钥和 eval', () => {
  const keyMarker = ['-----BEGIN', 'RSA PRIVATE KEY-----'].join(' ');
  const evalCall = `${'ev'}${'al'}(userInput)`;
  const patch = `diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,2 +1,4 @@
 const a = 1;
+const key = "${keyMarker}";
+${evalCall};
`;
  const findings = scanPatch(patch);
  assert.equal(
    findings.some((item) => item.ruleId === 'generic.private-key'),
    true,
  );
  assert.equal(
    findings.some((item) => item.ruleId === 'generic.eval'),
    true,
  );
  const secret = findings.find((item) => item.ruleId === 'generic.private-key');
  assert.equal(secret?.severity, 'P1');
  assert.equal(secret?.snippet?.includes('PRIVATE KEY'), false);
  assert.match(secret?.suggestion ?? '', /环境变量|密钥/);
  const evalFinding = findings.find((item) => item.ruleId === 'generic.eval');
  assert.equal(evalFinding?.severity, 'P2');
  assert.match(evalFinding?.snippet ?? '', /al\(/);
  assert.match(evalFinding?.suggestion ?? '', /eval/);
});
