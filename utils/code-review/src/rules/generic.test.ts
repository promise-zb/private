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

test('scanPatch 不把方法调用 self.eval 当成 eval', () => {
  const patch = `diff --git a/src/eval.rs b/src/eval.rs
--- a/src/eval.rs
+++ b/src/eval.rs
@@ -1,1 +1,2 @@
 fn run() {}
+    let value = self.eval(sheet, inner);
`;
  const findings = scanPatch(patch);
  assert.equal(
    findings.some((item) => item.ruleId === 'generic.eval'),
    false,
  );
});

test('scanPatch 不把函数定义 fn eval 当成 eval', () => {
  const patch = `diff --git a/src/eval.rs b/src/eval.rs
--- a/src/eval.rs
+++ b/src/eval.rs
@@ -1,1 +1,2 @@
 fn run() {}
+    fn eval(&mut self, sheet: usize, expr: &Expr) -> Value {
`;
  const findings = scanPatch(patch);
  assert.equal(
    findings.some((item) => item.ruleId === 'generic.eval'),
    false,
  );
});

test('scanPatch 能发现企业微信 Webhook', () => {
  const webhookUrl = [
    'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=',
    'abcd1234-5678-90ab-cdef-1234567890ab',
  ].join('');
  const patch = `diff --git a/bot.env b/bot.env
--- a/bot.env
+++ b/bot.env
@@ -1,1 +1,2 @@
 PORT=8787
+WECOM_WEBHOOK_URL=${webhookUrl}
`;
  const findings = scanPatch(patch);
  const webhook = findings.find((item) => item.ruleId === 'generic.wecom-webhook');
  assert.equal(webhook?.severity, 'P1');
  assert.equal(webhook?.snippet?.includes('abcd1234'), false);
  assert.match(webhook?.suggestion ?? '', /Webhook|轮换/);
});
