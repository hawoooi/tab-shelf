import { createStore } from './lib/store.js';
import { filterItems, sectionsFor, FIELDS, groupNames, cleanGroup, parseImport, youtubeId } from './lib/items.js';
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

// Masonry: the grid has 1px rows, and each card spans its own height plus the gap.
// Cards are never moved in the page, so a playing video is not restarted.
const GAP = 12;
// Spans change on the next frame, which avoids the browser's resize-loop warning.
const fit = new ResizeObserver(entries => requestAnimationFrame(() => {
  for (const { target } of entries) {
    if (target.offsetHeight) target.style.gridRowEnd = `span ${target.offsetHeight + GAP}`;
  }
}));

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
  fit.observe(node);
  return { node, sync };
}

const stored = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const collapsed = new Set(stored('collapsed', []));
// The old two-way dropdown saved "view"; carry its choice over.
let groupBy = stored('groupBy', [localStorage.getItem('view') || 'site']).filter(f => f in FIELDS).slice(0, 2);

function renderGroupBy() {
  $('#fields').replaceChildren(...Object.entries(FIELDS).map(([field, label]) => {
    const level = groupBy.indexOf(field);
    const box = el('input', { type: 'checkbox', checked: level >= 0, disabled: level < 0 && groupBy.length >= 2 });
    box.onchange = () => {
      groupBy = box.checked ? [...groupBy, field] : groupBy.filter(f => f !== field);
      localStorage.setItem('groupBy', JSON.stringify(groupBy));
      renderGroupBy();
      render();
    };
    return el('label', {}, box, ` ${label}`, level >= 0 && el('small', { textContent: level ? ' (2nd)' : ' (1st)' }));
  }));
}

// Boards size themselves unless given a width in pixels. One card plus padding is the smallest.
const sizes = stored('sizes', {});
const MIN_WIDTH = 336;
const STEP = 312; // one more card across
let fullId = null;

function resize(id, width) {
  if (width) sizes[id] = Math.max(MIN_WIDTH, Math.round(width));
  else delete sizes[id];
  localStorage.setItem('sizes', JSON.stringify(sizes));
  render();
}

// Drag a board's right edge; double-click it to go back to automatic.
function dragHandle(id, node) {
  const handle = el('div', { className: 'resize', title: 'Drag to resize. Double-click for automatic.' });
  handle.onpointerdown = down => {
    if (down.button) return;
    down.preventDefault();
    handle.setPointerCapture(down.pointerId); // keeps the drag going over videos
    const from = node.offsetWidth;
    let width;
    handle.onpointermove = move => {
      width = Math.max(MIN_WIDTH, from + move.clientX - down.clientX);
      node.style.flex = `0 0 ${width}px`;
    };
    handle.onlostpointercapture = () => {
      handle.onpointermove = handle.onlostpointercapture = null;
      if (width) resize(id, width);
    };
  };
  handle.ondblclick = () => resize(id, 0);
  return handle;
}

function toggleFull(id) {
  fullId = fullId === id ? null : id;
  if (fullId) collapsed.delete(id);
  render();
}

function toggleSection(id) {
  if (fullId === id) fullId = null;
  if (!collapsed.delete(id)) {
    collapsed.add(id);
    // do not leave hidden audio playing
    if (sections.get(id)?.body.querySelector('iframe')) closePlayer();
  }
  localStorage.setItem('collapsed', JSON.stringify([...collapsed]));
  render();
}

function makeSection(id, data) {
  const toggle = el('button', { className: 'toggle' });
  const tools = data.kind === 'group' ? [
    el('button', { textContent: 'Rename', onclick: async () => {
      const name = askGroup(data.title);
      if (name && name !== data.title) await store.renameGroup(data.title, name);
    } }),
    el('button', { textContent: 'Delete group', onclick: async () => {
      if (confirm(`Delete the group "${data.title}"? Its links are kept.`)) await store.removeGroup(data.title);
    } }),
  ] : [];
  const body = el('div', { className: data.children ? 'nested' : 'cards' });
  const size = [
    el('button', { textContent: '−', title: 'Narrower', onclick: () => resize(id, node.offsetWidth - STEP) }),
    el('button', { textContent: '+', title: 'Wider', onclick: () => resize(id, node.offsetWidth + STEP) }),
    el('button', { textContent: 'Auto', title: 'Size automatically', className: 'auto', onclick: () => resize(id, 0) }),
  ];
  size.forEach(b => b.classList.add('size'));
  const full = el('button', { textContent: '⛶', title: 'Fullscreen (point at a board and press F; Esc to leave)', onclick: () => toggleFull(id) });
  const node = el('section', {}, el('div', { className: 'heading' }, el('h2', {}, toggle), ...tools, ...size, full), body);
  node.dataset.id = id;
  node.append(dragHandle(id, node));
  toggle.onclick = () => toggleSection(id);
  return { node, toggle, body };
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

// Neighbouring cards get different accent colours.
const COLORS = ['#5865f2', '#23a55a', '#f0b232', '#eb459e', '#00a8fc', '#f23f43', '#9b59b6'];

const cards = new Map(); // section path + url -> { key, node, sync }
const sections = new Map(); // section path -> { node, toggle, body }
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
  let color = 0;
  const chips = []; // the bar above the columns, in the same order

  const idOf = (path, data) => `${path}/${data.kind}:${data.title}`;
  // How many matching links a board is showing; collapsed parts do not count.
  const visible = (data, path) => {
    const id = idOf(path, data);
    if (!query && collapsed.has(id)) return 0;
    if (data.children) return data.children.reduce((sum, child) => sum + visible(child, id), 0);
    return data.items.filter(i => shown.has(i.url)).length;
  };
  let freed = false; // something is collapsed, so resized boards may stretch into its space

  const draw = (list, parent, path, outer) => list.forEach((data, position) => {
    const id = idOf(path, data);
    liveSections.add(id);
    let section = sections.get(id);
    if (!section) {
      section = makeSection(id, data);
      sections.set(id, section);
      parent.append(section.node);
    }
    const count = data.items.filter(i => shown.has(i.url)).length;
    const open = !!query || !collapsed.has(id); // searching opens everything
    section.toggle.textContent = `${open ? '▾' : '▸'} ${data.title} (${count})`;
    section.toggle.ariaExpanded = String(open);
    section.body.hidden = !open;
    section.node.hidden = count === 0;
    section.node.style.order = position;
    // A kept section can gain or lose sub-sections when Group by changes.
    section.body.className = data.children ? 'nested' : 'cards';
    section.node.classList.toggle('collapsed', !open);
    section.node.classList.toggle('full', id === fullId);
    const width = open && sizes[id];
    section.node.classList.toggle('sized', !!width);
    // Free space is shared by how many links each board is showing.
    const grow = visible(data, path);
    const strips = open && !!data.children && !grow; // every sub-board is collapsed
    section.node.classList.toggle('strips', strips);
    section.node.style.flex = !open || strips ? '0 0 auto'
      : width ? `${freed ? grow : 0} 0 ${width}px`
      : `${grow} 0 ${data.children ? 'auto' : `${MIN_WIDTH}px`}`;
    // Sub-sections keep their parent's tint, so they read as part of it.
    const tint = outer ?? COLORS[position % COLORS.length];
    section.node.style.setProperty('--tint', tint);
    if (count) {
      const chip = el('button', {
        textContent: `${open ? '▾' : '▸'} ${outer ? '› ' : ''}${data.title} (${count})`,
        ariaExpanded: String(open),
        onclick: () => toggleSection(id),
      });
      chip.style.setProperty('--tint', tint);
      chips.push(chip);
    }

    if (data.children) {
      draw(data.children, section.body, id, tint);
      return;
    }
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
        section.body.append(entry.node);
      }
      entry.sync(item, groups);
      entry.node.hidden = !shown.has(item.url);
      entry.node.style.order = index;
      if (open && shown.has(item.url)) entry.node.style.borderLeftColor = COLORS[color++ % COLORS.length];
    });
  });
  const tree = sectionsFor(all, groupBy);
  const anyCollapsed = (list, path) => list.some(d => collapsed.has(idOf(path, d)) || (d.children && anyCollapsed(d.children, idOf(path, d))));
  freed = !query && anyCollapsed(tree, '');
  draw(tree, $('#groups'), '');
  if (!liveSections.has(fullId)) fullId = null;
  $('#hud').replaceChildren(...chips);

  for (const [id, entry] of cards) if (!liveCards.has(id)) { entry.node.remove(); cards.delete(id); }
  for (const [id, section] of sections) if (!liveSections.has(id)) { section.node.remove(); sections.delete(id); }
  empty.textContent = query ? 'No matches.' : 'Nothing saved yet. Press Alt+S on a page.';
  empty.hidden = shown.size > 0;
  if (!empty.isConnected) $('#groups').append(empty);
  renderSlots(slots, groups);
  await showKeys($('#keys'), slots);
}

renderGroupBy();
addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.target.closest('input, select, textarea')) return;
  if (event.key === 'Escape' && fullId) toggleFull(fullId);
  if (event.key.toLowerCase() === 'f' && !event.repeat) {
    // The innermost board under the pointer; F again leaves fullscreen.
    const id = fullId ?? [...document.querySelectorAll('section:hover')].pop()?.dataset.id;
    if (id) toggleFull(id);
  }
});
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
