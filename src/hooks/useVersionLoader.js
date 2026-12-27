import { useEffect, useState } from 'react';
import { ensureVersion } from '../db/seed';
import { isOnlineVersion } from '../services/onlineBible';

// Loads a bundled version into SQLite the first time it is used.
export function useVersionLoader(versionId) {
  const [state, setState] = useState({ ready: false, progress: 0, error: null });

  useEffect(() => {
    let cancelled = false;
    if (isOnlineVersion(versionId)) {
      setState({ ready: true, progress: 1, error: null });
      return () => {
        cancelled = true;
      };
    }
    setState({ ready: false, progress: 0, error: null });
    ensureVersion(versionId, (progress) => {
      if (!cancelled) setState((s) => (s.ready ? s : { ...s, progress }));
    })
      .then(() => {
        if (!cancelled) setState({ ready: true, progress: 1, error: null });
      })
      .catch((error) => {
        if (!cancelled) setState({ ready: false, progress: 0, error });
      });
    return () => {
      cancelled = true;
    };
  }, [versionId]);

  return state;
}
