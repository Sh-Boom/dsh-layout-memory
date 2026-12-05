# dsh-layout-memory

A [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) client plugin that keeps your workspace layout the way you left it, and makes the Settings dialog fit your workflow.

默认情况下，DSH Web 界面的布局是临时状态：刷新/重启后侧边栏恢复默认、设置面板固定 800×800、设置菜单顺序固定。这个插件把这些都记下来并允许自定义。

## Features / 功能

### Sidebar memory / 侧边栏记忆

- Left sidebar width (264–420 px) and whether it was collapsed. 左栏宽度与折叠状态。
- Right panel width and whether it was open. 右栏宽度与打开/关闭状态。
- A space-squeezed right width is never recorded, so a narrow window cannot overwrite a wider remembered width.

### Resizable Settings dialog / 可调整大小的设置面板

- Drag the right edge, bottom edge, or bottom-right corner of the Settings dialog to resize it freely.
- The size and position are remembered for the next time you open Settings, and clamped to the current window so the dialog always stays fully visible (that is the adaptive part).
- Double-click the bottom-right corner to reset to the default size and centre position.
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
| `dsh.layout-memory.settings-window.v1` | Settings dialog size and position. |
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
| `client.js` | Client plugin: reads/writes the layout through `ctx.layout`, restores the right panel through `ctx.sidebarRight`, customizes the Settings dialog DOM (observe, resize handles, nav drag & drop). |
| `cordis.patch.yml` | Bundle patch inserting the `layout-memory` plugin row. |
| `locale/*.json` | Plugin title/description shown in the Plugins page. |
| `docs/DETAIL.md` | Longer detail document. |
| `icon.svg` | Plugin icon. |

Widths and panel state go through DSH's own layout actions (`layout.panels.setSidebar` / `setRightbar`, `sidebarRight.toggleExpanded`). The Settings dialog is customized by DOM: it is a portal dialog marked `data-shortcut-modal="settings"`, so the plugin attaches resize handles, saves the inline geometry, and re-orders the `<nav>` buttons while persisting section ids. No React internals are patched.

## Compatibility and limitations / 兼容性与限制

- Client-side only: no Host code, dependencies, or network access.
- The Settings customization relies on the dialog's stable `data-shortcut-modal="settings"` marker and its `nav > * > button` structure. A future DSH release that restructures the Settings shell may need a plugin update.
- The Settings navigation order is matched to section ids through the registered `settings.section` ledger; sections whose label cannot be matched are left in their natural position.
- Mobile/narrow layouts (<768 px) keep DSH's native behaviour for the Settings dialog.

## License

MIT
