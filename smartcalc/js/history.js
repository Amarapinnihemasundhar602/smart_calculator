// Calculation history persistence (localStorage).
// Entries: { expression, resultText, value, time }

const STORAGE_KEY = 'smartcalc-history';
export const MAX_HISTORY = 50;

export function loadHistory() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function saveHistory(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY)));
}
