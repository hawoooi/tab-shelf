import { createStore } from './lib/store.js';
import { filterItems } from './lib/items.js';
import { el } from './lib/dom.js';
import { showKeys } from './lib/keys.js';

const store = createStore(chrome.storage.local);
const search = document.querySelector('#search');
const list = document.querySelector('#list');

async function render() {
  const items = filterItems(await store.list(), search.value);
  items.sort((a, b) => !!b.favorite - !!a.favorite); // favorites first
  list.replaceChildren(...items.map(item => el('li', {},
    el('button', { textContent: item.favorite ? '★' : '☆', title: 'Favorite', ariaPressed: String(!!item.favorite), onclick: () => store.update(item.url, { favorite: !item.favorite }) }),
    el('button', { className: 'open', title: item.url, onclick: () => chrome.tabs.create({ url: item.url }) },
      el('strong', { textContent: item.title }), el('small', { textContent: item.site })),
    el('button', { textContent: '×', title: 'Remove', onclick: () => store.remove(item.url) }),
  )));
  if (!items.length) list.append(el('li', { textContent: search.value ? 'No matches.' : 'Nothing saved yet.' }));
}

search.addEventListener('input', render);
document.querySelector('#library').addEventListener('click',
  () => chrome.tabs.create({ url: chrome.runtime.getURL('library.html') }));
chrome.storage.onChanged.addListener(render);
render();

const refreshKeys = async () => showKeys(document.querySelector('#keys'), await store.slots());
addEventListener('focus', refreshKeys); // pick up changes made on Chrome's shortcuts page
refreshKeys();
