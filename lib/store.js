const KEY = 'items';

export function createStore(area) {
  let queue = Promise.resolve();
  const list = async () => (await area.get(KEY))[KEY] ?? [];
  const slots = async () => (await area.get('slots')).slots ?? {};
  // Writes run one after another so quick saves do not overwrite each other.
  const inTurn = work => {
    const next = queue.then(work);
    queue = next.catch(() => {});
    return next;
  };
  const change = fn => inTurn(async () => area.set({ [KEY]: fn(await list()) }));
  // Renaming or deleting a group touches links and section keys together.
  const regroup = (from, to) => inTurn(async () => {
    const items = (await list()).map(i => (i.group === from ? { ...i, group: to } : i));
    const keys = Object.entries(await slots())
      .map(([n, t]) => [n, t.group === from ? { group: to } : t])
      .filter(([, t]) => t.group !== '');
    await area.set({ [KEY]: items, slots: Object.fromEntries(keys) });
  });
  const without = (items, url) => items.filter(i => i.url !== url);

  return {
    list,
    has: async url => (await list()).some(i => i.url === url),
    slots,
    setSlot: (n, target) => inTurn(async () => {
      const all = await slots();
      if (target) all[n] = target; else delete all[n];
      await area.set({ slots: all });
    }),
    add: item => change(items => [item, ...without(items, item.url)]),
    update: (url, patch) => change(items => items.map(i => (i.url === url ? { ...i, ...patch } : i))),
    remove: url => change(items => without(items, url)),
    renameGroup: (from, to) => regroup(from, to),
    removeGroup: name => regroup(name, ''),
    merge: incoming => change(items => {
      const byUrl = new Map([...incoming, ...items].map(i => [i.url, i]));
      return [...byUrl.values()].sort((a, b) => b.savedAt - a.savedAt);
    }),
  };
}
