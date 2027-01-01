import { STORIES } from '../data/stories';
import { formatRef } from '../data/books';

export function buildStoryQuiz(story, random = Math.random) {
  if (!story) return [];
  const distractors = STORIES
    .filter((item) => item.id !== story.id)
    .sort((a, b) => {
      const distance = (item) =>
        Math.abs(item.book - story.book) * 100 +
        Math.abs(item.chapter - story.chapter) * 2 +
        Math.abs(item.verseStart - story.verseStart);
      return distance(a) - distance(b) || a.id.localeCompare(b.id);
    })
    .slice(0, 3);
  const choices = [story, ...distractors];
  const shuffle = (items) => {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const questionChoices = (labelFor) =>
    shuffle(choices).map((item) => ({ id: item.id, label: labelFor(item) }));

  return [
    {
      prompt: 'Which Bible passage tells this story?',
      choices: questionChoices((item) => formatRef(item.book, item.chapter, item.verseStart, item.verseEnd)),
    },
    {
      prompt: `Which story matches ${formatRef(story.book, story.chapter, story.verseStart, story.verseEnd)}?`,
      choices: questionChoices((item) => item.title),
    },
    {
      prompt: 'Which summary best describes this story?',
      choices: questionChoices((item) => item.summary),
    },
  ];
}
