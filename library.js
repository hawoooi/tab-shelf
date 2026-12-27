import { createStore } from './lib/store.js';
import { filterItems, groupBySite, parseImport, youtubeId } from './lib/items.js';
import { el } from './lib/dom.js';
import { showKeys } from './lib/keys.js';

const store = createStore(chrome.storage.local);
const $ = sel => document.querySelector(sel);
let closePlayer = () => {};

// YouTube's player shows "Error 153" without a Referer, which extension pages do not send.
const allowPlayer = () => chrome.declarativeNetRequest.updateSessionRules({
  removeRuleIds: [1],
  addRules: [{
    id: 1,
    action: { type: 'modifyHeaders', requestHeaders: [{ header: 'Referer', operation: 'set', value: `https://${chrome.runtime.id}/` }] },
    condition: { requestDomains: ['www.youtube-nocookie.com'], initiatorDomains: [chrome.runtime.id], resourceTypes: ['sub_frame'] },
  }],
});

function media(item) {
  const id = youtubeId(item.url);
  if (!item.image && !id) return null;
  const box = el('div', { className: 'media' });
  const thumbnail = () => {
    box.replaceChildren(...[
      el('img', { src: item.image || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, alt: '', loading: 'lazy' }),
      id && el('button', { className: 'play', textContent: '▶', title: 'Play', onclick: play }),
    ].filter(Boolean));
  };
  const play = async () => {
    await allowPlayer();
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

const cards = new Map(); // url -> { key, node }
const sections = new Map(); // site -> { node, heading, grid }
const empty = el('p');

// Order is set with CSS: moving an iframe in the page would reload it.
async function render() {
  const all = await store.list();
  const query = $('#search').value;
  const shown = new Set(filterItems(all, query).map(i => i.url));
  const liveCards = new Set();
  const liveSites = new Set();

  groupBySite(all).forEach(([site, list], position) => {
    liveSites.add(site);
    let section = sections.get(site);
    if (!section) {
      const heading = el('h2');
      const grid = el('div', { className: 'cards' });
      section = { node: el('section', {}, heading, grid), heading, grid };
      sections.set(site, section);
      $('#groups').append(section.node);
    }
    const count = list.filter(i => shown.has(i.url)).length;
    section.heading.textContent = `${site} (${count})`;
    section.node.hidden = count === 0;
    section.node.style.order = position;

    list.forEach((item, index) => {
      liveCards.add(item.url);
      const key = JSON.stringify(item);
      let entry = cards.get(item.url);
      if (entry?.key !== key) {
        entry?.node.remove();
        entry = { key, node: card(item) };
        cards.set(item.url, entry);
        section.grid.append(entry.node);
      }
      entry.node.hidden = !shown.has(item.url);
      entry.node.style.order = index;
    });
  });

  for (const [url, entry] of cards) if (!liveCards.has(url)) { entry.node.remove(); cards.delete(url); }
  for (const [site, section] of sections) if (!liveSites.has(site)) { section.node.remove(); sections.delete(site); }
  empty.textContent = query ? 'No matches.' : 'Nothing saved yet. Press Alt+S on a page.';
  empty.hidden = shown.size > 0;
  if (!empty.isConnected) $('#groups').append(empty);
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

const refreshKeys = () => showKeys(document.querySelector('#keys'));
addEventListener('focus', refreshKeys); // pick up changes made on Chrome's shortcuts page
refreshKeys();
