import { AREAS, CUISINES, DESTINY_CUISINES, LIMIT_TEXT } from './constants.js';
import { formatDateFull, isPastSelection, isValidDate, isValidTime } from './datetime.js';
import { normalizeDestinyHistory } from './destiny.js';

const SCREENS = ['cover', 'terms', 'time', 'food', 'confirm'];
const FOOD_MODES = ['restaurant', 'area', 'destiny'];
const TICKET_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TICKET_NO_PATTERN = /^\d{6}-[A-Z0-9]{3}$/;

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asText(value) {
  return typeof value === 'string' ? value : '';
}

function capText(value) {
  return Array.from(String(value ?? '').trim()).slice(0, LIMIT_TEXT).join('');
}

function codePointLength(value) {
  return Array.from(value).length;
}

export function createInitialDraft(inviteId) {
  return {
    version: 1,
    inviteId,
    screen: 'cover',
    time: { date: '', time: '' },
    food: { mode: 'restaurant', restaurant: '', area: '全上海', cuisine: '', destinyCuisine: '', destinyHistory: [] },
    note: '',
    noFreeOpen: false,
  };
}

export function validateTime(draft, now = new Date()) {
  const date = draft?.time?.date;
  const time = draft?.time?.time;
  if (!date) return { ok: false, message: '老大，日子还没翻牌呢' };
  if (!time || !isValidTime(time)) return { ok: false, message: '老大，几点开饭还没说呢' };
  if (!isValidDate(date) || isPastSelection(date, time, now)) {
    return { ok: false, message: '这个点已经过去了，老大要不再挑挑？' };
  }
  return { ok: true };
}

export function validateFood(draft) {
  const food = draft?.food;
  const invalid = { ok: false, message: '老大，还没点菜呢' };
  if (!isRecord(food)) return invalid;
  if (food.mode === 'restaurant') {
    const name = asText(food.restaurant).trim();
    return name.length > 0 && codePointLength(name) <= LIMIT_TEXT ? { ok: true } : invalid;
  }
  if (food.mode === 'area') {
    return AREAS.includes(food.area) && CUISINES.includes(food.cuisine) ? { ok: true } : invalid;
  }
  if (food.mode === 'destiny') {
    return DESTINY_CUISINES.includes(food.destinyCuisine) ? { ok: true } : invalid;
  }
  return invalid;
}

export function foodLabel(food) {
  if (food?.mode === 'restaurant') return `直接报店名：${asText(food.restaurant).trim()}`;
  if (food?.mode === 'area') return `${asText(food.area)} · ${asText(food.cuisine)}（店等小的找）`;
  if (food?.mode === 'destiny') return `天意指定：${asText(food.cuisine) || asText(food.destinyCuisine)}（店等小的找）`;
  return '';
}

export function makeTicketNo(date, random = Math.random) {
  const day = date.slice(2).replaceAll('-', '');
  let suffix = '';
  for (let index = 0; index < 3; index++) {
    const target = Math.floor(random() * TICKET_CHARS.length);
    const safeIndex = Math.min(TICKET_CHARS.length - 1, Math.max(0, target));
    suffix += TICKET_CHARS[safeIndex];
  }
  return `${day}-${suffix}`;
}

function ticketFoodFromDraft(food) {
  if (food.mode === 'restaurant') {
    return { mode: 'restaurant', restaurant: capText(food.restaurant) };
  }
  if (food.mode === 'area') {
    return { mode: 'area', area: food.area, cuisine: food.cuisine };
  }
  return { mode: 'destiny', cuisine: food.destinyCuisine };
}

export function buildTicket(draft, { now = new Date(), random = Math.random } = {}) {
  const timeResult = validateTime(draft, now);
  if (!timeResult.ok) throw new Error(timeResult.message);
  const foodResult = validateFood(draft);
  if (!foodResult.ok) throw new Error(foodResult.message);

  return {
    version: 1,
    inviteId: draft.inviteId,
    date: draft.time.date,
    time: draft.time.time,
    note: capText(draft.note),
    food: ticketFoodFromDraft(draft.food),
    ticketNo: makeTicketNo(draft.time.date, random),
    createdAt: now.toISOString(),
  };
}

export function formatTicketTime(ticket) {
  return `${formatDateFull(ticket.date)} ${ticket.time}`;
}

export function formatTicketText(ticket) {
  const lines = [
    '【干饭许可证 · 老大专用】',
    '持票人：老大',
    `时间：${formatTicketTime(ticket)}`,
    `吃啥：${foodLabel(ticket.food)}`,
  ];
  const note = asText(ticket.note).trim();
  if (note) lines.push(`吩咐：${note}`);
  lines.push('买单人：小的');
  lines.push(`编号：No. ${ticket.ticketNo}`);
  lines.push('截图或生成海报发给小的，小的这就去安排。');
  return lines.join('\n');
}

export function normalizeDraft(value, inviteId) {
  if (!isRecord(value) || value.version !== 1 || value.inviteId !== inviteId) return null;
  const initial = createInitialDraft(inviteId);
  const rawTime = isRecord(value.time) ? value.time : {};
  const rawFood = isRecord(value.food) ? value.food : {};
  const mode = FOOD_MODES.includes(rawFood.mode) ? rawFood.mode : initial.food.mode;
  const destinyCuisine = DESTINY_CUISINES.includes(rawFood.destinyCuisine) ? rawFood.destinyCuisine : initial.food.destinyCuisine;
  let destinyHistory = normalizeDestinyHistory(rawFood.destinyHistory);
  if (destinyHistory.length === 0 && DESTINY_CUISINES.includes(destinyCuisine)) {
    destinyHistory = [destinyCuisine];
  }

  return {
    version: 1,
    inviteId,
    screen: SCREENS.includes(value.screen) ? value.screen : initial.screen,
    time: {
      date: asText(rawTime.date),
      time: asText(rawTime.time),
    },
    food: {
      mode,
      restaurant: asText(rawFood.restaurant),
      area: AREAS.includes(rawFood.area) ? rawFood.area : initial.food.area,
      cuisine: CUISINES.includes(rawFood.cuisine) ? rawFood.cuisine : initial.food.cuisine,
      destinyCuisine,
      destinyHistory,
    },
    note: asText(value.note),
    noFreeOpen: value.noFreeOpen === true,
  };
}

function isValidTicketFood(food) {
  if (!isRecord(food)) return false;
  if (food.mode === 'restaurant') {
    if (typeof food.restaurant !== 'string') return false;
    const name = food.restaurant.trim();
    return name.length > 0 && codePointLength(name) <= LIMIT_TEXT;
  }
  if (food.mode === 'area') {
    return AREAS.includes(food.area) && CUISINES.includes(food.cuisine);
  }
  if (food.mode === 'destiny') {
    return DESTINY_CUISINES.includes(food.cuisine);
  }
  return false;
}

export function isValidTicket(value) {
  if (!isRecord(value) || value.version !== 1) return false;
  if (typeof value.inviteId !== 'string' || value.inviteId.length === 0) return false;
  if (!isValidDate(value.date) || !isValidTime(value.time)) return false;
  if (typeof value.note !== 'string' || codePointLength(value.note) > LIMIT_TEXT) return false;
  if (!isValidTicketFood(value.food)) return false;
  if (typeof value.ticketNo !== 'string' || !TICKET_NO_PATTERN.test(value.ticketNo)) return false;
  const datePrefix = value.date.slice(2).replaceAll('-', '');
  if (!value.ticketNo.startsWith(`${datePrefix}-`)) return false;
  if (typeof value.createdAt !== 'string' || !Number.isFinite(Date.parse(value.createdAt))) return false;
  return true;
}
