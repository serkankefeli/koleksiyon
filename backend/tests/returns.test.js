const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET ||= 'return-request-test-secret-at-least-32-characters';
const { _test } = require('../routes/returns');

test('iade talebi yalnızca ileri yönde güvenli durum değiştirebilir', () => {
  assert.equal(_test.canTransitionReturn('pending', 'approved'), true);
  assert.equal(_test.canTransitionReturn('pending', 'rejected'), true);
  assert.equal(_test.canTransitionReturn('approved', 'completed'), true);
  assert.equal(_test.canTransitionReturn('completed', 'pending'), false);
  assert.equal(_test.canTransitionReturn('rejected', 'approved'), false);
  assert.equal(_test.canTransitionReturn('unknown', 'approved'), false);
});
