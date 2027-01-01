const YT_HOSTS = ['www.youtube.com', 'youtube.com', 'm.youtube.com'];

const parse = url => { try { return new URL(url); } catch { return null; } };

export function youtubeId(url) {
  const u = parse(url);
  if (!u) return null;
  let id = null;
  if (u.hostname === 'youtu.be') id = u.pathname.slice(1);
  else if (YT_HOSTS.includes(u.hostname)) {
    id = u.pathname === '/watch' ? u.searchParams.get('v') : u.pathname.match(/^\/shorts\/([^/]+)/)?.[1];
  }
  return /^[\w-]{11}$/.test(id ?? '') ? id : null;
}

export function normalizeUrl(url) {
  const id = youtubeId(url);
  if (id) return `https://www.youtube.com/watch?v=${id}`;
  const u = parse(url);
  if (!u) return url;
  return u.href; // keep #...: many sites use it for separate pages
}

export const isSavable = url => ['http:', 'https:', 'file:'].includes(parse(url)?.protocol);

const isWeb = url => ['http:', 'https:'].includes(parse(url)?.protocol);
const text = v => (typeof v === 'string' ? v : '');

export const cleanGroup = name => text(name).trim().slice(0, 50);

export function parseImport(json) {
  const data = JSON.parse(json);
  if (!Array.isArray(data)) throw new Error('Not a Tab Shelf export');
  return data.filter(e => isSavable(e?.url)).map(e => {
    const url = normalizeUrl(e.url);
    return {
      url,
      title: text(e.title) || url,
      site: text(e.site) || new URL(url).hostname || 'files',
      description: text(e.description),
      image: isWeb(e.image) ? e.image : '',
      savedAt: Number.isFinite(e.savedAt) ? e.savedAt : 0,
      ...(cleanGroup(e.group) && { group: cleanGroup(e.group) }),
      ...(e.favorite === true && { favorite: true }),
    };
  });
}

export function filterItems(items, query) {
  const q = query.trim().toLowerCase();
  return items.filter(i => [i.title, i.site, i.url].some(v => v?.toLowerCase().includes(q)));
}

export function groupBySite(items) {
  const groups = new Map();
  for (const item of [...items].sort((a, b) => b.savedAt - a.savedAt)) {
    const host = parse(item.url)?.hostname.replace(/^www\./, '') || 'files';
    if (!groups.has(host)) groups.set(host, []);
    groups.get(host).push(item);
  }
  return [...groups];
}

export const groupNames = (items, slots = {}) =>
  [...new Set([...items, ...Object.values(slots)].map(x => x.group).filter(Boolean))].sort((a, b) => a.localeCompare(b));

const DAY = 864e5;
const dayStart = time => new Date(time).setHours(0, 0, 0, 0);

function dateBucket(savedAt, now) {
  const days = Math.round((dayStart(now) - dayStart(savedAt)) / DAY);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'Last 7 days';
  return days < 30 ? 'Last 30 days' : 'Older';
}

const section = (kind, title, items) => ({ kind, title, items });

// Each splitter takes links sorted newest first, so date buckets come out in order.
const byKey = (kind, items, key) => {
  const found = new Map();
  for (const item of items) {
    const title = key(item);
    if (!found.has(title)) found.set(title, []);
    found.get(title).push(item);
  }
  return [...found].map(([title, list]) => section(kind, title, list));
};

const SPLIT = {
  group: items => [
    ...groupNames(items).map(name => section('group', name, items.filter(i => i.group === name))),
    section('ungrouped', 'Ungrouped', items.filter(i => !i.group)),
  ],
  site: items => groupBySite(items).map(([site, list]) => section('site', site, list)),
  date: (items, now) => byKey('date', items, i => dateBucket(i.savedAt, now)),
  type: items => [
    section('type', 'Videos', items.filter(i => youtubeId(i.url))),
    section('type', 'Pages', items.filter(i => !youtubeId(i.url))),
  ],
};

export const FIELDS = { group: 'Group', site: 'Website', date: 'Date saved', type: 'Type' };

// fields is the chosen "Group by" list, outer level first.
export function sectionsFor(items, fields, now = Date.now()) {
  const newest = [...items].sort((a, b) => b.savedAt - a.savedAt);
  const nest = (list, [field, ...rest]) => SPLIT[field](list, now)
    .filter(s => s.items.length)
    .map(s => (rest.length ? { ...s, children: nest(s.items, rest) } : s));
  const body = fields.length ? nest(newest, fields) : [section('all', 'All saved', newest)];
  return [section('favorites', 'Favorites', newest.filter(i => i.favorite)), ...body].filter(s => s.items.length);
}
