/**
 * SmartCalc core calculator engine.
 *
 * Pure logic only — no DOM access — so it runs in the browser and
 * under `node --test` for unit testing.
 *
 * Model: a classic immediate-execution calculator.
 *   - `previous` holds the accumulated left operand (number)
 *   - `display`/`entryExpr` hold the current entry as string + source text
 *   - `tokens` records the expression for history display
 *   - operations are left-associative (no precedence), like a hardware calc
 */

const MAX_DIGITS = 12;
const OPERATORS = new Set(['+', '-', '*', '/', '^']);

/** Apply a binary operator. Returns NaN for invalid results (e.g. x / 0). */
function compute(a, b, op) {
  switch (op) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '/': return b === 0 ? NaN : a / b;
    case '^': return Math.pow(a, b);
    default: return NaN;
  }
}

/** Round to 12 significant digits and normalize -0 → 0. */
function roundResult(n) {
  if (!Number.isFinite(n)) return NaN;
  const r = parseFloat(n.toPrecision(12));
  return Object.is(r, -0) ? 0 : r;
}

/** Number → display string. */
function formatNumber(n) {
  if (!Number.isFinite(n)) return 'Error';
  return String(roundResult(n));
}

export class Calculator {
  constructor() {
    this.reset();
  }

  /** Full reset to a blank calculator. */
  reset() {
    this.display = '0';
    this.entryExpr = '0';   // source text for the current entry (history)
    this.previous = null;   // accumulated left operand
    this.operator = null;   // pending binary operator
    this.waiting = false;   // next digit starts a fresh entry
    this.tokens = [];       // completed expression tokens
    this.error = false;
    this.lastCalc = null;   // { expression, result } set by equals()
    this.lastOperator = null;   // for repeated "=" presses
    this.lastOperand = null;
  }

  /** Alias for reset() — used by the UI clear button. */
  clear() {
    this.reset();
  }

  /* ---------------- entry ---------------- */

  inputDigit(d) {
    if (this.error) this.reset();
    this._clearRepeat();
    if (this.waiting) {
      this.display = d;
      this.entryExpr = d;
      this.waiting = false;
      return;
    }
    if (this.display === '0') {
      this.display = d;
      this.entryExpr = d;
    } else if (this.display === '-0') {
      this.display = '-' + d;
      this.entryExpr = '-' + d;
    } else if (this._digitCount() < MAX_DIGITS) {
      this.display += d;
      this.entryExpr += d;
    }
  }

  inputDecimal() {
    if (this.error) this.reset();
    this._clearRepeat();
    if (this.waiting) {
      this.display = '0.';
      this.entryExpr = '0.';
      this.waiting = false;
      return;
    }
    if (!this.display.includes('.')) {
      this.display += '.';
      this.entryExpr += '.';
    }
  }

  backspace() {
    if (this.error) return;
    this._clearRepeat();
    let d = this.display.slice(0, -1);
    if (d === '' || d === '-') d = '0';
    if (d.endsWith('.')) d = d.slice(0, -1);
    this.display = d;

    let e = this.entryExpr.slice(0, -1);
    if (e === '' || e === '-') e = '0';
    else if (e.endsWith('.')) e = e.slice(0, -1);
    this.entryExpr = e;
    this.waiting = false;
  }

  toggleSign() {
    if (this.error) return;
    this._clearRepeat();
    if (this.display.startsWith('-')) {
      this.display = this.display.slice(1);
      this.entryExpr = this.entryExpr.replace(/^-/, '');
    } else {
      this.display = '-' + this.display;
      this.entryExpr = '-' + this.entryExpr;
    }
  }

  /** Percent: with + or − pending it means "% of previous"; otherwise /100. */
  percent() {
    if (this.error) return;
    this._clearRepeat();
    const current = parseFloat(this.display) || 0;
    const value =
      (this.operator === '+' || this.operator === '-') && this.previous !== null
        ? this.previous * (current / 100)
        : current / 100;
    this.display = formatNumber(value);
    this.entryExpr += '%';
    this.waiting = true;
  }

  squareRoot() {
    if (this.error) return;
    this._clearRepeat();
    const value = parseFloat(this.display);
    if (value < 0) {
      this._setError();
      return;
    }
    this.display = formatNumber(Math.sqrt(value));
    this.entryExpr = `√(${this.entryExpr})`;
    this.waiting = true;
  }

  /* ---------------- operators ---------------- */

  /** op: one of '+', '-', '*', '/', '^'. */
  setOperator(op) {
    if (this.error || !OPERATORS.has(op)) return;
    this._clearRepeat();

    // Operator pressed twice in a row ("2 + *") → swap the pending operator.
    // Only when the entry is truly fresh — unary ops also set `waiting`,
    // but leave a real value on the display.
    const freshEntry = this.display === '0' && this.entryExpr === '0';
    if (this.waiting && this.operator !== null && freshEntry) {
      this.tokens[this.tokens.length - 1] = op;
      this.operator = op;
      return;
    }

    const value = parseFloat(this.display) || 0;

    if (this.operator !== null) {
      // A pending operation exists and we have a fresh operand → evaluate it.
      const result = compute(this.previous, value, this.operator);
      if (!Number.isFinite(result)) {
        this._setError();
        return;
      }
      this.previous = roundResult(result);
      this.tokens.push(this.entryExpr);
      this.display = formatNumber(this.previous);
      this.entryExpr = this.display;
    } else {
      this.previous = value;
      this.tokens.push(this.entryExpr);
    }

    this.tokens.push(op);
    this.operator = op;
    this.display = '0';
    this.entryExpr = '0';
    this.waiting = true;
  }

  equals() {
    if (this.error) return;
    this.lastCalc = null;

    if (this.operator !== null) {
      // "2 +" then "=" treats the missing operand as 0.
      const value = this.waiting && this.display === '0' ? 0 : parseFloat(this.display) || 0;
      const result = compute(this.previous, value, this.operator);
      if (!Number.isFinite(result)) {
        this._setError();
        return;
      }
      const rounded = roundResult(result);
      const expression = [...this.tokens, this._operandExpr()].join(' ');
      this.lastCalc = { expression, result: rounded };
      this.lastOperator = this.operator;
      this.lastOperand = value;
      this._finish(rounded);
    } else if (this.lastOperator !== null) {
      // Repeated "=" → reapply the last operation to the current result.
      const value = parseFloat(this.display) || 0;
      const result = compute(value, this.lastOperand, this.lastOperator);
      if (!Number.isFinite(result)) {
        this._setError();
        return;
      }
      const rounded = roundResult(result);
      this.lastCalc = {
        expression: `${this.entryExpr} ${this.lastOperator} ${formatNumber(this.lastOperand)}`,
        result: rounded,
      };
      this._finish(rounded);
    } else if (!this.waiting || this.entryExpr !== this.display) {
      // Lone entry ("50%", "√(9)", typed number) — record it as-is.
      const value = roundResult(parseFloat(this.display) || 0);
      this.lastCalc = { expression: this.entryExpr, result: value };
      this._finish(value);
    }
  }

  /** Load a numeric result back into the entry (e.g. from history). */
  enterValue(num) {
    if (!Number.isFinite(num)) return;
    this._clearRepeat();
    this.display = formatNumber(num);
    this.entryExpr = this.display;
    this.previous = null;
    this.operator = null;
    this.tokens = [];
    this.error = false;
    this.waiting = true; // next digit starts a fresh entry
  }

  /* ---------------- state ---------------- */

  getDisplay() {
    return this.display;
  }

  /** Live expression preview, e.g. "200 + 10%". */
  getExpression() {
    const parts = [...this.tokens];
    const hasPendingOperand = !this.waiting; // user typed after the last operator
    if (parts.length === 0 || hasPendingOperand || this.entryExpr !== '0') {
      parts.push(this.entryExpr);
    }
    return parts.join(' ');
  }

  /**
   * Live preview of what "=" would produce with the pending operator.
   * Returns a number, the string 'Error', or null when not computable.
   */
  getPendingResult() {
    if (this.error || this.operator === null) return null;
    const value = this.waiting && this.display === '0' ? 0 : parseFloat(this.display) || 0;
    const result = compute(this.previous, value, this.operator);
    return Number.isFinite(result) ? roundResult(result) : 'Error';
  }

  /** Returns and clears the last completed calculation (for history). */
  getLastCalculation() {
    const c = this.lastCalc;
    this.lastCalc = null;
    return c;
  }

  /* ---------------- internals ---------------- */

  _digitCount() {
    return this.display.replace(/[^0-9]/g, '').length;
  }

  _clearRepeat() {
    this.lastOperator = null;
    this.lastOperand = null;
  }

  /** Expression text for the operand used by equals(). */
  _operandExpr() {
    // "2 +" then "=" shows the implicit 0 operand; otherwise entryExpr
    // already describes what the user typed (digits, √(…), n%, …).
    return this.waiting && this.display === '0' ? '0' : this.entryExpr;
  }

  _finish(result) {
    this.display = formatNumber(result);
    this.entryExpr = this.display;
    this.previous = null;
    this.operator = null;
    this.tokens = [];
    this.waiting = true;
  }

  _setError() {
    this.display = 'Error';
    this.entryExpr = 'Error';
    this.error = true;
    this.previous = null;
    this.operator = null;
    this.tokens = [];
    this.waiting = false;
  }
}
