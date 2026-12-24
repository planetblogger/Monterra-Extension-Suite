// Monterra Notes – a note for the Cinnamon desktop, typed or handwritten, in the Monterra style.
//
// Typing: click the note (text tool) and write; Esc or a click elsewhere finishes.
// Handwriting: a pen from a graphics tablet always draws – with its pressure – and its eraser end
// erases. With mouse or touchpad, pick the pen (or eraser) in the bar at the top first.
// Undo, colours and "clear drawing" are in the bar and in the right-click menu.
//
// Lightweight: no timers – it only does something while you write or draw. Each note is a small
// JSON file in ~/.local/share/monterra-notes/, saved in the background when something changes.

const { Clutter, GLib, Gio, Meta, St } = imports.gi;
const Desklet = imports.ui.desklet;
const Main = imports.ui.main;
const Cinnamon = imports.gi.Cinnamon;
const Settings = imports.ui.settings;
const PopupMenu = imports.ui.popupMenu;
const Gettext = imports.gettext;

const UUID = "monterra-notes@monterra";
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

const ZOOM_STEP = 10;       // % per Ctrl+wheel notch or menu click
const BASE_FONT = 13;       // font-size of the card at 100 % – every size in stylesheet.css is in em
// soft shadow under the card: [spread, offset down, opacity] in px at 100 %
const SHADOW = [12, 10, 8, 6, 4, 2].map(spread => [spread, Math.round(spread * 0.8), 0.022]);
const PEN_WIDTH = { thin: 1.6, medium: 2.6, thick: 4.2 };    // px at 100 %
const ERASER_RADIUS = 9;    // px at 100 %
const INK_ROLES = ["ink", "accent", "red", "yellow"];        // stored per stroke, resolved per style
const UNDO_LIMIT = 50;

// Monterra accent colours (light theme, dark theme) – the same values as in the Monterra theme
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
function readable(hex, maxLum = 0.29) {
    let c = hexRgb(hex);
    for (let i = 0; i < 60 && lum(toHex(c)) > maxLum; i++) c = c.map(v => v * 0.97);
    return toHex(c);
}
function decode(bytes) {
    if (typeof TextDecoder !== "undefined") return new TextDecoder("utf-8").decode(bytes);
    return imports.byteArray.toString(bytes);
}

// ---------------------------------------------------------------- input helpers
// what kind of device produced the event: "pen", "eraser" or "mouse"
function deviceKind(event) {
    try {
        const tool = event.get_device_tool ? event.get_device_tool() : null;
        if (tool) {
            const t = tool.get_tool_type();
            if (t === Clutter.InputDeviceToolType.ERASER) return "eraser";
            if (t !== Clutter.InputDeviceToolType.MOUSE && t !== Clutter.InputDeviceToolType.LENS) return "pen";
        }
    } catch (e) {}
    try {
        const dev = event.get_source_device();
        const type = dev ? dev.get_device_type() : -1;
        if (type === Clutter.InputDeviceType.ERASER_DEVICE) return "eraser";
        if (type === Clutter.InputDeviceType.PEN_DEVICE || type === Clutter.InputDeviceType.TABLET_DEVICE) return "pen";
    } catch (e) {}
    return "mouse";
}

// pen pressure 0…1, or null when the device has none (mouse, touchpad)
function pressure(event) {
    try {
        const axes = event.get_axes();
        const dev = event.get_source_device();
        if (!axes || !dev) return null;
        for (let i = 0; i < axes.length; i++) {
            if (dev.get_axis(i) === Clutter.InputAxis.PRESSURE) {
                const p = axes[i];
                return p > 0 ? Math.min(1, p) : 0;
            }
        }
    } catch (e) {}
    return null;
}

// ---------------------------------------------------------------- size (same in every Monterra widget)
// Every widget starts with the same width. Its edges and corners can be dragged with the mouse;
// width and height are stored in px at 100 % (Ctrl + mouse wheel still scales the whole card).
const CARD_W = 360;                 // px at 100 %: the width of every Monterra widget at first
const EDGE_IN = 7, EDGE_OUT = 10;   // px at 100 % display scale: grab zone inside / outside the card
const EDGE_CORNER = 18;             // px: near a corner both directions change
const CURSORS = {
    n: "RESIZE_TOP", s: "RESIZE_BOTTOM", e: "RESIZE_RIGHT", w: "RESIZE_LEFT",
    ne: "RESIZE_TOP_RIGHT", nw: "RESIZE_TOP_LEFT", se: "RESIZE_BOTTOM_RIGHT", sw: "RESIZE_BOTTOM_LEFT",
};

// store a new place of the desklet the way Cinnamon does after a drag and drop: update its own
// list first, so the change is not taken for a new desklet (which would reload it)
function saveDeskletPosition(d, nx, ny) {
    const DM = imports.ui.deskletManager;
    const id = String(d.instance_id);
    const def = (DM.definitions || []).find(df => df.uuid === d._uuid && String(df.desklet_id) === id);
    if (def) { def.x = String(nx); def.y = String(ny); }
    const list = global.settings.get_strv("enabled-desklets").map(line => {
        const p = line.split(":");
        if (p[0] === d._uuid && p[1] === id) { p[2] = String(nx); p[3] = String(ny); }
        return p.join(":");
    });
    global.settings.set_strv("enabled-desklets", list);
}

// methods every widget class gets (Object.assign onto its prototype)
const SizingMixin = {
    // stage px per px at 100 %: display scaling × Ctrl + wheel zoom (without any fitting)
    _basePx() {
        return (St.ThemeContext.get_for_stage(global.stage).scale_factor || 1) * (this._zoomPercent() / 100);
    },

    // [width, height] in px at 100 % as chosen with the mouse; 0 = not chosen (automatic)
    _storedSize() {
        if (this._liveSize) return this._liveSize;
        const w = Math.round(Number(this.cardWidth)) || 0, h = Math.round(Number(this.cardHeight)) || 0;
        return [Math.max(0, w), Math.max(0, h)];
    },

    // [width, height] in px at 100 % – width 0 becomes CARD_W, height 0: as high as the content needs
    _cardSize() {
        const [w, h] = this._storedSize();
        return [w || CARD_W, h];
    },

    // the card at the chosen size (widgets whose content grows with the card: To-Do, Notes, Media)
    _applyCardSize() {
        const [w, h] = this._cardSize(), px = this._basePx();
        this._root.width = Math.round(w * px);
        this._root.height = h ? Math.round(h * px) : -1;
        this._relayoutSoon();
    },

    // a new style (margin, padding) is not always laid out until the next pointer movement
    _relayoutSoon() {
        if (this._relayoutId) return;
        this._relayoutId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._relayoutId = 0;
            if (this.actor && this.actor.get_stage()) { this.actor.queue_relayout(); this.actor.queue_redraw(); }
            return GLib.SOURCE_REMOVE;
        });
    },

    _previewSize(w, h) {
        this._liveSize = [w, h];
        this._queueRender();
    },

    _commitSize(w, h) {
        this._liveSize = null;
        if (this.settings) {
            this.settings.setValue("card-width", Math.round(w));
            this.settings.setValue("card-height", Math.round(h));
        }
        this._queueRender();
    },

    // Weather and Clock: the content is scaled to fit the card (like a picture) and centred in it.
    // Without a width of its own the card is CARD_W wide ("small": as wide as its content) and the
    // content keeps its normal size; with only a width or only a height the other side follows.
    _fitToCard() {
        const r = this._root, px = this._basePx();
        if (!r.get_stage()) {                 // not on the desktop (yet, or any more): nothing to measure
            this._retryFit();
            return;
        }
        const [cw, ch] = this._storedSize();
        const W = cw ? Math.round(cw * px) : 0, H = ch ? Math.round(ch * px) : 0;
        const autoW = this.size === "small" ? 0 : Math.round(CARD_W * px);   // card width without a choice
        // size of the content at its natural size – measured on the fresh inner box (the card
        // itself may still answer with its previous size) plus the card's own CSS sizes
        // (new labels get their font only when styled: style the whole tree first)
        const ensureStyle = (a) => {
            if (a instanceof St.Widget) a.ensure_style();
            for (const c of a.get_children()) ensureStyle(c);
        };
        const natural = () => {
            this._inner.set_size(-1, -1);
            ensureStyle(r);
            const node = r.get_theme_node();
            const [, iw] = this._inner.get_preferred_width(-1);
            // a card with a CSS width keeps it (its content is laid out for it)
            const w = node.get_width() > 0 ? node.get_width() : Math.max(iw, node.get_min_width());
            const [, ih] = this._inner.get_preferred_height(w);
            const h = Math.max(ih, node.get_height(), node.get_min_height());
            const bw = node.get_border_width(St.Side.LEFT) + node.get_border_width(St.Side.RIGHT);
            const bh = node.get_border_width(St.Side.TOP) + node.get_border_width(St.Side.BOTTOM);
            return { w, h, outW: w + node.get_horizontal_padding() + bw, outH: h + node.get_vertical_padding() + bh };
        };
        let n = natural();
        // right after loading, the widget's stylesheet may not be applied yet (no padding, no
        // CSS width): measure again a moment later
        if (r.get_theme_node().get_horizontal_padding() === 0) this._retryFit();
        else this._fitRetries = 0;
        // content narrower than the normal card grows in the same proportion as the card
        const T = W ? W * Math.min(1, autoW ? n.outW / autoW : 1) : 0;    // wanted content width
        const scaleFor = (m) => Math.min(T ? T / m.outW : Infinity, H ? H / m.outH : Infinity);
        if (n.outW > 0 && n.outH > 0 && (W || H)) {
            let k = Math.max(0.4, Math.min(4, scaleFor(n)));
            if (Math.abs(k - 1) > 0.02) {
                // not everything grows in proportion (icons, lines): correct the scale twice at most
                for (let i = 0; i < 3; i++) {
                    this._fitK = k;
                    this._renderContent();
                    n = natural();
                    const f = scaleFor(n);
                    if (f >= 0.995 && (f <= 1.03 || i > 0)) break;
                    k = Math.max(0.4, Math.min(4, k * f));
                }
            }
        }
        // the content keeps the size it was designed for; the card around it may be larger
        this._inner.set_size(Math.round(n.w), Math.round(n.h));
        r.width = Math.max(W || autoW, Math.round(n.outW));
        r.height = Math.max(H, Math.round(n.outH));
        this._relayoutSoon();
    },

    // measure again a moment later (at most 20 times in a row)
    _retryFit() {
        if (this._fitRetryId || (this._fitRetries || 0) >= 20) return;
        this._fitRetries = (this._fitRetries || 0) + 1;
        this._fitRetryId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
            this._fitRetryId = 0;
            if (this._root) this._queueRender();
            return GLib.SOURCE_REMOVE;
        });
    },

    // A list without a height of its own never runs past the bottom of the screen (work area –
    // above a bottom panel): after drawing, what sticks out is taken off the list's height (at
    // least minPx at 100 % stay) and the list scrolls. Moving the widget measures again.
    _limitToScreen(listActor, minPx) {
        if (this._limitId) GLib.source_remove(this._limitId);
        this._limitId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 80, () => {
            this._limitId = 0;
            if (!this._root || !listActor.get_stage()) return GLib.SOURCE_REMOVE;
            try {
                const mon = Main.layoutManager.findMonitorForActor(this._root);
                const ws = (global.workspace_manager || global.screen).get_active_workspace();
                const wa = ws.get_work_area_for_monitor(mon.index);
                const px = this._basePx();
                const [, y] = this._root.get_transformed_position();
                const [, rh] = shownSize(this._root);
                const over = y + rh - (wa.y + wa.height) + 8 * px;      // a little room below the card
                const cur = Math.round(listActor.height / px);
                let want = this._screenMaxPx || null;
                if (over > px) want = Math.max(minPx, cur - Math.ceil(over / px));
                if (want !== (this._screenMaxPx || null)) { this._screenMaxPx = want; this._queueRender(); }
            } catch (e) { }
            return GLib.SOURCE_REMOVE;
        });
        if (!this._limitMoveId) {
            // moved by drag and drop: forget the limit and measure again at the new place
            const moved = () => {
                if (this._limitMoveTimer) GLib.source_remove(this._limitMoveTimer);
                this._limitMoveTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 400, () => {
                    this._limitMoveTimer = 0;
                    if (this._root) { this._screenMaxPx = null; this._queueRender(); }
                    return GLib.SOURCE_REMOVE;
                });
            };
            this._limitMoveId = [this.actor.connect("notify::y", moved), this.actor.connect("notify::x", moved)];
        }
    },

    _resetCardSize() {
        this._commitSize(0, 0);
    },

    on_reset_size() {                     // button in the settings dialog
        this._resetCardSize();
    },
};

// the card's size on screen (r.width may answer with the preferred size plus the margin)
function shownSize(r) {
    const box = r.get_allocation_box();
    const w = box.x2 - box.x1, h = box.y2 - box.y1;
    if (w > 0 && h > 0) return [w, h];
    return [r.width - r.margin_left - r.margin_right, r.height - r.margin_top - r.margin_bottom];
}

// Drag the edges or corners of the card to change its width and height. Watches the pointer on
// the desklet (before its own drag and drop sees it); while dragging, keyboard and pointer are
// taken with pushModal and the moves read from the stage – the same safe way as the scroll bar.
class Resizer {
    constructor(desklet) {
        this._d = desklet;
        this._zone = null;
        this._cursorSet = false;
        this._drag = null;
        this._ids = [
            desklet.actor.connect("captured-event", (a, ev) => this._onEvent(ev)),
            desklet.actor.connect("leave-event", () => { if (!this._drag) this._setCursor(null); }),
        ];
    }

    _limits() {
        const l = this._d._sizeLimits ? this._d._sizeLimits() : {};
        return { minW: l.minW || 160, minH: l.minH || 90, maxW: l.maxW || 2400, maxH: l.maxH || 2000 };
    }

    _zoneAt(ev) {
        const r = this._d._root;
        if (!r || !r.get_stage() || !r.visible) return null;
        const [sx, sy] = ev.get_coords();
        const [ok, x, y] = r.transform_stage_point(sx, sy);
        if (!ok) return null;
        const s = St.ThemeContext.get_for_stage(global.stage).scale_factor || 1;
        const [w, h] = shownSize(r), inside = EDGE_IN * s, out = EDGE_OUT * s, corner = EDGE_CORNER * s;
        if (x < -out || y < -out || x > w + out || y > h + out) return null;
        let hz = x < inside ? "w" : x > w - inside ? "e" : "";
        let vz = y < inside ? "n" : y > h - inside ? "s" : "";
        if (!hz && !vz) return null;
        if (hz && !vz) vz = y < corner ? "n" : y > h - corner ? "s" : "";
        if (vz && !hz) hz = x < corner ? "w" : x > w - corner ? "e" : "";
        return vz + hz;
    }

    _setCursor(zone) {
        if (zone === this._zone && (zone !== null) === this._cursorSet) return;
        this._zone = zone;
        try {
            if (zone) { global.set_cursor(Cinnamon.Cursor[CURSORS[zone]]); this._cursorSet = true; }
            else if (this._cursorSet) { global.unset_cursor(); this._cursorSet = false; }
        } catch (e) { }
    }

    _onEvent(ev) {
        if (this._drag) return Clutter.EVENT_PROPAGATE;
        const type = ev.type();
        if (type === Clutter.EventType.MOTION) {
            if (!imports.ui.deskletManager.deskletsDragging) this._setCursor(this._zoneAt(ev));
            return Clutter.EVENT_PROPAGATE;
        }
        if (type === Clutter.EventType.BUTTON_PRESS && ev.get_button() === 1) {
            const zone = this._zoneAt(ev);
            if (!zone) return Clutter.EVENT_PROPAGATE;
            this._start(zone, ev);
            return Clutter.EVENT_STOP;          // no drag and drop of the whole desklet
        }
        return Clutter.EVENT_PROPAGATE;
    }

    _start(zone, ev) {
        const d = this._d, r = d._root, a = d.actor;
        if (!Main.pushModal(a)) return;
        const [sx, sy] = ev.get_coords();
        const [w0, h0] = shownSize(r);
        const px = d._basePx();
        // a side that is not dragged keeps its size: the chosen one, or the width on screen
        let [cw, ch] = d._storedSize();
        if (!cw) cw = Math.round(w0 / px);
        this._drag = { zone, sx, sy, w0, h0, x0: a.x, y0: a.y, cw, ch, px };
        this._setCursor(zone);
        this._stageId = global.stage.connect("captured-event", (st, e) => this._onDragEvent(e));
    }

    _onDragEvent(ev) {
        const type = ev.type(), g = this._drag;
        if (!g) return Clutter.EVENT_PROPAGATE;
        if (type === Clutter.EventType.MOTION) {
            this._update(ev);
            return Clutter.EVENT_STOP;
        }
        if (type === Clutter.EventType.BUTTON_RELEASE) {
            this._update(ev);
            this._finish(true);
            return Clutter.EVENT_STOP;
        }
        if (type === Clutter.EventType.KEY_PRESS) {
            this._finish(ev.get_key_symbol() !== Clutter.KEY_Escape);
            return Clutter.EVENT_STOP;
        }
        return type === Clutter.EventType.BUTTON_PRESS ? Clutter.EVENT_STOP : Clutter.EVENT_PROPAGATE;
    }

    _update(ev) {
        const g = this._drag, d = this._d, a = d.actor, lim = this._limits();
        const [x, y] = ev.get_coords();
        const dx = x - g.sx, dy = y - g.sy, px = g.px;
        let w = g.cw, h = g.ch;
        if (g.zone.includes("e") || g.zone.includes("w")) {
            const pw = g.w0 + (g.zone.includes("e") ? dx : -dx);
            w = Math.max(lim.minW, Math.min(lim.maxW, pw / px));
            if (g.zone.includes("w")) a.x = Math.round(g.x0 + g.w0 - w * px);
        }
        if (g.zone.includes("s") || g.zone.includes("n")) {
            const ph = g.h0 + (g.zone.includes("s") ? dy : -dy);
            h = Math.max(lim.minH, Math.min(lim.maxH, ph / px));
            if (g.zone.includes("n")) a.y = Math.round(g.y0 + g.h0 - h * px);
        }
        g.w = w; g.h = h;
        d._previewSize(w, h);
    }

    _finish(keep) {
        const g = this._drag, d = this._d, a = d.actor;
        this._drag = null;
        if (this._stageId) { global.stage.disconnect(this._stageId); this._stageId = 0; }
        try { Main.popModal(a); } catch (e) { }
        this._setCursor(null);
        if (!g) return;
        if (keep && g.w !== undefined) {
            d._commitSize(g.w, g.h);
            if (a.x !== g.x0 || a.y !== g.y0) saveDeskletPosition(d, Math.round(a.x), Math.round(a.y));
        } else {
            a.set_position(g.x0, g.y0);
            d._liveSize = null;
            d._queueRender();
        }
    }

    destroy() {
        if (this._drag) this._finish(false);
        for (const id of this._ids) { try { this._d.actor.disconnect(id); } catch (e) { } }
        this._ids = [];
        this._setCursor(null);
    }
}

// Keeps the widget on a screen: after a change of display scaling (e.g. 125 % in a Wayland
// session, where Cinnamon works in logical pixels) or after removing a monitor, a widget can end
// up outside every screen – Cinnamon does not move it back. When less than half of it is visible,
// it is moved into the nearest screen and the new place is saved like a drag and drop.
class ScreenGuard {
    constructor(desklet) {
        this._desklet = desklet;
        this._timer = 0;
        this._ids = [];
        const queue = () => this.queue();
        this._ids.push([Main.layoutManager, Main.layoutManager.connect("monitors-changed", queue)]);
        this._ids.push([desklet.actor, desklet.actor.connect("notify::width", queue)]);
        this._ids.push([desklet.actor, desklet.actor.connect("notify::height", queue)]);
        this.queue(2000);
    }

    queue(delay = 1000) {
        if (this._timer) GLib.source_remove(this._timer);
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delay, () => {
            this._timer = 0;
            try { this._check(); } catch (e) { global.logError(e); }
            return GLib.SOURCE_REMOVE;
        });
    }

    _check() {
        const DM = imports.ui.deskletManager;
        const d = this._desklet, a = d.actor;
        if (!a || !a.get_stage() || DM.deskletsDragging || !a.visible) return;
        const x = a.x, y = a.y, w = a.width, h = a.height;
        const mons = Main.layoutManager.monitors;
        if (w < 8 || h < 8 || !mons || !mons.length) return;
        let best = null, area = 0;
        for (const m of mons) {
            const ix = Math.min(x + w, m.x + m.width) - Math.max(x, m.x);
            const iy = Math.min(y + h, m.y + m.height) - Math.max(y, m.y);
            if (ix > 0 && iy > 0 && ix * iy > area) { area = ix * iy; best = m; }
        }
        if (area >= 0.5 * w * h) return;                 // mostly visible: the user's choice
        if (!best) {                                      // nowhere: the nearest screen
            let dist = Infinity;
            for (const m of mons) {
                const dx = Math.max(m.x - (x + w), 0, x - (m.x + m.width));
                const dy = Math.max(m.y - (y + h), 0, y - (m.y + m.height));
                if (dx * dx + dy * dy < dist) { dist = dx * dx + dy * dy; best = m; }
            }
        }
        const pad = Math.round(24 * (global.ui_scale || 1));
        const nx = Math.round(Math.max(best.x + pad, Math.min(x, best.x + best.width - w - pad)));
        const ny = Math.round(Math.max(best.y + pad, Math.min(y, best.y + best.height - h - pad)));
        if (nx === Math.round(x) && ny === Math.round(y)) return;
        a.set_position(nx, ny);
        saveDeskletPosition(d, nx, ny);
    }

    destroy() {
        if (this._timer) GLib.source_remove(this._timer);
        this._timer = 0;
        for (const [obj, id] of this._ids) { try { obj.disconnect(id); } catch (e) { } }
        this._ids = [];
    }
}

// ---------------------------------------------------------------- the desklet
class MonterraNotes extends Desklet.Desklet {
    _init(metadata, deskletId) {
        super._init(metadata, deskletId);
        this._screenGuard = new ScreenGuard(this);
        this._resizer = new Resizer(this);
        this._liveSize = null;
        useVersionedTexts(metadata);
        this.metadata = metadata;
        this.setHeader(_("Note"));

        this._text = "";
        this._strokes = [];          // [{ c: colour role, w: width (px at 100 %), p: [[x, y, pressure], …] }]
        this._undo = [];             // [{ type: "add" | "erase" | "clear", … }]
        this._tool = "text";         // tool for mouse/touchpad: "text" | "pen" | "eraser"
        this._color = "ink";
        this._editing = false;       // typing in the note right now
        this._stroke = null;         // stroke being drawn
        this._modal = false;
        this._stageId = 0;
        this._renderLater = 0;
        this._saveTimer = 0;
        this._zoomTimer = 0;
        this._zoomLive = null;

        this.settings = new Settings.DeskletSettings(this, UUID, deskletId);
        const bind = (key, prop, cb) => this.settings.bind(key, prop, cb ? cb.bind(this) : null);
        // several settings can change at once – draw once per frame, not once per setting
        const q = () => this._queueRender();
        bind("title", "title", q);
        bind("scale", "zoom", () => { this._zoomLive = null; q(); });
        bind("card-width", "cardWidth", q);
        bind("card-height", "cardHeight", q);
        bind("style", "style", q);
        bind("accent", "accentChoice", q);
        bind("opacity", "opacity", q);
        bind("pen-width", "penWidth", q);
        bind("use-pressure", "usePressure", q);
        bind("lines", "showLines", q);

        this._themeSettings = new Gio.Settings({ schema_id: "org.cinnamon.theme" });
        this._themeId = this._themeSettings.connect("changed::name", () => this._queueRender());

        // The card sits in a frame; behind it a soft shadow is drawn once (and again only when the
        // size changes). A CSS box-shadow would be blurred by the processor on every change.
        this._frame = new St.Widget({ layout_manager: new Clutter.BinLayout(), style_class: "mn-frame" });
        this._shadow = new St.DrawingArea({ x_expand: true, y_expand: true });
        this._shadow.connect("repaint", area => this._paintShadow(area));
        this._frame.add_child(this._shadow);
        this._root = new St.BoxLayout({ vertical: true, style_class: "mn-card" });
        this._frame.add_child(this._root);
        this.setContent(this._frame);

        this._buildCard();

        // right-click menu (Cinnamon adds Configure / Remove below)
        this._menu.addAction(_("Undo"), () => this._undoLast());
        this._clearInkItem = this._menu.addAction(_("Clear drawing"), () => this._clearInk());
        this._menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._menu.addAction(_("Larger"), () => this._zoomBy(+ZOOM_STEP));
        this._menu.addAction(_("Smaller"), () => this._zoomBy(-ZOOM_STEP));
        this._zoomResetItem = this._menu.addAction(_("Original size (100 %)"), () => this._zoomBy(0));
        this._menu.addAction(_("Reset width and height"), () => this._resetCardSize());
        this._menu.connect("open-state-changed", (m, open) => {
            if (!open) return;
            this._clearInkItem.setSensitive(this._strokes.length > 0);
            this._zoomResetItem.setSensitive(this._zoomPercent() !== 100);
        });

        // Ctrl + mouse wheel over the widget: larger / smaller, right away
        // (caught before the content sees it, so it also works over a scrolling list)
        this.actor.connect("captured-event", (actor, event) => {
            if (event.type() !== Clutter.EventType.SCROLL) return Clutter.EVENT_PROPAGATE;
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
        return GLib.build_filenamev([GLib.get_user_data_dir(), "monterra-notes", `note-${this.instance_id}.json`]);
    }

    _load() {
        try {
            const [ok, bytes] = GLib.file_get_contents(this._path());
            if (!ok) return;
            const data = JSON.parse(decode(bytes));
            this._text = typeof data.text === "string" ? data.text : "";
            this._strokes = Array.isArray(data.strokes) ? data.strokes.filter(s => s && Array.isArray(s.p)) : [];
        } catch (e) { /* new note */ }
    }

    // saved in the background, collected for a moment – never blocks the desktop
    _save() {
        if (this._saveTimer) GLib.source_remove(this._saveTimer);
        this._saveTimer = GLib.timeout_add(GLib.PRIORITY_LOW, 500, () => {
            this._saveTimer = 0;
            this._writeFile(false);
            return GLib.SOURCE_REMOVE;
        });
    }

    _writeFile(now) {
        const path = this._path();
        const round = v => Math.round(v * 10) / 10;
        const strokes = this._strokes.map(s => ({ c: s.c, w: s.w, p: s.p.map(([x, y, pr]) => [round(x), round(y), Math.round(pr * 100) / 100]) }));
        const text = JSON.stringify({ version: 1, text: this._text, strokes });
        try {
            GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o700);
            if (now) { GLib.file_set_contents(path, text); return; }
            const bytes = new GLib.Bytes(typeof TextEncoder !== "undefined" ? new TextEncoder().encode(text)
                                                                             : imports.byteArray.fromString(text));
            Gio.File.new_for_path(path).replace_contents_bytes_async(bytes, null, false,
                Gio.FileCreateFlags.REPLACE_DESTINATION, null, (file, res) => {
                    try { file.replace_contents_finish(res); }
                    catch (e) { global.logError(`${UUID}: could not save the note: ${e.message}`); }
                });
        } catch (e) { global.logError(`${UUID}: could not save the note: ${e.message}`); }
    }

    // ------------------------------------------------------------ look
    _zoomPercent() {
        const z = Math.round(Number(this._zoomLive !== null ? this._zoomLive : this.zoom));
        return z >= 50 && z <= 300 ? z : 100;
    }

    _zoom() { return this._zoomPercent() / 100; }

    _sizeLimits() {                                  // px at 100 %
        return { minW: 200, minH: 150, maxW: 1800, maxH: 1800 };
    }

    // physical pixels per logical px: Cinnamon's display scaling × the widget's own scale
    _px() { return (St.ThemeContext.get_for_stage(global.stage).scale_factor || 1) * this._zoom(); }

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
                v.cls = "mn-accent mn-accent-dark-text";
                v.ink = "#1D1D1F";
            } else {
                const base = readable(accent);
                v.top = v.dark ? mix(base, "#000000", 0.12) : mix(base, "#FFFFFF", 0.16);
                v.bottom = v.dark ? mix(base, "#000000", 0.40) : mix(base, "#000000", 0.10);
                v.cls = "mn-accent";
                v.ink = "#FFFFFF";
            }
            v.icon = v.ink;
            // pen colours that stay readable on the accent card
            v.inks = { ink: v.ink, accent: v.ink === "#FFFFFF" ? mix(accent, "#FFFFFF", 0.65) : readable(accent, 0.12),
                       red: v.ink === "#FFFFFF" ? "#FFB4AE" : "#C4161C", yellow: v.ink === "#FFFFFF" ? "#FFE680" : "#8A5A00" };
            v.line = rgba(v.ink, 0.16);
        } else {
            [v.top, v.bottom] = CARDS[v.dark ? "dark" : "light"];
            v.cls = v.dark ? "mn-dark" : "mn-light";
            v.ink = v.dark ? "#F2F2F7" : "#1D1D1F";
            v.icon = v.dark ? accent : (name === "Yellow" ? mix(accent, "#000000", 0.25) : readable(accent, 0.2));
            v.inks = { ink: v.ink, accent: v.icon, red: v.dark ? "#FF6961" : "#D70015", yellow: v.dark ? "#FFD60A" : "#B25000" };
            v.line = rgba(v.ink, v.dark ? 0.10 : 0.08);
        }
        return v;
    }

    _background(v) {
        const a = Math.max(0.4, Math.min(1, (Number(this.opacity) || 92) / 100));
        return `background-gradient-direction: vertical; background-gradient-start: ${rgba(v.top, a)}; `
             + `background-gradient-end: ${rgba(v.bottom, a)};`;
    }

    _icon(name, size) {
        const file = Gio.File.new_for_path(`${this.metadata.path}/icons/${name}-symbolic.svg`);
        return new St.Icon({ gicon: new Gio.FileIcon({ file }), icon_size: Math.round(size * this._zoom()) });
    }

    // ------------------------------------------------------------ card (built once, restyled on render)
    _buildCard() {
        // header: symbol, title, tools
        const header = new St.BoxLayout({ style_class: "mn-header" });
        this._headerIcon = this._icon("notes-header", 20);
        this._headerIcon.y_align = Clutter.ActorAlign.CENTER;
        header.add_child(this._headerIcon);
        this._title = new St.Label({ style_class: "mn-title", x_expand: true, y_align: Clutter.ActorAlign.CENTER });
        this._title.clutter_text.ellipsize = 3;
        header.add_child(this._title);

        const tools = new St.BoxLayout({ style_class: "mn-tools", y_align: Clutter.ActorAlign.CENTER });
        this._toolButtons = {};
        for (const [tool, icon] of [["text", "notes-text"], ["pen", "notes-pen"], ["eraser", "notes-eraser"]]) {
            const b = new St.Button({ style_class: "mn-tool", child: this._icon(icon, 16), can_focus: false });
            b.connect("clicked", () => this._setTool(tool));
            this._toolButtons[tool] = b;
            tools.add_child(b);
        }
        this._colorButton = new St.Button({ style_class: "mn-tool mn-color-button", can_focus: false,
                                            child: new St.Widget({ style_class: "mn-color-dot" }) });
        this._colorButton.connect("clicked", () => {
            this._color = INK_ROLES[(INK_ROLES.indexOf(this._color) + 1) % INK_ROLES.length];
            if (this._tool === "eraser" || this._tool === "text") this._tool = "pen";
            this._restyle();
        });
        tools.add_child(this._colorButton);
        this._undoButton = new St.Button({ style_class: "mn-tool", child: this._icon("notes-undo", 16), can_focus: false });
        this._undoButton.connect("clicked", () => this._undoLast());
        tools.add_child(this._undoButton);
        header.add_child(tools);
        this._root.add_child(header);

        // page: text underneath, ink on top
        this._page = new St.Widget({ style_class: "mn-page", layout_manager: new Clutter.BinLayout(), reactive: true,
                                     clip_to_allocation: true });
        // vertical box: the text always starts at the top
        this._textBox = new St.BoxLayout({ vertical: true, x_expand: true, y_expand: true, style_class: "mn-textbox" });
        this._page.add_child(this._textBox);
        this._canvas = new St.DrawingArea({ x_expand: true, y_expand: true, reactive: true });
        this._canvas.connect("repaint", area => this._paintInk(area));
        this._canvas.connect("button-press-event", (a, e) => this._onPress(e));
        this._canvas.connect("touch-event", (a, e) => this._onTouch(e));
        this._page.add_child(this._canvas);
        this._root.add_child(this._page);
    }

    _setTool(tool) {
        if (this._editing && tool !== "text") this._stopEditing();
        this._tool = tool;
        this._restyle();
    }

    // full update: sizes, colours, text (cheap – the card is not rebuilt)
    _render() {
        if (!this._root) return;
        const v = this._v = this._variant();
        // a height of its own: the page fills the card; otherwise the page is 240 px high or as
        // high as the text
        const fixedHeight = this._cardSize()[1] > 0;
        this._root.style_class = `mn-card ${v.cls}`;
        this._root.style = `font-size: ${(BASE_FONT * this._zoom()).toFixed(2)}px; ` + this._background(v);
        this._page.y_expand = fixedHeight;
        this._page.style = fixedHeight ? "" : "min-height: 18.4615em;";          // 240 px at 100 %
        this._applyCardSize();
        this._title.text = (this.title || "").trim() || _("Note");
        this._headerIcon.icon_size = Math.round(20 * this._zoom());
        for (const b of [...Object.values(this._toolButtons), this._undoButton]) b.child.icon_size = Math.round(16 * this._zoom());
        if (!this._editing) this._showText();
        this._restyle();
        this._shadow.queue_repaint();
        this._canvas.queue_repaint();
    }

    // colours and the active tool only
    _restyle() {
        const v = this._v || (this._v = this._variant());
        this._headerIcon.style = `color: ${v.icon};`;
        for (const [tool, b] of Object.entries(this._toolButtons)) {
            const active = tool === this._tool;
            b.child.style = `color: ${active ? v.icon : rgba(v.ink, 0.62)};`;
            if (active) b.add_style_pseudo_class("checked"); else b.remove_style_pseudo_class("checked");
        }
        this._undoButton.child.style = `color: ${rgba(v.ink, this._undo.length ? 0.85 : 0.35)};`;
        this._colorButton.child.style = `background-color: ${v.inks[this._color]}; border: 1px solid ${rgba(v.ink, 0.35)};`;
        this._canvas.queue_repaint();
    }

    _showText() {
        const empty = !this._text && !this._strokes.length;      // hint only on an empty note
        const label = new St.Label({ style_class: "mn-text" + (empty ? " mn-placeholder" : ""), x_expand: true });
        const ct = label.clutter_text;
        ct.line_wrap = true;
        ct.ellipsize = 0;
        ct.set_text(this._text || (empty ? _("Click to write – or draw with a pen") : ""));
        this._textBox.destroy_all_children();
        this._textBox.add_child(label);
    }

    // ------------------------------------------------------------ typing
    _startEditing() {
        if (this._editing) return;
        this._editing = true;
        const entry = new St.Entry({ style_class: "mn-entry", can_focus: true, x_expand: true, text: this._text,
                                     y_align: Clutter.ActorAlign.START });
        const ct = entry.clutter_text;
        ct.single_line_mode = false;
        ct.activatable = false;
        ct.line_wrap = true;
        ct.ellipsize = 0;
        const v = this._v;
        entry.style = `caret-color: ${v.ink}; selection-background-color: ${rgba(v.icon === v.ink ? v.ink : v.icon, 0.30)};`;
        ct.connect("text-changed", () => { this._text = ct.get_text(); this._save(); });
        ct.connect("key-press-event", (a, event) => {
            if (event.get_key_symbol() === Clutter.KEY_Escape) { this._stopEditing(); return Clutter.EVENT_STOP; }
            return Clutter.EVENT_PROPAGATE;
        });
        this._textBox.destroy_all_children();
        this._textBox.add_child(entry);
        // the ink layer lies above the text: let clicks through to the entry while typing (to place
        // the cursor or select); a pen on the page is still caught in _onCaptured
        this._canvas.reactive = false;
        this._grab();
        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            if (entry.get_stage()) { entry.grab_key_focus(); ct.set_cursor_position(-1); ct.set_selection_bound(-1); }
            return GLib.SOURCE_REMOVE;
        });
    }

    _stopEditing() {
        if (!this._editing) return;
        this._editing = false;
        if (this._canvas) this._canvas.reactive = true;
        this._text = this._text.replace(/\s+$/, "");
        this._save();
        this._release();
        if (this._root) this._showText();
    }

    // ------------------------------------------------------------ keyboard / pointer grab
    // The desktop gets no keyboard and loses the pointer over windows – while typing or drawing
    // the widget takes both for a moment (like an open menu) and gives them back afterwards.
    _grab() {
        if (this._modal) return true;
        if (!Main.pushModal(this.actor)) return false;
        this._modal = true;
        this._stageId = global.stage.connect("captured-event", (actor, event) => this._onCaptured(event));
        return true;
    }

    _release() {
        if (this._stageId) { global.stage.disconnect(this._stageId); this._stageId = 0; }
        if (!this._modal) return;
        this._modal = false;
        try { Main.popModal(this.actor); } catch (e) {}
    }

    _onCaptured(event) {
        const type = event.type();
        if (this._stroke) {                                // drawing: follow the pen everywhere
            if (type === Clutter.EventType.MOTION || type === Clutter.EventType.TOUCH_UPDATE) {
                this._addPoint(event);
                return Clutter.EVENT_STOP;
            }
            if (type === Clutter.EventType.BUTTON_RELEASE || type === Clutter.EventType.TOUCH_END
                || type === Clutter.EventType.TOUCH_CANCEL) {
                this._endStroke();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        }
        if (this._editing && (type === Clutter.EventType.BUTTON_PRESS || type === Clutter.EventType.TOUCH_BEGIN)) {
            const src = event.get_source();
            const onPage = src && this._page && this._page.contains(src);
            const onTools = src && this._root && this._root.contains(src) && !onPage;
            // a pen on the page while typing: finish typing and draw
            if (onPage && deviceKind(event) !== "mouse") { this._stopEditing(); return this._onPress(event); }
            if (onPage || onTools) return Clutter.EVENT_PROPAGATE;
            this._stopEditing();                           // click outside: done
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }

    // ------------------------------------------------------------ drawing
    _localPoint(event) {
        const [sx, sy] = event.get_coords();
        const [ok, x, y] = this._canvas.transform_stage_point(sx, sy);
        if (!ok) return null;
        const px = this._px();
        return [x / px, y / px];
    }

    _onTouch(event) {
        if (event.type() === Clutter.EventType.TOUCH_BEGIN) return this._onPress(event);
        return Clutter.EVENT_PROPAGATE;
    }

    _onPress(event) {
        const type = event.type();
        if (type === Clutter.EventType.BUTTON_PRESS && event.get_button() !== 1) return Clutter.EVENT_PROPAGATE;
        const kind = deviceKind(event);
        // a tablet pen always draws, its eraser end always erases; the mouse follows the chosen tool
        const tool = kind === "pen" ? "pen" : kind === "eraser" ? "eraser" : this._tool;
        if (tool === "text") {
            if (type === Clutter.EventType.BUTTON_PRESS && event.get_click_count() === 1) {
                this._startEditing();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        }
        if (this._editing) this._stopEditing();
        const pt = this._localPoint(event);
        if (!pt || !this._grab()) return Clutter.EVENT_STOP;
        const usePressure = this.usePressure !== false;
        if (tool === "eraser") {
            this._stroke = { erase: true, removed: [] };
            this._eraseAt(pt);
        } else {
            const p = usePressure ? pressure(event) : null;
            this._stroke = { c: this._color, w: PEN_WIDTH[this.penWidth] || PEN_WIDTH.medium,
                             p: [[pt[0], pt[1], p === null ? 0.5 : p]], pressure: p !== null };
            this._strokes.push(this._stroke);
        }
        this._canvas.queue_repaint();
        return Clutter.EVENT_STOP;
    }

    _addPoint(event) {
        const pt = this._localPoint(event);
        if (!pt) return;
        if (this._stroke.erase) { this._eraseAt(pt); return; }
        const pts = this._stroke.p, last = pts[pts.length - 1];
        const dx = pt[0] - last[0], dy = pt[1] - last[1];
        if (dx * dx + dy * dy < 0.36) return;             // ignore sub-pixel jitter
        let p = this._stroke.pressure && this.usePressure !== false ? pressure(event) : null;
        if (p === null) p = 0.5;
        pts.push([pt[0], pt[1], p]);
        this._canvas.queue_repaint();
    }

    _endStroke() {
        const s = this._stroke;
        this._stroke = null;
        this._release();
        if (!s) return;
        if (s.erase) {
            if (s.removed.length) this._pushUndo({ type: "erase", items: s.removed });
        } else {
            delete s.pressure;
            if (s.p.length === 1) s.p.push([s.p[0][0] + 0.01, s.p[0][1], s.p[0][2]]);   // a dot
            this._pushUndo({ type: "add", stroke: s });
        }
        this._save();
        if (!this._editing) this._showText();
        this._restyle();
    }

    _eraseAt([x, y]) {
        const r2 = ERASER_RADIUS * ERASER_RADIUS;
        for (let i = this._strokes.length - 1; i >= 0; i--) {
            const s = this._strokes[i];
            if (s === this._stroke) continue;
            if (s.p.some(([px, py]) => (px - x) * (px - x) + (py - y) * (py - y) <= r2)) {
                this._stroke.removed.push({ stroke: s, index: i });
                this._strokes.splice(i, 1);
                this._canvas.queue_repaint();
            }
        }
    }

    _clearInk() {
        if (!this._strokes.length) return;
        this._pushUndo({ type: "clear", strokes: this._strokes });
        this._strokes = [];
        this._save();
        if (!this._editing) this._showText();
        this._restyle();
    }

    _pushUndo(step) {
        this._undo.push(step);
        if (this._undo.length > UNDO_LIMIT) this._undo.shift();
    }

    _undoLast() {
        const step = this._undo.pop();
        if (!step) return;
        if (step.type === "add") {
            const i = this._strokes.lastIndexOf(step.stroke);
            if (i >= 0) this._strokes.splice(i, 1);
        } else if (step.type === "erase") {
            step.items.slice().reverse().forEach(({ stroke, index }) =>
                this._strokes.splice(Math.min(index, this._strokes.length), 0, stroke));
        } else if (step.type === "clear") {
            this._strokes = step.strokes.concat(this._strokes);
        }
        this._save();
        if (!this._editing) this._showText();
        this._restyle();
    }

    // height of one line of text on screen (stage px) – the writing lines follow it
    _lineGap() {
        try {
            const a = this._textBox && this._textBox.get_first_child();
            const layout = a && a.clutter_text && a.clutter_text.get_layout();
            if (layout) {
                const n = layout.get_line_count(), [, log] = layout.get_pixel_extents();
                if (n > 0 && log.height > 0) return log.height / n;
            }
        } catch (e) { }
        return 18 * this._px();
    }

    // ink: smooth curves through the points, line width follows the pen pressure
    _paintInk(area) {
        const cr = area.get_context();
        try {
            const v = this._v;
            if (!v) return;
            const px = this._px();
            const [w, h] = area.get_surface_size();
            if (this.showLines) {                          // faint writing lines under the text lines
                const gap = this._lineGap();
                cr.setSourceRGBA(...this._rgbaArray(v.line));
                cr.setLineWidth(Math.max(1, Math.round(px)));
                for (let y = gap; y < h; y += gap) {
                    const yy = Math.round(y) + 0.5;
                    cr.moveTo(0, yy); cr.lineTo(w, yy);
                }
                cr.stroke();
            }
            cr.setLineCap(1);                              // Cairo.LineCap.ROUND
            cr.setLineJoin(1);                             // Cairo.LineJoin.ROUND
            for (const s of this._strokes) {
                const pts = s.p;
                if (!pts || pts.length < 2) continue;
                cr.setSourceRGBA(...this._rgbaArray(v.inks[s.c] || v.inks.ink));
                const width = (pr) => Math.max(0.6, s.w * px * (0.35 + 1.3 * pr));
                // midpoint smoothing; each piece gets its own width
                let [x0, y0, p0] = pts[0];
                let mx0 = x0, my0 = y0;
                for (let i = 1; i < pts.length; i++) {
                    const [x1, y1, p1] = pts[i];
                    const mx1 = (x0 + x1) / 2, my1 = (y0 + y1) / 2;
                    cr.setLineWidth(width((p0 + p1) / 2));
                    cr.moveTo(mx0 * px, my0 * px);
                    cr.curveTo(x0 * px, y0 * px, x0 * px, y0 * px, mx1 * px, my1 * px);
                    cr.stroke();
                    [x0, y0, p0, mx0, my0] = [x1, y1, p1, mx1, my1];
                }
                cr.setLineWidth(width(p0));
                cr.moveTo(mx0 * px, my0 * px);
                cr.lineTo(x0 * px, y0 * px);
                cr.stroke();
            }
        } finally {
            cr.$dispose();
        }
    }

    _rgbaArray(color) {
        const m = /rgba\((\d+),(\d+),(\d+),([\d.]+)\)/.exec(color);
        if (m) return [m[1] / 255, m[2] / 255, m[3] / 255, Number(m[4])];
        const c = hexRgb(color);
        return [c[0] / 255, c[1] / 255, c[2] / 255, 1];
    }

    // soft shadow: layered rounded rectangles around the card – costs almost nothing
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

    // ------------------------------------------------------------ clean up
    // Cinnamon removes an old desklet half a second late (fade-out). When the widget is reloaded,
    // the new copy has already registered its settings under the same id – finalize() would then
    // unregister the NEW copy and the settings dialog could no longer reach it. So only unregister
    // ourselves.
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
        if (this._screenGuard) { this._screenGuard.destroy(); this._screenGuard = null; }
        if (this._resizer) { this._resizer.destroy(); this._resizer = null; }
        for (const k of ["_fitRetryId", "_relayoutId", "_limitId", "_limitMoveTimer"]) if (this[k]) { GLib.source_remove(this[k]); this[k] = 0; }
        if (this._limitMoveId) { for (const id of this._limitMoveId) this.actor.disconnect(id); this._limitMoveId = null; }
        if (this._stroke) this._endStroke();
        if (this._editing) this._stopEditing();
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
            // removed from the desktop: keep the note as a backup instead of deleting it
            try {
                const file = Gio.File.new_for_path(this._path());
                if (this._text || this._strokes.length) {
                    const stamp = GLib.DateTime.new_now_local().format("%Y%m%d-%H%M%S");
                    file.set_display_name(`note-${this.instance_id}-removed-${stamp}.json`, null);
                } else if (file.query_exists(null)) {
                    file.delete(null);
                }
            } catch (e) {}
        }
        if (this.settings) this._releaseSettings();
        this._root = null;
    }
}

Object.assign(MonterraNotes.prototype, SizingMixin);

function main(metadata, deskletId) {
    return new MonterraNotes(metadata, deskletId);
}
