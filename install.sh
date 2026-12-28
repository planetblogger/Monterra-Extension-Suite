#!/bin/bash
# =====================================================================
#  Monterra Extension Suite – installer (no sudo needed)
#
#     bash install.sh                     -> guided: language, widgets, done
#     bash install.sh --install=all       -> install/update without questions
#     bash install.sh --install=weather,notes
#     bash install.sh --remove=todo       -> remove (lists and notes are kept)
#     bash install.sh --files-only        -> do not put new widgets on the desktop
#     bash install.sh --text              -> ask in the terminal instead of windows
#     bash install.sh --classic           -> simple dialogs instead of the setup assistant
#     bash install.sh --lang=de|en|es     -> choose the language
#
#  Texts: languages/de.sh, en.sh, es.sh
#  The widgets are Cinnamon desklets: no extra program, no autostart entry.
# =====================================================================
HERE="$(cd "$(dirname "$0")" && pwd)"
DESKLET_DIR="$HOME/.local/share/cinnamon/desklets"
KEYS="weather todo notes clock media"

# Umlauts and accents in dialogs need a UTF-8 environment
case "${LC_ALL:-${LC_CTYPE:-$LANG}}" in *UTF-8*|*utf8*) ;; *) export LC_CTYPE=C.UTF-8 ;; esac

UI="zenity"; LANG_SEL=""; MODE=""; LIST=""; FILES_ONLY=0; CLASSIC=0; BAD_ARG=""
for a in "$@"; do
  case "$a" in
    --lang=*)         LANG_SEL="${a#--lang=}" ;;
    --install=*)      MODE=install; LIST="${a#--install=}" ;;
    --install|--all)  MODE=install; LIST=all ;;
    --remove=*|--uninstall=*) MODE=remove; LIST="${a#*=}" ;;
    --remove|--uninstall)     MODE=remove; LIST=all ;;
    --files-only)     FILES_ONLY=1 ;;
    --text)           UI="text" ;;
    --classic)        CLASSIC=1 ;;
    -h|--help)        MODE=help ;;
    *)                BAD_ARG="$a"; MODE=help ;;
  esac
done
[ -n "$DISPLAY$WAYLAND_DISPLAY" ] || UI="text"
command -v zenity >/dev/null 2>&1 || UI="text"
[ -n "$LIST" ] && UI="text"                       # with a list nothing is asked at all

# ------------------------------------------------------------------ Wayland only
# The suite is made for the Wayland session of Cinnamon (Linux Mint 27). Asked first of the running
# Cinnamon itself, then of the login session. Removing works in any session.
session_type() {
  local r
  r=$(gdbus call --session --dest org.Cinnamon --object-path /org/Cinnamon --method org.Cinnamon.Eval \
      "imports.gi.Meta.is_wayland_compositor()" 2>/dev/null)
  case "$r" in *"'true'"*) echo wayland; return ;; *"'false'"*) echo x11; return ;; esac
  case "${XDG_SESSION_TYPE:-}" in
    wayland|x11) echo "$XDG_SESSION_TYPE" ;;
    *) if [ -n "${WAYLAND_DISPLAY:-}" ]; then echo wayland; else echo unknown; fi ;;
  esac
}
if [ "$MODE" != remove ] && [ "$MODE" != help ] && [ "$(session_type)" = x11 ]; then
  case "${LANG_SEL:-${LANGUAGE:-${LC_ALL:-${LC_MESSAGES:-$LANG}}}}" in
    de*) L=de ;; es*) L=es ;; *) L=en ;;
  esac
  # shellcheck source=/dev/null
  [ -f "$HERE/languages/$L.sh" ] && . "$HERE/languages/$L.sh"
  S_WAYLAND_ONLY=${S_WAYLAND_ONLY:-"The Monterra Extension Suite needs the Wayland session of Cinnamon."}
  if [ "$UI" = "zenity" ]; then
    zenity --error --title="Monterra Extension Suite" --width=460 --text="$(echo -e "$S_WAYLAND_ONLY")" 2>/dev/null
  else
    echo -e "$S_WAYLAND_ONLY" >&2
  fi
  exit 3
fi

# With a graphical desktop: the setup assistant (like the one of the Monterra theme); it calls this
# script again with --install=… / --remove=… to do the work. Without GTK: the simple dialogs.
if [ "$UI" = "zenity" ] && [ "$CLASSIC" = 0 ] && [ -z "$MODE" ] && [ "$(id -u)" -ne 0 ] && \
   [ -f "$HERE/tools/wizard.py" ] && \
   python3 -c 'import gi; gi.require_version("Gtk", "3.0"); from gi.repository import Gtk' 2>/dev/null; then
  exec python3 "$HERE/tools/wizard.py" ${LANG_SEL:+--lang="$LANG_SEL"}
fi

# ------------------------------------------------------------------ Sprache / language / idioma
if [ ! -f "$HERE/languages/en.sh" ]; then
  echo "languages/en.sh not found – please run this inside the unpacked folder."; exit 1
fi
case "${LANG_SEL:-${LANGUAGE:-${LC_ALL:-${LC_MESSAGES:-$LANG}}}}" in
  de*) LANG_DEF=de ;; es*) LANG_DEF=es ;; *) LANG_DEF=en ;;
esac
if [ -z "$LANG_SEL" ] && [ -z "$LIST" ] && [ "$MODE" != help ]; then
  LQ="Sprache / Language / Idioma"
  if [ "$UI" = "zenity" ]; then
    LANG_SEL=$(zenity --list --radiolist --title="Monterra Extension Suite" --text="$LQ" \
      --width=420 --height=280 --hide-header --column="" --column="" --column="" --hide-column=2 --print-column=2 \
      "$([ $LANG_DEF = de ] && echo TRUE || echo FALSE)" de "Deutsch" \
      "$([ $LANG_DEF = en ] && echo TRUE || echo FALSE)" en "English" \
      "$([ $LANG_DEF = es ] && echo TRUE || echo FALSE)" es "Español" 2>/dev/null) || exit 0
  else
    echo "$LQ:  1) Deutsch   2) English   3) Español"
    read -r -p "[1-3, Enter = $LANG_DEF]: " ans
    case "$ans" in 1) LANG_SEL=de ;; 2) LANG_SEL=en ;; 3) LANG_SEL=es ;; *) LANG_SEL=$LANG_DEF ;; esac
  fi
fi
case "$LANG_SEL" in de|en|es) ;; *) LANG_SEL=$LANG_DEF ;; esac
# shellcheck source=/dev/null
. "$HERE/languages/$LANG_SEL.sh"

if [ "$MODE" = help ]; then
  if [ -n "$BAD_ARG" ]; then printf "$S_BAD_OPTION\n\n" "$BAD_ARG" >&2; echo "$S_HELP" >&2; exit 2; fi
  echo "$S_HELP"; exit 0
fi
if [ "$(id -u)" -eq 0 ]; then echo -e "$S_NO_SUDO"; exit 1; fi
[ -d "$HERE/desklets" ] || { echo -e "$S_WRONG_DIR"; exit 1; }

# ------------------------------------------------------------------ dialogs (window or terminal)
say() {   # info message
  if [ "$UI" = "zenity" ]; then
    zenity --info --title="$S_TITLE" --width=560 --ok-label="$S_CLOSE" --text="$(echo -e "$1")" 2>/dev/null
  else
    echo; echo -e "$1"
  fi
}
ask() {   # yes / no, default yes
  if [ "$UI" = "zenity" ]; then
    zenity --question --title="$S_TITLE" --width=560 --ok-label="$S_YES" --cancel-label="$S_NO" \
      --text="$(echo -e "$1")" 2>/dev/null
    return
  fi
  local y="${S_YES:0:1}" n="${S_NO:0:1}" a
  echo; echo -e "$1"; read -r -p "[${y^^}/${n,,}] " a
  case "${a,,}" in "${n,,}"*) return 1 ;; *) return 0 ;; esac
}

# ------------------------------------------------------------------ widget facts
uuid_of()  { echo "monterra-$1@monterra"; }
name_of()  { case "$1" in weather) echo "$S_W_WEATHER" ;; todo) echo "$S_W_TODO" ;; notes) echo "$S_W_NOTES" ;; clock) echo "$S_W_CLOCK" ;; media) echo "$S_W_MEDIA" ;; esac; }
desc_of()  { case "$1" in weather) echo "$S_D_WEATHER" ;; todo) echo "$S_D_TODO" ;; notes) echo "$S_D_NOTES" ;; clock) echo "$S_D_CLOCK" ;; media) echo "$S_D_MEDIA" ;; esac; }
version_in() {   # $1 = desklet folder
  [ -f "$1/metadata.json" ] || return
  python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("version",""))' "$1/metadata.json" 2>/dev/null
}
new_version() { version_in "$HERE/desklets/$(uuid_of "$1")"; }
old_version() { version_in "$DESKLET_DIR/$(uuid_of "$1")"; }
status_of() {
  local o n; o=$(old_version "$1"); n=$(new_version "$1")
  if [ -z "$o" ]; then echo "$S_ST_NEW"
  elif [ "$o" = "$n" ]; then printf "$S_ST_SAME" "$o"
  else printf "$S_ST_UPDATE" "$o" "$n"; fi
}

# list of enabled desklets: add / remove / count (via Python, so the gsettings list is never damaged)
desklets() {   # $1 = uuid, $2 = add X Y | remove | count | rescue "X,Y,W,H;…" X Y [OX OY]
  python3 - "$@" <<'PY'
import ast, subprocess, sys
uuid, op = sys.argv[1], sys.argv[2]
def get(key):
    out = subprocess.run(["gsettings", "get", "org.cinnamon", key], capture_output=True, text=True).stdout.strip()
    return out.replace("@as ", "").replace("int32 ", "")
items = ast.literal_eval(get("enabled-desklets") or "[]")
mine = [i for i in items if i.lstrip("!").split(":")[0] == uuid]
if op == "count":
    print(len(mine))
elif op == "remove":
    subprocess.run(["gsettings", "set", "org.cinnamon", "enabled-desklets",
                    str([i for i in items if i not in mine])], check=True)
elif op == "rescue":
    # copies that lie on no screen at all (e.g. placed by an older version at 125 % in a Wayland
    # session, or after the scaling was changed) go to the given place, one below the other
    screens = [tuple(int(float(v)) for v in s.split(",")) for s in sys.argv[3].split(";") if s]
    x, y = (int(float(v)) for v in sys.argv[4:6])
    old = tuple(int(float(v)) for v in sys.argv[6:8]) if len(sys.argv) >= 8 else None
    moved, out = 0, []
    for i in items:
        p = i.split(":")
        if i in mine and len(p) >= 4 and screens:
            px, py = int(float(p[2])), int(float(p[3]))
            # at least the top left part of the widget (80 px) has to be on one of the screens
            outside = not any(sx - 200 <= px <= sx + sw - 80 and sy - 200 <= py <= sy + sh - 80
                              for sx, sy, sw, sh in screens)
            # still exactly where version 1.1.1 put it with the wrong scale (Wayland, 125 % / 200 %)
            untouched = old is not None and old != (x, y) and (px, py) == old
            if outside or untouched:
                p[2], p[3] = str(x), str(y + moved * 60)
                moved += 1
                i = ":".join(p)
        out.append(i)
    if moved:
        subprocess.run(["gsettings", "set", "org.cinnamon", "enabled-desklets", str(out)], check=True)
    print(moved)
elif op == "add":
    x, y = sys.argv[3], sys.argv[4]
    used = set()
    for i in items:
        parts = i.split(":")
        if len(parts) > 1 and parts[1].isdigit():
            used.add(int(parts[1]))
    nid = max(int(get("next-desklet-id") or 0), max(used, default=0) + 1)
    items.append(f"{uuid}:{nid}:{x}:{y}")
    subprocess.run(["gsettings", "set", "org.cinnamon", "next-desklet-id", str(nid + 1)], check=True)
    subprocess.run(["gsettings", "set", "org.cinnamon", "enabled-desklets", str(items)], check=True)
PY
}

# position on the primary monitor, in the coordinates Cinnamon stores desklets in:
# Weather top right, To-Do below it, Notes to the left of Weather – so nothing overlaps
place() {   # $1 = key -> "X Y" in Cinnamon's stage coordinates (the ones desklets are saved in)
  python3 - "$1" <<'PY' 2>/dev/null && return
import sys, json, gi
from gi.repository import Gio, GLib
key = sys.argv[1]

def from_cinnamon():
    """Primary screen, all screens and the UI scale, straight from Cinnamon, in the coordinates
    desklets are stored in. Wayland session with whole-number scaling (100 %, 200 %): screen
    pixels and UI scale 1 or 2; with fractional scaling (125 % …): logical pixels, UI scale 1.
    (Not GetMonitorWorkRect: it can take Cinnamon down.)"""
    bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
    code = ("(() => { let l = Main.layoutManager, m = l.primaryMonitor;"
            " return [m.x, m.y, m.width, m.height, global.ui_scale,"
            " l.monitors.map(n => [n.x, n.y, n.width, n.height])]; })()")
    ok, out = bus.call_sync("org.Cinnamon", "/org/Cinnamon", "org.Cinnamon", "Eval",
                            GLib.Variant("(s)", (code,)), GLib.VariantType("(bs)"),
                            Gio.DBusCallFlags.NONE, 3000, None).unpack()
    if not ok:
        raise RuntimeError(out)
    x, y, w, h, scale, screens = json.loads(out)
    return x, y, w, h, int(scale) or 1, screens

def from_gdk():                                      # Cinnamon not running: size from GTK
    gi.require_version("Gdk", "3.0")
    from gi.repository import Gdk
    d = Gdk.Display.get_default()
    g = (d.get_primary_monitor() or d.get_monitor(0)).get_geometry()
    return g.x, g.y, g.width, g.height, 1, None

try:
    x, y, w, h, s, screens = from_cinnamon()
except Exception:
    x, y, w, h, s, screens = from_gdk()
old = key.startswith("old-")
if old:                    # where version 1.1.1 placed it: logical size × GTK scale (the 125 % bug)
    key = key[4:]
    try:
        gi.require_version("Gdk", "3.0")
        from gi.repository import Gdk
        d = Gdk.Display.get_default()
        m = d.get_primary_monitor() or d.get_monitor(0)
        g, s = m.get_geometry(), m.get_scale_factor()
        x, y, w, h = g.x * s, g.y * s, g.width * s, g.height * s
    except Exception:
        sys.exit(1)
if key == "screens":                                 # all screens, only known from Cinnamon
    if not screens:
        sys.exit(1)
    print(";".join(",".join(str(int(v)) for v in r) for r in screens))
    sys.exit(0)
right = x + w - 40 * s
top = y + 70 * s                                      # below a panel or menu bar at the top
half = h // 2
if old:                                              # the formula of version 1.1.1
    weather_w, todo_w, notes_w = 334 * s, 312 * s, 326 * s
    pos = {
        "weather": (right - weather_w, top),
        "todo":    (right - todo_w, top + min(430 * s, half)),
        "notes":   (right - weather_w - 24 * s - notes_w, top),
        "clock":   (right - weather_w - 24 * s - notes_w, top + min(380 * s, half)),
        "media":   (right - weather_w - notes_w - 312 * s - 48 * s, top),
    }[key]
else:
    # every widget starts 360 px wide (CARD_W in the widgets) + 2 × 12 px room for the shadow
    weather_w = todo_w = notes_w = media_w = 384 * s
    gap = 12 * s
    notes_x = right - weather_w - gap - notes_w
    pos = {
        "weather": (right - weather_w, top),
        "todo":    (right - todo_w, top + min(430 * s, half)),
        "notes":   (notes_x, top),
        "clock":   (notes_x, top + min(380 * s, half)),
        "media":   (notes_x - gap - media_w, top),
    }[key]
print(int(max(x, pos[0])), int(max(y, pos[1])))
PY
  # without Python/GTK: a screen 1920 px wide (logical) is the most common
  case "$1" in
    weather) echo "1496 70" ;;
    todo)    echo "1496 500" ;;
    notes)   echo "1100 70" ;;
    clock)   echo "1100 450" ;;
    media)   echo "704 70" ;;
  esac
}

cinnamon_running() {
  dbus-send --session --print-reply --dest=org.freedesktop.DBus /org/freedesktop/DBus \
    org.freedesktop.DBus.NameHasOwner string:org.Cinnamon 2>/dev/null | grep -q "boolean true"
}
RELOGIN_FLAG="${TMPDIR:-/tmp}/monterra-suite-relogin-$$"
reload_xlet() {   # $1 = uuid
  dbus-send --session --dest=org.Cinnamon --type=method_call /org/Cinnamon \
    org.Cinnamon.ReloadXlet string:"$1" string:"DESKLET" >/dev/null 2>&1 || true
}

# ------------------------------------------------------------------ install / remove one widget
install_one() {   # $1 = key, $2 = 1 to put it on the desktop; prints result lines
  local key="$1" uuid src dest was count
  uuid=$(uuid_of "$key"); src="$HERE/desklets/$uuid"; dest="$DESKLET_DIR/$uuid"
  [ -f "$src/desklet.js" ] || { printf "$S_R_FAILED\n" "$(name_of "$key")"; return 1; }
  was=$(old_version "$key")

  mkdir -p "$DESKLET_DIR"
  rm -rf "$dest"
  cp -r "$src" "$dest" || { printf "$S_R_FAILED\n" "$(name_of "$key")"; return 1; }
  rm -rf "$dest/po"                               # translation sources, not needed at runtime

  # translations – Cinnamon looks for them in ~/.local/share/locale.
  # A running Cinnamon keeps a translation file open once it has read it, so a file is never
  # overwritten in place (menus then show garbled text): a new file is moved in instead. The
  # widget itself reads "<uuid>.<version>.mo" – a new name with every version, so it always
  # gets the matching texts right away; "<uuid>.mo" is for the settings dialog.
  local lang target ver
  ver=$(new_version "$key")
  for mo in "$dest"/locale/*/LC_MESSAGES/"$uuid".mo; do
    [ -f "$mo" ] || continue
    lang=$(basename "$(dirname "$(dirname "$mo")")")
    target="$HOME/.local/share/locale/$lang/LC_MESSAGES"
    mkdir -p "$target"
    for name in "$uuid.mo" "$uuid.$ver.mo"; do
      cmp -s "$mo" "$target/$name" && continue
      cp "$mo" "$target/$name.new.$$" && mv -f "$target/$name.new.$$" "$target/$name"
    done
    for old in "$target/$uuid".*.mo; do                # translations of earlier versions
      [ -e "$old" ] && [ "$old" != "$target/$uuid.$ver.mo" ] && rm -f "$old"
    done
  done

  if [ -n "$was" ]; then printf "$S_R_UPDATED\n" "$(name_of "$key")"
  else printf "$S_R_INSTALLED\n" "$(name_of "$key")"; fi

  count=$(desklets "$uuid" count 2>/dev/null || echo 0)
  if [ "${count:-0}" -gt 0 ] && [ "$RUNNING" = 1 ]; then  # bring copies outside every screen back
    local screens
    screens=$(place screens)
    [ -n "$screens" ] && desklets "$uuid" rescue "$screens" $(place "$key") $(place "old-$key") >/dev/null 2>&1
  fi
  if [ "${count:-0}" -gt 1 ]; then
    # Several copies on the desktop (two clocks, two lists …): Cinnamon's reload loses all of
    # them, and in the Wayland session Cinnamon cannot restart – the new version starts with
    # the next login.
    if [ "$RUNNING" = 1 ]; then : > "$RELOGIN_FLAG"; fi
  elif [ "${count:-0}" -gt 0 ]; then
    # reload twice: older versions unregistered the settings of the reloaded copy when they
    # were removed (the settings dialog then lost the widget until Cinnamon was restarted)
    if [ "$RUNNING" = 1 ]; then reload_xlet "$uuid"; sleep 1.5; reload_xlet "$uuid"; fi
  elif [ "$2" = 1 ]; then
    read -r X Y <<< "$(place "$key")"
    desklets "$uuid" add "${X%.*}" "${Y%.*}" && echo "$S_R_PLACED"
    # let Cinnamon load the new files fresh – otherwise an old copy removed in this
    # session can block the new widget until the next login. Twice: if this widget was on the
    # desktop more than once earlier in the session, the first reload can lose it (Cinnamon 6.0–6.6)
    if [ "$RUNNING" = 1 ]; then sleep 1.5; reload_xlet "$uuid"; sleep 1.5; reload_xlet "$uuid"; fi
  fi
}

remove_one() {   # $1 = key
  local key="$1" uuid
  uuid=$(uuid_of "$key")
  desklets "$uuid" remove >/dev/null 2>&1 || true
  rm -rf "${DESKLET_DIR:?}/$uuid"
  rm -f "$HOME"/.local/share/locale/*/LC_MESSAGES/"$uuid".mo "$HOME"/.local/share/locale/*/LC_MESSAGES/"$uuid".*.mo
  rm -rf "$HOME/.config/cinnamon/spices/$uuid"    # settings only – lists and notes stay
  [ "$key" = weather ] && rm -rf "$HOME/.cache/monterra-weather"   # only a cache
  printf "$S_R_REMOVED\n" "$(name_of "$key")"
}

# ------------------------------------------------------------------ selection
normalize() {   # "all" / "weather,notes" / "1 3" -> keys in fixed order
  local in=" ${1//,/ } " out="" i=1 k
  case "${in,,}" in *" all "*|" a "|*" ${S_ALL,,} "*) echo "$KEYS"; return ;; esac
  for k in $KEYS; do
    case "${in,,}" in *" $k "*|*" $i "*) out="$out $k" ;; esac
    i=$((i + 1))
  done
  # accept a few common names
  case "${in,,}" in *" wetter "*|*" tiempo "*) out="$out weather" ;; esac
  case "${in,,}" in *" to-do "*|*" tareas "*|*" aufgaben "*) out="$out todo" ;; esac
  case "${in,,}" in *" notizen "*|*" notas "*) out="$out notes" ;; esac
  case "${in,,}" in *" uhr "*|*" reloj "*) out="$out clock" ;; esac
  case "${in,,}" in *" serien "*|*" series "*|*" medien "*) out="$out media" ;; esac
  echo "$out" | tr ' ' '\n' | awk 'NF && !seen[$0]++' | tr '\n' ' '
}

unknown_names() {   # the words of a list that are no widget (for a message)
  local w out="" n
  for w in ${1//,/ }; do
    n=$(normalize "$w"); [ -n "${n// /}" ] || out="$out $w"
  done
  echo $out
}

choose() {   # $1 = install | remove -> prints keys
  local keys="$KEYS" question="$S_Q_INSTALL" k
  if [ "$1" = remove ]; then
    keys=""; for k in $KEYS; do [ -n "$(old_version "$k")" ] && keys="$keys $k"; done
    question="$S_Q_REMOVE"
  fi
  if [ "$UI" = "zenity" ]; then
    local rows=() sel
    for k in $keys; do
      rows+=("$([ "$1" = install ] && echo TRUE || echo FALSE)" "$k" "$(name_of "$k")" "$(desc_of "$k")" "$(status_of "$k")")
    done
    sel=$(zenity --list --checklist --title="$S_TITLE" --text="$(echo -e "$question")" \
      --width=1000 --height=460 --ok-label="$S_NEXT" --cancel-label="$S_CANCEL" --separator=" " \
      --column="$S_COL_CHOICE" --column="key" --column="$S_COL_WIDGET" --column="$S_COL_DESC" \
      --column="$S_COL_STATUS" --hide-column=2 --print-column=2 "${rows[@]}" 2>/dev/null) || return 1
    normalize "$sel"
  else
    local i=1 ans def
    echo; echo -e "$question" >&2; echo >&2
    for k in $keys; do
      printf "  %d) %-18s %s\n     %s\n" "$i" "$(name_of "$k")" "[$(status_of "$k")]" "$(desc_of "$k")" >&2
      i=$((i + 1))
    done
    echo >&2
    def="$S_ALL"; [ "$1" = remove ] && def="–"
    read -r -p "$(printf "$S_PROMPT_LIST" "$def")" ans
    [ -z "$ans" ] && { [ "$1" = install ] && ans=all || ans=""; }
    # numbers refer to the shown list
    local out="" n=1
    case "${ans,,}" in a|all|"$S_ALL") echo "$keys"; return ;; esac
    for k in $keys; do
      case " ${ans//,/ } " in *" $n "*) out="$out $k" ;; esac
      n=$((n + 1))
    done
    echo "$out $(normalize "$(echo "$ans" | tr -d '0-9')")" | tr ' ' '\n' | awk 'NF && !seen[$0]++' | tr '\n' ' '
  fi
}

# ------------------------------------------------------------------ run
RUNNING=0; cinnamon_running && RUNNING=1

if [ -z "$MODE" ]; then
  if [ "$UI" = "zenity" ]; then
    MODE=$(zenity --list --radiolist --title="$S_TITLE" --text="$(echo -e "$S_Q_MODE")" \
      --width=560 --height=340 --hide-header --ok-label="$S_NEXT" --cancel-label="$S_CANCEL" \
      --column="" --column="" --column="" --hide-column=2 --print-column=2 \
      TRUE install "$S_MODE_INSTALL" FALSE remove "$S_MODE_REMOVE" 2>/dev/null) || exit 0
  else
    echo; echo -e "$S_Q_MODE"; echo "  1) $S_MODE_INSTALL"; echo "  2) $S_MODE_REMOVE"
    read -r -p "$(printf "$S_PROMPT_CHOICE" 1)" ans
    [ "$ans" = 2 ] && MODE=remove || MODE=install
  fi
fi

if [ "$MODE" = remove ]; then
  any=""; for k in $KEYS; do [ -n "$(old_version "$k")" ] && any=1; done
  [ -n "$any" ] || { say "$S_NONE_INSTALLED"; exit 0; }
fi

if [ -n "$LIST" ]; then
  SEL=$(normalize "$LIST")
  bad=$(unknown_names "$LIST")
  if [ -n "$bad" ]; then
    printf "$S_UNKNOWN_WIDGET\n" "$bad" >&2
    [ -n "$(echo $SEL)" ] || exit 2
  fi
else
  SEL=$(choose "$MODE") || exit 0
fi
SEL=$(echo $SEL)
[ -n "$SEL" ] || { say "$S_NOTHING"; exit 0; }

if [ "$MODE" = remove ]; then
  names=""; for k in $SEL; do names="$names• $(name_of "$k")\n"; done
  if [ -z "$LIST" ]; then ask "$(printf "$S_CONFIRM_REMOVE" "$names")" || { say "$S_NOTHING"; exit 0; }; fi
  out=""; for k in $SEL; do out="$out$(remove_one "$k")\n"; done
  if [ "$RUNNING" = 1 ]; then for k in $SEL; do reload_xlet "$(uuid_of "$k")"; done; fi
  [ "$UI" = "zenity" ] || { printf "%b" "$out"; out=""; }
  msg="$(printf "$S_DONE_REMOVE" "$out")"; say "${msg/$'\n\n\n'/$'\n\n'}"
  exit 0
fi

# install: put new widgets on the desktop?
PLACE=1
[ "$FILES_ONLY" = 1 ] && PLACE=0
if [ "$PLACE" = 1 ] && [ -z "$LIST" ]; then
  fresh=""; for k in $SEL; do [ -z "$(old_version "$k")" ] && fresh=1; done
  [ -n "$fresh" ] && { ask "$S_Q_PLACE" || PLACE=0; }
fi

[ "$UI" = "zenity" ] || echo
out=""
if [ "$UI" = "zenity" ]; then
  n=$(echo $SEL | wc -w); i=0
  for k in $SEL; do
    echo "# $(name_of "$k") …"
    r=$(install_one "$k" "$PLACE"); out="$out$r\n"
    i=$((i + 1)); echo $((i * 100 / n))
    echo "$out" > "${TMPDIR:-/tmp}/monterra-suite-$$.txt"
  done | zenity --progress --title="$S_TITLE" --width=460 --auto-close --no-cancel 2>/dev/null
  out=$(cat "${TMPDIR:-/tmp}/monterra-suite-$$.txt" 2>/dev/null); rm -f "${TMPDIR:-/tmp}/monterra-suite-$$.txt"
else
  for k in $SEL; do r=$(install_one "$k" "$PLACE"); echo "$r"; out="$out$r\n"; done
fi

[ "$UI" = "zenity" ] || out=""                   # the terminal already shows the results
msg="$(printf "$S_DONE_INSTALL" "$out")"
msg="${msg/$'\n\n\n'/$'\n\n'}"
if [ -e "$RELOGIN_FLAG" ]; then                 # several copies of a widget updated
  rm -f "$RELOGIN_FLAG"
  msg="$msg\n\n$S_RELOGIN"
  [ "$UI" = "zenity" ] || echo "ℹ $(echo -e "$S_RELOGIN" | tr '\n' ' ')"   # for the setup assistant
elif [ "$RUNNING" = 1 ]; then msg="$msg\n\n$S_HINT_RELOGIN"; else msg="$msg\n\n$S_NO_CINNAMON"; fi
say "$msg"
exit 0
