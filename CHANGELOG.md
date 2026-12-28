# Changelog

## Monterra Extension Suite 1.3 – 2026-12-26

**Wayland only.** The suite is now made solely for the Wayland session of Cinnamon (Linux Mint 27, Cinnamon 6.8).

- The installer checks the session (asking the running Cinnamon, then the login session). In an X11 session it stops with a clear message and installs nothing; removing widgets (`--remove=…`) still works there.
- Removed the X11 parts: restarting Cinnamon after an update (not possible under Wayland – several copies of a widget now start with the next login, as before in Wayland), the screen size from xrandr, the "Alt+F2, r" hints, the separate eraser device of X11 tablets (Wayland reports the tablet tool with every event) and the code for Cinnamon 5.8 (needed no Wayland, now Cinnamon 6.0 or later).
- Kept for Wayland: whole-number scaling (100 %, 200 %, where Cinnamon works in screen pixels with a UI scale of 2) and fractional scaling (125 %, 150 % … in logical pixels).
- Weather 1.6.0, To-Do 1.4.0, Notes 1.2.0, Clock 1.2.0, Media Reminder 1.3.0.

## Monterra Extension Suite 1.2.1 – 2026-12-24

Every function tested on X11 and Wayland – fixes and clean-up.

- **To-Do and Media Reminder:** after Enter, the next new task or series could start with the grey hint text ("New task") as real text. Fixed.
- **To-Do and Media Reminder:** a long list no longer runs below the bottom of the screen or behind the panel – the list stops above it and scrolls, so "New task" / "New series" stay reachable. Moving the widget measures again.
- **To-Do:** "Restore deleted task" now also brings back the tasks of "Remove completed tasks".
- **Ctrl + mouse wheel** now also changes the size over a long, scrolling list.
- **Notes:** text longer than the page is no longer cut off – the note grows with the text. The writing lines now sit exactly under the lines of text. While typing, a click into the text places the cursor (and dragging selects).
- **Weather and Clock:** the size "small" is no longer put on a wide card; dragging only the width now scales the content in proportion; dragging only the bottom edge keeps the width. The unknown-time-zone note of the clock is shorter, so the card keeps its width.
- **Media Reminder:** renaming a series by double-click no longer folds it; switching between DVD, Blu-ray and Streaming counts as a change for "last changed first".
- **Installer:** unknown options and widget names are reported (exit code 2) instead of being ignored; "all" also works inside a list. With several monitors, an update no longer moves widgets from a second screen to the main screen. The closing hints mention resizing at the edges.
- No more warnings in the log when a widget is reloaded or removed.
- Removed leftovers of earlier versions: style rules and translations of the old width and height settings, an unused installer text, unused helper functions and a second click handler.
- Weather 1.5.1, To-Do 1.3.1, Notes 1.1.1, Clock 1.1.1, Media Reminder 1.2.1.

## Monterra Extension Suite 1.2 – 2026-12-19

- **New: width and height by mouse.** Every widget can be resized at its outer edges and corners – the pointer shows the direction at the edge. Dragging the left or top edge keeps the opposite edge in place; Esc cancels. The size is stored per widget, so two lists or clocks can have different sizes. Right-click → *Reset width and height* (also in the settings) goes back to the normal size.
  - To-Do, Notes and Media Reminder get more room: a taller list or series list shows more lines and scrolls only when it is full, a taller note gives more room to write.
  - Weather and Clock scale their whole content to the card, like a picture, and keep it centred.
- **The same width for all widgets:** every widget starts 360 px wide (at 100 %), so newly placed widgets line up in neat columns. Ctrl + mouse wheel still changes the size of everything at once.
- Settings: the separate width options of To-Do and Notes, the note height, the number of visible tasks and the list height of the Media Reminder are replaced by the mouse resizing.
- Weather 1.5.0, To-Do 1.3.0, Notes 1.1.0, Clock 1.1.0, Media Reminder 1.2.0.

## Monterra Extension Suite 1.1.2 – 2026-12-19

- **Fix: widgets did not appear with display scaling in a Wayland session** (e.g. 125 % or 200 % on Linux Mint 27). Cinnamon works in logical pixels there, but the installer still multiplied the positions by the scale – the widgets landed outside the screen. The installer now asks Cinnamon itself for the screen and its scale, so the positions are right on X11 and Wayland, with and without fractional scaling.
- Updating brings widgets back that lie outside the screen or still sit exactly where version 1.1.1 put them with the wrong scale. Widgets you moved yourself stay where they are.
- **All widgets keep themselves on the screen:** when less than half of a widget is visible – after changing the scaling, after removing a monitor – it moves into the nearest screen and remembers the new place. Weather 1.4.4, To-Do 1.2.5, Notes 1.0.2, Clock 1.0.3, Media Reminder 1.1.4.
- New widgets are placed with their real width, so the Media Reminder no longer overlaps the note.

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
