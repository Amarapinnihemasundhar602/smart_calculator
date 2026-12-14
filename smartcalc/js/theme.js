// Theme manager — dark/light via data-theme on <html>.
// Persists to localStorage and falls back to prefers-color-scheme.

const STORAGE_KEY = 'smartcalc-theme';

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(STORAGE_KEY, theme);
}

export function initTheme() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    apply(saved);
    return;
  }
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  apply(prefersDark ? 'dark' : 'light');
}

export function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  apply(next);
}
