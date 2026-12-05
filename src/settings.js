import { assertGeminiReady } from './ai/gemini.js';

export function readServerSettings(env = process.env) {
  const port = Number(env.PORT || '4173');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a number from 1 through 65535.');
  }

  const host = env.HOST?.trim() || '127.0.0.1';
  if (!['127.0.0.1', '0.0.0.0'].includes(host)) {
    throw new Error('HOST must be 127.0.0.1 for preview or 0.0.0.0 for an approved host.');
  }

  const configuredOrigin = env.PUBLIC_ORIGIN?.trim();
  if (!configuredOrigin) {
    if (host === '0.0.0.0') throw new Error('External binding requires PUBLIC_ORIGIN and an eligible AI configuration.');
    return { port, host, publicOrigin: null };
  }

  let url;
  try {
    url = new URL(configuredOrigin);
  } catch {
    throw new Error('PUBLIC_ORIGIN must be the exact HTTPS origin of the approved host.');
  }
  const publicDnsName = /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i;
  if (url.protocol !== 'https:' || !publicDnsName.test(url.hostname) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      ![url.origin, url.origin + '/'].includes(configuredOrigin)) {
    throw new Error('PUBLIC_ORIGIN must be an HTTPS origin with a DNS hostname and no path, query, fragment, or credentials.');
  }

  assertGeminiReady(env);
  return { port, host, publicOrigin: url.origin };
}
