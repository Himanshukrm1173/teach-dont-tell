import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_TARGETS, DEMO_VALUES, makeDemoTrace } from '../public/demo-trace.js';

test('checks the middle hit with no boundary changes', () => {
  assert.deepEqual(makeDemoTrace(16), [
    { low: 0, high: 6, mid: 3, value: 16, kind: 'found', nextLow: 0, nextHigh: 6 },
  ]);
});

test('keeps the right half, then stops on a hit', () => {
  assert.deepEqual(makeDemoTrace(28), [
    { low: 0, high: 6, mid: 3, value: 16, kind: 'right', nextLow: 4, nextHigh: 6 },
    { low: 4, high: 6, mid: 5, value: 28, kind: 'found', nextLow: 4, nextHigh: 6 },
  ]);
});

test('checks both directions and ends with an explicit empty-range state', () => {
  assert.deepEqual(makeDemoTrace(10), [
    { low: 0, high: 6, mid: 3, value: 16, kind: 'left', nextLow: 0, nextHigh: 2 },
    { low: 0, high: 2, mid: 1, value: 7, kind: 'right', nextLow: 2, nextHigh: 2 },
    { low: 2, high: 2, mid: 2, value: 11, kind: 'left', nextLow: 2, nextHigh: 1 },
    { low: 2, high: 1, mid: null, value: null, kind: 'absent', nextLow: 2, nextHigh: 1 },
  ]);
});

test('keeps the demo constants immutable; produces fresh traces', () => {
  assert.deepEqual(DEMO_VALUES, [2, 7, 11, 16, 21, 28, 36]);
  assert.deepEqual(DEMO_TARGETS, [16, 28, 10]);
  assert.throws(() => { DEMO_VALUES[0] = -1; }, TypeError);
  assert.throws(() => DEMO_TARGETS.push(24), TypeError);
  const first = makeDemoTrace(16);
  first[0].low = -1;
  assert.equal(makeDemoTrace(16)[0].low, 0);
});

test('rejects unsupported or non-numeric targets instead of coercing', () => {
  for (const target of ['16', 11, null, NaN, Infinity, {}, undefined]) {
    assert.throws(() => makeDemoTrace(target), RangeError);
  }
});
