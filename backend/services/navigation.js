const DEFAULT_NAVIGATION_ITEMS = [
  { id: 'products', label: 'Ürünler', url: '/urunler', active: true, newTab: false },
  { id: 'blog', label: 'Blog', url: '/blog', active: true, newTab: false },
  { id: 'order-lookup', label: 'Siparişimi Bul', url: '/siparis-sorgula', active: true, newTab: false },
];

function safeNavigationUrl(value) {
  const url = String(value || '').trim();
  if (!url || url.length > 300 || /[\u0000-\u001f\\]/.test(url)) return '';
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function normalizeNavigationItems(value, { useDefaults = true } = {}) {
  const source = Array.isArray(value) ? value : [];
  const normalized = source.slice(0, 12).map((item, index) => {
    const label = String(item?.label || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const url = safeNavigationUrl(item?.url);
    if (!label || !url) return null;
    const rawId = String(item?.id || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 50);
    return {
      id: rawId || `nav-${index + 1}`,
      label,
      url,
      active: item?.active !== false,
      newTab: url.startsWith('https://') ? Boolean(item?.newTab) : false,
    };
  }).filter(Boolean);

  return normalized.length || !useDefaults
    ? normalized
    : DEFAULT_NAVIGATION_ITEMS.map(item => ({ ...item }));
}

module.exports = { DEFAULT_NAVIGATION_ITEMS, normalizeNavigationItems, safeNavigationUrl };
