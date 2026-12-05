import { ProviderFailure } from './gemini.js';

const SARVAM_ENDPOINT = 'https://api.sarvam.ai/speech-to-text';
const SARVAM_MODEL = 'saaras:v4';
const EXTENSIONS = Object.freeze({
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'mp4',
  'audio/wav': 'wav',
});

export const audioTypes = {
  'audio/webm': (buf) => buf.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])),
  'audio/ogg': (buf) => buf.toString('ascii', 0, 4) === 'OggS',
  'audio/mp4': (buf) => buf.toString('ascii', 4, 8) === 'ftyp',
  'audio/wav': (buf) => buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE',
};

export function sarvamVoiceConfigured(env = process.env) {
  return typeof env.SARVAM_API_KEY === 'string' && env.SARVAM_API_KEY.trim().length > 0;
}

export async function transcribeClip(audio, mimeType, { env = process.env, signal, fetchImpl = fetch } = {}) {
  if (!sarvamVoiceConfigured(env)) {
    throw new ProviderFailure('SARVAM_KEY_MISSING', 'Voice transcription is not set up. Type your response instead.');
  }
  if (!Object.hasOwn(EXTENSIONS, mimeType) || !Buffer.isBuffer(audio) || !audioTypes[mimeType](audio)) {
    throw new ProviderFailure('TRANSCRIPTION_FAILED', 'The recording format is invalid. Record a new clip or type your response.');
  }

  const form = new FormData();
  form.append('file', new Blob([audio], { type: mimeType }), 'practice.' + EXTENSIONS[mimeType]);
  form.set('model', SARVAM_MODEL);
  form.set('mode', 'transcribe');
  form.set('language_code', 'unknown');
  form.set('keyterms', JSON.stringify(['binary search', 'midpoint', 'sorted array', 'lower bound', 'upper bound', 'index']));

  const timeout = AbortSignal.timeout(15_000);
  let res;
  try {
    res = await fetchImpl(SARVAM_ENDPOINT, {
      method: 'POST', redirect: 'error', signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: { 'api-subscription-key': env.SARVAM_API_KEY.trim(), Accept: 'application/json' },
      body: form,
    });
  } catch {
    throw new ProviderFailure('TRANSCRIPTION_TIMEOUT', 'Sarvam transcription could not connect or timed out. Retry the clip or type your response.');
  }
  if (res.status === 429) throw new ProviderFailure('QUOTA_LIMIT', 'Sarvam transcription is temporarily rate-limited. Wait a moment or type your response.');
  if (res.status === 401 || res.status === 403) {
    throw new ProviderFailure('SARVAM_ACCESS_DENIED', 'Sarvam could not authorize voice transcription. Type your response instead.');
  }
  if (!res.ok) {
    throw new ProviderFailure('TRANSCRIPTION_FAILED', 'Sarvam could not transcribe this clip. Record a new clip or type your response.');
  }
  try {
    const result = await res.json();
    if (typeof result?.transcript !== 'string' || result.transcript.length > 4000) throw new Error();
    return result.transcript.trim();
  } catch {
    throw new ProviderFailure('TRANSCRIPTION_FAILED', 'Sarvam returned an unreadable transcript. Please retry or type your response.');
  }
}
