import { useCallback, useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';
import { useEventListener } from 'expo';
import { useVideoPlayer } from 'expo-video';
import { getYouVersionAudioChapter } from '../services/youversion';

function verseNumber(passageId) {
  const value = String(passageId || '').split('.').pop();
  const number = Number(value);
  return Number.isInteger(number) ? number : null;
}

function timingForVerse(timings, verse) {
  return timings.find((timing) => verseNumber(timing.passage_id) === verse);
}

// Reads a list of verses aloud with the device's text-to-speech voice, one verse
// at a time, so the UI can follow along and the reader can pause, skip or resume
// from any verse. Works for every chapter in every version, offline.
//
// verses: [{ verse, text }]   title: spoken first when starting from the top
export function useNarration({
  verses,
  title,
  rate = 1,
  voiceId,
  voiceLanguage,
  audioBibleStableId,
  book,
  chapter,
  onFinished,
  onError,
}) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'playing' | 'paused'
  const [index, setIndex] = useState(null); // index into verses; -1 while the title is read
  const runRef = useRef(0);
  const indexRef = useRef(0);
  const audioChapterRef = useRef(null);
  const activeSourceRef = useRef('speech');
  const player = useVideoPlayer(null, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.25;
  });
  const live = useRef({});
  live.current = {
    verses,
    title,
    rate,
    voiceId,
    voiceLanguage,
    audioBibleStableId,
    book,
    chapter,
    onFinished,
    onError,
  };

  const speakOptions = () => {
    const { rate: r, voiceId: v, voiceLanguage: language } = live.current;
    const opts = { language: language || 'en-US', rate: r };
    if (v) opts.voice = v;
    return opts;
  };

  const speakFrom = useCallback((start, withTitle) => {
    runRef.current += 1;
    const token = runRef.current;
    activeSourceRef.current = 'speech';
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

  const playAudio = useCallback(
    async (startIndex, resume) => {
      const token = ++runRef.current;
      const current = live.current;
      const key = `${current.audioBibleStableId}:${current.book}:${current.chapter}`;
      activeSourceRef.current = 'audio';
      setStatus('playing');
      try {
        let chapterData = audioChapterRef.current;
        if (!chapterData || chapterData.key !== key) {
          const loaded = await getYouVersionAudioChapter(
            current.audioBibleStableId,
            current.book,
            current.chapter
          );
          if (token !== runRef.current) return;
          await player.replaceAsync(loaded.url);
          if (token !== runRef.current) return;
          chapterData = { ...loaded, key };
          audioChapterRef.current = chapterData;
        }

        player.playbackRate = current.rate;
        if (!resume) {
          const verse = current.verses[startIndex]?.verse;
          const timing = timingForVerse(chapterData.timings, verse);
          player.currentTime = timing ? timing.start_ms / 1000 : 0;
          setIndex(startIndex);
          indexRef.current = startIndex;
        }
        player.play();
      } catch (error) {
        if (token === runRef.current) {
          setStatus('idle');
          setIndex(null);
          if (live.current.onError) live.current.onError(error);
        }
      }
    },
    [player]
  );

  const play = useCallback(() => {
    if (live.current.audioBibleStableId) {
      if (status === 'paused') playAudio(indexRef.current, true);
      else playAudio(0, false);
      return;
    }
    if (!live.current.verses.length) return;
    if (status === 'paused') speakFrom(indexRef.current, false);
    else speakFrom(0, true);
  }, [playAudio, speakFrom, status]);

  const playFrom = useCallback(
    (verseIndex) => {
      if (live.current.audioBibleStableId) {
        playAudio(Math.max(0, verseIndex), false);
        return;
      }
      if (live.current.verses.length) speakFrom(Math.max(0, verseIndex), false);
    },
    [playAudio, speakFrom]
  );

  const pause = useCallback(() => {
    runRef.current += 1;
    if (activeSourceRef.current === 'audio') player.pause();
    else Speech.stop();
    setStatus('paused');
  }, [player]);

  const stop = useCallback(() => {
    runRef.current += 1;
    player.pause();
    player.currentTime = 0;
    Speech.stop();
    indexRef.current = 0;
    setStatus('idle');
    setIndex(null);
  }, [player]);

  const skip = useCallback(
    (delta) => {
      const last = live.current.verses.length - 1;
      const target = Math.min(last, Math.max(0, indexRef.current + delta));
      if (activeSourceRef.current === 'audio') {
        const chapterData = audioChapterRef.current;
        const verse = live.current.verses[target]?.verse;
        const timing = timingForVerse(chapterData?.timings || [], verse);
        if (timing) player.currentTime = timing.start_ms / 1000;
        indexRef.current = target;
        setIndex(target);
        if (status === 'playing') player.play();
        else setStatus('paused');
        return;
      }
      if (status === 'playing') speakFrom(target, false);
      else {
        indexRef.current = target;
        setIndex(target);
        setStatus('paused');
      }
    },
    [player, speakFrom, status]
  );

  useEventListener(player, 'timeUpdate', (payload) => {
    if (activeSourceRef.current !== 'audio') return;
    const chapterData = audioChapterRef.current;
    if (!chapterData) return;
    const currentMs = payload.currentTime * 1000;
    let timing = null;
    for (const item of chapterData.timings) {
      if (item.start_ms > currentMs) break;
      timing = item;
    }
    if (!timing) return;
    const verse = verseNumber(timing.passage_id);
    const nextIndex = live.current.verses.findIndex((item) => item.verse === verse);
    if (nextIndex >= 0 && nextIndex !== indexRef.current) {
      indexRef.current = nextIndex;
      setIndex(nextIndex);
    }
  });

  useEventListener(player, 'playToEnd', () => {
    if (activeSourceRef.current !== 'audio') return;
    setStatus('idle');
    setIndex(null);
    indexRef.current = 0;
    if (live.current.onFinished) live.current.onFinished();
  });

  useEffect(() => {
    if (!audioBibleStableId) return undefined;
    runRef.current += 1;
    player.pause();
    player.currentTime = 0;
    audioChapterRef.current = null;
    activeSourceRef.current = 'speech';
    setStatus('idle');
    setIndex(null);
    return undefined;
  }, [audioBibleStableId, book, chapter, player]);

  useEffect(
    () => () => {
      runRef.current += 1;
      Speech.stop();
      player.pause();
    },
    [player]
  );

  return { status, index, play, playFrom, pause, stop, skip };
}
