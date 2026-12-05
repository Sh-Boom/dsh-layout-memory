# Layout memory

The Web GUI's layout state is transient: a reload restores the default left sidebar width, hides the right panel, forgets dragged widths, always opens Settings at 800×800, and fixes the Settings navigation order. This plugin keeps those choices.

## What it does

### Sidebars

- Left sidebar width (264–420 px) and whether it was collapsed (`0`).
- Right sidebar width preference, re-applied when the panel is open with enough room.
- Whether the right panel was open or closed.

### Settings dialog

- Adds resize handles (right edge, bottom edge, bottom-right corner) to the Settings dialog.
- Remembers the dialog size and position; positions are clamped to the current window so the dialog stays fully visible, and the stored size returns when the window grows again.
- Double-clicking the bottom-right corner resets to the default 800×800 centred layout.
- Below 768 px the native full-screen mobile layout is left untouched.

### Settings navigation order

- Drag any Settings navigation row up or down to reorder it.
- The order is saved by section id and re-applied every time the dialog opens or the navigation re-renders.
- A click that ends a drag is swallowed so dragging never switches sections.

## Storage

- `dsh.layout-memory.v1` — sidebar layout (left width/collapse, right width/open).
- `dsh.layout-memory.settings-window.v1` — Settings dialog `{w,h,left,top}`.
- `dsh.layout-memory.settings-nav.v1` — ordered settings section ids.

## Limitations

- The Settings customization targets the dialog marked `data-shortcut-modal="settings"` and its navigation button structure. A DSH release that changes that structure may need an update.
- The navigation order is matched by the `settings.section` ledger; a section whose label cannot be matched stays in its natural position.
- Right panel width is never recorded while the column is squeezed by available space, so a narrow window cannot overwrite a wider remembered width.
- Layout state is per client profile (the desktop app's browser storage).
