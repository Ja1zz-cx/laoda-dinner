import { test, expect } from 'bun:test';
import {
  buildTicket,
  createInitialDraft,
  foodLabel,
  formatTicketText,
  formatTicketTime,
  isValidTicket,
  makeTicketNo,
  normalizeDraft,
  validateFood,
  validateTime,
} from '../src/ticket.js';

const NOW = new Date('2026-12-27T10:00:00+08:00');

function validDraft(overrides = {}) {
  return {
    ...createInitialDraft('invite-1'),
    screen: 'confirm',
    time: { date: '2026-12-28', time: '18:30' },
    food: { mode: 'area', restaurant: '', area: '静安', cuisine: '火锅', destinyCuisine: '' },
    note: '少辣，不要香菜',
    ...overrides,
  };
}

test('initial draft has stable shape and safe defaults', () => {
  expect(createInitialDraft('abc')).toEqual({
    version: 1,
    inviteId: 'abc',
    screen: 'cover',
    time: { date: '', time: '' },
    food: { mode: 'restaurant', restaurant: '', area: '全上海', cuisine: '', destinyCuisine: '', destinyHistory: [] },
    note: '',
    noFreeOpen: false,
  });
});

test('validateTime reports date, time, then past-slot errors in priority order', () => {
  expect(validateTime(createInitialDraft('x'), NOW)).toEqual({ ok: false, message: '老大，日子还没翻牌呢' });
  expect(validateTime(validDraft({ time: { date: '2026-12-27', time: '' } }), NOW)).toEqual({ ok: false, message: '老大，几点开饭还没说呢' });
  expect(validateTime(validDraft({ time: { date: '2026-12-27', time: '25:00' } }), NOW)).toEqual({ ok: false, message: '老大，几点开饭还没说呢' });
  expect(validateTime(validDraft({ time: { date: '2026-02-30', time: '18:30' } }), NOW)).toEqual({ ok: false, message: '这个点已经过去了，老大要不再挑挑？' });
  expect(validateTime(validDraft({ time: { date: '2026-12-27', time: '10:00' } }), NOW)).toEqual({ ok: false, message: '这个点已经过去了，老大要不再挑挑？' });
  expect(validateTime(validDraft({ time: { date: '2026-12-27', time: '10:01' } }), NOW)).toEqual({ ok: true });
  expect(validateTime(validDraft(), NOW)).toEqual({ ok: true });
});

test('validateFood accepts all three modes and rejects invalid choices', () => {
  const base = createInitialDraft('x');
  expect(validateFood({ ...base, food: { ...base.food, mode: 'restaurant', restaurant: '  ' } })).toEqual({ ok: false, message: '老大，还没点菜呢' });
  expect(validateFood({ ...base, food: { ...base.food, mode: 'restaurant', restaurant: ' 阿明火锅 ' } })).toEqual({ ok: true });
  expect(validateFood({ ...base, food: { ...base.food, mode: 'restaurant', restaurant: '店'.repeat(41) } })).toEqual({ ok: false, message: '老大，还没点菜呢' });
  expect(validateFood({ ...base, food: { ...base.food, mode: 'area', area: '静安', cuisine: '' } })).toEqual({ ok: false, message: '老大，还没点菜呢' });
  expect(validateFood({ ...base, food: { ...base.food, mode: 'area', area: '火星', cuisine: '火锅' } })).toEqual({ ok: false, message: '老大，还没点菜呢' });
  expect(validateFood({ ...base, food: { ...base.food, mode: 'area', area: '全上海', cuisine: '其他' } })).toEqual({ ok: true });
  expect(validateFood({ ...base, food: { ...base.food, mode: 'destiny', destinyCuisine: '其他' } })).toEqual({ ok: false, message: '老大，还没点菜呢' });
  expect(validateFood({ ...base, food: { ...base.food, mode: 'destiny', destinyCuisine: '火锅' } })).toEqual({ ok: true });
  expect(validateFood({ ...base, food: { ...base.food, mode: 'unknown' } })).toEqual({ ok: false, message: '老大，还没点菜呢' });
});

test('foodLabel formats restaurant, area, and destiny labels', () => {
  expect(foodLabel({ mode: 'restaurant', restaurant: '阿明火锅' })).toBe('直接报店名：阿明火锅');
  expect(foodLabel({ mode: 'area', area: '静安', cuisine: '火锅' })).toBe('静安 · 火锅（店等小的找）');
  expect(foodLabel({ mode: 'area', area: '全上海', cuisine: '烧烤' })).toBe('全上海 · 烧烤（店等小的找）');
  expect(foodLabel({ mode: 'destiny', cuisine: '日料' })).toBe('天意指定：日料（店等小的找）');
  expect(foodLabel({ mode: 'destiny', destinyCuisine: '日料' })).toBe('天意指定：日料（店等小的找）');
});

test('makeTicketNo uses chosen date and base32 charset', () => {
  expect(makeTicketNo('2026-12-28', () => 0)).toBe('261228-AAA');
  expect(makeTicketNo('2027-01-01', () => 0.999999)).toBe('270101-999');
});

test('buildTicket trims and caps text, maps modes, and ignores now for ticket number', () => {
  const base = validDraft({ note: '  少辣，不要香菜  ' });
  const ticket = buildTicket(base, { now: NOW, random: () => 0 });
  expect(ticket).toEqual({
    version: 1,
    inviteId: 'invite-1',
    date: '2026-12-28',
    time: '18:30',
    note: '少辣，不要香菜',
    food: { mode: 'area', area: '静安', cuisine: '火锅' },
    ticketNo: '261228-AAA',
    createdAt: NOW.toISOString(),
  });
  expect(buildTicket(validDraft({ note: '   ' }), { now: NOW }).note).toBe('');

  const restaurant = buildTicket(validDraft({ food: { mode: 'restaurant', restaurant: '  阿明火锅  ' } }), { now: NOW, random: () => 0 });
  expect(restaurant.food).toEqual({ mode: 'restaurant', restaurant: '阿明火锅' });
  expect(buildTicket(validDraft({ note: '啊'.repeat(45) }), { now: NOW }).note).toHaveLength(40);
  expect(() => buildTicket(validDraft({ food: { mode: 'restaurant', restaurant: '店'.repeat(41) } }), { now: NOW })).toThrow('老大，还没点菜呢');
  expect(buildTicket(validDraft({ food: { mode: 'restaurant', restaurant: ` ${'店'.repeat(40)} ` } }), { now: NOW }).food.restaurant).toHaveLength(40);

  const destiny = buildTicket(validDraft({ food: { mode: 'destiny', cuisine: '', destinyCuisine: '火锅' } }), { now: NOW });
  expect(destiny.food).toEqual({ mode: 'destiny', cuisine: '火锅' });
});

test('buildTicket throws for invalid time or food', () => {
  expect(() => buildTicket(validDraft({ time: { date: '2026-12-27', time: '09:00' } }), { now: NOW })).toThrow('这个点已经过去了，老大要不再挑挑？');
  expect(() => buildTicket(validDraft({ food: { mode: 'destiny', destinyCuisine: '其他' } }), { now: NOW })).toThrow('老大，还没点菜呢');
});

test('formatTicketText matches the ticket copy with and without note', () => {
  const ticket = buildTicket(validDraft(), { now: NOW, random: () => 0 });
  expect(formatTicketTime(ticket)).toBe('2026年12月28日 周一 18:30');
  expect(formatTicketText(ticket)).toBe([
    '【干饭许可证 · 老大专用】',
    '持票人：老大',
    '时间：2026年12月28日 周一 18:30',
    '吃啥：静安 · 火锅（店等小的找）',
    '吩咐：少辣，不要香菜',
    '买单人：小的',
    '编号：No. 261228-AAA',
    '截图或生成海报发给小的，小的这就去安排。',
  ].join('\n'));

  const noNote = buildTicket(validDraft({ note: '   ', food: { mode: 'restaurant', restaurant: '阿明火锅' } }), { now: NOW, random: () => 0 });
  expect(formatTicketText(noNote)).toBe([
    '【干饭许可证 · 老大专用】',
    '持票人：老大',
    '时间：2026年12月28日 周一 18:30',
    '吃啥：直接报店名：阿明火锅',
    '买单人：小的',
    '编号：No. 261228-AAA',
    '截图或生成海报发给小的，小的这就去安排。',
  ].join('\n'));
});

test('normalizeDraft validates identity and fills defaults for partial drafts', () => {
  expect(normalizeDraft(null, 'invite-1')).toBeNull();
  expect(normalizeDraft({ version: 2, inviteId: 'invite-1' }, 'invite-1')).toBeNull();
  expect(normalizeDraft({ version: 1, inviteId: 'other' }, 'invite-1')).toBeNull();
  expect(normalizeDraft({
    version: 1,
    inviteId: 'invite-1',
    time: { date: '2026-12-28' },
    food: { mode: 'area', cuisine: '火锅' },
    note: '少辣',
    noFreeOpen: true,
  }, 'invite-1')).toEqual({
    version: 1,
    inviteId: 'invite-1',
    screen: 'cover',
    time: { date: '2026-12-28', time: '' },
    food: { mode: 'area', restaurant: '', area: '全上海', cuisine: '火锅', destinyCuisine: '', destinyHistory: [] },
    note: '少辣',
    noFreeOpen: true,
  });
});

test('normalizeDraft sanitizes destiny history and backfills older drafts', () => {
  const base = { version: 1, inviteId: 'invite-1' };
  const oldDraft = normalizeDraft({
    ...base,
    food: { mode: 'destiny', destinyCuisine: '火锅' },
  }, 'invite-1');
  expect(oldDraft.food.destinyHistory).toEqual(['火锅']);

  const cleaned = normalizeDraft({
    ...base,
    food: { mode: 'destiny', destinyCuisine: '火锅', destinyHistory: ['火锅', '坏东西', '火锅', 3] },
  }, 'invite-1');
  expect(cleaned.food.destinyHistory).toEqual(['火锅', '火锅']);

  const invalidOnly = normalizeDraft({
    ...base,
    food: { mode: 'destiny', destinyCuisine: '烧烤', destinyHistory: ['坏东西', 3] },
  }, 'invite-1');
  expect(invalidOnly.food.destinyHistory).toEqual(['烧烤']);

  const none = normalizeDraft({
    ...base,
    food: { mode: 'area', destinyCuisine: '', destinyHistory: ['坏东西'] },
  }, 'invite-1');
  expect(none.food.destinyHistory).toEqual([]);
});

test('isValidTicket accepts complete tickets and rejects malformed ones', () => {
  const ticket = buildTicket(validDraft(), { now: NOW, random: () => 0 });
  expect(isValidTicket(ticket)).toBe(true);
  expect(isValidTicket({ ...ticket, food: { mode: 'destiny', cuisine: '其他' } })).toBe(false);
  expect(isValidTicket({ ...ticket, version: 2 })).toBe(false);
  expect(isValidTicket({ ...ticket, ticketNo: 'BROKEN' })).toBe(false);
  expect(isValidTicket({ ...ticket, ticketNo: '270101-AAA' })).toBe(false);
  expect(isValidTicket({ ...ticket, date: '2026-02-30' })).toBe(false);
  expect(isValidTicket({ ...ticket, time: '24:00' })).toBe(false);
  expect(isValidTicket({ ...ticket, note: 123 })).toBe(false);
  expect(isValidTicket({ ...ticket, note: '啊'.repeat(41) })).toBe(false);
  expect(isValidTicket({ ...ticket, createdAt: 'not-a-date' })).toBe(false);
  expect(isValidTicket({ ...ticket, inviteId: '' })).toBe(false);
  expect(isValidTicket({ ...ticket, food: { mode: 'restaurant', restaurant: '   ' } })).toBe(false);
  expect(isValidTicket({ ...ticket, food: { mode: 'area', area: '静安', cuisine: '' } })).toBe(false);
  const { ticketNo, ...missing } = ticket;
  expect(isValidTicket(missing)).toBe(false);
});
