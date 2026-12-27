# Quick Settings Personalizer (GNOME Shell Extension)

A GNOME Shell extension (**GNOME 45–50**) that lets you customize the Quick Settings panel's items, column count, and width.

## Features

- **Hide Toggles, Sliders & System Buttons:** Individually hide Quick Settings items and top-row system buttons while restoring their original visibility state when disabled.
- **Custom Grid Layout:** Adjust the number of toggle columns (1–5) and set a custom panel width in pixels.
- **Lock-Screen Aware:** Supports `user` and `unlock-dialog` session modes cleanly while skipping settings writes when the screen is locked.
- **One-Click Reset:** Restore layout and visibility settings to GNOME defaults from the preferences window.

## Compatibility

- GNOME Shell **45, 46, 47, 48, 49, 50**

## Installation

Run in a terminal:

```bash
git clone https://github.com/haci-uce/quick-settings-personalizer.git
cd quick-settings-personalizer
EXT_DIR="$HOME/.local/share/gnome-shell/extensions/quick-settings-personalizer@haci"
mkdir -p "$EXT_DIR"
cp -r ./* "$EXT_DIR/"
glib-compile-schemas "$EXT_DIR/schemas"
gnome-extensions enable quick-settings-personalizer@haci
```

Log out and log back in (Wayland) or restart GNOME Shell (X11) to apply changes.
