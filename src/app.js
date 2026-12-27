import { COPY_NO_FREE_FAIL, COPY_NO_FREE_OK, COPY_TICKET_FAIL, COPY_TICKET_OK, copyText } from './copy.js';
import { LIMIT_TEXT, NO_FREE_TEXT } from './constants.js';
import { appendDestinyHistory, normalizeDestinyHistory, pickDestinyCuisine } from './destiny.js';
import { formatDateShort, getShanghaiNow } from './datetime.js';
import { generatePosterPng, withTimeout } from './poster.js';
import { clearDraft, loadDraft, loadTicket, saveDraft, saveTicket } from './storage.js';
import { buildTicket, createInitialDraft, formatTicketText, validateFood, validateTime } from './ticket.js';
import { renderScreen } from './views.js';

export function launchConfetti(win) {
  const doc = win?.document;
  const host = doc?.querySelector?.('.screen-ticket');
  if (!host) return null;
  try {
    if (win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return null;
  } catch {
    // A missing media-query implementation should not block the ticket.
  }

  const layer = doc.createElement('div');
  layer.className = 'confetti-layer';
  layer.setAttribute('aria-hidden', 'true');
  const colors = ['var(--tomato)', 'var(--yellow)', 'var(--ink)', '#FFFDF5'];
  for (let i = 0; i < 12; i++) {
    const piece = doc.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.setProperty('--x', `${6 + ((i * 29) % 88)}%`);
    piece.style.setProperty('--dx', `${((i % 5) - 2) * 16}px`);
    piece.style.setProperty('--rot', `${(i % 2 ? 1 : -1) * (160 + i * 27)}deg`);
    piece.style.setProperty('--delay', `${(i % 4) * 35}ms`);
    piece.style.setProperty('--c', colors[i % colors.length]);
    layer.appendChild(piece);
  }
  host.appendChild(layer);
  win.setTimeout(() => {
    layer.remove();
  }, 1000);
  return layer;
}

function clampText(value) {
  return Array.from(String(value ?? '')).slice(0, LIMIT_TEXT).join('');
}

function safeStorage(win, name) {
  try {
    return win?.[name] ?? null;
  } catch {
    return null;
  }
}

export function mountApp({
  root,
  inviteId,
  doc = globalThis.document,
  win = globalThis.window,
  session = safeStorage(win, 'sessionStorage'),
  local = safeStorage(win, 'localStorage'),
  now = () => new Date(),
  random = Math.random,
  copy = copyText,
  spinMs = 420,
  generatePoster = generatePosterPng,
  posterTimeoutMs = 5000,
} = {}) {
  let state;
  let ticket = loadTicket(inviteId, local);
  if (ticket) {
    state = createInitialDraft(inviteId);
    state.screen = 'ticket';
    clearDraft(inviteId, session);
  } else {
    state = loadDraft(inviteId, session) ?? createInitialDraft(inviteId);
  }

  const ui = {
    timeError: '',
    foodError: '',
    datePickerOpen: false,
  };
  let noFreeStatus = '';
  let copyStatus = '';
  let posterStatus = 'idle';
  let posterDataUrl = '';
  let posterToken = 0;
  let spinning = false;
  let spinPreview = '';
  let spinTimer = null;
  let spinInterval = null;
  let destroyed = false;

  function persist() {
    saveDraft(state, session);
  }

  function render(focusAction = '') {
    if (destroyed) return;
    const previousScreen = root.querySelector('[data-screen]')?.dataset.screen ?? '';
    root.innerHTML = renderScreen({
      draft: state,
      ticket,
      ui,
      spin: { spinning, preview: spinPreview },
      noFreeStatus,
      copyStatus,
      poster: { status: posterStatus, dataUrl: posterDataUrl },
      today: getShanghaiNow(now()).date,
    });
    const nextScreen = root.querySelector('[data-screen]')?.dataset.screen ?? '';
    if (previousScreen && nextScreen && previousScreen !== nextScreen && typeof win?.scrollTo === 'function') {
      try {
        win.scrollTo(0, 0);
      } catch {
        // Older browsers may reject scrolling from an event handler.
      }
    }
    const overlay = root.querySelector('[data-role="poster-overlay"]');
    const focusTarget = overlay?.querySelector('[data-action="close-poster"]')
      ?? (focusAction ? root.querySelector(`[data-action="${focusAction}"]`) : null);
    focusTarget?.focus?.();
  }

  function clearSpinTimers() {
    if (spinTimer !== null) {
      clearTimeout(spinTimer);
      spinTimer = null;
    }
    if (spinInterval !== null) {
      clearInterval(spinInterval);
      spinInterval = null;
    }
  }

  function stopSpin() {
    clearSpinTimers();
    spinning = false;
    spinPreview = '';
  }

  function startSpin() {
    if (spinning) return;
    ui.foodError = '';
    if (spinMs <= 0) {
      const result = pickDestinyCuisine(random, normalizeDestinyHistory(state.food.destinyHistory));
      state.food.destinyCuisine = result;
      state.food.destinyHistory = appendDestinyHistory(state.food.destinyHistory, result);
      persist();
      render();
      return;
    }

    spinning = true;
    spinPreview = pickDestinyCuisine(random, normalizeDestinyHistory(state.food.destinyHistory));
    render();

    const tick = Math.max(20, Math.floor(spinMs / 8));
    spinInterval = setInterval(() => {
      if (!spinning || destroyed) return;
      spinPreview = pickDestinyCuisine(random, normalizeDestinyHistory(state.food.destinyHistory));
      render();
    }, tick);
    spinTimer = setTimeout(() => {
      if (destroyed) return;
      const history = normalizeDestinyHistory(state.food.destinyHistory);
      const result = pickDestinyCuisine(random, history);
      clearSpinTimers();
      spinning = false;
      spinPreview = '';
      state.food.destinyCuisine = result;
      state.food.destinyHistory = appendDestinyHistory(history, result);
      persist();
      render();
    }, spinMs);
  }

  function syncTimeHints() {
    const preview = root.querySelector('[data-role="time-preview"]');
    const date = state.time.date;
    const time = state.time.time;
    if (preview) {
      if (date && time) {
        preview.textContent = `老大钦定：${formatDateShort(date)} · ${time}`;
        preview.hidden = false;
      } else {
        preview.textContent = '';
        preview.hidden = true;
      }
    }
    for (const el of root.querySelectorAll('[data-action="pick-day"]')) {
      const selected = el.dataset.date === date;
      el.classList.toggle('is-active', selected);
      el.setAttribute('aria-pressed', String(selected));
    }
    for (const el of root.querySelectorAll('[data-action="pick-time"]')) {
      const selected = el.dataset.time === time;
      el.classList.toggle('is-active', selected);
      el.setAttribute('aria-pressed', String(selected));
    }
    const error = root.querySelector('[data-role="error"]');
    if (error) error.textContent = '';
  }

  function syncFieldValue(target, value) {
    if (target.value !== value) target.value = value;
  }

  function handleFieldEvent(target, eventType) {
    const field = target?.dataset?.field;
    if (!field) return;
    if (field === 'restaurant') {
      const value = clampText(target.value);
      syncFieldValue(target, value);
      state.food.restaurant = value;
      ui.foodError = '';
      const error = root.querySelector('[data-role="error"]');
      if (error) error.textContent = '';
      persist();
      return;
    }
    if (field === 'note') {
      const value = clampText(target.value);
      syncFieldValue(target, value);
      state.note = value;
      persist();
      return;
    }
    if (field === 'custom-date') {
      state.time.date = target.value;
      ui.timeError = '';
      persist();
      if (eventType === 'change') render();
      else syncTimeHints();
      return;
    }
    if (field === 'custom-time') {
      state.time.time = target.value;
      ui.timeError = '';
      persist();
      if (eventType === 'change') render();
      else syncTimeHints();
    }
  }

  async function handleCopyNoFree() {
    let ok = false;
    try {
      ok = await copy(NO_FREE_TEXT);
    } catch {
      ok = false;
    }
    if (destroyed) return;
    noFreeStatus = ok ? COPY_NO_FREE_OK : COPY_NO_FREE_FAIL;
    render();
  }

  async function handleCopyTicket() {
    if (!ticket) return;
    let ok = false;
    try {
      ok = await copy(formatTicketText(ticket));
    } catch {
      ok = false;
    }
    if (destroyed) return;
    copyStatus = ok ? COPY_TICKET_OK : COPY_TICKET_FAIL;
    render();
  }

  function acceptInvitation() {
    if (ticket || state.screen === 'ticket') return;
    let nextTicket;
    try {
      nextTicket = buildTicket(state, { now: now(), random });
    } catch (error) {
      ui.timeError = error instanceof Error ? error.message : '这个点已经过去了，老大要不再挑挑？';
      state.screen = 'time';
      persist();
      render();
      return;
    }
    saveTicket(nextTicket, local);
    ticket = nextTicket;
    state.screen = 'ticket';
    copyStatus = '';
    posterToken++;
    posterStatus = 'idle';
    posterDataUrl = '';
    clearDraft(inviteId, session);
    render();
    launchConfetti(win);
  }

  function closePoster() {
    posterToken++;
    posterStatus = 'idle';
    posterDataUrl = '';
    render('open-poster');
  }

  async function requestPoster() {
    if (!ticket || posterStatus === 'generating' || destroyed) return;
    const token = ++posterToken;
    const activeTicket = ticket;
    posterStatus = 'generating';
    posterDataUrl = '';
    render();

    let pending;
    try {
      pending = generatePoster(activeTicket);
    } catch {
      if (destroyed || token !== posterToken) return;
      posterStatus = 'error';
      posterDataUrl = '';
      render();
      return;
    }

    try {
      const dataUrl = await withTimeout(pending, posterTimeoutMs);
      if (destroyed || token !== posterToken) return;
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png')) {
        throw new Error('poster-invalid-data');
      }
      posterDataUrl = dataUrl;
      posterStatus = 'ready';
      render();
    } catch {
      if (destroyed || token !== posterToken) return;
      posterStatus = 'error';
      posterDataUrl = '';
      render();
    }
  }

  function onClick(event) {
    const actionEl = event.target?.closest?.('[data-action]');
    if (!actionEl || !root.contains(actionEl)) return;
    if (actionEl.disabled) return;
    const action = actionEl.dataset.action;

    switch (action) {
      case 'start':
        state.screen = 'terms';
        persist();
        render();
        break;
      case 'terms-back':
        state.screen = 'cover';
        persist();
        render();
        break;
      case 'terms-next':
        state.screen = 'time';
        ui.timeError = '';
        persist();
        render();
        break;
      case 'time-back':
        state.screen = 'terms';
        ui.timeError = '';
        ui.datePickerOpen = false;
        persist();
        render();
        break;
      case 'pick-day':
        state.time.date = actionEl.dataset.date ?? '';
        ui.timeError = '';
        persist();
        render();
        break;
      case 'toggle-date-picker':
        ui.datePickerOpen = !ui.datePickerOpen;
        render();
        break;
      case 'pick-time':
        state.time.time = actionEl.dataset.time ?? '';
        ui.timeError = '';
        persist();
        render();
        break;
      case 'time-next': {
        const result = validateTime(state, now());
        if (!result.ok) {
          ui.timeError = result.message;
          render();
          break;
        }
        ui.timeError = '';
        state.screen = 'food';
        persist();
        render();
        break;
      }
      case 'food-back':
        stopSpin();
        state.screen = 'time';
        ui.foodError = '';
        ui.datePickerOpen = false;
        persist();
        render();
        break;
      case 'food-tab':
        stopSpin();
        state.food.mode = actionEl.dataset.mode ?? 'restaurant';
        ui.foodError = '';
        persist();
        render();
        break;
      case 'pick-area':
        state.food.area = actionEl.dataset.area ?? '全上海';
        ui.foodError = '';
        persist();
        render();
        break;
      case 'pick-cuisine':
        state.food.cuisine = actionEl.dataset.cuisine ?? '';
        ui.foodError = '';
        persist();
        render();
        break;
      case 'spin-destiny':
        startSpin();
        break;
      case 'food-next': {
        if (spinning) break;
        const result = validateFood(state);
        if (!result.ok) {
          ui.foodError = result.message;
          render();
          break;
        }
        ui.foodError = '';
        state.screen = 'confirm';
        persist();
        render();
        break;
      }
      case 'confirm-back':
        state.screen = 'food';
        persist();
        render();
        break;
      case 'confirm-accept':
        acceptInvitation();
        break;
      case 'copy-ticket':
        void handleCopyTicket();
        break;
      case 'open-poster':
      case 'poster-retry':
        void requestPoster();
        break;
      case 'close-poster':
        closePoster();
        break;
      case 'no-free':
        state.noFreeOpen = true;
        noFreeStatus = '';
        persist();
        render();
        break;
      case 'no-free-close':
        state.noFreeOpen = false;
        noFreeStatus = '';
        persist();
        render();
        break;
      case 'copy-no-free':
        void handleCopyNoFree();
        break;
      default:
        break;
    }
  }

  function onInput(event) {
    const target = event.target;
    if (!target?.dataset?.field) return;
    handleFieldEvent(target, 'input');
  }

  function onChange(event) {
    const target = event.target;
    if (!target?.dataset?.field) return;
    handleFieldEvent(target, 'change');
  }

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  render();

  return {
    destroy() {
      destroyed = true;
      posterToken++;
      stopSpin();
      root.removeEventListener('click', onClick);
      root.removeEventListener('input', onInput);
      root.removeEventListener('change', onChange);
    },
  };
}
