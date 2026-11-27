# Monterra Extension Suite

> **English:** [README.md](README.md) · **Deutsch:** [README.de.md](README.de.md)

Tres widgets de escritorio (desklets de Cinnamon) con el estilo **Monterra**: una tarjeta en el color de acento, tipografía Inter y símbolos de dos tonos basados en los iconos Phosphor. Un complemento independiente del [tema Monterra](https://github.com/planetblogger/Monterra): **no** forma parte de su paquete de instalación y funciona también con cualquier otro tema de Cinnamon.

![Monterra Extension Suite](previews/monterra-extension-suite.png)

| Widget | Qué hace |
|---|---|
| **Monterra Tiempo** 1.4.2 | Tiempo actual, previsión por horas y de 5 días con barras de temperatura. Datos de Open-Meteo: gratis, sin cuenta, sin clave API. |
| **Monterra Tareas** 1.2.2 | Lista de tareas para marcar. Varias listas a la vez («Compra», «Proyecto»…). |
| **Monterra Notas** 1.0 | Notas con el teclado o **a mano**: con tableta gráfica, presión del lápiz y el extremo borrador del lápiz. |

Pensado para Linux Mint 22.x (Cinnamon 6.6) y Mint 23 (Cinnamon 6.8); funciona desde Cinnamon 5.8. Nítido en 4K: cada widget se escala del 50 al 300 %.

## Instalación

Descarga y descomprime la suite, abre una terminal en la carpeta y ejecuta el instalador, **sin** `sudo`:

```bash
bash install.sh
```

El instalador pregunta el idioma (Deutsch · English · Español) y muestra los tres widgets con su estado (*no instalado* / *instalado* / *actualizar*). Marca los que quieras y listo. Con Zenity (preinstalado en Linux Mint) las preguntas aparecen en ventanas; si no, en la terminal.

Los widgets ya instalados se actualizan; se conservan los ajustes, las listas y las notas.

### Sin preguntas

| Orden | Efecto |
|---|---|
| `bash install.sh --install=all` | instalar o actualizar los tres |
| `bash install.sh --install=weather,notes` | solo los widgets indicados |
| `bash install.sh --remove=todo` | quitar un widget: se conservan listas y notas |
| `bash install.sh --files-only` | no poner los widgets nuevos en el escritorio |
| `bash install.sh --text` | preguntar en la terminal en lugar de ventanas |
| `bash install.sh --lang=es` | elegir el idioma (`de`, `en`, `es`) |

Nombres: `weather`, `todo`, `notes` o `all` (también `tiempo`, `tareas`, `notas`).

Los widgets nuevos se colocan arriba a la derecha sin solaparse; luego puedes arrastrarlos donde quieras. Más copias (otra ciudad, otra lista, más notas): clic derecho en el escritorio → **Añadir desklets**.

## Uso

Clic derecho en un widget → **Configurar…** abre sus ajustes. **Ctrl + rueda del ratón** sobre un widget cambia el tamaño al momento (en 4K sin escalado de pantalla prueba 175–200 %).

**Tiempo**: ubicación como ciudad o coordenadas; vacía = la ciudad de tu zona horaria. Tres tamaños, estilos *color de acento* · *Monterra* · *claro* · *oscuro*, 13 colores de acento o automático desde el tema Monterra, °C/°F, intervalo de actualización.

**Tareas**: clic en el círculo para marcar, *Nueva tarea* + Intro para añadir, doble clic para editar, × para borrar (clic derecho → *Restaurar tarea eliminada*).

**Notas**: haz clic y escribe, o escribe con el lápiz. Una tableta gráfica siempre dibuja (más presión, línea más ancha) y su extremo borrador borra. Con ratón o panel táctil elige una herramienta en la barra: escribir, lápiz, borrador, color de tinta, deshacer. Líneas de escritura y grosor en los ajustes.

## Ligero

Los widgets funcionan dentro de Cinnamon: sin programa extra, sin entrada de inicio automático, sin paquetes adicionales. El tiempo hace una pequeña consulta por intervalo (unos 2 KB) y guarda la última respuesta en `~/.cache/monterra-weather/`. Tareas y Notas no hacen nada hasta que haces clic y guardan archivos pequeños en `~/.local/share/monterra-todo/` y `~/.local/share/monterra-notes/`.

## Privacidad

Solo el widget del tiempo usa la red: el nombre del lugar (una vez, para la búsqueda) y las coordenadas se envían a [Open-Meteo.com](https://open-meteo.com). Sin localización por dirección IP, sin seguimiento.

## Idiomas

Widgets e instalador: español, inglés y alemán. Las traducciones están en `desklets/*/po/`; otros idiomas son bienvenidos.

## Contenido de la carpeta

```
install.sh            instalador (de / en / es)
languages/            textos del instalador
desklets/             los tres widgets (desklets de Cinnamon)
previews/             capturas de pantalla
```

## Licencia

GPL-3.0 (como Monterra), ver [LICENSE](LICENSE). Datos meteorológicos: Open-Meteo.com, CC BY 4.0. Símbolos basados en los [iconos Phosphor](https://phosphoricons.com) (MIT, `desklets/*/icons/LICENSE-phosphor.txt`).
