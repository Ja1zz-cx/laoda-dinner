import { test, expect } from 'bun:test';
import {
  INVITE_RE,
  clearDraft,
  createInviteId,
  draftKey,
  ensureInviteId,
  loadDraft,
  loadTicket,
  saveDraft,
  saveTicket,
  ticketKey,
} from '../src/storage.js';
import { buildTicket, createInitialDraft } from '../src/ticket.js';

function memoryStorage() {
  const map = new Map();
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

const fixedCrypto = {
  getRandomValues(bytes) {
    const values = [0x01, 0x0a, 0x10, 0xff, 0x7b, 0x00, 0xab, 0xcd];
    bytes.set(values.slice(0, bytes.length));
    return bytes;
  },
};

test('invite id is 16 lowercase hex chars and matches INVITE_RE', () => {
  const id = createInviteId(fixedCrypto);
  expect(id).toBe('010a10ff7b00abcd');
  expect(id).toMatch(INVITE_RE);
  expect(createInviteId(fixedCrypto)).toHaveLength(16);
});

test('ensureInviteId keeps a valid id and history untouched', () => {
  const url = new URL('https://example.test/invite?foo=1&i=ABCDEFGH&z=9#hi');
  const calls = [];
  const history = { replaceState: (...args) => calls.push(args) };
  expect(ensureInviteId(url, history, fixedCrypto)).toBe('ABCDEFGH');
  expect(url.toString()).toBe('https://example.test/invite?foo=1&i=ABCDEFGH&z=9#hi');
  expect(calls).toHaveLength(0);
});

test('ensureInviteId replaces invalid or missing ids and preserves url parts', () => {
  for (const original of [
    'https://example.test/invite?foo=1&i=bad&z=9#hi',
    'https://example.test/invite?foo=1&z=9#hi',
  ]) {
    const url = new URL(original);
    const calls = [];
    const history = { replaceState: (...args) => calls.push(args) };
    const id = ensureInviteId(url, history, fixedCrypto);
    expect(id).toBe('010a10ff7b00abcd');
    expect(url.searchParams.get('i')).toBe(id);
    expect(url.searchParams.get('foo')).toBe('1');
    expect(url.searchParams.get('z')).toBe('9');
    expect(url.hash).toBe('#hi');
    expect(calls).toHaveLength(1);
    const [state, title, next] = calls[0];
    expect(state).toBeNull();
    expect(title).toBe('');
    const written = new URL(next, 'https://example.test');
    expect(written.pathname).toBe('/invite');
    expect(written.hash).toBe('#hi');
    expect(written.searchParams.get('i')).toBe(id);
    expect(written.searchParams.get('foo')).toBe('1');
    expect(written.searchParams.get('z')).toBe('9');
  }
});

test('draft and ticket keys are namespaced per invite', () => {
  expect(draftKey('abc')).toBe('laoda:v1:abc:draft');
  expect(ticketKey('abc')).toBe('laoda:v1:abc:ticket');
});

test('draft save/load round trips per invite and clears independently', () => {
  const storage = memoryStorage();
  const draftA = { ...createInitialDraft('inviteA'), screen: 'food', note: '少辣' };
  const draftB = { ...createInitialDraft('inviteB'), screen: 'time' };
  expect(saveDraft(draftA, storage)).toBe(true);
  expect(saveDraft(draftB, storage)).toBe(true);
  expect(loadDraft('inviteA', storage)).toEqual(draftA);
  expect(loadDraft('inviteB', storage)).toEqual(draftB);
  clearDraft('inviteA', storage);
  expect(loadDraft('inviteA', storage)).toBeNull();
  expect(loadDraft('inviteB', storage)).toEqual(draftB);
});

test('ticket save/load round trips per invite', () => {
  const storage = memoryStorage();
  const draft = {
    ...createInitialDraft('inviteA'),
    time: { date: '2026-12-28', time: '18:30' },
    food: { mode: 'area', restaurant: '', area: '静安', cuisine: '火锅', destinyCuisine: '' },
  };
  const ticket = buildTicket(draft, { now: new Date('2026-12-27T10:00:00+08:00'), random: () => 0 });
  expect(saveTicket(ticket, storage)).toBe(true);
  expect(loadTicket('inviteA', storage)).toEqual(ticket);
  expect(loadTicket('inviteB', storage)).toBeNull();
});

test('loaders reject mismatched invites, corrupted JSON, and invalid shapes', () => {
  const storage = memoryStorage();
  storage.setItem(draftKey('inviteA'), JSON.stringify(createInitialDraft('inviteB')));
  storage.setItem(draftKey('bad'), '{not json');
  storage.setItem(ticketKey('bad'), '{not json');
  storage.setItem(ticketKey('inviteA'), JSON.stringify({ version: 1, inviteId: 'inviteA' }));
  expect(loadDraft('inviteA', storage)).toBeNull();
  expect(loadDraft('bad', storage)).toBeNull();
  expect(loadTicket('bad', storage)).toBeNull();
  expect(loadTicket('inviteA', storage)).toBeNull();
});

test('throwing storage is swallowed and write failures return false', () => {
  const throwing = {
    getItem() { throw new Error('denied'); },
    setItem() { throw new Error('quota'); },
    removeItem() { throw new Error('denied'); },
  };
  expect(loadDraft('inviteA', throwing)).toBeNull();
  expect(loadTicket('inviteA', throwing)).toBeNull();
  expect(saveDraft(createInitialDraft('inviteA'), throwing)).toBe(false);
  expect(saveTicket({}, throwing)).toBe(false);
  expect(() => clearDraft('inviteA', throwing)).not.toThrow();

  const storage = memoryStorage();
  storage.setItem = () => { throw new Error('quota'); };
  expect(saveDraft(createInitialDraft('inviteA'), storage)).toBe(false);
  expect(saveTicket({ inviteId: 'inviteA' }, storage)).toBe(false);
  expect(loadDraft('inviteA', undefined)).toBeNull();
  expect(saveDraft(createInitialDraft('inviteA'), null)).toBe(false);
});
