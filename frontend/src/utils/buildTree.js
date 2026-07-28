export default function buildTree(categories) {
  const byId = new Map(categories.map(c => [c.id, { ...c, children: [] }]))
  const roots = []
  byId.forEach(cat => {
    if (cat.parentId && byId.has(cat.parentId)) byId.get(cat.parentId).children.push(cat)
    else roots.push(cat)
  })
  return roots
}
