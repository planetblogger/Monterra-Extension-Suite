# Monterra Extension Suite – Installer, Deutsch
# (\n = Zeilenumbruch, %s wird ersetzt)
S_TITLE="Monterra Extension Suite"
S_NEXT="Weiter"
S_CANCEL="Abbrechen"
S_YES="Ja"
S_NO="Nein"
S_CLOSE="Schließen"

S_NO_SUDO="Bitte ohne sudo starten – die Widgets werden nur für deinen Benutzer eingerichtet."
S_WRONG_DIR="Ordner „desklets“ nicht gefunden – bitte im entpackten Ordner der Monterra Extension Suite starten."
S_NO_CINNAMON="Cinnamon läuft gerade nicht.\nDie Widgets werden installiert und erscheinen nach der nächsten Anmeldung unter\nRechtsklick auf den Schreibtisch → Desklets hinzufügen."

S_Q_MODE="Willkommen zur Monterra Extension Suite!\n\nFünf Widgets für den Cinnamon-Desktop im Monterra-Stil.\nWas möchtest du tun?"
S_MODE_INSTALL="Widgets installieren oder aktualisieren"
S_MODE_REMOVE="Widgets entfernen"

S_COL_CHOICE="Auswahl"
S_COL_WIDGET="Widget"
S_COL_DESC="Beschreibung"
S_COL_STATUS="Status"

S_W_WEATHER="Monterra Wetter"
S_D_WEATHER="Aktuelles Wetter, stündliche und 5-Tage-Vorhersage (Open-Meteo, ohne Konto)"
S_W_TODO="Monterra To-Do"
S_D_TODO="Aufgabenliste zum Abhaken – mehrere Listen möglich"
S_W_NOTES="Monterra Notizen"
S_D_NOTES="Notizen getippt oder handschriftlich – mit Grafiktablett und Stiftdruck"
S_W_CLOCK="Monterra Uhr"
S_D_CLOCK="Uhrzeit und Datum – auch mit Monatskalender oder anderer Zeitzone"
S_W_MEDIA="Monterra Media Reminder"
S_D_MEDIA="Merkt sich Staffel, Disc und Folge deiner DVD- und Blu-ray-Serien"

S_ST_NEW="nicht installiert"
S_ST_SAME="installiert (%s)"
S_ST_UPDATE="Update %s → %s"

S_Q_INSTALL="Welche Widgets möchtest du installieren?\n\nBereits installierte werden aktualisiert – Einstellungen, Listen und Notizen bleiben erhalten."
S_Q_REMOVE="Welche Widgets möchtest du entfernen?\n\nDeine Listen und Notizen bleiben als Sicherung erhalten."
S_NONE_INSTALLED="Es ist noch kein Widget der Monterra Extension Suite installiert."
S_Q_PLACE="Neu installierte Widgets gleich auf den Schreibtisch legen?\n(Sonst später: Rechtsklick auf den Schreibtisch → Desklets hinzufügen.)"
S_CONFIRM_REMOVE="Diese Widgets werden vom Schreibtisch entfernt und deinstalliert:\n\n%s\nFortfahren?"
S_NOTHING="Keine Auswahl – es wurde nichts geändert."
S_BAD_OPTION="Unbekannte Option: %s"
S_UNKNOWN_WIDGET="Unbekanntes Widget: %s – bekannt sind weather, todo, notes, clock, media und all."

S_R_INSTALLED="✓ %s installiert"
S_R_UPDATED="✓ %s aktualisiert"
S_R_PLACED="   liegt jetzt auf dem Schreibtisch"
S_R_REMOVED="✓ %s entfernt"
S_R_FAILED="✗ %s: fehlgeschlagen"

S_DONE_INSTALL="Fertig!\n\n%s\nEinstellungen: Rechtsklick auf ein Widget → Konfigurieren …\nBreite und Höhe: eine Kante des Widgets mit der Maus ziehen. Alles größer: Strg + Mausrad.\nWeitere Widgets: Rechtsklick auf den Schreibtisch → Desklets hinzufügen."
S_DONE_REMOVE="Fertig!\n\n%s\nDeine Listen und Notizen liegen weiterhin in\n~/.local/share/monterra-todo/, ~/.local/share/monterra-notes/ und ~/.local/share/monterra-media/."
S_WAYLAND_ONLY="Die Monterra Extension Suite ist für die Wayland-Sitzung von Cinnamon (Linux Mint 27) gemacht und unterstützt X11 nicht.

Bitte abmelden, im Anmeldebildschirm „Cinnamon (Wayland)“ wählen und den Installer erneut starten.
Installierte Widgets entfernen geht auch hier: bash install.sh --remove=all"
S_RELOGIN="Einige Widgets liegen mehrfach auf dem Schreibtisch. Cinnamon kann sie jetzt nicht neu laden – die neue Version startet nach dem Ab- und wieder Anmelden."
S_HINT_RELOGIN="Falls ein Widget nicht sofort erscheint: einmal ab- und wieder anmelden."

S_PROMPT_CHOICE="Auswahl (Enter = %s): "
S_PROMPT_LIST="Nummern mit Leerzeichen (z. B. 1 3), a = alle, Enter = %s: "
S_ALL="alle"

# ---- Einrichtungs-Assistent (tools/wizard.py)
S_W_BACK="Zurück"
S_W_INSTALL="Installieren"
S_W_REMOVE_BTN="Entfernen"
S_W_LANGUAGE="Sprache"
S_W_WELCOME_T="Willkommen zur Monterra Extension Suite"
S_W_WELCOME_D="Fünf leichtgewichtige Widgets für den Cinnamon-Desktop im Monterra-Stil – Wetter, To-Do, Notizen, Uhr und Media Reminder. Sie laufen direkt in Cinnamon, ohne Zusatzprogramm und ohne Autostart."
S_W_MODE_INSTALL_T="Installieren oder aktualisieren"
S_W_MODE_INSTALL_D="Widgets auswählen und auf den Schreibtisch legen. Einstellungen, Listen und Notizen bleiben erhalten."
S_W_MODE_REMOVE_T="Widgets entfernen"
S_W_MODE_REMOVE_D="Ausgewählte Widgets vom Schreibtisch nehmen und deinstallieren. Listen und Notizen bleiben als Sicherung."
S_W_STEP_WELCOME="Willkommen"
S_W_STEP_WIDGETS="Widgets"
S_W_STEP_SUMMARY="Zusammenfassung"
S_W_STEP_INSTALL="Installation"
S_W_STEP_REMOVE="Entfernen"
S_W_WIDGETS_T="Welche Widgets möchtest du?"
S_W_WIDGETS_D="Bereits installierte Widgets werden aktualisiert."
S_W_REMOVE_T="Welche Widgets sollen entfernt werden?"
S_W_REMOVE_D="Deine Listen und Notizen bleiben als Sicherung erhalten."
S_W_PLACE_T="Neue Widgets gleich auf den Schreibtisch legen"
S_W_PLACE_D="Sonst später: Rechtsklick auf den Schreibtisch → Desklets hinzufügen."
S_W_SUMMARY_T="Alles bereit"
S_W_SUMMARY_D="Diese Widgets werden jetzt installiert. Ein Passwort ist nicht nötig – die Widgets werden nur für deinen Benutzer eingerichtet."
S_W_SUMMARY_REMOVE_D="Diese Widgets werden jetzt entfernt:"
S_W_RUN_INSTALL="Widgets werden installiert …"
S_W_RUN_REMOVE="Widgets werden entfernt …"
S_W_RUN_D="Das dauert nur einen Moment. Falls nötig, lädt Cinnamon den Schreibtisch kurz neu – deine Fenster bleiben offen."
S_W_DONE_T="Fertig!"
S_W_REMOVED_T="Entfernt"
S_W_DONE_D="Einstellungen: Rechtsklick auf ein Widget → Konfigurieren …\n\nBreite und Höhe: eine Kante des Widgets mit der Maus ziehen. Alles größer: Strg + Mausrad.\n\nWeitere Widgets: Rechtsklick auf den Schreibtisch → Desklets hinzufügen."
S_W_REMOVED_D="Deine Listen und Notizen liegen weiterhin in ~/.local/share/monterra-todo/, ~/.local/share/monterra-notes/ und ~/.local/share/monterra-media/."
S_W_FAILED_T="Nicht alles hat geklappt"
S_W_FAILED_D="Einzelheiten stehen unten. Du kannst den Assistenten einfach noch einmal starten."
S_W_DETAILS="Einzelheiten"
S_W_QUIT_Q="Die Installation läuft noch. Trotzdem beenden?"
S_W_PICK_ONE="Bitte mindestens ein Widget auswählen."
S_W_BADGE_NEW="Neu"

S_HELP="Monterra Extension Suite – Installer (für die Wayland-Sitzung von Cinnamon)

  bash install.sh                      geführte Installation (Fenster oder Terminal)
  bash install.sh --install=LISTE      ohne Fragen installieren/aktualisieren
  bash install.sh --remove=LISTE       ohne Fragen entfernen
  bash install.sh --files-only         neue Widgets nicht auf den Schreibtisch legen
  bash install.sh --text               Fragen im Terminal statt in Fenstern
  bash install.sh --classic            einfache Dialoge statt Einrichtungs-Assistent
  bash install.sh --lang=de|en|es      Sprache wählen

LISTE: all oder z. B. weather,todo,notes,clock,media"
