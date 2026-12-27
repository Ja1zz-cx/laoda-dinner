import { test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('styles keep a fixed light palette and respect reduced motion', () => {
  expect(css).toMatch(/color-scheme:\s*light/);
  expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  expect(css).toMatch(/@keyframes\s+shake/);
  expect(css).toMatch(/@media\s*\(hover:\s*none\),\s*\(pointer:\s*coarse\)/);
});

test('touch targets stay at least 44px and the poster overlay uses a bounded image', () => {
  expect(css).toMatch(/min-height:\s*44px/);
  expect(css).toMatch(/\.poster-image\s*\{[^}]*display:\s*block/);
  expect(css).toMatch(/\.poster-image\s*\{[^}]*max-height:\s*64dvh/);
  expect(css).toMatch(/\.poster-download\s*\{[^}]*display:\s*none/);
});

test('styles include the confetti layer and ticket entry motion', () => {
  expect(css).toMatch(/\.confetti-layer/);
  expect(css).toMatch(/pointer-events:\s*none/);
  expect(css).toMatch(/@keyframes\s+confetti-fall/);
  expect(css).toMatch(/@keyframes\s+ticket-in/);
  expect(css).toMatch(/@keyframes\s+stamp-in/);
});

test('reduced motion disables confetti and shake animations', () => {
  const block = css.slice(css.search(/@media\s*\(prefers-reduced-motion:\s*reduce\)/));
  expect(block).toContain('.shake');
  expect(block).toContain('.confetti-layer');
  expect(block).toMatch(/animation:\s*none/);
});
