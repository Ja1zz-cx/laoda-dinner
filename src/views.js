import { AREAS, CUISINES, TIME_PRESETS } from './constants.js';
import { formatDateFull, formatDateShort, getDateStrip } from './datetime.js';
import { AMAP_NOTE, buildAmapLink } from './map.js';
import { getPosterFilename } from './poster.js';
import { foodLabel, formatTicketTime } from './ticket.js';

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

function renderBack(action, label) {
  return `<button type="button" class="link-btn back-link" data-action="${action}">← ${label}</button>`;
}

function renderTerms() {
  return `<section class="screen screen-terms" data-screen="terms">
  ${renderBack('terms-back', '上一步：返回封面')}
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
  ${renderBack('time-back', '上一步：先讲规矩')}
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
  ${renderBack('food-back', '上一步：改时间')}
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

function renderPosterOverlay(model) {
  const status = model?.poster?.status;
  const dataUrl = model?.poster?.dataUrl ?? '';
  if (status === 'ready' && dataUrl) {
    const src = escapeHtml(dataUrl);
    return `<div class="poster-overlay" data-role="poster-overlay" role="dialog" aria-modal="true" aria-labelledby="poster-title">
  <div class="poster-dialog">
    <h2 class="poster-title" id="poster-title">长按图片，发给小的</h2>
    <p class="poster-subtitle">微信里长按图片，选“发送给朋友”就行</p>
    <img class="poster-image" data-role="poster-image" src="${src}" alt="干饭许可证海报">
    <a class="poster-download" download="${escapeHtml(getPosterFilename(model.ticket))}" href="${src}">下载海报</a>
    <button type="button" class="btn btn-secondary poster-close" data-action="close-poster">返回饭票</button>
  </div>
</div>`;
  }
  if (status === 'error') {
    return `<div class="poster-overlay" data-role="poster-overlay" role="dialog" aria-modal="true" aria-label="海报生成失败">
  <div class="poster-dialog poster-dialog-error">
    <p class="poster-error-text" data-role="poster-error" role="alert">海报没生成出来，直接截上面的饭票发给小的也一样。</p>
    <div class="poster-error-actions">
      <button type="button" class="btn btn-primary" data-action="poster-retry">再试一次</button>
      <button type="button" class="btn btn-secondary" data-action="close-poster">返回饭票</button>
    </div>
  </div>
</div>`;
  }
  return '';
}

function renderTicket(model) {
  const { ticket, copyStatus, poster } = model;
  const generating = poster?.status === 'generating';
  const mapLink = buildAmapLink(ticket.food);
  const note = String(ticket.note ?? '').trim();
  const noteRow = note
    ? `<p class="ticket-row ticket-note" data-role="ticket-note"><span class="ticket-label">吩咐：</span><span>${escapeHtml(note)}</span></p>`
    : '';

  return `<section class="screen screen-ticket" data-screen="ticket">
  <div class="ticket-toolbar" data-role="ticket-toolbar">
    <span class="ticket-hint">截个图，发给小的</span>
    <button type="button" class="btn btn-secondary btn-mini" data-action="open-poster"${generating ? ' disabled' : ''}>${generating ? '正在生成…' : '生成海报'}</button>
  </div>
  <article class="ticket" data-role="ticket" aria-labelledby="ticket-title">
    <div class="ticket-stamp" data-role="ticket-stamp">准奏</div>
    <h1 class="ticket-title" id="ticket-title">干饭许可证</h1>
    <p class="ticket-subtitle">老大专用 · 请妥善保管（其实也没啥用）</p>
    <div class="ticket-body">
      <p class="ticket-row"><span class="ticket-label">持票人：</span><span>老大</span></p>
      <p class="ticket-row"><span class="ticket-label">时间：</span><span>${escapeHtml(formatTicketTime(ticket))}</span></p>
      <p class="ticket-row"><span class="ticket-label">吃啥：</span><span>${escapeHtml(foodLabel(ticket.food))}</span></p>
      ${noteRow}
      <p class="ticket-row"><span class="ticket-label">买单人：</span><span>小的</span></p>
      <p class="ticket-row"><span class="ticket-label">编号：</span><span>No. ${escapeHtml(ticket.ticketNo)}</span></p>
    </div>
    <p class="ticket-footer">截图或生成海报发给小的，小的这就去安排。</p>
    <p class="ticket-egg" data-role="ticket-egg">其实就是想见老大，顺便吃顿好的。</p>
  </article>
  <div class="ticket-actions">
    <button type="button" class="btn btn-secondary" data-action="copy-ticket">复制饭票</button>
    <p class="copy-status" data-role="copy-status" aria-live="polite">${escapeHtml(copyStatus ?? '')}</p>
    <p class="map-row">
      <a class="map-link" data-role="map-link" href="${escapeHtml(mapLink.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(mapLink.label)}</a>
      <span class="map-note">${escapeHtml(AMAP_NOTE)}</span>
    </p>
  </div>
  ${renderPosterOverlay(model)}
</section>`;
}

export function renderScreen(model) {
  if (model?.ticket) return renderTicket(model);
  const screen = model?.draft?.screen;
  if (screen === 'terms') return renderTerms(model);
  if (screen === 'time') return renderTime(model);
  if (screen === 'food') return renderFood(model);
  if (screen === 'confirm') return renderConfirm(model);
  return renderCover(model);
}
