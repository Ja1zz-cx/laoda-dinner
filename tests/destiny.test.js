import { test, expect } from 'bun:test';
import { DESTINY_CUISINES } from '../src/constants.js';
import {
  DESTINY_DECAY,
  DESTINY_HISTORY_LIMIT,
  appendDestinyHistory,
  destinyWeights,
  normalizeDestinyHistory,
  pickDestinyCuisine,
} from '../src/destiny.js';

test('destiny weights decay by 0.6 for each prior finalized pick', () => {
  expect(DESTINY_DECAY).toBe(0.6);
  const weights = destinyWeights(['火锅', '火锅', '烧烤']);
  expect(weights).toHaveLength(DESTINY_CUISINES.length);
  expect(weights[0]).toBeCloseTo(0.36, 12);
  expect(weights[1]).toBeCloseTo(0.6, 12);
  expect(weights[2]).toBe(1);
  expect(weights.every((weight) => weight > 0)).toBe(true);
  expect(destinyWeights([]).every((weight) => weight === 1)).toBe(true);
});

test('weighted destiny pick follows cumulative weights and allows repeats', () => {
  const total = 35 + 0.6;
  expect(pickDestinyCuisine(() => 0.3 / total, ['火锅'])).toBe('火锅');
  expect(pickDestinyCuisine(() => 0.61 / total, ['火锅'])).toBe('烧烤');
  expect(pickDestinyCuisine(() => 0, ['火锅', '火锅', '火锅'])).toBe('火锅');
});

test('weighted destiny pick matches the uniform pool when no history exists', () => {
  expect(pickDestinyCuisine(() => 0, [])).toBe(DESTINY_CUISINES[0]);
  expect(pickDestinyCuisine(() => (11 + 0.5) / 36, [])).toBe(DESTINY_CUISINES[11]);
  expect(pickDestinyCuisine(() => 0.999999, [])).toBe(DESTINY_CUISINES.at(-1));
  expect(pickDestinyCuisine(() => Number.NaN, [])).toBe(DESTINY_CUISINES[0]);
});

test('destiny history normalization drops invalid entries, keeps repeats, and caps old picks', () => {
  expect(normalizeDestinyHistory('火锅')).toEqual([]);
  expect(normalizeDestinyHistory(['火锅', '不是菜', '火锅', '烧烤', 3])).toEqual(['火锅', '火锅', '烧烤']);

  const long = Array.from({ length: DESTINY_HISTORY_LIMIT + 5 }, () => '火锅');
  const clean = normalizeDestinyHistory(long);
  expect(clean).toHaveLength(DESTINY_HISTORY_LIMIT);
  expect(clean.every((cuisine) => cuisine === '火锅')).toBe(true);

  expect(appendDestinyHistory(undefined, '烧烤')).toEqual(['烧烤']);
  expect(appendDestinyHistory(['火锅'], '不是菜')).toEqual(['火锅']);
  const appended = appendDestinyHistory(long, '烧烤');
  expect(appended).toHaveLength(DESTINY_HISTORY_LIMIT);
  expect(appended.at(-1)).toBe('烧烤');
});
