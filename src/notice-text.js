export function noticeLink(value) {
  try {
    const url = new URL(value.trim());
    if (['https:','http:'].includes(url.protocol)) return url.href;
  } catch {
    return null;
  }
  return null;
}

export function parseNoticeText(value, depth = 0) {
  if (depth >= 8) return [value];
  const pattern = /\[([^\n]+?)\]\(([^()\s]+)\)|\*\*(.+?)\*\*|__(.+?)__|\+\+(.+?)\+\+/gs;
  const parts = [];
  let end = 0;
  for (const match of value.matchAll(pattern)) {
    const [raw,label,url,bold,italic,underline] = match;
    const href = url && noticeLink(url);
    if (url && !href) continue;
    if (match.index > end) parts.push(value.slice(end,match.index));
    if (href) parts.push({ tag:'a', href, children:[label] });
    else {
      const tag = bold ? 'strong' : italic ? 'em' : 'u';
      parts.push({ tag, children:parseNoticeText(bold ?? italic ?? underline,depth + 1) });
    }
    end = match.index + raw.length;
  }
  if (end < value.length) parts.push(value.slice(end));
  return parts;
}

export function plainNoticeText(parts) {
  return parts.map(part => typeof part === 'string' ? part : plainNoticeText(part.children)).join('');
}
