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
import { parseReference } from '../src/utils/reference';
import { buildStoryQuiz } from '../src/utils/storyQuiz';
import { parseBibleProjectVideoUrl } from '../src/utils/video';
import { AppAlert, useAppDialogStore } from '../src/services/appDialog';
import { getStory, getStoryVideoThumbnail } from '../src/data/stories';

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

  it('chooses the non-dramatized Berean audio Bible as the default narrator', () => {
    const { findDefaultYouVersionAudioBible } = jest.requireActual('../src/services/youversion');
    const defaultBible = {
      stableId: 'berean-audio',
      title: 'Berean Standard Audio Bible (Non-drama)',
      dramatized: false,
    };
    expect(
      findDefaultYouVersionAudioBible([
        { stableId: 'drama', title: 'Berean Standard Audio Bible', dramatized: true },
        { stableId: 'other', title: 'Another Bible Audio', dramatized: false },
        defaultBible,
      ])
    ).toBe(defaultBible);
    expect(findDefaultYouVersionAudioBible([])).toBeNull();
  });

  it('parses single verses, ranges, and chapter-only references safely', () => {
    expect(parseReference('John 3:16-18')).toEqual({
      book: 43,
      chapter: 3,
      verse: 16,
      endVerse: 18,
    });
    expect(parseReference('Psalm 23')).toEqual({
      book: 19,
      chapter: 23,
      verse: null,
      endVerse: null,
    });
    expect(parseReference('John 3:18-16')).toBeNull();
  });

  it('builds three story-specific quiz questions with a correct choice in each', () => {
    const story = getStory('noah');
    const quiz = buildStoryQuiz(story, () => 0);
    expect(quiz).toHaveLength(3);
    expect(quiz.every((question) => question.choices.some((choice) => choice.id === story.id))).toBe(true);
    expect(quiz[2].choices.find((choice) => choice.id === story.id).label).toBe(story.summary);
  });

  it('resolves BibleProject video URLs from structured page metadata', () => {
    const html = '<script type="application/ld+json">{"@graph":[{"@type":"VideoObject","contentUrl":"https:\\/\\/stream.example/video/1080p.mp4"}]}</script>';
    expect(parseBibleProjectVideoUrl(html)).toBe('https://stream.example/video/1080p.mp4');
    expect(getStoryVideoThumbnail('creation')).toMatch(/^https:\/\/.+\.jpg$/);
  });

  it('routes alerts through the global dialog state', () => {
    AppAlert.alert('Saved', 'Your changes are ready.');
    expect(useAppDialogStore.getState().dialog).toMatchObject({
      title: 'Saved',
      message: 'Your changes are ready.',
    });
    useAppDialogStore.getState().close();
    expect(useAppDialogStore.getState().dialog).toBeNull();
  });

  it('rejects unsupported backups before opening the local database', async () => {
    await expect(restoreUserBackup({})).rejects.toThrow('Unsupported or invalid Versea backup format.');
    expect(getDb).not.toHaveBeenCalled();
  });
});
