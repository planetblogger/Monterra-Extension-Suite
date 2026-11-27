# Monterra Extension Suite – installer, English
# (\n = line break, %s is replaced)
S_TITLE="Monterra Extension Suite"
S_NEXT="Next"
S_CANCEL="Cancel"
S_YES="Yes"
S_NO="No"
S_CLOSE="Close"
S_ENTER_CLOSE="Press Enter to close this window …"

S_NO_SUDO="Please run without sudo – the widgets are set up for your user only."
S_WRONG_DIR="Folder \"desklets\" not found – please run this inside the unpacked Monterra Extension Suite folder."
S_NO_CINNAMON="Cinnamon is not running right now.\nThe widgets will be installed and appear after your next login under\nright-click on the desktop → Add Desklets."

S_Q_MODE="Welcome to the Monterra Extension Suite!\n\nThree widgets for the Cinnamon desktop in the Monterra style.\nWhat would you like to do?"
S_MODE_INSTALL="Install or update widgets"
S_MODE_REMOVE="Remove widgets"

S_COL_CHOICE="Choice"
S_COL_WIDGET="Widget"
S_COL_DESC="Description"
S_COL_STATUS="Status"

S_W_WEATHER="Monterra Weather"
S_D_WEATHER="Current weather, hourly and 5-day forecast (Open-Meteo, no account)"
S_W_TODO="Monterra To-Do"
S_D_TODO="Task list to tick off – several lists possible"
S_W_NOTES="Monterra Notes"
S_D_NOTES="Typed or handwritten notes – with graphics tablet and pen pressure"

S_ST_NEW="not installed"
S_ST_SAME="installed (%s)"
S_ST_UPDATE="update %s → %s"

S_Q_INSTALL="Which widgets would you like to install?\n\nInstalled ones are updated – settings, lists and notes are kept."
S_Q_REMOVE="Which widgets would you like to remove?\n\nYour lists and notes are kept as a backup."
S_NONE_INSTALLED="No widget of the Monterra Extension Suite is installed yet."
S_Q_PLACE="Put newly installed widgets on the desktop right away?\n(Otherwise later: right-click on the desktop → Add Desklets.)"
S_CONFIRM_REMOVE="These widgets will be removed from the desktop and uninstalled:\n\n%s\nContinue?"
S_NOTHING="Nothing selected – nothing was changed."

S_R_INSTALLED="✓ %s installed"
S_R_UPDATED="✓ %s updated"
S_R_PLACED="   is now on the desktop"
S_R_REMOVED="✓ %s removed"
S_R_FAILED="✗ %s: failed"

S_DONE_INSTALL="Done!\n\n%s\nSettings: right-click a widget → Configure…\nResize at once: Ctrl + mouse wheel over the widget.\nMore widgets: right-click on the desktop → Add Desklets."
S_DONE_REMOVE="Done!\n\n%s\nYour lists and notes are still in\n~/.local/share/monterra-todo/ and ~/.local/share/monterra-notes/."
S_HINT_RESTART="If a widget does not appear right away: Alt+F2, then r and Enter."

S_PROMPT_CHOICE="Choice (Enter = %s): "
S_PROMPT_LIST="Numbers separated by spaces (e.g. 1 3), a = all, Enter = %s: "
S_ALL="all"

S_HELP="Monterra Extension Suite – installer

  bash install.sh                      guided installation (windows or terminal)
  bash install.sh --install=LIST       install/update without questions
  bash install.sh --remove=LIST        remove without questions
  bash install.sh --files-only         do not put new widgets on the desktop
  bash install.sh --text               ask in the terminal instead of windows
  bash install.sh --lang=de|en|es      choose the language

LIST: all or e.g. weather,todo,notes"
