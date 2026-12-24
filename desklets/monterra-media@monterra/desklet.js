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
const Cinnamon = imports.gi.Cinnamon;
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

const ZOOM_STEP = 10;       // % per Ctrl+wheel notch or menu click
const BASE_FONT = 13;       // font-size of the card at 100 % – every size in stylesheet.css is in em
const MAX_LIST_PX = 560;    // list height without a height of its own (px at 100 %), then it scrolls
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
    // maxHeightEm null: the list fills the free height of the card (the card has a fixed height)
    const fill = maxHeightEm === null || maxHeightEm === undefined;
    const scroll = new St.ScrollView({ style_class: `${prefix}-scroll`, x_expand: true, y_expand: fill,
                                       style: fill ? "" : `max-height: ${maxHeightEm.toFixed(3)}em;` });
    scroll.set_policy(St.PolicyType.NEVER, St.PolicyType.EXTERNAL);
    scroll.add_actor(content);
    const adj = scroll.vscroll.adjustment;

    const track = new St.Widget({ style_class: `${prefix}-track`, reactive: true, y_expand: true });
    const thumb = new St.Widget({ style_class: `${prefix}-thumb`, reactive: true });
    track.add_child(thumb);

    const box = new St.BoxLayout({ style_class: `${prefix}-scroll-box`, x_expand: true, y_expand: fill });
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
        if (owner._endScrollDrag) owner._endScrollDrag();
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
class MonterraMedia extends Desklet.Desklet {
    _init(metadata, deskletId) {
        super._init(metadata, deskletId);
        this._screenGuard = new ScreenGuard(this);
        this._resizer = new Resizer(this);
        this._liveSize = null;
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
        bind("card-width", "cardWidth", q);
        bind("card-height", "cardHeight", q);
        bind("style", "style", q);
        bind("accent", "accentChoice", q);
        bind("opacity", "opacity", q);
        bind("recent-first", "recentFirst", () => { this._resort(); q(); });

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
        this._menu.addAction(_("Reset width and height"), () => this._resetCardSize());
        this._menu.connect("open-state-changed", (m, open) => {
            if (!open) return;
            this._restoreItem.setSensitive(!!this._lastDeleted);
            this._zoomResetItem.setSensitive(this._zoomPercent() !== 100);
        });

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
        // only typing in this very entry counts: when the list is drawn again, the old entry gets its
        // hint back as text (Cinnamon 6.0) – that must not end up in the next task
        ct.connect("text-changed", () => { if (this._editing === ed && ct.has_key_focus()) ed.text = ct.get_text(); });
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

    // without a height of its own the list grows up to this (px at 100 %), then it scrolls

    _sizeLimits() {                                  // px at 100 %
        return { minW: 330, minH: 150, maxW: 1600, maxH: 1800 };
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
        this._applyCardSize();
        const fixedHeight = this._cardSize()[1] > 0;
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
        if (!items.length && !this._editing) {
            const hint = new St.Label({ text: this._items.length ? _("No series here yet – add one with \"New series\".")
                                                                 : _("Add the series you are watching – then just click season, disc and episode."),
                                        style_class: "mm-empty mm-dim" });
            hint.clutter_text.line_wrap = true;
            hint.clutter_text.ellipsize = 0;
            list.add_child(hint);
        }
        // A height of its own: the list fills the card; otherwise it grows up to MAX_LIST_PX.
        // Longer lists scroll (wheel or scroll bar), the header stays in place.
        // An empty list (only the hint) is shown as it is, so the hint can wrap freely.
        if (!items.length) {
            list.y_expand = fixedHeight;
            this._root.add_child(list);
        } else {
            // (and never past the bottom of the screen, see _limitToScreen)
            const maxPx = Math.min(MAX_LIST_PX, this._screenMaxPx || Infinity);
            const scroller = makeScroller(this, list, fixedHeight ? null : maxPx / BASE_FONT, "mm");
            this._root.add_child(scroller.box);
            if (!fixedHeight) this._limitToScreen(scroller.box, 120);
            this._scroll = scroller;
            const pos = this._scrollPos || 0;
            if (pos > 0) {
                const adj = scroller.adj;
                const id = adj.connect("changed", () => {    // once the new list has its size
                    if (adj.page_size <= 0) return;
                    adj.disconnect(id);
                    if (adj.upper > adj.page_size) adj.value = Math.min(pos, adj.upper - adj.page_size);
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
                    // the first click of the double-click has folded or unfolded it: undo that
                    if (this._open.has(item.id)) this._open.delete(item.id);
                    else this._open.add(item.id);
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
                b.connect("clicked", () => this._set(item, "medium", m));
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
        if (this._screenGuard) { this._screenGuard.destroy(); this._screenGuard = null; }
        if (this._resizer) { this._resizer.destroy(); this._resizer = null; }
        for (const k of ["_fitRetryId", "_relayoutId", "_limitId", "_limitMoveTimer"]) if (this[k]) { GLib.source_remove(this[k]); this[k] = 0; }
        if (this._limitMoveId) { for (const id of this._limitMoveId) this.actor.disconnect(id); this._limitMoveId = null; }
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

Object.assign(MonterraMedia.prototype, SizingMixin);

function main(metadata, deskletId) {
    return new MonterraMedia(metadata, deskletId);
}
