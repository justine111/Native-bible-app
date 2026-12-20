import { useCallback, useEffect, useState } from 'react';
import {
  getChapterBookmarks,
  getChapterHighlights,
  getChapterNoteVerses,
  getChapterVerses,
} from '../db/queries';

// Loads a chapter plus the user's highlights, bookmarks and notes for it.
export function useChapter(version, book, chapter, enabled = true) {
  const key = `${version}:${book}:${chapter}`;
  const [data, setData] = useState({ key: null, verses: [], highlights: {}, bookmarks: new Set(), noteVerses: new Set() });

  const load = useCallback(async () => {
    const [verses, highlights, bookmarks, noteVerses] = await Promise.all([
      getChapterVerses(version, book, chapter),
      getChapterHighlights(book, chapter),
      getChapterBookmarks(book, chapter),
      getChapterNoteVerses(book, chapter),
    ]);
    return { key, verses, highlights, bookmarks, noteVerses };
  }, [version, book, chapter, key]);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    load().then((next) => {
      if (!cancelled) setData(next);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, load]);

  const refresh = useCallback(async () => {
    const next = await load();
    setData(next);
  }, [load]);

  const current = data.key === key;
  return {
    loading: !current,
    verses: current ? data.verses : [],
    highlights: current ? data.highlights : {},
    bookmarks: current ? data.bookmarks : new Set(),
    noteVerses: current ? data.noteVerses : new Set(),
    refresh,
  };
}
