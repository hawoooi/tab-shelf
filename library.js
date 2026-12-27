import { createStore } from './lib/store.js';
import { filterItems, groupBySite, parseImport, youtubeId } from './lib/items.js';
import { el } from './lib/dom.js';

const store = createStore(chrome.storage.local);
const $ = sel => document.querySelector(sel);
let closePlayer = () => {};

function media(item) {
  const id = youtubeId(item.url);
  if (!item.image && !id) return null;
  const box = el('div', { className: 'media' });
  const thumbnail = () => {
    box.replaceChildren(
      el('img', { src: item.image || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, alt: '', loading: 'lazy' }),
      id && el('button', { className: 'play', textContent: '▶', title: 'Play', onclick: play }),
    );
  };
  const play = () => {
    closePlayer(); // one player at a time, to keep memory low
    box.replaceChildren(el('iframe', {
      src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`,
      allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
      referrerPolicy: 'strict-origin-when-cross-origin',
    }));
    closePlayer = thumbnail;
  };
  thumbnail();
  return box;
}

const card = item => el('article', {},
  el('small', { textContent: item.site }),
  el('button', { className: 'link', textContent: item.title, title: item.url, onclick: () => chrome.tabs.create({ url: item.url }) }),
  item.description && el('p', { textContent: item.description }),
  media(item),
  el('button', { textContent: 'Remove', onclick: () => store.remove(item.url) }),
);

async function render() {
  const items = filterItems(await store.list(), $('#search').value);
  $('#groups').replaceChildren(...groupBySite(items).map(([site, list]) => el('section', {},
    el('h2', { textContent: `${site} (${list.length})` }),
    el('div', { className: 'cards' }, ...list.map(card)),
  )));
  if (!items.length) $('#groups').append(el('p', { textContent: $('#search').value ? 'No matches.' : 'Nothing saved yet. Press Alt+S on a page.' }));
}

$('#search').addEventListener('input', render);
$('#export').addEventListener('click', async () => {
  const blob = new Blob([JSON.stringify(await store.list(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  el('a', { href: url, download: 'tab-shelf.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$('#import').addEventListener('click', () => $('#file').click());
$('#file').addEventListener('change', async event => {
  const [file] = event.target.files;
  if (!file) return;
  try {
    const items = parseImport(await file.text());
    await store.merge(items);
    $('#status').textContent = `Imported ${items.length} items.`;
  } catch (error) {
    $('#status').textContent = `Import failed: ${error.message}`;
  }
  event.target.value = '';
});
chrome.storage.onChanged.addListener(render);
render();
