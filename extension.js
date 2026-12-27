import St from 'gi://St';
import GLib from 'gi://GLib';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {QuickSettingsItem} from 'resource:///org/gnome/shell/ui/quickSettings.js';

const SYSTEM_PREFIX = 'system:';

/**
 * Keeps an actor hidden while remembering the visibility its owner wants,
 * so it can be restored correctly when the extension is disabled.
 */
class HiddenActor {
    constructor(actor) {
        this.actor = actor;
        this.wantedVisible = actor.visible;
        this._guard = false;
        this._id = actor.connect('notify::visible', () => {
            if (this._guard)
                return;
            this.wantedVisible = actor.visible;
            if (actor.visible)
                this._hide();
        });
        this._hide();
    }

    _hide() {
        this._guard = true;
        this.actor.visible = false;
        this._guard = false;
    }

    restore() {
        this.actor.disconnect(this._id);
        this.actor.visible = this.wantedVisible;
    }
}

export default class QuickSettingsPersonalizer extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._hidden = new Map();          // actor -> HiddenActor
        this._origSpans = new Map();       // actor -> original column span
        this._origColumns = null;
        this._origStyle = undefined;
        this._idleId = 0;

        this._menu = Main.panel.statusArea.quickSettings.menu;
        this._grid = this._menu._grid;

        this._gridSignals = [
            this._grid.connect('child-added', () => this._queueApply()),
            this._grid.connect('child-removed', () => this._queueApply()),
        ];
        this._settingsSignals = [
            this._settings.connect('changed::hidden-items', () => this._applyVisibility()),
            this._settings.connect('changed::columns', () => this._applyLayout()),
            this._settings.connect('changed::panel-width', () => this._applyLayout()),
        ];
        this._sessionModeId = Main.sessionMode.connect('updated', () => this._queueApply());

        this._applyAll();
    }

    disable() {
        if (this._idleId) {
            GLib.source_remove(this._idleId);
            this._idleId = 0;
        }
        this._gridSignals.forEach(id => this._grid.disconnect(id));
        this._settingsSignals.forEach(id => this._settings.disconnect(id));
        if (this._sessionModeId) {
            Main.sessionMode.disconnect(this._sessionModeId);
            this._sessionModeId = 0;
        }

        for (const h of this._hidden.values())
            h.restore();
        this._hidden.clear();

        this._restoreLayout();

        this._menu = null;
        this._grid = null;
        this._settings = null;
    }

    _queueApply() {
        if (this._idleId)
            return;
        this._idleId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._idleId = 0;
            this._applyAll();
            return GLib.SOURCE_REMOVE;
        });
    }

    _applyAll() {
        this._publishAvailable();
        this._applyVisibility();
        this._applyLayout();
    }

    /* ---------- item discovery ---------- */

    _items() {
        return this._grid.get_children().filter(c => c instanceof QuickSettingsItem);
    }

    _systemItem() {
        return this._items().find(i => i.constructor.name === 'SystemItem');
    }

    _systemButtons() {
        const sys = this._systemItem();
        if (!sys || !sys.child)
            return [];
        return sys.child.get_children().filter(c => c instanceof St.Button);
    }

    /** Returns [[id, actor, label], ...] for every customizable actor. */
    _entries() {
        const entries = [];
        const counts = {};
        const push = (prefix, actor, label) => {
            const base = prefix + actor.constructor.name;
            counts[base] = (counts[base] ?? 0) + 1;
            const id = counts[base] > 1 ? `${base}#${counts[base]}` : base;
            entries.push([id, actor, label]);
        };

        for (const item of this._items()) {
            if (item.constructor.name === 'SystemItem')
                continue;
            push('', item, item.title || item.constructor.name);
        }
        for (const btn of this._systemButtons())
            push(SYSTEM_PREFIX, btn, btn.accessible_name || btn.title || btn.constructor.name);

        return entries;
    }

    _publishAvailable() {
        if (Main.sessionMode.isLocked)
            return;
        const list = this._entries().map(([id, , label]) =>
            `${id}\t${String(label).replace(/[\t\n]/g, ' ')}`);
        const old = this._settings.get_strv('available-items');
        if (old.join('\n') !== list.join('\n'))
            this._settings.set_strv('available-items', list);
    }

    /* ---------- visibility ---------- */

    _applyVisibility() {
        const hidden = new Set(this._settings.get_strv('hidden-items'));
        const alive = new Set();

        for (const [id, actor] of this._entries()) {
            alive.add(actor);
            const isHidden = this._hidden.has(actor);
            if (hidden.has(id) && !isHidden) {
                this._hidden.set(actor, new HiddenActor(actor));
            } else if (!hidden.has(id) && isHidden) {
                this._hidden.get(actor).restore();
                this._hidden.delete(actor);
            }
        }

        // Forget actors that were removed from the panel.
        for (const actor of [...this._hidden.keys()]) {
            if (!alive.has(actor))
                this._hidden.delete(actor);
        }
    }

    /* ---------- layout ---------- */

    _layoutManager() {
        return this._grid.layout_manager;
    }

    _getSpan(child) {
        const meta = this._layoutManager().get_child_meta(this._grid, child);
        return meta?.column_span ?? meta?.columnSpan ?? 1;
    }

    _setSpan(child, span) {
        this._layoutManager().child_set_property(this._grid, child, 'column-span', span);
    }

    _applyLayout() {
        const lm = this._layoutManager();
        if (this._origColumns === null)
            this._origColumns = lm.nColumns;

        const columns = this._settings.get_int('columns');

        // Items that were full-width originally stay full-width.
        for (const item of this._items()) {
            if (!this._origSpans.has(item))
                this._origSpans.set(item, this._getSpan(item));
            const orig = this._origSpans.get(item);
            const span = orig >= this._origColumns ? columns : Math.min(orig, columns);
            if (this._getSpan(item) !== span)
                this._setSpan(item, span);
        }

        if (lm.nColumns !== columns) {
            lm.nColumns = columns;
            lm.layout_changed();
        }

        const box = this._menu.box;
        if (this._origStyle === undefined)
            this._origStyle = box.style;
        const width = this._settings.get_int('panel-width');
        box.style = width > 0
            ? `${this._origStyle ?? ''} width: ${width}px; max-width: ${width}px;`
            : this._origStyle;
    }

    _restoreLayout() {
        const lm = this._layoutManager();
        for (const [item, span] of this._origSpans) {
            if (item.get_parent() === this._grid)
                this._setSpan(item, span);
        }
        this._origSpans.clear();

        if (this._origColumns !== null && lm.nColumns !== this._origColumns) {
            lm.nColumns = this._origColumns;
            lm.layout_changed();
        }
        this._origColumns = null;

        if (this._origStyle !== undefined)
            this._menu.box.style = this._origStyle;
        this._origStyle = undefined;
    }
}
