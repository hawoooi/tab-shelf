import test from 'node:test';
import assert from 'node:assert/strict';
import { keyRows } from '../lib/keys.js';

test('lists all three keys in order, marking unset ones', () => {
  assert.deepEqual(keyRows([
    { name: 'open-library', shortcut: 'Alt+L' },
    { name: '_execute_action', shortcut: 'Alt+Q' },
    { name: 'toggle-save', shortcut: '' },
  ]), [
    { label: 'Open popup', shortcut: 'Alt+Q' },
    { label: 'Save or remove page', shortcut: 'Not set' },
    { label: 'Open library', shortcut: 'Alt+L' },
  ]);
});
