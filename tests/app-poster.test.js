import { test, expect } from 'bun:test';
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

function openTicket(h, overrides = {}) {
  const m = h.mount(overrides);
  const { win, root } = m;
  clickAction(win, root, 'start');
  clickAction(win, root, 'terms-next');
  click(win, root.querySelector('[data-action="pick-day"][data-date="2026-12-28"]'));
  click(win, root.querySelector('[data-action="pick-time"][data-time="18:30"]'));
  clickAction(win, root, 'time-next');
  setField(win, root.querySelector('[data-field="restaurant"]'), 'XX 火锅（静安店）');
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

test('generating a poster locks the button and ready overlay shows image, caption, and download', async () => {
  let calls = 0;
  let resolvePoster;
  const generatePoster = () => {
    calls++;
    return new Promise((resolve) => {
      resolvePoster = resolve;
    });
  };
  const h = createHarness();
  const { win, root } = openTicket(h, { generatePoster });

  clickAction(win, root, 'open-poster');
  const button = root.querySelector('[data-action="open-poster"]');
  expect(button.disabled).toBe(true);
  expect(button.textContent).toBe('正在生成…');

  click(win, button);
  click(win, root.querySelector('[data-action="open-poster"]'));
  expect(calls).toBe(1);

  resolvePoster('data:image/png;base64,AAA');
  await flush();

  const overlay = root.querySelector('[data-role="poster-overlay"]');
  expect(overlay).not.toBeNull();
  expect(overlay.getAttribute('role')).toBe('dialog');
  expect(overlay.getAttribute('aria-modal')).toBe('true');
  expect(overlay.textContent).toContain('长按图片，发给小的');
  expect(overlay.textContent).toContain('微信里长按图片，选“发送给朋友”就行');

  const image = overlay.querySelector('[data-role="poster-image"]');
  expect(image).not.toBeNull();
  expect(image.tagName).toBe('IMG');
  expect(image.getAttribute('src')).toBe('data:image/png;base64,AAA');
  expect(image.getAttribute('alt')).toBe('干饭许可证海报');

  const download = overlay.querySelector('a.poster-download');
  expect(download).not.toBeNull();
  expect(download.getAttribute('href')).toBe('data:image/png;base64,AAA');
  expect(download.getAttribute('download')).toBe('干饭许可证-老大专用-261228-AAA.png');
  expect(download.textContent).toBe('下载海报');

  clickAction(win, overlay, 'close-poster');
  expect(root.querySelector('[data-role="poster-overlay"]')).toBeNull();
  expect(root.querySelector('[data-role="ticket"]')).not.toBeNull();
  expect(root.querySelector('[data-screen="ticket"]')).not.toBeNull();
});

test('a failed poster shows the safe error overlay and retry succeeds with the same ticket', async () => {
  let calls = 0;
  const generatePoster = () => {
    calls++;
    if (calls === 1) return Promise.reject(new Error('canvas broken'));
    return Promise.resolve('data:image/png;base64,RETRY');
  };
  const h = createHarness();
  const { win, root } = openTicket(h, { generatePoster });

  clickAction(win, root, 'open-poster');
  await flush();

  const overlay = root.querySelector('[data-role="poster-overlay"]');
  expect(overlay).not.toBeNull();
  expect(overlay.getAttribute('role')).toBe('dialog');
  expect(root.querySelector('[data-role="poster-error"]').textContent)
    .toBe('海报没生成出来，直接截上面的饭票发给小的也一样。');
  expect(overlay.querySelector('[data-action="poster-retry"]').textContent).toBe('再试一次');
  expect(overlay.querySelector('[data-action="close-poster"]').textContent).toBe('返回饭票');
  expect(root.querySelector('[data-role="ticket"]')).not.toBeNull();

  clickAction(win, overlay, 'poster-retry');
  await flush();

  expect(calls).toBe(2);
  expect(root.querySelector('[data-role="poster-error"]')).toBeNull();
  const ready = root.querySelector('[data-role="poster-overlay"]');
  expect(ready).not.toBeNull();
  expect(ready.querySelector('[data-role="poster-image"]').getAttribute('src'))
    .toBe('data:image/png;base64,RETRY');

  clickAction(win, ready, 'close-poster');
  expect(root.querySelector('[data-role="poster-overlay"]')).toBeNull();
  expect(root.querySelector('[data-role="ticket"]')).not.toBeNull();
});

test('a poster that never resolves times out into the error overlay without clearing the ticket', async () => {
  const generatePoster = () => new Promise(() => {});
  const h = createHarness();
  const { win, root } = openTicket(h, { generatePoster, posterTimeoutMs: 10 });

  clickAction(win, root, 'open-poster');
  await new Promise((resolve) => setTimeout(resolve, 35));

  const overlay = root.querySelector('[data-role="poster-overlay"]');
  expect(overlay).not.toBeNull();
  expect(root.querySelector('[data-role="poster-error"]').textContent)
    .toBe('海报没生成出来，直接截上面的饭票发给小的也一样。');
  expect(overlay.querySelector('[data-action="poster-retry"]')).not.toBeNull();
  expect(overlay.querySelector('[data-action="close-poster"]')).not.toBeNull();
  expect(root.querySelector('[data-role="ticket"]')).not.toBeNull();
  expect(root.querySelector('[data-role="ticket-egg"]').textContent).toBe('其实就是想见老大，顺便吃顿好的。');

  clickAction(win, overlay, 'close-poster');
  expect(root.querySelector('[data-role="poster-overlay"]')).toBeNull();
  expect(root.querySelector('[data-screen="ticket"]')).not.toBeNull();
});
