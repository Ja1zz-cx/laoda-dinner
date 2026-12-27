import { Window } from 'happy-dom';
import { mountApp } from '../../src/app.js';

export function createMemoryStorage() {
  const map = new Map();
  const writes = [];
  return {
    map,
    writes,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      const text = String(value);
      map.set(key, text);
      writes.push([key, text]);
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

const DEFAULT_NOW = () => new Date('2026-12-27T09:00:00+08:00');

export function createHarness() {
  const win = new Window({ url: 'https://example.test/' });
  const doc = win.document;
  const root = doc.createElement('div');
  root.id = 'app';
  doc.body.appendChild(root);
  const session = createMemoryStorage();
  const local = createMemoryStorage();

  function mount(overrides = {}) {
    const options = {
      root,
      inviteId: 'invite-test-1',
      doc,
      win,
      session,
      local,
      now: DEFAULT_NOW,
      random: () => 0,
      spinMs: 0,
      copy: async () => true,
      ...overrides,
    };
    const app = mountApp(options);
    return {
      win,
      doc,
      root,
      app,
      session: options.session,
      local: options.local,
      options,
    };
  }

  return { win, doc, root, session, local, mount };
}

export const mount = (overrides = {}) => createHarness().mount(overrides);
