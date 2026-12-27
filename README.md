# Quick Settings Personalizer (GNOME Shell Extension)

A GNOME Shell extension (**GNOME 45–50**) for customizing the Quick Settings panel layout and visibility.

## Features

- Hide unwanted toggles, sliders, and system buttons in the Quick Settings menu.
- Customize the number of grid columns and overall panel width via the preferences window (`prefs.js`).
- Supports both `user` and `unlock-dialog` session modes cleanly while guarding locked-state updates.

## Installation

```bash
EXT_DIR="$HOME/.local/share/gnome-shell/extensions/quick-settings-personalizer@haci"
mkdir -p "$EXT_DIR"
cp -r ./* "$EXT_DIR/"
glib-compile-schemas "$EXT_DIR/schemas"
gnome-extensions enable quick-settings-personalizer@haci
```

Log out and log back in (Wayland) or restart GNOME Shell (X11) to apply changes.
