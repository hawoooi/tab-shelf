import test from 'node:test';
import assert from 'node:assert/strict';
import { toggleSave } from '../lib/save.js';

function setup({ saved = false, addFails = false, injectFails = false, tabsInWindow = 2 } = {}) {
  const calls = [];
  const added = [];
  const store = {
    has: async () => saved,
    remove: async () => calls.push('remove'),
    add: async item => { if (addFails) throw new Error('full'); added.push(item); calls.push('add'); },
  };
  const chrome = {
    scripting: { executeScript: async () => {
      if (injectFails) throw new Error('blocked');
      return [{ result: { title: 'Meta', site: 'A', description: 'd', image: '' } }];
    } },
    tabs: {
      query: async () => Array(tabsInWindow).fill({}),
      create: async () => calls.push('create'),
      remove: async () => calls.push('close'),
    },
  };
  return { deps: { store, chrome }, calls, added };
}
const tab = extra => ({ id: 1, windowId: 2, url: 'https://a.com/p#x', title: 'Tab', ...extra });

test('saves then closes', async () => {
  const s = setup();
  assert.equal(await toggleSave(tab(), s.deps), 'saved');
  assert.deepEqual(s.calls, ['add', 'close']);
  assert.equal(s.added[0].url, 'https://a.com/p#x');
  assert.equal(s.added[0].title, 'Meta');
});

test('removes and keeps tab open', async () => {
  const s = setup({ saved: true });
  assert.equal(await toggleSave(tab(), s.deps), 'removed');
  assert.deepEqual(s.calls, ['remove']);
});

test('keeps tab open when storage throws', async () => {
  const s = setup({ addFails: true });
  await assert.rejects(toggleSave(tab(), s.deps));
  assert.deepEqual(s.calls, []);
});

test('opens new tab before closing the last one', async () => {
  const s = setup({ tabsInWindow: 1 });
  await toggleSave(tab(), s.deps);
  assert.deepEqual(s.calls, ['add', 'create', 'close']);
});

test('does not close pinned tab', async () => {
  const s = setup();
  await toggleSave(tab({ pinned: true }), s.deps);
  assert.deepEqual(s.calls, ['add']);
});

test('saves title and url when injection fails', async () => {
  const s = setup({ injectFails: true });
  await toggleSave(tab(), s.deps);
  assert.equal(s.added[0].title, 'Tab');
  assert.equal(s.added[0].site, 'a.com');
});

test('skips chrome pages', async () => {
  const s = setup();
  assert.equal(await toggleSave(tab({ url: 'chrome://settings' }), s.deps), 'skipped');
  assert.deepEqual(s.calls, []);
});

test('saves title and url when the page never finishes loading', { timeout: 4000 }, async () => {
  const s = setup();
  s.deps.chrome.scripting.executeScript = () => new Promise(() => {});
  const keepAlive = setTimeout(() => {}, 3500);
  assert.equal(await toggleSave(tab(), s.deps), 'saved');
  clearTimeout(keepAlive);
  assert.equal(s.added[0].title, 'Tab');
});
