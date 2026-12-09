function normalizeReviewSubmission(body = {}) {
  const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
  const rating = Number(body.rating);
  const comment = String(body.comment || '').trim();
  if (!productId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: 'Ürün ve 1-5 arası bir puan zorunludur.' };
  }
  if (comment.length > 2000) {
    return { error: 'Yorum en fazla 2000 karakter olabilir.' };
  }
  return { value: { productId, rating, comment } };
}

function normalizeModerationDecision(body = {}) {
  const status = body.status;
  if (!['approved', 'rejected'].includes(status)) {
    return { error: 'Moderasyon durumu approved veya rejected olmalıdır.' };
  }
  return {
    value: {
      status,
      note: String(body.note || '').trim().slice(0, 500),
    },
  };
}

module.exports = { normalizeReviewSubmission, normalizeModerationDecision };
