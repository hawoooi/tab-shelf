# Tab Shelf: short design

"Tab Shelf" is a working name.

## Intent
A free, open-source Chrome extension for closing tabs into a watch-later library,
so they stop using memory. OneTab was rejected because it is not open source.

## What it does
- **Popup** (hotkey or toolbar icon): the saved items, newest first, with search.
- **Save hotkey:** saves the current page and closes the tab. On a page that is
  already saved, it removes the item and leaves the tab open.
- **Library hotkey:** opens a full page with items grouped by website. Each item is
  a Discord-style card: site, title, description, thumbnail, and a play button for
  YouTube. Cards can be opened or deleted.

## Not doing
Embedding live websites, sync, accounts, a server, or any third-party preview service.

## Approaches for card details
1. **Read from the open page at save time (chosen).** No server, no all-sites access.
2. Fetch later from the link. Works for pasted links, needs all-sites access,
   and gives poor previews for login-only pages.
3. Online preview service. Less code, but sends every saved link to someone else.

## My calls (change any)
- Manifest V3, plain HTML/CSS/JavaScript, no build step, MIT license.
- Default keys: Alt+Q popup, Alt+S save/remove, Alt+L library. They can be changed
  at chrome://extensions/shortcuts.
- Stored locally in the browser profile. Thumbnails are kept as links, not copies,
  so one can disappear if the site removes it.
- Export and import of the list as a file, because removing the extension erases it.
- A tab is closed only after the save succeeds. If it is the last tab in the window,
  a new tab opens first so the window stays.
- Pages that block extensions are saved with title and address only. Internal
  `chrome://` pages are not saved.
- Installed with "Load unpacked". Publishing to the Web Store is out of scope.

## To test early
YouTube's player may refuse to play inside an extension page. If there is no clean
fix, the play button opens the video in a tab.

## Added: favorites, groups, section keys (approved)
- A star on every link; starred links also show in a Favorites section at the top.
- One group per link. Library switches between By website and By group.
- Groups can be renamed or deleted; deleting keeps the links. Export/import keeps both.
- Four section keys. Each saves the page into a chosen group or Favorites and closes it.
  On an already saved page it moves or stars it and leaves the tab open.
  Keys are assigned on Chrome's shortcuts page (none by default).
- Alternative not taken: tags (several per link).
