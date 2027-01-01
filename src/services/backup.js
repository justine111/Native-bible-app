import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { BOOKS, formatRef } from '../data/books';
import { getUserBackupData } from '../db/queries';
import { getDb } from '../db/db';
import { PRAYER_CATEGORIES, normalizePrayer, useVigilStore } from '../store/vigil';
import { cancelPrayerReminder } from './prayerReminders';
import { deleteJournalImages, restoreJournalImage } from './journalImages';

const BACKUP_FORMAT = 'versea-user-data';
const BACKUP_VERSION = 1;
const MAX_BACKUP_IMAGE_BYTES = 20 * 1024 * 1024;

function toMarkdown(data) {
  const sections = ['# Bible app backup', '', `Exported: ${data.exportedAt}`, '', '## Notes', ''];
  for (const note of data.notes) {
    const ref = note.book && note.chapter ? formatRef(note.book, note.chapter, note.verse, note.end_verse) : '';
    sections.push(`### ${note.title || ref || 'Untitled note'}`, '', note.body || '', '');
  }
  sections.push('## Highlights', '');
  for (const highlight of data.highlights) {
    sections.push(`- ${formatRef(highlight.book, highlight.chapter, highlight.verse)} (${highlight.color})`);
  }
  sections.push('', '## Bookmarks', '');
  for (const bookmark of data.bookmarks) {
    sections.push(`- ${formatRef(bookmark.book, bookmark.chapter, bookmark.verse)}`);
  }
  sections.push('', '## Memory verses', '');
  for (const item of data.memorizedVerses) {
    sections.push(`- ${formatRef(item.book, item.chapter, item.verse)} · next review ${new Date(item.next_review_at).toISOString()}`);
  }
  sections.push('', '## Reading plan', '');
  if (data.plan) {
    sections.push(`- ${data.plan.duration_days} days · started ${new Date(data.plan.started_at).toISOString()}`);
    for (const item of data.completedPlanChapters) {
      sections.push(`- Completed: ${formatRef(item.book, item.chapter)}`);
    }
  } else {
    sections.push('No active reading plan.');
  }
  sections.push('', '## Cross-references', '');
  for (const item of data.crossReferences) {
    sections.push(`- ${formatRef(item.source_book, item.source_chapter, item.source_verse)} → ${formatRef(item.target_book, item.target_chapter, item.target_verse)}${item.note ? ` · ${item.note}` : ''} (${item.attribution})`);
  }
  sections.push('', '## Story video links', '');
  for (const item of data.storyVideos) {
    sections.push(`- ${item.story_id}: ${item.source}`);
  }
  sections.push('', '## Prayers', '');
  for (const prayer of data.prayers) {
    sections.push(
      `### ${prayer.title || 'Untitled prayer'}${prayer.answered ? ' (answered)' : ''}`,
      '',
      prayer.body || '',
      ''
    );
  }
  sections.push('');
  return sections.join('\n');
}

function parseImages(value, label) {
  let images = value;
  if (images == null) {
    images = [];
  } else if (typeof images === 'string') {
    try {
      images = JSON.parse(images);
    } catch (error) {
      throw new Error(`${label} has invalid image data: ${error.message || error}`);
    }
  }
  if (!Array.isArray(images)) throw new Error(`${label} images must be a list.`);
  return images;
}

function imageExtension(uri) {
  const match = String(uri || '').split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i);
  const extension = (match?.[1] || 'jpg').toLowerCase();
  if (!['jpg', 'jpeg', 'png', 'webp'].includes(extension)) {
    throw new Error(`Unsupported journal image type: ${extension}.`);
  }
  return extension;
}

async function exportImages(value, label) {
  const images = parseImages(value, label);
  const result = [];
  for (const image of images) {
    if (!image || typeof image.uri !== 'string') {
      throw new Error(`${label} contains an invalid image attachment.`);
    }
    const file = new File(image.uri);
    if (!file.exists) throw new Error(`${label} contains an image file that is no longer available.`);
    if (file.size > MAX_BACKUP_IMAGE_BYTES) {
      throw new Error(`${label} contains an image larger than the 20 MB backup limit.`);
    }
    result.push({
      extension: imageExtension(image.uri),
      caption: typeof image.caption === 'string' ? image.caption : '',
      base64: await file.base64(),
    });
  }
  return result;
}

async function buildJsonBackup(data) {
  const vigil = useVigilStore.getState();
  return {
    ...data,
    backupFormat: BACKUP_FORMAT,
    backupVersion: BACKUP_VERSION,
    notes: await Promise.all(
      data.notes.map(async (note) => ({
        ...note,
        images: await exportImages(note.images, `Note ${note.id}`),
      }))
    ),
    prayers: await Promise.all(
      vigil.prayers.map(async (prayer) => ({
        ...prayer,
        images: await exportImages(prayer.images, `Prayer ${prayer.id}`),
      }))
    ),
    prayerStreakDays: vigil.streakDays,
    prayerLastActiveDate: vigil.lastActiveDate,
  };
}

function assertRecord(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value;
}

function assertInteger(value, label, min = 0) {
  if (!Number.isSafeInteger(value) || value < min) {
    throw new Error(`${label} must be an integer greater than or equal to ${min}.`);
  }
}

function assertText(value, label) {
  if (typeof value !== 'string') throw new Error(`${label} must be text.`);
}

function validReference(book, chapter, verse, label) {
  if (!Number.isInteger(book) || book < 1 || book > BOOKS.length) {
    throw new Error(`${label} has an invalid Bible book.`);
  }
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > BOOKS[book - 1].chapters) {
    throw new Error(`${label} has an invalid chapter.`);
  }
  if (verse != null && (!Number.isInteger(verse) || verse < 1)) {
    throw new Error(`${label} has an invalid verse.`);
  }
}

function validateBackup(data) {
  assertRecord(data, 'Backup');
  if (data.backupFormat !== BACKUP_FORMAT || data.backupVersion !== BACKUP_VERSION) {
    throw new Error('Unsupported or invalid Versea backup format.');
  }
  for (const key of ['notes', 'bookmarks', 'highlights', 'memorizedVerses', 'completedPlanChapters', 'crossReferences', 'storyVideos', 'prayers']) {
    if (!Array.isArray(data[key])) throw new Error(`Backup field "${key}" must be a list.`);
  }

  for (const [index, noteValue] of data.notes.entries()) {
    const note = assertRecord(noteValue, `Note ${index + 1}`);
    assertInteger(note.id, `Note ${index + 1} id`, 1);
    for (const field of ['title', 'body', 'tags', 'color', 'speaker']) assertText(note[field], `Note ${index + 1} ${field}`);
    assertInteger(note.created_at, `Note ${index + 1} created_at`);
    assertInteger(note.updated_at, `Note ${index + 1} updated_at`);
    if (note.pinned !== 0 && note.pinned !== 1) throw new Error(`Note ${index + 1} has an invalid pinned value.`);
    if (note.book != null) validReference(note.book, note.chapter, note.verse, `Note ${index + 1}`);
    else if (note.chapter != null || note.verse != null) throw new Error(`Note ${index + 1} has an incomplete Bible reference.`);
    if (note.end_verse != null && (!Number.isInteger(note.end_verse) || note.verse == null || note.end_verse < note.verse)) {
      throw new Error(`Note ${index + 1} has an invalid passage range.`);
    }
    parseImages(note.images, `Note ${index + 1}`);
  }

  for (const [index, bookmarkValue] of data.bookmarks.entries()) {
    const bookmark = assertRecord(bookmarkValue, `Bookmark ${index + 1}`);
    validReference(bookmark.book, bookmark.chapter, bookmark.verse, `Bookmark ${index + 1}`);
    assertInteger(bookmark.created_at, `Bookmark ${index + 1} created_at`);
  }
  for (const [index, highlightValue] of data.highlights.entries()) {
    const highlight = assertRecord(highlightValue, `Highlight ${index + 1}`);
    validReference(highlight.book, highlight.chapter, highlight.verse, `Highlight ${index + 1}`);
    assertText(highlight.color, `Highlight ${index + 1} color`);
  }
  for (const [index, memoryValue] of data.memorizedVerses.entries()) {
    const memory = assertRecord(memoryValue, `Memory verse ${index + 1}`);
    validReference(memory.book, memory.chapter, memory.verse, `Memory verse ${index + 1}`);
    for (const field of ['next_review_at', 'interval_days', 'repetitions', 'created_at']) {
      assertInteger(memory[field], `Memory verse ${index + 1} ${field}`);
    }
  }
  if (data.plan != null) {
    assertRecord(data.plan, 'Reading plan');
    assertInteger(data.plan.duration_days, 'Reading plan duration', 1);
    assertInteger(data.plan.started_at, 'Reading plan start');
  }
  for (const [index, completedValue] of data.completedPlanChapters.entries()) {
    const completed = assertRecord(completedValue, `Completed chapter ${index + 1}`);
    validReference(completed.book, completed.chapter, null, `Completed chapter ${index + 1}`);
    assertInteger(completed.completed_at, `Completed chapter ${index + 1} date`);
  }
  for (const [index, referenceValue] of data.crossReferences.entries()) {
    const reference = assertRecord(referenceValue, `Cross-reference ${index + 1}`);
    validReference(reference.source_book, reference.source_chapter, reference.source_verse, `Cross-reference ${index + 1}`);
    validReference(reference.target_book, reference.target_chapter, reference.target_verse, `Cross-reference ${index + 1}`);
    assertText(reference.note, `Cross-reference ${index + 1} note`);
    assertText(reference.attribution, `Cross-reference ${index + 1} attribution`);
  }
  for (const [index, videoValue] of data.storyVideos.entries()) {
    const video = assertRecord(videoValue, `Story video ${index + 1}`);
    assertText(video.story_id, `Story video ${index + 1} id`);
    assertText(video.source, `Story video ${index + 1} source`);
  }
  const categories = new Set(PRAYER_CATEGORIES.map((category) => category.id));
  for (const [index, prayerValue] of data.prayers.entries()) {
    const prayer = assertRecord(prayerValue, `Prayer ${index + 1}`);
    assertText(prayer.id, `Prayer ${index + 1} id`);
    assertText(prayer.title, `Prayer ${index + 1} title`);
    assertText(prayer.body, `Prayer ${index + 1} body`);
    if (!categories.has(prayer.category) || typeof prayer.answered !== 'boolean') {
      throw new Error(`Prayer ${index + 1} has invalid category or answered state.`);
    }
    if (prayer.verse != null) {
      assertRecord(prayer.verse, `Prayer ${index + 1} verse`);
      validReference(prayer.verse.book, prayer.verse.chapter, prayer.verse.verse, `Prayer ${index + 1} verse`);
    }
    parseImages(prayer.images, `Prayer ${index + 1}`);
  }
  assertInteger(data.prayerStreakDays, 'Prayer streak');
  if (data.prayerLastActiveDate != null && typeof data.prayerLastActiveDate !== 'string') {
    throw new Error('Prayer last-active date must be text or null.');
  }
}

async function restoreImages(images, createdImages) {
  const restored = [];
  for (const image of images) {
    const restoredImage = await restoreJournalImage(image);
    createdImages.push(restoredImage);
    restored.push(restoredImage);
  }
  return restored;
}

export async function restoreUserBackup(data) {
  validateBackup(data);
  const createdImages = [];
  try {
    const notes = await Promise.all(
      data.notes.map(async (note) => ({
        ...note,
        images: JSON.stringify(await restoreImages(note.images, createdImages)),
      }))
    );
    const prayers = await Promise.all(
      data.prayers.map(async (prayer) => ({
        ...normalizePrayer(prayer),
        images: await restoreImages(prayer.images, createdImages),
        reminder: {
          ...normalizePrayer(prayer).reminder,
          enabled: false,
          notificationId: null,
        },
      }))
    );
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      for (const table of [
        'notes',
        'bookmarks',
        'highlights',
        'memorized_verses',
        'reading_plan_state',
        'reading_plan_done',
        'cross_references',
        'story_videos',
      ]) {
        await db.runAsync(`DELETE FROM ${table}`);
      }
      for (const note of notes) {
        await db.runAsync(
          'INSERT INTO notes (id, title, body, book, chapter, verse, end_verse, tags, pinned, color, images, speaker, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [note.id, note.title, note.body, note.book, note.chapter, note.verse, note.end_verse ?? null, note.tags, note.pinned, note.color, note.images, note.speaker, note.created_at, note.updated_at]
        );
      }
      for (const bookmark of data.bookmarks) {
        await db.runAsync(
          'INSERT INTO bookmarks (book, chapter, verse, created_at) VALUES (?, ?, ?, ?)',
          [bookmark.book, bookmark.chapter, bookmark.verse, bookmark.created_at]
        );
      }
      for (const highlight of data.highlights) {
        await db.runAsync(
          'INSERT INTO highlights (book, chapter, verse, color) VALUES (?, ?, ?, ?)',
          [highlight.book, highlight.chapter, highlight.verse, highlight.color]
        );
      }
      for (const memory of data.memorizedVerses) {
        await db.runAsync(
          'INSERT INTO memorized_verses (book, chapter, verse, next_review_at, interval_days, repetitions, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [memory.book, memory.chapter, memory.verse, memory.next_review_at, memory.interval_days, memory.repetitions, memory.created_at]
        );
      }
      if (data.plan) {
        await db.runAsync(
          'INSERT INTO reading_plan_state (id, duration_days, started_at) VALUES (1, ?, ?)',
          [data.plan.duration_days, data.plan.started_at]
        );
      }
      for (const completed of data.completedPlanChapters) {
        await db.runAsync(
          'INSERT INTO reading_plan_done (book, chapter, completed_at) VALUES (?, ?, ?)',
          [completed.book, completed.chapter, completed.completed_at]
        );
      }
      for (const reference of data.crossReferences) {
        await db.runAsync(
          'INSERT INTO cross_references (source_book, source_chapter, source_verse, target_book, target_chapter, target_verse, note, attribution) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [reference.source_book, reference.source_chapter, reference.source_verse, reference.target_book, reference.target_chapter, reference.target_verse, reference.note, reference.attribution]
        );
      }
      for (const video of data.storyVideos) {
        await db.runAsync(
          'INSERT INTO story_videos (story_id, source) VALUES (?, ?)',
          [video.story_id, video.source]
        );
      }
    });
    const previousPrayers = useVigilStore.getState().prayers;
    await Promise.all(previousPrayers.map((prayer) => cancelPrayerReminder(prayer.reminder?.notificationId)));
    useVigilStore.setState({
      prayers,
      streakDays: data.prayerStreakDays,
      lastActiveDate: data.prayerLastActiveDate,
    });
    return { notes: notes.length, prayers: prayers.length };
  } catch (error) {
    await deleteJournalImages(createdImages);
    throw error;
  }
}

export async function shareUserBackup(format) {
  const data = await getUserBackupData();
  const isJson = format === 'json';
  const vigil = useVigilStore.getState();
  data.prayers = vigil.prayers;
  const filename = `bible-backup-${new Date().toISOString().slice(0, 10)}.${isJson ? 'json' : 'md'}`;
  const file = new File(Paths.cache, filename);
  await file.write(
    isJson
      ? JSON.stringify(await buildJsonBackup(data), null, 2)
      : toMarkdown(data)
  );
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('File sharing is not available on this device.');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: isJson ? 'application/json' : 'text/markdown',
    dialogTitle: 'Export Bible app data',
  });
}
