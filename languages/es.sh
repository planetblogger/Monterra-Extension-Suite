# Monterra Extension Suite – instalador, español
# (\n = salto de línea, %s se sustituye)
S_TITLE="Monterra Extension Suite"
S_NEXT="Siguiente"
S_CANCEL="Cancelar"
S_YES="Sí"
S_NO="No"
S_CLOSE="Cerrar"

S_NO_SUDO="Ejecútalo sin sudo: los widgets se instalan solo para tu usuario."
S_WRONG_DIR="No se encuentra la carpeta «desklets». Ejecútalo dentro de la carpeta descomprimida de Monterra Extension Suite."
S_NO_CINNAMON="Cinnamon no se está ejecutando ahora.\nLos widgets se instalarán y aparecerán tras el próximo inicio de sesión en\nclic derecho en el escritorio → Añadir desklets."

S_Q_MODE="¡Bienvenido a Monterra Extension Suite!\n\nCinco widgets para el escritorio Cinnamon con estilo Monterra.\n¿Qué quieres hacer?"
S_MODE_INSTALL="Instalar o actualizar widgets"
S_MODE_REMOVE="Quitar widgets"

S_COL_CHOICE="Elegir"
S_COL_WIDGET="Widget"
S_COL_DESC="Descripción"
S_COL_STATUS="Estado"

S_W_WEATHER="Monterra Tiempo"
S_D_WEATHER="Tiempo actual, previsión por horas y de 5 días (Open-Meteo, sin cuenta)"
S_W_TODO="Monterra Tareas"
S_D_TODO="Lista de tareas para marcar – admite varias listas"
S_W_NOTES="Monterra Notas"
S_D_NOTES="Notas escritas con el teclado o a mano – con tableta gráfica y presión del lápiz"
S_W_CLOCK="Monterra Reloj"
S_D_CLOCK="Hora y fecha – también con calendario del mes u otra zona horaria"
S_W_MEDIA="Monterra Media Reminder"
S_D_MEDIA="Recuerda temporada, disco y episodio de tus series en DVD y Blu-ray"

S_ST_NEW="no instalado"
S_ST_SAME="instalado (%s)"
S_ST_UPDATE="actualizar %s → %s"

S_Q_INSTALL="¿Qué widgets quieres instalar?\n\nLos ya instalados se actualizan: se conservan los ajustes, las listas y las notas."
S_Q_REMOVE="¿Qué widgets quieres quitar?\n\nTus listas y notas se conservan como copia de seguridad."
S_NONE_INSTALLED="Todavía no hay ningún widget de Monterra Extension Suite instalado."
S_Q_PLACE="¿Poner ya en el escritorio los widgets recién instalados?\n(Si no, más tarde: clic derecho en el escritorio → Añadir desklets.)"
S_CONFIRM_REMOVE="Estos widgets se quitarán del escritorio y se desinstalarán:\n\n%s\n¿Continuar?"
S_NOTHING="No has elegido nada: no se ha cambiado nada."
S_BAD_OPTION="Opción desconocida: %s"
S_UNKNOWN_WIDGET="Widget desconocido: %s; se conocen weather, todo, notes, clock, media y all."

S_R_INSTALLED="✓ %s instalado"
S_R_UPDATED="✓ %s actualizado"
S_R_PLACED="   ya está en el escritorio"
S_R_REMOVED="✓ %s quitado"
S_R_FAILED="✗ %s: ha fallado"

S_DONE_INSTALL="¡Listo!\n\n%s\nAjustes: clic derecho en un widget → Configurar…\nAncho y alto: arrastra un borde del widget. Todo más grande: Ctrl + rueda del ratón.\nMás widgets: clic derecho en el escritorio → Añadir desklets."
S_DONE_REMOVE="¡Listo!\n\n%s\nTus listas y notas siguen en\n~/.local/share/monterra-todo/, ~/.local/share/monterra-notes/ y ~/.local/share/monterra-media/."
S_WAYLAND_ONLY="La Monterra Extension Suite está hecha para la sesión Wayland de Cinnamon (Linux Mint 27) y no es compatible con X11.

Cierra la sesión, elige «Cinnamon (Wayland)» en la pantalla de inicio y vuelve a iniciar el instalador.
Quitar los widgets instalados también funciona aquí: bash install.sh --remove=all"
S_RELOGIN="Algunos widgets están más de una vez en el escritorio. Cinnamon no puede recargarlos ahora: la nueva versión se inicia después de cerrar sesión y volver a entrar."
S_HINT_RELOGIN="Si un widget no aparece enseguida: cierra la sesión y vuelve a entrar."

S_PROMPT_CHOICE="Elección (Intro = %s): "
S_PROMPT_LIST="Números separados por espacios (p. ej. 1 3), a = todos, Intro = %s: "
S_ALL="todos"

# ---- asistente de instalación (tools/wizard.py)
S_W_BACK="Atrás"
S_W_INSTALL="Instalar"
S_W_REMOVE_BTN="Quitar"
S_W_LANGUAGE="Idioma"
S_W_WELCOME_T="Bienvenido a Monterra Extension Suite"
S_W_WELCOME_D="Cinco widgets ligeros para el escritorio Cinnamon con estilo Monterra: Tiempo, Tareas, Notas, Reloj y Media Reminder. Funcionan dentro de Cinnamon, sin programa adicional ni inicio automático."
S_W_MODE_INSTALL_T="Instalar o actualizar"
S_W_MODE_INSTALL_D="Elige widgets y ponlos en el escritorio. Se conservan los ajustes, las listas y las notas."
S_W_MODE_REMOVE_T="Quitar widgets"
S_W_MODE_REMOVE_D="Quita del escritorio y desinstala los widgets elegidos. Las listas y notas se conservan como copia."
S_W_STEP_WELCOME="Bienvenida"
S_W_STEP_WIDGETS="Widgets"
S_W_STEP_SUMMARY="Resumen"
S_W_STEP_INSTALL="Instalación"
S_W_STEP_REMOVE="Quitar"
S_W_WIDGETS_T="¿Qué widgets quieres?"
S_W_WIDGETS_D="Los widgets ya instalados se actualizan."
S_W_REMOVE_T="¿Qué widgets quieres quitar?"
S_W_REMOVE_D="Tus listas y notas se conservan como copia de seguridad."
S_W_PLACE_T="Poner ya en el escritorio los widgets nuevos"
S_W_PLACE_D="Si no, más tarde: clic derecho en el escritorio → Añadir desklets."
S_W_SUMMARY_T="Todo listo"
S_W_SUMMARY_D="Ahora se instalarán estos widgets. No hace falta contraseña: los widgets se instalan solo para tu usuario."
S_W_SUMMARY_REMOVE_D="Ahora se quitarán estos widgets:"
S_W_RUN_INSTALL="Instalando widgets…"
S_W_RUN_REMOVE="Quitando widgets…"
S_W_RUN_D="Solo tarda un momento. Si hace falta, Cinnamon recarga el escritorio un instante; tus ventanas siguen abiertas."
S_W_DONE_T="¡Listo!"
S_W_REMOVED_T="Quitados"
S_W_DONE_D="Ajustes: clic derecho en un widget → Configurar…\n\nAncho y alto: arrastra un borde del widget. Todo más grande: Ctrl + rueda del ratón.\n\nMás widgets: clic derecho en el escritorio → Añadir desklets."
S_W_REMOVED_D="Tus listas y notas siguen en ~/.local/share/monterra-todo/, ~/.local/share/monterra-notes/ y ~/.local/share/monterra-media/."
S_W_FAILED_T="No todo ha funcionado"
S_W_FAILED_D="Los detalles están abajo. Puedes volver a iniciar el asistente."
S_W_DETAILS="Detalles"
S_W_QUIT_Q="La instalación sigue en marcha. ¿Salir de todos modos?"
S_W_PICK_ONE="Elige al menos un widget."
S_W_BADGE_NEW="Nuevo"

S_HELP="Monterra Extension Suite – instalador (para la sesión Wayland de Cinnamon)

  bash install.sh                      instalación guiada (ventanas o terminal)
  bash install.sh --install=LISTA      instalar/actualizar sin preguntas
  bash install.sh --remove=LISTA       quitar sin preguntas
  bash install.sh --files-only         no poner los widgets nuevos en el escritorio
  bash install.sh --text               preguntar en la terminal en lugar de ventanas
  bash install.sh --classic            diálogos sencillos en lugar del asistente
  bash install.sh --lang=de|en|es      elegir el idioma

LISTA: all o p. ej. weather,todo,notes,clock,media"
