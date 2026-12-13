#!/usr/bin/env python3
"""
Monterra Extension Suite – setup assistant (started by install.sh when a graphical desktop is there).

A window in the Monterra style, like the assistant of the Monterra theme: the steps on the left,
the pages with previews on the right. The work itself is done by "install.sh --install=… /
--remove=…"; the assistant shows its progress. No password is needed – the widgets are set up
for the user only.

    python3 tools/wizard.py [--lang=de|en|es]
"""
import os
import re
import shlex
import subprocess
import sys
import threading

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
WZ = os.path.join(ROOT, "previews", "wizard")
DESKLET_DIR = os.path.expanduser("~/.local/share/cinnamon/desklets")

import gi  # noqa: E402

gi.require_version("Gtk", "3.0")
gi.require_version("Gdk", "3.0")
gi.require_version("GdkPixbuf", "2.0")
gi.require_version("Pango", "1.0")
from gi.repository import Gdk, GdkPixbuf, GLib, Gtk, Pango  # noqa: E402

KEYS = ["weather", "todo", "notes", "clock", "media"]
NAME_KEY = {"weather": "S_W_WEATHER", "todo": "S_W_TODO", "notes": "S_W_NOTES", "clock": "S_W_CLOCK", "media": "S_W_MEDIA"}
DESC_KEY = {"weather": "S_D_WEATHER", "todo": "S_D_TODO", "notes": "S_D_NOTES", "clock": "S_D_CLOCK", "media": "S_D_MEDIA"}


def uuid_of(key):
    return f"monterra-{key}@monterra"


def version_in(folder):
    try:
        import json
        return json.load(open(os.path.join(folder, "metadata.json"))).get("version", "")
    except (OSError, ValueError):
        return ""


# ---------------------------------------------------------------- texts
def load_lang(code):
    """Language file (shell variables): KEY="…"."""
    out = {}
    for line in open(os.path.join(ROOT, "languages", f"{code}.sh"), encoding="utf-8"):
        m = re.match(r'^(S_[A-Z0-9_]+)=(.*)$', line.rstrip("\n"))
        if not m:
            continue
        key, val = m.groups()
        try:
            parts = shlex.split(val)
            out[key] = parts[0] if parts else ""
        except ValueError:
            continue
    return out


def para(s):
    """\\n\\n = paragraph, a single \\n = space (wraps cleanly)."""
    s = s.replace("\\n", "\n")
    blocks = [re.sub(r"\s*\n\s*", " ", b).strip() for b in s.split("\n\n")]
    return "\n\n".join(b for b in blocks if b)


CSS = """
.mw-sidebar { padding: 22px 14px; }
.mw-sidebar.light { background-color: #ECECEF; }
.mw-sidebar.dark { background-color: #232326; }
.mw-brand { font-size: 15px; font-weight: 700; }
.mw-brand-sub { font-size: 11.5px; opacity: 0.65; }
.mw-step { padding: 7px 10px; border-radius: 9px; }
.mw-step label { font-size: 13px; }
.mw-step.current { background-color: alpha(@theme_selected_bg_color, 0.16); }
.mw-step.current label { font-weight: 700; }
.mw-step.todo label { opacity: 0.55; }
.mw-bubble { min-width: 22px; min-height: 22px; border-radius: 11px; font-size: 11px; font-weight: 700;
             background-color: alpha(@theme_fg_color, 0.10); }
.mw-step.current .mw-bubble { background-color: @theme_selected_bg_color; color: @theme_selected_fg_color; }
.mw-step.done .mw-bubble { background-color: alpha(@theme_selected_bg_color, 0.55); color: @theme_selected_fg_color; }
.mw-title { font-size: 24px; font-weight: 800; }
.mw-desc { font-size: 13.5px; opacity: 0.78; }
.mw-card { border-radius: 14px; padding: 10px; border: 2px solid transparent;
           background-image: none; background-color: alpha(@theme_fg_color, 0.045); box-shadow: none; }
.mw-card:hover { background-color: alpha(@theme_fg_color, 0.08); }
.mw-card:checked, .mw-card:checked:hover { border-color: @theme_selected_bg_color;
           background-color: alpha(@theme_selected_bg_color, 0.12); }
.mw-card:disabled { opacity: 0.45; }
.mw-card-title { font-weight: 700; font-size: 14px; }
.mw-card-desc { font-size: 12px; opacity: 0.72; }
.mw-badge { font-size: 10.5px; font-weight: 700; padding: 1px 8px; border-radius: 9px;
            background-color: @theme_selected_bg_color; color: @theme_selected_fg_color; }
.mw-badge.quiet { background-color: alpha(@theme_fg_color, 0.12); color: @theme_fg_color; }
.mw-check { min-width: 22px; min-height: 22px; border-radius: 11px; font-size: 13px; font-weight: 800;
            background-color: alpha(@theme_fg_color, 0.10); color: transparent; }
.mw-card .mw-check, .mw-card label.mw-check { color: transparent; }
.mw-card:checked .mw-check, .mw-card:checked label.mw-check { background-color: @theme_selected_bg_color; color: @theme_selected_fg_color; }
.mw-list { border-radius: 14px; background-color: alpha(@theme_fg_color, 0.035); padding: 12px 16px; }
.mw-bottom { padding: 14px 26px; border-top: 1px solid alpha(@theme_fg_color, 0.08); }
.mw-chip { padding: 6px 12px; border-radius: 12px; font-size: 13px; font-weight: 600;
           background-color: alpha(@theme_selected_bg_color, 0.14); }
.mw-error { color: #E5484D; }
.mw-big-step { font-size: 14px; font-weight: 600; }
.mw-log { font-family: monospace; font-size: 11px; }
"""


# ---------------------------------------------------------------- small building blocks
def label(text, cls=None, wrap=True, xalign=0.0, width=None):
    lab = Gtk.Label(label=text)
    lab.set_xalign(xalign)
    if wrap:
        lab.set_line_wrap(True)
        lab.set_line_wrap_mode(Pango.WrapMode.WORD_CHAR)
        lab.set_max_width_chars(width or 72)
    if cls:
        for c in cls.split():
            lab.get_style_context().add_class(c)
    return lab


class Picture(Gtk.DrawingArea):
    """Image (JPEG or SVG) with rounded corners, sharp on HiDPI."""

    def __init__(self, path, width, height=None, radius=10):
        super().__init__()
        self.path, self.w, self.h, self.radius = path, width, height, radius
        self.pix = None
        self._load()
        self.connect("draw", self._draw)

    def _load(self):
        scale = max(1, self.get_scale_factor())
        try:
            src = GdkPixbuf.Pixbuf.new_from_file_at_scale(self.path, self.w * scale, -1, True)
            if not self.h:
                self.h = round(src.get_height() / scale)
            self.pix = src
        except GLib.Error:
            self.pix = None
            self.h = self.h or round(self.w * 0.5625)
        self.set_size_request(self.w, self.h)

    def set_path(self, path):
        self.path = path
        self._load()
        self.queue_draw()

    def _draw(self, w, cr):
        r, W, H = self.radius, self.w, self.h
        if r:
            cr.new_sub_path()
            cr.arc(W - r, r, r, -1.5708, 0)
            cr.arc(W - r, H - r, r, 0, 1.5708)
            cr.arc(r, H - r, r, 1.5708, 3.1416)
            cr.arc(r, r, r, 3.1416, 4.7124)
            cr.close_path()
            cr.clip()
        if self.pix:
            scale = max(1, self.get_scale_factor())
            cr.scale(1 / scale, 1 / scale)
            Gdk.cairo_set_source_pixbuf(cr, self.pix, 0, (H * scale - self.pix.get_height()) / 2)
            cr.paint()
        return False


# ---------------------------------------------------------------- the assistant
class Wizard(Gtk.Window):
    def __init__(self, lang):
        super().__init__(title="Monterra Extension Suite")
        self.set_default_size(1060, 720)
        self.set_position(Gtk.WindowPosition.CENTER)
        try:
            self.set_icon(GdkPixbuf.Pixbuf.new_from_file_at_scale(os.path.join(WZ, "logo.svg"), 64, 64, True))
        except GLib.Error:
            pass
        self.lang = lang
        self.running = False
        self.proc = None
        self.finished_ok = False
        self.connect("delete-event", self._on_delete)

        self.c = {"mode": "install", "install": set(KEYS), "remove": set(), "place": True}

        prov = Gtk.CssProvider()
        prov.load_from_data(CSS.encode())
        Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), prov, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)

        self.hb = Gtk.HeaderBar(show_close_button=True)
        self.set_titlebar(self.hb)
        self.root = Gtk.Box()
        self.add(self.root)
        self.build()

    # ------------------------------------------------------------ helpers
    def t(self, key):
        return self.L.get(key, key)

    def dark(self):
        """Dark theme? Judged by the text colour of the theme in use (light text = dark theme)."""
        try:
            fg = self.get_style_context().get_color(Gtk.StateFlags.NORMAL)
            return 0.299 * fg.red + 0.587 * fg.green + 0.114 * fg.blue > 0.5
        except Exception:
            settings = Gtk.Settings.get_default()
            name = (os.environ.get("GTK_THEME") or settings.props.gtk_theme_name or "").lower()
            return "dark" in name or bool(settings.props.gtk_application_prefer_dark_theme)

    def vs(self):
        return "dark" if self.dark() else "light"

    def installed(self, key):
        return version_in(os.path.join(DESKLET_DIR, uuid_of(key)))

    def available(self, key):
        return version_in(os.path.join(ROOT, "desklets", uuid_of(key)))

    def status(self, key):
        """(badge text, quiet?) – new / update a → b / installed (version)"""
        old, new = self.installed(key), self.available(key)
        if not old:
            return self.t("S_W_BADGE_NEW"), False
        if old != new:
            return self.t("S_ST_UPDATE").replace("%s", old, 1).replace("%s", new, 1), False
        return self.t("S_ST_SAME").replace("%s", old), True

    # ------------------------------------------------------------ layout
    def build(self):
        self.L = load_lang(self.lang)
        for ch in self.root.get_children():
            self.root.remove(ch)
        self.c["remove"] &= {k for k in KEYS if self.installed(k)}

        self.sidebar = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=4)
        self.sidebar.get_style_context().add_class("mw-sidebar")
        self.sidebar.get_style_context().add_class(self.vs())
        self.sidebar.set_size_request(230, -1)
        brand = Gtk.Box(spacing=10, margin_bottom=18, margin_start=6)
        brand.pack_start(Picture(os.path.join(WZ, "logo.svg"), 40, 40, radius=0), False, False, 0)
        names = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        names.set_valign(Gtk.Align.CENTER)
        names.pack_start(label("Monterra", "mw-brand", wrap=False), False, False, 0)
        names.pack_start(label("Extension Suite", "mw-brand-sub", wrap=False), False, False, 0)
        brand.pack_start(names, False, False, 0)
        self.sidebar.pack_start(brand, False, False, 0)
        self.step_rows = []
        self.root.pack_start(self.sidebar, False, False, 0)

        right = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        self.stack = Gtk.Stack(transition_type=Gtk.StackTransitionType.CROSSFADE, transition_duration=180)
        right.pack_start(self.stack, True, True, 0)
        bottom = Gtk.Box(spacing=10)
        bottom.get_style_context().add_class("mw-bottom")
        self.btn_cancel = Gtk.Button(label=self.t("S_CANCEL"))
        self.btn_back = Gtk.Button(label=self.t("S_W_BACK"))
        self.btn_next = Gtk.Button(label=self.t("S_NEXT"))
        self.btn_next.get_style_context().add_class("suggested-action")
        self.btn_cancel.connect("clicked", lambda *a: self._on_delete())
        self.btn_back.connect("clicked", lambda *a: self.go(-1))
        self.btn_next.connect("clicked", lambda *a: self.go(+1))
        self.hint = label("", "mw-error", wrap=False)
        bottom.pack_start(self.btn_cancel, False, False, 0)
        bottom.pack_start(self.hint, True, True, 8)
        bottom.pack_end(self.btn_next, False, False, 0)
        bottom.pack_end(self.btn_back, False, False, 0)
        right.pack_start(bottom, False, False, 0)
        self.root.pack_start(right, True, True, 0)

        self.pages = {
            "welcome": self.page_welcome(),
            "widgets": self.page_widgets("install"),
            "pick-remove": self.page_widgets("remove"),
            "summary": self.page_summary(),
            "run": self.page_run(),
        }
        for k, w in self.pages.items():
            self.stack.add_named(w, k)
        self.hb.set_title(self.t("S_TITLE"))
        self.root.show_all()
        self.cur = getattr(self, "cur", "welcome")
        self.show_page(self.cur)

    def flow(self):
        if self.c["mode"] == "remove":
            return ["welcome", "pick-remove", "summary", "run"]
        return ["welcome", "widgets", "summary", "run"]

    def step_title(self, k):
        return self.t({"welcome": "S_W_STEP_WELCOME", "widgets": "S_W_STEP_WIDGETS", "pick-remove": "S_W_STEP_WIDGETS",
                       "summary": "S_W_STEP_SUMMARY",
                       "run": "S_W_STEP_INSTALL" if self.c["mode"] == "install" else "S_W_STEP_REMOVE"}[k])

    def refresh_sidebar(self):
        for r in self.step_rows:
            self.sidebar.remove(r)
        self.step_rows = []
        fl = self.flow()
        idx = fl.index(self.cur)
        for i, k in enumerate(fl):
            state = "done" if (self.finished_ok or i < idx) else "current" if i == idx else "todo"
            row = Gtk.Box(spacing=10)
            row.get_style_context().add_class("mw-step")
            row.get_style_context().add_class(state)
            row.pack_start(label("✓" if state == "done" else str(i + 1), "mw-bubble", wrap=False, xalign=0.5), False, False, 0)
            row.pack_start(label(self.step_title(k), wrap=False), False, False, 0)
            self.sidebar.pack_start(row, False, False, 0)
            self.step_rows.append(row)
        self.sidebar.show_all()

    def show_page(self, key):
        self.cur = key
        self.hint.set_text("")
        if key == "summary":
            self.fill_summary()
        self.stack.set_visible_child_name(key)
        self.refresh_sidebar()
        i = self.flow().index(key)
        self.btn_back.set_visible(0 < i and key != "run")
        self.btn_cancel.set_visible(key != "run")
        ctx = self.btn_next.get_style_context()
        ctx.remove_class("destructive-action")
        if key == "summary":
            if self.c["mode"] == "remove":
                self.btn_next.set_label(self.t("S_W_REMOVE_BTN"))
                ctx.add_class("destructive-action")
            else:
                self.btn_next.set_label(self.t("S_W_INSTALL"))
        elif key == "run":
            self.btn_next.set_label(self.t("S_CLOSE"))
        else:
            self.btn_next.set_label(self.t("S_NEXT"))
        self.btn_next.set_sensitive(key != "run" or not self.running)

    def chosen(self):
        return [k for k in KEYS if k in self.c[self.c["mode"]]]

    def go(self, d):
        fl = self.flow()
        if self.cur == "run":
            if not self.running:
                Gtk.main_quit()
            return
        if d > 0 and self.cur in ("widgets", "pick-remove") and not self.chosen():
            self.hint.set_text(self.t("S_W_PICK_ONE"))
            return
        if d > 0 and self.cur == "summary":
            self.start_run()
            return
        i = fl.index(self.cur)
        self.show_page(fl[max(0, min(len(fl) - 1, i + d))])

    # ------------------------------------------------------------ pages
    def page_frame(self, title, desc):
        sc = Gtk.ScrolledWindow(hscrollbar_policy=Gtk.PolicyType.NEVER)
        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=8, margin=30)
        box.set_margin_top(26)
        sc.add(box)
        if title:
            box.pack_start(label(title, "mw-title"), False, False, 0)
        if desc:
            d = label(para(desc), "mw-desc", width=80)
            d.set_margin_bottom(12)
            box.pack_start(d, False, False, 0)
        sc.body = box
        return sc

    def page_welcome(self):
        p = self.page_frame(None, None)
        p.body.pack_start(Picture(os.path.join(WZ, f"hero-{self.vs()}.jpg"), 720, 212, radius=16), False, False, 6)
        p.body.pack_start(label(self.t("S_W_WELCOME_T"), "mw-title"), False, False, 6)
        p.body.pack_start(label(self.t("S_W_WELCOME_D"), "mw-desc", width=86), False, False, 0)

        lrow = Gtk.Box(spacing=12, margin_top=14, margin_bottom=10)
        lrow.pack_start(label(self.t("S_W_LANGUAGE"), "mw-card-title", wrap=False), False, False, 0)
        combo = Gtk.ComboBoxText()
        for code, name in (("de", "Deutsch"), ("en", "English"), ("es", "Español")):
            combo.append(code, name)
        combo.set_active_id(self.lang)
        combo.connect("changed", self._on_lang)
        lrow.pack_start(combo, False, False, 0)
        p.body.pack_start(lrow, False, False, 0)

        grid = Gtk.Grid(column_spacing=14, row_spacing=14)
        group = None
        any_installed = any(self.installed(k) for k in KEYS)
        for i, (key, icon, t, d) in enumerate((("install", "mode-install", "S_W_MODE_INSTALL_T", "S_W_MODE_INSTALL_D"),
                                               ("remove", "mode-remove", "S_W_MODE_REMOVE_T", "S_W_MODE_REMOVE_D"))):
            h = Gtk.Box(spacing=12)
            h.pack_start(Picture(os.path.join(WZ, f"{icon}.svg"), 44, 44, radius=0), False, False, 0)
            v = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=3)
            v.pack_start(label(self.t(t), "mw-card-title", width=30), False, False, 0)
            v.pack_start(label(self.t(d), "mw-card-desc", width=38), False, False, 0)
            h.pack_start(v, True, True, 0)
            h.set_size_request(320, -1)
            rb = Gtk.RadioButton.new_from_widget(group)
            group = group or rb
            rb.set_mode(False)
            rb.get_style_context().add_class("mw-card")
            rb.add(h)
            rb.set_active(key == self.c["mode"])
            if key == "remove" and not any_installed:
                rb.set_sensitive(False)
                rb.set_tooltip_text(self.t("S_NONE_INSTALLED"))
            rb.connect("toggled", lambda b, k=key: b.get_active() and self._on_mode(k))
            grid.attach(rb, i, 0, 1, 1)
        p.body.pack_start(grid, False, False, 0)
        return p

    def _on_lang(self, combo):
        code = combo.get_active_id()
        if code and code != self.lang:
            self.lang = code
            GLib.idle_add(self.build)

    def _on_mode(self, key):
        self.c["mode"] = key
        self.refresh_sidebar()

    def page_widgets(self, mode):
        remove = mode == "remove"
        p = self.page_frame(self.t("S_W_REMOVE_T" if remove else "S_W_WIDGETS_T"),
                            self.t("S_W_REMOVE_D" if remove else "S_W_WIDGETS_D"))
        grid = Gtk.Grid(column_spacing=14, row_spacing=14)
        keys = [k for k in KEYS if self.installed(k)] if remove else KEYS
        for i, key in enumerate(keys):
            v = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=6)
            v.pack_start(Picture(os.path.join(WZ, f"widget-{key}-{self.vs()}.jpg"), 332, 188, radius=10), False, False, 0)
            h = Gtk.Box(spacing=8)
            check = label("✓", "mw-check", wrap=False, xalign=0.5)
            check.set_valign(Gtk.Align.CENTER)
            h.pack_start(check, False, False, 0)
            h.pack_start(label(self.t(NAME_KEY[key]), "mw-card-title", wrap=False), False, False, 0)
            text, quiet = self.status(key)
            badge = label(text, "mw-badge" + (" quiet" if quiet else ""), wrap=False, xalign=0.5)
            badge.set_valign(Gtk.Align.CENTER)
            h.pack_end(badge, False, False, 0)
            v.pack_start(h, False, False, 0)
            v.pack_start(label(self.t(DESC_KEY[key]), "mw-card-desc", width=42), False, False, 0)
            tb = Gtk.ToggleButton()
            tb.get_style_context().add_class("mw-card")
            tb.add(v)
            tb.set_active(key in self.c[mode])
            tb.connect("toggled", lambda b, k=key, m=mode: (self.c[m].add if b.get_active() else self.c[m].discard)(k))
            grid.attach(tb, i % 2, i // 2, 1, 1)
        p.body.pack_start(grid, False, False, 0)

        if not remove:
            row = Gtk.Box(spacing=14, margin_top=18)
            row.get_style_context().add_class("mw-list")
            row.set_size_request(628, -1)
            row.set_halign(Gtk.Align.START)
            txt = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=2)
            txt.pack_start(label(self.t("S_W_PLACE_T"), "mw-card-title", width=60), False, False, 0)
            txt.pack_start(label(self.t("S_W_PLACE_D"), "mw-card-desc", width=70), False, False, 0)
            row.pack_start(txt, True, True, 0)
            sw = Gtk.Switch(active=self.c["place"])
            sw.set_valign(Gtk.Align.CENTER)
            sw.connect("notify::active", lambda s, _p: self.c.__setitem__("place", s.get_active()))
            row.pack_end(sw, False, False, 0)
            p.body.pack_start(row, False, False, 0)
        return p

    def page_summary(self):
        p = self.page_frame(self.t("S_W_SUMMARY_T"), None)
        self.sum_desc = label("", "mw-desc", width=80)
        self.sum_desc.set_margin_bottom(12)
        p.body.pack_start(self.sum_desc, False, False, 0)
        self.sum_box = Gtk.FlowBox(selection_mode=Gtk.SelectionMode.NONE, max_children_per_line=2,
                                   column_spacing=14, row_spacing=14, homogeneous=True)
        self.sum_box.set_size_request(628, -1)
        self.sum_box.set_halign(Gtk.Align.START)
        p.body.pack_start(self.sum_box, False, False, 0)
        return p

    def fill_summary(self):
        remove = self.c["mode"] == "remove"
        self.sum_desc.set_text(para(self.t("S_W_SUMMARY_REMOVE_D" if remove else "S_W_SUMMARY_D")))
        for ch in self.sum_box.get_children():
            self.sum_box.remove(ch)
        for key in self.chosen():
            h = Gtk.Box(spacing=12)
            h.get_style_context().add_class("mw-chip")
            h.pack_start(Picture(os.path.join(WZ, f"widget-{key}-{self.vs()}.jpg"), 96, 54, radius=7), False, False, 0)
            v = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=2)
            v.set_valign(Gtk.Align.CENTER)
            v.pack_start(label(self.t(NAME_KEY[key]), wrap=False), False, False, 0)
            if not remove:
                v.pack_start(label(self.status(key)[0], "mw-card-desc", wrap=False), False, False, 0)
            h.pack_start(v, False, False, 0)
            self.sum_box.add(h)
        self.sum_box.show_all()

    def page_run(self):
        p = self.page_frame(None, None)
        self.run_icon = Picture(os.path.join(WZ, "mode-install.svg"), 64, 64, radius=0)
        self.run_icon.set_halign(Gtk.Align.START)
        p.body.pack_start(self.run_icon, False, False, 4)
        self.run_title = label("", "mw-title")
        p.body.pack_start(self.run_title, False, False, 4)
        self.run_desc = label(self.t("S_W_RUN_D"), "mw-desc", width=80)
        p.body.pack_start(self.run_desc, False, False, 0)
        self.run_bar = Gtk.ProgressBar()
        self.run_bar.set_size_request(628, -1)
        self.run_bar.set_halign(Gtk.Align.START)
        self.run_bar.set_margin_top(18)
        p.body.pack_start(self.run_bar, False, False, 0)
        self.run_step = label("", "mw-big-step", width=80)
        p.body.pack_start(self.run_step, False, False, 6)
        self.run_fail = label("", "mw-error", width=80)
        p.body.pack_start(self.run_fail, False, False, 0)
        exp = Gtk.Expander(label=self.t("S_W_DETAILS"))
        exp.set_margin_top(8)
        sw = Gtk.ScrolledWindow()
        sw.set_size_request(628, 180)
        self.run_log = Gtk.TextView(editable=False, cursor_visible=False, monospace=True, wrap_mode=Gtk.WrapMode.WORD_CHAR)
        self.run_log.get_style_context().add_class("mw-log")
        sw.add(self.run_log)
        exp.add(sw)
        p.body.pack_start(exp, False, False, 0)
        self.run_scroll = sw
        return p

    # ------------------------------------------------------------ run install.sh
    def start_run(self):
        keys = self.chosen()
        remove = self.c["mode"] == "remove"
        self.show_page("run")
        self.running = True
        self.btn_next.set_sensitive(False)
        self.run_title.set_text(self.t("S_W_RUN_REMOVE" if remove else "S_W_RUN_INSTALL"))
        self.total = len(keys)
        self.done = 0
        self.failed = []
        self.notes = []
        self.run_bar.set_fraction(0.04)
        args = ["bash", os.path.join(ROOT, "install.sh"), f"--lang={self.lang}",
                ("--remove=" if remove else "--install=") + ",".join(keys)]
        if not remove and not self.c["place"]:
            args.append("--files-only")
        self.proc = subprocess.Popen(args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                     text=True, bufsize=1, cwd=ROOT)
        threading.Thread(target=self._reader, daemon=True).start()

    def _reader(self):
        for line in self.proc.stdout:
            GLib.idle_add(self._on_line, line.rstrip("\n"))
        self.proc.wait()
        GLib.idle_add(self._on_finished, self.proc.returncode)

    def _on_line(self, line):
        buf = self.run_log.get_buffer()
        buf.insert(buf.get_end_iter(), line + "\n")
        s = line.strip()
        if s.startswith("ℹ"):                                # a note for the end (e.g. log out under Wayland)
            self.notes = getattr(self, "notes", []) + [s[1:].strip()]
        if s.startswith("✓") or s.startswith("✗"):          # one result line per widget
            self.done += 1
            self.run_step.set_text(s)
            self.run_bar.set_fraction(min(0.95, self.done / max(1, self.total)))
            if s.startswith("✗"):
                self.failed.append(s[1:].strip())
        adj = self.run_scroll.get_vadjustment()
        GLib.idle_add(lambda: adj.set_value(adj.get_upper()) or False)
        return False

    def _on_finished(self, code):
        self.running = False
        self.btn_next.set_sensitive(True)
        self.btn_next.set_label(self.t("S_CLOSE"))
        self.run_bar.set_fraction(1.0)
        remove = self.c["mode"] == "remove"
        if self.failed or code not in (0, None):
            self.run_icon.set_path(os.path.join(WZ, "warning.svg"))
            self.run_title.set_text(self.t("S_W_FAILED_T"))
            self.run_desc.set_text(self.t("S_W_FAILED_D"))
            self.run_fail.set_text("\n".join("• " + f for f in self.failed))
        else:
            self.run_icon.set_path(os.path.join(WZ, "done.svg"))
            self.run_title.set_text(self.t("S_W_REMOVED_T" if remove else "S_W_DONE_T"))
            text = para(self.t("S_W_REMOVED_D" if remove else "S_W_DONE_D"))
            if getattr(self, "notes", None):
                text = "\n\n".join(self.notes) + "\n\n" + text
            self.run_desc.set_text(text)
            self.finished_ok = True
            self.run_bar.hide()
        self.run_step.set_text("")
        self.refresh_sidebar()
        return False

    def _on_delete(self, *a):
        if self.running:
            d = Gtk.MessageDialog(transient_for=self, modal=True, message_type=Gtk.MessageType.QUESTION,
                                  buttons=Gtk.ButtonsType.YES_NO, text=self.t("S_W_QUIT_Q"))
            r = d.run()
            d.destroy()
            if r != Gtk.ResponseType.YES:
                return True
        Gtk.main_quit()
        return False


def main():
    lang = None
    for a in sys.argv[1:]:
        if a.startswith("--lang="):
            lang = a.split("=", 1)[1]
    if lang not in ("de", "en", "es"):
        env = os.environ.get("LANGUAGE") or os.environ.get("LC_ALL") or os.environ.get("LC_MESSAGES") or os.environ.get("LANG") or ""
        lang = "de" if env.startswith("de") else "es" if env.startswith("es") else "en"
    if os.geteuid() == 0 and not os.environ.get("MONTERRA_TEST"):
        print(load_lang(lang).get("S_NO_SUDO", "Please run without sudo."))
        return 1
    win = Wizard(lang)
    win.show_all()
    for a in sys.argv[1:]:                              # for testing: open a page directly
        if a.startswith("--mode="):
            win.c["mode"] = a.split("=", 1)[1]
        if a.startswith("--page="):
            win.cur = a.split("=", 1)[1]
    win.show_page(win.cur)
    if "--autostart" in sys.argv:
        GLib.timeout_add(1500, lambda: win.start_run() or False)
    Gtk.main()
    if win.proc and win.proc.poll() is None:
        win.proc.terminate()
    return 0


if __name__ == "__main__":
    sys.exit(main())
