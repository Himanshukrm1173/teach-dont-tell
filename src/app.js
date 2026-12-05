import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { assessTutorTurn, assertGeminiReady, ProviderFailure } from './ai/gemini.js';
import { answerCodingQuestion } from './ai/ask.js';
import { audioTypes, transcribeClip, sarvamVoiceConfigured } from './ai/transcribe.js';
import { DEMO_VALUES, DEMO_TARGETS, makeDemoTrace } from '../public/demo-trace.js';
import { lesson } from './lesson.js';
import { looksLikeContactInfo } from './privacy.js';
import { createLimits } from './limits.js';
import { newRun, publicRun, submitTurn, TurnFailure } from './tutor.js';

const page = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const assetUrls = {
  '/styles.css': new URL('../public/styles.css', import.meta.url),
  '/app.js': new URL('../public/app.js', import.meta.url),
  '/guide.js': new URL('../public/guide.js', import.meta.url),
  '/visual-lab.js': new URL('../public/visual-lab.js', import.meta.url),
  '/demo-trace.js': new URL('../public/demo-trace.js', import.meta.url),
  '/diagnostic.js': new URL('../public/diagnostic.js', import.meta.url),
  '/voice.js': new URL('../public/voice.js', import.meta.url),
};
const assets = new Map([
  ['/styles.css', 'text/css'], ['/app.js', 'text/javascript'],
  ['/guide.js', 'text/javascript'], ['/voice.js', 'text/javascript'], ['/diagnostic.js', 'text/javascript'], ['/visual-lab.js', 'text/javascript'], ['/demo-trace.js', 'text/javascript'],
].map(([path, type]) => [path, { type, body: readFileSync(assetUrls[path], 'utf8') }]));
const sessionTtl = 20 * 60 * 1000;
const maxAudio = 1_000_000;
const isUuid = (value) => typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
const securityHeaders = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(self), on-device-speech-recognition=(self), geolocation=()',
};

async function boundedBody(req, limit) {
  if (Number(req.headers['content-length']) > limit) throw new TurnFailure(413, 'The request is too large.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) throw new TurnFailure(413, 'The request is too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function requestBody(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
    throw new TurnFailure(415, 'Send the request as JSON.');
  }
  const body = await boundedBody(req, 20_000);
  try {
    return JSON.parse(body.toString('utf8'));
  } catch {
    throw new TurnFailure(400, 'The request is not valid JSON.');
  }
}

export function createApp({
  env = process.env,
  assess = (answer, context) => assessTutorTurn(answer, { env, ...context }),
  ask = (question, context) => answerCodingQuestion(question, { env, ...context }),
  transcribe = (audio, mimeType, signal) => transcribeClip(audio, mimeType, { env, signal }),
  limits = createLimits(),
  publicOrigin = null,
} = {}) {
  const sessions = new Map();
  let lastCleanup = 0;
  let provider = 'configured';
  const publicHost = publicOrigin ? new URL(publicOrigin).host : null;
  const cookieName = publicOrigin ? '__Host-tdt_session' : 'tdt_session';
  const voiceEnabled = env.ENABLE_VOICE_INPUT !== '0' && sarvamVoiceConfigured(env);
  try {
    assertGeminiReady(env);
  } catch (error) {
    provider = error instanceof ProviderFailure ? error.code : 'unavailable';
  }

  const arrayMarkup = lesson.values.map((value, index) =>
    '<li aria-label="Index ' + index + ', value ' + value + '"><strong>' + value + '</strong><span>' + index + '</span></li>').join('');
  const html = page
    .replaceAll('<!-- VOICE_DISABLED -->', voiceEnabled ? '' : 'hidden')
    .replaceAll('<!-- ARRAY -->', arrayMarkup)
    .replaceAll('<!-- TARGET -->', String(lesson.target))
    .replace('<!-- TASKS -->', lesson.tasks.map((task) => '<li>' + task + '</li>').join(''));

  const headers = voiceEnabled ? securityHeaders : { ...securityHeaders,
    'Permissions-Policy': 'camera=(), microphone=(), on-device-speech-recognition=(), geolocation=()',
  };
  return createServer(async (req, res) => {
    const send = (status, type, body, extra = {}) => {
      res.writeHead(status, { ...headers, 'Content-Type': type + '; charset=utf-8', ...extra });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const json = (status, body, extra) => send(status, 'application/json', JSON.stringify(body), extra);
    const limited = (seconds) => json(429, { error: 'Too many requests. Wait ' + seconds + ' seconds and retry.' }, {
      'Retry-After': String(seconds),
    });
    const pathname = req.url.split('?')[0];
    const requestHost = req.headers.host ?? '';
    const validHost = publicHost ? requestHost.toLowerCase() === publicHost
      : /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/i.test(requestHost);
    if (!validHost) {
      return json(421, { error: 'Open the tutor at its configured address.' });
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      if (pathname === '/') return send(200, 'text/html', html);
      const asset = assets.get(pathname);
      if (asset) return send(200, asset.type, asset.body, { 'Cache-Control': 'public, max-age=300' });
      if (pathname === '/api/health') return json(200, { status: 'ok', phase: 6, provider, voice: voiceEnabled ? 'sarvam' : 'disabled' });
    }

    if (!['/api/run', '/api/turn', '/api/reset', '/api/transcribe', '/api/ask', '/api/visual-explain'].includes(pathname)) return send(404, 'text/plain', 'Not found');
    const supported = pathname === '/api/run' ? 'GET' : 'POST';
    if (req.method !== supported) return json(405, { error: 'Method not allowed.' }, { Allow: supported });
    const expectedOrigin = publicOrigin ?? 'http://' + requestHost;
    if (req.headers['sec-fetch-site'] === 'cross-site' ||
        (req.method === 'POST' && req.headers.origin !== expectedOrigin)) {
      return json(403, { error: 'Open the tutor directly at its configured address.' });
    }
    if (pathname === '/api/transcribe' && !voiceEnabled) {
      return json(403, { error: 'Voice input is disabled. Type your practice response instead.' });
    }
    const ip = req.socket.remoteAddress ?? 'local';
    const requestDelay = limits.request(ip);
    if (requestDelay) return limited(requestDelay);

    const now = Date.now();
    if (now - lastCleanup > 30_000) {
      for (const [id, session] of sessions) {
        if (session.expires < now && !session.inFlight) sessions.delete(id);
      }
      lastCleanup = now;
    }
    const sessionCookie = req.headers.cookie?.split(';').map((part) => part.trim())
      .find((part) => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
    const cookie = isUuid(sessionCookie) ? sessionCookie : undefined;
    const session = sessions.get(cookie);
    if (pathname === '/api/run') {
      if (session && session.expires >= now) {
        session.expires = now + sessionTtl;
        return json(200, { run: publicRun(session.run), provider });
      }
      const newRunDelay = limits.newRun(ip);
      if (newRunDelay) return limited(newRunDelay);
      if (sessions.size >= 250) return json(503, { error: 'The preview is busy. Try again later.' });
      const id = randomUUID();
      const run = newRun();
      sessions.set(id, { run, expires: now + sessionTtl });
      const secure = publicOrigin ? '; Secure' : '';
      return json(200, { run: publicRun(run), provider }, {
        'Set-Cookie': cookieName + '=' + id + '; Path=/; HttpOnly; SameSite=Strict' + secure,
      });
    }
    if (!session || session.expires < now) return json(409, { error: 'This session expired. Refresh to start a run.' });

    try {
      if (pathname === '/api/transcribe') {
        const mime = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
        if (!Object.hasOwn(audioTypes, mime)) throw new TurnFailure(415, 'This recording format is not supported.');
        const audio = await boundedBody(req, maxAudio);
        if (!audioTypes[mime](audio)) throw new TurnFailure(400, 'The audio clip is empty or invalid.');
        const delay = limits.transcription(ip, cookie);
        if (delay) return limited(delay);
        const abort = new AbortController();
        const closed = () => abort.abort();
        res.once('close', closed);
        try {
          const transcript = await transcribe(audio, mime, abort.signal);
          return json(200, { transcript });
        } finally {
          res.off('close', closed);
        }
      }
      const input = await requestBody(req);
      session.expires = now + sessionTtl;
      if (pathname === '/api/ask' || pathname === '/api/visual-explain') {
        let question;
        if (pathname === '/api/visual-explain') {
          if (!DEMO_TARGETS.includes(input?.target) || !Number.isInteger(input?.step) || input.step < 0) {
            throw new TurnFailure(400, 'Choose a valid visualizer step.');
          }
          const frame = makeDemoTrace(input.target)[input.step];
          if (!frame) throw new TurnFailure(400, 'Choose a valid visualizer step.');
          question = 'Explain only this verified Binary Search diagram frame in two short beginner-friendly sentences. ' +
            'Do not add any unprovided bounds or indexes: sorted example ' + JSON.stringify(DEMO_VALUES) +
            ', goal value ' + input.target + ', frame ' + JSON.stringify(frame) +
            '. If kind is left or right, that is the side kept, not the side dropped.';
        } else question = typeof input?.question === 'string' ? input.question.trim() : '';
        if (!question || question.length > 1_500) throw new TurnFailure(400, 'Enter a coding question of up to 1,500 characters.');
        if (looksLikeContactInfo(question)) throw new TurnFailure(422, 'Remove contact information before sending.');
        const delay = limits.assessment(ip, cookie);
        if (delay) return limited(delay);
        const abort = new AbortController();
        const closed = () => abort.abort();
        res.once('close', closed);
        try {
          return json(200, await ask(question, { signal: abort.signal, activeAssessment: !session.run.outcome }));
        } finally {
          res.off('close', closed);
        }
      }
      if (!input || !isUuid(input.runId)) throw new TurnFailure(400, 'The run identifier is invalid.');
      if (pathname === '/api/reset') {
        if (input.runId !== session.run.id) throw new TurnFailure(409, 'This run is already reset.');
        session.run = newRun();
        const priorAssessment = session.inFlight;
        session.inFlight = null;
        priorAssessment?.abort();
        return json(200, { run: publicRun(session.run), provider });
      }
      if (!isUuid(input.requestId) || !['submit', 'reveal'].includes(input.action) ||
          !Number.isInteger(input.baseTurn) || input.baseTurn < 0 || input.baseTurn > 3 ||
          typeof input.answer !== 'string' || input.answer.length > 4_000) {
        throw new TurnFailure(400, 'Provide a valid attempt of no more than 4,000 characters.');
      }
      if (input.action === 'submit' && looksLikeContactInfo(input.answer)) {
        throw new TurnFailure(422, 'Remove the email address or phone number before sending. Your draft was kept.');
      }
      const limitedAssess = (answer, context) => {
        const assessDelay = limits.assessment(ip, cookie);
        if (assessDelay) {
          throw new TurnFailure(429, 'AI requests are limited. Wait ' + assessDelay + ' seconds before retrying.', {
            retryAfter: assessDelay,
          });
        }
        return assess(answer, context);
      };
      return json(200, { run: await submitTurn(session, input, limitedAssess), provider });
    } catch (error) {
      if (res.destroyed) return;
      if (error instanceof ProviderFailure && ['INVALID_INPUT', 'CONTACT_INFO'].includes(error.code)) {
        return json(error.code === 'CONTACT_INFO' ? 422 : 400, { error: error.message });
      }
      if (error instanceof ProviderFailure) return json(error.code === 'QUOTA_LIMIT' ? 429 : 503, { error: error.message });
      if (error instanceof TurnFailure) {
        const extra = error.retryAfter ? { 'Retry-After': String(error.retryAfter) } : {};
        return json(error.status, { error: error.message }, extra);
      }
      return json(500, { error: 'Something went wrong. Your draft is still available.' });
    }
  });
}

const configuredOrigin = process.env.PUBLIC_ORIGIN?.trim() || (process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL : null);
export default createApp({ publicOrigin: configuredOrigin });
