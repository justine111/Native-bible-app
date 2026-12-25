// Reading categories for the Bible plan: one icon and one color pair for each.
export const CATEGORIES = {
  law: { label: 'Law', icon: 'document-text-outline', light: ['#FBEFD0', '#7A5200'], dark: ['#3A3014', '#F2D58A'] },
  history: { label: 'History', icon: 'library-outline', light: ['#E6E0F5', '#4B3A8C'], dark: ['#2B2650', '#CFC3F5'] },
  wisdom: { label: 'Wisdom', icon: 'bulb-outline', light: ['#DCEFE6', '#24624D'], dark: ['#173A30', '#A9DCC4'] },
  prophets: { label: 'Prophets', icon: 'flame-outline', light: ['#FBE1D2', '#9A4A1C'], dark: ['#43261A', '#F5B994'] },
  gospels: { label: 'Gospels', icon: 'heart-outline', light: ['#FBDDE2', '#9A2F45'], dark: ['#43202A', '#F5B3C0'] },
  acts: { label: 'Acts', icon: 'paper-plane-outline', light: ['#D9ECF7', '#1E5F86'], dark: ['#173549', '#9FD0EE'] },
  epistles: { label: 'Epistles', icon: 'mail-outline', light: ['#DDE7FB', '#0B2260'], dark: ['#1E2D4B', '#AFC4FF'] },
  revelation: { label: 'Revelation', icon: 'star-outline', light: ['#F7E6B8', '#6B4A0A'], dark: ['#3F3213', '#F2D58A'] },
};

export function getCategoryId(book) {
  if (book <= 5) return 'law';
  if (book <= 17) return 'history';
  if (book <= 22) return 'wisdom';
  if (book <= 39) return 'prophets';
  if (book <= 43) return 'gospels';
  if (book === 44) return 'acts';
  if (book <= 65) return 'epistles';
  return 'revelation';
}

// Returns { id, label, icon, bg, fg } for a book in the given theme mode ('light' | 'dark').
export function getCategory(book, mode = 'light') {
  const id = getCategoryId(book);
  const c = CATEGORIES[id];
  const [bg, fg] = mode === 'dark' ? c.dark : c.light;
  return { id, label: c.label, icon: c.icon, bg, fg };
}
