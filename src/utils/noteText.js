// Rich-editor HTML is stored in the body; checklist items remain serialized text lines at the end.
const TODO = /^- \[( |x|X)\] ?(.*)$/;

export function parseNoteBody(body = '') {
  const text = [];
  const todos = [];
  String(body)
    .split('\n')
    .forEach((line) => {
      const m = line.match(TODO);
      if (m) todos.push({ text: m[2], checked: m[1].toLowerCase() === 'x' });
      else text.push(line);
    });
  return { text: text.join('\n').replace(/\s+$/, ''), todos };
}

export function toEditorHtml(value = '') {
  const input = String(value);
  if (/<\/?[a-z][\s\S]*?>/i.test(input)) return input;
  return escapeHtmlText(input)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\n/g, '<br>');
}

export function escapeHtmlText(text = '') {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function htmlToPlainText(value = '') {
  return String(value)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|blockquote|h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function serializeNoteBody(text = '', todos = []) {
  const items = todos.filter((t) => t.text.trim().length > 0);
  const lines = items.map((t) => `- [${t.checked ? 'x' : ' '}] ${t.text.trim()}`);
  const head = text.replace(/\s+$/, '');
  if (!lines.length) return head;
  return head ? `${head}\n\n${lines.join('\n')}` : lines.join('\n');
}

export function parseTags(value = '') {
  const list = Array.isArray(value) ? value : String(value).split(/[,\s]+/);
  return [...new Set(list.map((t) => t.replace(/^#/, '').trim().toLowerCase()).filter(Boolean))];
}

export const tagsToString = (tags) => parseTags(tags).join(',');

export function noteSnippet(text = '', max = 150) {
  const flat = htmlToPlainText(text).replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max).trimEnd()}\u2026` : flat;
}

export function relativeDate(ts, now = Date.now()) {
  const days = Math.floor((startOfDay(now) - startOfDay(ts)) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Rough card height, used to balance the two columns of the notes grid.
export function estimateNoteHeight(note) {
  const { text, todos } = parseNoteBody(note.body);
  return 70 + Math.min(htmlToPlainText(text).length, 150) / 2.4 + Math.min(todos.length, 3) * 24 + (note.book ? 32 : 0);
}
