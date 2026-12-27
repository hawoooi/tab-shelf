import { createStore } from './lib/store.js';
import { toggleSave } from './lib/save.js';

const store = createStore(chrome.storage.local);
const BADGES = { saved: '+', removed: '−', skipped: '!' };

function flash(text) {
  chrome.action.setBadgeText({ text });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 1500);
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command === 'open-library') {
    chrome.tabs.create({ url: chrome.runtime.getURL('library.html') });
    return;
  }
  if (command !== 'toggle-save') return;
  try {
    const active = tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    flash(BADGES[await toggleSave(active, { store, chrome })]);
  } catch (error) {
    console.error(error);
    flash('!');
  }
});
