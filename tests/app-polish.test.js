import { test, expect } from 'bun:test';
import * as appModule from '../src/app.js';
import { createHarness } from './helpers/harness.js';

function click(win, el) {
  expect(el, 'missing element').not.toBeNull();
  el.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
}

function clickAction(win, root, action) {
  const el = root.querySelector(`[data-action="${action}"]`);
  expect(el, `missing data-action=${action}`).not.toBeNull();
  click(win, el);
  return el;
}

function setField(win, el, value) {
  expect(el, 'missing field').not.toBeNull();
  el.value = value;
  el.dispatchEvent(new win.Event('input', { bubbles: true }));
}

function acceptTicket(h, overrides = {}) {
  const m = h.mount(overrides);
  const { win, root } = m;
  clickAction(win, root, 'start');
  clickAction(win, root, 'terms-next');
  click(win, root.querySelector('[data-action="pick-day"][data-date="2026-12-28"]'));
  click(win, root.querySelector('[data-action="pick-time"][data-time="18:30"]'));
  clickAction(win, root, 'time-next');
  setField(win, root.querySelector('[data-field="restaurant"]'), '火锅');
  clickAction(win, root, 'food-next');
  clickAction(win, root, 'confirm-accept');
  expect(root.querySelector('[data-screen="ticket"]')).not.toBeNull();
  return m;
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

test('launchConfetti adds a bounded aria-hidden layer and removes it after the animation', async () => {
  const h = createHarness();
  const screen = h.doc.createElement('section');
  screen.className = 'screen screen-ticket';
  h.root.appendChild(screen);

  expect(typeof appModule.launchConfetti).toBe('function');
  const layer = appModule.launchConfetti(h.win);
  expect(layer).not.toBeNull();
  expect(layer.classList.contains('confetti-layer')).toBe(true);
  expect(layer.getAttribute('aria-hidden')).toBe('true');
  expect(layer.parentElement).toBe(screen);
  const pieces = layer.querySelectorAll('.confetti-piece');
  expect(pieces.length).toBeGreaterThan(0);
  expect(pieces.length).toBeLessThanOrEqual(14);

  await new Promise((resolve) => setTimeout(resolve, 1150));
  expect(h.root.querySelector('.confetti-layer')).toBeNull();
});

test('launchConfetti skips entirely when reduced motion is requested', () => {
  const h = createHarness();
  const screen = h.doc.createElement('section');
  screen.className = 'screen screen-ticket';
  h.root.appendChild(screen);
  const original = h.win.matchMedia;
  h.win.matchMedia = () => ({ matches: true, media: '(prefers-reduced-motion: reduce)' });
  try {
    expect(appModule.launchConfetti(h.win)).toBeNull();
    expect(h.root.querySelector('.confetti-layer')).toBeNull();
  } finally {
    h.win.matchMedia = original;
  }
});

test('confirming a ticket launches confetti, scrolls to the top, and skips confetti for reduced motion', () => {
  const scrollCalls = [];
  const h = createHarness();
  h.win.scrollTo = (x, y) => scrollCalls.push([x, y]);
  const m = acceptTicket(h);
  expect(scrollCalls).toContainEqual([0, 0]);
  expect(m.root.querySelectorAll('.confetti-layer').length).toBe(1);
  m.app.destroy();

  const reduced = createHarness();
  reduced.win.matchMedia = () => ({ matches: true, media: '(prefers-reduced-motion: reduce)' });
  const reducedMount = acceptTicket(reduced);
  expect(reducedMount.root.querySelector('.confetti-layer')).toBeNull();
  reducedMount.app.destroy();
});

test('poster overlay moves focus to close, and closing returns focus to the poster button', async () => {
  let resolvePoster;
  const generatePoster = () => new Promise((resolve) => {
    resolvePoster = resolve;
  });
  const h = createHarness();
  const m = acceptTicket(h, { generatePoster });
  const { win, doc, root } = m;
  clickAction(win, root, 'open-poster');
  resolvePoster('data:image/png;base64,AAA');
  await flush();

  const overlay = root.querySelector('[data-role="poster-overlay"]');
  expect(overlay).not.toBeNull();
  const close = overlay.querySelector('[data-action="close-poster"]');
  expect(close).not.toBeNull();
  expect(doc.activeElement === close).toBe(true);

  click(win, close);
  expect(root.querySelector('[data-role="poster-overlay"]')).toBeNull();
  const opener = root.querySelector('[data-action="open-poster"]');
  expect(opener).not.toBeNull();
  expect(doc.activeElement === opener).toBe(true);
  m.app.destroy();
});

test('poster error overlay also takes focus and returns it when closed', async () => {
  const h = createHarness();
  const m = acceptTicket(h, { generatePoster: () => Promise.reject(new Error('broken')) });
  const { win, doc, root } = m;
  clickAction(win, root, 'open-poster');
  await flush();

  const overlay = root.querySelector('[data-role="poster-overlay"]');
  expect(overlay).not.toBeNull();
  const close = overlay.querySelector('[data-action="close-poster"]');
  expect(doc.activeElement === close).toBe(true);

  click(win, close);
  expect(doc.activeElement === root.querySelector('[data-action="open-poster"]')).toBe(true);
  m.app.destroy();
});
