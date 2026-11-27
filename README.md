# Monterra Extension Suite

> **Deutsch:** [README.de.md](README.de.md) · **Español:** [README.es.md](README.es.md)

Three desktop widgets (Cinnamon desklets) in the **Monterra** style: a card in the accent colour, Inter typography and two-tone symbols based on the Phosphor icons. A stand-alone add-on to the [Monterra theme](https://github.com/planetblogger/Monterra) – **not** part of its setup package, and it works with any other Cinnamon theme as well.

![Monterra Extension Suite](previews/monterra-extension-suite.png)

| Widget | What it does |
|---|---|
| **Monterra Weather** 1.4.2 | Current weather, hourly forecast and 5-day forecast with temperature bars. Data from Open-Meteo – free, no account, no API key. |
| **Monterra To-Do** 1.2.2 | A task list to tick off. Several lists side by side ("Shopping", "Project" …). |
| **Monterra Notes** 1.0 | Notes typed or **handwritten** – with a graphics tablet, pen pressure and the pen's eraser end. |

Made for Linux Mint 22.x (Cinnamon 6.6) and Mint 23 (Cinnamon 6.8); runs on Cinnamon 5.8 and later. Sharp on 4K: every widget scales from 50 to 300 %.

## Installation

Download and unpack the suite, open a terminal in the folder and start the installer – **without** `sudo`:

```bash
bash install.sh
```

The installer asks for the language (Deutsch · English · Español), then shows the three widgets with their status (*not installed* / *installed* / *update*). Tick the ones you want – that's it. With Zenity (preinstalled on Linux Mint) the questions appear in windows, otherwise in the terminal.

Already installed widgets are updated; settings, lists and notes are kept.

### Without questions

| Command | Effect |
|---|---|
| `bash install.sh --install=all` | install or update all three |
| `bash install.sh --install=weather,notes` | only the named widgets |
| `bash install.sh --remove=todo` | remove a widget – lists and notes are kept |
| `bash install.sh --files-only` | do not put new widgets on the desktop |
| `bash install.sh --text` | ask in the terminal instead of windows |
| `bash install.sh --lang=es` | choose the language (`de`, `en`, `es`) |

Names: `weather`, `todo`, `notes` or `all`.

New widgets are placed at the top right of the desktop without overlapping – drag them wherever you like. More copies (a second city, another list, more notes): right-click the desktop → **Add Desklets**.

## Using the widgets

Right-click a widget → **Configure…** for its settings. **Ctrl + mouse wheel** over a widget changes its size at once (on 4K without display scaling try 175–200 %).

**Weather** – location as a city or coordinates; leave it empty to use the city of your time zone. Three sizes, styles *accent colour* · *Monterra* · *light* · *dark*, 13 accent colours or automatic from the Monterra theme, °C/°F, update interval.

**To-Do** – click the circle to tick a task off, *New task* + Enter to add, double-click to edit, × to delete (right-click → *Restore deleted task*).

**Notes** – click and type, or write with the pen. A graphics tablet always draws (harder pressure, wider line) and its eraser end erases. With mouse or touchpad pick a tool in the bar: type, pen, eraser, ink colour, undo. Writing lines and line width in the settings.

## Lightweight

The widgets run inside Cinnamon: no extra program, no autostart entry, no extra packages. Weather sends one small request per interval (about 2 KB) and keeps the last answer in `~/.cache/monterra-weather/`. To-Do and Notes do nothing until you click and save small files in `~/.local/share/monterra-todo/` and `~/.local/share/monterra-notes/`.

## Privacy

Only the Weather widget uses the network: the place name (once, for the search) and the coordinates go to [Open-Meteo.com](https://open-meteo.com). No location lookup by IP address, no tracking.

## Languages

Widgets and installer: English, German, Spanish. Translations are in `desklets/*/po/` – new languages are welcome.

## Folder contents

```
install.sh            installer (de / en / es)
languages/            installer texts
desklets/             the three widgets (Cinnamon desklets)
previews/             screenshots
```

## License

GPL-3.0 (like Monterra) – see [LICENSE](LICENSE). Weather data: Open-Meteo.com, CC BY 4.0. Symbols based on the [Phosphor icons](https://phosphoricons.com) (MIT, `desklets/*/icons/LICENSE-phosphor.txt`).
