import { AREAS, CUISINES, TIME_PRESETS } from './constants.js';
import { formatDateFull, formatDateShort, getDateStrip } from './datetime.js';
import { foodLabel } from './ticket.js';

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => {
    if (char === '&') return '&amp;';
    if (char === '<') return '&lt;';
    if (char === '>') return '&gt;';
    if (char === '"') return '&quot;';
    return '&#39;';
  });
}

function renderCover() {
  return `<section class="screen screen-cover" data-screen="cover">
  <p class="top-label">机密文件 · 仅限老大查阅</p>
  <h1 class="hero-title">报告老大：小的想请您吃顿饭，请批示。</h1>
  <div class="stickers">
    <span class="sticker">坐标上海</span>
    <span class="sticker">时间老大定</span>
    <span class="sticker">吃啥老大定</span>
    <span class="sticker">小的买单</span>
  </div>
  <button type="button" class="btn btn-primary" data-action="start">准了，看看吃啥</button>
  <p class="tiny">不是诈骗，也不好使。</p>
</section>`;
}

function renderTerms() {
  return `<section class="screen screen-terms" data-screen="terms">
  <h1 class="eyebrow screen-title">先讲规矩</h1>
  <ol class="rules">
    <li>老大负责：挑时间、挑吃的</li>
    <li>小的负责：找店、订位、带路、买单</li>
    <li>老大不许说“随便”，说了就按“交给命运”处理</li>
  </ol>
  <p class="tiny">最终解释权归老大所有</p>
  <button type="button" class="btn btn-primary" data-action="terms-next">看完了，开始点菜</button>
</section>`;
}

function renderTime(model) {
  const { draft, ui, today } = model;
  const date = draft.time?.date ?? '';
  const time = draft.time?.time ?? '';
  const chips = getDateStrip(today).map((item) => {
    const selected = item.date === date;
    return `<button type="button" class="date-chip${selected ? ' is-active' : ''}" data-action="pick-day" data-date="${escapeHtml(item.date)}" aria-pressed="${selected}"><span class="date-chip-label">${escapeHtml(item.label)}</span><span class="date-chip-day">${escapeHtml(item.monthDay)}</span></button>`;
  }).join('\n    ');

  const presets = TIME_PRESETS.map((preset) => {
    const selected = time === preset.value;
    return `<button type="button" class="preset-btn${selected ? ' is-active' : ''}" data-action="pick-time" data-time="${escapeHtml(preset.value)}" aria-pressed="${selected}">${escapeHtml(preset.label)}</button>`;
  }).join('\n    ');

  const both = Boolean(date && time);
  const previewText = both ? `老大钦定：${formatDateShort(date)} · ${time}` : '';
  const pickerOpen = Boolean(ui.datePickerOpen);

  return `<section class="screen screen-time" data-screen="time">
  <h1 class="screen-title">第一步：老大哪天有空？</h1>
  <div class="date-strip" role="group" aria-label="未来七天">
    ${chips}
  </div>
  <button type="button" class="link-btn" data-action="toggle-date-picker" aria-expanded="${pickerOpen ? 'true' : 'false'}">翻别的日子</button>
  ${pickerOpen ? `<label class="field-label" for="custom-date">翻别的日子</label><input id="custom-date" class="field-input" type="date" data-field="custom-date" min="${escapeHtml(today)}" value="${escapeHtml(date)}">` : ''}
  <div class="time-presets" role="group" aria-label="开饭时间">
    ${presets}
  </div>
  <label class="field-label" for="custom-time">老大自己定</label>
  <input id="custom-time" class="field-input" type="time" data-field="custom-time" value="${escapeHtml(time)}">
  <p class="time-preview" data-role="time-preview"${both ? '' : ' hidden'}>${escapeHtml(previewText)}</p>
  <p class="form-error" data-role="error" role="alert" aria-live="assertive">${escapeHtml(ui.timeError ?? '')}</p>
  <p class="tiny">迟到的人负责点菜（说的就是老大）。</p>
  <button type="button" class="btn btn-primary${ui.timeError ? ' shake' : ''}" data-action="time-next">下一步：吃啥</button>
</section>`;
}

function renderRestaurantPanel(food) {
  return `<p class="desc">全上海范围，老大说了算。</p>
    <label class="field-label" for="restaurant">店名</label>
    <input id="restaurant" class="field-input" type="text" data-field="restaurant" maxlength="40" placeholder="比如：XX 火锅（静安店）" value="${escapeHtml(food.restaurant ?? '')}" autocomplete="off">
    <p class="hint">店名填上，剩下的小的来查。</p>`;
}

function renderAreaPanel(food) {
  const areas = AREAS.map((area) => {
    const selected = food.area === area;
    return `<button type="button" class="option-btn${selected ? ' is-active' : ''}" data-action="pick-area" data-area="${escapeHtml(area)}" aria-pressed="${selected}">${escapeHtml(area)}</button>`;
  }).join('\n      ');
  const cuisines = CUISINES.map((cuisine) => {
    const selected = food.cuisine === cuisine;
    return `<button type="button" class="option-btn${selected ? ' is-active' : ''}" data-action="pick-cuisine" data-cuisine="${escapeHtml(cuisine)}" aria-pressed="${selected}">${escapeHtml(cuisine)}</button>`;
  }).join('\n      ');
  return `<p class="desc">挑个区域，再挑个菜系。店我来找。</p>
    <div class="option-group" role="group" aria-label="区域">
      <span class="group-label">区域</span>
      ${areas}
    </div>
    <div class="option-group" role="group" aria-label="菜系">
      <span class="group-label">菜系</span>
      ${cuisines}
    </div>`;
}

function renderDestinyPanel(food, spin) {
  const spinning = Boolean(spin?.spinning);
  const result = food.destinyCuisine ?? '';
  const preview = spin?.preview ?? '';
  let display = '';
  if (spinning) {
    display = preview ? `天意正在翻牌：${preview}…` : '天意正在翻牌…';
  } else if (result) {
    display = `天意：今晚吃${result}！`;
  }
  const spinLabel = spinning ? '正在摇…' : result ? '不服，再摇' : '摇一下';
  return `<p class="desc">选择困难？让天意替老大做主。</p>
    <div class="destiny-box">
      <button type="button" class="btn btn-secondary" data-action="spin-destiny"${spinning ? ' disabled' : ''}>${spinLabel}</button>
      ${display ? `<p class="destiny-result" data-role="destiny-result" aria-live="polite">${escapeHtml(display)}</p>` : ''}
    </div>`;
}

function renderFood(model) {
  const { draft, ui, spin } = model;
  const food = draft.food ?? {};
  const mode = food.mode ?? 'restaurant';
  const tabs = [
    ['restaurant', '直接报店名'],
    ['area', '选个方向'],
    ['destiny', '交给命运'],
  ].map(([value, label]) => {
    const selected = mode === value;
    return `<button type="button" class="tab-btn${selected ? ' is-active' : ''}" data-action="food-tab" data-mode="${value}" role="tab" aria-selected="${selected}" aria-pressed="${selected}">${label}</button>`;
  }).join('\n    ');

  const panel = mode === 'restaurant'
    ? renderRestaurantPanel(food)
    : mode === 'area'
      ? renderAreaPanel(food)
      : renderDestinyPanel(food, spin);
  const spinning = Boolean(spin?.spinning);

  return `<section class="screen screen-food" data-screen="food">
  <h1 class="screen-title">第二步：老大想吃啥？</h1>
  <div class="tabs" role="tablist" aria-label="点菜方式">
    ${tabs}
  </div>
  <div class="food-panel">
    ${panel}
  </div>
  <p class="form-error" data-role="error" role="alert" aria-live="assertive">${escapeHtml(ui.foodError ?? '')}</p>
  <button type="button" class="btn btn-primary${ui.foodError ? ' shake' : ''}" data-action="food-next"${spinning ? ' disabled' : ''}>下一步：最后一步</button>
</section>`;
}

function renderNoFreeCard(status) {
  return `<div class="nofree-card" data-role="nofree-card">
    <p class="nofree-text">收到，小的绝不纠缠。老大哪天有空，随时喊我。</p>
    <p class="tiny">把这段话发给小的，或者直接跟他说。</p>
    <div class="nofree-actions">
      <button type="button" class="btn btn-secondary" data-action="copy-no-free">复制这句话</button>
      <button type="button" class="btn btn-text" data-action="no-free-close">算了，再看看</button>
    </div>
    <p class="copy-status" data-role="nofree-copy-status" aria-live="polite">${escapeHtml(status)}</p>
  </div>`;
}

function renderConfirm(model) {
  const { draft, noFreeStatus } = model;
  const date = draft.time?.date ?? '';
  const time = draft.time?.time ?? '';
  const timeText = date && time ? `${formatDateFull(date)} ${time}` : '';
  const summary = `<div class="summary-card" data-role="summary">
    <details open>
      <summary>御批摘要</summary>
      <p>时间：${escapeHtml(timeText)}</p>
      <p>吃啥：${escapeHtml(foodLabel(draft.food))}</p>
    </details>
  </div>`;

  return `<section class="screen screen-confirm" data-screen="confirm">
  <h1 class="screen-title">最后一步：老大还有啥吩咐？</h1>
  ${summary}
  <button type="button" class="link-btn" data-action="confirm-back">上一步</button>
  <label class="field-label" for="note">吩咐（选填）</label>
  <textarea id="note" class="field-input field-textarea" data-field="note" rows="2" maxlength="40" placeholder="忌口、想吃的、想让我带的，尽管写。">${escapeHtml(draft.note ?? '')}</textarea>
  <button type="button" class="btn btn-primary" data-action="confirm-accept">就它了，准奏！</button>
  <button type="button" class="btn btn-text" data-action="no-free">报告：老大最近没空</button>
  ${draft.noFreeOpen ? renderNoFreeCard(noFreeStatus ?? '') : ''}
</section>`;
}

function renderTicketStub() {
  // The full ticket screen is implemented in Task 6.
  return `<section class="screen screen-ticket" data-screen="ticket"><p>干饭许可证</p></section>`;
}

export function renderScreen(model) {
  const screen = model?.draft?.screen;
  if (screen === 'ticket') return renderTicketStub(model);
  if (screen === 'terms') return renderTerms(model);
  if (screen === 'time') return renderTime(model);
  if (screen === 'food') return renderFood(model);
  if (screen === 'confirm') return renderConfirm(model);
  return renderCover(model);
}
