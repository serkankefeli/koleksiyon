const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validateCartItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    return { error: 'Sepet boş veya geçersiz.' };
  }

  const quantities = new Map();
  for (const item of items) {
    const variantId = text(item?.variantId);
    const rawQty = item?.qty;
    const qty = Number(rawQty);
    if (!variantId || variantId.length > 100 || typeof rawQty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > 20) {
      return { error: 'Ürün varyantı veya miktarı geçersiz.' };
    }
    const combined = (quantities.get(variantId) || 0) + qty;
    if (combined > 20) return { error: 'Tek bir varyanttan en fazla 20 adet alınabilir.' };
    quantities.set(variantId, combined);
  }
  return { value: [...quantities].map(([variantId, qty]) => ({ variantId, qty })) };
}

function validateCheckoutPayload(body) {
  const itemsValidation = validateCartItems(body?.items);
  if (itemsValidation.error) return { error: itemsValidation.error };

  const customer = {
    name: text(body.customer?.name),
    email: text(body.customer?.email).toLowerCase(),
    phone: text(body.customer?.phone),
  };
  if (customer.name.length < 2 || customer.name.length > 120) return { error: 'Ad soyad geçersiz.' };
  if (!EMAIL_RE.test(customer.email) || customer.email.length > 254) return { error: 'E-posta adresi geçersiz.' };
  if (customer.phone.length < 7 || customer.phone.length > 30) return { error: 'Telefon numarası geçersiz.' };

  const shipping = {
    address: text(body.shipping?.address),
    city: text(body.shipping?.city),
    district: text(body.shipping?.district),
  };
  if (shipping.address.length < 10 || shipping.address.length > 500) return { error: 'Teslimat adresi geçersiz.' };
  if (shipping.city.length < 2 || shipping.city.length > 100 || shipping.district.length < 2 || shipping.district.length > 100) {
    return { error: 'Şehir veya ilçe bilgisi geçersiz.' };
  }

  const note = text(body.note);
  const couponCode = text(body.couponCode);
  if (note.length > 1000) return { error: 'Sipariş notu en fazla 1000 karakter olabilir.' };
  if (couponCode.length > 50) return { error: 'Kupon kodu geçersiz.' };

  return {
    value: {
      items: itemsValidation.value,
      customer,
      shipping,
      note,
      couponCode,
    },
  };
}

module.exports = { validateCheckoutPayload, validateCartItems };
