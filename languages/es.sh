# Monterra Extension Suite – instalador, español
# (\n = salto de línea, %s se sustituye)
S_TITLE="Monterra Extension Suite"
S_NEXT="Siguiente"
S_CANCEL="Cancelar"
S_YES="Sí"
S_NO="No"
S_CLOSE="Cerrar"
S_ENTER_CLOSE="Pulsa Intro para cerrar esta ventana…"

S_NO_SUDO="Ejecútalo sin sudo: los widgets se instalan solo para tu usuario."
S_WRONG_DIR="No se encuentra la carpeta «desklets». Ejecútalo dentro de la carpeta descomprimida de Monterra Extension Suite."
S_NO_CINNAMON="Cinnamon no se está ejecutando ahora.\nLos widgets se instalarán y aparecerán tras el próximo inicio de sesión en\nclic derecho en el escritorio → Añadir desklets."

S_Q_MODE="¡Bienvenido a Monterra Extension Suite!\n\nTres widgets para el escritorio Cinnamon con estilo Monterra.\n¿Qué quieres hacer?"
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

S_ST_NEW="no instalado"
S_ST_SAME="instalado (%s)"
S_ST_UPDATE="actualizar %s → %s"

S_Q_INSTALL="¿Qué widgets quieres instalar?\n\nLos ya instalados se actualizan: se conservan los ajustes, las listas y las notas."
S_Q_REMOVE="¿Qué widgets quieres quitar?\n\nTus listas y notas se conservan como copia de seguridad."
S_NONE_INSTALLED="Todavía no hay ningún widget de Monterra Extension Suite instalado."
S_Q_PLACE="¿Poner ya en el escritorio los widgets recién instalados?\n(Si no, más tarde: clic derecho en el escritorio → Añadir desklets.)"
S_CONFIRM_REMOVE="Estos widgets se quitarán del escritorio y se desinstalarán:\n\n%s\n¿Continuar?"
S_NOTHING="No has elegido nada: no se ha cambiado nada."

S_R_INSTALLED="✓ %s instalado"
S_R_UPDATED="✓ %s actualizado"
S_R_PLACED="   ya está en el escritorio"
S_R_REMOVED="✓ %s quitado"
S_R_FAILED="✗ %s: ha fallado"

S_DONE_INSTALL="¡Listo!\n\n%s\nAjustes: clic derecho en un widget → Configurar…\nCambiar el tamaño al momento: Ctrl + rueda del ratón sobre el widget.\nMás widgets: clic derecho en el escritorio → Añadir desklets."
S_DONE_REMOVE="¡Listo!\n\n%s\nTus listas y notas siguen en\n~/.local/share/monterra-todo/ y ~/.local/share/monterra-notes/."
S_HINT_RESTART="Si un widget no aparece enseguida: Alt+F2, luego r e Intro."

S_PROMPT_CHOICE="Elección (Intro = %s): "
S_PROMPT_LIST="Números separados por espacios (p. ej. 1 3), a = todos, Intro = %s: "
S_ALL="todos"

S_HELP="Monterra Extension Suite – instalador

  bash install.sh                      instalación guiada (ventanas o terminal)
  bash install.sh --install=LISTA      instalar/actualizar sin preguntas
  bash install.sh --remove=LISTA       quitar sin preguntas
  bash install.sh --files-only         no poner los widgets nuevos en el escritorio
  bash install.sh --text               preguntar en la terminal en lugar de ventanas
  bash install.sh --lang=de|en|es      elegir el idioma

LISTA: all o p. ej. weather,todo,notes"
