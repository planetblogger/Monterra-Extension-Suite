// Monterra Media Reminder – remembers where you are in each series, in the Monterra style.
//
// For people who switch between several DVD or Blu-ray box sets: one line per series with the
// season, disc and episode you watched last. Click a series to show the number buttons (1–10),
// click a number – done. Double-click the name to rename it, × deletes it (can be undone from
// the right-click menu).
//
// Lightweight: no timers, no polling – it only does something when you click. Each list is a
// small JSON file in ~/.local/share/monterra-media/, written only when something changes.

const { Clutter, GLib, Gio, Meta, St } = imports.gi;
const Desklet = imports.ui.desklet;
const Main = imports.ui.main;
const Settings = imports.ui.settings;
const PopupMenu = imports.ui.popupMenu;
const Gettext = imports.gettext;

const UUID = "monterra-media@monterra";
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


const MAX_NUMBER = 10;      // number buttons 1–10 for season, disc and episode
const Tooltips = imports.ui.tooltips;
// where a series is watched; streaming has no discs
const MEDIA = ["dvd", "bluray", "stream"];
function mediumName(m) { return m === "bluray" ? "Blu-ray" : m === "stream" ? _("Streaming") : "DVD"; }
function fieldsOf(item) { return item.medium === "stream" ? ["season", "episode"] : ["season", "disc", "episode"]; }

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
class MonterraMedia extends Desklet.Desklet {
    _init(metadata, deskletId) {
        super._init(metadata, deskletId);
        useVersionedTexts(metadata);
        this.metadata = metadata;
        this.setHeader("Media Reminder");

        this._items = [];
        this._open = new Set();      // series whose cards are unfolded – they stay open until closed
        this._filter = null;         // null = all, or "dvd" / "bluray" / "stream"
        this._editing = null;        // null | { id: "new" | <id>, text }
        this._modal = false;
        this._stageId = 0;
        this._lastDeleted = null;    // { item, index } – for "Restore deleted series"
        this._renderLater = 0;
        this._saveTimer = 0;
        this._zoomTimer = 0;
        this._zoomLive = null;

        this.settings = new Settings.DeskletSettings(this, UUID, deskletId);
        const bind = (key, prop, cb) => this.settings.bind(key, prop, cb ? cb.bind(this) : null);
        const q = () => this._queueRender();
        bind("scale", "zoom", () => { this._zoomLive = null; q(); });
        bind("style", "style", q);
        bind("accent", "accentChoice", q);
        bind("opacity", "opacity", q);
        bind("recent-first", "recentFirst", () => { this._resort(); q(); });
        bind("max-height", "maxHeight", q);

        this._themeSettings = new Gio.Settings({ schema_id: "org.cinnamon.theme" });
        this._themeId = this._themeSettings.connect("changed::name", () => this._queueRender());

        // card in a frame; a soft shadow is drawn behind it (see the To-Do widget)
        this._frame = new St.Widget({ layout_manager: new Clutter.BinLayout(), style_class: "mm-frame" });
        this._shadow = new St.DrawingArea({ x_expand: true, y_expand: true });
        this._shadow.connect("repaint", area => this._paintShadow(area));
        this._frame.add_child(this._shadow);
        this._root = new St.BoxLayout({ vertical: true, style_class: "mm-card" });
        this._frame.add_child(this._root);
        this.setContent(this._frame);

        this._menu.addAction(_("New series"), () => this._startEdit("new"));
        this._restoreItem = this._menu.addAction(_("Restore deleted series"), () => this._restore());
        this._menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._menu.addAction(_("Larger"), () => this._zoomBy(+ZOOM_STEP));
        this._menu.addAction(_("Smaller"), () => this._zoomBy(-ZOOM_STEP));
        this._zoomResetItem = this._menu.addAction(_("Original size (100 %)"), () => this._zoomBy(0));
        this._menu.connect("open-state-changed", (m, open) => {
            if (!open) return;
            this._restoreItem.setSensitive(!!this._lastDeleted);
            this._zoomResetItem.setSensitive(this._zoomPercent() !== 100);
        });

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
        this._resort();
        this._render();
    }

    // ------------------------------------------------------------ storage
    _path() {
        return GLib.build_filenamev([GLib.get_user_data_dir(), "monterra-media", `list-${this.instance_id}.json`]);
    }

    _load() {
        try {
            const [ok, bytes] = GLib.file_get_contents(this._path());
            if (ok) {
                const data = JSON.parse(decode(bytes));
                this._items = (data.items || []).filter(i => i && typeof i.title === "string");
                for (const i of this._items) if (!MEDIA.includes(i.medium)) i.medium = "dvd";
                this._filter = MEDIA.includes(data.filter) ? data.filter : null;
                this._open = new Set((data.open || []).filter(id => this._items.some(i => i.id === id)));
            }
        } catch (e) { this._items = []; }
    }

    // collected for a moment, then written in the background – never blocks the desktop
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
        const text = JSON.stringify({ version: 1, filter: this._filter, open: [...this._open], items: this._items }, null, 1);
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
    _set(item, field, value) {
        if (item[field] === value) return;
        item[field] = value;
        item.updated = Math.floor(Date.now() / 1000);
        this._save();
        this._render();
    }

    // header buttons: show only one medium; click the active one again to show all
    _setFilter(m) {
        this._filter = this._filter === m ? null : m;
        this._save();
        this._render();
    }

    _setMedium(item, m) {
        if (item.medium === m) return;
        item.medium = m;
        this._save();
        this._render();
    }

    _toggleOpen(item) {
        if (this._open.has(item.id)) this._open.delete(item.id);
        else this._open.add(item.id);
        this._save();                                     // stays as it is after a restart, too
        this._render();
    }

    _delete(item) {
        const index = this._items.indexOf(item);
        if (index < 0) return;
        this._items.splice(index, 1);
        this._lastDeleted = { item, index };
        this._open.delete(item.id);
        this._save();
        this._render();
    }

    _restore() {
        if (!this._lastDeleted) return;
        const { item, index } = this._lastDeleted;
        this._items.splice(Math.min(index, this._items.length), 0, item);
        this._lastDeleted = null;
        this._resort();
        this._save();
        this._render();
    }

    // ------------------------------------------------------------ typing a name
    _startEdit(id) {
        if (this._editing && this._editing.id !== id) this._commitEdit();
        let text = "";
        if (id !== "new") {
            const item = this._items.find(i => i.id === id);
            if (!item) return;
            text = item.title;
        }
        this._editing = { id, text };
        this._grab();
        this._render();
    }

    _commitEdit() {
        const ed = this._editing;
        if (!ed) return;
        const text = (ed.text || "").replace(/\s+/g, " ").trim();
        if (ed.id === "new") {
            if (text) {
                const item = { id: this._newId(), title: text, medium: this._filter || "dvd", season: 1, disc: 1, episode: 1,
                               updated: Math.floor(Date.now() / 1000) };
                this._items.push(item);
                this._open.add(item.id);                  // show the numbers of the new series right away
                this._resort();
                this._save();
            }
        } else {
            const item = this._items.find(i => i.id === ed.id);
            if (item && text && text !== item.title) { item.title = text; this._save(); }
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
            this._commitEdit();                           // click outside: save and let go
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
        const entry = new St.Entry({ style_class: "mm-entry", can_focus: true, x_expand: true,
                                     hint_text: ed.id === "new" ? _("Name of the series") : "", text: ed.text || "" });
        entry.style = `caret-color: ${this._v.ink}; selection-background-color: ${rgba(this._v.ink, 0.30)};`;
        const ct = entry.clutter_text;
        ct.connect("text-changed", () => { if (this._editing) this._editing.text = ct.get_text(); });
        ct.connect("activate", () => this._commitEdit());
        ct.connect("key-press-event", (a, event) => {
            if (event.get_key_symbol() === Clutter.KEY_Escape) { this._stopEdit(); return Clutter.EVENT_STOP; }
            return Clutter.EVENT_PROPAGATE;
        });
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
            if (name === "Yellow") {
                v.top = v.dark ? mix(accent, "#000000", 0.10) : mix(accent, "#FFFFFF", 0.18);
                v.bottom = v.dark ? mix(accent, "#000000", 0.28) : mix(accent, "#000000", 0.04);
                v.cls = "mm-accent mm-accent-dark-text";
                v.ink = "#1D1D1F";
                v.pick = ["#1D1D1F", v.top];               // chosen number: background, text
            } else {
                const base = readable(accent);
                v.top = v.dark ? mix(base, "#000000", 0.12) : mix(base, "#FFFFFF", 0.16);
                v.bottom = v.dark ? mix(base, "#000000", 0.40) : mix(base, "#000000", 0.10);
                v.cls = "mm-accent";
                v.ink = "#FFFFFF";
                v.pick = ["#FFFFFF", base];
            }
            v.icon = v.ink;
        } else {
            [v.top, v.bottom] = CARDS[v.dark ? "dark" : "light"];
            v.cls = v.dark ? "mm-dark" : "mm-light";
            v.ink = v.dark ? accent : (name === "Yellow" ? mix(accent, "#000000", 0.25) : readable(accent, 0.2));
            v.icon = v.ink;
            v.pick = name === "Yellow" ? [accent, "#1D1D1F"] : [v.dark ? accent : readable(accent), "#FFFFFF"];
        }
        return v;
    }

    _background(v) {
        const a = Math.max(0.4, Math.min(1, (Number(this.opacity) || 92) / 100));
        return `background-gradient-direction: vertical; background-gradient-start: ${rgba(v.top, a)}; `
             + `background-gradient-end: ${rgba(v.bottom, a)};`;
    }

    _icon(name, size, cls) {
        const file = Gio.File.new_for_path(`${this.metadata.path}/icons/${name}-symbolic.svg`);
        return new St.Icon({ gicon: new Gio.FileIcon({ file }), icon_size: Math.round(size * this._zoom()),
                             style_class: cls || "", style: `color: ${this._v.icon};` });
    }

    _px() {
        return (St.ThemeContext.get_for_stage(global.stage).scale_factor || 1) * this._zoom();
    }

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

    _summary(item) {
        if (item.medium === "stream")
            return _("Season %s · Episode %s").replace("%s", item.season).replace("%s", item.episode);
        return _("Season %s · Disc %s · Episode %s")
            .replace("%s", item.season).replace("%s", item.disc).replace("%s", item.episode);
    }

    // height of the list area at 100 % (px); larger lists scroll
    _maxHeightPx() {
        const h = Math.round(Number(this.maxHeight));
        return h >= 160 && h <= 1600 ? h : 560;
    }

    _resort() {
        this._rank = new Map(this._items.map(i => [i.id, i.updated || 0]));
    }

    _sorted() {
        const list = this._items.filter(i => !this._filter || i.medium === this._filter);
        // last changed first – but only when the widget starts, a series is added or the setting
        // changes: clicking a number must not make the card you are working in jump away
        if (this.recentFirst) list.sort((a, b) => (this._rank.get(b.id) || 0) - (this._rank.get(a.id) || 0));
        return list;
    }

    _render() {
        if (!this._root) return;
        // keep the scroll position – the list is rebuilt after every click
        if (this._scroll) {
            try { this._scrollPos = this._scroll.adj.value; } catch (e) {}
        }
        this._scroll = null;
        this._root.destroy_all_children();
        const v = this._v = this._variant();
        this._root.style_class = `mm-card ${v.cls}`;
        this._root.style = `font-size: ${(BASE_FONT * this._zoom()).toFixed(2)}px; ` + this._background(v);
        if (this._shadow) this._shadow.queue_repaint();

        const header = new St.BoxLayout({ style_class: "mm-header" });
        header.add_child(this._icon("media-header", 20, "mm-header-icon"));
        const title = new St.Label({ text: "Media Reminder", style_class: "mm-title",
                                     x_expand: true, y_align: Clutter.ActorAlign.CENTER });
        title.clutter_text.ellipsize = 3;
        header.add_child(title);
        // DVD · Blu-ray · Streaming: show only this medium (again: all)
        for (const m of MEDIA) {
            const b = new St.Button({ style_class: "mm-medium", child: this._icon("media-" + m, 18),
                                      can_focus: false, y_align: Clutter.ActorAlign.CENTER });
            if (this._filter === m) {
                b.add_style_class_name("mm-medium-active");
                b.style = `background-color: ${rgba(v.pick[0], 0.92)};`;
                b.child.style = `color: ${v.pick[1]};`;
            }
            b.connect("clicked", () => this._setFilter(m));
            new Tooltips.Tooltip(b, this._filter === m ? _("Show all") : _("Show only: %s").replace("%s", mediumName(m)));
            header.add_child(b);
        }
        this._root.add_child(header);

        const list = new St.BoxLayout({ vertical: true, style_class: "mm-list" });
        // a fine line between the series, so each one reads as its own block
        // (not next to the opened series – its own background already sets it apart)
        const items = this._sorted();
        items.forEach((item, i) => {
            if (i > 0) {
                const sep = new St.Widget({ style_class: "mm-separator", x_expand: true });
                if (this._open.has(item.id) || this._open.has(items[i - 1].id)) sep.opacity = 0;
                list.add_child(sep);
            }
            list.add_child(this._buildItem(item));
        });
        if (!items.length && !this._editing)
        {
            const hint = new St.Label({ text: this._items.length ? _("No series here yet – add one with \"New series\".")
                                                                 : _("Add the series you are watching – then just click season, disc and episode."),
                                        style_class: "mm-empty mm-dim" });
            hint.clutter_text.line_wrap = true;
            hint.clutter_text.ellipsize = 0;
            list.add_child(hint);
        }
        // longer than the chosen height: scroll (wheel or scroll bar), the header stays in place.
        // An empty list (only the hint) is shown as it is, so the hint can wrap freely.
        if (!items.length) {
            this._root.add_child(list);
        } else {
        const scroller = makeScroller(this, list, this._maxHeightPx() / BASE_FONT, "mm");
        this._root.add_child(scroller.box);
        this._scroll = scroller;
        const pos = this._scrollPos || 0;
        if (pos > 0) {
            const adj = scroller.adj;
            const id = adj.connect("changed", () => {        // once the new list has its size
                if (adj.upper > adj.page_size) { adj.value = Math.min(pos, adj.upper - adj.page_size); adj.disconnect(id); }
            });
        }
        }

        // new series: button, or the entry while typing
        if (this._editing && this._editing.id === "new") {
            const row = new St.BoxLayout({ style_class: "mm-add-row" });
            row.add_child(this._icon("media-add", 20));
            row.add_child(this._makeEntry());
            this._root.add_child(row);
        } else {
            const box = new St.BoxLayout({ style_class: "mm-add-box" });
            box.add_child(this._icon("media-add", 20));
            box.add_child(new St.Label({ text: _("New series"), style_class: "mm-add-label", y_align: Clutter.ActorAlign.CENTER }));
            const add = new St.Button({ style_class: "mm-add-row mm-add-button", child: box, x_align: Clutter.ActorAlign.FILL,
                                        x_expand: true, can_focus: false });
            add.connect("clicked", () => this._startEdit("new"));
            this._root.add_child(add);
        }
    }

    _buildItem(item) {
        const open = this._open.has(item.id);
        const box = new St.BoxLayout({ vertical: true, style_class: "mm-item" + (open ? " mm-open" : "") });

        // name row: click shows/hides the numbers, double-click renames, × deletes
        const head = new St.BoxLayout({ style_class: "mm-item-head", reactive: true, track_hover: true });
        if (this._editing && this._editing.id === item.id) {
            head.add_child(this._makeEntry());
            box.add_child(head);
        } else {
            const text = new St.BoxLayout({ vertical: true, x_expand: true, x_align: Clutter.ActorAlign.FILL });
            const name = new St.Label({ text: item.title, style_class: "mm-name" });
            name.clutter_text.ellipsize = 3;
            text.add_child(name);
            const summary = new St.Label({ text: this._summary(item), style_class: "mm-summary" });
            summary.clutter_text.ellipsize = 3;
            text.add_child(summary);
            const mediumIcon = this._icon("media-" + item.medium, 16, "mm-item-medium");
            mediumIcon.y_align = Clutter.ActorAlign.START;
            head.add_child(mediumIcon);
            const click = new St.Button({ child: text, x_expand: true, x_align: Clutter.ActorAlign.FILL,
                                          style_class: "mm-head-button", can_focus: false });
            try { click.x_fill = true; } catch (e) {}       // date at the right edge (Cinnamon's St.Bin)
            click.connect("clicked", () => this._toggleOpen(item));
            click.connect("button-press-event", (a, event) => {
                if (event.get_button() === 1 && event.get_click_count() === 2) {
                    this._startEdit(item.id);
                    return Clutter.EVENT_STOP;
                }
                return Clutter.EVENT_PROPAGATE;
            });
            head.add_child(click);

            // fold / unfold – the whole line does the same
            const fold = new St.Button({ style_class: "mm-fold", child: this._icon(open ? "media-close" : "media-open", 14),
                                         can_focus: false, y_align: Clutter.ActorAlign.CENTER });
            fold.connect("clicked", () => this._toggleOpen(item));
            head.add_child(fold);

            const del = new St.Button({ style_class: "mm-delete", child: this._icon("media-delete", 13),
                                        can_focus: false, y_align: Clutter.ActorAlign.START });
            del.opacity = 0;
            del.connect("clicked", () => this._delete(item));
            head.connect("notify::hover", () => { del.opacity = head.hover ? 200 : 0; });
            head.add_child(del);
            box.add_child(head);
        }

        if (open) {
            // where it is watched
            const mrow = new St.BoxLayout({ style_class: "mm-media-row" });
            for (const m of MEDIA) {
                const b = new St.Button({ style_class: "mm-media-choice", can_focus: false });
                const inner = new St.BoxLayout({ style_class: "mm-media-choice-box" });
                const ic = this._icon("media-" + m, 15);
                inner.add_child(ic);
                const lab = new St.Label({ text: mediumName(m), y_align: Clutter.ActorAlign.CENTER });
                inner.add_child(lab);
                b.child = inner;
                if (item.medium === m) {
                    b.add_style_class_name("mm-picked");
                    b.style = `background-color: ${this._v.pick[0]};`;
                    ic.style = `color: ${this._v.pick[1]};`;
                    lab.style = `color: ${this._v.pick[1]};`;
                }
                b.connect("clicked", () => this._setMedium(item, m));
                mrow.add_child(b);
            }
            box.add_child(mrow);

            const labels = { season: _("Season"), disc: _("Disc"), episode: _("Episode") };
            for (const field of fieldsOf(item)) {
                box.add_child(new St.Label({ text: labels[field], style_class: "mm-field mm-dim" }));
                const row = new St.BoxLayout({ style_class: "mm-numbers" });
                for (let n = 1; n <= MAX_NUMBER; n++) {
                    const b = new St.Button({ label: String(n), style_class: "mm-number", can_focus: false });
                    if (item[field] === n) {
                        b.add_style_class_name("mm-picked");
                        b.style = `background-color: ${this._v.pick[0]}; color: ${this._v.pick[1]};`;
                    }
                    b.connect("clicked", () => this._set(item, field, n));
                    row.add_child(b);
                }
                box.add_child(row);
            }
        }
        return box;
    }

    // ------------------------------------------------------------ clean up
    // only unregister our own settings – after a reload the new copy may already use the same id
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
        if (this._editing) this._commitEdit();
        this._release();
        if (this._renderLater) { Meta.later_remove(this._renderLater); this._renderLater = 0; }
        if (this._zoomTimer) { GLib.source_remove(this._zoomTimer); this._zoomTimer = 0; }
        if (this._saveTimer) {
            GLib.source_remove(this._saveTimer);
            this._saveTimer = 0;
            this._writeFile(true);
        }
        if (this._themeId) { this._themeSettings.disconnect(this._themeId); this._themeId = 0; }
        if (deleteConfig) {
            // removed from the desktop: keep the list as a backup instead of deleting it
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
        this._scroll = null;
        this._root = null;
        this._shadow = null;
    }
}

function main(metadata, deskletId) {
    return new MonterraMedia(metadata, deskletId);
}
