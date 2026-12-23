import { useCallback, useEffect, useRef, useState } from 'react';

export function useSleepTimer(onExpire) {
  const [endsAt, setEndsAt] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    if (!endsAt) return undefined;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemainingSeconds(remaining);
      if (remaining === 0) {
        setEndsAt(null);
        onExpireRef.current();
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [endsAt]);

  const setMinutes = useCallback((minutes) => {
    setEndsAt(Date.now() + minutes * 60 * 1000);
  }, []);
  const cancel = useCallback(() => {
    setEndsAt(null);
    setRemainingSeconds(0);
  }, []);

  return { remainingSeconds, setMinutes, cancel };
}
