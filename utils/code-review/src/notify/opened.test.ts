import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldSendOpenedNotice, shouldSendOpenedNoticeWhenUnknown } from './opened.js';

test('未发送过才发新 PR 通知，已发送或已审查的不再发', () => {
  assert.equal(shouldSendOpenedNotice('opened', false), true);
  assert.equal(shouldSendOpenedNotice('opened', true), false);
  assert.equal(shouldSendOpenedNotice('synchronize', false), true);
  assert.equal(shouldSendOpenedNotice('synchronize', false, 'success'), false);
  assert.equal(shouldSendOpenedNotice('synchronize', false, 'unknown'), false);
  assert.equal(shouldSendOpenedNotice('synchronize', false, 'failure'), true);
  assert.equal(shouldSendOpenedNotice('synchronize', false, 'cancelled'), true);
  assert.equal(shouldSendOpenedNotice('synchronize', true), false);
  assert.equal(shouldSendOpenedNotice('reopened', false), false);
  assert.equal(shouldSendOpenedNotice('labeled', false), false);
});

test('查不到发送状态时，新建仍发，复检跳过以免重发', () => {
  assert.equal(shouldSendOpenedNoticeWhenUnknown('opened'), true);
  assert.equal(shouldSendOpenedNoticeWhenUnknown('synchronize'), false);
  assert.equal(shouldSendOpenedNoticeWhenUnknown('reopened'), false);
});
