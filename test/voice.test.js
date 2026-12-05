import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { setupRecording } from '../public/voice.js';
import { sarvamVoiceConfigured, transcribeClip } from '../src/ai/transcribe.js';

test('recorded audio uploads only on approval and edits the draft', async (t) => {
  let tracksStopped = false;
  let uploaded = false;
  let draftEvents = 0;
  const stream = { getTracks: () => [{ stop: () => { tracksStopped = true; } }] };
  class Recorder {
    static isTypeSupported() { return true; }
    constructor(incoming, options) { this.stream = incoming; this.mimeType = options.mimeType; }
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable({ data: new Blob(['audio fixture']) });
      this.onstop();
    }
  }
  for (const [object, key, value] of [[globalThis, 'MediaRecorder', Recorder],
    [navigator, 'mediaDevices', { getUserMedia: async () => stream }]]) {
    const original = Object.getOwnPropertyDescriptor(object, key);
    Object.defineProperty(object, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(object, key, original);
      else delete object[key];
    });
  }
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(url, '/api/transcribe');
    assert.equal(request.method, 'POST');
    assert.equal(await request.body.text(), 'audio fixture');
    uploaded = true;
    return Response.json({ transcript: 'the midpoint' });
  });
  const button = () => ({ setAttribute() {}, addEventListener(_event, listener) { this.click = listener; } });
  const mic = button();
  const transcribe = button();
  const discard = button();
  const input = {
    value: 'I checked', maxLength: 4000, selectionStart: 9, selectionEnd: 9,
    setRangeText(text, start, end) { this.value = this.value.slice(0, start) + text + this.value.slice(end); },
    focus() {},
    dispatchEvent(event) { assert.equal(event.type, 'input'); draftEvents += 1; },
  };
  const status = {};
  setupRecording({ mic, transcribe, discard, input, status });
  await mic.click();
  await mic.click();
  assert.equal(tracksStopped, true);
  assert.equal(uploaded, false);
  assert.equal(transcribe.hidden, false);
  assert.match(status.textContent, /send this recording to Sarvam AI/);
  assert.equal(transcribe.textContent, 'Transcribe with Sarvam');
  await transcribe.click();
  assert.equal(input.value, 'I checked the midpoint');
  assert.equal(draftEvents, 1);
  assert.match(status.textContent, /Edit it before sending/);
  assert.equal(transcribe.hidden, true);
});

test('the audio route returns a transcript without consuming a tutor turn', async (t) => {
  const { createApp } = await import('../src/app.js');
  const app = createApp({ env: { ENABLE_VOICE_INPUT: '1', SARVAM_API_KEY: 'test-only-fixture-key' }, transcribe: async (clip, mime) => {
    assert.equal(mime, 'audio/webm');
    assert.equal(clip.length, 5);
    return 'Compare the midpoint.';
  } });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise((resolve) => app.close(resolve)));
  const base = 'http://127.0.0.1:' + app.address().port;
  const homepage = await fetch(base + '/');
  assert.match(homepage.headers.get('permissions-policy'), /microphone=\(self\)/);
  assert.doesNotMatch(await homepage.text(), /id="dictate"\s+hidden/);
  const init = await fetch(base + '/api/run');
  const cookie = init.headers.get('set-cookie').split(';')[0];
  const send = (body, origin = base) => fetch(base + '/api/transcribe', {
    method: 'POST', headers: { cookie, origin, 'content-type': 'audio/webm' }, body,
  });
  const clip = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0]);
  assert.equal((await send(clip, 'https://other.example')).status, 403);
  assert.equal((await send('malformed audio')).status, 400);
  assert.deepEqual(await (await send(clip)).json(), { transcript: 'Compare the midpoint.' });
  const { run } = await (await fetch(base + '/api/run', { headers: { cookie } })).json();
  assert.equal(run.turns, 0);
  assert.deepEqual(run.messages, []);
});

test('Sarvam STT sends an authenticated multipart clip, not a Gemini request', async () => {
  const clip = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0]);
  const env = { SARVAM_API_KEY: 'test-only-fixture-key' };
  assert.equal(sarvamVoiceConfigured(env), true);
  const result = await transcribeClip(clip, 'audio/webm', {
    env,
    fetchImpl: async (url, options) => {
      assert.equal(url, 'https://api.sarvam.ai/speech-to-text');
      assert.equal(options.method, 'POST');
      assert.equal(options.redirect, 'error');
      assert.equal(options.headers['api-subscription-key'], 'test-only-fixture-key');
      assert.equal(options.headers['Content-Type'], undefined); // Fetch supplies the multipart boundary.
      assert.equal(options.signal.aborted, false);
      assert.equal(options.body.get('model'), 'saaras:v4');
      assert.equal(options.body.get('mode'), 'transcribe');
      assert.equal(options.body.get('language_code'), 'unknown');
      assert.ok(JSON.parse(options.body.get('keyterms')).includes('binary search'));
      const file = options.body.get('file');
      assert.equal(file.name, 'practice.webm');
      assert.equal(file.type, 'audio/webm');
      assert.deepEqual(Buffer.from(await file.arrayBuffer()), clip);
      return Response.json({ transcript: '  midpoint 4  ' });
    },
  });
  assert.equal(result, 'midpoint 4');
});

test('Sarvam STT does not call the provider without a configured key or valid audio', async () => {
  const clip = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0]);
  let requests = 0;
  const fetchImpl = async () => { requests++; throw new Error('unexpected'); };
  assert.equal(sarvamVoiceConfigured({ SARVAM_API_KEY: ' ' }), false);
  await assert.rejects(transcribeClip(clip, 'audio/webm', { env: {}, fetchImpl }), { code: 'SARVAM_KEY_MISSING' });
  await assert.rejects(
    transcribeClip(Buffer.from('not audio'), 'audio/wav', { env: { SARVAM_API_KEY: 'test' }, fetchImpl }),
    { code: 'TRANSCRIPTION_FAILED' },
  );
  assert.equal(requests, 0);
});

test('Sarvam failures expose stable errors without echoing provider responses', async () => {
  const clip = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0]);
  const env = { SARVAM_API_KEY: 'test-only-fixture-key' };
  for (const [status, code] of [[403, 'SARVAM_ACCESS_DENIED'], [429, 'QUOTA_LIMIT'], [500, 'TRANSCRIPTION_FAILED']]) {
    await assert.rejects(transcribeClip(clip, 'audio/webm', { env, fetchImpl: async () =>
      Response.json({ error: 'provider payload must not be echoed' }, { status }) }), (error) =>
      error.code === code && !error.message.includes('provider payload'));
  }
  await assert.rejects(transcribeClip(clip, 'audio/webm', { env, fetchImpl: async () =>
    Response.json({ transcript: { unsafe: true } }) }), { code: 'TRANSCRIPTION_FAILED' });
});

test('the voice feature stays hidden when the flag is on but the Sarvam key is absent', async (t) => {
  const { createApp } = await import('../src/app.js');
  const app = createApp({ env: { ENABLE_VOICE_INPUT: '1' } });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise((resolve) => app.close(resolve)));
  const base = 'http://127.0.0.1:' + app.address().port;
  const homepage = await fetch(base + '/');
  assert.match(homepage.headers.get('permissions-policy'), /microphone=\(\)/);
  assert.match(await homepage.text(), /id="dictate"\s+hidden/);
  const rejected = await fetch(base + '/api/transcribe', { method: 'POST', headers: { origin: base } });
  assert.equal(rejected.status, 403);
  assert.match((await rejected.json()).error, /voice input is disabled/i);
});
