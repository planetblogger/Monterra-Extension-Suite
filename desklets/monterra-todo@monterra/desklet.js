// Monterra To-Do – a small to-do list for the Cinnamon desktop, in the Monterra style.
//
// Click the circle to tick a task off, "New task" (or the + in the menu) to add one,
// double-click a task to edit it, × to delete it (can be undone from the right-click menu).
// While typing, the widget briefly takes the keyboard (like a menu does) and gives it back
// with Enter, Esc or a click elsewhere.
//
// Lightweight: no timers, no polling – it only does something when you click. Each list is a
// small JSON file in ~/.local/share/monterra-todo/, written only when something changes.

const { Clutter, GLib, Gio, Meta, St } = imports.gi;
const Desklet = imports.ui.desklet;
const Main = imports.ui.main;
const Settings = imports.ui.settings;
const PopupMenu = imports.ui.popupMenu;
const Gettext = imports.gettext;

const UUID = "monterra-todo@monterra";
const LOCALE_DIR = GLib.get_home_dir() + "/.local/share/locale";
Gettext.bindtextdomain(UUID, LOCALE_DIR);
// The installer also puts the translation in as "<uuid>.<version>.mo". A running Cinnamon keeps a
// translation file open once it has read it; a new name per version means an update can never
// mix an old, still-open file with new texts (menus showed garbled text after an update).
let DOMAIN = UUID;
function useVersionedTexts(meta) {
    const domain = `${UUID}.${meta && meta.version}`;
    for (const lang of GLib.get_language_names()) {
        if (GLib.file_test(`${LOCALE_DIR}/${lang}/LC_MESSAGES/${domain}.mo`, GLib.FileTest.EXISTS)) {
            Gettext.bindtextdomain(domain, LOCALE_DIR);
            DOMAIN = domain;
            return;
        }
    }
}
function _(str) {
    const t = Gettext.dgettext(DOMAIN, str);
    return t !== str ? t : Gettext.gettext(str);
}
function ngettext(one, many, n) {
    const t = Gettext.dngettext(DOMAIN, one, many, n);
    return (t !== one && t !== many) ? t : (n === 1 ? one : many);
}

const ZOOM_STEP = 10;       // % per Ctrl+wheel notch or menu click
const BASE_FONT = 13;       // font-size of the card at 100 % – every size in stylesheet.css is in em
// layered shadow under the card: [spread, offset down, opacity] in px at 100 %
const SHADOW = [12, 10, 8, 6, 4, 2].map(spread => [spread, Math.round(spread * 0.8), 0.022]);
const ROW_EM = 2.38;        // height of one single-line task row (em), for "visible tasks"

// Monterra accent colours (light theme, dark theme) – same values as tools/accent.py
const ACCENTS = {
    Blue: ["#007AFF", "#0A84FF"], Indigo: ["#5856D6", "#5E5CE6"], Purple: ["#AF52DE", "#BF5AF2"],
    Pink: ["#FF2D55", "#FF375F"], Red: ["#FF3B30", "#FF453A"], Orange: ["#FF9500", "#FF9F0A"],
    Yellow: ["#FFCC00", "#FFD60A"], Green: ["#34C759", "#30D158"], Teal: ["#30B0C7", "#40C8E0"],
    Cyan: ["#32ADE6", "#64D2FF"], Brown: ["#A2845E", "#AC8E68"], Grey: ["#8E8E93", "#98989D"],
    Graphite: ["#636366", "#7C7C80"],
};
const CARDS = { light: ["#F8F8FA", "#EEEEF1"], dark: ["#2E2E31", "#202023"] };

// ---------------------------------------------------------------- colour helpers
function hexRgb(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [128, 128, 128];
}
function toHex(c) { return "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join(""); }
function rgba(hex, a) { const c = hexRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`; }
function mix(a, b, t) { const x = hexRgb(a), y = hexRgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); }
function lum(hex) {
    const lin = hexRgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
// darken (keeping the hue) until white text reads well – like Monterra's accent themes
function readable(hex, maxLum = 0.29) {
    let c = hexRgb(hex);
    for (let i = 0; i < 60 && lum(toHex(c)) > maxLum; i++) c = c.map(v => v * 0.97);
    return toHex(c);
}
function decode(bytes) {
    if (typeof TextDecoder !== "undefined") return new TextDecoder("utf-8").decode(bytes);
    return imports.byteArray.toString(bytes);
}

// ---------------------------------------------------------------- scrolling without St's scroll bar
// St's own scroll bar grabs the pointer while it is dragged. On a desklet that grab can stay
// behind (the desklet's drag-and-drop sees the same click), and the next click on the bar then
// trips an assertion in Cinnamon – the desktop falls back to "fallback mode". So the scroll view
// only scrolls (mouse wheel, policy EXTERNAL) and the bar beside it is our own: two plain actors,
// dragged the same safe way the Notes widget draws (keyboard/pointer taken with pushModal, moves
// read from the stage). The click never reaches the desklet's drag-and-drop.
function makeScroller(owner, content, maxHeightEm, prefix) {
    const scroll = new St.ScrollView({ style_class: `${prefix}-scroll`, x_expand: true,
                                       style: `max-height: ${maxHeightEm.toFixed(3)}em;` });
    scroll.set_policy(St.PolicyType.NEVER, St.PolicyType.EXTERNAL);
    scroll.add_actor(content);
    const adj = scroll.vscroll.adjustment;

    const track = new St.Widget({ style_class: `${prefix}-track`, reactive: true, y_expand: true });
    const thumb = new St.Widget({ style_class: `${prefix}-thumb`, reactive: true });
    track.add_child(thumb);

    const box = new St.BoxLayout({ style_class: `${prefix}-scroll-box`, x_expand: true });
    box.add_child(scroll);
    box.add_child(track);

    const update = () => {
        const h = track.height, page = adj.page_size, upper = adj.upper;
        const needed = upper > page + 1 && h > 0;
        track.opacity = needed ? 255 : 0;
        track.reactive = needed;
        if (!needed) return;
        const th = Math.max(h * page / upper, Math.min(h, 24 * owner._px()));
        const y = (h - th) * (adj.value / Math.max(1, upper - page));
        thumb.set_size(track.width, Math.round(th));
        thumb.set_position(0, Math.round(y));
    };
    const ids = [adj.connect("notify::value", update), adj.connect("changed", update)];
    track.connect("notify::height", update);
    track.connect("notify::width", update);
    box.connect("destroy", () => {
        for (const id of ids) adj.disconnect(id);
        owner._endScrollDrag && owner._endScrollDrag();
    });

    // drag the thumb, or click the track to jump there
    track.connect("button-press-event", (actor, event) => {
        if (event.get_button() !== 1) return Clutter.EVENT_PROPAGATE;
        const [, sy] = event.get_coords();
        const [, ty] = track.get_transformed_position();
        const page = adj.page_size, upper = adj.upper, h = track.height;
        const th = thumb.height;
        const onThumb = sy >= ty + thumb.y && sy <= ty + thumb.y + th;
        if (!onThumb) {                                  // jump: centre the thumb on the click
            const frac = (sy - ty - th / 2) / Math.max(1, h - th);
            adj.value = Math.max(0, Math.min(upper - page, frac * (upper - page)));
        }
        const startY = sy, startValue = adj.value;
        if (!Main.pushModal(owner.actor)) return Clutter.EVENT_STOP;
        thumb.add_style_pseudo_class("active");
        const stageId = global.stage.connect("captured-event", (a, ev) => {
            const type = ev.type();
            if (type === Clutter.EventType.MOTION) {
                const [, y] = ev.get_coords();
                const range = Math.max(1, track.height - thumb.height);
                const v = startValue + (y - startY) / range * (adj.upper - adj.page_size);
                adj.value = Math.max(0, Math.min(adj.upper - adj.page_size, v));
                return Clutter.EVENT_STOP;
            }
            if (type === Clutter.EventType.BUTTON_RELEASE || type === Clutter.EventType.KEY_PRESS) {
                owner._endScrollDrag();
                return Clutter.EVENT_STOP;
            }
            return type === Clutter.EventType.BUTTON_PRESS ? Clutter.EVENT_STOP : Clutter.EVENT_PROPAGATE;
        });
        owner._endScrollDrag = () => {
            owner._endScrollDrag = null;
            global.stage.disconnect(stageId);
            try { thumb.remove_style_pseudo_class("active"); } catch (e) {}
            try { Main.popModal(owner.actor); } catch (e) {}
        };
        return Clutter.EVENT_STOP;                       // never start dragging the whole widget
    });
    return { box, scroll, adj };
}

// ---------------------------------------------------------------- the desklet
class MonterraTodo extends Desklet.Desklet {
    _init(metadata, deskletId) {
        super._init(metadata, deskletId);
        useVersionedTexts(metadata);
        this.metadata = metadata;
        this.setHeader(_("To-Do"));

        this._items = [];
        this._editing = null;        // null | { id: "new" | <id>, text }
        this._modal = false;
        this._stageId = 0;
        this._lastDeleted = null;    // { item, index } – for "Restore deleted task"
        this._renderLater = 0;
        this._saveTimer = 0;
        this._zoomTimer = 0;
        this._zoomLive = null;       // zoom while Ctrl+wheel is turning, saved a moment later

        this.settings = new Settings.DeskletSettings(this, UUID, deskletId);
        const bind = (key, prop, cb) => this.settings.bind(key, prop, cb ? cb.bind(this) : null);
        // several settings can change at once – draw once per frame, not once per setting
        const q = () => this._queueRender();
        bind("title", "title", q);
        bind("scale", "zoom", () => { this._zoomLive = null; q(); });
        bind("width", "widthChoice", q);
        bind("style", "style", q);
        bind("accent", "accentChoice", q);
        bind("opacity", "opacity", q);
        bind("show-done", "showDone", q);
        bind("done-to-bottom", "doneToBottom", q);
        bind("visible-tasks", "visibleTasks", q);

        this._themeSettings = new Gio.Settings({ schema_id: "org.cinnamon.theme" });
        this._themeId = this._themeSettings.connect("changed::name", () => this._queueRender());

        // The card sits in a frame; behind it a soft shadow is drawn once (and again only when
        // the size changes). A CSS box-shadow would be blurred by the processor on every change –
        // at 4K that took about half a second each time and made the widget feel sluggish.
        this._frame = new St.Widget({ layout_manager: new Clutter.BinLayout(), style_class: "mt-frame" });
        this._shadow = new St.DrawingArea({ x_expand: true, y_expand: true });
        this._shadow.connect("repaint", area => this._paintShadow(area));
        this._frame.add_child(this._shadow);
        this._root = new St.BoxLayout({ vertical: true, style_class: "mt-card" });
        this._frame.add_child(this._root);
        this.setContent(this._frame);

        // right-click menu (Cinnamon adds Configure / Remove below)
        this._menu.addAction(_("New task"), () => this._startEdit("new"));
        this._clearItem = this._menu.addAction(_("Remove completed tasks"), () => this._clearDone());
        this._restoreItem = this._menu.addAction(_("Restore deleted task"), () => this._restore());
        this._menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._menu.addAction(_("Larger"), () => this._zoomBy(+ZOOM_STEP));
        this._menu.addAction(_("Smaller"), () => this._zoomBy(-ZOOM_STEP));
        this._zoomResetItem = this._menu.addAction(_("Original size (100 %)"), () => this._zoomBy(0));
        this._menu.connect("open-state-changed", (m, open) => { if (open) this._updateMenu(); });

        // Ctrl + mouse wheel over the widget: larger / smaller, right away
        this.actor.connect("scroll-event", (actor, event) => {
            if (!(event.get_state() & Clutter.ModifierType.CONTROL_MASK)) return Clutter.EVENT_PROPAGATE;
            const dir = event.get_scroll_direction();
            if (dir === Clutter.ScrollDirection.UP) this._zoomBy(+ZOOM_STEP);
            else if (dir === Clutter.ScrollDirection.DOWN) this._zoomBy(-ZOOM_STEP);
            else if (dir === Clutter.ScrollDirection.SMOOTH) {
                const [, dy] = event.get_scroll_delta();
                if (dy) this._zoomBy(dy < 0 ? +ZOOM_STEP : -ZOOM_STEP);
            }
            return Clutter.EVENT_STOP;
        });

        this._load();
        this._render();
    }

    // ------------------------------------------------------------ storage
    _path() {
        return GLib.build_filenamev([GLib.get_user_data_dir(), "monterra-todo", `list-${this.instance_id}.json`]);
    }

    _load() {
        try {
            const [ok, bytes] = GLib.file_get_contents(this._path());
            if (ok) {
                const data = JSON.parse(decode(bytes));
                this._items = (data.items || []).filter(i => i && typeof i.text === "string");
            }
        } catch (e) { this._items = []; }
    }

    // Saving never blocks the desktop: collected for a moment, then written in the background
    // (a synchronous write waits for the disk – on a busy or slow disk that makes clicks feel slow).
    _save() {
        if (this._saveTimer) GLib.source_remove(this._saveTimer);
        this._saveTimer = GLib.timeout_add(GLib.PRIORITY_LOW, 400, () => {
            this._saveTimer = 0;
            this._writeFile(false);
            return GLib.SOURCE_REMOVE;
        });
    }

    _writeFile(now) {
        const path = this._path();
        const text = JSON.stringify({ version: 1, items: this._items }, null, 1);
        try {
            GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o700);
            if (now) { GLib.file_set_contents(path, text); return; }
            const bytes = new GLib.Bytes(typeof TextEncoder !== "undefined" ? new TextEncoder().encode(text)
                                                                             : imports.byteArray.fromString(text));
            Gio.File.new_for_path(path).replace_contents_bytes_async(bytes, null, false,
                Gio.FileCreateFlags.REPLACE_DESTINATION, null, (file, res) => {
                    try { file.replace_contents_finish(res); }
                    catch (e) { global.logError(`${UUID}: could not save the list: ${e.message}`); }
                });
        } catch (e) { global.logError(`${UUID}: could not save the list: ${e.message}`); }
    }

    _newId() {
        return Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    }

    // ------------------------------------------------------------ actions
    _toggle(item) {
        item.done = !item.done;
        item.doneAt = item.done ? Math.floor(Date.now() / 1000) : 0;
        this._save();
        this._render();
    }

    _delete(item) {
        const index = this._items.indexOf(item);
        if (index < 0) return;
        this._items.splice(index, 1);
        this._lastDeleted = { item, index };
        this._save();
        this._render();
    }

    _restore() {
        if (!this._lastDeleted) return;
        const { item, index } = this._lastDeleted;
        this._items.splice(Math.min(index, this._items.length), 0, item);
        this._lastDeleted = null;
        this._save();
        this._render();
    }

    _clearDone() {
        this._items = this._items.filter(i => !i.done);
        this._save();
        this._render();
    }

    _updateMenu() {
        const done = this._items.filter(i => i.done).length;
        this._clearItem.setSensitive(done > 0);
        this._restoreItem.setSensitive(!!this._lastDeleted);
        this._zoomResetItem.setSensitive(this._zoomPercent() !== 100);
    }

    // ------------------------------------------------------------ editing (keyboard)
    _startEdit(id) {
        if (this._editing && this._editing.id !== id) this._commitEdit(false);
        let text = "";
        if (id !== "new") {
            const item = this._items.find(i => i.id === id);
            if (!item) return;
            text = item.text;
        }
        this._editing = { id, text };
        this._grab();
        this._render();
    }

    // Enter: keep going with the next new task; click elsewhere: just save
    _commitEdit(continueNew) {
        const ed = this._editing;
        if (!ed) return;
        const text = (ed.text || "").replace(/\s+/g, " ").trim();
        if (ed.id === "new") {
            if (text) {
                this._items.push({ id: this._newId(), text, done: false, created: Math.floor(Date.now() / 1000) });
                this._save();
            }
            if (continueNew && text) { this._editing = { id: "new", text: "" }; this._render(); return; }
        } else {
            const item = this._items.find(i => i.id === ed.id);
            if (item && text && text !== item.text) { item.text = text; this._save(); }
            else if (item && !text) { this._delete(item); }
        }
        this._stopEdit();
    }

    _stopEdit() {
        this._editing = null;
        this._release();
        this._render();
    }

    // take the keyboard while typing – the desktop does not get key events otherwise
    _grab() {
        if (this._modal) return;
        if (!Main.pushModal(this.actor)) return;
        this._modal = true;
        this._stageId = global.stage.connect("captured-event", (actor, event) => {
            const type = event.type();
            if (type !== Clutter.EventType.BUTTON_PRESS && type !== Clutter.EventType.TOUCH_BEGIN)
                return Clutter.EVENT_PROPAGATE;
            const src = event.get_source();
            if (src && this._root && this._root.contains(src)) return Clutter.EVENT_PROPAGATE;
            this._commitEdit(false);                      // click outside: save and let go
            return Clutter.EVENT_STOP;
        });
    }

    _release() {
        if (this._stageId) { global.stage.disconnect(this._stageId); this._stageId = 0; }
        if (!this._modal) return;
        this._modal = false;
        try { Main.popModal(this.actor); } catch (e) {}
    }

    _makeEntry() {
        const ed = this._editing;
        const entry = new St.Entry({ style_class: "mt-entry", can_focus: true, x_expand: true,
                                     hint_text: ed.id === "new" ? _("New task") : "", text: ed.text || "" });
        entry.style = `caret-color: ${this._v.ink}; selection-background-color: ${rgba(this._v.ink, 0.30)};`;
        const ct = entry.clutter_text;
        ct.connect("text-changed", () => { if (this._editing) this._editing.text = ct.get_text(); });
        ct.connect("activate", () => this._commitEdit(true));
        ct.connect("key-press-event", (a, event) => {
            if (event.get_key_symbol() === Clutter.KEY_Escape) {     // Esc: discard and leave
                this._stopEdit();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        });
        // focus once the entry is on stage
        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            if (entry.get_stage()) {
                entry.grab_key_focus();
                ct.set_cursor_position(-1);
                ct.set_selection_bound(-1);
            }
            return GLib.SOURCE_REMOVE;
        });
        return entry;
    }

    // ------------------------------------------------------------ look
    _zoomPercent() {
        const z = Math.round(Number(this._zoomLive !== null ? this._zoomLive : this.zoom));
        return z >= 50 && z <= 300 ? z : 100;
    }

    _zoom() {
        return this._zoomPercent() / 100;
    }

    // step > 0 larger, < 0 smaller, 0 back to 100 %; drawn at once, stored a moment later
    _zoomBy(step) {
        let z = step === 0 ? 100 : Math.round((this._zoomPercent() + step) / ZOOM_STEP) * ZOOM_STEP;
        z = Math.max(50, Math.min(300, z));
        if (z === this._zoomPercent()) return;
        this._zoomLive = z;
        this._queueRender();
        if (this._zoomTimer) GLib.source_remove(this._zoomTimer);
        this._zoomTimer = GLib.timeout_add(GLib.PRIORITY_LOW, 700, () => {
            this._zoomTimer = 0;
            if (this.settings && this._zoomLive !== null) this.settings.setValue("scale", this._zoomLive);
            return GLib.SOURCE_REMOVE;
        });
    }

    _queueRender() {
        if (this._renderLater) return;
        this._renderLater = Meta.later_add(Meta.LaterType.BEFORE_REDRAW, () => {
            this._renderLater = 0;
            this._render();
            return false;
        });
    }

    _variant() {
        const theme = this._themeSettings.get_string("name") || "";
        const themeDark = /dark/i.test(theme);
        let name = this.accentChoice && ACCENTS[this.accentChoice] ? this.accentChoice : null;
        if (!name) {
            const m = /^Monterra(?:-Dark)?-([A-Za-z]+)$/.exec(theme);
            name = m && ACCENTS[m[1]] ? m[1] : "Blue";
        }
        const style = ["accent", "theme", "light", "dark"].includes(this.style) ? this.style : "accent";
        const v = { style, name };
        v.dark = style === "dark" || ((style === "theme" || style === "accent") && themeDark);
        const accent = ACCENTS[name][v.dark ? 1 : 0];
        if (style === "accent") {
            if (name === "Yellow") {                       // yellow keeps dark text, as in the theme
                v.top = v.dark ? mix(accent, "#000000", 0.10) : mix(accent, "#FFFFFF", 0.18);
                v.bottom = v.dark ? mix(accent, "#000000", 0.28) : mix(accent, "#000000", 0.04);
                v.cls = "mt-accent mt-accent-dark-text";
                v.ink = "#1D1D1F";
            } else {
                const base = readable(accent);
                v.top = v.dark ? mix(base, "#000000", 0.12) : mix(base, "#FFFFFF", 0.16);
                v.bottom = v.dark ? mix(base, "#000000", 0.40) : mix(base, "#000000", 0.10);
                v.cls = "mt-accent";
                v.ink = "#FFFFFF";
            }
            v.icon = v.ink;
        } else {
            [v.top, v.bottom] = CARDS[v.dark ? "dark" : "light"];
            v.cls = v.dark ? "mt-dark" : "mt-light";
            v.ink = v.dark ? accent : (name === "Yellow" ? mix(accent, "#000000", 0.25) : readable(accent, 0.2));
            v.icon = v.ink;
        }
        return v;
    }

    _background(v) {
        const a = Math.max(0.4, Math.min(1, (Number(this.opacity) || 92) / 100));
        return `background-gradient-direction: vertical; background-gradient-start: ${rgba(v.top, a)}; `
             + `background-gradient-end: ${rgba(v.bottom, a)};`;
    }

    // two-tone symbols (…-symbolic.svg): Cinnamon tints them with the CSS colour
    _icon(name, size, cls) {
        const file = Gio.File.new_for_path(`${this.metadata.path}/icons/${name}-symbolic.svg`);
        return new St.Icon({ gicon: new Gio.FileIcon({ file }), icon_size: Math.round(size * this._zoom()),
                             style_class: cls || "", style: `color: ${this._v.icon};` });
    }

    _iconButton(name, size, cls, onClick, tooltip) {
        const icon = this._icon(name, size);
        icon.y_align = Clutter.ActorAlign.START;          // first line of a wrapped task
        const b = new St.Button({ style_class: "mt-button " + (cls || ""), child: icon,
                                  can_focus: false, y_align: Clutter.ActorAlign.START, y_expand: false });
        b.connect("clicked", onClick);
        if (tooltip) b.accessible_name = tooltip;
        return b;
    }

    _sorted() {
        let list = this._items.slice();
        if (!this.showDone) list = list.filter(i => !i.done);
        if (this.doneToBottom) list = list.filter(i => !i.done).concat(list.filter(i => i.done));
        return list;
    }

    // physical pixels per logical px: Cinnamon's display scaling × the widget's own scale
    _px() {
        return (St.ThemeContext.get_for_stage(global.stage).scale_factor || 1) * this._zoom();
    }

    _styleShadows() {
        if (this._shadow) this._shadow.queue_repaint();
    }

    // layered rounded rectangles around the card – looks like a soft shadow, costs almost nothing
    _paintShadow(area) {
        const cr = area.get_context();
        try {
            if (!this._root) return;
            const [x, y, w, h] = [this._root.x, this._root.y, this._root.width, this._root.height];
            if (w <= 0 || h <= 0) return;
            const px = this._px(), radius = 20 * px;
            for (const [spread, down, alpha] of SHADOW) {
                const e = spread * px, d = down * px, r = radius + e;
                const [rx, ry, rw, rh] = [x - e, y - e + d, w + 2 * e, h + 2 * e];
                cr.newSubPath();
                cr.arc(rx + rw - r, ry + r, r, -Math.PI / 2, 0);
                cr.arc(rx + rw - r, ry + rh - r, r, 0, Math.PI / 2);
                cr.arc(rx + r, ry + rh - r, r, Math.PI / 2, Math.PI);
                cr.arc(rx + r, ry + r, r, Math.PI, 1.5 * Math.PI);
                cr.closePath();
                cr.setSourceRGBA(0, 0, 0, alpha);
                cr.fill();
            }
        } finally {
            cr.$dispose();
        }
    }

    _render() {
        if (!this._root) return;
        this._root.destroy_all_children();
        const v = this._v = this._variant();
        const width = ["narrow", "normal", "wide"].includes(this.widthChoice) ? this.widthChoice : "normal";
        this._root.style_class = `mt-card mt-${width} ${v.cls}`;
        this._root.style = `font-size: ${(BASE_FONT * this._zoom()).toFixed(2)}px; ` + this._background(v);
        this._styleShadows();

        // header: symbol, title, number of open tasks
        const open = this._items.filter(i => !i.done).length;
        const header = new St.BoxLayout({ style_class: "mt-header" });
        header.add_child(this._icon("todo-list", 20, "mt-header-icon"));
        const title = new St.Label({ text: (this.title || "").trim() || _("To-Do"), style_class: "mt-title",
                                     x_expand: true, y_align: Clutter.ActorAlign.CENTER });
        title.clutter_text.ellipsize = 3;
        header.add_child(title);
        let count = "";
        if (this._items.length) count = open ? ngettext("%d open", "%d open", open).replace("%d", open) : _("All done");
        header.add_child(new St.Label({ text: count, style_class: "mt-count mt-dim", y_align: Clutter.ActorAlign.CENTER }));
        this._root.add_child(header);

        // tasks
        const list = new St.BoxLayout({ vertical: true, style_class: "mt-list" });
        const shown = this._sorted();
        for (const item of shown) list.add_child(this._buildRow(item));
        if (!shown.length && !this._editing)
            list.add_child(new St.Label({ text: this._items.length ? _("Completed tasks are hidden.") : _("Nothing to do – enjoy the day."),
                                          style_class: "mt-empty mt-dim" }));

        const maxRows = Math.max(3, Number(this.visibleTasks) || 12);
        if (shown.length > maxRows) {
            this._root.add_child(makeScroller(this, list, maxRows * ROW_EM, "mt").box);
        } else {
            this._root.add_child(list);
        }

        // new task: button, or the entry while typing
        if (this._editing && this._editing.id === "new") {
            const row = new St.BoxLayout({ style_class: "mt-row mt-add-row" });
            row.add_child(this._icon("todo-add", 20, "mt-check"));
            row.add_child(this._makeEntry());
            this._root.add_child(row);
        } else {
            const box = new St.BoxLayout({ style_class: "mt-add-box" });
            box.add_child(this._icon("todo-add", 20, "mt-check"));
            box.add_child(new St.Label({ text: _("New task"), style_class: "mt-add-label", y_align: Clutter.ActorAlign.CENTER }));
            const add = new St.Button({ style_class: "mt-row mt-add-row mt-add-button", child: box, x_align: Clutter.ActorAlign.FILL,
                                        x_expand: true, can_focus: false });
            add.connect("clicked", () => this._startEdit("new"));
            this._root.add_child(add);
        }
    }

    _buildRow(item) {
        const row = new St.BoxLayout({ style_class: "mt-row" + (item.done ? " mt-done" : ""), reactive: true, track_hover: true });
        // the circle sits in its own column, so it stays at the first line of a wrapped task
        const col = new St.BoxLayout({ vertical: true });
        col.add_child(this._iconButton(item.done ? "todo-done" : "todo-open", 20, "mt-check",
                                       () => this._toggle(item)));
        row.add_child(col);

        if (this._editing && this._editing.id === item.id) {
            row.add_child(this._makeEntry());
            return row;
        }

        const label = new St.Label({ style_class: "mt-text" + (item.done ? " mt-dim" : ""), x_expand: true,
                                     y_align: Clutter.ActorAlign.CENTER, reactive: true });
        const ct = label.clutter_text;
        ct.line_wrap = true;
        ct.ellipsize = 0;                                  // Pango.EllipsizeMode.NONE
        const safe = GLib.markup_escape_text(item.text, -1);
        ct.set_markup(item.done ? `<s>${safe}</s>` : safe);
        label.connect("button-press-event", (a, event) => {
            if (event.get_button() === 1 && event.get_click_count() === 2) {
                this._startEdit(item.id);
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;                // single click: the widget can still be dragged
        });
        row.add_child(label);

        const del = this._iconButton("todo-delete", 13, "mt-delete", () => this._delete(item));
        del.opacity = 0;
        row.connect("notify::hover", () => { del.opacity = row.hover ? 200 : 0; });
        const delCol = new St.BoxLayout({ vertical: true });
        delCol.add_child(del);
        row.add_child(delCol);
        return row;
    }

    // ------------------------------------------------------------ clean up
    // Cinnamon removes an old desklet half a second late (fade-out). When the widget is reloaded
    // (update, "Reload"), the new copy has already registered its settings under the same id –
    // finalize() would then unregister the NEW copy and the settings dialog could no longer reach
    // it ("settingsManager.uuids[uuid][instance_id] is null"). So only unregister ourselves.
    _releaseSettings() {
        const s = this.settings;
        this.settings = null;
        let mine = true;
        try {
            const reg = Main.settingsManager.uuids[UUID];
            mine = !reg || !reg[s.instanceId] || reg[s.instanceId] === s;
        } catch (e) {}
        if (mine) { s.finalize(); return; }
        for (const key in s.bindings) s.unbindAll(key);
        s.disconnectAll();
    }

    on_desklet_removed(deleteConfig) {
        if (this._endScrollDrag) this._endScrollDrag();
        if (this._editing) this._commitEdit(false);
        this._release();
        if (this._renderLater) { Meta.later_remove(this._renderLater); this._renderLater = 0; }
        if (this._zoomTimer) { GLib.source_remove(this._zoomTimer); this._zoomTimer = 0; }
        if (this._saveTimer) {                             // unsaved change: write it now
            GLib.source_remove(this._saveTimer);
            this._saveTimer = 0;
            this._writeFile(true);
        }
        if (this._themeId) { this._themeSettings.disconnect(this._themeId); this._themeId = 0; }
        if (deleteConfig) {
            // the widget was removed from the desktop: keep the tasks as a backup instead of deleting them
            try {
                const file = Gio.File.new_for_path(this._path());
                if (this._items.length) {
                    const stamp = GLib.DateTime.new_now_local().format("%Y%m%d-%H%M%S");
                    file.set_display_name(`list-${this.instance_id}-removed-${stamp}.json`, null);
                } else if (file.query_exists(null)) {
                    file.delete(null);
                }
            } catch (e) {}
        }
        if (this.settings) this._releaseSettings();
        this._root = null;
        this._shadow = null;
    }
}

function main(metadata, deskletId) {
    return new MonterraTodo(metadata, deskletId);
}
