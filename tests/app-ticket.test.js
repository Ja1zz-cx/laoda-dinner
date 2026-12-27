import { test, expect } from 'bun:test';
import { createHarness, createMemoryStorage } from './helpers/harness.js';
import { formatTicketText } from '../src/ticket.js';

function click(win, el) {
  expect(el).not.toBeNull();
  el.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
}

function clickAction(win, root, action) {
  const el = root.querySelector(`[data-action="${action}"]`);
  expect(el, `missing data-action=${action}`).not.toBeNull();
  click(win, el);
  return el;
}

function setField(win, el, value, eventName = 'input') {
  expect(el, 'missing field').not.toBeNull();
  el.value = value;
  el.dispatchEvent(new win.Event(eventName, { bubbles: true }));
}

function text(root) {
  return root.textContent ?? '';
}

function goToTime(win, root) {
  clickAction(win, root, 'start');
  clickAction(win, root, 'terms-next');
}

function goToFood(win, root) {
  goToTime(win, root);
  click(win, root.querySelector('[data-action="pick-day"][data-date="2026-12-28"]'));
  click(win, root.querySelector('[data-action="pick-time"][data-time="18:30"]'));
  clickAction(win, root, 'time-next');
}

function goToConfirmWithRestaurant(win, root, name = 'XX 火锅（静安店）') {
  goToFood(win, root);
  setField(win, root.querySelector('[data-field="restaurant"]'), name);
  clickAction(win, root, 'food-next');
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

test('confirming a restaurant invitation shows a complete screenshot-ready ticket', () => {
  const h = createHarness();
  const m = h.mount();
  const { win, root, local } = m;
  goToConfirmWithRestaurant(win, root);
  expect(root.querySelector('[data-screen="confirm"]')).not.toBeNull();

  clickAction(win, root, 'confirm-accept');
  expect(root.querySelector('[data-screen="ticket"]')).not.toBeNull();

  const toolbar = root.querySelector('[data-role="ticket-toolbar"]');
  expect(toolbar).not.toBeNull();
  expect(toolbar.textContent).toContain('截个图，发给小的');
  expect(toolbar.querySelector('[data-action="open-poster"]').textContent).toBe('生成海报');

  const page = text(root);
  for (const expected of [
    '准奏',
    '干饭许可证',
    '老大专用 · 请妥善保管（其实也没啥用）',
    '持票人：老大',
    '时间：2026年12月28日 周一 18:30',
    '吃啥：直接报店名：XX 火锅（静安店）',
    '买单人：小的',
    '编号：No. 261228-AAA',
    '截图或生成海报发给小的，小的这就去安排。',
    '其实就是想见老大，顺便吃顿好的。',
  ]) {
    expect(page).toContain(expected);
  }
  expect(root.querySelector('[data-role="ticket-note"]')).toBeNull();
  expect(page).not.toContain('吩咐：');
  expect(page).not.toContain('undefined');
  expect(local.getItem('laoda:v1:invite-test-1:ticket')).not.toBeNull();
  m.app.destroy();
});

test('a full 40-character note is preserved and the map link sits below the ticket', () => {
  const h = createHarness();
  const m = h.mount();
  const { win, root } = m;
  const note = '一二三四五六七八九十'.repeat(4);
  goToConfirmWithRestaurant(win, root);
  setField(win, root.querySelector('[data-field="note"]'), note);
  clickAction(win, root, 'confirm-accept');

  const noteRow = root.querySelector('[data-role="ticket-note"]');
  expect(noteRow).not.toBeNull();
  expect(noteRow.textContent).toContain(`吩咐：${note}`);
  expect(Array.from(note)).toHaveLength(40);
  const page = text(root);
  const ticketScreen = root.querySelector('[data-screen="ticket"]');
  const mapLink = root.querySelector('[data-role="map-link"]');
  expect(mapLink).not.toBeNull();
  expect(ticketScreen.contains(mapLink)).toBe(true);
  expect(page.indexOf('干饭许可证')).toBeLessThan(page.indexOf('高德搜这家 ↗'));

  const href = mapLink.getAttribute('href');
  expect(href).toContain('uri.amap.com/search');
  expect(href).toContain('city=310000');
  expect(new URL(href).searchParams.get('keyword')).toBe('XX 火锅（静安店）');
  expect(mapLink.getAttribute('target')).toBe('_blank');
  expect(mapLink.getAttribute('rel')).toBe('noopener noreferrer');
  expect(mapLink.textContent).toBe('高德搜这家 ↗');
  expect(page).toContain('仅跳转高德搜索');
  m.app.destroy();
});

test('copy-ticket sends the exact ticket text and shows success or fallback status', async () => {
  {
    const h = createHarness();
    const calls = [];
    const m = h.mount({
      copy: async (value) => {
        calls.push(value);
        return true;
      },
    });
    const { win, root, local } = m;
    goToConfirmWithRestaurant(win, root);
    clickAction(win, root, 'confirm-accept');
    const saved = JSON.parse(local.getItem('laoda:v1:invite-test-1:ticket'));
    clickAction(win, root, 'copy-ticket');
    await flush();

    expect(calls).toEqual([formatTicketText(saved)]);
    expect(calls[0]).toContain('【干饭许可证 · 老大专用】');
    expect(root.querySelector('[data-role="copy-status"]').textContent).toBe('饭票文字已复制');
    expect(root.querySelector('[data-screen="ticket"]')).not.toBeNull();
    m.app.destroy();
  }

  {
    const h = createHarness();
    const m = h.mount({ copy: async () => false });
    const { win, root } = m;
    goToConfirmWithRestaurant(win, root);
    clickAction(win, root, 'confirm-accept');
    clickAction(win, root, 'copy-ticket');
    await flush();

    expect(root.querySelector('[data-role="copy-status"]').textContent).toBe('没复制上，长按饭票里的文字选中复制');
    expect(root.querySelector('[data-screen="ticket"]')).not.toBeNull();
    m.app.destroy();
  }
});

test('accepted ticket restores for the same invite only and clears the draft', () => {
  const h = createHarness();
  const { win, root, local } = h;
  let m = h.mount();
  goToConfirmWithRestaurant(win, root);
  expect(m.session.getItem('laoda:v1:invite-test-1:draft')).not.toBeNull();
  clickAction(win, root, 'confirm-accept');
  const ticketText = text(root);

  expect(m.session.getItem('laoda:v1:invite-test-1:draft')).toBeNull();
  expect(m.local.getItem('laoda:v1:invite-test-1:ticket')).not.toBeNull();
  m.app.destroy();

  m = h.mount({ inviteId: 'invite-test-1', session: createMemoryStorage(), local });
  expect(m.root.querySelector('[data-screen="ticket"]')).not.toBeNull();
  expect(text(m.root)).toBe(ticketText);
  expect(m.root.querySelector('[data-role="ticket-note"]')).toBeNull();
  m.app.destroy();

  m = h.mount({ inviteId: 'invite-other-1', session: createMemoryStorage(), local });
  expect(m.root.querySelector('[data-screen="cover"]')).not.toBeNull();
  expect(m.root.querySelector('[data-screen="ticket"]')).toBeNull();
  m.app.destroy();
});

test('rapid double confirmation writes one ticket and renders one ticket screen', () => {
  const h = createHarness();
  const m = h.mount();
  const { win, root, local } = m;
  goToConfirmWithRestaurant(win, root);
  const accept = root.querySelector('[data-action="confirm-accept"]');
  expect(accept).not.toBeNull();
  accept.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  accept.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));

  const ticketWrites = local.writes.filter(([key]) => key === 'laoda:v1:invite-test-1:ticket');
  expect(ticketWrites).toHaveLength(1);
  expect(root.querySelectorAll('[data-screen="ticket"]')).toHaveLength(1);
  m.app.destroy();
});

test('area and destiny tickets keep their labels and map link wording', () => {
  {
    const h = createHarness();
    const m = h.mount();
    const { win, root } = m;
    goToFood(win, root);
    click(win, root.querySelector('[data-action="food-tab"][data-mode="area"]'));
    click(win, root.querySelector('[data-action="pick-area"][data-area="全上海"]'));
    click(win, root.querySelector('[data-action="pick-cuisine"][data-cuisine="火锅"]'));
    clickAction(win, root, 'food-next');
    clickAction(win, root, 'confirm-accept');

    expect(text(root)).toContain('吃啥：全上海 · 火锅（店等小的找）');
    const link = root.querySelector('[data-role="map-link"]');
    expect(link.textContent).toBe('去高德找店 ↗');
    expect(new URL(link.getAttribute('href')).searchParams.get('keyword')).toBe('上海 火锅 餐厅');
    m.app.destroy();
  }

  {
    const h = createHarness();
    const m = h.mount({ random: () => (11 + 0.5) / 36 });
    const { win, root } = m;
    goToFood(win, root);
    click(win, root.querySelector('[data-action="food-tab"][data-mode="destiny"]'));
    clickAction(win, root, 'spin-destiny');
    clickAction(win, root, 'food-next');
    clickAction(win, root, 'confirm-accept');

    expect(text(root)).toContain('吃啥：天意指定：潮汕牛肉火锅（店等小的找）');
    const link = root.querySelector('[data-role="map-link"]');
    expect(link.textContent).toBe('去高德找店 ↗');
    expect(new URL(link.getAttribute('href')).searchParams.get('keyword')).toBe('上海 潮汕牛肉火锅 餐厅');
    m.app.destroy();
  }
});

test('destiny pool draws its final option at the upper random bound', () => {
  const h = createHarness();
  const m = h.mount({ random: () => 0.999999 });
  const { win, root } = m;
  goToFood(win, root);
  click(win, root.querySelector('[data-action="food-tab"][data-mode="destiny"]'));
  clickAction(win, root, 'spin-destiny');
  clickAction(win, root, 'food-next');
  clickAction(win, root, 'confirm-accept');

  expect(text(root)).toContain('吃啥：天意指定：披萨（店等小的找）');
  expect(new URL(root.querySelector('[data-role="map-link"]').getAttribute('href')).searchParams.get('keyword')).toBe('上海 披萨 餐厅');
  m.app.destroy();
});
