const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeReviewSubmission,
  normalizeModerationDecision,
} = require('../services/reviewModeration');

test('geçerli yorum girdisi normalize edilir', () => {
  const result = normalizeReviewSubmission({ productId: ' product-1 ', rating: 5, comment: ' Güzel ürün ' });
  assert.deepEqual(result.value, { productId: 'product-1', rating: 5, comment: 'Güzel ürün' });
});

test('kesirli puan ve aşırı uzun yorum reddedilir', () => {
  assert.match(normalizeReviewSubmission({ productId: 'p1', rating: 4.5 }).error, /1-5/);
  assert.match(normalizeReviewSubmission({ productId: 'p1', rating: 4, comment: 'x'.repeat(2001) }).error, /2000/);
});

test('moderasyon yalnızca onay veya red kabul eder ve notu sınırlar', () => {
  assert.equal(normalizeModerationDecision({ status: 'pending' }).error !== undefined, true);
  const result = normalizeModerationDecision({ status: 'rejected', note: 'x'.repeat(800) });
  assert.equal(result.value.status, 'rejected');
  assert.equal(result.value.note.length, 500);
});
