import test from 'node:test';
import assert from 'node:assert/strict';
import { sectionsFor, groupNames, parseImport } from '../lib/items.js';
import { createStore } from '../lib/store.js';
import { saveToSlot } from '../lib/save.js';

const fakeArea = () => {
  const data = {};
  return {
    get: async k => (k in data ? { [k]: structuredClone(data[k]) } : {}),
    set: async o => { Object.assign(data, structuredClone(o)); },
  };
};
const item = (n, extra) => ({ url: `https://a.com/${n}`, title: n, savedAt: 1, ...extra });
const view = (items, by) => sectionsFor(items, by).map(s => [s.kind, s.title, s.items.map(i => i.title)]);

test('favorites come first and stay in their own section too', () => {
  const items = [item('x', { group: 'Music', favorite: true }), item('y')];
  assert.deepEqual(view(items, ['group']), [
    ['favorites', 'Favorites', ['x']], ['group', 'Music', ['x']], ['ungrouped', 'Ungrouped', ['y']],
  ]);
  assert.deepEqual(view(items, ['site'])[1], ['site', 'a.com', ['x', 'y']]);
});

const tree = list => list.map(s => [s.title, s.children ? tree(s.children) : s.items.map(i => i.title)]);

test('two levels nest in the order chosen', () => {
  const items = [item('x', { group: 'Music' }), item('y'), { ...item('z', { group: 'Music' }), url: 'https://b.com/z' }];
  assert.deepEqual(tree(sectionsFor(items, ['group', 'site'])), [
    ['Music', [['a.com', ['x']], ['b.com', ['z']]]], ['Ungrouped', [['a.com', ['y']]]],
  ]);
});

test('no field gives one list, newest first', () => {
  assert.deepEqual(tree(sectionsFor([item('old'), item('new', { savedAt: 5 })], [])), [['All saved', ['new', 'old']]]);
});

test('date and type buckets', () => {
  const now = new Date(2027, 0, 20, 12).getTime();
  const at = (n, days) => item(n, { savedAt: new Date(2027, 0, 20 - days, 9).getTime() });
  const items = [at('a', 0), at('b', 1), at('c', 6), at('d', 20), at('e', 40)];
  assert.deepEqual(tree(sectionsFor(items, ['date'], now)), [
    ['Today', ['a']], ['Yesterday', ['b']], ['Last 7 days', ['c']], ['Last 30 days', ['d']], ['Older', ['e']],
  ]);
  const video = { ...item('v'), url: 'https://youtu.be/dQw4w9WgXcQ' };
  assert.deepEqual(tree(sectionsFor([item('p'), video], ['type'])), [['Videos', ['v']], ['Pages', ['p']]]);
});

test('group names include ones only a key points to', () => {
  assert.deepEqual(groupNames([item('x', { group: 'b' }), item('y')], { 1: { group: 'a' }, 2: { favorite: true } }), ['a', 'b']);
});

test('import keeps group and star', () => {
  const [i] = parseImport('[{"url":"https://a.com/","group":" Music ","favorite":true}]');
  assert.equal(i.group, 'Music');
  assert.equal(i.favorite, true);
});

test('rename and delete a group update links and keys, keeping links', async () => {
  const store = createStore(fakeArea());
  await store.add(item('x', { group: 'a' }));
  await store.setSlot(1, { group: 'a' });
  await store.renameGroup('a', 'b');
  assert.equal((await store.list())[0].group, 'b');
  assert.deepEqual(await store.slots(), { 1: { group: 'b' } });
  await store.removeGroup('b');
  assert.equal((await store.list())[0].group, '');
  assert.deepEqual(await store.slots(), {});
});

test('update changes one link without reordering', async () => {
  const store = createStore(fakeArea());
  await store.add(item('x'));
  await store.add(item('y'));
  await store.update('https://a.com/x', { favorite: true });
  assert.deepEqual((await store.list()).map(i => [i.title, !!i.favorite]), [['y', false], ['x', true]]);
});

const deps = () => {
  const closed = [];
  const store = createStore(fakeArea());
  const chrome = {
    scripting: { executeScript: async () => [] },
    tabs: { query: async () => [{}, {}], create: async () => {}, remove: async id => closed.push(id) },
  };
  return { store, chrome, closed };
};
const tab = { id: 7, url: 'https://a.com/x', title: 'x' };

test('section key saves into the group and closes', async () => {
  const d = deps();
  assert.equal(await saveToSlot(tab, { group: 'Music' }, d), 'saved');
  assert.equal((await d.store.list())[0].group, 'Music');
  assert.deepEqual(d.closed, [7]);
});

test('section key on a saved page moves it and closes', async () => {
  const d = deps();
  await d.store.add(item('x', { group: 'Old' }));
  assert.equal(await saveToSlot(tab, { favorite: true }, d), 'moved');
  const [saved] = await d.store.list();
  assert.deepEqual([saved.group, saved.favorite], ['Old', true]);
  assert.deepEqual(d.closed, [7]);
});

test('unassigned section key does nothing', async () => {
  const d = deps();
  assert.equal(await saveToSlot(tab, undefined, d), 'skipped');
  assert.deepEqual(await d.store.list(), []);
  assert.deepEqual(d.closed, []);
});
