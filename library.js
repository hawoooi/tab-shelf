import { createStore } from './lib/store.js';
import { filterItems, sectionsFor, groupNames, cleanGroup, parseImport, youtubeId } from './lib/items.js';
import { el } from './lib/dom.js';
import { showKeys, SLOTS, targetName } from './lib/keys.js';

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

const NEW = '+new';
const askGroup = (current = '') => cleanGroup(prompt('Group name', current));

// Fills a dropdown with the groups, leaving out the rebuild when nothing changed.
function options(select, first, groups, value) {
  const list = [...first, ...groups.map(g => [`g:${g}`, g]), [NEW, 'New group…']];
  const key = JSON.stringify(list);
  if (select.dataset.key !== key) {
    select.replaceChildren(...list.map(([v, label]) => el('option', { value: v, textContent: label })));
    select.dataset.key = key;
  }
  select.value = value;
}

function card(item) {
  const star = el('button', { title: 'Favorite' });
  const select = el('select', { ariaLabel: 'Group' });
  const node = el('article', {},
    el('small', { textContent: item.site }),
    el('button', { className: 'link', textContent: item.title, title: item.url, onclick: () => chrome.tabs.create({ url: item.url }) }),
    item.description && el('p', { textContent: item.description }),
    media(item),
    el('div', { className: 'actions' }, star, select, el('button', { textContent: 'Remove', onclick: () => store.remove(item.url) })),
  );
  // Star and group are updated in place so a playing video is not restarted.
  const sync = (current, groups) => {
    star.textContent = current.favorite ? '★' : '☆';
    star.ariaPressed = String(!!current.favorite);
    star.onclick = () => store.update(current.url, { favorite: !current.favorite });
    options(select, [['', 'No group']], groups, current.group ? `g:${current.group}` : '');
    select.onchange = async () => {
      const name = select.value === NEW ? askGroup() : select.value.slice(2);
      if (select.value === NEW && !name) return render();
      await store.update(current.url, { group: name });
    };
  };
  return { node, sync };
}

function heading(section) {
  const title = el('h2');
  const tools = section.kind === 'group' && [
    el('button', { textContent: 'Rename', onclick: async () => {
      const name = askGroup(section.title);
      if (name && name !== section.title) await store.renameGroup(section.title, name);
    } }),
    el('button', { textContent: 'Delete group', onclick: async () => {
      if (confirm(`Delete the group "${section.title}"? Its links are kept.`)) await store.removeGroup(section.title);
    } }),
  ];
  return { title, row: el('div', { className: 'heading' }, title, ...(tools || [])) };
}

function renderSlots(slots, groups) {
  const rows = $('#slots');
  if (!rows.children.length) {
    rows.append(...SLOTS.map(n => el('label', { className: 'slot' }, `Key ${n} saves to `, el('select', { id: `slot-${n}` }))));
  }
  for (const n of SLOTS) {
    const select = $(`#slot-${n}`);
    const target = slots[n];
    options(select, [['', 'Nothing'], ['fav', 'Favorites']], groups, target ? (target.favorite ? 'fav' : `g:${targetName(target)}`) : '');
    select.onchange = async () => {
      let { value } = select;
      if (value === NEW) {
        const name = askGroup();
        value = name ? `g:${name}` : '';
      }
      await store.setSlot(n, value === 'fav' ? { favorite: true } : value ? { group: value.slice(2) } : null);
    };
  }
}

const cards = new Map(); // section + url -> { key, node, sync }
const sections = new Map(); // section -> { node, title, grid }
const empty = el('p');

// Order is set with CSS: moving an iframe in the page would reload it.
async function render() {
  const all = await store.list();
  const slots = await store.slots();
  const groups = groupNames(all, slots);
  const query = $('#search').value;
  const shown = new Set(filterItems(all, query).map(i => i.url));
  const liveCards = new Set();
  const liveSections = new Set();

  sectionsFor(all, $('#view').value).forEach((data, position) => {
    const id = `${data.kind}:${data.title}`;
    liveSections.add(id);
    let section = sections.get(id);
    if (!section) {
      const { title, row } = heading(data);
      const grid = el('div', { className: 'cards' });
      section = { node: el('section', {}, row, grid), title, grid };
      sections.set(id, section);
      $('#groups').append(section.node);
    }
    const count = data.items.filter(i => shown.has(i.url)).length;
    section.title.textContent = `${data.title} (${count})`;
    section.node.hidden = count === 0;
    section.node.style.order = position;

    data.items.forEach((item, index) => {
      const cardId = `${id}\n${item.url}`;
      liveCards.add(cardId);
      const { favorite, group, ...content } = item;
      const key = JSON.stringify(content);
      let entry = cards.get(cardId);
      if (entry?.key !== key) {
        entry?.node.remove();
        entry = { key, ...card(item) };
        cards.set(cardId, entry);
        section.grid.append(entry.node);
      }
      entry.sync(item, groups);
      entry.node.hidden = !shown.has(item.url);
      entry.node.style.order = index;
    });
  });

  for (const [id, entry] of cards) if (!liveCards.has(id)) { entry.node.remove(); cards.delete(id); }
  for (const [id, section] of sections) if (!liveSections.has(id)) { section.node.remove(); sections.delete(id); }
  empty.textContent = query ? 'No matches.' : 'Nothing saved yet. Press Alt+S on a page.';
  empty.hidden = shown.size > 0;
  if (!empty.isConnected) $('#groups').append(empty);
  renderSlots(slots, groups);
  await showKeys($('#keys'), slots);
}

$('#view').value = localStorage.getItem('view') || 'site';
$('#view').addEventListener('change', () => { localStorage.setItem('view', $('#view').value); render(); });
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
addEventListener('focus', render); // pick up key changes made on Chrome's shortcuts page
