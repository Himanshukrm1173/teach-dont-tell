import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { assessWithGemini, validateAssessment } from '../src/ai/gemini.js';

const fakeEnv = { GEMINI_API_KEY: 'test-only-not-a-provider-key', GEMINI_FREE_TIER_CONFIRMED: '1' };
const input = 'It is at index 5.';
const partial = { verdict: 'partial', gap: 'incomplete_trace', evidence: [input] };

test('assessment normalizes whitespace in matching learner quotes', () => {
  const result = validateAssessment(partial, 'It is at\nindex 5.');
  assert.deepEqual(result, partial);
});

test('assessment rejects invented evidence and inconsistent verdicts', () => {
  assert.throws(() => validateAssessment({ ...partial, evidence: ['mid is 4'] }, input), { code: 'INVALID_OUTPUT' });
  assert.throws(() => validateAssessment({ ...partial, verdict: 'complete' }, input), { code: 'INVALID_OUTPUT' });
  assert.throws(() => validateAssessment({ ...partial, extra: true }, input), { code: 'INVALID_OUTPUT' });
});

test('missing key or unconfirmed Free tier never invokes fetch', async () => {
  let called = false;
  const fetchImpl = () => { called = true; };
  await assert.rejects(assessWithGemini(input, { env: {}, fetchImpl }), { code: 'KEY_MISSING' });
  await assert.rejects(assessWithGemini(input, {
    env: { GEMINI_API_KEY: fakeEnv.GEMINI_API_KEY },
    fetchImpl,
  }), { code: 'FREE_TIER_UNCONFIRMED' });
  assert.equal(called, false);
});

test('mocked Gemini request uses structured output and keeps key out of URL and body', async () => {
  const result = await assessWithGemini(input, {
    env: fakeEnv,
    fetchImpl: async (url, options) => {
      assert.match(url, /gemini-3\.1-flash-lite:generateContent$/);
      assert.equal(url.includes(fakeEnv.GEMINI_API_KEY), false);
      assert.equal(options.headers['x-goog-api-key'], fakeEnv.GEMINI_API_KEY);
      assert.equal(options.body.includes(fakeEnv.GEMINI_API_KEY), false);
      const payload = JSON.parse(options.body);
      assert.equal(payload.generationConfig.responseFormat.text.mimeType, 'APPLICATION_JSON');
      assert.deepEqual(JSON.parse(payload.contents[0].parts[0].text), { learnerText: input });
      return Response.json({ candidates: [{
        finishReason: 'STOP',
        content: { parts: [{ text: 'ignored', thought: true }, { text: JSON.stringify(partial) }] },
      }] });
    },
  });
  assert.deepEqual(result, partial);
});

test('mocked provider quota and incomplete output have distinct errors', async () => {
  await assert.rejects(assessWithGemini(input, {
    env: fakeEnv,
    fetchImpl: async () => new Response('', { status: 429 }),
  }), { code: 'QUOTA_LIMIT' });
  await assert.rejects(assessWithGemini(input, {
    env: fakeEnv,
    fetchImpl: async () => Response.json({ candidates: [{ finishReason: 'MAX_TOKENS' }] }),
  }), { code: 'INCOMPLETE_OUTPUT' });
});

test('local HTTP preview serves the card without exposing private source', async (t) => {
  const app = createApp({ env: {} });
  app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => app.close(resolve)));
  await once(app, 'listening');
  const base = 'http://127.0.0.1:' + app.address().port;
  const res = await fetch(base);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const html = await res.text();
  for (const n of [3, 8, 12, 17, 23, 31, 38, 42, 56]) assert.match(html, new RegExp('<strong>' + n + '</strong>'));
  assert.match(html, /Target <strong>31<\/strong>/);
  assert.match(html, /aria-label="Practice context"/);
  assert.match(html, /aria-describedby="answer-help"/);
  assert.match(html, /Skip to learning/);
  assert.match(html, /Hi!.*Let’s learn Binary Search/);
  assert.match(html, /Five learning checkpoints/);
  assert.match(html, /<details class="history" id="run-history">/);
  assert.equal(html.match(/<ol class="checkpoint-list">([\s\S]*?)<\/ol>/)?.[1].match(/<li>/g)?.length, 5);
  assert.match(html, /id="practice"[^>]* hidden/);
  assert.match(res.headers.get('permissions-policy'), /microphone=\(\)/);
  assert.doesNotMatch(html, /target found at index|referenceTrace|GEMINI_API_KEY/);
  const health = await fetch(base + '/api/health');
  assert.deepEqual(await health.json(), { status: 'ok', phase: 6, provider: 'KEY_MISSING', voice: 'disabled' });
  assert.equal((await fetch(base + '/src/lesson.js')).status, 404);
  assert.equal((await fetch(base + '/.env')).status, 404);
  for (const asset of ['/app.js', '/guide.js', '/voice.js']) {
    const script = await fetch(base + asset);
    assert.equal(script.status, 200);
    assert.match(script.headers.get('content-type'), /javascript/);
    assert.doesNotMatch(await script.text(), /three middle elements|target found at index|referenceTrace|GEMINI_API_KEY/i);
  }
});
