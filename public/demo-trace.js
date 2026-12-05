export const DEMO_VALUES = Object.freeze([2, 7, 11, 16, 21, 28, 36]);
export const DEMO_TARGETS = Object.freeze([16, 28, 10]);

export function makeDemoTrace(target) {
  if (!DEMO_TARGETS.includes(target)) throw new RangeError('Choose one of the demo targets.');

  const steps = [];
  let low = 0;
  let high = DEMO_VALUES.length - 1;
  while (low <= high) {
    const mid = low + Math.floor((high - low) / 2);
    const value = DEMO_VALUES[mid];
    const kind = value === target ? 'found' : value < target ? 'right' : 'left';
    const nextLow = kind === 'right' ? mid + 1 : low;
    const nextHigh = kind === 'left' ? mid - 1 : high;
    steps.push({ low, high, mid, value, kind, nextLow, nextHigh });
    if (kind === 'found') return steps;
    low = nextLow;
    high = nextHigh;
  }
  steps.push({ low, high, mid: null, value: null, kind: 'absent', nextLow: low, nextHigh: high });
  return steps;
}
