import { useCallback, useEffect, useState } from 'react';
import { VERSIONS } from '../data/versions';
import { listTranslations } from '../db/seed';
import { listYouVersionBibles } from '../services/youversion';
import { useSettings } from '../store/settings';

// Bundled versions, imported versions, and YouVersion versions available to this app key.
export function useVersions() {
  const allowOnlineContent = useSettings((state) => state.allowOnlineContent);
  const [versions, setVersions] = useState(
    VERSIONS.map((v) => ({ id: v.id, abbr: v.abbr, name: v.name, language: v.language, note: v.note, source: 'bundled', loaded: false }))
  );
  const [onlineError, setOnlineError] = useState(null);

  const refresh = useCallback(async () => {
    const rows = await listTranslations();
    const loadedIds = new Set(rows.map((r) => r.id));
    let online = [];
    try {
      if (allowOnlineContent) online = await listYouVersionBibles();
      setOnlineError(null);
    } catch (error) {
      setOnlineError(error);
    }
    const bundled = VERSIONS.map((v) => ({
      id: v.id,
      abbr: v.abbr,
      name: v.name,
      language: v.language,
      note: v.note,
      source: 'bundled',
      loaded: loadedIds.has(v.id),
    }));
    const imported = rows
      .filter((r) => r.source === 'imported')
      .map((r) => ({
        id: r.id,
        abbr: r.abbr,
        name: r.name,
        language: r.language,
        attribution: r.attribution,
        note: 'Imported',
        source: 'imported',
        loaded: true,
      }));
    setVersions([...bundled, ...imported, ...online]);
  }, [allowOnlineContent]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { versions, refresh, onlineError };
}
