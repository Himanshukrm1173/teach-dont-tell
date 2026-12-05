import { createApp } from './app.js';
import { readServerSettings } from './settings.js';

try {
  const { port, host, publicOrigin } = readServerSettings();
  createApp({ publicOrigin }).listen(port, host, () => {
    console.log('Tutor listening at ' + (publicOrigin ?? 'http://127.0.0.1:' + port));
  });
} catch (error) {
  console.error('Tutor startup blocked. ' + error.message);
  process.exitCode = 1;
}
