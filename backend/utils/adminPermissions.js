const ADMIN_ROLES = Object.freeze({
  owner: {
    label: 'Sahip',
    permissions: ['*'],
  },
  admin: {
    label: 'Yönetici',
    permissions: [
      'dashboard.read', 'catalog.read', 'catalog.manage', 'orders.read', 'orders.manage',
      'customers.read', 'customers.manage', 'returns.read', 'returns.manage',
      'stock.read', 'stock.manage', 'reviews.read', 'reviews.manage',
      'marketing.read', 'marketing.manage', 'content.read', 'content.manage',
      'marketplace.read', 'marketplace.manage', 'messages.read', 'messages.manage',
      'settings.read', 'settings.manage', 'audit.read', 'admins.read', 'admins.self',
    ],
  },
  editor: {
    label: 'İçerik ve katalog',
    permissions: [
      'dashboard.read', 'catalog.read', 'catalog.manage', 'content.read', 'content.manage',
      'marketplace.read', 'marketplace.manage', 'marketing.read', 'marketing.manage',
      'reviews.read', 'reviews.manage', 'admins.self',
    ],
  },
  support: {
    label: 'Destek ve sipariş',
    permissions: [
      'dashboard.read', 'orders.read', 'orders.manage', 'customers.read', 'customers.manage',
      'returns.read', 'returns.manage', 'messages.read', 'messages.manage',
      'reviews.read', 'stock.read', 'admins.self',
    ],
  },
});

function normalizeRole(role) {
  return Object.prototype.hasOwnProperty.call(ADMIN_ROLES, role) ? role : 'admin';
}

function hasPermission(user, permission) {
  if (!user || user.role !== 'admin') return false;
  const role = normalizeRole(user.adminRole || user.admin_role);
  const permissions = ADMIN_ROLES[role].permissions;
  const custom = Array.isArray(user.adminPermissions || user.admin_permissions)
    ? (user.adminPermissions || user.admin_permissions)
    : [];
  return permissions.includes('*') || permissions.includes(permission) || custom.includes(permission);
}

function roleOptions() {
  return Object.entries(ADMIN_ROLES).map(([value, definition]) => ({
    value,
    label: definition.label,
    permissions: definition.permissions.filter(permission => permission !== '*'),
  }));
}

function permissionForRequest(req) {
  const path = `${req.baseUrl || ''}${req.path || ''}`.replace(/\/+$/, '') || '/';
  const method = String(req.method || 'GET').toUpperCase();

  if (path.startsWith('/api/admin-users/me')) return 'admins.self';
  if (path.startsWith('/api/admin-users')) return method === 'GET' ? 'admins.read' : 'admins.manage';
  if (path.startsWith('/api/products') || path.startsWith('/api/categories')) return method === 'GET' ? 'catalog.read' : 'catalog.manage';
  if (path.startsWith('/api/orders')) return 'orders.manage';
  if (path.startsWith('/api/admin-customers')) return method === 'GET' ? 'customers.read' : 'customers.manage';
  if (path.startsWith('/api/insights')) return 'dashboard.read';
  if (path.startsWith('/api/returns')) return method === 'GET' ? 'returns.read' : 'returns.manage';
  if (path.startsWith('/api/stock-notifications')) return method === 'GET' ? 'stock.read' : 'stock.manage';
  if (path.startsWith('/api/reviews')) return method === 'GET' ? 'reviews.read' : 'reviews.manage';
  if (path.startsWith('/api/coupons')) return method === 'GET' ? 'marketing.read' : 'marketing.manage';
  if (path.startsWith('/api/blog/admin') || path.startsWith('/api/contracts') || path.startsWith('/api/pages')) return method === 'GET' ? 'content.read' : 'content.manage';
  if (path.startsWith('/api/marketplace')) return method === 'GET' ? 'marketplace.read' : 'marketplace.manage';
  if (path.startsWith('/api/contact/admin')) return method === 'GET' ? 'messages.read' : 'messages.manage';
  if (path.startsWith('/api/settings') || path.startsWith('/api/shipping')) return method === 'GET' ? 'settings.read' : 'settings.manage';
  if (path.startsWith('/api/audit-logs')) return 'audit.read';
  return null;
}

module.exports = { ADMIN_ROLES, normalizeRole, hasPermission, permissionForRequest, roleOptions };
