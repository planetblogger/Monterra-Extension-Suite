# Monterra Extension Suite

> **English:** [README.md](README.md) · **Español:** [README.es.md](README.es.md)

Drei Schreibtisch-Widgets (Cinnamon-Desklets) im **Monterra**-Stil: eine Karte in der Akzentfarbe, Inter-Typografie und zweifarbige Symbole auf Basis der Phosphor-Icons. Eine eigenständige Ergänzung zum [Monterra-Theme](https://github.com/planetblogger/Monterra) – **nicht** Teil des Setup-Pakets und auch mit jedem anderen Cinnamon-Theme nutzbar.

![Monterra Extension Suite](previews/monterra-extension-suite.png)

| Widget | Was es kann |
|---|---|
| **Monterra Wetter** 1.4.2 | Aktuelles Wetter, stündliche Vorhersage und 5-Tage-Vorhersage mit Temperaturbalken. Daten von Open-Meteo – kostenlos, ohne Konto, ohne API-Schlüssel. |
| **Monterra To-Do** 1.2.2 | Aufgabenliste zum Abhaken. Mehrere Listen nebeneinander („Einkauf“, „Projekt“ …). |
| **Monterra Notizen** 1.0 | Notizen getippt oder **handschriftlich** – mit Grafiktablett, Stiftdruck und Radierer-Ende des Stifts. |

Gemacht für Linux Mint 22.x (Cinnamon 6.6) und Mint 23 (Cinnamon 6.8); läuft ab Cinnamon 5.8. Scharf auf 4K: Jedes Widget lässt sich von 50 bis 300 % skalieren.

## Installation

Suite herunterladen und entpacken, im Ordner ein Terminal öffnen und den Installer starten – **ohne** `sudo`:

```bash
bash install.sh
```

Der Installer fragt nach der Sprache (Deutsch · English · Español) und zeigt dann die drei Widgets mit ihrem Status (*nicht installiert* / *installiert* / *Update*). Gewünschte Widgets anhaken – fertig. Mit Zenity (bei Linux Mint vorinstalliert) erscheinen die Fragen in Fenstern, sonst im Terminal.

Bereits installierte Widgets werden aktualisiert; Einstellungen, Listen und Notizen bleiben erhalten.

### Ohne Rückfragen

| Befehl | Wirkung |
|---|---|
| `bash install.sh --install=all` | alle drei installieren oder aktualisieren |
| `bash install.sh --install=weather,notes` | nur die genannten Widgets |
| `bash install.sh --remove=todo` | Widget entfernen – Listen und Notizen bleiben |
| `bash install.sh --files-only` | neue Widgets nicht auf den Schreibtisch legen |
| `bash install.sh --text` | Fragen im Terminal statt in Fenstern |
| `bash install.sh --lang=de` | Sprache wählen (`de`, `en`, `es`) |

Namen: `weather`, `todo`, `notes` oder `all` (auch `wetter`, `aufgaben`, `notizen`).

Neue Widgets landen oben rechts auf dem Schreibtisch, ohne sich zu überlappen – danach einfach verschieben. Weitere Exemplare (zweite Stadt, weitere Liste, mehr Notizen): Rechtsklick auf den Schreibtisch → **Desklets hinzufügen**.

## Bedienung

Rechtsklick auf ein Widget → **Konfigurieren …** öffnet die Einstellungen. **Strg + Mausrad** über einem Widget ändert sofort die Größe (bei 4K ohne Anzeigeskalierung 175–200 % probieren).

**Wetter** – Ort als Stadt oder Koordinaten; leer lassen = Stadt der Zeitzone. Drei Größen, Stile *Akzentfarbe* · *Monterra* · *hell* · *dunkel*, 13 Akzentfarben oder automatisch aus dem Monterra-Theme, °C/°F, Aktualisierungsintervall.

**To-Do** – Kreis anklicken zum Abhaken, *Neue Aufgabe* + Eingabe zum Hinzufügen, Doppelklick zum Bearbeiten, × zum Löschen (Rechtsklick → *Gelöschte Aufgabe wiederherstellen*).

**Notizen** – anklicken und tippen oder mit dem Stift schreiben. Ein Grafiktablett zeichnet immer (mehr Druck, breitere Linie), sein Radierer-Ende radiert. Mit Maus oder Touchpad ein Werkzeug in der Leiste wählen: Tippen, Stift, Radierer, Tintenfarbe, Rückgängig. Schreiblinien und Strichstärke in den Einstellungen.

## Leichtgewichtig

Die Widgets laufen in Cinnamon selbst: kein Zusatzprogramm, kein Autostart-Eintrag, keine zusätzlichen Pakete. Das Wetter-Widget stellt pro Intervall eine kleine Anfrage (etwa 2 KB) und merkt sich die letzte Antwort in `~/.cache/monterra-weather/`. To-Do und Notizen tun nichts, solange du nicht klickst, und speichern kleine Dateien in `~/.local/share/monterra-todo/` und `~/.local/share/monterra-notes/`.

## Datenschutz

Nur das Wetter-Widget nutzt das Netz: Der Ortsname (einmal, für die Suche) und die Koordinaten gehen an [Open-Meteo.com](https://open-meteo.com). Keine Standortermittlung über die IP-Adresse, kein Tracking.

## Sprachen

Widgets und Installer: Deutsch, Englisch, Spanisch. Die Übersetzungen liegen in `desklets/*/po/` – weitere Sprachen sind willkommen.

## Ordnerinhalt

```
install.sh            Installer (de / en / es)
languages/            Texte des Installers
desklets/             die drei Widgets (Cinnamon-Desklets)
previews/             Bildschirmfotos
```

## Lizenz

GPL-3.0 (wie Monterra) – siehe [LICENSE](LICENSE). Wetterdaten: Open-Meteo.com, CC BY 4.0. Symbole auf Basis der [Phosphor-Icons](https://phosphoricons.com) (MIT, `desklets/*/icons/LICENSE-phosphor.txt`).
