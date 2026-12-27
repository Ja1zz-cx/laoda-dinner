# 老大的干饭许可证 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a zero-backend, mobile-first static Chinese invitation site whose flow ends in a screenshot-ready meal ticket, a 1080×1440 PNG poster, and a safe AMap search link.

**Architecture:** Plain ES modules served as static files with no runtime dependencies or build step. Pure domain modules (`datetime`, `ticket`, `storage`, `copy`, `map`, `poster`) own all rules and are unit-tested under Bun; `app.js` is a small DOM state machine tested with happy-dom; `poster.js` draws with Canvas 2D. Playwright-core drives installed Edge for real layout/Canvas checks.

**Tech Stack:** HTML + CSS + vanilla JS (ESM), Bun 1.4 (`bun test`, static dev server), `happy-dom`, `playwright-core` + installed Microsoft Edge. No frontend framework, no runtime libraries, no backend.

**Spec:** `docs/superpowers/specs/2026-12-27-laoda-dinner-invitation-design.md`

## Global Constraints

- Flow: `封面 → 霸王条款 → 选时间 → 选吃的（三页签） → 最后确认 → 饭票`; no-free branch `最后确认 → 改期卡片`; poster overlay on ticket page.
- Pure static site: no backend, APIs, database, analytics, push, external scripts/fonts/images, map SDK, or API keys; only click-triggered AMap external link.
- Runtime copy must match the spec exactly, including punctuation (`老大`, `小的`, `准奏`, `准奏！`, typographic quotes); full copy lives in spec §5.
- Invite id comes from `?i=<id>`; one link = one meal; draft in `sessionStorage`, confirmed ticket in `localStorage`; keys include invite id; no reset button.
- `noindex, nofollow`; `<title>报告老大：有一份文件待批示</title>`; meta description must reveal no private details.
- Ticket one-screen target: from ticket toolbar through ticket egg line fully visible without scroll at 360×800 and 390×844 even with 40-char restaurant and 40-char note; horizontal scroll forbidden.
- Shanghai timezone fixed `Asia/Shanghai`; selected datetime must be after current Shanghai moment; 40-char limits use `Array.from(...).length` where possible.
- Visual tokens: cream `#FFF8E7`, ink `#1E1E1E`, tomato `#FF4D2E`, yellow `#FFD43B`; light paper always (`color-scheme: light`); touch targets ≥44px; motion ~300ms; honor `prefers-reduced-motion`; no autoplay audio.
- Poster: 1080×1440 PNG, generated locally from ticket data, displayed as real `<img>`; 5s timeout; failure never clears ticket; desktop download link; touch download hidden.
- Tooling: run commands from `C:\Users\PC\laoda-dinner`; `bun` is available, `node`/`npm` are not. Commit after each task.

## Review Focus

1. **Maximum-length, mixed-width Chinese/emoji text**: 40-char restaurant/note must wrap without clipping in ticket and poster; blank note must remove the 吩咐 row entirely; no `undefined` text. Tests: Tasks 3, 5, 7, 8.
2. **Shanghai midnight/past-time/cross-year edges**: Shanghai date may differ from device UTC date; today's time equal to current minute is already past; Dec 31 → Jan 1 weekday/date/ticket prefix must be correct. Tests: Tasks 2, 3, 8.
3. **Hostile/unavailable browser storage**: private mode, quota errors, corrupted JSON, or old invite data must never block viewing/confirming/poster; another invite id must not leak its ticket/draft. Tests: Task 4, 6.
4. **Poster failure/timeout and WeChat image behavior**: rejected canvas, hanging promise >5s, retry, and return must leave a usable ticket; poster is an `<img>` data URL at 1080×1440. Tests: Tasks 7, 8.
5. **Rapid/repeated interaction**: double tap 准奏 creates one ticket; repeated 摇一下 while animating does not overlap timers; copy failures use visible fallback status. Tests: Tasks 4, 5, 6, 8.

## File Structure

```text
laoda-dinner/
  index.html                       # metadata, #app, loads /src/styles.css + /src/main.js
  package.json / bun.lock          # scripts; devDeps: happy-dom, playwright-core
  scripts/serve.js                 # tiny Bun static server for dev + e2e
  src/
    main.js                        # browser boot: ensure invite id, mountApp
    app.js                         # mountApp: DOM rendering, events, draft/ticket/poster state
    views.js                       # escaped HTML templates for screens/ticket/overlay (if split from app)
    constants.js                   # areas, cuisines, presets, copy constants, limits
    datetime.js                    # Shanghai now, date strip, formatting, past-time checks
    ticket.js                      # draft/ticket models, validation, ticket text, ticket number
    storage.js                     # invite id + safe session/local storage
    copy.js                        # clipboard with textarea fallback
    map.js                         # AMap external URL/label builder
    poster.js                      # Canvas 1080×1440 poster, filename, timeout helper
    styles.css                     # all layout and theme
  tests/
    helpers/harness.js             # happy-dom window + memory storage + mount helper
    foundation.test.js
    datetime.test.js
    ticket.test.js
    storage.test.js
    copy-map.test.js
    app-wizard.test.js
    app-ticket.test.js
    poster.test.js
    app-poster.test.js
    e2e.test.js                    # Playwright-core against installed Edge
  README.md                        # run/test/deploy + WeChat manual checklist
```

---

### Task 1: Static shell, server, tooling

**Files:**
- Create: `package.json`, `.gitignore`, `index.html`, `scripts/serve.js`, `src/styles.css`, `src/main.js`, `tests/foundation.test.js`
- Init: git repository in `C:\Users\PC\laoda-dinner` (if absent)

**Interfaces:**
- Produces: `startStaticServer({ port?: number, root?: string } = {}): Bun.Server` exporting from `scripts/serve.js`; returns server whose `.port` is usable in tests/e2e. `if (import.meta.main)` starts on `process.env.PORT || 3000`.
- Produces: package scripts `dev` (`bun scripts/serve.js`), `test` (`bun test`), `test:e2e` (`bun test tests/e2e.test.js`).

- [ ] **Step 1: Initialize repo and write the failing shell test**

Run `git init` if needed, then create `tests/foundation.test.js`:

```js
import { test, expect } from 'bun:test';
import { startStaticServer } from '../scripts/serve.js';

test('index has private metadata, no external URLs, and app root', async () => {
  const html = await Bun.file(new URL('../index.html', import.meta.url)).text();
  expect(html).toContain('<title>报告老大：有一份文件待批示</title>');
  expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  expect(html).toContain('<div id="app"></div>');
  expect(html).not.toMatch(/https?:\/\//);
  expect(html).toContain('/src/main.js');
});

test('static server serves index, JS content types, and 404s safely', async () => {
  const server = startStaticServer({ port: 0, root: process.cwd() });
  try {
    const index = await fetch(`http://localhost:${server.port}/`);
    expect(index.status).toBe(200);
    expect(await index.text()).toContain('id="app"');
    const js = await fetch(`http://localhost:${server.port}/src/main.js`);
    expect(js.headers.get('content-type')).toContain('javascript');
    const outside = await fetch(`http://localhost:${server.port}/..%2f..%2fWindows%2fwin.ini`);
    expect([403, 404]).toContain(outside.status);
  } finally { server.stop(true); }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/foundation.test.js` — expect failure (missing files/modules).

- [ ] **Step 3: Create tooling and shell**

Create `package.json`:

```json
{
  "name": "laoda-dinner",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "bun scripts/serve.js",
    "test": "bun test",
    "test:e2e": "bun test tests/e2e.test.js"
  }
}
```

Run `bun add -d happy-dom playwright-core` (lockfile expected). Create `.gitignore` with `node_modules/`, `.tmp/`, `*.log`.

Create `index.html` with `<html lang="zh-CN">`, viewport meta including `viewport-fit=cover`, the exact title, `<meta name="description" content="有一份小小的干饭申请，请老大批示。">`, robots meta, `<link rel="stylesheet" href="/src/styles.css">`, `<div id="app"></div>`, and `<script type="module" src="/src/main.js"></script>`. No external URLs.

Create `scripts/serve.js`: decode pathname, map `/` to `/index.html`, resolve against root with `node:path`, reject paths escaping root (403) and missing files (404), otherwise return `new Response(Bun.file(path))`. Prefer explicit content-type for `.html/.js/.css/.png` if Bun response lacks it.

Create `src/styles.css` with `:root` color tokens and a minimal `body { margin: 0; color: var(--ink); background: var(--cream); color-scheme: light; }`; create `src/main.js` as an empty module placeholder (`// boot wired in Task 5`).

- [ ] **Step 4: Run test to verify pass**

Run: `bun test tests/foundation.test.js` — expect 2 pass.

- [ ] **Step 5: Commit**

```bash
git add package.json bun.lock .gitignore index.html scripts/serve.js src/styles.css src/main.js tests/foundation.test.js docs
git commit -m "chore: scaffold static invitation site and test harness"
```

---

### Task 2: Constants and Shanghai datetime utilities

**Files:**
- Create: `src/constants.js`, `src/datetime.js`, `tests/datetime.test.js`

**Interfaces:**
- Produces `constants.js`:
  - `AREAS = ['全上海','黄浦','徐汇','长宁','静安','普陀','虹口','杨浦','闵行','宝山','嘉定','浦东','金山','松江','青浦','奉贤','崇明']`
  - `CUISINES = ['火锅','烧烤','本帮菜','日料','西餐','韩料','东南亚菜','小吃夜宵','其他']`
  - `DESTINY_CUISINES` = `CUISINES` without `其他`
  - `TIME_PRESETS = [{value:'12:00',label:'中午 12:00'},{value:'18:30',label:'晚上 18:30'},{value:'19:30',label:'晚上 19:30'},{value:'21:30',label:'夜宵 21:30'}]`
  - `LIMIT_TEXT = 40`, `NO_FREE_TEXT = '收到，小的绝不纠缠。老大哪天有空，随时喊我。'`
  - Copy constants for full screens are allowed here, but exact strings must match spec.
- Produces `datetime.js`:
  - `isValidDate(value: string): boolean` (strict `YYYY-MM-DD`, real calendar date)
  - `isValidTime(value: string): boolean` (`HH:mm`, 00:00–23:59)
  - `getShanghaiNow(now?: Date): { date: string, time: string }`
  - `addDays(date: string, days: number): string`
  - `weekdayLabel(date: string): '周日'|'周一'|...|'周六'`
  - `formatMonthDay(date: string): string` (`12/27`)
  - `formatDateShort(date: string): string` (`12月27日 周日`)
  - `formatDateFull(date: string): string` (`2026年12月27日 周日`)
  - `getDateStrip(today: string, count = 7): Array<{date:string, label:string, monthDay:string}>` where label is `今天`, `明天`, else `周X`
  - `isPastSelection(date: string, time: string, now?: Date): boolean` true if `date/time` is earlier than or equal to current Shanghai minute.

- [ ] **Step 1: Write failing tests**

Create `tests/datetime.test.js` covering:

```js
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
```

Also assert `AREAS.length === 17`, `DESTINY_CUISINES` has 8 items and no `其他`.

- [ ] **Step 2: Run test to verify fail** — `bun test tests/datetime.test.js`.

- [ ] **Step 3: Implement `src/constants.js` and `src/datetime.js`**

Use `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(now)` for Shanghai parts. Do date arithmetic using `Date.UTC` + `getUTC*` to avoid local timezone drift.

- [ ] **Step 4: Run test to verify pass** — `bun test tests/datetime.test.js`.

- [ ] **Step 5: Commit** — `git add src/constants.js src/datetime.js tests/datetime.test.js && git commit -m "feat: add Shanghai date and time utilities"`.

---

### Task 3: Ticket domain model (draft, validation, ticket text)

**Files:**
- Create: `src/ticket.js`, `tests/ticket.test.js`

**Interfaces:**
- Draft shape (`version: 1`):
  ```js
  { version: 1, inviteId, screen: 'cover'|'terms'|'time'|'food'|'confirm',
    time: { date: '', time: '' },
    food: { mode: 'restaurant'|'area'|'destiny', restaurant: '', area: '全上海', cuisine: '', destinyCuisine: '' },
    note: '', noFreeOpen: false }
  ```
- Ticket shape:
  ```js
  { version: 1, inviteId, date, time, note,
    food: { mode:'restaurant', restaurant } | { mode:'area', area, cuisine } | { mode:'destiny', cuisine },
    ticketNo: 'YYMMDD-XXX', createdAt: ISOString }
  ```
- `createInitialDraft(inviteId: string): Draft`
- `validateTime(draft: Draft, now?: Date): { ok: true } | { ok: false, message: string }` — exact messages: no date `老大，日子还没翻牌呢`; no/invalid time `老大，几点开饭还没说呢`; invalid/past date/time `这个点已经过去了，老大要不再挑挑？`.
- `validateFood(draft: Draft): { ok: true } | { ok: false, message: '老大，还没点菜呢' }` — restaurant trimmed 1–40; area needs valid area in `AREAS` and cuisine in `CUISINES`; destiny needs cuisine in `DESTINY_CUISINES` (not `其他`).
- `foodLabel(food): string` — `直接报店名：${restaurant}`; `${area} · ${cuisine}（店等小的找）`; `天意指定：${cuisine}（店等小的找）`. Accepts draft food or ticket food.
- `makeTicketNo(date: string, random?: () => number): string` — `YYMMDD-XXX`, 3 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, using `Math.floor(random() * 32)`.
- `buildTicket(draft: Draft, { now?: Date, random?: () => number } = {}): Ticket` — validates time/food, trims and caps restaurant/note at 40 Unicode code points, maps food to ticket shape, uses chosen date for `ticketNo`, throws only if invalid draft.
- `formatTicketTime(ticket: Ticket): string` — `formatDateFull(date) + ' ' + time`.
- `formatTicketText(ticket: Ticket): string` — exact template in spec §8; include `吩咐：${note}` line only when note is non-empty; food line uses `吃啥：${foodLabel(ticket.food)}`; final line `截图或生成海报发给小的，小的这就去安排。`.
- `normalizeDraft(value: unknown, inviteId: string): Draft | null` — version/inviteId/shape check, fills safe defaults.
- `isValidTicket(value: unknown): value is Ticket` — strict shape/version/date/time/food/ticketNo regex `/^\d{6}-[A-Z0-9]{3}$/`/note/createdAt checks.

- [ ] **Step 1: Write failing tests** in `tests/ticket.test.js`, covering:
  - validation priority and exact messages; today 10:00 past at fixed now `2026-12-27T10:00:00+08:00`;
  - all three food modes pass/fail (including `其他` rejected for destiny, blank restaurant rejected);
  - `foodLabel` outputs for `静安` + `火锅`, `全上海` + `火锅`, restaurant name, destiny;
  - `makeTicketNo('2026-12-28', () => 0) === '261228-AAA'`; cross-year `makeTicketNo('2027-01-01', () => 0.999999)` ends `-999`;
  - `buildTicket` trims note/food, omits blank note, stores ticket mode shapes, uses chosen date not `now`;
  - `formatTicketText` exact multi-line string with and without note;
  - `normalizeDraft` returns null for mismatched invite/version and restores defaults for partial valid draft; `isValidTicket` rejects `其他`/missing fields.

- [ ] **Step 2: Run test to verify fail** — `bun test tests/ticket.test.js`.

- [ ] **Step 3: Implement `src/ticket.js`** using imports from `constants.js` and `datetime.js`. Use a shared `capText(value) = Array.from(String(value ?? '').trim()).slice(0, LIMIT_TEXT).join('')`.

- [ ] **Step 4: Run test to verify pass** — `bun test tests/ticket.test.js`.

- [ ] **Step 5: Commit** — `git add src/ticket.js tests/ticket.test.js && git commit -m "feat: add ticket domain model and copy text"`.

---

### Task 4: Invite id, safe storage, clipboard, AMap links

**Files:**
- Create: `src/storage.js`, `src/copy.js`, `src/map.js`, `tests/storage.test.js`, `tests/copy-map.test.js`

**Interfaces:**
- `storage.js`:
  - `INVITE_RE = /^[A-Za-z0-9_-]{8,24}$/`
  - `createInviteId(cryptoObj?: Crypto): string` — 8 random bytes → 16 lowercase hex chars.
  - `ensureInviteId(urlLike: URL, historyLike: History, cryptoObj?: Crypto): string` — return valid existing `i`, else create, set search param `i`, `historyLike.replaceState(null, '', url.pathname + url.search + url.hash)`.
  - `draftKey(id): string` = `laoda:v1:${id}:draft`; `ticketKey(id): string` = `laoda:v1:${id}:ticket`.
  - `loadDraft(inviteId, storage): Draft | null`, `saveDraft(draft, storage): boolean`, `clearDraft(inviteId, storage): void`
  - `loadTicket(inviteId, storage): Ticket | null`, `saveTicket(ticket, storage): boolean`.
  - Storage must read from raw `storage.getItem` / `setItem` / `removeItem` and swallow any throw; return false on write failure.
- `copy.js`:
  - `copyText(text: string, { navigator?: Navigator, document?: Document } = {}): Promise<boolean>` — try `navigator.clipboard.writeText(text)`, else hidden readonly textarea + `document.execCommand('copy')`; always remove textarea; return false on any error.
  - `COPY_TICKET_OK = '饭票文字已复制'`; `COPY_TICKET_FAIL = '没复制上，长按饭票里的文字选中复制'`; `COPY_NO_FREE_OK = '已复制，发给小的就行'`; `COPY_NO_FREE_FAIL = '没复制上，长按上面这段话选中复制'`.
- `map.js`:
  - `AMAP_NOTE = '仅跳转高德搜索'`
  - `buildAmapLink(food): { href: string, label: '高德搜这家 ↗' | '去高德找店 ↗' }`
  - URL: `https://uri.amap.com/search?keyword=<keyword>&city=310000&view=map&src=laoda-dinner`, keyword = restaurant text | `${area === '全上海' ? '上海' : area} ${cuisine} 餐厅` | `上海 ${cuisine} 餐厅`, encoded via `URLSearchParams`.

- [ ] **Step 1: Write failing tests**
  - `tests/storage.test.js`: invite creation from fake crypto bytes → 16-char hex; `ensureInviteId` keeps valid id untouched, replaces invalid/missing and preserves path/hash/other params; save/load round trip per invite; mismatched invite returns null; corrupted JSON returns null; storage that throws on all methods gives null/false and never throws; write failure returns false.
  - `tests/copy-map.test.js`: clipboard API success → true; clipboard rejects but `execCommand('copy')` true → true and textarea removed; both fail → false; all three map modes round-trip keyword/label; special chars `A&B #1` round-trip; city/view/src present; label arrow exact.

- [ ] **Step 2: Run test to verify fail** — `bun test tests/storage.test.js tests/copy-map.test.js`.

- [ ] **Step 3: Implement the three modules.** For `ensureInviteId`, use `new URL(urlLike.toString())` only if needed; mutate passed `URL`. For textarea fallback set `position: fixed; left: -9999px; top: 0; opacity: 0`, append to `document.body`, call `select()` and `setSelectionRange(0, text.length)` inside try, remove in `finally`.

- [ ] **Step 4: Run test to verify pass** — `bun test tests/storage.test.js tests/copy-map.test.js`.

- [ ] **Step 5: Commit** — `git add src/storage.js src/copy.js src/map.js tests/storage.test.js tests/copy-map.test.js && git commit -m "feat: add invite storage, clipboard fallback, and AMap links"`.

---

### Task 5: Wizard UI (cover → terms → time → food → confirm) and draft restore

**Files:**
- Create: `src/app.js`, `src/views.js` (optional split), `tests/helpers/harness.js`, `tests/app-wizard.test.js`
- Modify: `src/main.js`, `src/styles.css`

**Interfaces:**
- `mountApp(options): { destroy(): void }` from `src/app.js`; options:
  ```js
  {
    root: HTMLElement, inviteId: string,
    doc = document, win = window,
    session = win.sessionStorage, local = win.localStorage,
    now = () => new Date(), random = Math.random,
    copy = copyText, spinMs = 420
  }
  ```
  Later Task 7 adds optional `generatePoster`, `posterTimeoutMs = 5000`. Tests inject memory storage and fixed `now`/`random`.
- Stable DOM contract (all later tests use these):
  - Screen container: `<section data-screen="cover|terms|time|food|confirm|ticket">`
  - Actions (`data-action`): `start`, `terms-next`, `pick-day`, `toggle-date-picker`, `pick-time`, `time-next`, `food-tab`, `pick-area`, `pick-cuisine`, `spin-destiny`, `food-next`, `confirm-back`, `confirm-accept`, `no-free`, `no-free-close`, `copy-no-free`, `copy-ticket`, `open-poster`, `close-poster`, `poster-retry`.
  - Fields (`data-field`): `restaurant`, `custom-date`, `custom-time`, `note`.
  - Roles: `data-role="error"` for time/food validation; `data-role="nofree-copy-status"`; `data-role="ticket-toolbar"`; `data-role="ticket-egg"`; `data-role="map-link"`; `data-role="copy-status"`.
- `src/main.js`: resolve invite via `ensureInviteId(new URL(location.href), history, crypto)`, then `mountApp({ root: document.querySelector('#app'), inviteId })`.
- Boot order: `loadTicket(inviteId, local)` → ticket screen; else `loadDraft(inviteId, session)` → restored screen; else `createInitialDraft(inviteId)`. On every draft mutation persist with `saveDraft`; when ticket rendered, draft has been cleared.

- [ ] **Step 1: Write test harness + failing wizard tests**

`tests/helpers/harness.js` creates a happy-dom `Window`, a memory storage factory, appends a root, and a `mount(overrides)` helper that defaults to `now = () => new Date('2026-12-27T09:00:00+08:00')`, `random = () => 0`, `spinMs = 0`, `copy = async () => true`, memory storages, and returns `{ win, doc, root, app, session, local }`. Call `app.destroy()` between mounts in tests.

`tests/app-wizard.test.js` cases:
1. **Flow**: cover shows title/button; `start` → terms (`先讲规矩`); `terms-next` → time; pick day `2026-12-28` + preset `18:30` → preview contains `老大钦定：12月28日 周一 · 18:30`; `time-next` → food.
2. **Time validation messages**: no date → exact `老大，日子还没翻牌呢`; date without time → `老大，几点开饭还没说呢`; today (`2026-12-27`) with `08:30` → `这个点已经过去了，老大要不再挑挑？`; stays on `[data-screen="time"]`. `翻别的日子` reveals a date input with `min="2026-12-27"`; changing it selects that day.
3. **Food modes**: empty restaurant → `老大，还没点菜呢`; area tab defaults `全上海`, no cuisine blocked with same message, picking `静安` + `火锅` advances to confirm; food label appears in summary. Destination random with deterministic `random`: yields `天意：今晚吃火锅！` for `() => 0`; at least one spin required; result persists when revisiting.
4. **Draft restore**: after selecting time/food values, destroy and remount with same session/invite → same screen and selections restored; remount with a different invite id → starts at cover.
5. **No-free branch**: at confirm click `no-free` → exact text `收到，小的绝不纠缠。老大哪天有空，随时喊我。` and buttons `复制这句话` / `算了，再看看`; with `copy = async () => false`, clicking copy displays `没复制上，长按上面这段话选中复制`; `no-free-close` hides card; never renders a ticket or writes the local `ticket` key (draft persistence is allowed).
6. **Spin lock**: with `spinMs: 60`, two rapid `spin-destiny` clicks keep button disabled while spinning and only final result is saved (use fake `await Bun.sleep(90)`); no overlapping timers.

- [ ] **Step 2: Run test to verify fail** — `bun test tests/app-wizard.test.js`.

- [ ] **Step 3: Implement `app.js` + `views.js` + minimal structural CSS**

Use event delegation on `root` (`click`, `input`, `change`), full re-render on discrete state transitions, no re-render while typing (so caret stays). Escape every dynamic string interpolated into HTML; never inject raw user input. Render all copy from spec §5 exactly, including terms rules, placeholders, confirm text, button labels. `date` chips use `getDateStrip(getShanghaiNow(now()).date)`; custom date input `min` = today; preview only when date+time present; `老大自己定` is an always-available labelled `<input type="time" data-field="custom-time">` that updates `state.time.time`. Time selection clears `timeError`; food edits clear `foodError`. Clamp text fields to 40 characters via `Array.from` when storing. `死心`/no-free copy uses `copy(NO_FREE_TEXT)` and statuses from `copy.js`. `destroy()` removes listeners and clears timers.

`main.js` boot wired. Basic CSS only (flex column, readable buttons ≥44px, no visual polish yet). `index.html` already loads script.

- [ ] **Step 4: Run test to verify pass** — `bun test tests/app-wizard.test.js`.

- [ ] **Step 5: Commit** — `git add src/app.js src/views.js src/main.js src/styles.css tests/helpers/harness.js tests/app-wizard.test.js && git commit -m "feat: add invitation wizard flow and draft persistence"`.

---

### Task 6: Ticket screen, copy, map link, confirm and restore

**Files:**
- Modify: `src/app.js`, `src/views.js`, `src/styles.css`
- Create: `tests/app-ticket.test.js`

**Interfaces:**
- Uses Task 3/4/5 modules unchanged. Clicking `confirm-accept`: call `buildTicket(state, { now: now(), random })`, `saveTicket(ticket, local)`, `clearDraft(inviteId, session)`, replace state with ticket screen. No network request. Subsequent duplicate confirm events are ignored.
- Ticket DOM:
  - Toolbar `[data-role="ticket-toolbar"]` with text `截个图，发给小的` and `<button data-action="open-poster">生成海报</button>`.
  - `data-screen="ticket"` contains all ticket text from spec §5.6 including `准奏`, `干饭许可证`, subtitle, `持票人：老大`, `时间：...`, `吃啥：...`, optional `吩咐：...` (`data-role="ticket-note"` only when note present), `买单人：小的`, `编号：No. ${ticketNo}`, footer `截图或生成海报发给小的，小的这就去安排。`, egg `data-role="ticket-egg"` with `其实就是想见老大，顺便吃顿好的。`.
  - Below ticket: `<button data-action="copy-ticket">复制饭票</button>`, `[data-role="copy-status"]`, `<a data-role="map-link" target="_blank" rel="noopener noreferrer">` from `buildAmapLink(ticket.food)`, and small note `仅跳转高德搜索`.
- Copy action uses `copy(formatTicketText(ticket))`, then status `COPY_TICKET_OK` / `COPY_TICKET_FAIL`.

- [ ] **Step 1: Write failing tests** in `tests/app-ticket.test.js`:
  1. Accept flow with restaurant `XX 火锅（静安店）`, chosen date `2026-12-28`, time `18:30`, no note, `random: () => 0`: ticket screen shown; required strings present; `编号：No. 261228-AAA`; no `吩咐` row; ticket time `2026年12月28日 周一 18:30`; footer and egg present.
  2. Accept with 40-char note preserves whole note and renders `吩咐：...`; ticket screen includes top toolbar and map link below ticket with href containing `uri.amap.com/search`, `city=310000`, `target="_blank"`, `rel="noopener noreferrer"`, label `高德搜这家 ↗`, note `仅跳转高德搜索`.
  3. Copy button passes exact `formatTicketText(ticket)` to injected `copy`; success shows `饭票文字已复制`; with `copy = async () => false` shows `没复制上，长按饭票里的文字选中复制`.
  4. After accept, remount same invite id with same `local`/empty `session` → directly ticket screen, identical content; new invite id → cover. Draft session key removed and local ticket key is `laoda:v1:<id>:ticket`.
  5. Clicking `confirm-accept` twice rapidly (dispatch two events on root or double-click) yields one saved ticket and one ticket screen; no duplicate storage write needed (spy on `setItem`, assert one ticket write).
  6. Area mode ticket text `全上海 · 火锅（店等小的找）` and map link label `去高德找店 ↗`; destiny mode ticket text `天意指定：烧烤（店等小的找）`.

- [ ] **Step 2: Run test to verify fail** — `bun test tests/app-ticket.test.js`.

- [ ] **Step 3: Implement ticket rendering and actions** in `src/app.js`/`src/views.js`; add minimal ticket CSS (card, toolbar, readable). Ensure no `undefined` from `ticketNo`; escape all fields; set inputs readonly? Ticket is display. Add `aria-label` on map link? visible label enough.

- [ ] **Step 4: Run test to verify pass** — `bun test tests/app-ticket.test.js`.

- [ ] **Step 5: Commit** — `git add src/app.js src/views.js src/styles.css tests/app-ticket.test.js && git commit -m "feat: add screenshot-ready ticket page and map link"`.

---

### Task 7: Poster generator and overlay (success/failure/timeout)

**Files:**
- Create: `src/poster.js`, `tests/poster.test.js`, `tests/app-poster.test.js`
- Modify: `src/app.js`, `src/views.js`, `src/styles.css`

**Interfaces:**
- `poster.js`:
  - `POSTER_WIDTH = 1080`, `POSTER_HEIGHT = 1440`
  - `getPosterFilename(ticket): string` → `干饭许可证-老大专用-${ticket.ticketNo}.png`
  - `wrapCanvasText(text: string, maxWidth: number, measure: (s: string) => number): string[]` — character-based wrap (Unicode code points); never returns empty array for non-empty text; no line exceeds width when a single char fits; at most caller-specified line count? (expose pure wrap only; drawing truncates gracefully if > available lines, but 40 chars must fit).
  - `drawPoster(ctx: CanvasRenderingContext2D, ticket: Ticket): void` — must use only these 2D methods: `save, restore, translate, rotate, beginPath, closePath, moveTo, lineTo, arc, fill, stroke, fillRect, strokeRect, fillText, measureText`; set styles via properties. Layout constants inside poster.js: cream background `#FFF8E7` fill; 1080×1440; decorative yellow/red shapes at edges; cream ticket panel with ink border; title `干饭许可证` large ink text; subtitle `老大专用 · 请妥善保管（其实也没啥用）`; red rotated stamp `准奏`; fields `持票人：老大`, `时间：...`, `吃啥：...`, optional `吩咐：...`, `买单人：小的`, `编号：No. ...`; wrap long values within right column width (~700px); bottom egg `其实就是想见老大，顺便吃顿好的。`; footer `最终解释权归老大所有`; bottom or corner `No. ${ticketNo}`. No external images/fonts; font stack `'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif`. All text within 1080×1440 with margins ≥56px.
  - `generatePosterPng(ticket, { document = globalThis.document } = {}): Promise<string>` — create canvas 1080×1440, draw, call `canvas.toDataURL('image/png')` (or `toBlob` → data URL), reject if result doesn't start `data:image/png`. Must not mutate ticket or require network.
  - `withTimeout(promise, ms): Promise<T>` — rejects with `Error('poster-timeout')` after `ms` if unresolved; clears timer when promise settles; no unhandled rejection.
- App extension options: `generatePoster = generatePosterPng`, `posterTimeoutMs = 5000`. Poster overlay state is in-memory only:
  - generating: ticket toolbar button disabled with text `正在生成…`; duplicate clicks ignored.
  - ready overlay: `[data-role="poster-overlay"]` with `role="dialog" aria-modal="true"`, title `长按图片，发给小的`, subtitle `微信里长按图片，选“发送给朋友”就行`, `<img data-role="poster-image" src="${dataUrl}" alt="干饭许可证海报">`, `<a class="poster-download" download="${getPosterFilename(ticket)}" href="${dataUrl}">下载海报</a>`, button `[data-action="close-poster"]返回饭票`. Overlay sits over ticket; closing restores ticket without losing it.
  - failed/timeout overlay: `[data-role="poster-error"]` with exact `海报没生成出来，直接截上面的饭票发给小的也一样。`, buttons `[data-action="poster-retry"]再试一次` and `[data-action="close-poster"]返回饭票`; ticket still rendered beneath/after close.
  - Failure handling wraps `generatePoster(ticket)` in `withTimeout(..., posterTimeoutMs)`; catch sets error state. Retry uses same ticket data.

- [ ] **Step 1: Write failing poster tests** in `tests/poster.test.js`:
  - `getPosterFilename` exact.
  - recording 2D context (implements listed methods/property setters; `measureText(s)` returns `{ width: Array.from(s).length * 38 }`). Call `drawPoster(ctx, ticket)` with a full 40-char note + 40-char restaurant (use separate tickets if needed): `fillRect` covers 1080×1440 with `#FFF8E7`; recorded `fillText` strings include `干饭许可证`, `老大专用 · 请妥善保管（其实也没啥用）`, `准奏`, `持票人：老大`, `买单人：小的`, `编号：No. 261228-AAA`, `其实就是想见老大，顺便吃顿好的。`, `最终解释权归老大所有`; combined wrapped value strings contain full 40-char text; no `fillText` contains `undefined` or `null`; when note is blank, no `吩咐` field fill occurs; every fillText has x∈[0,1080], y∈[0,1440] (allowing stamp separate); `generatePosterPng` with fake document sets canvas width/height 1080/1440 and returns fake PNG; invalid dataURL rejects.
  - `withTimeout` resolves pass-through, rejects after ~20ms for never-resolving promise, clears timer (verify normal resolve not delayed).
  - `wrapCanvasText('一二三四五六', 3*38, measure)` → `['一二三','四五六']`; long unbreakable text does not produce empty lines.
- [ ] **Step 2: Run test to verify fail** — `bun test tests/poster.test.js`.
- [ ] **Step 3: Implement `src/poster.js`** with helper drawing functions and a manual rounded-rect path helper (no `ctx.roundRect`). Keep layout numbers explicit; anchor bottom text at fixed y so top fields can wrap up to 3 lines without collision.
- [ ] **Step 4: Run test to verify pass** — `bun test tests/poster.test.js`.
- [ ] **Step 5: Write failing app poster tests** in `tests/app-poster.test.js`:
  1. Deferred `generatePoster` promise: click `open-poster` → toolbar button disabled and `正在生成…`; second click does not call generator again; resolve `data:image/png;base64,AAA` → overlay has exact title/subtitle, real `img[data-role="poster-image"]` with src and alt, download link `download="干饭许可证-老大专用-261228-AAA.png"`, `href` same data URL; click `close-poster` removes overlay and ticket remains.
  2. Rejecting generator → `[data-role="poster-error"]` exact message + `再试一次` + `返回饭票`; ticket still in DOM; clicking retry with now-resolving generator produces ready overlay; clicking return removes overlay.
  3. Never-resolving generator with `posterTimeoutMs: 10`: await ~30ms → error overlay shown, ticket not cleared.
- [ ] **Step 6: Run test to verify pass** — `bun test tests/app-poster.test.js`.
- [ ] **Step 7: Commit** — `git add src/poster.js src/app.js src/views.js src/styles.css tests/poster.test.js tests/app-poster.test.js && git commit -m "feat: add local meal ticket poster and safe failure flow"`.

---

### Task 8: Visual polish, motion, accessibility, one-screen verification

**Files:**
- Modify: `src/styles.css`, `src/app.js` (confetti + focus/reduced motion), `src/views.js` (aria/focus attrs), `index.html` (theme color if needed)
- Create: `tests/e2e.test.js`, `README.md`, optional `tests/styles.test.js`

**Interfaces:**
- Confetti: `launchConfetti(win)` creates `.confetti-layer` (aria-hidden, pointer-events none) inside ticket screen with ≤14 paper spans animated ~900ms, removed after end; skip entirely when `win.matchMedia?.('(prefers-reduced-motion: reduce)').matches`. Trigger once on confirm-accept; never blocks clicks or covers ticket copy.
- Styling (implement in `styles.css`):
  - Page: min-height 100dvh; background pattern using only CSS gradients; centered `max-width: 480px` sheet on desktop; full-width on mobile; outer padding 12–16px; no horizontal overflow at 320px+.
  - Typography: chunky ink headings, slight sticker rotation, red/yellow accents; button style with 3px ink border, hard offset shadow, active translate; min-height 44px; focus-visible outline; disabled opacity.
  - Ticket: cream paper, ink border, serrated/perforated accent via CSS gradients/pseudo-element, rotated red/green? use red `准奏` stamp, dashed dividers; title ~44–52px; fields ~14px line-height ~1.45; 40-char note wraps; toolbar 44px high; gap compact enough to satisfy one-screen measurements.
  - Poster overlay: fixed full viewport, dim backdrop, centered panel; image `display:block; width:auto; max-width:100%; max-height:64dvh; border:3px solid ink; background:white`; action buttons ≥44px. `.poster-download` visible by default, hidden under `@media (hover: none), (pointer: coarse)` so phone uses long-press only.
  - Motion: ~300ms transitions/pops, button shake on error, stamp/confetti on ticket entry; all animation wrapped/disabled under `@media (prefers-reduced-motion: reduce)`; set `color-scheme: light`; reduce-motion JS skip.
  - Focus: on poster overlay open move focus to close button; on close return focus to `open-poster` if present; error messages remain in live region (existing `data-role="error"` with `role="alert"` or `aria-live="assertive"`).
- Playwright-core e2e (`tests/e2e.test.js`):
  - Start one `startStaticServer({port:0})`; resolve Edge executable from `process.env.EDGE_PATH` or `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` / `C:\Program Files\Microsoft\Edge\Application\msedge.exe`; if absent skip with message. Launch `chromium.launch({ executablePath, headless: true })` from `playwright-core`.
  - Test 1 (full flow + no network): new invite `?i=e2e<timestamp>`; click through cover/terms; pick second day chip (tomorrow, always future) and preset `18:30`; pick food mode area `静安` + `火锅`; fill note with 40 `辣` chars; click accept; assert ticket visible with `静安 · 火锅（店等小的找）`, note, footer, egg; assert map link href starts `https://uri.amap.com/search` and decoded `keyword` includes `静安 火锅 餐厅`; collect requests after navigation and assert none go to non-local origins and no non-GET fetch during interaction.
  - Test 2 (one-screen at 360×800 and 390×844): for each viewport open a fresh context/page with unique valid invite id (`e2e` + base36 timestamp), complete flow with restaurant = `店`.repeat(40) and note = `辣`.repeat(40), time tomorrow 18:30; assert `document.documentElement.scrollWidth <= innerWidth`; measure `[data-role="ticket-toolbar"]` top ≥0 and `[data-role="ticket-egg"]` bottom ≤ viewport height; scrollY is 0. Also assert long restaurant/note text not overflowing ticket horizontally (`ticket.scrollWidth <= ticket.clientWidth + 1`).
  - Test 3 (poster real canvas): complete quick flow then click `生成海报`; wait for `[data-role="poster-image"]` visible; evaluate `naturalWidth === 1080 && naturalHeight === 1440`; assert overlay title/subtitle and download `download` attr; assert no new network requests during poster generation; close overlay and assert ticket remains; verify button still present.
  - Optionally save failure logs on test failure; no committed screenshots required.

- [ ] **Step 1: Write failing style + e2e tests** (`tests/styles.test.js` asserts CSS contains `prefers-reduced-motion`, `color-scheme: light`, `min-height: 44px`; e2e tests as above).
- [ ] **Step 2: Run tests to verify fail** — `bun test tests/styles.test.js tests/e2e.test.js` (expect e2e selector/behavior failures).
- [ ] **Step 3: Implement full CSS, confetti, focus handling, aria attributes.**
- [ ] **Step 4: Run full suite** — `bun test`; fix failures; all unit, DOM, e2e tests must pass.
- [ ] **Step 5: Browser sanity screenshots** — with `bun run dev` running, inspect at 360×800 and desktop via Edge/Playwright; check ticket fits, poster UI readable, no overflow at 320×568.
- [ ] **Step 6: Write `README.md`** — local dev (`bun install`, `bun run dev`), test (`bun test`), static deploy files (`index.html`, `src/`), how invite links work (opening without `?i=` generates a new random `i`; copy address bar = new invite; never reuse old link), WeChat manual checklist: open on Shanghai network, iOS+Android, flow, one-screen screenshot, poster long-press save/forward, AMap external link behavior/copy URL fallback. State no accounts/keys required.
- [ ] **Step 7: Commit** — `git add src/styles.css src/app.js src/views.js index.html tests/e2e.test.js tests/styles.test.js README.md && git commit -m "feat: polish ticket visuals, motion, and browser verification"`.

---

## Final Verification Checklist

- [ ] `bun test` green (all unit, app, poster, e2e).
- [ ] `bun run dev` serves `http://localhost:3000/`; opening root adds a valid `?i=` and renders cover.
- [ ] Manual WeChat real-device check listed in README completed by user before sharing; no API keys/domains/accounts required.
- [ ] No network requests to external origins or APIs except user-clicked AMap link; no external assets in `index.html`/CSS/JS.
- [ ] Ticket screen exact copy, poster image, failure overlay, map link, no-free branch, draft/ticket restore all match spec §5–§10.
