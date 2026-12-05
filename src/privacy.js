// Catch obvious contact details before storage or a model call. This is not a general PII detector.
const EMAIL = /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i;
const PHONE = /(?<![\d.,])\+?\(?\d(?:[ ().-]{0,3}\d){9,14}(?!\d)/g;

export function looksLikeContactInfo(answer) {
  const text = answer.normalize('NFKC');
  if (EMAIL.test(text)) return true;
  return Array.from(text.matchAll(PHONE), (m) => m[0].replace(/[^0-9]/g, '').length)
    .some((digits) => digits >= 10 && digits <= 15);
}
