function mapUser(r) {
  return { id: r.id, name: r.name, email: r.email, role: r.role, phone: r.phone || '', active: r.active, createdAt: r.created_at };
}

module.exports = { mapUser };
