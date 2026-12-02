import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const SYSTEM_PREFIX = 'system:';

export default class QuickSettingsPersonalizerPrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window._settings = settings;
        window.set_default_size(560, 720);

        const page = new Adw.PreferencesPage({
            title: 'Quick Settings',
            icon_name: 'preferences-system-symbolic',
        });
        window.add(page);

        /* ----- layout ----- */
        const layout = new Adw.PreferencesGroup({title: 'Layout'});
        page.add(layout);

        const columns = new Adw.SpinRow({
            title: 'Columns',
            subtitle: 'Number of toggle columns (GNOME default: 2)',
            adjustment: new Gtk.Adjustment({lower: 1, upper: 5, step_increment: 1}),
        });
        columns.value = settings.get_int('columns');
        columns.connect('notify::value', () => settings.set_int('columns', columns.value));
        layout.add(columns);

        const width = new Adw.SpinRow({
            title: 'Panel width (px)',
            subtitle: '0 keeps the default width. Increase it when using more columns.',
            adjustment: new Gtk.Adjustment({lower: 0, upper: 1200, step_increment: 10, page_increment: 50}),
        });
        width.value = settings.get_int('panel-width');
        width.connect('notify::value', () => settings.set_int('panel-width', width.value));
        layout.add(width);

        const reset = new Adw.ActionRow({title: 'Reset everything to defaults'});
        const resetBtn = new Gtk.Button({label: 'Reset', valign: Gtk.Align.CENTER});
        resetBtn.add_css_class('destructive-action');
        resetBtn.connect('clicked', () => {
            settings.reset('hidden-items');
            settings.reset('columns');
            settings.reset('panel-width');
            columns.value = settings.get_int('columns');
            width.value = settings.get_int('panel-width');
        });
        reset.add_suffix(resetBtn);
        layout.add(reset);

        /* ----- items ----- */
        const itemsGroup = new Adw.PreferencesGroup({
            title: 'Toggles & Sliders',
            description: 'Turn off an item to hide it from the Quick Settings panel.',
        });
        const systemGroup = new Adw.PreferencesGroup({
            title: 'System Buttons',
            description: 'Buttons in the top row (battery, screenshot, settings, lock, power).',
        });
        page.add(itemsGroup);
        page.add(systemGroup);

        let rows = [];
        const rebuild = () => {
            rows.forEach(([group, row]) => group.remove(row));
            rows = [];

            const available = settings.get_strv('available-items');
            const hidden = new Set(settings.get_strv('hidden-items'));

            if (available.length === 0) {
                const row = new Adw.ActionRow({
                    title: 'No items found yet',
                    subtitle: 'Make sure the extension is enabled; the list is filled in by GNOME Shell.',
                });
                itemsGroup.add(row);
                rows.push([itemsGroup, row]);
                return;
            }

            for (const entry of available) {
                const [id, label] = entry.split('\t');
                const isSystem = id.startsWith(SYSTEM_PREFIX);
                const group = isSystem ? systemGroup : itemsGroup;
                const className = isSystem ? id.slice(SYSTEM_PREFIX.length) : id;

                const row = new Adw.SwitchRow({
                    title: prettify(label || className),
                    subtitle: className,
                    active: !hidden.has(id),
                });
                row.connect('notify::active', () => {
                    const set = new Set(settings.get_strv('hidden-items'));
                    if (row.active)
                        set.delete(id);
                    else
                        set.add(id);
                    settings.set_strv('hidden-items', [...set]);
                });
                group.add(row);
                rows.push([group, row]);
            }
        };

        rebuild();
        const id = settings.connect('changed::available-items', rebuild);
        window.connect('close-request', () => settings.disconnect(id));
    }
}

/** Turn "NMWirelessToggle" into "NM Wireless" when no real label exists. */
function prettify(label) {
    if (/\s/.test(label) || !/[A-Z]/.test(label))
        return label;
    return label
        .replace(/(Toggle|Item|Slider|Button)(#\d+)?$/, '')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .trim() || label;
}
