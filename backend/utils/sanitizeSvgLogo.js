const ALLOWED_ELEMENTS = new Set([
  'svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon',
  'text', 'tspan', 'defs', 'lineargradient', 'radialgradient', 'stop', 'clippath',
  'mask', 'title', 'desc',
]);

const FORBIDDEN_CONTENT = [
  /<!doctype/i,
  /<!entity/i,
  /<\?xml-stylesheet/i,
  /<\s*(script|foreignobject|iframe|object|embed|image|use|a|style|link|audio|video|canvas|animate|set)\b/i,
  /\son[a-z0-9_-]+\s*=/i,
  /\s(?:href|xlink:href)\s*=/i,
  /\sstyle\s*=/i,
  /(?:javascript|vbscript|data)\s*:/i,
  /url\s*\(/i,
  /@import/i,
  /expression\s*\(/i,
];

function sanitizeSvgLogo(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 20 || buffer.length > 3 * 1024 * 1024) return null;
  let svg = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
  if (!svg || svg.includes('\u0000') || svg.includes('\uFFFD')) return null;
  if (!/^<\?xml[\s\S]*?\?>\s*<svg\b/i.test(svg) && !/^<svg\b/i.test(svg)) return null;
  if (!/<\/svg>\s*$/i.test(svg) || FORBIDDEN_CONTENT.some(pattern => pattern.test(svg))) return null;

  const withoutComments = svg
    .replace(/^<\?xml[\s\S]*?\?>\s*/i, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  const tagPattern = /<\s*\/?\s*([a-zA-Z][\w:-]*)\b/g;
  let match;
  while ((match = tagPattern.exec(withoutComments))) {
    const tag = match[1].toLowerCase();
    if (tag.includes(':') || !ALLOWED_ELEMENTS.has(tag)) return null;
  }
  return Buffer.from(withoutComments, 'utf8');
}

module.exports = sanitizeSvgLogo;
