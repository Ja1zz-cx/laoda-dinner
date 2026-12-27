# Destiny Cuisine Pool Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand the “交给命运” cuisine pool from 8 to 36 fixed options without changing random drawing or persistence behavior.

**Architecture:** `DESTINY_CUISINES` in `src/constants.js` becomes an explicit 36-item array, independent of the 9-item `CUISINES` list used by “选个方向”. Existing validation, ticket, copy, poster, and AMap paths already consume that constant, so only constants, tests, and one spec line change.

**Tech Stack:** Bun 1.4, vanilla ES modules, happy-dom tests, existing Playwright Edge E2E.

**Spec:** `docs/superpowers/specs/2026-12-27-destiny-cuisine-pool-design.md`

## Global Constraints

- Pure static frontend; no runtime dependencies, no network calls, no new storage keys or history tracking.
- `DESTINY_CUISINES` has exactly 36 unique non-empty entries, in the exact order listed in the design; first is `火锅`, last is `披萨`; excludes `其他`.
- `CUISINES` stays the exact 9-item list `['火锅','烧烤','本帮菜','日料','西餐','韩料','东南亚菜','小吃夜宵','其他']`.
- Old tickets containing any of the original 8 destiny values remain valid.
- All existing copy, validation, ticket, map, poster, and E2E behavior stays unchanged.

## Review Focus

1. **Long new option text (`潮汕牛肉火锅`) end to end**: result line, confirm summary, ticket label, copy text, poster wrap, and AMap keyword must carry the new string without clipping or `undefined`.
2. **Random boundary mapping**: a random value near `1` selects the last new entry `披萨`, and `0` still selects `火锅`; no out-of-range index.
3. **Old saved ticket compatibility**: a saved ticket with `food: { mode: 'destiny', cuisine: '日料' }` remains valid after the pool changes.
4. **Direction tab isolation**: “选个方向” still offers exactly 9 cuisines including `其他`, while `其他` stays invalid for destiny.
5. **Duplicate/empty entries**: the 36-item list must have no duplicate or empty string that would bias or break spinning.

---

### Task 1: Expand `DESTINY_CUISINES` to 36 and verify consumers

**Files:**
- Modify: `src/constants.js:3-5`
- Modify: `tests/datetime.test.js:14,56-61`
- Modify: `tests/app-ticket.test.js:199-234`
- Modify: `docs/superpowers/specs/2026-12-27-laoda-dinner-invitation-design.md:152-157`
- Test: `tests/datetime.test.js`, `tests/app-ticket.test.js`

**Interfaces:**
- Consumes: `DESTINY_CUISINES: string[]` used by `src/app.js` (`pickDestinyCuisine`), `src/ticket.js` (`validateFood`, `foodLabel`, `normalizeDraft`, `isValidTicket`).
- Produces: `DESTINY_CUISINES` as a 36-element `string[]`; `CUISINES` unchanged.

- [ ] **Step 1: Write the failing assertions**

In `tests/datetime.test.js`, add `CUISINES` to the import from `../src/constants.js` and replace the constants test with:

```js
test('constants match Shanghai areas and cuisine choices', () => {
  expect(AREAS.length).toBe(17);
  expect(AREAS[0]).toBe('全上海');
  expect(CUISINES).toEqual([
    '火锅', '烧烤', '本帮菜', '日料', '西餐', '韩料', '东南亚菜', '小吃夜宵', '其他',
  ]);
  expect(DESTINY_CUISINES).toHaveLength(36);
  expect(new Set(DESTINY_CUISINES).size).toBe(36);
  expect(DESTINY_CUISINES.every((item) => typeof item === 'string' && item.length > 0)).toBe(true);
  expect(DESTINY_CUISINES.slice(0, 8)).toEqual([
    '火锅', '烧烤', '本帮菜', '日料', '西餐', '韩料', '东南亚菜', '小吃夜宵',
  ]);
  expect(DESTINY_CUISINES).toContain('潮汕牛肉火锅');
  expect(DESTINY_CUISINES.at(-1)).toBe('披萨');
  expect(DESTINY_CUISINES).not.toContain('其他');
});
```

In `tests/app-ticket.test.js`, replace the second block of `test('area and destiny tickets keep their labels and map link wording', ...)` (lines 218-233) with a block targeting index 11 (`潮汕牛肉火锅`) using `random: () => (11 + 0.5) / 36`, asserting:

```js
expect(text(root)).toContain('吃啥：天意指定：潮汕牛肉火锅（店等小的找）');
expect(new URL(root.querySelector('[data-role="map-link"]').getAttribute('href')).searchParams.get('keyword')).toBe('上海 潮汕牛肉火锅 餐厅');
```

Then add a new test directly after it targeting the last index (`披萨`) with `random: () => 0.999999`:

```js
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test tests/datetime.test.js tests/app-ticket.test.js`
Expected: FAIL — `DESTINY_CUISINES` still has 8 items; the index-11 case yields `本帮菜` instead of `潮汕牛肉火锅`, and the `0.999999` case yields `小吃夜宵` instead of `披萨`.

- [ ] **Step 3: Implement the constants and spec update**

In `src/constants.js`, replace the filtered derivation with this exact array (keep `CUISINES` above unchanged):

```js
export const DESTINY_CUISINES = [
  '火锅','烧烤','本帮菜','日料','西餐','韩料','东南亚菜','小吃夜宵',
  '川菜','湘菜','粤菜','潮汕牛肉火锅','烤肉','烤鱼','小龙虾','串串香',
  '冒菜','麻辣烫','酸菜鱼','东北菜','西北菜','新疆菜','云南菜','贵州酸汤鱼',
  '北京烤鸭','早茶','牛肉面','饺子','寿司','拉面','寿喜烧','泰餐',
  '越南河粉','印度菜','意大利面','披萨',
];
```

In `docs/superpowers/specs/2026-12-27-laoda-dinner-invitation-design.md`, replace the §5.5 destiny candidate line with:

```md
   - 候选为 36 个吃法（见 `2026-12-27-destiny-cuisine-pool-design.md`），纯随机、不做去重；可点 `不服，再摇` 重摇，以最后一次结果为准。
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test`
Expected: PASS — all existing 71 tests plus 1 new app test (72 tests across 12 files), 0 failures.

- [ ] **Step 5: Commit**

```bash
git add src/constants.js tests/datetime.test.js tests/app-ticket.test.js docs/superpowers/specs/2026-12-27-laoda-dinner-invitation-design.md docs/superpowers/specs/2026-12-27-destiny-cuisine-pool-design.md docs/superpowers/plans/2026-12-27-destiny-cuisine-pool.md
git commit -m "feat: expand destiny cuisine pool to 36 options"
```
