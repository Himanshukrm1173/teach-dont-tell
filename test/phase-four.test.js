import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectHint, validateTutorAssessment } from '../src/ai/coaching.js';

const fields = [
  ['initial', ['0', '8']],
  ['first_mid', ['4', '23']],
  ['first_move', ['low', '5']],
  ['second_mid', ['6', '38']],
  ['second_move', ['high', '5']],
  ['third_mid', ['5', '31']],
  ['result', ['5']],
  ['inspections', ['3']],
];

function simulateExtraction(quotes, verdict = 'complete', gap = 'none') {
  return {
    intent: 'attempt', verdict, gap, question: '',
    claims: quotes.map((quote, index) => ({
      field: fields[index][0], values: fields[index][1], quote,
    })),
  };
}

test('a novice can state the conclusion first and still prove the full trace', () => {
  const quotes = [
    'Start bounds: zero and eight.',
    'At index four I see twenty-three.',
    'Keep the right portion and raise the lower boundary to five.',
    'The midpoint is six and the value there is thirty-eight.',
    'Keep the left portion and reduce the upper boundary to five.',
    'At midpoint five the value equals thirty-one.',
    'The target is at index five.',
    'I made three comparisons.',
  ];
  const draft = [quotes[6], ...quotes.slice(0, 6), quotes[7]].join(' ');
  assert.equal(validateTutorAssessment(simulateExtraction(quotes), draft).complete, true);
});

test('table rows with pipe separators and granular quotes support every checkpoint', () => {
  const rowOne = '0 | 8 | 4 | 23 | raise low to 5';
  const rowTwo = '5 | 8 | 6 | 38 | lower high to 5';
  const rowThree = '5 | 5 | 5 | 31 | found';
  const final = 'Final position: 5. Compared three times.';
  const draft = ['low | high | mid | value | decision', rowOne, rowTwo, rowThree, final].join('\n');
  const model = simulateExtraction([
    '0 | 8', '4 | 23', 'raise low to 5', '6 | 38', 'lower high to 5', rowThree,
    'Final position: 5.', 'Compared three times.',
  ]);
  assert.equal(validateTutorAssessment(model, draft).complete, true);
});

test('an otherwise complete trace stays partial without an inspection count', () => {
  const quotes = [
    'Initial bounds are 0 and 8.', 'The midpoint 4 has 23.', 'Move low to 5.',
    'The midpoint 6 has 38.', 'Move high to 5.', 'The midpoint 5 has 31.', 'Found at index 5.',
  ];
  const checked = validateTutorAssessment(
    simulateExtraction(quotes, 'partial', 'missing_count'), quotes.join(' '),
  );
  assert.equal(checked.complete, false);
  assert.equal(checked.gap, 'missing_count');
  assert.equal(checked.matching, 7);
});

test('when model copy is unavailable, boundary and count gaps get different nonrevealing questions', () => {
  const boundary = selectHint({ gap: 'wrong_boundary', question: '' }, 1, []);
  const count = selectHint({ gap: 'missing_count', question: '' }, 1, []);
  assert.match(boundary, /side|boundary/);
  assert.match(count, /many|inspect|count/);
  assert.notEqual(boundary, count);
  assert.doesNotMatch(boundary + count, /\d|\bthree\b/i);
});
