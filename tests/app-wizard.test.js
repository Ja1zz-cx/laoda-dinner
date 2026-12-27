import { test, expect } from 'bun:test';
import { createHarness } from './helpers/harness.js';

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
  const tomorrow = root.querySelector('[data-action="pick-day"][data-date="2026-12-28"]');
  expect(tomorrow).not.toBeNull();
  click(win, tomorrow);
  const preset = root.querySelector('[data-action="pick-time"][data-time="18:30"]');
  expect(preset).not.toBeNull();
  click(win, preset);
  clickAction(win, root, 'time-next');
}

function goToConfirmWithRestaurant(win, root) {
  goToFood(win, root);
  setField(win, root.querySelector('[data-field="restaurant"]'), '阿明火锅');
  clickAction(win, root, 'food-next');
}

test('wizard flow: cover → terms → time → food with preview', () => {
  const h = createHarness();
  const m = h.mount();
  const { win, root } = m;

  expect(root.querySelector('[data-screen="cover"]')).not.toBeNull();
  expect(text(root)).toContain('机密文件 · 仅限老大查阅');
  expect(text(root)).toContain('报告老大：小的想请您吃顿饭，请批示。');
  expect(text(root)).toContain('坐标上海');
  expect(text(root)).toContain('时间老大定');
  expect(text(root)).toContain('吃啥老大定');
  expect(text(root)).toContain('小的买单');
  expect(text(root)).toContain('准了，看看吃啥');
  expect(text(root)).toContain('不是诈骗，也不好使。');

  clickAction(win, root, 'start');
  expect(root.querySelector('[data-screen="terms"]')).not.toBeNull();
  expect(text(root)).toContain('先讲规矩');
  expect(text(root)).toContain('老大负责：挑时间、挑吃的');
  expect(text(root)).toContain('小的负责：找店、订位、带路、买单');
  expect(text(root)).toContain('老大不许说“随便”，说了就按“交给命运”处理');
  expect(text(root)).toContain('最终解释权归老大所有');

  clickAction(win, root, 'terms-next');
  expect(root.querySelector('[data-screen="time"]')).not.toBeNull();
  expect(text(root)).toContain('第一步：老大哪天有空？');
  expect(text(root)).toContain('翻别的日子');
  expect(text(root)).toContain('中午 12:00');
  expect(text(root)).toContain('晚上 18:30');
  expect(text(root)).toContain('晚上 19:30');
  expect(text(root)).toContain('夜宵 21:30');
  expect(text(root)).toContain('老大自己定');
  expect(text(root)).toContain('迟到的人负责点菜（说的就是老大）。');

  click(win, root.querySelector('[data-action="pick-day"][data-date="2026-12-28"]'));
  expect(root.querySelector('[data-action="pick-time"][data-time="18:30"]')).not.toBeNull();
  click(win, root.querySelector('[data-action="pick-time"][data-time="18:30"]'));
  expect(text(root)).toContain('老大钦定：12月28日 周一 · 18:30');

  clickAction(win, root, 'time-next');
  expect(root.querySelector('[data-screen="food"]')).not.toBeNull();
  expect(text(root)).toContain('第二步：老大想吃啥？');
  expect(text(root)).toContain('下一步：最后一步');
  m.app.destroy();
});

test('time validation messages, past slot, and custom date picker', () => {
  const h = createHarness();
  const m = h.mount();
  const { win, root } = m;
  goToTime(win, root);

  clickAction(win, root, 'time-next');
  expect(root.querySelector('[data-screen="time"]')).not.toBeNull();
  expect(root.querySelector('[data-role="error"]').textContent).toBe('老大，日子还没翻牌呢');

  click(win, root.querySelector('[data-action="pick-day"][data-date="2026-12-28"]'));
  clickAction(win, root, 'time-next');
  expect(root.querySelector('[data-role="error"]').textContent).toBe('老大，几点开饭还没说呢');
  expect(root.querySelector('[data-screen="time"]')).not.toBeNull();

  click(win, root.querySelector('[data-action="pick-day"][data-date="2026-12-27"]'));
  setField(win, root.querySelector('[data-field="custom-time"]'), '08:30');
  clickAction(win, root, 'time-next');
  expect(root.querySelector('[data-role="error"]').textContent).toBe('这个点已经过去了，老大要不再挑挑？');
  expect(root.querySelector('[data-screen="time"]')).not.toBeNull();

  clickAction(win, root, 'toggle-date-picker');
  const dateInput = root.querySelector('[data-field="custom-date"]');
  expect(dateInput).not.toBeNull();
  expect(dateInput.getAttribute('min')).toBe('2026-12-27');
  setField(win, dateInput, '2027-01-03', 'change');
  expect(text(root)).toContain('老大钦定：1月3日 周日 · 08:30');
  clickAction(win, root, 'time-next');
  expect(root.querySelector('[data-screen="food"]')).not.toBeNull();
  m.app.destroy();
});

test('food modes validate and carry labels into confirmation summary', () => {
  {
    const h = createHarness();
    const m = h.mount();
    const { win, root } = m;
    goToFood(win, root);
    clickAction(win, root, 'food-next');
    expect(root.querySelector('[data-role="error"]').textContent).toBe('老大，还没点菜呢');
    expect(root.querySelector('[data-screen="food"]')).not.toBeNull();

    click(win, root.querySelector('[data-action="food-tab"][data-mode="area"]'));
    expect(text(root)).toContain('挑个区域，再挑个菜系。店我来找。');
    const allShanghai = root.querySelector('[data-action="pick-area"][data-area="全上海"]');
    expect(allShanghai.getAttribute('aria-pressed')).toBe('true');
    clickAction(win, root, 'food-next');
    expect(root.querySelector('[data-role="error"]').textContent).toBe('老大，还没点菜呢');

    click(win, root.querySelector('[data-action="pick-area"][data-area="静安"]'));
    click(win, root.querySelector('[data-action="pick-cuisine"][data-cuisine="火锅"]'));
    clickAction(win, root, 'food-next');
    expect(root.querySelector('[data-screen="confirm"]')).not.toBeNull();
    expect(text(root)).toContain('静安 · 火锅（店等小的找）');
    m.app.destroy();
  }

  {
    const h = createHarness();
    const m = h.mount();
    const { win, root } = m;
    goToFood(win, root);
    expect(text(root)).toContain('全上海范围，老大说了算。');
    expect(root.querySelector('[data-field="restaurant"]').getAttribute('placeholder')).toBe('比如：XX 火锅（静安店）');
    setField(win, root.querySelector('[data-field="restaurant"]'), '  XX 火锅（静安店）  ');
    clickAction(win, root, 'food-next');
    expect(text(root)).toContain('直接报店名：XX 火锅（静安店）');
    m.app.destroy();
  }

  {
    const h = createHarness();
    const m = h.mount();
    const { win, root } = m;
    goToFood(win, root);
    click(win, root.querySelector('[data-action="food-tab"][data-mode="destiny"]'));
    expect(text(root)).toContain('选择困难？让天意替老大做主。');
    clickAction(win, root, 'food-next');
    expect(root.querySelector('[data-role="error"]').textContent).toBe('老大，还没点菜呢');
    expect(root.querySelector('[data-screen="food"]')).not.toBeNull();

    clickAction(win, root, 'spin-destiny');
    expect(root.querySelector('[data-role="destiny-result"]').textContent).toBe('天意：今晚吃火锅！');
    clickAction(win, root, 'food-next');
    expect(root.querySelector('[data-screen="confirm"]')).not.toBeNull();
    expect(text(root)).toContain('天意指定：火锅（店等小的找）');

    clickAction(win, root, 'confirm-back');
    expect(root.querySelector('[data-screen="food"]')).not.toBeNull();
    expect(root.querySelector('[data-action="food-tab"][data-mode="destiny"]').getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('[data-role="destiny-result"]').textContent).toBe('天意：今晚吃火锅！');
    m.app.destroy();
  }
});

test('draft restores selections on same invite and isolates other invite ids', () => {
  const h = createHarness();
  let m = h.mount({ inviteId: 'invite-restore' });
  goToFood(m.win, m.root);
  click(m.win, m.root.querySelector('[data-action="food-tab"][data-mode="area"]'));
  click(m.win, m.root.querySelector('[data-action="pick-area"][data-area="静安"]'));
  click(m.win, m.root.querySelector('[data-action="pick-cuisine"][data-cuisine="火锅"]'));
  const session = m.session;
  const local = m.local;
  m.app.destroy();

  m = h.mount({ inviteId: 'invite-restore', session, local });
  expect(m.root.querySelector('[data-screen="food"]')).not.toBeNull();
  expect(m.root.querySelector('[data-action="food-tab"][data-mode="area"]').getAttribute('aria-pressed')).toBe('true');
  expect(m.root.querySelector('[data-action="pick-area"][data-area="静安"]').getAttribute('aria-pressed')).toBe('true');
  expect(m.root.querySelector('[data-action="pick-cuisine"][data-cuisine="火锅"]').getAttribute('aria-pressed')).toBe('true');
  m.app.destroy();

  m = h.mount({ inviteId: 'invite-other', session, local });
  expect(m.root.querySelector('[data-screen="cover"]')).not.toBeNull();
  m.app.destroy();
});

test('no-free branch shows reschedule card, copy fallback, and never creates a ticket', async () => {
  const h = createHarness();
  const m = h.mount({ copy: async () => false });
  const { win, root } = m;
  goToConfirmWithRestaurant(win, root);
  expect(root.querySelector('[data-screen="confirm"]')).not.toBeNull();
  expect(text(root)).toContain('最后一步：老大还有啥吩咐？');
  expect(text(root)).toContain('报告：老大最近没空');

  clickAction(win, root, 'no-free');
  expect(root.querySelector('[data-screen="confirm"]')).not.toBeNull();
  expect(text(root)).toContain('收到，小的绝不纠缠。老大哪天有空，随时喊我。');
  expect(text(root)).toContain('把这段话发给小的，或者直接跟他说。');
  expect(text(root)).toContain('复制这句话');
  expect(text(root)).toContain('算了，再看看');
  clickAction(win, root, 'copy-no-free');
  await Bun.sleep(0);
  expect(root.querySelector('[data-role="nofree-copy-status"]').textContent).toBe('没复制上，长按上面这段话选中复制');
  expect(root.querySelector('[data-screen="ticket"]')).toBeNull();
  expect(m.local.writes.some(([key]) => key.endsWith(':ticket'))).toBe(false);

  clickAction(win, root, 'no-free-close');
  expect(text(root)).not.toContain('收到，小的绝不纠缠。老大哪天有空，随时喊我。');
  expect(root.querySelector('[data-role="nofree-copy-status"]')).toBeNull();
  expect(root.querySelector('[data-screen="ticket"]')).toBeNull();
  m.app.destroy();

  const h2 = createHarness();
  const m2 = h2.mount({ copy: async () => true });
  goToConfirmWithRestaurant(m2.win, m2.root);
  clickAction(m2.win, m2.root, 'no-free');
  clickAction(m2.win, m2.root, 'copy-no-free');
  await Bun.sleep(0);
  expect(m2.root.querySelector('[data-role="nofree-copy-status"]').textContent).toBe('已复制，发给小的就行');
  m2.app.destroy();
});

test('changing screens scrolls to the top without jumping on same-screen updates', () => {
  const h = createHarness();
  const calls = [];
  h.win.scrollTo = (x, y) => calls.push([x, y]);
  const m = h.mount();
  const { win, root } = m;

  expect(calls).toEqual([]);
  clickAction(win, root, 'start');
  expect(calls).toEqual([[0, 0]]);

  clickAction(win, root, 'terms-next');
  expect(calls).toHaveLength(2);

  clickAction(win, root, 'time-next');
  expect(root.querySelector('[data-screen="time"]')).not.toBeNull();
  expect(calls).toHaveLength(2);

  click(win, root.querySelector('[data-action="pick-day"][data-date="2026-12-28"]'));
  click(win, root.querySelector('[data-action="pick-time"][data-time="18:30"]'));
  expect(calls).toHaveLength(2);

  clickAction(win, root, 'time-next');
  expect(calls).toHaveLength(3);

  setField(win, root.querySelector('[data-field="restaurant"]'), '阿明火锅');
  clickAction(win, root, 'food-back');
  expect(calls).toHaveLength(4);

  clickAction(win, root, 'time-next');
  expect(calls).toHaveLength(5);
  clickAction(win, root, 'food-next');
  expect(calls).toHaveLength(6);

  clickAction(win, root, 'confirm-accept');
  expect(calls).toHaveLength(7);
  expect(calls.every(([x, y]) => x === 0 && y === 0)).toBe(true);
  expect(root.querySelector('[data-screen="ticket"]')).not.toBeNull();
  m.app.destroy();
});

test('wizard back buttons return to previous steps and keep selections', () => {
  const h = createHarness();
  const m = h.mount();
  const { win, root } = m;
  const draftWrites = () => m.session.writes.filter(([key]) => key.endsWith(':draft'));

  clickAction(win, root, 'start');
  expect(root.querySelector('[data-screen="terms"]')).not.toBeNull();
  expect(root.querySelector('[data-action="terms-back"]').textContent).toContain('上一步');
  clickAction(win, root, 'terms-back');
  expect(root.querySelector('[data-screen="cover"]')).not.toBeNull();

  clickAction(win, root, 'start');
  clickAction(win, root, 'terms-next');
  click(win, root.querySelector('[data-action="pick-day"][data-date="2026-12-28"]'));
  click(win, root.querySelector('[data-action="pick-time"][data-time="18:30"]'));
  expect(root.querySelector('[data-action="time-back"]').textContent).toContain('上一步');
  clickAction(win, root, 'time-back');
  expect(root.querySelector('[data-screen="terms"]')).not.toBeNull();
  expect(JSON.parse(draftWrites().at(-1)[1]).screen).toBe('terms');

  clickAction(win, root, 'terms-next');
  expect(root.querySelector('[data-screen="time"]')).not.toBeNull();
  expect(root.querySelector('[data-action="pick-day"][data-date="2026-12-28"]').getAttribute('aria-pressed')).toBe('true');
  expect(root.querySelector('[data-action="pick-time"][data-time="18:30"]').getAttribute('aria-pressed')).toBe('true');
  expect(text(root)).toContain('老大钦定：12月28日 周一 · 18:30');

  clickAction(win, root, 'time-next');
  expect(root.querySelector('[data-screen="food"]')).not.toBeNull();
  setField(win, root.querySelector('[data-field="restaurant"]'), '阿明火锅');
  expect(root.querySelector('[data-action="food-back"]').textContent).toContain('上一步');
  clickAction(win, root, 'food-back');
  expect(root.querySelector('[data-screen="time"]')).not.toBeNull();
  expect(root.querySelector('[data-action="pick-day"][data-date="2026-12-28"]').getAttribute('aria-pressed')).toBe('true');
  expect(root.querySelector('[data-action="pick-time"][data-time="18:30"]').getAttribute('aria-pressed')).toBe('true');
  expect(text(root)).toContain('老大钦定：12月28日 周一 · 18:30');
  expect(JSON.parse(draftWrites().at(-1)[1]).screen).toBe('time');

  clickAction(win, root, 'time-next');
  expect(root.querySelector('[data-screen="food"]')).not.toBeNull();
  expect(root.querySelector('[data-field="restaurant"]').value).toBe('阿明火锅');
  clickAction(win, root, 'food-next');
  expect(root.querySelector('[data-screen="confirm"]')).not.toBeNull();
  expect(text(root)).toContain('阿明火锅');
  m.app.destroy();
});

test('food back during destiny spin cancels the spin cleanly', async () => {
  const h = createHarness();
  const m = h.mount({ spinMs: 60 });
  const { win, root } = m;
  goToFood(win, root);
  click(win, root.querySelector('[data-action="food-tab"][data-mode="destiny"]'));
  clickAction(win, root, 'spin-destiny');
  expect(root.querySelector('[data-action="spin-destiny"]').hasAttribute('disabled')).toBe(true);

  clickAction(win, root, 'food-back');
  expect(root.querySelector('[data-screen="time"]')).not.toBeNull();
  const cancelled = JSON.parse(m.session.writes.filter(([key]) => key.endsWith(':draft')).at(-1)[1]);
  expect(cancelled.food.destinyCuisine).toBe('');
  expect(cancelled.food.destinyHistory).toEqual([]);
  m.session.writes.length = 0;
  await Bun.sleep(90);
  expect(root.querySelector('[data-screen="time"]')).not.toBeNull();
  expect(m.session.writes).toHaveLength(0);

  clickAction(win, root, 'time-next');
  expect(root.querySelector('[data-screen="food"]')).not.toBeNull();
  expect(root.querySelector('[data-action="food-tab"][data-mode="destiny"]').getAttribute('aria-pressed')).toBe('true');
  expect(root.querySelector('[data-role="destiny-result"]')).toBeNull();
  expect(root.querySelector('[data-action="spin-destiny"]').textContent).toBe('摇一下');
  m.app.destroy();
});

test('destiny spin ignores rapid duplicate clicks and persists only the final result', async () => {
  const h = createHarness();
  const m = h.mount({ spinMs: 60 });
  const { win, root } = m;
  goToFood(win, root);
  click(win, root.querySelector('[data-action="food-tab"][data-mode="destiny"]'));
  m.session.writes.length = 0;

  const spinButton = () => root.querySelector('[data-action="spin-destiny"]');
  click(win, spinButton());
  const spinningButton = spinButton();
  expect(spinningButton.hasAttribute('disabled')).toBe(true);
  click(win, spinningButton);
  expect(m.session.writes).toHaveLength(0);
  await Bun.sleep(20);
  expect(m.session.writes).toHaveLength(0);
  expect(spinButton().hasAttribute('disabled')).toBe(true);

  await Bun.sleep(70);
  expect(spinButton().hasAttribute('disabled')).toBe(false);
  expect(spinButton().textContent).toContain('不服，再摇');
  expect(root.querySelector('[data-role="destiny-result"]').textContent).toBe('天意：今晚吃火锅！');
  const draftWrites = m.session.writes.filter(([key]) => key.endsWith(':draft'));
  expect(draftWrites).toHaveLength(1);
  expect(JSON.parse(draftWrites[0][1]).food.destinyCuisine).toBe('火锅');
  expect(JSON.parse(draftWrites[0][1]).food.destinyHistory).toEqual(['火锅']);
  m.app.destroy();
});

test('destiny picks append only final results and repeated cuisine odds decay', () => {
  const h = createHarness();
  const rolls = [0, 0.02];
  const m = h.mount({ spinMs: 0, random: () => rolls.shift() ?? 0 });
  const { win, root } = m;
  const lastDraft = () => JSON.parse(m.session.writes.filter(([key]) => key.endsWith(':draft')).at(-1)[1]);
  goToFood(win, root);
  click(win, root.querySelector('[data-action="food-tab"][data-mode="destiny"]'));

  clickAction(win, root, 'spin-destiny');
  expect(root.querySelector('[data-role="destiny-result"]').textContent).toBe('天意：今晚吃火锅！');
  expect(lastDraft().food.destinyCuisine).toBe('火锅');
  expect(lastDraft().food.destinyHistory).toEqual(['火锅']);

  clickAction(win, root, 'spin-destiny');
  expect(root.querySelector('[data-role="destiny-result"]').textContent).toBe('天意：今晚吃烧烤！');
  expect(lastDraft().food.destinyCuisine).toBe('烧烤');
  expect(lastDraft().food.destinyHistory).toEqual(['火锅', '烧烤']);
  m.app.destroy();
});

test('destiny history survives reload within an invitation and starts fresh for a new one', () => {
  const h = createHarness();
  const first = h.mount({ spinMs: 0, random: () => 0 });
  goToFood(first.win, first.root);
  click(first.win, first.root.querySelector('[data-action="food-tab"][data-mode="destiny"]'));
  clickAction(first.win, first.root, 'spin-destiny');
  expect(first.root.querySelector('[data-role="destiny-result"]').textContent).toBe('天意：今晚吃火锅！');
  first.app.destroy();

  const restored = h.mount({ inviteId: 'invite-test-1', spinMs: 0, random: () => 0.02 });
  expect(restored.root.querySelector('[data-screen="food"]')).not.toBeNull();
  expect(restored.root.querySelector('[data-role="destiny-result"]').textContent).toBe('天意：今晚吃火锅！');
  clickAction(restored.win, restored.root, 'spin-destiny');
  expect(restored.root.querySelector('[data-role="destiny-result"]').textContent).toBe('天意：今晚吃烧烤！');
  const restoredDraft = JSON.parse(
    restored.session.writes.filter(([key]) => key.endsWith(':draft')).at(-1)[1],
  );
  expect(restoredDraft.food.destinyHistory).toEqual(['火锅', '烧烤']);
  restored.app.destroy();

  const other = h.mount({ inviteId: 'invite-test-2', spinMs: 0, random: () => 0 });
  expect(other.root.querySelector('[data-screen="cover"]')).not.toBeNull();
  goToFood(other.win, other.root);
  click(other.win, other.root.querySelector('[data-action="food-tab"][data-mode="destiny"]'));
  clickAction(other.win, other.root, 'spin-destiny');
  const otherDraft = JSON.parse(
    other.session.writes.filter(([key]) => key.endsWith(':draft')).at(-1)[1],
  );
  expect(otherDraft.food.destinyHistory).toEqual(['火锅']);
  other.app.destroy();
});
