import { useCallback, useEffect, useState } from 'react';
import { VERSIONS } from '../data/versions';
import { listTranslations } from '../db/seed';

// Bundled versions (loaded or not) plus any versions the user imported.
export function useVersions() {
  const [versions, setVersions] = useState(
    VERSIONS.map((v) => ({ id: v.id, abbr: v.abbr, name: v.name, note: v.note, source: 'bundled', loaded: false }))
  );

  const refresh = useCallback(async () => {
    const rows = await listTranslations();
    const loadedIds = new Set(rows.map((r) => r.id));
    const bundled = VERSIONS.map((v) => ({
      id: v.id,
      abbr: v.abbr,
      name: v.name,
      note: v.note,
      source: 'bundled',
      loaded: loadedIds.has(v.id),
    }));
    const imported = rows
      .filter((r) => r.source === 'imported')
      .map((r) => ({ id: r.id, abbr: r.abbr, name: r.name, note: 'Imported', source: 'imported', loaded: true }));
    setVersions([...bundled, ...imported]);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { versions, refresh };
}
