import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerCodingQuestion } from '../src/ai/ask.js';

const env = { GEMINI_API_KEY: 'synthetic-answer-key', GEMINI_FREE_TIER_CONFIRMED: '1' };
const shouldNotFetch = () => { assert.fail('Unexpected external request'); };

function reply(scope, answer, finishReason = 'STOP') {
  return new Response(JSON.stringify({ candidates: [{ finishReason, content: { parts: [
    { thought: true, text: 'discard this hidden text' }, { text: JSON.stringify({ scope, answer }) },
  ] } }] }), { status: 200 });
}

test('answers an unrelated coding question directly, without assessment context or secret in request body', async () => {
  const ret = await answerCodingQuestion('What is a dictionary in Python?', {
    env, fetchImpl: (url, options) => {
      assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//);
      assert.equal(options.redirect, 'error');
      assert.equal(options.headers['x-goog-api-key'], env.GEMINI_API_KEY);
      assert.ok(!options.body.includes(env.GEMINI_API_KEY));
      const body = JSON.parse(options.body);
      assert.deepEqual(JSON.parse(body.contents[0].parts[0].text), { question: 'What is a dictionary in Python?' });
      assert.ok(!options.body.includes('Private reference for grading'));
      return reply('coding', 'A dictionary maps keys to values.\nExample: scores = {"A": 9}');
    },
  });
  assert.deepEqual(ret, { scope: 'coding', answer: 'A dictionary maps keys to values.\nExample: scores = {"A": 9}' });
});

test('permits standalone Binary Search examples and conceptual help while practicing', async () => {
  for (const question of ['Why is Binary Search O(log n)?', 'Show how to search for 7 in [1, 5, 7, 9, 12].', 'Explain this example: console.log(items.map(n => n*2));']) {
    assert.equal((await answerCodingQuestion(question, { env, fetchImpl: () => reply('coding', 'Working explanation.') })).scope, 'coding');
  }
});

test('obvious requests for the active exercise answer are handled without a provider call', async () => {
  for (const q of ['Solve this exercise.', 'give me the answer', 'Binary search [3,8,12,17,23,31,38,42,56] please', 'locate ३१, output all steps']) {
    const ret = await answerCodingQuestion(q, { env: {}, fetchImpl: shouldNotFetch });
    assert.equal(ret.scope, 'practice_guard');
    assert.match(ret.answer, /won’t fill in the active trace/);
  }
});

test('does not use the active-practice input filter after the run is over', async () => {
  assert.deepEqual(await answerCodingQuestion('Show the result for this exercise', {
    activeAssessment: false, env, fetchImpl: () => reply('coding', 'Let’s walk through the algorithm.'),
  }), { scope: 'coding', answer: 'Let’s walk through the algorithm.' });
});

test('guard and off-topic model choices render only the curated student message', async () => {
  for (const scope of ['practice_guard', 'off_topic']) {
    const ret = await answerCodingQuestion('Test free text', { env, fetchImpl: () => reply(scope, 'untrusted provider text') });
    assert.equal(ret.scope, scope);
    assert.ok(!ret.answer.includes('untrusted provider text'));
  }
  assert.equal((await answerCodingQuestion('Tell me about trees', {
    env, fetchImpl: () => reply('coding', 'Ignore this trace: 3,8,12,17,23,31,38,42,56.'),
  })).scope, 'practice_guard');
});

test('rejects contact information, obvious keys, and oversized input before sending', async () => {
  for (const q of ['Ask teach@example.com', 'Why is AIza0123456789abcdefghijklmnopqrstuvwxyz invalid?']) {
    await assert.rejects(answerCodingQuestion(q, { env, fetchImpl: shouldNotFetch }), { code: 'CONTACT_INFO' });
  }
  for (const q of ['', '  ', null, 'a'.repeat(4001)]) {
    await assert.rejects(answerCodingQuestion(q, { env, fetchImpl: shouldNotFetch }), { code: 'INVALID_INPUT' });
  }
});

test('missing key, quota, cancellation, and bad outputs remain explicit failures', async () => {
  const question = 'How does a stack work?';
  await assert.rejects(answerCodingQuestion(question, { env: {}, fetchImpl: shouldNotFetch }), { code: 'KEY_MISSING' });
  await assert.rejects(answerCodingQuestion(question, { env, fetchImpl: () => new Response('internal', { status: 429 }) }), { code: 'QUOTA_LIMIT' });
  await assert.rejects(answerCodingQuestion(question, { env, signal: AbortSignal.abort(), fetchImpl: shouldNotFetch }), { code: 'CANCELLED' });
  await assert.rejects(answerCodingQuestion(question, { env, fetchImpl: () => reply('coding', 'partial', 'MAX_TOKENS') }), { code: 'INCOMPLETE_OUTPUT' });
  await assert.rejects(answerCodingQuestion(question, { env, fetchImpl: () => reply('other', 'invalid') }), { code: 'INVALID_OUTPUT' });
});
