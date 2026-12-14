import test from 'node:test';
import assert from 'node:assert/strict';
import { Calculator } from '../js/calculator.js';

/** Type a string of keys, e.g. enter('2+3='). */
function enter(calc, keys) {
  for (const k of keys) {
    if (/^[0-9]$/.test(k)) calc.inputDigit(k);
    else if (k === '.') calc.inputDecimal();
    else if (['+', '-', '*', '/', '^'].includes(k)) calc.setOperator(k);
    else if (k === '=') calc.equals();
    else if (k === 'C') calc.clear();
    else if (k === 'B') calc.backspace();
    else if (k === '%') calc.percent();
    else if (k === 'sqrt') calc.squareRoot();
    else if (k === 'neg') calc.toggleSign();
    else throw new Error(`Unknown key: ${k}`);
  }
}

function calc(keys) {
  const c = new Calculator();
  enter(c, keys);
  return c;
}

test('addition', () => {
  const c = calc('2+3=');
  assert.equal(c.getDisplay(), '5');
  assert.deepEqual(c.getLastCalculation(), { expression: '2 + 3', result: 5 });
});

test('subtraction', () => {
  assert.equal(calc('9-4=').getDisplay(), '5');
});

test('multiplication', () => {
  assert.equal(calc('6*7=').getDisplay(), '42');
});

test('division', () => {
  assert.equal(calc('8/2=').getDisplay(), '4');
});

test('division by zero shows Error and recovers', () => {
  const c = calc('5/0=');
  assert.equal(c.getDisplay(), 'Error');
  enter(c, '7'); // typing after error starts a fresh entry
  assert.equal(c.getDisplay(), '7');
});

test('decimal entry', () => {
  assert.equal(calc('0.5+1.5=').getDisplay(), '2');
});

test('float precision is rounded', () => {
  assert.equal(calc('0.1+0.2=').getDisplay(), '0.3');
});

test('chained operations are left-associative', () => {
  // (2 + 3) * 4 = 20 — no precedence, like a hardware calculator
  assert.equal(calc('2+3*4=').getDisplay(), '20');
});

test('operator swap before operand', () => {
  assert.equal(calc('2+*3=').getDisplay(), '6'); // "2 * 3"
});

test('negative numbers via toggleSign', () => {
  assert.equal(calc('5neg*2=').getDisplay(), '-10');
  assert.equal(calc('5negneg=').getDisplay(), '5');
});

test('negative result', () => {
  assert.equal(calc('3-10=').getDisplay(), '-7');
});

test('percent of previous with +', () => {
  const c = calc('200+10%=');
  assert.equal(c.getDisplay(), '220');
  assert.equal(c.getLastCalculation().expression, '200 + 10%');
});

test('plain percent divides by 100', () => {
  assert.equal(calc('50%=').getDisplay(), '0.5');
});

test('square root', () => {
  assert.equal(calc('9sqrt=').getDisplay(), '3');
});

test('square root of negative is an error', () => {
  assert.equal(calc('9negsqrt').getDisplay(), 'Error');
});

test('power operator', () => {
  assert.equal(calc('2^3=').getDisplay(), '8');
  assert.equal(calc('4^0.5=').getDisplay(), '2');
});

test('repeated equals reapplies last operation', () => {
  const c = calc('2+3==');
  assert.equal(c.getDisplay(), '8'); // 5 + 3
});

test('backspace edits entry', () => {
  assert.equal(calc('123B=').getDisplay(), '12');
});

test('clear resets everything', () => {
  const c = calc('2+3=');
  enter(c, 'C9');
  assert.equal(c.getDisplay(), '9');
});

test('equals with pending operator and no operand uses 0', () => {
  assert.equal(calc('2+=').getDisplay(), '2');
});

test('sqrt inside an expression keeps history text', () => {
  const c = calc('2+9sqrt=');
  assert.equal(c.getDisplay(), '5');
  assert.equal(c.getLastCalculation().expression, '2 + √(9)');
});

test('operator after unary op evaluates pending operation first', () => {
  // 2 + √(9) = 5, then 5 * 3 = 15
  const c = calc('2+9sqrt*3=');
  assert.equal(c.getDisplay(), '15');
  assert.equal(c.getLastCalculation().expression, '2 + √(9) * 3');
});
