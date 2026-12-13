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

UI="zenity"; LANG_SEL=""; MODE=""; LIST=""; FILES_ONLY=0; CLASSIC=0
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
  esac
done
[ -n "$DISPLAY$WAYLAND_DISPLAY" ] || UI="text"
command -v zenity >/dev/null 2>&1 || UI="text"
[ -n "$LIST" ] && UI="text"                       # with a list nothing is asked at all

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

if [ "$MODE" = help ]; then echo "$S_HELP"; exit 0; fi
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
desklets() {   # $1 = uuid, $2 = add X Y | remove | count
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

# position on the primary monitor (physical pixels, like Cinnamon stores them):
# Weather top right, To-Do below it, Notes to the left of Weather – so nothing overlaps
place() {   # $1 = key -> "X Y"
  python3 - "$1" <<'PY' 2>/dev/null && return
import sys, gi
gi.require_version("Gdk", "3.0")
from gi.repository import Gdk
d = Gdk.Display.get_default()
m = d.get_primary_monitor() or d.get_monitor(0)
g, s = m.get_geometry(), m.get_scale_factor()
right = (g.x + g.width) * s - 40 * s
top = g.y * s + 70 * s
weather_w, todo_w, notes_w = 334 * s, 312 * s, 326 * s
pos = {
    "weather": (right - weather_w, top),
    "todo":    (right - todo_w, top + min(430, g.height // 2) * s),
    "notes":   (right - weather_w - 24 * s - notes_w, top),
    "clock":   (right - weather_w - 24 * s - notes_w, top + min(380, g.height // 2) * s),
    "media":   (right - weather_w - notes_w - 312 * s - 48 * s, top),
}[sys.argv[1]]
print(int(pos[0]), int(pos[1]))
PY
  # fallback: screen width from xrandr
  local w
  w=$(xrandr --current 2>/dev/null | awk '/ primary /{split($4,a,"x"); print a[1]; exit}')
  [ -z "$w" ] && w=$(xrandr --current 2>/dev/null | awk '/\*/{split($1,a,"x"); print a[1]; exit}')
  [ -n "$w" ] && [ "$w" -gt 1000 ] 2>/dev/null || w=1400
  case "$1" in
    weather) echo "$((w - 374)) 70" ;;
    todo)    echo "$((w - 352)) 500" ;;
    notes)   echo "$((w - 724)) 70" ;;
    clock)   echo "$((w - 724)) 450" ;;
    media)   echo "$((w - 1060)) 70" ;;
  esac
}

cinnamon_running() {
  dbus-send --session --print-reply --dest=org.freedesktop.DBus /org/freedesktop/DBus \
    org.freedesktop.DBus.NameHasOwner string:org.Cinnamon 2>/dev/null | grep -q "boolean true"
}
restart_cinnamon() {   # like Alt+F2 → r: windows stay open, the desktop reloads in a moment
  dbus-send --session --dest=org.Cinnamon --type=method_call /org/Cinnamon \
    org.Cinnamon.RestartCinnamon boolean:true >/dev/null 2>&1
}
RESTART_FLAG="${TMPDIR:-/tmp}/monterra-suite-restart-$$"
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
  if [ "${count:-0}" -gt 1 ]; then
    # Several copies on the desktop (two clocks, two lists …): Cinnamon's reload loses all of
    # them until the next restart – so restart Cinnamon once at the end instead.
    # Under Wayland Cinnamon cannot restart: the new version starts with the next login.
    if [ "$RUNNING" = 1 ] && [ "$WAYLAND" = 1 ]; then : > "$RELOGIN_FLAG"
    elif [ "$RUNNING" = 1 ]; then : > "$RESTART_FLAG"; fi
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
  case "${1,,}" in all|a|"$S_ALL") echo "$KEYS"; return ;; esac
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
# Wayland session: Cinnamon cannot restart itself there (Alt+F2 → r does nothing either)
WAYLAND=0; [ "${XDG_SESSION_TYPE:-}" = "wayland" ] && WAYLAND=1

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

if [ -n "$LIST" ]; then SEL=$(normalize "$LIST"); else SEL=$(choose "$MODE") || exit 0; fi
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

if [ -e "$RESTART_FLAG" ]; then                 # several copies of a widget: reload the desktop once
  rm -f "$RESTART_FLAG"
  restart_cinnamon
  sleep 3
fi
[ "$UI" = "zenity" ] || out=""                   # the terminal already shows the results
msg="$(printf "$S_DONE_INSTALL" "$out")"
msg="${msg/$'\n\n\n'/$'\n\n'}"
if [ -e "$RELOGIN_FLAG" ]; then                 # Wayland, several copies of a widget updated
  rm -f "$RELOGIN_FLAG"
  msg="$msg\n\n$S_RELOGIN"
  [ "$UI" = "zenity" ] || echo "ℹ $(echo -e "$S_RELOGIN" | tr '\n' ' ')"   # for the setup assistant
elif [ "$RUNNING" = 1 ] && [ "$WAYLAND" = 1 ]; then msg="$msg\n\n$S_HINT_RELOGIN"
elif [ "$RUNNING" = 1 ]; then msg="$msg\n\n$S_HINT_RESTART"; else msg="$msg\n\n$S_NO_CINNAMON"; fi
say "$msg"
exit 0
