# Monterra Extension Suite

> **Deutsch:** [README.de.md](README.de.md) · **Español:** [README.es.md](README.es.md)

Five desktop widgets (Cinnamon desklets) in the **Monterra** style: a card in the accent colour, Inter typography and two-tone symbols based on the Phosphor icons. A stand-alone add-on to the [Monterra theme](https://github.com/planetblogger/Monterra) – **not** part of its setup package, and it works with any other Cinnamon theme as well.

![Monterra Extension Suite](previews/monterra-extension-suite.jpg)

> **Only for Linux Mint 27 Cinnamon (Wayland).** All apps of the Monterra series are developed and optimised exclusively for Linux Mint 27 Cinnamon (Wayland). There is no X11 support any more.

| Widget | What it does |
|---|---|
| **Monterra Weather** 1.6.0 | Current weather, hourly forecast and 5-day forecast with temperature bars. Data from Open-Meteo – free, no account, no API key. |
| **Monterra To-Do** 1.4.0 | A task list to tick off. Several lists side by side ("Shopping", "Project" …). |
| **Monterra Notes** 1.2.0 | Notes typed or **handwritten** – with a graphics tablet, pen pressure and the pen's eraser end. |
| **Monterra Clock** 1.2.0 | Time and date – digital or analog, on a card or **transparent** right on the wallpaper, optionally with a month calendar or another time zone. |
| **Monterra Media Reminder** 1.3.0 | Remembers season, disc and episode for each series you watch on DVD, Blu-ray or a streaming service – one click on the numbers 1–10. |

Made for the **Wayland session** of Linux Mint 27 (Cinnamon 6.8). X11 sessions are not supported – the installer stops there. Sharp on 4K: every widget scales from 50 to 300 %.

## Gallery

| **Light and dark** | **Weather** |
|---|---|
| <img src="previews/light-and-dark.jpg" alt="Light and dark"> | <img src="previews/weather.jpg" alt="Weather"> |
| **To-Do** | **Notes** |
| <img src="previews/todo.jpg" alt="To-Do"> | <img src="previews/notes.jpg" alt="Notes"> |
| **Clock** | **Media Reminder** |
| <img src="previews/clock.jpg" alt="Clock"> | <img src="previews/media-reminder.jpg" alt="Media Reminder"> |
| **13 accent colours** | **Setup assistant** |
| <img src="previews/accent-colours.jpg" alt="13 accent colours"> | <img src="previews/setup-assistant.jpg" alt="Setup assistant"> |

## Installation

Download and unpack the suite, open a terminal in the folder and start the installer – **without** `sudo`:

```bash
bash install.sh
```

The installer asks for the language (Deutsch · English · Español), then shows the five widgets with their status (*not installed* / *installed* / *update*). Tick the ones you want – that's it. On the desktop a setup assistant in the Monterra style opens (like the one of the Monterra theme): language and install/remove on the first page, the widgets as cards with previews, a summary, then the progress. No password needed. Without GTK the simple Zenity dialogs or the terminal are used.

Already installed widgets are updated; settings, lists and notes are kept.

### Without questions

| Command | Effect |
|---|---|
| `bash install.sh --install=all` | install or update all five |
| `bash install.sh --install=weather,notes` | only the named widgets |
| `bash install.sh --remove=todo` | remove a widget – lists and notes are kept |
| `bash install.sh --files-only` | do not put new widgets on the desktop |
| `bash install.sh --text` | ask in the terminal instead of windows |
| `bash install.sh --classic` | simple dialogs instead of the setup assistant |
| `bash install.sh --lang=es` | choose the language (`de`, `en`, `es`) |

Names: `weather`, `todo`, `notes`, `clock`, `media` or `all`.

New widgets are placed at the top right of the desktop without overlapping, all with the same width – drag them wherever you like. More copies (a second city, another list, more notes): right-click the desktop → **Add Desklets**.

## Using the widgets

Right-click a widget → **Configure…** for its settings. **Ctrl + mouse wheel** over a widget changes its size at once (on 4K without display scaling try 175–200 %).

**Width and height:** drag any outer edge or corner of a widget with the mouse – the pointer changes at the edge. To-Do, Notes and Media Reminder get more room (a taller list shows more lines); Weather and Clock scale their content to the card. Esc while dragging cancels; right-click → *Reset width and height* goes back to the normal size.

**Weather** – location as a city or coordinates; leave it empty to use the city of your time zone. Three sizes, styles *accent colour* · *Monterra* · *light* · *dark*, 13 accent colours or automatic from the Monterra theme, °C/°F, update interval.

**To-Do** – click the circle to tick a task off, *New task* + Enter to add, double-click to edit, × to delete (right-click → *Restore deleted task*).

**Notes** – click and type, or write with the pen. A graphics tablet always draws (harder pressure, wider line) and its eraser end erases. With mouse or touchpad pick a tool in the bar: type, pen, eraser, ink colour, undo. Writing lines and line width in the settings.

**Clock** – digital (date above large digits) or analog (round dial; dark at night if you like). Three sizes, the large one with a month calendar. Style *Transparent* puts only the time on the wallpaper, in light or dark lettering with a soft shadow. 24 or 12 hours like the panel clock or fixed, seconds, year and calendar week on request. For a second clock pick a city from the time zone list (or enter another one); its name appears as the label.

**Media Reminder** – *New series* + name + Enter. Click a series (or its arrow) to unfold it: choose DVD, Blu-ray or Streaming and click the buttons 1–10 for season, disc and episode – done. A card stays open until you fold it again, several can be open at once. Long lists scroll (drag the bottom edge for more room). The three symbols in the header show only DVDs, Blu-rays or streaming series (click again for all); a new series gets the medium shown. The series changed last is at the top when the widget starts. Double-click the name to rename it, × deletes it (right-click → *Restore deleted series*).

## Lightweight

The widgets run inside Cinnamon: no extra program, no autostart entry, no extra packages. Weather sends one small request per interval (about 2 KB) and keeps the last answer in `~/.cache/monterra-weather/`. To-Do and Notes do nothing until you click and save small files in `~/.local/share/monterra-todo/` and `~/.local/share/monterra-notes/` (Media Reminder: `~/.local/share/monterra-media/`). The clock is woken by Cinnamon's own wall clock once a minute (once a second with seconds shown) and only changes a few labels.

## Privacy

Only the Weather widget uses the network: the place name (once, for the search) and the coordinates go to [Open-Meteo.com](https://open-meteo.com). No location lookup by IP address, no tracking.

## Languages

Widgets and installer: English, German, Spanish. Translations are in `desklets/*/po/` – new languages are welcome.

## Folder contents

```
install.sh            installer (de / en / es)
languages/            installer texts
tools/wizard.py       the setup assistant
desklets/             the five widgets (Cinnamon desklets)
previews/             screenshots
```

## How the suite was made

The widgets were developed with the help of an AI assistant (Claude by Anthropic). I decided what they should do and look like, tested every part on my own machines and fixed the bugs that came up. All code is open source under the GPL-3.0 – you can read, change and share every line. Bug reports and pull requests are welcome.

## The Monterra series

One look for the whole desktop. The other apps of the series:

| App | What it is |
|---|---|
| **[Monterra](https://github.com/planetblogger/Monterra)** | The theme itself: light and dark, dock, menu bar, 13 accent colours, icons and wallpapers |
| **[Monterra Files](https://github.com/planetblogger/Monterra-Files)** | File manager with five views, quick preview, two panes and tags |
| **[Monterra AVision Center](https://github.com/planetblogger/Monterra-AVision-Center)** | Media centre for pictures, videos, music, web radio, IPTV, YouTube and media libraries |
| **[Monterra Disc Player](https://github.com/planetblogger/Monterra-Disc-Player)** | DVD and Blu-ray player with disc menus |
| **[Monterra Analog Audio Recorder](https://github.com/planetblogger/Monterra-Analog-Audio-Recorder)** | Plays and records vinyl, cassettes and tapes, with VU meters |
| **[Monterra Wallpaper Pack (4-Seasons)](https://github.com/planetblogger/Monterra-Wallpaper-Pack-4-Seasons)** | Eight 4K wallpapers with gentle motion, also for lock and login screen |
| **[Monterra Cleaner](https://github.com/planetblogger/Monterra-Cleaner)** | Safely removes what programs leave behind |

![The Monterra series](previews/monterra-series.jpg)

## License

GPL-3.0 (like Monterra) – see [LICENSE](LICENSE). Weather data: Open-Meteo.com, CC BY 4.0. Symbols based on the [Phosphor icons](https://phosphoricons.com) (MIT, `desklets/*/icons/LICENSE-phosphor.txt`).
