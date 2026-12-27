# Tab Shelf

Shelve tabs into a watch-later library and close them. MIT licensed.

## Install
1. Open `chrome://extensions` in the Chrome profile you use.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and pick this folder.

## Keys
| Key | Action |
|-----|--------|
| Alt+S | Save this page and close it. On a saved page, remove it. |
| Alt+Q | Popup |
| Alt+L | Library |

The popup and library show your current keys. **Change keys** opens `chrome://extensions/shortcuts`. Pinned tabs are saved but not closed.

## Favorites, groups and section keys
Star a link with ☆. Give it a group from the dropdown on its card, and switch the library to **By group**. Under **Section keys**, choose where keys 1-4 save, then assign shortcuts with **Change keys**. On an already saved page a section key moves or stars it and leaves the tab open.

## Permissions
The YouTube player needs access to `youtube-nocookie.com` to send it a Referer header. No other site access.

## Your data
The list stays in this browser profile. Removing the extension erases it, so use **Export** in the library now and then. Thumbnails load from the original sites.

## Tests
`npm test`
