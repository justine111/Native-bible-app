import { BOOKS } from '../data/books';
import { getReadingPlanState, listCompletedPlanActivity } from '../db/queries';

const allChapters = BOOKS.flatMap((book) =>
  Array.from({ length: book.chapters }, (_, index) => ({
    book: book.id,
    chapter: index + 1,
  }))
);

function calendarDay(timestamp) {
  const date = new Date(timestamp);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

export async function getCatchUpReading(now = Date.now()) {
  const [plan, completedRows] = await Promise.all([
    getReadingPlanState(),
    listCompletedPlanActivity(),
  ]);
  if (!plan) return null;

  const completed = new Set(completedRows.map((row) => `${row.book}:${row.chapter}`));
  const remaining = allChapters.filter((chapter) => !completed.has(`${chapter.book}:${chapter.chapter}`));
  const elapsedDays = Math.max(0, Math.floor((calendarDay(now) - calendarDay(plan.started_at)) / 86400000));
  const daysLeft = Math.max(1, plan.duration_days - elapsedDays);
  const dailyCount = remaining.length ? Math.ceil(remaining.length / daysLeft) : 0;
  const firstDay = new Date(now);
  firstDay.setHours(0, 0, 0, 0);
  firstDay.setDate(firstDay.getDate() - 6);
  const readDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(firstDay);
    date.setDate(firstDay.getDate() + index);
    const stamp = calendarDay(date.getTime());
    return {
      label: date.toLocaleDateString(undefined, { weekday: 'narrow' }),
      accessibleLabel: date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }),
      isToday: stamp === calendarDay(now),
      read: completedRows.some((row) => row.completed_at && calendarDay(row.completed_at) === stamp),
    };
  });

  return {
    durationDays: plan.duration_days,
    elapsedDays,
    daysLeft,
    completedCount: allChapters.length - remaining.length,
    totalCount: allChapters.length,
    readings: remaining.slice(0, dailyCount),
    readDays,
  };
}
