import { createStore } from './lib/store.js';
import { toggleSave, saveToSlot } from './lib/save.js';

const store = createStore(chrome.storage.local);
const BADGES = { saved: '+', removed: '−', skipped: '!', moved: '→' };

function flash(text) {
  chrome.action.setBadgeText({ text });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 1500);
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command === 'open-library') {
    chrome.tabs.create({ url: chrome.runtime.getURL('library.html') });
    return;
  }
  const slot = command.match(/^save-slot-(\d)$/)?.[1];
  if (command !== 'toggle-save' && !slot) return;
  try {
    const active = tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    const deps = { store, chrome };
    const result = slot ? await saveToSlot(active, (await store.slots())[slot], deps) : await toggleSave(active, deps);
    flash(BADGES[result]);
  } catch (error) {
    console.error(error);
    flash('!');
  }
});
