const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium } = require('playwright');

(async () => {
  const { createApp } = await import('../src/app.js');
  let transcriptions = 0;
  const app = createApp({
    env: { GEMINI_API_KEY: 'test-fixture', GEMINI_FREE_TIER_CONFIRMED: '1',
      ENABLE_VOICE_INPUT: '1', SARVAM_API_KEY: 'test-fixture' },
    ask: async () => ({ scope: 'coding', answer: 'Python dictionaries map keys to values.' }),
    transcribe: async () => { transcriptions++; return 'I check the midpoint of the current range.'; },
    assess: async () => ({ intent: 'attempt', complete: true, matching: 8, matchingFields: ['initial', 'first_mid'], gap: 'none' }),
  });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  let browser;
  try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
    const page = await browser.newPage({ permissions: ['microphone'], viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(8000);
    const start = 'http://127.0.0.1:' + app.address().port;
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(start);
    await page.locator('#diagnostic-title').waitFor();
    assert.equal(await page.locator('#workspace').isVisible(), false);
    for (const choice of [1, 0, 0, 2, 1, 1]) {
      await page.locator('#diagnostic-body input').nth(choice).check();
      await page.getByRole('button', { name: /Next question|See my learning plan/ }).click();
    }
    await page.getByRole('heading', { name: 'Targeted practice' }).waitFor();
    assert.match(await page.locator('#plan-summary').textContent(), /4 of 6/);
    await page.getByRole('button', { name: 'Review my first gap' }).click();
    await page.getByRole('heading', { name: 'Find the middle' }).waitFor();
    await page.reload();
    await page.getByRole('button', { name: 'Check my understanding' }).click();
    await page.getByLabel('Choose your answer').selectOption('0');
    await page.getByRole('button', { name: 'Check answer' }).click();
    assert.equal(await page.locator('#checkpoint-total').textContent(), '0 of 5 checked');
    await page.getByLabel('Choose your answer').selectOption('1');
    await page.getByRole('button', { name: 'Check answer' }).click();
    assert.equal(await page.locator('#checkpoint-total').textContent(), '1 of 5 checked');
    await page.getByRole('button', { name: 'Next unchecked checkpoint' }).click();
    await page.getByRole('button', { name: /Add the current bounds/ }).click();
    assert.equal(await page.locator('#checkpoint-total').textContent(), '2 of 5 checked');
    await page.getByRole('button', { name: 'Return to trace' }).click();
    await page.locator('#answer').fill('Keep this unsent trace');
    await page.getByRole('button', { name: 'Continue checkpoints' }).click();
    await page.getByRole('button', { name: 'Return to trace' }).click();
    assert.equal(await page.locator('#answer').inputValue(), 'Keep this unsent trace');
    await page.locator('#coding-link').click();
    await page.locator('#coding-question').fill('What is a dictionary in Python?');
    await page.getByRole('button', { name: 'Ask tutor' }).click();
    await page.getByText('Python dictionaries map keys to values.').waitFor();
    assert.match(await page.locator('#progress').textContent(), /^0 of 3 turns/);
    await page.locator('#dictate').click();
    await page.getByRole('button', { name: /Stop recording/ }).waitFor();
    // A short recording interval is necessary for MediaRecorder to emit a valid audio chunk.
    await page.waitForTimeout(450);
    await page.locator('#dictate').click();
    const consent = page.locator('#transcribe-clip');
    await consent.waitFor();
    assert.equal(transcriptions, 0);
    await consent.click();
    await page.getByText(/Transcript added/).waitFor();
    assert.equal(transcriptions, 1);
    assert.match(await page.locator('#answer').inputValue(), /midpoint of the current range/);
    await page.getByRole('button', { name: 'Send trace' }).click();
    await page.locator('#outcome-label').waitFor();
    assert.equal(await page.locator('#checkpoint-total').textContent(), '3 of 5 checked');
    await page.reload();
    assert.equal(await page.locator('#checkpoint-total').textContent(), '3 of 5 checked');
    assert.deepEqual(errors, []);
    console.log('Chromium 390px: dropdown, MCQ, truthful checkpoint progress, retained draft, independent Q&A, mic consent and editable transcript, and live UI grading via fixtures passed.');
  } finally { await browser?.close(); await new Promise(resolve => app.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
