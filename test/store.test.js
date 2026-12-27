import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../lib/store.js';

const fakeArea = () => {
  const data = {};
  const tick = () => new Promise(r => setTimeout(r, 2));
  return {
    async get(key) { await tick(); return key in data ? { [key]: structuredClone(data[key]) } : {}; },
    async set(obj) { await tick(); Object.assign(data, structuredClone(obj)); },
  };
};
const item = (n, extra) => ({ url: `https://a.com/${n}`, title: n, savedAt: 1, ...extra });

test('quick saves keep every item, newest first', async () => {
  const store = createStore(fakeArea());
  await Promise.all(['a', 'b', 'c'].map(n => store.add(item(n))));
  assert.deepEqual((await store.list()).map(i => i.title), ['c', 'b', 'a']);
});

test('re-adding replaces, remove deletes, merge keeps existing', async () => {
  const store = createStore(fakeArea());
  await store.add(item('a'));
  await store.add(item('a', { title: 'new' }));
  assert.equal((await store.list()).length, 1);
  assert.equal(await store.has('https://a.com/a'), true);
  await store.merge([item('a', { title: 'imported' }), item('b', { savedAt: 9 })]);
  assert.deepEqual((await store.list()).map(i => i.title), ['b', 'new']);
  await store.remove('https://a.com/a');
  assert.equal(await store.has('https://a.com/a'), false);
});
