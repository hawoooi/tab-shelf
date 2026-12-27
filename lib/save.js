import { isSavable, normalizeUrl } from './items.js';
import { extractMeta } from './capture.js';

export async function toggleSave(tab, { store, chrome }) {
  if (!tab?.url || !isSavable(tab.url)) return 'skipped';
  const url = normalizeUrl(tab.url);
  if (await store.has(url)) {
    await store.remove(url);
    return 'removed';
  }

  let meta = {};
  try {
    const [injection] = await Promise.race([
      chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractMeta, injectImmediately: true }),
      new Promise((_, reject) => setTimeout(reject, 1000, new Error('page too slow'))),
    ]);
    meta = injection?.result ?? {};
  } catch { /* some pages block extensions: keep title and address only */ }

  await store.add({
    url,
    title: meta.title || tab.title || url,
    site: meta.site || new URL(url).hostname.replace(/^www\./, ''),
    description: meta.description || '',
    image: meta.image || '',
    savedAt: Date.now(),
  });

  if (!tab.pinned) {
    const open = await chrome.tabs.query({ windowId: tab.windowId });
    if (open.length === 1) await chrome.tabs.create({ windowId: tab.windowId });
    await chrome.tabs.remove(tab.id);
  }
  return 'saved';
}
