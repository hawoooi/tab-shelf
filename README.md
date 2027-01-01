# Tab Shelf

A watch-later shelf for your tabs. Press **Alt+S** to save the page you are on and close it, then come back to it in a visual library. A Chrome extension with no account, no server and no dependencies. MIT licensed.

![The library, with one board per group](docs/screenshots/board.png)

## Features
- **One key to save and close.** Alt+S again on a saved page removes it.
- **A card for every link** with its title, description and thumbnail. YouTube videos play inside the library.
- **Boards side by side**, each scrolling on its own, with cards packed Pinterest-style.
- **Group by** group, website, date saved or type, up to two levels deep.
- **Make room:** collapse a board, drag its edge to resize it, or fill the window with it.
- **Favorites, groups and section keys** that save straight into a group.
- **Search, export and import.**

| Two-level grouping | Fullscreen board |
|---|---|
| ![Grouped by group, then website](docs/screenshots/group-by.png) | ![One board filling the window](docs/screenshots/fullscreen.png) |

<img src="docs/screenshots/popup.png" alt="The toolbar popup" width="320">

## Install
1. Download this repository (**Code → Download ZIP**, then unzip) or `git clone` it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the folder.

To update, replace the files or `git pull`, then click **Reload** on the extension.

## Keys
| Key | Action |
|-----|--------|
| Alt+S | Save this page and close it. On a saved page, remove it. |
| Alt+Q | Popup |
| Alt+L | Library |
| F | In the library, fill the window with the board under the pointer |
| Esc | Leave fullscreen |

Change the Alt shortcuts with **Change keys** in the popup or library, which opens `chrome://extensions/shortcuts`. Pinned tabs are saved but not closed.

## Groups and section keys
Star a link with ☆. Give it a group from the dropdown on its card.

Under **Section keys**, choose a group or Favorites for keys 1-4, then give them shortcuts with **Change keys** (none are set by default). A section key saves the page there and closes the tab. On an already saved page it moves or stars the link and closes the tab.

## Arranging the library
- **Group by** nests up to two of Group, Website, Date saved and Type. The first one ticked is the outer level.
- Click a heading, or its button in the bar above the boards, to collapse it.
- Boards size themselves to fill the window. Drag a board's right edge, or use **−** and **+**, to set a width. **Auto**, or a double-click on the edge, resets it.
- **⛶** fills the window with a board.

## Permissions
| Permission | Why |
|---|---|
| `activeTab`, `scripting` | Read the title, description and thumbnail address of the page you save, only when you press a save key |
| `storage` | Keep your list |
| `declarativeNetRequestWithHostAccess`, `youtube-nocookie.com` | Send the embedded YouTube player a Referer header, which it needs in order to play |

## Your data
The list stays in this browser profile and is not sent anywhere. Removing the extension erases it, so use **Export** now and then. The library loads thumbnails from the original sites, and playing a video connects to YouTube.

## Development
Plain JavaScript with no build step. Run the tests with `npm test` (Node 18 or newer).
