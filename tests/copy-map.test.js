import { test, expect } from 'bun:test';
import {
  COPY_NO_FREE_FAIL,
  COPY_NO_FREE_OK,
  COPY_TICKET_FAIL,
  COPY_TICKET_OK,
  copyText,
} from '../src/copy.js';
import { AMAP_NOTE, buildAmapLink } from '../src/map.js';

function fakeDocument(execResult, { throwOnExec = false } = {}) {
  const appended = [];
  const removed = [];
  const commands = [];
  let textarea;
  const body = {
    appendChild(element) {
      element.parentNode = body;
      appended.push(element);
      return element;
    },
    removeChild(element) {
      removed.push(element);
      element.parentNode = null;
      return element;
    },
  };
  const doc = {
    body,
    createElement(tag) {
      expect(tag).toBe('textarea');
      textarea = {
        tag,
        value: '',
        style: {},
        attributes: {},
        focused: false,
        selected: false,
        selectionRange: null,
        parentNode: null,
        setAttribute(name, value) { this.attributes[name] = value; },
        focus() { this.focused = true; },
        select() { this.selected = true; },
        setSelectionRange(start, end) { this.selectionRange = [start, end]; },
      };
      return textarea;
    },
    execCommand(command) {
      commands.push(command);
      if (throwOnExec) throw new Error('copy blocked');
      return execResult;
    },
  };
  return { doc, appended, removed, commands, get textarea() { return textarea; } };
}

test('copy constants match the specified messages', () => {
  expect(COPY_TICKET_OK).toBe('饭票文字已复制');
  expect(COPY_TICKET_FAIL).toBe('没复制上，长按饭票里的文字选中复制');
  expect(COPY_NO_FREE_OK).toBe('已复制，发给小的就行');
  expect(COPY_NO_FREE_FAIL).toBe('没复制上，长按上面这段话选中复制');
});

test('copyText prefers clipboard API when it succeeds', async () => {
  const written = [];
  const nav = { clipboard: { writeText: async (text) => { written.push(text); } } };
  const fake = fakeDocument(true);
  expect(await copyText('饭票文本', { navigator: nav, document: fake.doc })).toBe(true);
  expect(written).toEqual(['饭票文本']);
  expect(fake.appended).toHaveLength(0);
  expect(fake.commands).toHaveLength(0);
});

test('copyText falls back to execCommand and always removes the textarea', async () => {
  const nav = { clipboard: { writeText: async () => { throw new Error('denied'); } } };
  const fake = fakeDocument(true);
  expect(await copyText('饭票文本', { navigator: nav, document: fake.doc })).toBe(true);
  expect(fake.commands).toEqual(['copy']);
  expect(fake.appended).toHaveLength(1);
  expect(fake.removed).toEqual(fake.appended);
  expect(fake.textarea.value).toBe('饭票文本');
  expect(fake.textarea.attributes.readonly).toBe('');
  expect(fake.textarea.style.position).toBe('fixed');
  expect(fake.textarea.style.left).toBe('-9999px');
  expect(fake.textarea.style.top).toBe('0');
  expect(fake.textarea.style.opacity).toBe('0');
  expect(fake.textarea.focused).toBe(true);
  expect(fake.textarea.selected).toBe(true);
  expect(fake.textarea.selectionRange).toEqual([0, '饭票文本'.length]);
  expect(fake.textarea.parentNode).toBeNull();
});

test('copyText returns false when both methods fail and still cleans up', async () => {
  const nav = { clipboard: { writeText: async () => { throw new Error('denied'); } } };
  const fake = fakeDocument(false);
  expect(await copyText('x', { navigator: nav, document: fake.doc })).toBe(false);
  expect(fake.removed).toEqual(fake.appended);
  expect(fake.textarea.parentNode).toBeNull();
});

test('copyText handles throwing execCommand and missing clipboard or document', async () => {
  const fake = fakeDocument(false, { throwOnExec: true });
  expect(await copyText('x', { navigator: {}, document: fake.doc })).toBe(false);
  expect(fake.removed).toEqual(fake.appended);
  expect(await copyText('x', { navigator: {}, document: undefined })).toBe(false);
});

test('buildAmapLink builds restaurant link with exact label', () => {
  const { href, label } = buildAmapLink({ mode: 'restaurant', restaurant: '阿明火锅（静安店）' });
  const url = new URL(href);
  expect(url.origin + url.pathname).toBe('https://uri.amap.com/search');
  expect(url.searchParams.get('keyword')).toBe('阿明火锅（静安店）');
  expect(url.searchParams.get('city')).toBe('310000');
  expect(url.searchParams.get('view')).toBe('map');
  expect(url.searchParams.get('src')).toBe('laoda-dinner');
  expect(label).toBe('高德搜这家 ↗');
});

test('buildAmapLink builds area links for district and all Shanghai', () => {
  const district = buildAmapLink({ mode: 'area', area: '静安', cuisine: '火锅' });
  expect(new URL(district.href).searchParams.get('keyword')).toBe('静安 火锅 餐厅');
  expect(district.label).toBe('去高德找店 ↗');
  const all = buildAmapLink({ mode: 'area', area: '全上海', cuisine: '火锅' });
  expect(new URL(all.href).searchParams.get('keyword')).toBe('上海 火锅 餐厅');
  expect(all.label).toBe('去高德找店 ↗');
});

test('buildAmapLink builds destiny link', () => {
  const { href, label } = buildAmapLink({ mode: 'destiny', cuisine: '日料' });
  expect(new URL(href).searchParams.get('keyword')).toBe('上海 日料 餐厅');
  expect(label).toBe('去高德找店 ↗');
  expect(AMAP_NOTE).toBe('仅跳转高德搜索');
});

test('buildAmapLink encodes special characters safely', () => {
  const { href } = buildAmapLink({ mode: 'restaurant', restaurant: 'A&B #1' });
  const url = new URL(href);
  expect(url.searchParams.get('keyword')).toBe('A&B #1');
  expect(url.hash).toBe('');
  expect(href).toContain('keyword=A%26B');
  expect(href).not.toContain('A&B');
  expect(url.searchParams.get('city')).toBe('310000');
  expect(url.searchParams.get('view')).toBe('map');
  expect(url.searchParams.get('src')).toBe('laoda-dinner');
});
