import { el } from './dom.js';

const LABELS = { _execute_action: 'Open popup', 'toggle-save': 'Save or remove page', 'open-library': 'Open library' };

export const SLOTS = [1, 2, 3, 4];
export const targetName = target => (target?.favorite ? 'Favorites' : target?.group);

export function keyRows(commands, slots = {}) {
  const shortcut = name => commands.find(c => c.name === name)?.shortcut || 'Not set';
  return [
    ...Object.entries(LABELS).map(([name, label]) => ({ label, shortcut: shortcut(name) })),
    ...SLOTS.filter(n => slots[n]).map(n => ({ label: `Save to ${targetName(slots[n])}`, shortcut: shortcut(`save-slot-${n}`) })),
  ];
}

// Only Chrome's own page can change extension shortcuts, so link to it.
export async function showKeys(box, slots) {
  const rows = keyRows(await chrome.commands.getAll(), slots);
  box.replaceChildren(
    ...rows.map(row => el('span', { className: 'key' }, el('kbd', { textContent: row.shortcut }), ` ${row.label}`)),
    el('button', { textContent: 'Change keys', onclick: () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }) }),
  );
}
