import { useCallback, useEffect, useState } from 'react';
import {
  getChapterBookmarks,
  getChapterHighlights,
  getChapterNoteVerses,
  getChapterVerses,
} from '../db/queries';
import { getYouVersionChapter } from '../services/youversion';

// Loads a chapter plus the user's highlights, bookmarks and notes for it.
export function useChapter(version, book, chapter, enabled = true) {
  const key = `${version}:${book}:${chapter}`;
  const [data, setData] = useState({
    key: null,
    verses: [],
    highlights: {},
    bookmarks: new Set(),
    noteVerses: new Set(),
    attribution: null,
    error: null,
  });
  const remoteId = version.startsWith('yv:') ? version.slice(3) : null;

  const load = useCallback(async () => {
    const [chapterData, highlights, bookmarks, noteVerses] = await Promise.all([
      remoteId ? getYouVersionChapter(remoteId, book, chapter) : getChapterVerses(version, book, chapter),
      getChapterHighlights(book, chapter),
      getChapterBookmarks(book, chapter),
      getChapterNoteVerses(book, chapter),
    ]);
    return {
      key,
      verses: remoteId ? chapterData.verses : chapterData,
      highlights,
      bookmarks,
      noteVerses,
      attribution: remoteId ? chapterData.attribution : null,
      error: null,
    };
  }, [version, book, chapter, key, remoteId]);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    load()
      .then((next) => {
        if (!cancelled) setData(next);
      })
      .catch((error) => {
        if (!cancelled) {
          setData({
            key,
            verses: [],
            highlights: {},
            bookmarks: new Set(),
            noteVerses: new Set(),
            attribution: null,
            error,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, load]);

  const refresh = useCallback(async () => {
    try {
      const next = await load();
      setData(next);
    } catch (error) {
      setData({
        key,
        verses: [],
        highlights: {},
        bookmarks: new Set(),
        noteVerses: new Set(),
        attribution: null,
        error,
      });
    }
  }, [key, load]);

  const current = data.key === key;
  return {
    loading: !current,
    verses: current ? data.verses : [],
    highlights: current ? data.highlights : {},
    bookmarks: current ? data.bookmarks : new Set(),
    noteVerses: current ? data.noteVerses : new Set(),
    attribution: current ? data.attribution : null,
    error: current ? data.error : null,
    refresh,
  };
}
