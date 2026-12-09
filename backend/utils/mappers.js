function mapUser(r) {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    role: r.role,
    adminRole: r.role === 'admin' ? (r.admin_role || 'admin') : null,
    adminPermissions: r.role === 'admin' && Array.isArray(r.admin_permissions) ? r.admin_permissions : [],
    phone: r.phone || '',
    active: r.active,
    emailVerified: !!r.email_verified_at,
    createdAt: r.created_at,
  };
}

module.exports = { mapUser };
