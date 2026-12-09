const ALLOWED_TAGS = new Set(['p', 'br', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'blockquote']);
const VOID_TAGS = new Set(['br']);

function escapeTag(tag) {
  return tag.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function sanitizeLegalHtml(value) {
  const input = String(value || '').slice(0, 100_000).replace(/<!--[\s\S]*?-->/g, '');
  return input.replace(/<[^>]*>/g, rawTag => {
    const match = rawTag.match(/^<\s*(\/?)\s*([a-zA-Z0-9-]+)/);
    if (!match) return escapeTag(rawTag);
    const closing = match[1] === '/';
    const name = match[2].toLowerCase();
    if (!ALLOWED_TAGS.has(name)) return escapeTag(rawTag);
    if (VOID_TAGS.has(name)) return '<br>';
    return closing ? `</${name}>` : `<${name}>`;
  });
}

module.exports = sanitizeLegalHtml;
