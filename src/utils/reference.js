import { BOOKS } from '../data/books';

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

// Parses "John 3:16", "1 cor 13", "gen1:1" into { book, chapter, verse }.
// Returns null when the text is not a reference.
export function parseReference(input) {
  const m = (input || '').trim().match(/^((?:[1-3]\s*)?[a-z][a-z\s.]*?)\s*(\d+)(?:\s*:\s*(\d+)(?:\s*-\s*(\d+))?)?$/i);
  if (!m) return null;
  const key = norm(m[1]);
  if (key.length < 2) return null;
  const book =
    BOOKS.find((b) => norm(b.name) === key || norm(b.abbr) === key) ||
    BOOKS.find((b) => norm(b.name).startsWith(key));
  if (!book) return null;
  const chapter = Number(m[2]);
  if (chapter < 1 || chapter > book.chapters) return null;
  const verse = m[3] ? Number(m[3]) : null;
  const endVerse = m[4] ? Number(m[4]) : null;
  if ((verse != null && verse < 1) || (endVerse != null && (!verse || endVerse < verse))) return null;
  return { book: book.id, chapter, verse, endVerse };
}
