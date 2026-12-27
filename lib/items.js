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
