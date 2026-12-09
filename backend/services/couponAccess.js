async function canCustomerUseCoupon(db, coupon, customerId) {
  if (!coupon) return false;
  if (coupon.scope !== 'assigned') return true;
  if (!customerId) return false;

  const result = await db.query(
    'SELECT 1 FROM coupon_assignments WHERE coupon_id=$1 AND customer_id=$2',
    [coupon.id, customerId]
  );
  return result.rowCount > 0;
}

async function hasCustomerReachedCouponLimit(db, coupon, customerId) {
  if (!coupon?.per_customer_limit) return false;
  if (!customerId) return true;

  const result = await db.query(
    'SELECT COUNT(*)::int AS count FROM coupon_usages WHERE coupon_id=$1 AND customer_id=$2',
    [coupon.id, customerId]
  );
  return result.rows[0].count >= Number(coupon.per_customer_limit);
}

module.exports = { canCustomerUseCoupon, hasCustomerReachedCouponLimit };
