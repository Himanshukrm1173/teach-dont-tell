import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { request } from 'node:http';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { readServerSettings } from '../src/settings.js';

const publicOrigin = 'https://tutor.example';
const fakeFree = { GEMINI_API_KEY: 'test-fixture-no-provider-credential', GEMINI_FREE_TIER_CONFIRMED: '1' };

test('default startup stays on loopback and an external bind requires an exact origin', () => {
  assert.deepEqual(readServerSettings({}), { port: 4173, host: '127.0.0.1', publicOrigin: null });
  assert.throws(() => readServerSettings({ HOST: '0.0.0.0' }), /External binding requires PUBLIC_ORIGIN/);
});

test('public startup refuses unconfirmed Gemini access and invalid origin shapes', () => {
  const publicEnv = { HOST: '0.0.0.0', PUBLIC_ORIGIN: publicOrigin };
  assert.throws(() => readServerSettings(publicEnv), { code: 'KEY_MISSING' });
  assert.throws(() => readServerSettings({ ...publicEnv, GEMINI_API_KEY: fakeFree.GEMINI_API_KEY }), { code: 'FREE_TIER_UNCONFIRMED' });
  for (const origin of [
    'http://tutor.example', 'https://tutor.example/practice', 'https://tutor.example?token=x',
    'https://local@tutor.example', 'https://localhost', 'https://127.0.0.1',
  ]) {
    assert.throws(() => readServerSettings({ ...publicEnv, ...fakeFree, PUBLIC_ORIGIN: origin }), /PUBLIC_ORIGIN/);
  }
  assert.deepEqual(readServerSettings({ ...publicEnv, ...fakeFree, PORT: '8080' }), {
    host: '0.0.0.0', publicOrigin, port: 8080,
  });
});

function send(port, path, { body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = request({
      hostname: '127.0.0.1', port, path, method: body ? 'POST' : 'GET',
      headers: { Host: 'tutor.example', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, cookie: res.headers['set-cookie']?.[0], data: JSON.parse(data) });
        } catch (error) {
          reject(error);
        }
      });
      res.on('error', reject);
    });
    req.on('error', reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

test('hosted configuration checks exact Host and HTTPS Origin and uses secure session cookies', async (t) => {
  const app = createApp({ env: fakeFree, publicOrigin, assess: () => assert.fail('Reveal requires no inference.') });
  app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => app.close(resolve)));
  await once(app, 'listening');
  const { port } = app.address();

  const wrongHost = await send(port, '/api/run', { headers: { Host: 'lookalike.example', 'X-Forwarded-Host': 'tutor.example' } });
  assert.equal(wrongHost.status, 421);
  const start = await send(port, '/api/run');
  assert.equal(start.status, 200);
  assert.match(start.cookie, /^__Host-tdt_session=[a-f0-9-]+; Path=\/; HttpOnly; SameSite=Strict; Secure$/);
  const cookie = start.cookie.split(';')[0];
  const turn = {
    runId: start.data.run.id, baseTurn: 0, requestId: randomUUID(), action: 'reveal', answer: '',
  };

  assert.equal((await send(port, '/api/turn', {
    body: turn, headers: { Origin: 'http://tutor.example', Cookie: cookie, 'X-Forwarded-Proto': 'https' },
  })).status, 403);
  const result = await send(port, '/api/turn', { body: turn, headers: { Origin: publicOrigin, Cookie: cookie } });
  assert.equal(result.status, 200);
  assert.equal(result.data.run.turns, 1);
  assert.equal(result.data.run.outcome.label, 'Getting Started');
});
