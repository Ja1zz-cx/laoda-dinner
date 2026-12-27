import { afterAll, beforeAll, test, expect } from 'bun:test';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { startStaticServer } from '../scripts/serve.js';

function findEdge() {
  const candidates = [
    process.env.EDGE_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) ?? '';
}

const edgePath = findEdge();

function inviteId(prefix = 'e2e') {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

async function chooseTomorrowAt1830(page) {
  await page.locator('[data-action="pick-day"]').nth(1).click();
  await page.click('[data-action="pick-time"][data-time="18:30"]');
  await page.click('[data-action="time-next"]');
  await page.waitForSelector('[data-screen="food"]');
}

async function goToConfirm(page, restaurant) {
  await page.click('[data-action="start"]');
  await page.waitForSelector('[data-screen="terms"]');
  await page.click('[data-action="terms-next"]');
  await page.waitForSelector('[data-screen="time"]');
  await chooseTomorrowAt1830(page);
  await page.fill('[data-field="restaurant"]', restaurant);
  await page.click('[data-action="food-next"]');
  await page.waitForSelector('[data-screen="confirm"]');
}

if (!edgePath) {
  test.skip('E2E skipped: Microsoft Edge executable was not found (set EDGE_PATH)', () => {});
} else {
  let server;
  let browser;
  let baseURL;

  beforeAll(async () => {
    server = startStaticServer({ port: 0 });
    baseURL = `http://127.0.0.1:${server.port}`;
    browser = await chromium.launch({ executablePath: edgePath, headless: true });
  });

  afterAll(async () => {
    if (browser) await browser.close();
    if (server) server.stop(true);
  });

  test('full flow creates a local ticket with no external or non-GET requests', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const requests = [];
    const pageErrors = [];
    page.on('request', (request) => requests.push({ url: request.url(), method: request.method() }));
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto(`${baseURL}/?i=${inviteId()}`);
    await page.waitForSelector('[data-screen="cover"]');
    await page.click('[data-action="start"]');
    await page.waitForSelector('[data-screen="terms"]');
    await page.click('[data-action="terms-next"]');
    await page.waitForSelector('[data-screen="time"]');
    await chooseTomorrowAt1830(page);

    await page.click('[data-action="food-tab"][data-mode="area"]');
    await page.click('[data-action="pick-area"][data-area="静安"]');
    await page.click('[data-action="pick-cuisine"][data-cuisine="火锅"]');
    await page.click('[data-action="food-next"]');
    await page.waitForSelector('[data-screen="confirm"]');
    await page.fill('[data-field="note"]', '辣'.repeat(40));
    await page.click('[data-action="confirm-accept"]');
    await page.waitForSelector('[data-screen="ticket"]');

    const ticketText = await page.locator('[data-role="ticket"]').innerText();
    expect(ticketText).toContain('静安 · 火锅（店等小的找）');
    expect(ticketText).toContain('辣'.repeat(40));
    expect(ticketText).toContain('截图或生成海报发给小的，小的这就去安排。');
    expect(ticketText).toContain('其实就是想见老大，顺便吃顿好的。');

    const href = await page.locator('[data-role="map-link"]').getAttribute('href');
    expect(href.startsWith('https://uri.amap.com/search')).toBe(true);
    const target = new URL(href);
    expect(target.searchParams.get('city')).toBe('310000');
    expect(target.searchParams.get('keyword')).toContain('静安 火锅 餐厅');

    for (const request of requests) {
      expect(request.url.startsWith(baseURL)).toBe(true);
      expect(request.method).toBe('GET');
    }
    expect(pageErrors).toEqual([]);
    await context.close();
  }, 30000);

  test('ticket toolbar through egg fits one screen at 360x800 and 390x844', async () => {
    for (const viewport of [{ width: 360, height: 800 }, { width: 390, height: 844 }]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      await page.goto(`${baseURL}/?i=${inviteId()}`);
      await page.waitForSelector('[data-screen="cover"]');
      await goToConfirm(page, '店'.repeat(40));
      await page.fill('[data-field="note"]', '辣'.repeat(40));
      await page.click('[data-action="confirm-accept"]');
      await page.waitForSelector('[data-role="ticket-egg"]');
      await page.waitForFunction(() => window.scrollY === 0);

      const metrics = await page.evaluate(() => {
        const toolbar = document.querySelector('[data-role="ticket-toolbar"]').getBoundingClientRect();
        const egg = document.querySelector('[data-role="ticket-egg"]').getBoundingClientRect();
        const ticket = document.querySelector('[data-role="ticket"]');
        return {
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          scrollWidth: document.documentElement.scrollWidth,
          scrollY: window.scrollY,
          toolbarTop: toolbar.top,
          eggBottom: egg.bottom,
          ticketScrollWidth: ticket.scrollWidth,
          ticketClientWidth: ticket.clientWidth,
        };
      });

      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
      expect(metrics.toolbarTop).toBeGreaterThanOrEqual(0);
      expect(metrics.eggBottom).toBeLessThanOrEqual(metrics.innerHeight);
      expect(metrics.scrollY).toBe(0);
      expect(metrics.ticketScrollWidth).toBeLessThanOrEqual(metrics.ticketClientWidth + 1);
      await context.close();
    }
  }, 30000);

  test('poster uses a real 1080x1440 canvas, makes no requests, and closing keeps the ticket', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto(`${baseURL}/?i=${inviteId()}`);
    await page.waitForSelector('[data-screen="cover"]');
    await goToConfirm(page, '火锅');
    await page.click('[data-action="confirm-accept"]');
    await page.waitForSelector('[data-screen="ticket"]');

    const requests = [];
    page.on('request', (request) => {
      if (/^https?:/i.test(request.url())) requests.push(request.url());
    });

    await page.click('[data-action="open-poster"]');
    await page.waitForSelector('[data-role="poster-image"]', { state: 'visible' });
    await page.waitForFunction(() => {
      const image = document.querySelector('[data-role="poster-image"]');
      return Boolean(image && image.complete && image.naturalWidth > 0);
    });

    const poster = await page.evaluate(() => {
      const image = document.querySelector('[data-role="poster-image"]');
      return {
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
        title: document.querySelector('.poster-title')?.textContent ?? '',
        subtitle: document.querySelector('.poster-subtitle')?.textContent ?? '',
        download: document.querySelector('.poster-download')?.getAttribute('download') ?? '',
      };
    });
    expect(poster.naturalWidth).toBe(1080);
    expect(poster.naturalHeight).toBe(1440);
    expect(poster.title).toBe('长按图片，发给小的');
    expect(poster.subtitle).toBe('微信里长按图片，选“发送给朋友”就行');
    expect(poster.download).toMatch(/^干饭许可证-老大专用-\d{6}-[A-Z0-9]{3}\.png$/);
    expect(requests).toEqual([]);

    await page.click('[data-role="poster-overlay"] [data-action="close-poster"]');
    await page.waitForSelector('[data-role="poster-overlay"]', { state: 'detached' });
    expect(await page.locator('[data-screen="ticket"]').isVisible()).toBe(true);
    expect(await page.locator('[data-action="open-poster"]').isVisible()).toBe(true);
    expect(await page.locator('[data-action="open-poster"]').textContent()).toBe('生成海报');
    expect(pageErrors).toEqual([]);
    await context.close();
  }, 30000);
}
