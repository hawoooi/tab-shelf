const KEY = 'items';

export function createStore(area) {
  let queue = Promise.resolve();
  const list = async () => (await area.get(KEY))[KEY] ?? [];
  // Writes run one after another so quick saves do not overwrite each other.
  const update = change => {
    const next = queue.then(async () => area.set({ [KEY]: change(await list()) }));
    queue = next.catch(() => {});
    return next;
  };
  const without = (items, url) => items.filter(i => i.url !== url);

  return {
    list,
    has: async url => (await list()).some(i => i.url === url),
    add: item => update(items => [item, ...without(items, item.url)]),
    remove: url => update(items => without(items, url)),
    merge: incoming => update(items => {
      const byUrl = new Map([...incoming, ...items].map(i => [i.url, i]));
      return [...byUrl.values()].sort((a, b) => b.savedAt - a.savedAt);
    }),
  };
}
