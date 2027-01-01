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
Star a link with ☆. Give it a group from the dropdown on its card, and tick **Group** under **Group by**. Under **Section keys**, choose where keys 1-4 save, then assign shortcuts with **Change keys**. On an already saved page a section key moves or stars it and closes the tab.

## Grouping
**Group by** in the library nests up to two of Group, Website, Date saved and Type; the first one ticked is the outer level. Sections sit side by side and each column scrolls on its own. Click a heading, or its button in the bar above, to collapse it. Boards size themselves to fill the window. Drag a board's right edge, or use **+** and **−**, to set its width; **Auto** or a double-click on the edge resets it. **⛶**, or **F** while pointing at a board, fills the window with it; **Esc** leaves.

## Permissions
The YouTube player needs access to `youtube-nocookie.com` to send it a Referer header. No other site access.

## Your data
The list stays in this browser profile. Removing the extension erases it, so use **Export** in the library now and then. Thumbnails load from the original sites.

## Tests
`npm test`
