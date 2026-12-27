import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, youtubeId, isSavable, parseImport } from '../lib/items.js';

test('one video is one item whatever the timestamp or playlist', () => {
  const want = 'https://www.youtube.com/watch?v=abc123XYZ_-';
  assert.equal(normalizeUrl('https://www.youtube.com/watch?v=abc123XYZ_-&t=90s&list=PL1'), want);
  assert.equal(normalizeUrl('https://youtu.be/abc123XYZ_-?t=5'), want);
  assert.equal(normalizeUrl('https://a.com/p?x=1#top'), 'https://a.com/p?x=1');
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
