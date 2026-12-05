# Layout memory

The Web GUI's layout state is transient: a reload restores the default left sidebar width, hides the right panel, forgets dragged widths, always opens Settings at a fixed size, and fixes the Settings navigation order. This plugin keeps those choices and lets you shape the Settings dialog.

## What it does

### Sidebars

- Left sidebar width (264–420 px) and whether it was collapsed (`0`).
- Right sidebar width preference, re-applied when the panel is open with enough room.
- Whether the right panel was open or closed.

### Settings dialog

- Resizable from the right edge, bottom edge, or bottom-right corner; movable by dragging its title/header strip.
- Responsive content, not scaled: the shell grid's options column and row are flexible, so enlarging the dialog reveals more content, and the settings pages' fixed content widths are released so they fill the available width. Shrinking reflows and scrolls the same way.
- Geometry (screen `{w,h,left,top}`) is remembered and clamped into the current window; the remembered size returns when the window grows again.
- Double-clicking the bottom-right corner resets to a screen-adaptive default size (about half the window width, 70% of its height, capped) centred on screen, and clears the stored geometry.
- Text selection is disabled for the whole dialog; input, textarea and contenteditable fields stay selectable. Dragging never highlights text and needs no restore step.
- Below 768 px the native full-screen mobile layout is left untouched.

### Settings navigation order

- Drag any Settings navigation row up or down to reorder it.
- The order is saved by section id and re-applied every time the dialog opens or the navigation re-renders.
- A click that ends a drag is swallowed so dragging never switches sections.

## Storage

- `dsh.layout-memory.v1` — sidebar layout (left width/collapse, right width/open).
- `dsh.layout-memory.settings-window.v1` — Settings dialog `{w,h,left,top}` in screen pixels.
- `dsh.layout-memory.settings-nav.v1` — ordered settings section ids.

## Limitations

- The Settings customization targets the dialog marked `data-shortcut-modal="settings"` and its grid children. A DSH release that changes that structure may need an update.
- Text selection inside the dialog is intentionally disabled except for form fields.
- The navigation order is matched by the `settings.section` ledger; a section whose label cannot be matched stays in its natural position.
- Right panel width is never recorded while the column is squeezed by available space.
- Layout state is per client profile (the desktop app's browser storage).
