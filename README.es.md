# Monterra Extension Suite

> **English:** [README.md](README.md) · **Deutsch:** [README.de.md](README.de.md)

Cinco widgets de escritorio (desklets de Cinnamon) con el estilo **Monterra**: una tarjeta en el color de acento, tipografía Inter y símbolos de dos tonos basados en los iconos Phosphor. Un complemento independiente del [tema Monterra](https://github.com/planetblogger/Monterra): **no** forma parte de su paquete de instalación y funciona también con cualquier otro tema de Cinnamon.

![Monterra Extension Suite](previews/monterra-extension-suite.jpg)

> **Solo para Linux Mint 27 Cinnamon (Wayland).** Todas las aplicaciones de la serie Monterra se han desarrollado y optimizado exclusivamente para Linux Mint 27 Cinnamon (Wayland). X11 ya no es compatible.

| Widget | Qué hace |
|---|---|
| **Monterra Tiempo** 1.6.0 | Tiempo actual, previsión por horas y de 5 días con barras de temperatura. Datos de Open-Meteo: gratis, sin cuenta, sin clave API. |
| **Monterra Tareas** 1.4.0 | Lista de tareas para marcar. Varias listas a la vez («Compra», «Proyecto»…). |
| **Monterra Notas** 1.2.0 | Notas con el teclado o **a mano**: con tableta gráfica, presión del lápiz y el extremo borrador del lápiz. |
| **Monterra Reloj** 1.2.0 | Hora y fecha – digital o analógico, en una tarjeta o **transparente** sobre el fondo de escritorio, opcionalmente con calendario del mes u otra zona horaria. |
| **Monterra Media Reminder** 1.3.0 | Recuerda temporada, disco y episodio de cada serie que ves en DVD, Blu-ray o en un servicio de streaming – un clic en los números del 1 al 10. |

Pensado para la **sesión Wayland** de Linux Mint 27 (Cinnamon 6.8). Las sesiones X11 no son compatibles: el instalador se detiene ahí. Nítido en 4K: cada widget se escala del 50 al 300 %.

## Galería

| **Claro y oscuro** | **Tiempo** |
|---|---|
| <img src="previews/light-and-dark.jpg" alt="Claro y oscuro"> | <img src="previews/weather.jpg" alt="Tiempo"> |
| **Tareas** | **Notas** |
| <img src="previews/todo.jpg" alt="Tareas"> | <img src="previews/notes.jpg" alt="Notas"> |
| **Reloj** | **Media Reminder** |
| <img src="previews/clock.jpg" alt="Reloj"> | <img src="previews/media-reminder.jpg" alt="Media Reminder"> |
| **13 colores de acento** | **Asistente de instalación** |
| <img src="previews/accent-colours.jpg" alt="13 colores de acento"> | <img src="previews/setup-assistant.jpg" alt="Asistente de instalación"> |

## Instalación

Descarga y descomprime la suite, abre una terminal en la carpeta y ejecuta el instalador, **sin** `sudo`:

```bash
bash install.sh
```

El instalador pregunta el idioma (Deutsch · English · Español) y muestra los cinco widgets con su estado (*no instalado* / *instalado* / *actualizar*). Marca los que quieras y listo. En el escritorio se abre un asistente de instalación con el estilo Monterra (como el del tema Monterra): idioma e instalar/quitar en la primera página, los widgets como tarjetas con vista previa, un resumen y luego el progreso. No hace falta contraseña. Sin GTK se usan los diálogos sencillos de Zenity o la terminal.

Los widgets ya instalados se actualizan; se conservan los ajustes, las listas y las notas.

### Sin preguntas

| Orden | Efecto |
|---|---|
| `bash install.sh --install=all` | instalar o actualizar los cinco |
| `bash install.sh --install=weather,notes` | solo los widgets indicados |
| `bash install.sh --remove=todo` | quitar un widget: se conservan listas y notas |
| `bash install.sh --files-only` | no poner los widgets nuevos en el escritorio |
| `bash install.sh --text` | preguntar en la terminal en lugar de ventanas |
| `bash install.sh --classic` | diálogos sencillos en lugar del asistente |
| `bash install.sh --lang=es` | elegir el idioma (`de`, `en`, `es`) |

Nombres: `weather`, `todo`, `notes`, `clock`, `media` o `all` (también `tiempo`, `tareas`, `notas`, `reloj`, `series`).

Los widgets nuevos se colocan arriba a la derecha sin solaparse y todos con el mismo ancho; luego puedes arrastrarlos donde quieras. Más copias (otra ciudad, otra lista, más notas): clic derecho en el escritorio → **Añadir desklets**.

## Uso

Clic derecho en un widget → **Configurar…** abre sus ajustes. **Ctrl + rueda del ratón** sobre un widget cambia el tamaño al momento (en 4K sin escalado de pantalla prueba 175–200 %).

**Ancho y alto:** arrastra con el ratón cualquier borde o esquina de un widget; el puntero cambia en el borde. Tareas, Notas y Media Reminder ganan espacio (una lista más alta muestra más líneas); Tiempo y Reloj ajustan su contenido a la tarjeta. Esc durante el arrastre lo cancela; clic derecho → *Restablecer ancho y alto* vuelve al tamaño normal.

**Tiempo**: ubicación como ciudad o coordenadas; vacía = la ciudad de tu zona horaria. Tres tamaños, estilos *color de acento* · *Monterra* · *claro* · *oscuro*, 13 colores de acento o automático desde el tema Monterra, °C/°F, intervalo de actualización.

**Tareas**: clic en el círculo para marcar, *Nueva tarea* + Intro para añadir, doble clic para editar, × para borrar (clic derecho → *Restaurar tarea eliminada*).

**Notas**: haz clic y escribe, o escribe con el lápiz. Una tableta gráfica siempre dibuja (más presión, línea más ancha) y su extremo borrador borra. Con ratón o panel táctil elige una herramienta en la barra: escribir, lápiz, borrador, color de tinta, deshacer. Líneas de escritura y grosor en los ajustes.

**Reloj**: digital (fecha sobre cifras grandes) o analógico (esfera redonda, oscura de noche si quieres). Tres tamaños, el grande con calendario del mes. El estilo *Transparente* muestra solo el reloj sobre el fondo, con letras claras u oscuras y una sombra suave. 24 o 12 horas como el reloj del panel o fijo, y si quieres segundos, año y semana del año. Para un segundo reloj, elige una ciudad de la lista de zonas horarias (o escribe otra); su nombre aparece como etiqueta.

**Media Reminder**: *Nueva serie* + nombre + Intro. Un clic en la serie (o en su flecha) la despliega: elige DVD, Blu-ray o Streaming y haz clic en los botones del 1 al 10 para temporada, disco y episodio. Una tarjeta queda abierta hasta que la pliegas; puede haber varias abiertas a la vez. Las listas largas se desplazan (arrastra el borde inferior para tener más espacio). Los tres símbolos de la cabecera muestran solo DVD, Blu-ray o series de streaming (otro clic: todas); una serie nueva recibe el medio mostrado. La serie modificada por última vez aparece arriba al iniciar. Doble clic en el nombre para cambiarlo, × para borrarla (clic derecho → *Restaurar serie eliminada*).

## Ligero

Los widgets funcionan dentro de Cinnamon: sin programa extra, sin entrada de inicio automático, sin paquetes adicionales. El tiempo hace una pequeña consulta por intervalo (unos 2 KB) y guarda la última respuesta en `~/.cache/monterra-weather/`. Tareas y Notas no hacen nada hasta que haces clic y guardan archivos pequeños en `~/.local/share/monterra-todo/` y `~/.local/share/monterra-notes/` (Media Reminder: `~/.local/share/monterra-media/`). El reloj lo despierta el propio reloj de Cinnamon una vez por minuto (una vez por segundo si muestra segundos) y solo cambia unas pocas etiquetas.

## Privacidad

Solo el widget del tiempo usa la red: el nombre del lugar (una vez, para la búsqueda) y las coordenadas se envían a [Open-Meteo.com](https://open-meteo.com). Sin localización por dirección IP, sin seguimiento.

## Idiomas

Widgets e instalador: español, inglés y alemán. Las traducciones están en `desklets/*/po/`; otros idiomas son bienvenidos.

## Contenido de la carpeta

```
install.sh            instalador (de / en / es)
languages/            textos del instalador
tools/wizard.py       el asistente de instalación
desklets/             los cinco widgets (desklets de Cinnamon)
previews/             capturas de pantalla
```

## Cómo se hizo

Los widgets se desarrollaron con la ayuda de un asistente de IA (Claude, de Anthropic). Yo decidí qué debían hacer y cómo debían verse, los probé en mis propios equipos y corregí los errores que aparecieron. Todo el código es abierto bajo la GPL-3.0: puedes leer, modificar y compartir cada línea. Los informes de errores y las pull requests son bienvenidos.

## La serie Monterra

Un mismo estilo para todo el escritorio. Las demás aplicaciones de la serie:

| App | Qué es |
|---|---|
| **[Monterra](https://github.com/planetblogger/Monterra)** | El tema: claro y oscuro, dock, barra de menús, 13 colores de acento, iconos y fondos |
| **[Monterra Files](https://github.com/planetblogger/Monterra-Files)** | Gestor de archivos con cinco vistas, vista previa rápida, dos paneles y etiquetas |
| **[Monterra AVision Center](https://github.com/planetblogger/Monterra-AVision-Center)** | Centro multimedia para imágenes, vídeos, música, radio web, IPTV, YouTube y mediatecas |
| **[Monterra Disc Player](https://github.com/planetblogger/Monterra-Disc-Player)** | Reproductor de DVD y Blu-ray con menús de disco |
| **[Monterra Analog Audio Recorder](https://github.com/planetblogger/Monterra-Analog-Audio-Recorder)** | Reproduce y graba vinilos, casetes y cintas, con vúmetros |
| **[Monterra Wallpaper Pack (4-Seasons)](https://github.com/planetblogger/Monterra-Wallpaper-Pack-4-Seasons)** | Ocho fondos 4K con movimiento suave, también para bloqueo e inicio de sesión |
| **[Monterra Cleaner](https://github.com/planetblogger/Monterra-Cleaner)** | Elimina sin riesgo lo que dejan los programas |

![La serie Monterra](previews/monterra-series.jpg)

## Licencia

GPL-3.0 (como Monterra), ver [LICENSE](LICENSE). Datos meteorológicos: Open-Meteo.com, CC BY 4.0. Símbolos basados en los [iconos Phosphor](https://phosphoricons.com) (MIT, `desklets/*/icons/LICENSE-phosphor.txt`).
