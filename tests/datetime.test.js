import { test, expect } from 'bun:test';
import {
  addDays,
  formatDateFull,
  formatDateShort,
  formatMonthDay,
  getDateStrip,
  getShanghaiNow,
  isPastSelection,
  isValidDate,
  isValidTime,
  weekdayLabel,
} from '../src/datetime.js';
import { AREAS, CUISINES, DESTINY_CUISINES } from '../src/constants.js';

test('Shanghai now converts UTC night into next Shanghai day', () => {
  expect(getShanghaiNow(new Date('2026-12-27T16:30:00Z'))).toEqual({ date: '2026-12-28', time: '00:30' });
});

test('calendar math crosses year and weekdays', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(formatDateFull('2027-01-01')).toBe('2027年1月1日 周五');
  expect(formatDateShort('2026-12-27')).toBe('12月27日 周日');
  expect(isValidDate('2026-02-30')).toBe(false);
});

test('date strip labels today, tomorrow, then weekday', () => {
  expect(getDateStrip('2026-12-30').map(d => d.label)).toEqual(['今天','明天','周五','周六','周日','周一','周二']);
  expect(getDateStrip('2026-12-30')[2]).toEqual({ date: '2027-01-01', label: '周五', monthDay: '01/01' });
});

test('past selection uses Shanghai now and treats current minute as past', () => {
  const now = new Date('2026-12-27T02:00:00Z'); // 10:00 Shanghai
  expect(isPastSelection('2026-12-27', '09:59', now)).toBe(true);
  expect(isPastSelection('2026-12-27', '10:00', now)).toBe(true);
  expect(isPastSelection('2026-12-27', '10:01', now)).toBe(false);
  expect(isPastSelection('2026-12-28', '09:00', now)).toBe(false);
});

test('date and time validators reject malformed and out-of-range values', () => {
  expect(isValidDate('2026-12-27')).toBe(true);
  expect(isValidDate('2026-2-7')).toBe(false);
  expect(isValidDate('2026-12-27T00:00:00')).toBe(false);
  expect(isValidDate('2026-13-01')).toBe(false);
  expect(isValidTime('00:00')).toBe(true);
  expect(isValidTime('23:59')).toBe(true);
  expect(isValidTime('24:00')).toBe(false);
  expect(isValidTime('9:30')).toBe(false);
});

test('date formatters produce expected labels', () => {
  expect(weekdayLabel('2026-12-27')).toBe('周日');
  expect(formatMonthDay('2027-01-01')).toBe('01/01');
});

test('constants match Shanghai areas and cuisine choices', () => {
  expect(AREAS.length).toBe(17);
  expect(AREAS[0]).toBe('全上海');
  expect(CUISINES).toEqual([
    '火锅', '烧烤', '本帮菜', '日料', '西餐', '韩料', '东南亚菜', '小吃夜宵', '其他',
  ]);
  expect(DESTINY_CUISINES).toHaveLength(36);
  expect(new Set(DESTINY_CUISINES).size).toBe(36);
  expect(DESTINY_CUISINES.every((item) => typeof item === 'string' && item.length > 0)).toBe(true);
  expect(DESTINY_CUISINES.slice(0, 8)).toEqual([
    '火锅', '烧烤', '本帮菜', '日料', '西餐', '韩料', '东南亚菜', '小吃夜宵',
  ]);
  expect(DESTINY_CUISINES).toContain('潮汕牛肉火锅');
  expect(DESTINY_CUISINES).toContain('贵州酸汤鱼');
  expect(DESTINY_CUISINES.at(-1)).toBe('披萨');
  expect(DESTINY_CUISINES).not.toContain('其他');
});
