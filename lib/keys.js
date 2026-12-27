import { el } from './dom.js';

const LABELS = { _execute_action: 'Open popup', 'toggle-save': 'Save or remove page', 'open-library': 'Open library' };

export const keyRows = commands => Object.entries(LABELS).map(([name, label]) => ({
  label,
  shortcut: commands.find(c => c.name === name)?.shortcut || 'Not set',
}));

// Only Chrome's own page can change extension shortcuts, so link to it.
export async function showKeys(box) {
  const rows = keyRows(await chrome.commands.getAll());
  box.replaceChildren(
    ...rows.map(row => el('span', { className: 'key' }, el('kbd', { textContent: row.shortcut }), ` ${row.label}`)),
    el('button', { textContent: 'Change keys', onclick: () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }) }),
  );
}
