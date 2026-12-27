import { test, expect } from 'bun:test';
import { startStaticServer } from '../scripts/serve.js';

test('index has private metadata, no external URLs, and app root', async () => {
  const html = await Bun.file(new URL('../index.html', import.meta.url)).text();
  expect(html).toContain('<title>报告老大：有一份文件待批示</title>');
  expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  expect(html).toContain('<div id="app"></div>');
  expect(html).not.toMatch(/https?:\/\//);
  expect(html).not.toContain('href="/src/');
  expect(html).not.toContain('src="/src/');
  expect(html).toContain('href="./src/styles.css"');
  expect(html).toContain('src="./src/main.js"');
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
