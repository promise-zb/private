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
});
