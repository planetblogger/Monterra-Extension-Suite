// Monterra Weather – an elegant weather widget for the Cinnamon desktop.
//
// Lightweight by design: runs inside Cinnamon (no extra process), one small HTTPS request
// per update interval, no polling in between. The last answer is cached, so the widget
// shows the weather immediately after login – even when the network is not up yet.
//
// Weather data: Open-Meteo.com (CC BY 4.0), free, no account or API key.
// Location: a city name, coordinates, or – when empty – the city of the system time zone.

const { Clutter, GLib, Gio, Meta, St, Soup } = imports.gi;
const PopupMenu = imports.ui.popupMenu;
const Desklet = imports.ui.desklet;
const Main = imports.ui.main;
const Settings = imports.ui.settings;
const Tooltips = imports.ui.tooltips;
const Gettext = imports.gettext;

const UUID = "monterra-weather@monterra";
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

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const HOURS = 6;            // columns in the hourly forecast ("Now" + 5)
const DAYS = 5;             // rows in the daily forecast
const BAR_W = 96;           // width of the temperature range bar (logical px)
const BAR_H = 5;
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

// Light and dark card, like Monterra's notification cards
const CARDS = {
    light: ["#F8F8FA", "#EEEEF1"],
    dark: ["#2E2E31", "#202023"],
};

// WMO weather code -> [icon, text, weather group]; the icon/text may differ by day and night
function describe(code, isDay) {
    const d = !!isDay;
    switch (code) {
    case 0: return [d ? "clear-day" : "clear-night", d ? _("Sunny") : _("Clear"), "clear"];
    case 1: return [d ? "clear-day" : "clear-night", d ? _("Mostly Sunny") : _("Mostly Clear"), "clear"];
    case 2: return [d ? "partly-day" : "partly-night", _("Partly Cloudy"), "partly"];
    case 3: return ["cloudy", _("Cloudy"), "cloudy"];
    case 45: case 48: return ["fog", _("Fog"), "fog"];
    case 51: case 53: case 55: return ["drizzle", _("Drizzle"), "rain"];
    case 56: case 57: return ["sleet", _("Freezing Drizzle"), "rain"];
    case 61: case 63: return ["rain", _("Rain"), "rain"];
    case 65: return ["heavy-rain", _("Heavy Rain"), "rain"];
    case 66: case 67: return ["sleet", _("Freezing Rain"), "rain"];
    case 71: case 73: return ["snow", _("Snow"), "snow"];
    case 75: return ["snow", _("Heavy Snow"), "snow"];
    case 77: return ["snow", _("Snow Grains"), "snow"];
    case 80: case 81: return [d ? "showers-day" : "showers-night", _("Showers"), "rain"];
    case 82: return ["heavy-rain", _("Heavy Showers"), "rain"];
    case 85: case 86: return ["snow", _("Snow Showers"), "snow"];
    case 95: case 97: return ["thunder", _("Thunderstorm"), "storm"];
    case 96: case 99: return ["thunder", _("Thunderstorm with Hail"), "storm"];
    default: return ["cloudy", "–", "cloudy"];
    }
}

// ---------------------------------------------------------------- small helpers
function hexRgb(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [128, 128, 128];
}
function rgba(color, alpha) {
    const c = color.startsWith("#") ? hexRgb(color) : color.replace(/[^\d,]/g, "").split(",").map(Number);
    return `rgba(${c[0]},${c[1]},${c[2]},${alpha.toFixed(3)})`;
}
function mix(a, b, t) {
    const x = hexRgb(a), y = hexRgb(b);
    return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
function lum(hex) {
    const lin = hexRgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
// darken (keeping the hue) until white text reads well – like Monterra's accent themes
function readable(hex, maxLum = 0.29) {
    let c = hexRgb(hex);
    for (let i = 0; i < 60 && lum("#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("")) > maxLum; i++)
        c = c.map(v => v * 0.97);
    return "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
}
function deg(v) { const n = Math.round(v); return (n < 0 ? "\u2212" + -n : String(n)) + "°"; }
function decode(bytes) {
    const data = bytes.get_data ? bytes.get_data() : bytes;
    if (typeof TextDecoder !== "undefined") return new TextDecoder("utf-8").decode(data);
    return imports.byteArray.toString(data);
}
function timeZoneCity() {
    let id = "";
    try { id = GLib.TimeZone.new_local().get_identifier(); } catch (e) {}
    if (!id || !id.includes("/")) {
        try {
            const link = GLib.file_read_link("/etc/localtime");
            const i = link.indexOf("zoneinfo/");
            if (i >= 0) id = link.slice(i + 9);
        } catch (e) {}
    }
    if (!id || !id.includes("/") || id.startsWith("Etc/")) return "";
    return id.split("/").pop().replace(/_/g, " ");
}

// ---------------------------------------------------------------- the desklet
class MonterraWeather extends Desklet.Desklet {
    _init(metadata, deskletId) {
        super._init(metadata, deskletId);
        useVersionedTexts(metadata);
        this.metadata = metadata;
        this.setHeader(_("Weather"));

        this._timer = 0;
        this._debounce = 0;
        this._netTimer = 0;
        this._busy = false;
        this._pending = false;       // another update was asked for while one was running
        this._lastOk = false;
        this._error = null;          // null | "network" | "location"
        this._cache = null;
        this._cancellable = new Gio.Cancellable();
        this._session = new Soup.Session({ timeout: 20, user_agent: "Monterra-Weather/" + (metadata.version || "1.0") });

        this.settings = new Settings.DeskletSettings(this, UUID, deskletId);
        const bind = (key, prop, cb) => this.settings.bind(key, prop, cb ? cb.bind(this) : null);
        bind("location", "location", this._scheduleRefresh);
        // several settings can change at once – draw once per frame, not once per setting
        const q = () => this._queueRender();
        this._renderLater = 0;
        this._zoomTimer = 0;
        this._zoomLive = null;       // zoom while Ctrl+wheel is turning, saved a moment later
        bind("display-name", "displayName", q);
        bind("size", "size", q);
        bind("style", "style", q);
        bind("accent", "accentChoice", q);
        bind("opacity", "opacity", q);
        bind("scale", "zoom", () => { this._zoomLive = null; q(); });
        bind("show-details", "showDetails", q);
        bind("units", "units", this._scheduleRefresh);
        bind("interval", "interval", this._startTimer);
        bind("resolved-query", "resolvedQuery");
        bind("resolved-name", "resolvedName");
        bind("resolved-lat", "resolvedLat");
        bind("resolved-lon", "resolvedLon");

        this._themeSettings = new Gio.Settings({ schema_id: "org.cinnamon.theme" });
        this._themeId = this._themeSettings.connect("changed::name", () => this._queueRender());
        try {
            this._ifaceSettings = new Gio.Settings({ schema_id: "org.cinnamon.desktop.interface" });
            this._clockId = this._ifaceSettings.connect("changed::clock-use-24h", () => this._render());
        } catch (e) { this._ifaceSettings = null; }

        // The card sits in a frame; behind it a soft shadow is drawn once (and again only when
        // the size changes). A CSS box-shadow would be blurred by the processor on every change –
        // at 4K that took about half a second each time and made the widget feel sluggish.
        this._frame = new St.Widget({ layout_manager: new Clutter.BinLayout(), style_class: "mw-frame" });
        this._shadow = new St.DrawingArea({ x_expand: true, y_expand: true });
        this._shadow.connect("repaint", area => this._paintShadow(area));
        this._frame.add_child(this._shadow);
        this._root = new St.BoxLayout({ vertical: true, style_class: "mw-card" });
        this._frame.add_child(this._root);
        this.setContent(this._frame);
        this._tooltip = new Tooltips.Tooltip(this.actor, "");

        this._menu.addAction(_("Update now"), () => this.refreshNow());
        this._menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._menu.addAction(_("Larger"), () => this._zoomBy(+ZOOM_STEP));
        this._menu.addAction(_("Smaller"), () => this._zoomBy(-ZOOM_STEP));
        this._zoomResetItem = this._menu.addAction(_("Original size (100 %)"), () => this._zoomBy(0));
        this._menu.connect("open-state-changed", (m, open) => {
            if (open) this._zoomResetItem.setSensitive(this._zoomPercent() !== 100);
        });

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

        // network back (login, resume, Wi-Fi) -> update if the data is old or the last try failed
        this._net = Gio.NetworkMonitor.get_default();
        this._netId = this._net.connect("network-changed", (m, available) => {
            if (!available) return;
            if (this._netTimer) GLib.source_remove(this._netTimer);
            this._netTimer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, 4, () => {
                this._netTimer = 0;
                if (!this._lastOk || this._isStale()) this._update();
                return GLib.SOURCE_REMOVE;
            });
        });

        this._loadCache();
        this._render();
        this._startTimer();
        // first update a moment after login, so the desktop comes up without waiting for us
        this._debounce = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, 3, () => {
            this._debounce = 0;
            if (!this._cacheMatches() || this._isStale()) this._update();
            else this._lastOk = true;
            return GLib.SOURCE_REMOVE;
        });
    }

    // ------------------------------------------------------------ settings callbacks
    refreshNow() {
        this._startTimer();
        this._update();
    }

    _scheduleRefresh() {
        // the settings entry saves while typing – wait until the user pauses (also merges
        // several changes made in a row into one update)
        if (this._debounce) GLib.source_remove(this._debounce);
        this._debounce = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1500, () => {
            this._debounce = 0;
            this.refreshNow();
            return GLib.SOURCE_REMOVE;
        });
    }

    _startTimer() {
        if (this._timer) GLib.source_remove(this._timer);
        const minutes = Math.max(10, Number(this.interval) || 20);
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, minutes * 60, () => {
            this._update();
            return GLib.SOURCE_CONTINUE;
        });
    }

    // ------------------------------------------------------------ data
    _query() {
        const q = (this.location || "").trim();
        return q || timeZoneCity();
    }

    _cachePath() {
        return GLib.build_filenamev([GLib.get_user_cache_dir(), "monterra-weather", `desklet-${this.instance_id}.json`]);
    }

    _loadCache() {
        try {
            const [ok, bytes] = GLib.file_get_contents(this._cachePath());
            if (ok) this._cache = JSON.parse(decode(bytes));
        } catch (e) { this._cache = null; }
    }

    _saveCache() {
        try {
            const path = this._cachePath();
            GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o700);
            GLib.file_set_contents(path, JSON.stringify(this._cache));
        } catch (e) { global.logWarning(`${UUID}: could not write cache: ${e.message}`); }
    }

    _cacheMatches() {
        return !!(this._cache && this._cache.data && this._cache.query === this._query()
                  && this._cache.units === this.units);
    }

    _isStale() {
        if (!this._cache || !this._cache.fetched) return true;
        const age = Date.now() / 1000 - this._cache.fetched;
        return age > Math.max(10, Number(this.interval) || 20) * 60 - 30;
    }

    _get(url, callback) {
        const msg = Soup.Message.new("GET", url);
        if (!msg) { callback(null); return; }
        this._session.send_and_read_async(msg, GLib.PRIORITY_DEFAULT, this._cancellable, (session, res) => {
            let json = null;
            try {
                const bytes = session.send_and_read_finish(res);
                if (msg.get_status() === 200) json = JSON.parse(decode(bytes));
                else global.logWarning(`${UUID}: HTTP ${msg.get_status()} for ${url}`);
            } catch (e) {
                if (this._cancellable.is_cancelled()) return;
                global.logWarning(`${UUID}: ${e.message}`);
            }
            callback(json);
        });
    }

    // find coordinates for the query: coordinates as text, the last search, or a new search
    _resolve(query, callback) {
        const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(query);
        if (m) {
            callback({ lat: parseFloat(m[1]), lon: parseFloat(m[2]), name: `${m[1]}, ${m[2]}` });
            return;
        }
        if (this.resolvedQuery === query && this.resolvedName) {
            callback({ lat: this.resolvedLat, lon: this.resolvedLon, name: this.resolvedName });
            return;
        }
        const parts = query.split(",").map(s => s.trim()).filter(s => s);
        const name = parts.shift() || query;
        const hint = parts.join(" ").toLowerCase();
        const lang = (GLib.get_language_names()[0] || "en").slice(0, 2).replace(/^[CP]$/, "en");
        const url = `${GEOCODE_URL}?name=${encodeURIComponent(name)}&count=10&language=${lang}&format=json`;
        this._get(url, json => {
            if (!json) { callback(null, "network"); return; }
            const list = json.results || [];
            if (!list.length) { callback(null, "location"); return; }
            let hit = list[0];
            if (hint) {
                const match = list.find(r => [r.country, r.country_code, r.admin1, r.admin2, r.admin3]
                    .some(v => v && String(v).toLowerCase().startsWith(hint)));
                if (match) hit = match;
            }
            const place = { lat: hit.latitude, lon: hit.longitude, name: hit.name };
            this.settings.setValue("resolved-query", query);
            this.settings.setValue("resolved-name", place.name);
            this.settings.setValue("resolved-lat", place.lat);
            this.settings.setValue("resolved-lon", place.lon);
            callback(place);
        });
    }

    _update() {
        if (this._busy) { this._pending = true; return; }
        const query = this._query();
        if (!query) { this._error = "location"; this._render(); return; }
        this._busy = true;
        this._resolve(query, (place, err) => {
            if (!place) { this._finish(false, err); return; }
            const imperial = this.units === "imperial";
            const url = `${FORECAST_URL}?latitude=${place.lat.toFixed(4)}&longitude=${place.lon.toFixed(4)}`
                + "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m"
                + "&hourly=temperature_2m,weather_code,is_day&forecast_hours=12"
                + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
                + `&forecast_days=${DAYS}&timezone=auto`
                + (imperial ? "&temperature_unit=fahrenheit&wind_speed_unit=mph" : "");
            this._get(url, json => {
                if (!json || !json.current) { this._finish(false, "network"); return; }
                this._cache = { query, name: place.name, units: this.units, fetched: Math.floor(Date.now() / 1000), data: json };
                this._saveCache();
                this._finish(true, null);
            });
        });
    }

    _finish(ok, err) {
        this._busy = false;
        this._lastOk = ok;
        this._error = ok ? null : err;
        this._render();
        if (this._pending && this._root) {
            this._pending = false;
            this._update();
        }
    }

    // ------------------------------------------------------------ look
    // colours of the card: background, text mode, icons, highlights and bars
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
            // like Monterra's app symbols: the accent as a soft vertical gradient
            if (name === "Yellow") {                       // yellow keeps dark text, as in the theme
                v.top = v.dark ? mix(accent, "#000000", 0.10) : mix(accent, "#FFFFFF", 0.18);
                v.bottom = v.dark ? mix(accent, "#000000", 0.28) : mix(accent, "#000000", 0.04);
                v.cls = "mw-accent mw-accent-dark-text";
                v.ink = "#1D1D1F";
            } else {
                const base = readable(accent);
                v.top = v.dark ? mix(base, "#000000", 0.12) : mix(base, "#FFFFFF", 0.16);
                v.bottom = v.dark ? mix(base, "#000000", 0.40) : mix(base, "#000000", 0.10);
                v.cls = "mw-accent";
                v.ink = "#FFFFFF";
            }
            v.icon = v.ink;                                 // white symbols on the accent
            v.hi = v.ink;
            v.bar = [rgba(v.ink, 0.55), rgba(v.ink, 1)];
        } else {
            [v.top, v.bottom] = CARDS[v.dark ? "dark" : "light"];
            v.cls = v.dark ? "mw-dark" : "mw-light";
            const ink = v.dark ? accent : (name === "Yellow" ? mix(accent, "#000000", 0.25) : readable(accent, 0.2));
            v.icon = ink;                                   // symbols in the accent colour
            v.hi = ink;
            v.bar = [mix(ink, v.dark ? "#202023" : "#FFFFFF", 0.45), ink];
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
                             style_class: cls || "",
                             style: `color: ${this._v ? this._v.icon : "#ffffff"};` });
    }

    // "Scale" setting: 50–300 %, on top of Cinnamon's own display scaling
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

    _hiLabel(text, cls, props) {
        const l = this._label(text, cls, props);
        l.style = `color: ${this._v.hi};`;
        return l;
    }

    _label(text, cls, props) {
        return new St.Label(Object.assign({ text: String(text), style_class: cls }, props || {}));
    }

    _hourFormat() {
        const use24 = this._ifaceSettings ? this._ifaceSettings.get_boolean("clock-use-24h") : true;
        return use24 ? _("%H:00") : "%l %p";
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
        const size = ["small", "medium", "large"].includes(this.size) ? this.size : "medium";
        const data = this._cacheMatches() ? this._cache.data : null;

        this._root.style_class = `mw-card mw-${size} ${v.cls}`;
        // the whole card is sized in em (stylesheet.css): one font-size scales everything
        this._root.style = `font-size: ${(BASE_FONT * this._zoom()).toFixed(2)}px; ` + this._background(v);
        this._styleShadows();

        if (data) this._buildWeather(data, size, v);
        else this._buildMessage(size);
        this._updateTooltip();
    }

    _placeName() {
        const custom = (this.displayName || "").trim();
        if (custom) return custom;
        if (this._cache && this._cacheMatches()) return this._cache.name;
        return this._query() || _("Weather");
    }

    _buildMessage(size) {
        const box = new St.BoxLayout({ vertical: true, y_expand: true, style_class: "mw-message" });
        const center = { x_align: Clutter.ActorAlign.CENTER };
        box.add_child(this._label(this._placeName(), "mw-city"));
        let title = _("Loading weather…"), hint = "";
        if (this._error === "location") {
            title = _("Location not found");
            hint = _("Right-click → Configure… to choose a place.");
        } else if (this._error === "network") {
            title = _("No connection");
            hint = _("The weather will appear as soon as the internet is reachable.");
        }
        const icon = this._icon(this._error ? "cloudy" : "partly-day", size === "small" ? 40 : 50, "mw-message-icon");
        icon.x_align = Clutter.ActorAlign.CENTER;
        box.add_child(icon);
        box.add_child(this._label(title, "mw-cond", center));
        if (hint) {
            const l = this._label(hint, "mw-dim mw-hint", center);
            l.clutter_text.line_wrap = true;
            l.clutter_text.ellipsize = 0;              // Pango.EllipsizeMode.NONE
            l.clutter_text.line_alignment = 1;         // Pango.Alignment.CENTER
            box.add_child(l);
        }
        this._root.add_child(box);
    }

    _buildWeather(data, size, v) {
        const cur = data.current;
        const daily = data.daily || {};
        const [icon, text] = describe(cur.weather_code, cur.is_day);
        const hi = daily.temperature_2m_max ? daily.temperature_2m_max[0] : null;
        const lo = daily.temperature_2m_min ? daily.temperature_2m_min[0] : null;
        const hilo = hi === null ? "" : _("H:%s  L:%s").replace("%s", deg(hi)).replace("%s", deg(lo));
        const city = this._label(this._placeName(), "mw-city");
        city.clutter_text.ellipsize = 3; // Pango.EllipsizeMode.END

        if (size === "small") {
            this._root.add_child(city);
            this._root.add_child(this._label(deg(cur.temperature_2m), "mw-temp"));
            this._root.add_child(new St.Widget({ y_expand: true }));
            const smallIcon = this._icon(icon, 36, "mw-small-icon");
            smallIcon.x_align = Clutter.ActorAlign.START;
            this._root.add_child(smallIcon);
            this._root.add_child(this._label(text, "mw-cond"));
            if (hilo) this._root.add_child(this._label(hilo, "mw-hilo"));
            return;
        }

        // top: place + temperature on the left, symbol + condition on the right
        const top = new St.BoxLayout({ style_class: "mw-top" });
        const left = new St.BoxLayout({ vertical: true, x_expand: true });
        left.add_child(city);
        left.add_child(this._label(deg(cur.temperature_2m), "mw-temp"));
        const right = new St.BoxLayout({ vertical: true, x_align: Clutter.ActorAlign.END });
        const mainIcon = this._icon(icon, size === "large" ? 54 : 50, "mw-main-icon");
        mainIcon.x_align = Clutter.ActorAlign.END;
        right.add_child(mainIcon);
        right.add_child(this._label(text, "mw-cond", { x_align: Clutter.ActorAlign.END }));
        if (hilo) right.add_child(this._label(hilo, "mw-hilo", { x_align: Clutter.ActorAlign.END }));
        top.add_child(left);
        top.add_child(right);
        this._root.add_child(top);

        if (this.showDetails) {
            const unit = this.units === "imperial" ? "mph" : "km/h";
            const details = [
                _("Feels like %s").replace("%s", deg(cur.apparent_temperature)),
                _("Wind %s").replace("%s", `${Math.round(cur.wind_speed_10m)} ${unit}`),
                _("Humidity %s").replace("%s", `${Math.round(cur.relative_humidity_2m)} %`),
            ].join("  ·  ");
            this._root.add_child(this._label(details, "mw-dim mw-details"));
        }

        this._root.add_child(new St.Widget({ style_class: "mw-line" }));
        this._root.add_child(this._buildHours(data));

        if (size === "large" && daily.time) {
            this._root.add_child(new St.Widget({ style_class: "mw-line" }));
            this._root.add_child(this._buildDays(data, v));
        }
    }

    _tz(data) {
        try { return GLib.TimeZone.new_offset(data.utc_offset_seconds || 0); } catch (e) { return GLib.TimeZone.new_utc(); }
    }

    _date(str, tz) {
        // Open-Meteo gives local times like "2026-11-26T14:00" or dates like "2026-11-26"
        const iso = str.length === 10 ? `${str}T12:00:00` : (str.length === 16 ? `${str}:00` : str);
        return GLib.DateTime.new_from_iso8601(iso, tz);
    }

    _buildHours(data) {
        const row = new St.BoxLayout({ style_class: "mw-hours" });
        const cur = data.current;
        const h = data.hourly || {};
        const tz = this._tz(data);
        const fmt = this._hourFormat();
        const items = [{ now: true, label: _("Now"), temp: cur.temperature_2m, code: cur.weather_code, day: cur.is_day }];
        const times = h.time || [];
        for (let i = 0; i < times.length && items.length < HOURS; i++) {
            if (times[i] <= cur.time) continue;
            const dt = this._date(times[i], tz);
            items.push({ label: dt ? dt.format(fmt).trim() : times[i].slice(11, 16),
                         temp: h.temperature_2m[i], code: h.weather_code[i], day: h.is_day[i] });
        }
        for (const it of items) {
            const col = new St.BoxLayout({ vertical: true, x_expand: true, style_class: "mw-hour" });
            const center = { x_align: Clutter.ActorAlign.CENTER };
            col.add_child(it.now ? this._hiLabel(it.label, "mw-hour-time mw-now", center)
                                 : this._label(it.label, "mw-dim mw-hour-time", center));
            col.add_child(this._icon(describe(it.code, it.day)[0], 30, "mw-hour-icon"));
            col.add_child(this._label(deg(it.temp), "mw-hour-temp", { x_align: Clutter.ActorAlign.CENTER }));
            row.add_child(col);
        }
        return row;
    }

    _buildDays(data, v) {
        const d = data.daily;
        const tz = this._tz(data);
        const n = Math.min(DAYS, d.time.length);
        const lows = d.temperature_2m_min.slice(0, n), highs = d.temperature_2m_max.slice(0, n);
        const lo = Math.min(...lows), hi = Math.max(...highs);
        const span = Math.max(1, hi - lo);
        const zoom = this._zoom();
        // physical pixels per base unit: Cinnamon's display scaling × the widget's own scale
        const scale = (St.ThemeContext.get_for_stage(global.stage).scale_factor || 1) * zoom;

        const box = new St.BoxLayout({ vertical: true, style_class: "mw-days" });
        for (let i = 0; i < n; i++) {
            const row = new St.BoxLayout({ style_class: "mw-day" });
            const dt = this._date(d.time[i], tz);
            const name = i === 0 ? _("Today") : (dt ? dt.format("%a") : d.time[i]);
            const nameProps = { y_align: Clutter.ActorAlign.CENTER };
            row.add_child(i === 0 ? this._hiLabel(name, "mw-day-name", nameProps) : this._label(name, "mw-day-name", nameProps));

            const iconBox = new St.BoxLayout({ style_class: "mw-day-iconbox", y_align: Clutter.ActorAlign.CENTER });
            iconBox.add_child(this._icon(describe(d.weather_code[i], 1)[0], 26, "mw-day-icon"));
            const pop = d.precipitation_probability_max ? d.precipitation_probability_max[i] : null;
            if (pop !== null && pop >= 20)
                iconBox.add_child(this._label(`${pop} %`, "mw-pop", { y_align: Clutter.ActorAlign.CENTER }));
            row.add_child(iconBox);

            row.add_child(this._label(deg(lows[i]), "mw-dim mw-day-min", { y_align: Clutter.ActorAlign.CENTER }));

            // range bar: where this day's low and high sit within the whole week
            const track = new St.Widget({ style_class: "mw-track", y_align: Clutter.ActorAlign.CENTER,
                                          layout_manager: new Clutter.FixedLayout() });
            const x = (lows[i] - lo) / span * BAR_W;
            const w = Math.max(BAR_H, (highs[i] - lows[i]) / span * BAR_W);
            let c1, c2;
            [c1, c2] = v.bar;
            const fill = new St.Widget({
                style: `border-radius: ${(BAR_H * zoom).toFixed(2)}px; background-gradient-direction: horizontal; `
                     + `background-gradient-start: ${c1}; background-gradient-end: ${c2};`,
            });
            fill.set_position(Math.round(x * scale), 0);
            fill.set_size(Math.round(w * scale), BAR_H * scale);
            track.add_child(fill);
            if (i === 0 && data.current) {
                const t = Math.min(highs[0], Math.max(lows[0], data.current.temperature_2m));
                const dot = new St.Widget({ style_class: "mw-now-dot" });
                const dotSize = BAR_H + 3;
                dot.set_position(Math.round(((t - lo) / span * BAR_W - dotSize / 2) * scale), Math.round(-1.5 * scale));
                dot.set_size(dotSize * scale, dotSize * scale);
                track.add_child(dot);
            }
            row.add_child(track);
            row.add_child(this._label(deg(highs[i]), "mw-day-max", { y_align: Clutter.ActorAlign.CENTER }));
            box.add_child(row);
        }
        return box;
    }

    _updateTooltip() {
        const lines = [this._placeName()];
        if (this._cache && this._cache.fetched && this._cacheMatches()) {
            const t = GLib.DateTime.new_from_unix_local(this._cache.fetched);
            const use24 = this._ifaceSettings ? this._ifaceSettings.get_boolean("clock-use-24h") : true;
            lines.push(_("Updated %s").replace("%s", t.format(use24 ? "%H:%M" : "%l:%M %p").trim()));
            if (this._error === "network") lines.push(_("No connection – showing the last known weather"));
        }
        lines.push(_("Weather data by Open-Meteo.com"));
        this._tooltip.set_text(lines.join("\n"));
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
        this._cancellable.cancel();
        [this._timer, this._debounce, this._netTimer, this._zoomTimer].forEach(id => { if (id) GLib.source_remove(id); });
        this._timer = this._debounce = this._netTimer = this._zoomTimer = 0;
        if (this._renderLater) { Meta.later_remove(this._renderLater); this._renderLater = 0; }
        if (this._netId) this._net.disconnect(this._netId);
        if (this._themeId) this._themeSettings.disconnect(this._themeId);
        if (this._clockId) this._ifaceSettings.disconnect(this._clockId);
        this._netId = this._themeId = this._clockId = 0;
        if (this._tooltip) { this._tooltip.destroy(); this._tooltip = null; }
        try { this._session.abort(); } catch (e) {}
        if (deleteConfig) {
            try { Gio.File.new_for_path(this._cachePath()).delete(null); } catch (e) {}
        }
        if (this.settings) this._releaseSettings();
        this._root = null;
        this._shadow = null;
    }
}

function main(metadata, deskletId) {
    return new MonterraWeather(metadata, deskletId);
}
