# Changelog

## Monterra Extension Suite 1.1.1 – 2026-12-13

- **Wayland session (Linux Mint 27 / Cinnamon 6.8):** all five widgets checked in a Cinnamon Wayland session – display, typing, ticking off, scroll bar, number buttons, drawing, Ctrl + mouse wheel, context menus and the settings dialog work as on X11. The installer and the setup assistant run as Wayland programs.
- Installer: Cinnamon cannot restart itself in a Wayland session. When a widget that is on the desktop more than once gets updated there, the installer now says that the new version starts after logging out and back in (instead of a restart that does nothing), and the final hint says "log out and back in" instead of Alt+F2 → r.
- Installer: a newly placed widget is reloaded twice, like an update – Cinnamon 6.0–6.6 could lose it on the first reload when it had been on the desktop more than once earlier in the same session.
- READMEs: Linux Mint 27 instead of "Mint 23".
- New preview pictures: title, clock, to-do, notes and Media Reminder – each in light and dark with its settings.

## Monterra Extension Suite 1.1 – 2026-11-29

- **New: Monterra Clock 1.0.2** – time and date in the Monterra style. Digital (date above large digits) or analog (round dial with numerals, second hand in the accent colour, optionally dark at night). Three sizes, the large one with a month calendar. New style *Transparent*: no card, just the clock on the wallpaper with light or dark lettering. 24/12 hours like the panel clock or fixed, optional seconds, year and calendar week, and another time zone with its city as the label – several clocks side by side. Ticks with Cinnamon's own wall clock, so it costs almost nothing.
- **New: Monterra Media Reminder 1.1.3** – for switching between several DVD or Blu-ray box sets and streaming services: one foldable line per series with its medium, season, disc and episode (streaming: season and episode). Click a series, then the numbers 1–10 – done. Three symbols in the header show only DVDs, Blu-rays or streaming series. Unfolded cards stay open until you fold them, several at once; long lists scroll with a scroll bar (height adjustable); the series changed last is at the top when the widget starts; a fine line separates the series. Several lists possible.
- **New setup assistant** in the Monterra style, like the one of the Monterra theme: steps on the left, the widgets as cards with previews (light or dark, following the theme) and their status, a switch for placing them on the desktop, a summary and a progress page with details. Language switchable on the first page. `--classic` keeps the simple dialogs, `--text` the terminal.
- Installer: the clock and the Media Reminder join the list (`--install=clock,media`, also `uhr`, `reloj`, `serien`, `series`); new widgets are placed without overlapping.
- Fix: after an update, menus and the date could show garbled text (pieces of the translation file) until Cinnamon was restarted. The installer overwrote the translation file while Cinnamon had it open. Now each widget reads a translation file named after its version, and files are never overwritten in place – an update shows the right texts at once, even fixing a desktop that already shows garbled text, without restarting Cinnamon.
- Fix: the font setting of all widgets was ignored by Cinnamon (a quoted font name after a comma breaks its style parser) – they now use Inter as intended. Weather 1.4.3, To-Do 1.2.4, Notes 1.0.1.
- Fix: dragging a scroll bar on a widget could throw Cinnamon into fallback mode (St's scroll bar keeps a pointer grab that the widget's drag-and-drop interferes with, and the next click trips an assertion). Media Reminder and To-Do now draw their own scroll bar, dragged without that grab.
- Clock 1.0.2: everything is centred – the large digits stay in the middle of the card with or without seconds or AM/PM, and the date, week, calendar and the text under the analog dial are centred too, however long the date is.
- Clock: the time zone is picked from a list of 52 cities around the world (names translated); "Other" takes any city or time zone name. An unknown one is shown on the widget instead of filling the log.
- Installer fix: updating a widget that is on the desktop more than once (two lists, several clocks) no longer makes those copies disappear until the next login – Cinnamon's reload loses them, so the installer now restarts Cinnamon once instead (like Alt+F2 → r).

## Monterra Extension Suite 1.0 – 2026-11-27

First release of the suite: the three Monterra widgets in one package with a shared installer.

- **Installer** in German, English and Spanish: choose the language, then tick the widgets to install, update or remove. Windows with Zenity, terminal otherwise; flags for scripted use (`--install=`, `--remove=`, `--files-only`, `--text`, `--lang=`).
- New widgets are placed next to each other on the desktop without overlapping.
- **Monterra Weather 1.4.2** – weather with hourly and 5-day forecast (Open-Meteo).
- **Monterra To-Do 1.2.2** – task lists.
- **Monterra Notes 1.0** – typed and handwritten notes with graphics tablet support.

All three widgets: scaling 50–300 % (sharp on 4K), Ctrl + mouse wheel to resize, accent-colour styles matching Monterra, fixed settings dialog freezes on Cinnamon 6.6 after an update.
