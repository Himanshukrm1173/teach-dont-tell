import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';

test('coding questions use the active session without taking practice turns', async (t) => {
  let asks = 0;
  const server = createApp({
    ask: async (question, { activeAssessment }) => {
      asks++;
      assert.equal(activeAssessment, true);
      assert.equal(question, 'What is a Python dictionary?');
      return { scope: 'coding', answer: 'A dictionary maps keys to values.' };
    },
    assess: () => { throw new Error('Q&A must not call grading'); },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const run = await fetch(origin + '/api/run');
  const cookie = run.headers.get('set-cookie').split(';')[0];
  const before = (await run.json()).run;
  const ask = (question, site = origin, session = cookie) => fetch(origin + '/api/ask', {
    method: 'POST', headers: { origin: site, cookie: session, 'content-type': 'application/json' },
    body: JSON.stringify({ question }),
  });
  assert.equal((await ask('What is a Python dictionary?', 'https://elsewhere.example')).status, 403);
  assert.equal((await ask('What is a Python dictionary?', origin, '')).status, 409);
  assert.equal((await ask('reach me at name@example.com')).status, 422);
  assert.deepEqual(await (await ask('What is a Python dictionary?')).json(),
    { scope: 'coding', answer: 'A dictionary maps keys to values.' });
  const after = (await (await fetch(origin + '/api/run', { headers: { cookie } })).json()).run;
  assert.deepEqual(after, before);
  assert.equal(asks, 1);
});

test('visual explanations send only the verified synthetic frame to the model', async (t) => {
  const server = createApp({ ask: async (question, { activeAssessment }) => {
    assert.equal(activeAssessment, true);
    assert.match(question, /verified Binary Search diagram frame/);
    assert.match(question, /"value":16/);
    assert.match(question, /"kind":"left"/);
    return { scope: 'coding', answer: 'Sixteen is above ten, so keep the left half.' };
  } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const res = await fetch(origin + '/api/run');
  const cookie = res.headers.get('set-cookie').split(';')[0];
  const explain = (data) => fetch(origin + '/api/visual-explain', {
    method: 'POST', headers: { origin, cookie, 'content-type': 'application/json' },
    body: JSON.stringify(data),
  });
  assert.equal((await explain({ target: 31, step: 0 })).status, 400);
  assert.equal((await explain({ target: 10, step: 100 })).status, 400);
  assert.deepEqual(await (await explain({ target: 10, step: 0 })).json(),
    { scope: 'coding', answer: 'Sixteen is above ten, so keep the left half.' });
  const run = await (await fetch(origin + '/api/run', { headers: { cookie } })).json();
  assert.equal(run.run.turns, 0);
});
