import { useEffect, useState } from 'react';
import { getLocalDayNumber } from '../data/dailyBackgrounds';
import { getDailyPhoto } from '../services/dailyPhoto';
import { useSettings } from '../store/settings';

// Today's photo from Wikimedia Commons. Returns { source: null } until it loads, when
// online content is off, or when the phone is offline, so the caller can use the bundled photos.
export function useDailyPhoto() {
  const allowOnlineContent = useSettings((state) => state.allowOnlineContent);
  const day = getLocalDayNumber();
  const [photo, setPhoto] = useState({ source: null, credit: null });

  useEffect(() => {
    let alive = true;
    if (!allowOnlineContent) {
      setPhoto({ source: null, credit: null });
      return undefined;
    }
    getDailyPhoto()
      .then((result) => {
        if (alive && result) setPhoto(result);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [allowOnlineContent, day]);

  return photo;
}
