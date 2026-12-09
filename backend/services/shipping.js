const SHIPMENT_STATUSES = new Set([
  'pending',
  'label_created',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'exception',
  'returned',
  'cancelled',
]);

const CARRIERS = [
  {
    id: 'yurtici',
    name: 'Yurtiçi Kargo',
    trackingUrlTemplate: 'https://www.yurticikargo.com/tr/online-servisler/kargo-takibi?code={code}',
  },
  {
    id: 'aras',
    name: 'Aras Kargo',
    trackingUrlTemplate: 'https://www.araskargo.com.tr/kargo-takip?code={code}',
  },
  {
    id: 'dhl-ecommerce',
    name: 'DHL eCommerce',
    trackingUrlTemplate: 'https://kargotakip.dhlecommerce.com.tr/?takipNo={code}',
  },
  {
    id: 'surat',
    name: 'Sürat Kargo',
    trackingUrlTemplate: 'https://www.suratkargo.com.tr/KargoTakip/?kargotakipno={code}',
  },
  {
    id: 'ptt',
    name: 'PTT Kargo',
    trackingUrlTemplate: 'https://gonderitakip.ptt.gov.tr/Track/Detail?id={code}',
  },
  {
    id: 'ups',
    name: 'UPS Türkiye',
    trackingUrlTemplate: 'https://www.ups.com/track?loc=tr_TR&tracknum={code}',
  },
  {
    id: 'hepsijet',
    name: 'HepsiJET',
    trackingUrlTemplate: 'https://www.hepsijet.com/gonderi-takibi/{code}',
  },
  {
    id: 'kolay-gelsin',
    name: 'Kolay Gelsin',
    trackingUrlTemplate: 'https://kolaygelsin.com/gonderi-takip?trackingId={code}',
  },
  {
    id: 'trendyol-express',
    name: 'Trendyol Express',
    trackingUrlTemplate: 'https://kargotakip.trendyol.com/?orderNumber={code}',
  },
];

function normalizeCarriers(value) {
  const source = Array.isArray(value) && value.length ? value : CARRIERS;
  const seen = new Set();
  return source.slice(0, 50).map((carrier, index) => {
    const id = String(carrier?.id || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 50);
    const name = String(carrier?.name || '').trim().slice(0, 100);
    const trackingUrlTemplate = String(carrier?.trackingUrlTemplate || '').trim().slice(0, 500);
    if (!id || !name || seen.has(id)) return null;
    if (trackingUrlTemplate && (!trackingUrlTemplate.startsWith('https://') || !trackingUrlTemplate.includes('{code}'))) return null;
    seen.add(id);
    return {
      id,
      name,
      trackingUrlTemplate,
      accountCode: String(carrier?.accountCode || '').trim().slice(0, 120),
      active: carrier?.active !== false,
      sortOrder: Number.isFinite(Number(carrier?.sortOrder)) ? Number(carrier.sortOrder) : index,
    };
  }).filter(Boolean).sort((a, b) => a.sortOrder - b.sortOrder);
}

function getCarrier(carrierId, carriers = CARRIERS) {
  const normalizedId = carrierId === 'mng' ? 'dhl-ecommerce' : carrierId;
  return normalizeCarriers(carriers).find(carrier => carrier.id === normalizedId && carrier.active) || null;
}

function normalizeTrackingNumber(value) {
  const trackingNumber = String(value || '').trim();
  if (!/^[A-Za-z0-9._/-]{5,64}$/.test(trackingNumber)) return null;
  return trackingNumber;
}

function buildTrackingUrl(carrierId, trackingNumber, carriers = CARRIERS) {
  const carrier = getCarrier(carrierId, carriers);
  const normalized = normalizeTrackingNumber(trackingNumber);
  if (!carrier || !normalized) return null;
  if (!carrier.trackingUrlTemplate) return null;
  return carrier.trackingUrlTemplate.replace('{code}', encodeURIComponent(normalized));
}

function fulfillmentForShipmentStatus(status, current = 'processing') {
  if (status === 'delivered') return 'delivered';
  if (['in_transit', 'out_for_delivery'].includes(status)) return 'shipped';
  return current;
}

module.exports = {
  CARRIERS,
  normalizeCarriers,
  SHIPMENT_STATUSES,
  getCarrier,
  normalizeTrackingNumber,
  buildTrackingUrl,
  fulfillmentForShipmentStatus,
};
