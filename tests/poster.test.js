import { test, expect } from 'bun:test';
import {
  POSTER_HEIGHT,
  POSTER_WIDTH,
  drawPoster,
  generatePosterPng,
  getPosterFilename,
  withTimeout,
  wrapCanvasText,
} from '../src/poster.js';

const BASE_TICKET = {
  version: 1,
  inviteId: 'invite-test-1',
  date: '2026-12-28',
  time: '18:30',
  note: '',
  food: { mode: 'restaurant', restaurant: 'XX 火锅（静安店）' },
  ticketNo: '261228-AAA',
  createdAt: '2026-12-27T01:00:00.000Z',
};

function createRecordingContext() {
  const texts = [];
  const rects = [];
  let pathDepth = 0;

  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    font: '',
    lineWidth: 1,
    lineJoin: 'miter',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    beginPath() {
      pathDepth++;
    },
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    fill() {},
    stroke() {},
    fillRect(x, y, width, height) {
      rects.push({ x, y, width, height, fillStyle: this.fillStyle });
    },
    strokeRect() {},
    fillText(text, x, y) {
      texts.push({ text: String(text), x, y, fillStyle: this.fillStyle, font: this.font });
    },
    measureText(s) {
      return { width: Array.from(String(s)).length * 38 };
    },
  };

  return { ctx, texts, rects, get pathDepth() { return pathDepth; } };
}

test('poster filename carries the ticket number', () => {
  expect(getPosterFilename(BASE_TICKET)).toBe('干饭许可证-老大专用-261228-AAA.png');
});

test('wrapCanvasText wraps by character and keeps every line nonempty', () => {
  const measure = (s) => Array.from(s).length * 38;
  expect(wrapCanvasText('一二三四五六', 3 * 38, measure)).toEqual(['一二三', '四五六']);
  expect(wrapCanvasText('', 3 * 38, measure)).toEqual([]);

  const long = '一二三四五六七八九十'.repeat(2);
  const lines = wrapCanvasText(long, 2 * 38, measure);
  expect(lines.length).toBeGreaterThan(1);
  expect(lines.every((line) => line.length > 0)).toBe(true);
  expect(lines.join('')).toBe(long);

  const singleTooWide = wrapCanvasText('店'.repeat(3), 10, measure);
  expect(singleTooWide).toEqual(['店', '店', '店']);
});

test('drawPoster paints every required field, wraps 40-character values, and hides a blank note', () => {
  const ticket = {
    ...BASE_TICKET,
    food: { mode: 'restaurant', restaurant: '一二三四五六七八九十'.repeat(4) },
    note: '甲乙丙丁戊己庚辛壬癸'.repeat(4),
  };
  const { ctx, texts, rects } = createRecordingContext();

  drawPoster(ctx, ticket);

  expect(POSTER_WIDTH).toBe(1080);
  expect(POSTER_HEIGHT).toBe(1440);
  expect(rects.some((rect) =>
    rect.x <= 0 && rect.y <= 0 && rect.x + rect.width >= 1080 && rect.y + rect.height >= 1440
    && String(rect.fillStyle).toUpperCase() === '#FFF8E7')).toBe(true);

  const strings = texts.map((item) => item.text);
  for (const expected of [
    '干饭许可证',
    '老大专用 · 请妥善保管（其实也没啥用）',
    '准奏',
    '持票人：老大',
    '买单人：小的',
    '编号：No. 261228-AAA',
    '其实就是想见老大，顺便吃顿好的。',
    '最终解释权归老大所有',
  ]) {
    expect(strings).toContain(expected);
  }

  const joined = strings.join('');
  expect(joined).toContain(ticket.food.restaurant);
  expect(joined).toContain(ticket.note);
  expect(strings.some((s) => s.includes('undefined') || s.includes('null'))).toBe(false);
  expect(texts.every((item) => item.x >= 0 && item.x <= POSTER_WIDTH
    && item.y >= 0 && item.y <= POSTER_HEIGHT)).toBe(true);

  const blank = createRecordingContext();
  drawPoster(blank.ctx, BASE_TICKET);
  expect(blank.texts.some((item) => item.text.includes('吩咐'))).toBe(false);
});

test('generatePosterPng draws on a 1080x1440 canvas and returns the PNG data URL', async () => {
  const recording = createRecordingContext();
  const created = [];
  const canvas = {
    width: 0,
    height: 0,
    getContext(kind) {
      expect(kind).toBe('2d');
      return recording.ctx;
    },
    toDataURL(type) {
      expect(type).toBe('image/png');
      return 'data:image/png;base64,FAKEPNG';
    },
  };
  const fakeDocument = {
    createElement(tag) {
      created.push(tag);
      expect(tag).toBe('canvas');
      return canvas;
    },
  };

  const url = await generatePosterPng(BASE_TICKET, { document: fakeDocument });

  expect(created).toEqual(['canvas']);
  expect(canvas.width).toBe(1080);
  expect(canvas.height).toBe(1440);
  expect(url).toBe('data:image/png;base64,FAKEPNG');
  expect(recording.texts.map((item) => item.text)).toContain('干饭许可证');
});

test('generatePosterPng rejects when the canvas cannot produce PNG data', async () => {
  const recording = createRecordingContext();
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => recording.ctx,
    toDataURL: () => 'data:image/jpeg;base64,NOTPNG',
  };
  const fakeDocument = { createElement: () => canvas };

  await expect(generatePosterPng(BASE_TICKET, { document: fakeDocument })).rejects.toThrow();
});

test('withTimeout passes through resolution and clears its timer', async () => {
  const realSetTimeout = globalThis.setTimeout;
  const realClearTimeout = globalThis.clearTimeout;
  let scheduled = null;
  let cleared = false;

  globalThis.setTimeout = (callback, ms, ...args) => {
    scheduled = realSetTimeout(callback, ms, ...args);
    return scheduled;
  };
  globalThis.clearTimeout = (id) => {
    if (id === scheduled) cleared = true;
    return realClearTimeout(id);
  };

  try {
    const value = await withTimeout(Promise.resolve('fast'), 5000);
    expect(value).toBe('fast');
    expect(cleared).toBe(true);
  } finally {
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
});

test('withTimeout rejects unresolved work with poster-timeout', async () => {
  const started = Date.now();
  await expect(withTimeout(new Promise(() => {}), 20)).rejects.toThrow('poster-timeout');
  expect(Date.now() - started).toBeGreaterThanOrEqual(10);
});
