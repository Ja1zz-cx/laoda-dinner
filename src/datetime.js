const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function isValidDate(value) {
  if (typeof value !== 'string') return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

export function isValidTime(value) {
  return typeof value === 'string' && TIME_PATTERN.test(value);
}

function parseDateParts(date) {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

export function getShanghaiNow(now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = Object.fromEntries(formatter.formatToParts(now).map((part) => [part.type, part.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

export function addDays(date, days) {
  const { year, month, day } = parseDateParts(date);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  const y = String(shifted.getUTCFullYear()).padStart(4, '0');
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function weekdayLabel(date) {
  const { year, month, day } = parseDateParts(date);
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

export function formatMonthDay(date) {
  const { month, day } = parseDateParts(date);
  return `${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
}

export function formatDateShort(date) {
  const { month, day } = parseDateParts(date);
  return `${month}月${day}日 ${weekdayLabel(date)}`;
}

export function formatDateFull(date) {
  const { year, month, day } = parseDateParts(date);
  return `${year}年${month}月${day}日 ${weekdayLabel(date)}`;
}

export function getDateStrip(today, count = 7) {
  const items = [];
  for (let index = 0; index < count; index++) {
    const date = addDays(today, index);
    const label = index === 0 ? '今天' : index === 1 ? '明天' : weekdayLabel(date);
    items.push({ date, label, monthDay: formatMonthDay(date) });
  }
  return items;
}

export function isPastSelection(date, time, now = new Date()) {
  const current = getShanghaiNow(now);
  return `${date}T${time}` <= `${current.date}T${current.time}`;
}
