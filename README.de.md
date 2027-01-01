# Monterra Extension Suite

> **English:** [README.md](README.md) · **Español:** [README.es.md](README.es.md)

Fünf Schreibtisch-Widgets (Cinnamon-Desklets) im **Monterra**-Stil: eine Karte in der Akzentfarbe, Inter-Typografie und zweifarbige Symbole auf Basis der Phosphor-Icons. Eine eigenständige Ergänzung zum [Monterra-Theme](https://github.com/planetblogger/Monterra) – **nicht** Teil des Setup-Pakets und auch mit jedem anderen Cinnamon-Theme nutzbar.

![Monterra Extension Suite](previews/monterra-extension-suite.jpg)

> **Nur für Linux Mint 27 Cinnamon (Wayland).** Alle Apps der Monterra-Serie sind ausschließlich für Linux Mint 27 Cinnamon (Wayland) entwickelt und optimiert. Es gibt keinen X11-Support mehr.

| Widget | Was es kann |
|---|---|
| **Monterra Wetter** 1.6.0 | Aktuelles Wetter, stündliche Vorhersage und 5-Tage-Vorhersage mit Temperaturbalken. Daten von Open-Meteo – kostenlos, ohne Konto, ohne API-Schlüssel. |
| **Monterra To-Do** 1.4.0 | Aufgabenliste zum Abhaken. Mehrere Listen nebeneinander („Einkauf“, „Projekt“ …). |
| **Monterra Notizen** 1.2.0 | Notizen getippt oder **handschriftlich** – mit Grafiktablett, Stiftdruck und Radierer-Ende des Stifts. |
| **Monterra Uhr** 1.2.0 | Uhrzeit und Datum – digital oder analog, auf einer Karte oder **transparent** direkt auf dem Hintergrundbild, wahlweise mit Monatskalender oder anderer Zeitzone. |
| **Monterra Media Reminder** 1.3.0 | Merkt sich Staffel, Disc und Folge jeder Serie, die du auf DVD, Blu-ray oder bei einem Streaming-Dienst schaust – ein Klick auf die Zahlen 1–10. |

Gemacht für die **Wayland-Sitzung** von Linux Mint 27 (Cinnamon 6.8). X11-Sitzungen werden nicht unterstützt – der Installer bricht dort ab. Scharf auf 4K: Jedes Widget lässt sich von 50 bis 300 % skalieren.

## Ansichten

| **Hell und dunkel** | **Wetter** |
|---|---|
| <img src="previews/light-and-dark.jpg" alt="Hell und dunkel"> | <img src="previews/weather.jpg" alt="Wetter"> |
| **To-Do** | **Notizen** |
| <img src="previews/todo.jpg" alt="To-Do"> | <img src="previews/notes.jpg" alt="Notizen"> |
| **Uhr** | **Media Reminder** |
| <img src="previews/clock.jpg" alt="Uhr"> | <img src="previews/media-reminder.jpg" alt="Media Reminder"> |
| **13 Akzentfarben** | **Einrichtungs-Assistent** |
| <img src="previews/accent-colours.jpg" alt="13 Akzentfarben"> | <img src="previews/setup-assistant.jpg" alt="Einrichtungs-Assistent"> |

## Installation

Suite herunterladen und entpacken, im Ordner ein Terminal öffnen und den Installer starten – **ohne** `sudo`:

```bash
bash install.sh
```

Der Installer fragt nach der Sprache (Deutsch · English · Español) und zeigt dann die fünf Widgets mit ihrem Status (*nicht installiert* / *installiert* / *Update*). Gewünschte Widgets anhaken – fertig. Auf dem Desktop öffnet sich ein Einrichtungs-Assistent im Monterra-Stil (wie beim Monterra-Theme): Sprache und Installieren/Entfernen auf der ersten Seite, die Widgets als Karten mit Vorschau, eine Zusammenfassung, dann der Fortschritt. Kein Passwort nötig. Ohne GTK kommen die einfachen Zenity-Dialoge oder das Terminal zum Einsatz.

Bereits installierte Widgets werden aktualisiert; Einstellungen, Listen und Notizen bleiben erhalten.

### Ohne Rückfragen

| Befehl | Wirkung |
|---|---|
| `bash install.sh --install=all` | alle fünf installieren oder aktualisieren |
| `bash install.sh --install=weather,notes` | nur die genannten Widgets |
| `bash install.sh --remove=todo` | Widget entfernen – Listen und Notizen bleiben |
| `bash install.sh --files-only` | neue Widgets nicht auf den Schreibtisch legen |
| `bash install.sh --text` | Fragen im Terminal statt in Fenstern |
| `bash install.sh --classic` | einfache Dialoge statt Einrichtungs-Assistent |
| `bash install.sh --lang=de` | Sprache wählen (`de`, `en`, `es`) |

Namen: `weather`, `todo`, `notes`, `clock`, `media` oder `all` (auch `wetter`, `aufgaben`, `notizen`, `uhr`, `serien`).

Neue Widgets landen oben rechts auf dem Schreibtisch, ohne sich zu überlappen, alle gleich breit – danach einfach verschieben. Weitere Exemplare (zweite Stadt, weitere Liste, mehr Notizen): Rechtsklick auf den Schreibtisch → **Desklets hinzufügen**.

## Bedienung

Rechtsklick auf ein Widget → **Konfigurieren …** öffnet die Einstellungen. **Strg + Mausrad** über einem Widget ändert sofort die Größe (bei 4K ohne Anzeigeskalierung 175–200 % probieren).

**Breite und Höhe:** jede Außenkante und Ecke eines Widgets lässt sich mit der Maus ziehen – an der Kante ändert sich der Mauszeiger. To-Do, Notizen und Media Reminder bekommen mehr Platz (eine höhere Liste zeigt mehr Zeilen); Wetter und Uhr skalieren ihren Inhalt passend zur Karte. Esc während des Ziehens bricht ab; Rechtsklick → *Breite und Höhe zurücksetzen* stellt die normale Größe wieder her.

**Wetter** – Ort als Stadt oder Koordinaten; leer lassen = Stadt der Zeitzone. Drei Größen, Stile *Akzentfarbe* · *Monterra* · *hell* · *dunkel*, 13 Akzentfarben oder automatisch aus dem Monterra-Theme, °C/°F, Aktualisierungsintervall.

**To-Do** – Kreis anklicken zum Abhaken, *Neue Aufgabe* + Eingabe zum Hinzufügen, Doppelklick zum Bearbeiten, × zum Löschen (Rechtsklick → *Gelöschte Aufgabe wiederherstellen*).

**Notizen** – anklicken und tippen oder mit dem Stift schreiben. Ein Grafiktablett zeichnet immer (mehr Druck, breitere Linie), sein Radierer-Ende radiert. Mit Maus oder Touchpad ein Werkzeug in der Leiste wählen: Tippen, Stift, Radierer, Tintenfarbe, Rückgängig. Schreiblinien und Strichstärke in den Einstellungen.

**Uhr** – digital (Datum über großen Ziffern) oder analog (rundes Zifferblatt, auf Wunsch nachts dunkel). Drei Größen, die große mit Monatskalender. Der Stil *Transparent* zeigt nur die Uhr auf dem Hintergrundbild, mit heller oder dunkler Schrift und weichem Schatten. 24 oder 12 Stunden wie die Uhr in der Leiste oder fest eingestellt, auf Wunsch Sekunden, Jahr und Kalenderwoche. Für eine zweite Uhr eine Stadt aus der Zeitzonen-Liste wählen (oder eine andere eingeben); ihr Name erscheint als Beschriftung.

**Media Reminder** – *Neue Serie* + Name + Eingabe. Serie (oder ihren Pfeil) anklicken klappt sie auf: DVD, Blu-ray oder Streaming wählen und die Knöpfe 1–10 für Staffel, Disc und Folge anklicken – fertig. Eine Karte bleibt offen, bis du sie wieder zuklappst; mehrere können gleichzeitig offen sein. Lange Listen lassen sich blättern (für mehr Platz die Unterkante ziehen). Die drei Symbole im Kopf zeigen nur DVDs, Blu-rays oder Streaming-Serien (erneuter Klick: alle); eine neue Serie bekommt das gerade gezeigte Medium. Die zuletzt geänderte Serie steht beim Start oben. Doppelklick auf den Namen benennt um, × löscht (Rechtsklick → *Gelöschte Serie wiederherstellen*).

## Leichtgewichtig

Die Widgets laufen in Cinnamon selbst: kein Zusatzprogramm, kein Autostart-Eintrag, keine zusätzlichen Pakete. Das Wetter-Widget stellt pro Intervall eine kleine Anfrage (etwa 2 KB) und merkt sich die letzte Antwort in `~/.cache/monterra-weather/`. To-Do und Notizen tun nichts, solange du nicht klickst, und speichern kleine Dateien in `~/.local/share/monterra-todo/` und `~/.local/share/monterra-notes/` (Media Reminder: `~/.local/share/monterra-media/`). Die Uhr wird von Cinnamons eigener Uhr einmal pro Minute geweckt (mit Sekunden einmal pro Sekunde) und ändert dann nur ein paar Beschriftungen.

## Datenschutz

Nur das Wetter-Widget nutzt das Netz: Der Ortsname (einmal, für die Suche) und die Koordinaten gehen an [Open-Meteo.com](https://open-meteo.com). Keine Standortermittlung über die IP-Adresse, kein Tracking.

## Sprachen

Widgets und Installer: Deutsch, Englisch, Spanisch. Die Übersetzungen liegen in `desklets/*/po/` – weitere Sprachen sind willkommen.

## Ordnerinhalt

```
install.sh            Installer (de / en / es)
languages/            Texte des Installers
tools/wizard.py       der Einrichtungs-Assistent
desklets/             die fünf Widgets (Cinnamon-Desklets)
previews/             Bildschirmfotos
```

## Entstehung

Die Widgets wurden mit Hilfe eines KI-Assistenten (Claude von Anthropic) entwickelt. Ich habe festgelegt, was sie können und wie sie aussehen sollen, jeden Teil auf meinen eigenen Rechnern getestet und die dabei gefundenen Fehler behoben. Der gesamte Code ist Open Source unter der GPL-3.0 – jede Zeile lässt sich lesen, ändern und weitergeben. Fehlerberichte und Pull Requests sind willkommen.

## Die Monterra-Serie

Ein Look für den ganzen Desktop. Die anderen Apps der Serie:

| App | Was es ist |
|---|---|
| **[Monterra](https://github.com/planetblogger/Monterra)** | Das Theme selbst: hell und dunkel, Dock, Menüleiste, 13 Akzentfarben, Symbole und Hintergründe |
| **[Monterra Files](https://github.com/planetblogger/Monterra-Files)** | Dateimanager mit fünf Ansichten, Schnellvorschau, zwei Bereichen und Tags |
| **[Monterra AVision Center](https://github.com/planetblogger/Monterra-AVision-Center)** | Medienzentrale für Bilder, Videos, Musik, Webradio, IPTV, YouTube und Mediatheken |
| **[Monterra Disc Player](https://github.com/planetblogger/Monterra-Disc-Player)** | DVD- und Blu-ray-Player mit Disc-Menüs |
| **[Monterra Analog Audio Recorder](https://github.com/planetblogger/Monterra-Analog-Audio-Recorder)** | Spielt Schallplatten, Kassetten und Tonbänder ab und nimmt sie auf, mit VU-Metern |
| **[Monterra Wallpaper Pack (4-Seasons)](https://github.com/planetblogger/Monterra-Wallpaper-Pack-4-Seasons)** | Acht 4K-Hintergründe mit ruhiger Bewegung, auch für Sperr- und Anmeldebildschirm |
| **[Monterra Cleaner](https://github.com/planetblogger/Monterra-Cleaner)** | Entfernt gefahrlos, was Programme zurücklassen |

![Die Monterra-Serie](previews/monterra-series.jpg)

## Lizenz

GPL-3.0 (wie Monterra) – siehe [LICENSE](LICENSE). Wetterdaten: Open-Meteo.com, CC BY 4.0. Symbole auf Basis der [Phosphor-Icons](https://phosphoricons.com) (MIT, `desklets/*/icons/LICENSE-phosphor.txt`).
