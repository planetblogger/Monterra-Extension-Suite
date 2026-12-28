# Monterra Extension Suite – installer, English
# (\n = line break, %s is replaced)
S_TITLE="Monterra Extension Suite"
S_NEXT="Next"
S_CANCEL="Cancel"
S_YES="Yes"
S_NO="No"
S_CLOSE="Close"

S_NO_SUDO="Please run without sudo – the widgets are set up for your user only."
S_WRONG_DIR="Folder \"desklets\" not found – please run this inside the unpacked Monterra Extension Suite folder."
S_NO_CINNAMON="Cinnamon is not running right now.\nThe widgets will be installed and appear after your next login under\nright-click on the desktop → Add Desklets."

S_Q_MODE="Welcome to the Monterra Extension Suite!\n\nFive widgets for the Cinnamon desktop in the Monterra style.\nWhat would you like to do?"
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
S_W_CLOCK="Monterra Clock"
S_D_CLOCK="Time and date – also with a month calendar or another time zone"
S_W_MEDIA="Monterra Media Reminder"
S_D_MEDIA="Remembers season, disc and episode of your DVD and Blu-ray series"

S_ST_NEW="not installed"
S_ST_SAME="installed (%s)"
S_ST_UPDATE="update %s → %s"

S_Q_INSTALL="Which widgets would you like to install?\n\nInstalled ones are updated – settings, lists and notes are kept."
S_Q_REMOVE="Which widgets would you like to remove?\n\nYour lists and notes are kept as a backup."
S_NONE_INSTALLED="No widget of the Monterra Extension Suite is installed yet."
S_Q_PLACE="Put newly installed widgets on the desktop right away?\n(Otherwise later: right-click on the desktop → Add Desklets.)"
S_CONFIRM_REMOVE="These widgets will be removed from the desktop and uninstalled:\n\n%s\nContinue?"
S_NOTHING="Nothing selected – nothing was changed."
S_BAD_OPTION="Unknown option: %s"
S_UNKNOWN_WIDGET="Unknown widget: %s – known are weather, todo, notes, clock, media and all."

S_R_INSTALLED="✓ %s installed"
S_R_UPDATED="✓ %s updated"
S_R_PLACED="   is now on the desktop"
S_R_REMOVED="✓ %s removed"
S_R_FAILED="✗ %s: failed"

S_DONE_INSTALL="Done!\n\n%s\nSettings: right-click a widget → Configure…\nWidth and height: drag an edge of the widget. Everything larger: Ctrl + mouse wheel.\nMore widgets: right-click on the desktop → Add Desklets."
S_DONE_REMOVE="Done!\n\n%s\nYour lists and notes are still in\n~/.local/share/monterra-todo/, ~/.local/share/monterra-notes/ and ~/.local/share/monterra-media/."
S_WAYLAND_ONLY="The Monterra Extension Suite is made for the Wayland session of Cinnamon (Linux Mint 27) and does not support X11.

Please log out, choose \"Cinnamon (Wayland)\" on the login screen and start the installer again.
Removing installed widgets also works here: bash install.sh --remove=all"
S_RELOGIN="Some widgets are on your desktop more than once. Cinnamon cannot reload them now – the new version starts after you log out and back in."
S_HINT_RELOGIN="If a widget does not appear right away: log out and back in."

S_PROMPT_CHOICE="Choice (Enter = %s): "
S_PROMPT_LIST="Numbers separated by spaces (e.g. 1 3), a = all, Enter = %s: "
S_ALL="all"

# ---- setup assistant (tools/wizard.py)
S_W_BACK="Back"
S_W_INSTALL="Install"
S_W_REMOVE_BTN="Remove"
S_W_LANGUAGE="Language"
S_W_WELCOME_T="Welcome to the Monterra Extension Suite"
S_W_WELCOME_D="Five lightweight widgets for the Cinnamon desktop in the Monterra style – Weather, To-Do, Notes, Clock and Media Reminder. They run right inside Cinnamon, with no extra program and no autostart entry."
S_W_MODE_INSTALL_T="Install or update"
S_W_MODE_INSTALL_D="Choose widgets and put them on the desktop. Settings, lists and notes are kept."
S_W_MODE_REMOVE_T="Remove widgets"
S_W_MODE_REMOVE_D="Take chosen widgets off the desktop and uninstall them. Lists and notes are kept as a backup."
S_W_STEP_WELCOME="Welcome"
S_W_STEP_WIDGETS="Widgets"
S_W_STEP_SUMMARY="Summary"
S_W_STEP_INSTALL="Installation"
S_W_STEP_REMOVE="Remove"
S_W_WIDGETS_T="Which widgets would you like?"
S_W_WIDGETS_D="Widgets that are already installed are updated."
S_W_REMOVE_T="Which widgets should be removed?"
S_W_REMOVE_D="Your lists and notes are kept as a backup."
S_W_PLACE_T="Put new widgets on the desktop right away"
S_W_PLACE_D="Otherwise later: right-click on the desktop → Add Desklets."
S_W_SUMMARY_T="All set"
S_W_SUMMARY_D="These widgets will be installed now. No password is needed – the widgets are set up for your user only."
S_W_SUMMARY_REMOVE_D="These widgets will be removed now:"
S_W_RUN_INSTALL="Installing widgets …"
S_W_RUN_REMOVE="Removing widgets …"
S_W_RUN_D="This only takes a moment. If needed, Cinnamon briefly reloads the desktop – your windows stay open."
S_W_DONE_T="Done!"
S_W_REMOVED_T="Removed"
S_W_DONE_D="Settings: right-click a widget → Configure…\n\nWidth and height: drag an edge of the widget. Everything larger: Ctrl + mouse wheel.\n\nMore widgets: right-click on the desktop → Add Desklets."
S_W_REMOVED_D="Your lists and notes are still in ~/.local/share/monterra-todo/, ~/.local/share/monterra-notes/ and ~/.local/share/monterra-media/."
S_W_FAILED_T="Not everything worked"
S_W_FAILED_D="Details are below. You can simply run the assistant again."
S_W_DETAILS="Details"
S_W_QUIT_Q="The installation is still running. Quit anyway?"
S_W_PICK_ONE="Please choose at least one widget."
S_W_BADGE_NEW="New"

S_HELP="Monterra Extension Suite – installer (for the Wayland session of Cinnamon)

  bash install.sh                      guided installation (windows or terminal)
  bash install.sh --install=LIST       install/update without questions
  bash install.sh --remove=LIST        remove without questions
  bash install.sh --files-only         do not put new widgets on the desktop
  bash install.sh --text               ask in the terminal instead of windows
  bash install.sh --classic            simple dialogs instead of the setup assistant
  bash install.sh --lang=de|en|es      choose the language

LIST: all or e.g. weather,todo,notes,clock,media"
