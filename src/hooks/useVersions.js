import { useCallback, useEffect, useState } from 'react';
import { VERSIONS } from '../data/versions';
import { listTranslations } from '../db/seed';
import { isOfflineDownloadFresh, listOnlineBibles } from '../services/onlineBible';
import { useSettings } from '../store/settings';

// Bundled versions, imported versions, and online versions available to this app.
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
      if (allowOnlineContent) online = await listOnlineBibles();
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
    const downloaded = rows
      .filter((r) => r.source === 'downloaded')
      .map((r) => {
        const offlineAvailable = isOfflineDownloadFresh(r.id, r.loaded_at);
        return {
          id: r.id,
          abbr: r.abbr,
          name: r.name,
          language: r.language,
          attribution: r.attribution,
          note: offlineAvailable
            ? 'Downloaded for offline use'
            : 'Offline copy expired; connect to the internet and refresh it',
          source: 'downloaded',
          loaded: offlineAvailable,
          offlineAvailable,
          downloadedAt: r.loaded_at,
        };
      });
    const downloadedIds = new Set(downloaded.map((version) => version.id));
    const availableOnline = online.filter((version) => !downloadedIds.has(version.id));
    setVersions([...bundled, ...imported, ...downloaded, ...availableOnline]);
  }, [allowOnlineContent]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { versions, refresh, onlineError };
}
