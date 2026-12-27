// Injected into web pages, so it must not use anything outside its own body.
export function extractMeta(doc = document) {
  const attr = (sel, name = 'content') => doc.querySelector(sel)?.getAttribute(name)?.trim() || '';
  const og = prop => attr(`meta[property="og:${prop}"]`);
  const { href, hostname, pathname, searchParams } = new URL(doc.location.href);

  let title = og('title') || doc.title || href;
  let site = og('site_name') || hostname.replace(/^www\./, '');
  let description = og('description') || attr('meta[name="description"]');
  let image = og('image');

  const id = /(^|\.)youtube\.com$/.test(hostname) &&
    (pathname === '/watch' ? searchParams.get('v') : pathname.match(/^\/shorts\/([^/]+)/)?.[1]);
  if (id) {
    // YouTube does not update its meta tags when you click to another video.
    title = doc.title.replace(/^\(\d+\)\s*/, '').replace(/ - YouTube$/, '') || title;
    site = 'YouTube';
    if (!og('url').includes(id)) description = '';
    image = `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
  }

  if (image) {
    try { image = new URL(image, href).href; } catch { image = ''; }
    if (!/^https?:/.test(image)) image = '';
  }
  return { title: title.slice(0, 300), site, description: description.slice(0, 300), image };
}
