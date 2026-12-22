import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldSendOpenedNotice } from './opened.js';

test('未发送过才发新 PR 通知，已发送或已审查的不再发', () => {
  assert.equal(shouldSendOpenedNotice('opened', false), true);
  assert.equal(shouldSendOpenedNotice('opened', true), false);
  assert.equal(shouldSendOpenedNotice('synchronize', false), true);
  assert.equal(shouldSendOpenedNotice('synchronize', true), false);
  assert.equal(shouldSendOpenedNotice('reopened', false), false);
  assert.equal(shouldSendOpenedNotice('labeled', false), false);
});
