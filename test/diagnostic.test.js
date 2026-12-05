import { test } from 'node:test';
import assert from 'node:assert/strict';
import { questions, scoreDiagnostic } from '../public/diagnostic.js';

test('the six-topic entry diagnostic identifies missed concepts and chooses a learning route', () => {
  const correct = questions.map(item => item.correct);
  assert.deepEqual(scoreDiagnostic(correct), { score: 6, level: 'Ready for a challenge', missed: [] });
  const mixed = correct.map((value, i) => i === 1 || i === 5 ? (value + 1) % 3 : value);
  assert.deepEqual(scoreDiagnostic(mixed), { score: 4, level: 'Targeted practice', missed: [1, 5] });
  assert.deepEqual(scoreDiagnostic([]), { score: 0, level: 'Build the foundations', missed: [0, 1, 2, 3, 4, 5] });
  assert.equal(questions.length, 6);
  assert.ok(questions.every(q => q.options[q.correct] && q.explanation));
});
