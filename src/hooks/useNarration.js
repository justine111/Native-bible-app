import { useCallback, useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';

// Reads a list of verses aloud with the device's text-to-speech voice, one verse
// at a time, so the UI can follow along and the reader can pause, skip or resume
// from any verse. Works for every chapter in every version, offline.
//
// verses: [{ verse, text }]   title: spoken first when starting from the top
export function useNarration({ verses, title, rate = 1, voiceId, voiceLanguage, onFinished }) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'playing' | 'paused'
  const [index, setIndex] = useState(null); // index into verses; -1 while the title is read
  const runRef = useRef(0);
  const indexRef = useRef(0);
  const live = useRef({});
  live.current = { verses, title, rate, voiceId, voiceLanguage, onFinished };

  const speakOptions = () => {
    const { rate: r, voiceId: v, voiceLanguage: language } = live.current;
    const opts = { language: language || 'en-US', rate: r };
    if (v) opts.voice = v;
    return opts;
  };

  const speakFrom = useCallback((start, withTitle) => {
    runRef.current += 1;
    const token = runRef.current;
    Speech.stop();
    setStatus('playing');

    const fail = () => {
      if (token === runRef.current) {
        setStatus('idle');
        setIndex(null);
      }
    };

    const next = (i) => {
      if (token !== runRef.current) return;
      const list = live.current.verses;
      if (i >= list.length) {
        setStatus('idle');
        setIndex(null);
        indexRef.current = 0;
        if (live.current.onFinished) live.current.onFinished();
        return;
      }
      indexRef.current = i;
      setIndex(i);
      Speech.speak(list[i].text, { ...speakOptions(), onDone: () => next(i + 1), onError: fail });
    };

    const { title: t } = live.current;
    if (withTitle && t) {
      setIndex(-1);
      Speech.speak(t, { ...speakOptions(), onDone: () => next(start), onError: fail });
    } else {
      next(start);
    }
  }, []);

  const play = useCallback(() => {
    if (!live.current.verses.length) return;
    if (status === 'paused') speakFrom(indexRef.current, false);
    else speakFrom(0, true);
  }, [speakFrom, status]);

  const playFrom = useCallback(
    (verseIndex) => {
      if (live.current.verses.length) speakFrom(Math.max(0, verseIndex), false);
    },
    [speakFrom]
  );

  const pause = useCallback(() => {
    runRef.current += 1;
    Speech.stop();
    setStatus('paused');
  }, []);

  const stop = useCallback(() => {
    runRef.current += 1;
    Speech.stop();
    indexRef.current = 0;
    setStatus('idle');
    setIndex(null);
  }, []);

  const skip = useCallback(
    (delta) => {
      const last = live.current.verses.length - 1;
      const target = Math.min(last, Math.max(0, indexRef.current + delta));
      if (status === 'playing') speakFrom(target, false);
      else {
        indexRef.current = target;
        setIndex(target);
        setStatus('paused');
      }
    },
    [speakFrom, status]
  );

  useEffect(
    () => () => {
      runRef.current += 1;
      Speech.stop();
    },
    []
  );

  return { status, index, play, playFrom, pause, stop, skip };
}
