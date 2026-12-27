import test from 'node:test';
import assert from 'node:assert/strict';
import { extractMeta } from '../lib/capture.js';

const fakeDoc = (href, title, tags = {}) => ({
  title,
  location: new URL(href),
  querySelector: sel => (sel in tags ? { getAttribute: () => tags[sel] } : null),
});
const og = p => `meta[property="og:${p}"]`;

test('uses og tags', () => {
  const doc = fakeDoc('https://a.com/p', 'Tab', {
    [og('title')]: 'T', [og('site_name')]: 'S', [og('description')]: 'D'.repeat(400), [og('image')]: 'https://a.com/i.png',
  });
  assert.deepEqual(extractMeta(doc), { title: 'T', site: 'S', description: 'D'.repeat(300), image: 'https://a.com/i.png' });
});

test('falls back to title and hostname', () => {
  assert.deepEqual(extractMeta(fakeDoc('https://a.com/p', 'Tab')), { title: 'Tab', site: 'a.com', description: '', image: '' });
});

test('resolves relative image', () => {
  assert.equal(extractMeta(fakeDoc('https://a.com/x/p', 'Tab', { [og('image')]: '/i.png' })).image, 'https://a.com/i.png');
});

test('ignores stale YouTube meta', () => {
  const doc = fakeDoc('https://www.youtube.com/watch?v=BBBBBBBBBBB', '(3) Video B - YouTube', {
    [og('title')]: 'Video A', [og('description')]: 'about A',
    [og('url')]: 'https://www.youtube.com/watch?v=AAAAAAAAAAA', [og('image')]: 'https://i.ytimg.com/vi/AAAAAAAAAAA/x.jpg',
  });
  assert.deepEqual(extractMeta(doc), {
    title: 'Video B', site: 'YouTube', description: '', image: 'https://i.ytimg.com/vi/BBBBBBBBBBB/hqdefault.jpg',
  });
});

test('ignores stale YouTube meta on Shorts', () => {
  const doc = fakeDoc('https://www.youtube.com/shorts/BBBBBBBBBBB', 'Short B - YouTube', {
    [og('title')]: 'Short A', [og('url')]: 'https://www.youtube.com/shorts/AAAAAAAAAAA', [og('description')]: 'about A',
  });
  const meta = extractMeta(doc);
  assert.equal(meta.title, 'Short B');
  assert.equal(meta.description, '');
  assert.match(meta.image, /BBBBBBBBBBB/);
});
