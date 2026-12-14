// SmartCalc app entry point — wires DOM events to the calculator engine.
// Handles: keypad + keyboard input, display updates, history, theme, fun facts.

import { Calculator } from './calculator.js';
import { initTheme, toggleTheme } from './theme.js';
import { loadHistory, saveHistory, MAX_HISTORY } from './history.js';

const calc = new Calculator();

/* ---------------- DOM refs ---------------- */
const els = {
  expression: document.getElementById('expression'),
  result: document.getElementById('result'),
  keypad: document.getElementById('keypad'),
  historyList: document.getElementById('history-list'),
  historyEmpty: document.getElementById('history-empty'),
  clearHistory: document.getElementById('clear-history'),
  themeToggle: document.getElementById('theme-toggle'),
  funFact: document.getElementById('fun-fact'),
  smiley: document.getElementById('smiley'),
};

let historyEntries = loadHistory();

/* ---------------- helpers ---------------- */

function fmt(n) {
  if (!Number.isFinite(n)) return 'Error';
  const r = parseFloat(n.toPrecision(12));
  return r.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/* ---------------- display ---------------- */

function renderDisplay() {
  const display = calc.getDisplay();
  els.result.textContent = display;
  els.result.classList.toggle('error', display === 'Error');

  // Live preview: "2 + 3 = 5" while typing, "… = Error" for bad input.
  const expr = calc.getExpression();
  const pending = calc.getPendingResult();
  if (pending !== null) {
    const preview = pending === 'Error' ? 'Error' : fmt(pending);
    els.expression.innerHTML =
      `${escapeHtml(expr)} <span class="preview">= ${preview}</span>`;
  } else {
    els.expression.textContent = expr;
  }
}

let smileyTimer = null;
function showSmiley(face) {
  els.smiley.textContent = face;
  els.smiley.classList.add('show');
  clearTimeout(smileyTimer);
  smileyTimer = setTimeout(() => els.smiley.classList.remove('show'), 1600);
}

function popResult() {
  els.result.classList.remove('pop');
  void els.result.offsetWidth; // restart the animation
  els.result.classList.add('pop');
}

/* ---------------- history ---------------- */

function renderHistory() {
  els.historyList.innerHTML = '';
  els.historyEmpty.hidden = historyEntries.length > 0;

  for (const h of historyEntries) {
    const li = document.createElement('li');
    li.className = 'history-item';
    li.title = 'Click to reuse this result';
    li.innerHTML =
      `<span class="h-expr">${escapeHtml(h.expression)}</span>` +
      `<span class="h-row"><span class="h-result">${escapeHtml(h.resultText)}</span>` +
      `<span class="h-time">${escapeHtml(h.time)}</span></span>`;
    li.addEventListener('click', () => {
      calc.enterValue(h.value);
      renderDisplay();
    });
    els.historyList.appendChild(li);
  }
}

function recordCalculation() {
  const c = calc.getLastCalculation();
  if (!c) return null;
  const entry = {
    expression: c.expression,
    resultText: fmt(c.result),
    value: c.result,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  historyEntries.unshift(entry);
  if (historyEntries.length > MAX_HISTORY) historyEntries.length = MAX_HISTORY;
  saveHistory(historyEntries);
  renderHistory();
  return entry;
}

els.clearHistory.addEventListener('click', () => {
  historyEntries = [];
  saveHistory(historyEntries);
  renderHistory();
});

/* ---------------- actions ---------------- */

function act(action, value) {
  switch (action) {
    case 'digit': calc.inputDigit(value); break;
    case 'decimal': calc.inputDecimal(); break;
    case 'operator': calc.setOperator(value); break;
    case 'equals': {
      calc.equals();
      const entry = recordCalculation();
      if (calc.getDisplay() === 'Error') {
        showSmiley('😵');
      } else if (entry) {
        popResult();
        nextFunFact();
        showSmiley('😊');
      }
      break;
    }
    case 'clear': calc.clear(); break;
    case 'backspace': calc.backspace(); break;
    case 'percent': calc.percent(); break;
    case 'sqrt': calc.squareRoot(); break;
    case 'negate': calc.toggleSign(); break;
  }
  renderDisplay();
}

/* ---------------- events ---------------- */

els.keypad.addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  act(btn.dataset.action, btn.dataset.op ?? btn.dataset.value);
});

els.themeToggle.addEventListener('click', toggleTheme);

const KEYMAP = {
  Enter: ['equals'], '=': ['equals'],
  Backspace: ['backspace'], Escape: ['clear'], Delete: ['clear'],
  '%': ['percent'], s: ['sqrt'], S: ['sqrt'], n: ['negate'], N: ['negate'],
  '.': ['decimal'],
};

for (const op of ['+', '-', '*', '/', '^']) KEYMAP[op] = ['operator', op];
for (const d of '0123456789') KEYMAP[d] = ['digit', d];

document.addEventListener('keydown', e => {
  const mapped = KEYMAP[e.key];
  if (!mapped) return;
  e.preventDefault();
  if (e.repeat && mapped[0] === 'equals') return; // don't spam history
  act(mapped[0], mapped[1]);
});

/* ---------------- fun facts ---------------- */

const FUN_FACTS = [
  '0 is the only number that cannot be represented in Roman numerals.',
  'A group of flamingos is called a "flamboyance".',
  'The word "set" has the most definitions in the English dictionary.',
  'Honey never spoils — archaeologists have tasted 3,000-year-old honey.',
  'Octopuses have three hearts and blue blood.',
  'The shortest war in history lasted about 38 minutes (Anglo-Zanzibar, 1896).',
  'There are more possible chess games than atoms in the observable universe.',
  'Bananas are berries, but strawberries are not.',
  'Your brain generates about 12–25 watts of power — enough for a dim LED.',
  'The first computer bug was a real moth found in a Harvard computer in 1947.',
  'A "jiffy" is an actual unit of time: 1/100th of a second in computing.',
  'The dot over the letter "i" is called a "tittle".',
];

let factIndex = Math.floor(Math.random() * FUN_FACTS.length);

function showFunFact(i) {
  els.funFact.textContent = `Fun fact: ${FUN_FACTS[i]}`;
}

function nextFunFact() {
  factIndex = (factIndex + 1) % FUN_FACTS.length;
  showFunFact(factIndex);
}

setInterval(nextFunFact, 12000);

/* ---------------- init ---------------- */

initTheme();
renderDisplay();
renderHistory();
showFunFact(factIndex);
