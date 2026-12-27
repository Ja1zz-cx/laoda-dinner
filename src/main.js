import { mountApp } from './app.js';
import { ensureInviteId } from './storage.js';

const root = document.querySelector('#app');
if (root) {
  const inviteId = ensureInviteId(new URL(location.href), history, crypto);
  mountApp({ root, inviteId });
}
