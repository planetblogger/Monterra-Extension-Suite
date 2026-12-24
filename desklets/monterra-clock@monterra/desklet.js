// Monterra Clock – time and date for the Cinnamon desktop, in the Monterra style.
//
// Lightweight: Cinnamon's own wall clock (the one behind the panel clock) wakes the widget once a
// minute – or once a second when seconds are shown. Each tick only changes the text of a few
// labels; the card is rebuilt only when the day changes or a setting changes. The wall clock also
// follows time-zone changes and wake-up from standby, so the time is never stale.

const { Clutter, GLib, Gio, Meta, St } = imports.gi;
const CinnamonDesktop = imports.gi.CinnamonDesktop;
const Cinnamon = imports.gi.Cinnamon;
const Desklet = imports.ui.desklet;
const Main = imports.ui.main;
const Settings = imports.ui.settings;
const PopupMenu = imports.ui.popupMenu;
const Util = imports.misc.util;
const Gettext = imports.gettext;
const Cairo = imports.cairo;

const UUID = "monterra-clock@monterra";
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
// layered shadow under the card: [spread, offset down, opacity] in px at 100 %
const SHADOW = [12, 10, 8, 6, 4, 2].map(spread => [spread, Math.round(spread * 0.8), 0.022]);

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
// darken (keeping the hue) until white text reads well – like Monterra's accent themes
function readable(hex, maxLum = 0.29) {
    let c = hexRgb(hex);
    for (let i = 0; i < 60 && lum(toHex(c)) > maxLum; i++) c = c.map(v => v * 0.97);
    return toHex(c);
}
function capitalize(s) { return s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s; }

// the cities offered in the settings (time zone -> name); names are translated for the label
const CITIES = {
    "Pacific/Honolulu": "Honolulu",
    "America/Anchorage": "Anchorage",
    "America/Los_Angeles": "Los Angeles",
    "America/Vancouver": "Vancouver",
    "America/Denver": "Denver",
    "America/Mexico_City": "Mexico City",
    "America/Chicago": "Chicago",
    "America/New_York": "New York",
    "America/Toronto": "Toronto",
    "America/Bogota": "Bogotá",
    "America/Santiago": "Santiago de Chile",
    "America/Sao_Paulo": "São Paulo",
    "America/Argentina/Buenos_Aires": "Buenos Aires",
    "Atlantic/Reykjavik": "Reykjavík",
    "UTC": "UTC",
    "Europe/London": "London",
    "Europe/Dublin": "Dublin",
    "Europe/Lisbon": "Lisbon",
    "Europe/Madrid": "Madrid",
    "Europe/Paris": "Paris",
    "Europe/Brussels": "Brussels",
    "Europe/Amsterdam": "Amsterdam",
    "Europe/Berlin": "Berlin",
    "Europe/Zurich": "Zurich",
    "Europe/Vienna": "Vienna",
    "Europe/Rome": "Rome",
    "Europe/Copenhagen": "Copenhagen",
    "Europe/Stockholm": "Stockholm",
    "Europe/Oslo": "Oslo",
    "Europe/Warsaw": "Warsaw",
    "Europe/Prague": "Prague",
    "Europe/Budapest": "Budapest",
    "Europe/Athens": "Athens",
    "Europe/Helsinki": "Helsinki",
    "Europe/Kyiv": "Kyiv",
    "Europe/Istanbul": "Istanbul",
    "Africa/Cairo": "Cairo",
    "Africa/Johannesburg": "Johannesburg",
    "Africa/Nairobi": "Nairobi",
    "Europe/Moscow": "Moscow",
    "Asia/Dubai": "Dubai",
    "Asia/Karachi": "Karachi",
    "Asia/Kolkata": "New Delhi",
    "Asia/Bangkok": "Bangkok",
    "Asia/Singapore": "Singapore",
    "Asia/Hong_Kong": "Hong Kong",
    "Asia/Shanghai": "Beijing",
    "Asia/Seoul": "Seoul",
    "Asia/Tokyo": "Tokyo",
    "Australia/Perth": "Perth",
    "Australia/Sydney": "Sydney",
    "Pacific/Auckland": "Auckland",
};

// city name -> time zone ("berlin" -> "Europe/Berlin"), from the system's time zone list; read once
let ZONES = null;
function zoneForCity(text) {
    if (!ZONES) {
        ZONES = {};
        for (const file of ["/usr/share/zoneinfo/zone1970.tab", "/usr/share/zoneinfo/zone.tab"]) {
            try {
                const [ok, bytes] = GLib.file_get_contents(file);
                if (!ok) continue;
                const text = typeof TextDecoder !== "undefined" ? new TextDecoder().decode(bytes) : imports.byteArray.toString(bytes);
                for (const line of text.split("\n")) {
                    if (!line || line[0] === "#") continue;
                    const id = line.split("\t")[2];
                    if (!id) continue;
                    const key = id.split("/").pop().replace(/_/g, " ").toLowerCase();
                    if (!ZONES[key]) ZONES[key] = id;
                }
            } catch (e) {}
        }
    }
    return ZONES[text.replace(/_/g, " ").trim().toLowerCase()] || null;
}

// "America/New_York" -> "New York"
function cityOf(zone) {
    const last = (zone || "").split("/").pop() || "";
    return last.replace(/_/g, " ");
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
class MonterraClock extends Desklet.Desklet {
    _init(metadata, deskletId) {
        super._init(metadata, deskletId);
        this._screenGuard = new ScreenGuard(this);
        this._resizer = new Resizer(this);
        this._liveSize = null;
        useVersionedTexts(metadata);
        this.metadata = metadata;
        this.setHeader(_("Clock"));

        this._renderLater = 0;
        this._zoomTimer = 0;
        this._zoomLive = null;       // zoom while Ctrl+wheel is turning, saved a moment later
        this._dayKey = "";
        this._zone = null;           // GLib.TimeZone, or null for the system time zone
        this._labels = null;         // the labels a tick changes

        this.settings = new Settings.DeskletSettings(this, UUID, deskletId);
        const bind = (key, prop, cb) => this.settings.bind(key, prop, cb ? cb.bind(this) : null);
        const q = () => this._queueRender();
        bind("label", "label", q);
        bind("zone", "zoneChoice", () => { this._loadZone(); q(); });
        bind("time-zone", "timeZone", () => { this._loadZone(); q(); });
        bind("size", "size", q);
        bind("clock-format", "clockFormat", q);
        bind("show-seconds", "showSeconds", () => { this._updateTicking(); q(); });
        bind("show-year", "showYear", q);
        bind("show-week", "showWeek", q);
        bind("scale", "zoom", () => { this._zoomLive = null; q(); });
        bind("card-width", "cardWidth", q);
        bind("card-height", "cardHeight", q);
        bind("style", "style", q);
        bind("accent", "accentChoice", q);
        bind("opacity", "opacity", q);
        bind("face", "face", q);
        bind("text-colour", "textColour", q);
        bind("night-face", "nightFace", () => this._repaintFace());

        this._themeSettings = new Gio.Settings({ schema_id: "org.cinnamon.theme" });
        this._themeId = this._themeSettings.connect("changed::name", q);
        this._desktopSettings = new Gio.Settings({ schema_id: "org.cinnamon.desktop.interface" });
        this._desktopId = this._desktopSettings.connect("changed::clock-use-24h", q);
        this._weekStartId = this._desktopSettings.connect("changed::first-day-of-week", q);

        // Cinnamon's wall clock: ticks on the full minute (or second) and after time-zone or
        // system-clock changes – no timer of our own needed
        this._clock = new CinnamonDesktop.WallClock();
        this._clockId = this._clock.connect("notify::clock", () => this._tick());

        // card in a frame; a soft shadow is drawn behind it once (see the To-Do widget)
        this._frame = new St.Widget({ layout_manager: new Clutter.BinLayout(), style_class: "mc-frame" });
        this._shadow = new St.DrawingArea({ x_expand: true, y_expand: true });
        this._shadow.connect("repaint", area => this._paintShadow(area));
        this._frame.add_child(this._shadow);
        this._root = new St.BoxLayout({ vertical: true, style_class: "mc-card" });
        this._frame.add_child(this._root);
        this.setContent(this._frame);

        this._menu.addAction(_("Date and time settings"), () => Util.spawnCommandLine("cinnamon-settings calendar"));
        this._menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._menu.addAction(_("Larger"), () => this._zoomBy(+ZOOM_STEP));
        this._menu.addAction(_("Smaller"), () => this._zoomBy(-ZOOM_STEP));
        this._zoomResetItem = this._menu.addAction(_("Original size (100 %)"), () => this._zoomBy(0));
        this._menu.addAction(_("Reset width and height"), () => this._resetCardSize());
        this._menu.connect("open-state-changed", (m, open) => {
            if (open) this._zoomResetItem.setSensitive(this._zoomPercent() !== 100);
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

        this._loadZone();
        this._updateTicking();
        this._render();
    }

    // ------------------------------------------------------------ time
    // "Europe/Berlin", or just a city such as "Berlin" or "New York"
    _loadZone() {
        const text = (this.zoneChoice === "other" ? (this.timeZone || "") : (this.zoneChoice || "")).trim();
        this._zone = null;
        this._zoneId = "";
        this._zoneUnknown = false;
        if (!text) return;
        const id = text.includes("/") ? text.replace(/ /g, "_") : zoneForCity(text);
        if (id) {
            try {
                // new_identifier() returns null for an unknown zone (GLib 2.68+); older GLib falls back to UTC
                this._zone = GLib.TimeZone.new_identifier ? GLib.TimeZone.new_identifier(id) : GLib.TimeZone.new(id);
            } catch (e) { this._zone = null; }
        }
        if (this._zone) this._zoneId = id;
        else this._zoneUnknown = true;              // shown on the widget – no log entry per typed letter
    }

    _now() {
        return this._zone ? GLib.DateTime.new_now(this._zone) : GLib.DateTime.new_now_local();
    }

    _use24h() {
        if (this.clockFormat === "24h") return true;
        if (this.clockFormat === "12h") return false;
        return this._desktopSettings.get_boolean("clock-use-24h");
    }

    // the wall clock ticks as finely as its format string asks for
    _updateTicking() {
        if (this._clock) this._clock.set_format_string(this.showSeconds ? "%H:%M:%S" : "%H:%M");
    }

    _tick() {
        if (!this._root) return;
        const now = this._now();
        if (now.format("%Y-%m-%d") !== this._dayKey) { this._queueRender(); return; }
        this._setTime(now);
    }

    _timeParts(now) {
        const h24 = this._use24h();
        return {
            main: h24 ? now.format("%H:%M") : now.format("%-l:%M"),
            seconds: this.showSeconds ? now.format(":%S") : "",
            ampm: h24 ? "" : now.format("%p"),
        };
    }

    _setTime(now) {
        this._repaintFace();
        const L = this._labels;
        if (!L) return;
        const p = this._timeParts(now);
        L.time.text = p.main;
        if (L.seconds) L.seconds.text = p.seconds;
        if (L.ampm) L.ampm.text = p.ampm;
        if (L.ghost) {                                   // same text = same width as the right column
            if (L.ghost.seconds) L.ghost.seconds.text = p.seconds;
            if (L.ghost.ampm) L.ghost.ampm.text = p.ampm;
        }
    }

    _repaintFace() {
        if (this._face) this._face.queue_repaint();
    }

    // "29. November" / "November 29" – the analog clock shows the weekday on its own line
    _dayMonthText(now) {
        return capitalize(now.format(this.showYear ? _("%B %-d, %Y") : _("%B %-d")));
    }

    _dateText(now, short) {
        let fmt;
        if (short) fmt = this.showYear ? _("%a, %b %-d, %Y") : _("%a, %b %-d");
        else fmt = this.showYear ? _("%A, %B %-d, %Y") : _("%A, %B %-d");
        return capitalize(now.format(fmt));
    }

    // ------------------------------------------------------------ look
    _zoomPercent() {
        const z = Math.round(Number(this._zoomLive !== null ? this._zoomLive : this.zoom));
        return z >= 50 && z <= 300 ? z : 100;
    }

    // Ctrl + wheel zoom × the fitting into a card of its own size (see _fitToCard)
    _zoom() {
        return this._zoomPercent() / 100 * (this._fitK || 1);
    }

    _sizeLimits() {                                  // px at 100 %
        return { minW: 120, minH: 80, maxW: 2400, maxH: 2000 };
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
        const style = ["accent", "theme", "light", "dark", "clear"].includes(this.style) ? this.style : "accent";
        const v = { style, name };
        if (style === "clear") {
            // no card: text and hands straight on the wallpaper, with a soft shadow so they stay readable
            v.clear = true;
            v.clearDark = this.textColour === "dark";
            v.cls = v.clearDark ? "mc-clear mc-clear-dark" : "mc-clear mc-clear-light";
            v.today = v.clearDark ? ["#1D1D1F", "#FFFFFF"] : ["#FFFFFF", "#1D1D1F"];
            v.hand = ACCENTS[name][v.clearDark ? 0 : 1];
            return v;
        }
        v.dark = style === "dark" || ((style === "theme" || style === "accent") && themeDark);
        const accent = ACCENTS[name][v.dark ? 1 : 0];
        // second hand of the analog clock: the accent colour, readable on a light face
        v.hand = name === "Yellow" ? mix(ACCENTS.Yellow[0], "#000000", 0.18) : readable(ACCENTS[name][0], 0.32);
        v.handNight = ACCENTS[name][1];
        if (style === "accent") {
            if (name === "Yellow") {                       // yellow keeps dark text, as in the theme
                v.top = v.dark ? mix(accent, "#000000", 0.10) : mix(accent, "#FFFFFF", 0.18);
                v.bottom = v.dark ? mix(accent, "#000000", 0.28) : mix(accent, "#000000", 0.04);
                v.cls = "mc-accent mc-accent-dark-text";
                v.today = ["#1D1D1F", v.top];              // today in the calendar: circle, number
            } else {
                const base = readable(accent);
                v.top = v.dark ? mix(base, "#000000", 0.12) : mix(base, "#FFFFFF", 0.16);
                v.bottom = v.dark ? mix(base, "#000000", 0.40) : mix(base, "#000000", 0.10);
                v.cls = "mc-accent";
                v.today = ["#FFFFFF", base];
            }
        } else {
            [v.top, v.bottom] = CARDS[v.dark ? "dark" : "light"];
            v.cls = v.dark ? "mc-dark" : "mc-light";
            const ink = v.dark ? accent : (name === "Yellow" ? mix(accent, "#000000", 0.25) : readable(accent, 0.2));
            v.today = name === "Yellow" ? [accent, "#1D1D1F"] : [v.dark ? accent : readable(accent), "#FFFFFF"];
            v.ink = ink;
        }
        return v;
    }

    _background(v) {
        if (v.clear) return "background: none;";
        const a = Math.max(0.4, Math.min(1, (Number(this.opacity) || 92) / 100));
        return `background-gradient-direction: vertical; background-gradient-start: ${rgba(v.top, a)}; `
             + `background-gradient-end: ${rgba(v.bottom, a)};`;
    }

    // physical pixels per logical px: Cinnamon's display scaling × the widget's own scale
    _px() {
        return (St.ThemeContext.get_for_stage(global.stage).scale_factor || 1) * this._zoom();
    }

    // layered rounded rectangles around the card – looks like a soft shadow, costs almost nothing
    _paintShadow(area) {
        const cr = area.get_context();
        try {
            if (!this._root || (this._v && this._v.clear)) return;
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
        this._fitK = 1;
        this._renderContent();
        this._fitToCard();
    }

    _renderContent() {
        this._root.destroy_all_children();
        this._face = null;
        this._labels = null;
        const v = this._v = this._variant();
        const size = ["small", "medium", "large"].includes(this.size) ? this.size : "medium";
        const analog = this.face === "analog";
        const now = this._now();
        this._dayKey = now.format("%Y-%m-%d");
        this._root.style_class = `mc-card mc-${size} ${analog ? "mc-analog" : "mc-digital"} ${v.cls}`;
        // the margin (room for the shadow) stays the same when the content is scaled to the card
        const mz = BASE_FONT * this._zoom() / (this._fitK || 1) / 13;
        this._root.style = `font-size: ${(BASE_FONT * this._zoom()).toFixed(2)}px; ` +
            `margin: ${(4 * mz).toFixed(2)}px ${(12 * mz).toFixed(2)}px ${(23 * mz).toFixed(2)}px ${(12 * mz).toFixed(2)}px; ` +
            this._background(v);
        // set it directly as well: St applies a new margin only at the next pointer movement
        const mp = this._basePx();
        Object.assign(this._root, { margin_top: 4 * mp, margin_right: 12 * mp, margin_bottom: 23 * mp, margin_left: 12 * mp });
        if (this._shadow) this._shadow.queue_repaint();
        // everything goes into an inner box that keeps its own size and sits in the middle of the card
        this._inner = new St.BoxLayout({ vertical: true, x_expand: true, y_expand: true,
                                         x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER });
        this._root.add_child(this._inner);

        if (analog) this._buildAnalog(now, v, size);
        else this._buildDigital(now, v, size);
        if (size === "large") {
            const month = this._buildMonth(now, v);
            month.x_align = Clutter.ActorAlign.CENTER;     // under the centred time or dial
            this._inner.add_child(month);
        }
    }

    // label: own text, or the city of a chosen time zone
    _labelText() {
        let label = (this.label || "").trim();
        if (!label && this._zone) label = CITIES[this._zoneId] ? _(CITIES[this._zoneId]) : cityOf(this._zoneId);
        if (this._zoneUnknown) label = _("Unknown time zone");             // own time is shown
        return label;
    }

    _labelActor(v, cls) {
        const text = this._labelText();
        if (!text) return null;
        const l = new St.Label({ text, style_class: "mc-label " + (cls || "") });
        if (v.ink) l.style = `color: ${v.ink};`;
        l.clutter_text.ellipsize = 3;
        return l;
    }

    // digital: date above the large time (small size: below), seconds and AM/PM small next to it.
    // Everything is centred; the large digits stay in the middle of the card even with seconds or
    // AM/PM: an invisible twin of that small column on the left balances the one on the right.
    _buildDigital(now, v, size) {
        const C = Clutter.ActorAlign.CENTER;
        const center = (actor) => {
            actor.x_align = C;
            if (actor.clutter_text) actor.clutter_text.line_alignment = 1;    // Pango.Alignment.CENTER
            return actor;
        };
        const label = this._labelActor(v);
        if (label) this._inner.add_child(center(label));
        const date = center(new St.Label({ text: this._dateText(now, size === "small"), style_class: "mc-date" }));
        if (size !== "small") this._inner.add_child(date);

        const row = center(new St.BoxLayout({ style_class: "mc-time-row" }));
        const sideColumn = (ghost) => {
            const box = new St.BoxLayout({ vertical: true, style_class: "mc-side", y_align: Clutter.ActorAlign.END });
            if (ghost) box.opacity = 0;
            const make = (cls) => { const l = new St.Label({ style_class: cls + " mc-dim" }); box.add_child(l); return l; };
            return {
                box,
                ampm: this._timeParts(now).ampm ? make("mc-ampm") : null,
                seconds: this.showSeconds ? make("mc-seconds") : null,
            };
        };
        const right = sideColumn(false);
        const left = sideColumn(true);
        const time = new St.Label({ style_class: "mc-time", y_align: Clutter.ActorAlign.END });
        const hasSide = right.box.get_n_children() > 0;
        if (hasSide) row.add_child(left.box);
        row.add_child(time);
        if (hasSide) row.add_child(right.box);
        this._inner.add_child(row);
        this._labels = { time, seconds: right.seconds, ampm: right.ampm, ghost: left };

        if (size === "small") this._inner.add_child(date);
        if (this.showWeek)
            this._inner.add_child(center(new St.Label({ text: _("Week %d").replace("%d", now.get_week_of_year()),
                                                       style_class: "mc-week mc-dim" })));
        this._setTime(now);
    }

    // analog: a round face; next to it (medium) or below it (large) weekday and date
    _buildAnalog(now, v, size) {
        const diameter = { small: 8.4615, medium: 8.6154, large: 12.3077 }[size];   // 110 / 112 / 160 px
        this._face = new St.DrawingArea({ style_class: "mc-face", x_align: Clutter.ActorAlign.CENTER,
                                          style: `width: ${diameter}em; height: ${diameter}em;` });
        this._face.connect("repaint", area => this._paintFace(area));

        const info = new St.BoxLayout({ vertical: true, style_class: "mc-info", y_align: Clutter.ActorAlign.CENTER });
        const label = this._labelActor(v);
        if (label) info.add_child(label);
        info.add_child(new St.Label({ text: capitalize(now.format("%A")), style_class: "mc-weekday mc-dim" }));
        info.add_child(new St.Label({ text: this._dayMonthText(now), style_class: "mc-daymonth" }));
        if (this.showWeek)
            info.add_child(new St.Label({ text: _("Week %d").replace("%d", now.get_week_of_year()),
                                          style_class: "mc-week mc-dim" }));

        if (size === "medium") {
            const row = new St.BoxLayout({ style_class: "mc-analog-row" });
            row.add_child(this._face);
            row.add_child(info);
            this._inner.add_child(row);
        } else if (size === "large") {
            this._inner.add_child(this._face);
            info.add_style_class_name("mc-info-below");
            info.x_align = Clutter.ActorAlign.CENTER;      // centred under the dial
            for (const child of info.get_children()) child.x_align = Clutter.ActorAlign.CENTER;
            this._inner.add_child(info);
        } else {                                          // small: the face, the city under it
            this._inner.add_child(this._face);
            const l = this._labelActor(v, "mc-label-below");
            if (l) { l.x_align = Clutter.ActorAlign.CENTER; this._inner.add_child(l); }
        }
        this._repaintFace();
    }

    _paintFace(area) {
        const cr = area.get_context();
        try {
            const v = this._v;
            if (!v) return;
            const [w, h] = area.get_surface_size();
            if (w < 8 || h < 8) return;
            const R = Math.min(w, h) / 2 - 2, cx = w / 2, cy = h / 2;
            const now = this._now();
            const hour = now.get_hour(), min = now.get_minute(), sec = now.get_second();
            const night = this.nightFace && (hour >= 18 || hour < 6);

            let face, ink, dim, hand, shade;
            if (v.clear) {
                face = null;
                ink = v.clearDark ? [0.11, 0.11, 0.12] : [1, 1, 1];
                shade = v.clearDark ? [1, 1, 1, 0.45] : [0, 0, 0, 0.40];
                hand = hexRgb(v.hand).map(c => c / 255);
            } else {
                const darkFace = night || v.style === "dark" || (v.style === "theme" && v.dark);
                face = darkFace ? [0.11, 0.11, 0.12] : [1, 1, 1];
                ink = darkFace ? [0.95, 0.95, 0.97] : [0.11, 0.11, 0.12];
                shade = [0, 0, 0, darkFace ? 0.35 : 0.16];
                hand = hexRgb(darkFace ? v.handNight : v.hand).map(c => c / 255);
            }
            dim = 0.38;

            // face
            if (face) {
                cr.arc(cx, cy, R, 0, 2 * Math.PI);
                cr.setSourceRGB(...face);
                cr.fillPreserve();
                cr.setLineWidth(Math.max(1, R * 0.012));            // fine edge, so a white dial on a light card has a rim
                cr.setSourceRGBA(0, 0, 0, face[0] > 0.5 ? 0.10 : 0.0);
                cr.stroke();
            }

            // minute marks; the hours a little stronger
            cr.setLineCap(Cairo.LineCap.ROUND);
            for (let i = 0; i < 60; i++) {
                const a = i / 60 * 2 * Math.PI, hourMark = i % 5 === 0;
                const r1 = R * 0.94, r2 = R * (hourMark ? 0.86 : 0.895);
                const draw = (dx, dy, col) => {
                    cr.moveTo(cx + dx + Math.sin(a) * r1, cy + dy - Math.cos(a) * r1);
                    cr.lineTo(cx + dx + Math.sin(a) * r2, cy + dy - Math.cos(a) * r2);
                    cr.setLineWidth(R * (hourMark ? 0.022 : 0.011));
                    cr.setSourceRGBA(...col);
                    cr.stroke();
                };
                if (v.clear) draw(0, R * 0.012, shade);
                draw(0, 0, [...ink, hourMark ? 0.70 : dim]);
            }

            // numerals 1–12
            cr.selectFontFace("Inter Display", Cairo.FontSlant.NORMAL, Cairo.FontWeight.BOLD);
            cr.setFontSize(R * 0.205);
            for (let n = 1; n <= 12; n++) {
                const a = n / 12 * 2 * Math.PI, rr = R * 0.69;
                const ext = cr.textExtents(String(n));
                const x = cx + Math.sin(a) * rr - ext.width / 2 - ext.xBearing;
                const y = cy - Math.cos(a) * rr - ext.height / 2 - ext.yBearing;
                if (v.clear) { cr.moveTo(x, y + R * 0.015); cr.setSourceRGBA(...shade); cr.showText(String(n)); }
                cr.moveTo(x, y);
                cr.setSourceRGBA(...ink, 1);
                cr.showText(String(n));
            }

            // hands: a soft shadow first, then the hand
            const handLine = (angle, back, len, width, col) => {
                const sx = Math.sin(angle), sy = -Math.cos(angle);
                const stroke = (dy, c) => {
                    cr.moveTo(cx - sx * back, cy - sy * back + dy);
                    cr.lineTo(cx + sx * len, cy + sy * len + dy);
                    cr.setLineWidth(width);
                    cr.setSourceRGBA(...c);
                    cr.stroke();
                };
                stroke(R * 0.025, shade);
                stroke(0, col);
            };
            const showSec = this.showSeconds;
            const aHour = ((hour % 12) + min / 60) / 12 * 2 * Math.PI;
            const aMin = (min + (showSec ? sec / 60 : 0)) / 60 * 2 * Math.PI;
            handLine(aHour, R * 0.08, R * 0.50, R * 0.075, [...ink, 1]);
            handLine(aMin, R * 0.08, R * 0.80, R * 0.05, [...ink, 1]);
            if (showSec) {
                handLine(sec / 60 * 2 * Math.PI, R * 0.18, R * 0.88, R * 0.018, [...hand, 1]);
                cr.arc(cx, cy, R * 0.055, 0, 2 * Math.PI);
                cr.setSourceRGB(...hand);
                cr.fill();
            } else {
                cr.arc(cx, cy, R * 0.06, 0, 2 * Math.PI);
                cr.setSourceRGB(...ink);
                cr.fill();
            }
            cr.arc(cx, cy, R * 0.022, 0, 2 * Math.PI);
            cr.setSourceRGB(...(face || (v.clearDark ? [1, 1, 1] : [0.11, 0.11, 0.12])));
            cr.fill();
        } finally {
            cr.$dispose();
        }
    }

    // a small month calendar, today marked
    _buildMonth(now, v) {
        const box = new St.BoxLayout({ vertical: true, style_class: "mc-month" });
        const weekStart = Cinnamon.util_get_week_start();             // 0 = Sunday, 1 = Monday …
        const first = GLib.DateTime.new(now.get_timezone(), now.get_year(), now.get_month(), 1, 12, 0, 0);
        const days = first.add_months(1).add_days(-1).get_day_of_month();
        const offset = ((first.get_day_of_week() % 7) - weekStart + 7) % 7;   // 0–6 empty cells first

        const head = new St.BoxLayout({ style_class: "mc-week-row" });
        for (let i = 0; i < 7; i++) {
            // a date that falls on the wanted weekday, for the localised short name
            const d = first.add_days(((weekStart + i) % 7 - first.get_day_of_week() % 7 + 7) % 7);
            const name = capitalize(d.format("%a").replace(".", "")).slice(0, 2);
            head.add_child(new St.Label({ text: name, style_class: "mc-cell mc-head mc-dim" }));
        }
        box.add_child(head);

        const today = now.get_day_of_month();
        let rowBox = null;
        for (let i = 0; i < offset + days; i++) {
            if (i % 7 === 0) { rowBox = new St.BoxLayout({ style_class: "mc-week-row" }); box.add_child(rowBox); }
            const day = i - offset + 1;
            const cell = new St.Label({ text: day > 0 ? String(day) : "", style_class: "mc-cell" });
            if (day === today) {
                cell.add_style_class_name("mc-today");
                cell.style = `background-color: ${v.today[0]}; color: ${v.today[1]};`;
            } else if (day > 0) {
                const wd = (i % 7 + weekStart) % 7;                    // 0 = Sunday, 6 = Saturday
                if (wd === 0 || wd === 6) cell.add_style_class_name("mc-weekend");
            }
            rowBox.add_child(cell);
        }
        // fill the last row so every row has the same width
        while (rowBox && rowBox.get_n_children() < 7) rowBox.add_child(new St.Label({ text: "", style_class: "mc-cell" }));
        return box;
    }

    // ------------------------------------------------------------ clean up
    // Cinnamon removes an old desklet half a second late (fade-out). When the widget is reloaded
    // (update, "Reload"), the new copy has already registered its settings under the same id –
    // finalize() would then unregister the NEW copy. So only unregister ourselves.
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

    on_desklet_removed() {
        if (this._screenGuard) { this._screenGuard.destroy(); this._screenGuard = null; }
        if (this._resizer) { this._resizer.destroy(); this._resizer = null; }
        for (const k of ["_fitRetryId", "_relayoutId", "_limitId", "_limitMoveTimer"]) if (this[k]) { GLib.source_remove(this[k]); this[k] = 0; }
        if (this._limitMoveId) { for (const id of this._limitMoveId) this.actor.disconnect(id); this._limitMoveId = null; }
        if (this._clockId) { this._clock.disconnect(this._clockId); this._clockId = 0; }
        this._clock = null;
        if (this._renderLater) { Meta.later_remove(this._renderLater); this._renderLater = 0; }
        if (this._zoomTimer) { GLib.source_remove(this._zoomTimer); this._zoomTimer = 0; }
        if (this._themeId) { this._themeSettings.disconnect(this._themeId); this._themeId = 0; }
        if (this._desktopId) { this._desktopSettings.disconnect(this._desktopId); this._desktopId = 0; }
        if (this._weekStartId) { this._desktopSettings.disconnect(this._weekStartId); this._weekStartId = 0; }
        if (this.settings) this._releaseSettings();
        this._labels = null;
        this._face = null;
        this._root = null;
        this._shadow = null;
    }
}

Object.assign(MonterraClock.prototype, SizingMixin);

function main(metadata, deskletId) {
    return new MonterraClock(metadata, deskletId);
}
