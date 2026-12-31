jest.mock('../src/db/db', () => ({ getDb: jest.fn() }));
jest.mock('../src/db/queries', () => ({ getUserBackupData: jest.fn() }));
jest.mock('../src/store/settings', () => ({
  useSettings: { getState: () => ({ allowOnlineContent: true }) },
}));
jest.mock('../src/services/apiBible', () => ({
  listApiBibleBibles: () => [],
  getApiBibleChapter: jest.fn(),
}));
jest.mock('../src/services/crossway', () => ({
  listCrosswayBibles: () => [],
  getCrosswayChapter: jest.fn(),
}));
jest.mock('../src/services/youversion', () => ({
  isYouVersionConfigured: () => false,
  listYouVersionBibles: jest.fn(),
  getYouVersionChapter: jest.fn(),
}));
jest.mock('expo-file-system', () => ({
  File: class File {},
  Paths: { cache: {} },
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));
jest.mock('../src/services/journalImages', () => ({
  deleteJournalImages: jest.fn(),
  restoreJournalImage: jest.fn(),
}));
jest.mock('../src/services/prayerReminders', () => ({
  cancelPrayerReminder: jest.fn(),
}));
jest.mock('../src/store/vigil', () => ({
  PRAYER_CATEGORIES: [{ id: 'request' }],
  normalizePrayer: (prayer) => prayer,
  useVigilStore: { getState: () => ({ prayers: [] }), setState: jest.fn() },
}));

import { canDownloadOnlineVersion, isOfflineDownloadFresh } from '../src/services/onlineBible';
import { getDb } from '../src/db/db';
import { restoreUserBackup } from '../src/services/backup';

describe('release provider safeguards', () => {
  it('allows approved providers for 30 days and rejects expired or invalid downloads', () => {
    const now = Date.now();
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    expect(canDownloadOnlineVersion('api:translation')).toBe(true);
    expect(canDownloadOnlineVersion('esv:esv')).toBe(true);
    expect(canDownloadOnlineVersion('yv:123')).toBe(true);
    expect(canDownloadOnlineVersion('unknown:translation')).toBe(false);
    expect(isOfflineDownloadFresh('api:translation', now - thirtyDays + 1000)).toBe(true);
    expect(isOfflineDownloadFresh('yv:123', now - thirtyDays - 1000)).toBe(false);
    expect(isOfflineDownloadFresh('esv:esv', now + 1000)).toBe(false);
  });

  it('parses API.Bible and Crossway verse markers', () => {
    const { parseApiBibleChapter } = jest.requireActual('../src/services/apiBible');
    const { parseCrosswayChapter } = jest.requireActual('../src/services/crossway');
    expect(parseApiBibleChapter('[1] In the beginning [2] God created')).toEqual([
      { verse: 1, text: 'In the beginning' },
      { verse: 2, text: 'God created' },
    ]);
    expect(parseCrosswayChapter('[1] The Lord is near. [2] He is good.')).toEqual([
      { verse: 1, text: 'The Lord is near.' },
      { verse: 2, text: 'He is good.' },
    ]);
  });

  it('parses YouVersion verse HTML and decodes entities', () => {
    const { parseYouVersionVerseHtml } = jest.requireActual('../src/services/youversion');
    expect(
      parseYouVersionVerseHtml(
        '<span class="yv-v" v="1"></span>Love &amp; peace.<span class="yv-v" v="2"></span>Be kind.'
      )
    ).toEqual([
      { verse: 1, text: 'Love & peace.' },
      { verse: 2, text: 'Be kind.' },
    ]);
  });

  it('rejects unsupported backups before opening the local database', async () => {
    await expect(restoreUserBackup({})).rejects.toThrow('Unsupported or invalid Versea backup format.');
    expect(getDb).not.toHaveBeenCalled();
  });
});
