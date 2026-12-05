# dsh-layout-memory

A [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) client plugin that keeps your workspace layout the way you left it, and makes the Settings dialog fit your screen.

默认情况下，DSH Web 界面的布局是临时状态：刷新/重启后侧边栏恢复默认、设置面板固定尺寸、设置菜单顺序固定。这个插件把这些都记下来并允许自定义。

## Features / 功能

### Sidebar memory / 侧边栏记忆

- Left sidebar width (264–420 px) and whether it was collapsed. 左栏宽度与折叠状态。
- Right panel width and whether it was open. 右栏宽度与打开/关闭状态。
- A space-squeezed right width is never recorded, so a narrow window cannot overwrite a wider remembered width.

### Settings dialog / 设置面板

- **Resizable**: drag the right edge, bottom edge, or bottom-right corner.
- **Movable**: drag the dialog by its title/header strip to place it anywhere on screen.
- **Responsive content**: the dialog's grid columns and rows are flexible, so enlarging the dialog shows *more* content instead of scaling it; the settings pages' fixed content widths are released so they use the available width. Shrinking reflows/scrolls the same way.
- **Adaptive defaults**: double-click the bottom-right corner to reset to a screen-adaptive default size (about half the window width and 70% of its height, capped) centred on screen, and forget the saved geometry.
- **Adaptive clamping**: the dialog is always clamped into the current window, and the remembered size comes back when the window grows again.
- **No text selection in the UI**: text selection is disabled for the whole Settings dialog, while input/textarea/contenteditable fields stay selectable. Dragging handles, moving the dialog, or reordering the navigation therefore never highlights text, and nothing has to be restored afterwards.
- Below 768 px viewport width the dialog keeps DSH's native full-screen mobile layout.

### Reorder Settings navigation / 设置菜单拖动排序

- Drag the left navigation items of Settings up or down to reorder them.
- The order is remembered across reloads; newly registered settings sections are appended after the ones you arranged.
- Dragging is limited to the vertical desktop navigation (mobile horizontal strip keeps its native behaviour).

## State / 存储

All state is per client in `localStorage`:

| Key | Content |
|---|---|
| `dsh.layout-memory.v1` | Sidebar widths, left collapsed state, right panel open state. |
| `dsh.layout-memory.settings-window.v1` | Settings dialog geometry `{w,h,left,top}` in screen pixels. |
| `dsh.layout-memory.settings-nav.v1` | Settings navigation order (section ids). |

Nothing is sent to the Host and no network access is used.

## Install / 安装

Requires a DeepSeek Harness installation with a profile (Desktop or `dsh web`), DSH 0.2.x. Built and verified against `0.2.2-rc.3` and `0.2.2-rc.5` on the Windows Desktop app.

### Through the agent (recommended)

Ask your DSH agent:

> Install the DSH plugin from `https://github.com/Sh-Boom/dsh-layout-memory`

The agent runs `plugin_manager` `install_bundle` with that URL as the target. Restart DSH when the result asks for it.

### Manually into a profile

1. Copy this repository folder to `<profile-dir>/local-plugins/dsh-layout-memory`.
2. Link it into the profile's `node_modules` (`<profile-dir>/node_modules/dsh-layout-memory` → the folder above).
3. Add to `<profile-dir>/package.json`:
   - `"dependencies": { "dsh-layout-memory": "file:./local-plugins/dsh-layout-memory" }`
   - `"dsh": { "profile": { "bundles": [ ..., "dsh-layout-memory" ] } }`
4. Restart DSH (or let HMR pick up the profile change).

## Uninstall / 卸载

Remove the bundle name from `dsh.profile.bundles`, remove the dependency, delete the copied package and the `node_modules` link, then restart DSH. The three `localStorage` keys above can be cleared to forget the saved layout.

## How it works / 实现

| File | Role |
|---|---|
| `index.js` | Empty Host half; the Client module owns everything. |
| `client.js` | Client plugin: layout memory for sidebars, Settings dialog resize/move/responsive content, Settings nav drag & drop. |
| `cordis.patch.yml` | Bundle patch inserting the `layout-memory` plugin row. |
| `locale/*.json` | Plugin title/description shown in the Plugins page. |
| `docs/DETAIL.md` | Longer detail document. |
| `icon.svg` | Plugin icon. |

Sidebar widths and panel state go through DSH's own layout actions (`layout.panels.setSidebar` / `setRightbar`, `sidebarRight.toggleExpanded`). The Settings dialog is customized by DOM: it is a portal dialog marked `data-shortcut-modal="settings"`, so the plugin positions it fixed, adds resize handles, drags it from the title strip, releases the content pages' fixed widths with a small stylesheet, and re-orders the `<nav>` buttons while persisting section ids. No React internals are patched and nothing is scaled.

## Compatibility and limitations / 兼容性与限制

- Client-side only: no Host code, dependencies, or network access.
- The Settings customization relies on the dialog's stable `data-shortcut-modal="settings"` marker and its grid children. A future DSH release that restructures the Settings shell may need a plugin update.
- Text selection is disabled for the Settings dialog as a whole (form fields excepted); that is intentional for UI comfort.
- The Settings navigation order is matched to section ids through the registered `settings.section` ledger; sections whose label cannot be matched are left in their natural position.
- Mobile/narrow layouts (<768 px) keep DSH's native behaviour for the Settings dialog.

## License

MIT
