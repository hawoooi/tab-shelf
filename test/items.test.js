import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, youtubeId, isSavable, parseImport, filterItems, groupBySite } from '../lib/items.js';

test('one video is one item whatever the timestamp or playlist', () => {
  const want = 'https://www.youtube.com/watch?v=abc123XYZ_-';
  assert.equal(normalizeUrl('https://www.youtube.com/watch?v=abc123XYZ_-&t=90s&list=PL1'), want);
  assert.equal(normalizeUrl('https://youtu.be/abc123XYZ_-?t=5'), want);
  assert.equal(normalizeUrl('https://a.com/p?x=1'), 'https://a.com/p?x=1');
});

test('youtubeId only matches YouTube', () => {
  assert.equal(youtubeId('https://a.com/watch?v=abc123XYZ_-'), null);
  assert.equal(youtubeId('https://m.youtube.com/watch?v=abc123XYZ_-'), 'abc123XYZ_-');
});

test('only web and file pages are savable', () => {
  assert.equal(isSavable('chrome://settings'), false);
  assert.equal(isSavable('file:///c:/a.pdf'), true);
  assert.equal(isSavable(undefined), false);
});

test('import drops unsafe or malformed entries', () => {
  assert.deepEqual(parseImport('[{"url":"javascript:alert(1)","title":"x"},null,5]'), []);
  assert.throws(() => parseImport('{}'));
  assert.throws(() => parseImport('nope'));
  const [item] = parseImport('[{"url":"https://a.com/","image":"javascript:1","title":7}]');
  assert.deepEqual(item, { url: 'https://a.com/', title: 'https://a.com/', site: 'a.com', description: '', image: '', savedAt: 0 });
});

const items = [
  { url: 'https://www.a.com/1', title: 'Cats', site: 'Alpha', savedAt: 1 },
  { url: 'https://b.com/2', title: 'Dogs', site: 'Beta', savedAt: 3 },
  { url: 'https://a.com/3', title: 'Fish', site: 'Alpha', savedAt: 2 },
];

test('filters by title site and url', () => {
  assert.deepEqual(filterItems(items, 'CAT').map(i => i.title), ['Cats']);
  assert.deepEqual(filterItems(items, 'beta').map(i => i.title), ['Dogs']);
  assert.deepEqual(filterItems(items, 'a.com/3').map(i => i.title), ['Fish']);
  assert.equal(filterItems(items, '  ').length, 3);
});

test('groups by hostname, newest group first', () => {
  assert.deepEqual(groupBySite(items).map(([site, list]) => [site, list.map(i => i.title)]),
    [['b.com', ['Dogs']], ['a.com', ['Fish', 'Cats']]]);
});

test('pages that differ only after # stay separate items', () => {
  assert.notEqual(normalizeUrl('https://a.com/app#/one'), normalizeUrl('https://a.com/app#/two'));
});

test('import keeps saved local files', () => {
  assert.equal(parseImport('[{"url":"file:///c:/a.pdf","title":"a"}]').length, 1);
});
