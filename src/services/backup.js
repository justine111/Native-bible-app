import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { formatRef } from '../data/books';
import { getUserBackupData } from '../db/queries';

function toMarkdown(data) {
  const sections = ['# Bible app backup', '', `Exported: ${data.exportedAt}`, '', '## Notes', ''];
  for (const note of data.notes) {
    const ref = note.book && note.chapter ? formatRef(note.book, note.chapter, note.verse) : '';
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
  sections.push('');
  return sections.join('\n');
}

export async function shareUserBackup(format) {
  const data = await getUserBackupData();
  const isJson = format === 'json';
  const filename = `bible-backup-${new Date().toISOString().slice(0, 10)}.${isJson ? 'json' : 'md'}`;
  const file = new File(Paths.cache, filename);
  await file.write(isJson ? JSON.stringify(data, null, 2) : toMarkdown(data));
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('File sharing is not available on this device.');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: isJson ? 'application/json' : 'text/markdown',
    dialogTitle: 'Export Bible app data',
  });
}
