import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { setupRecording } from '../public/voice.js';
import { createApp } from '../src/app.js';

test('recorded audio uploads only on approval and edits the draft', async (t) => {
  let tracksStopped = false;
  let uploaded = false;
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
  };
  setupRecording({ mic, transcribe, discard, input, status: {} });
  await mic.click();
  await mic.click();
  assert.equal(tracksStopped, true);
  assert.equal(uploaded, false);
  assert.equal(transcribe.hidden, false);
  await transcribe.click();
  assert.equal(input.value, 'I checked the midpoint');
  assert.equal(transcribe.hidden, true);
});

test('the audio route returns a transcript without consuming a tutor turn', async (t) => {
  const app = createApp({ env: { ENABLE_VOICE_INPUT: '1' }, transcribe: async (clip, mime) => {
    assert.equal(mime, 'audio/webm');
    assert.equal(clip.length, 5);
    return 'Compare the midpoint.';
  } });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise((resolve) => app.close(resolve)));
  const base = 'http://127.0.0.1:' + app.address().port;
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
