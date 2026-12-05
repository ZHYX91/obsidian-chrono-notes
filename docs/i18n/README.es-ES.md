# Chrono Notes

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja-JP.md) · [한국어](README.ko-KR.md) · [Deutsch](README.de-DE.md) · [Français](README.fr-FR.md) · [Español](README.es-ES.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru-RU.md) · [Tiếng Việt](README.vi-VN.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [עברית](README.he.md) · [አማርኛ](README.am.md) · [हिन्दी](README.hi.md)

Chrono Notes añade a Obsidian un calendario para notas periódicas, tareas, festivos regionales, eventos locales y notas de intervalos de fechas.

> **Guía por versión.** Esta página describe la **versión de código fuente 0.11.0**. Si instalaste la **versión publicada 0.10.2**, sigue la [guía de 0.10.2](https://github.com/ZHYX91/obsidian-chrono-notes/blob/0.10.2/docs/i18n/README.es-ES.md). En 0.10.2, configura la primera nota diaria en **Notas periódicas → Notas diarias**; **Crear notas periódicas que falten al abrir un enlace** está activado de forma predeterminada. El código fuente de 0.11.0 añade **Configurar las notas diarias** debajo del calendario mensual y mueve la creación automática desde enlaces a **General → Acciones al hacer clic en Obsidian**. En las bóvedas nuevas está desactivada de forma predeterminada; las actualizaciones conservan las opciones guardadas.

Esta es una **guía breve** para tareas habituales. Los ajustes y límites detallados están en las guías completas en [inglés](../../README.md) y [chino simplificado](README.zh-CN.md).

**Abre tu primera nota diaria** · [Instalación](#instalación)

1. Abre el calendario de Chrono Notes, selecciona una fecha en la vista mensual y elige **Configurar las notas diarias** debajo de la cuadrícula. Usa el patrón sugerido `[Daily]/YYYY-MM-DD` o el de tus notas diarias existentes. Revisa la vista previa y elige **Guardar los ajustes de las notas diarias**.
2. Elige **Crear nota diaria** y revisa la ruta de destino, o elige **Abrir nota diaria** si la nota ya existe.

## Funciones

Vista previa del calendario en un panel ancho y en uno estrecho.

![Chrono Notes · 840 px](../assets/chrono-notes-calendar-wide-en.png)

![Chrono Notes · 340 px](../assets/chrono-notes-calendar-narrow-en.png)

- También puedes consultar los calendarios lunares de Vietnam y Corea, el calendario antiguo y las eras de Japón, el calendario republicano francés, el Chol Q’ij k’iche’ de 260 días y los tithis al amanecer del almanaque nacional indio. [Fechas cubiertas](../calendar-boundaries.md#5-calendar-extension-date-support)
- Vistas de semana, mes, año y siglo con indicadores de notas, tareas, estadísticas y vistas previas.
- Notas diarias, semanales, mensuales, trimestrales, anuales, de década y de siglo, con plantillas integradas o Templater.
- Navegación entre notas, progreso de tareas, mapas de calor y notas para un intervalo de fechas.
- Calendarios lunar chino, Ganzhi, persa, etíope, hebreo, indio e islámico.
- Puedes seleccionar hasta tres calendarios o celebraciones, y elegir por separado hasta tres de los 22 calendarios regionales de festivos. [Cobertura por región](../holiday-data.md) Si faltan datos de festivos, las vistas de mes y semana indican el año y las regiones afectadas. Los festivos ya registrados siguen visibles.
- Archivos ICS locales de solo lectura y formatos de fecha personalizables sin alterar los valores YAML.

## Requisitos y compatibilidad

Requiere Obsidian 1.12.7 o posterior en escritorio o móvil. Los archivos ICS guardados en el Vault funcionan en ambas plataformas; las rutas externas al Vault solo funcionan en escritorio. Algunos calendarios, como el de las eras japonesas, utilizan los datos del entorno de ejecución de Obsidian.

## Instalación

### Plugins de la comunidad

Abre **Ajustes → Complementos comunitarios → Buscar**, busca **Chrono Notes**, pulsa **Instalar** y después **Activar**.

### Manual

Descarga `chrono-notes-<version>.zip` de la [última versión](https://github.com/ZHYX91/obsidian-chrono-notes/releases/latest) y extráelo en `Vault/.obsidian/plugins/`. La carpeta `chrono-notes/` contiene `main.js`, `manifest.json` y `styles.css`. Reinicia Obsidian y activa el plugin.

### Actualizar

Conserva una copia de `data.json` y reemplaza solo los archivos del plugin. Borra `data.json` únicamente si quieres restablecer la configuración.

## Uso

En una bóveda sin ajustes guardados de Chrono Notes, el idioma de la interfaz de Obsidian determina la selección inicial. En japonés se activan el calendario lunisolar tradicional japonés y los festivos de Japón. En chino, coreano y vietnamita se activa el calendario lunar correspondiente. En persa, hebreo y amhárico se activa el calendario persa, hebreo o etíope correspondiente si el entorno de ejecución de Obsidian lo admite. En inglés, las regiones sugeridas para los festivos aparecen al principio de la lista y permanecen desactivadas. Puedes activar manualmente las demás sugerencias del idioma. Por ejemplo, los festivos de España y México aparecen primero en español de España. Si cambias de idioma más adelante, se conservan tus elecciones, incluidas las opciones que hayas desactivado.

El calendario principal, los selectores de mes y los diálogos de fecha siempre usan el calendario gregoriano. Cambiar el idioma traduce los meses y los dígitos, pero no cambia el calendario. Las extensiones permiten añadir información de otros calendarios por separado.

Para ir directamente a un día, elige **Ir a una fecha** en la paleta de comandos e introduce una fecha del calendario gregoriano, por ejemplo `2026-07-19`.

**Antes de añadir ICS**, ten en cuenta que Chrono Notes muestra los eventos puntuales de los archivos locales. Omite y cuenta las series recurrentes (`RRULE` y `RDATE`) y sus excepciones (`RECURRENCE-ID`). Por eso un calendario que dependa de las recurrencias puede parecer incompleto. Las rutas fuera del Vault solo funcionan en escritorio.

En **Extensiones e integraciones**, activa **Mostrar eventos ICS**. En **Fuentes ICS locales**, escribe una ruta de archivo por línea (por ejemplo, `Calendars/team.ics`) y pulsa **Actualizar ahora**.

Configura los tipos de notas, sus rutas y plantillas, y abre el calendario desde la barra lateral o con **Abrir calendario** en la paleta de comandos. **Un clic selecciona la fecha, pero no crea ninguna nota.** Haz doble clic o pulsa Intro para abrir o crear la nota. El clic derecho abre el menú de la fecha; si hay eventos ICS, puedes consultar la lista completa desde ese menú. Ctrl/Cmd-clic o clic central abre la nota en una pestaña nueva. Activa los calendarios, festivos y archivos ICS según los necesites.

En una pantalla táctil, mantén pulsada una fecha para abrir su menú y elige la acción para abrir o crear la nota diaria. Si no aparece ningún menú, la nota se abre o se crea al levantar el dedo. Mantener pulsada una entrada de semana, mes u otro periodo abre directamente su nota.

Selecciona una fecha en la vista mensual para leer debajo de la cuadrícula el estado de la nota, los detalles del calendario, los festivos y todos los eventos ICS con sus fuentes. Si está activada la confirmación de creación, el diálogo muestra la ruta de destino y las notas de períodos mayores que se crearán o conservarán.

### Tareas en el calendario

Añade una tarea con casilla a una nota e incluye un marcador de fecha:

```markdown
- [ ] Enviar el informe semanal 📅 2026-10-20
- [ ] Preparar los documentos 🛫 2026-10-18 ⏳ 2026-10-19 📅 2026-10-20
- [ ] Revisar el informe ⏳ 2026-10-20 📅 2026-10-20
```

`🛫` indica la fecha de inicio, `⏳` la fecha programada y `📅` la fecha de vencimiento. Usa el formato `YYYY-MM-DD`. La vista semanal muestra las tareas con alguna de estas fechas dentro de la semana visible. Cada tarea aparece en sus distintas fechas; varios marcadores para el mismo día se agrupan en una sola entrada. Por ejemplo, la última tarea aparece una sola vez el 20 de octubre. Las tareas sin fecha siguen contando para el progreso de su nota.

Usa el desplegable de vencimiento en la vista semanal para cambiar la fecha a otro día de esa semana. En el ordenador también puedes arrastrar una tarea con vencimiento hasta un día. Estas acciones modifican la fecha de vencimiento que ya existe en la nota original.

La casilla de una tarea en la vista semanal cambia su estado en la nota original. Durante la actualización se desactivan su casilla, su selector de vencimiento y el arrastre; los errores o avisos de guardado aparecen junto a ella. Si el resultado es incierto, revisa la nota antes de reintentarlo. Las listas de más de 100 entradas tienen botones «Tareas anteriores» y «Tareas siguientes», y conservan el total completo.

### Notas de década y de siglo

La vista de siglo se abre en el año seleccionado. Usa **Este siglo** para volver a la década actual.

Activa las notas de década y siglo en la configuración y selecciona Siglo en la barra lateral. Tanto la década como el siglo tienen su propia casilla. Un clic solo selecciona; el doble clic o Intro abre o crea la nota. Ctrl/Cmd-clic o clic central abre una pestaña nueva y puedes mantener pulsado en pantallas táctiles. Los indicadores, progreso de tareas y vistas previas funcionan como en la vista anual. Las rutas predeterminadas son `[diary]/DEC[s]` (2020s) para décadas y `[diary]/[C]CEN` (C21) para siglos.

Una década abarca, por ejemplo, 2020–2029; el siglo XXI comprende 2001–2100. `DEC` y `CEN` generan cifras fijas, independientes del idioma. Conviene organizar las carpetas por siglo O por década: los años 2000 cruzan C20/C21, pero la nota de década pertenece a C20 por su año inicial, 2000. Las notas existentes no se mueven.

Las plantillas admiten los formatos `{{date:DEC[s]}}`, `{{date:[C]CEN}}` y `{{start:YYYY}}–{{end:YYYY}}`. Todas las plantillas periódicas ofrecen las fechas inicial y final y `{{days}}`, que incluye ambos extremos. Las páginas de ajustes muestran marcadores, ejemplos y equivalentes de Templater; General → Configuración de plantillas explica la sintaxis compartida.

### Notas de intervalo

Las notas de intervalo se guardan en `Calendar/Range Notes` de forma predeterminada. Puedes cambiar la carpeta en **Ajustes → Chrono Notes → Notas de intervalo**. En el ordenador, arrastra desde una fecha de inicio hasta otra fecha de fin en el calendario mensual para crear una nota de intervalo. En el menú de una fecha, elige **Crear nota de intervalo**. Desde la paleta de comandos, elige **Abrir lista de notas de intervalo** y pulsa **Crear nota de intervalo**. Para crear una nota se necesitan al menos dos días del calendario. Si las fechas están invertidas, se ordenan automáticamente.

Para que una nota existente aparezca como un intervalo, añade estas propiedades al principio de su archivo Markdown:

```yaml
---
chrono-notes: interval
start: 2026-10-18
end: 2026-10-20
---
```

Usa fechas completas en formato `YYYY-MM-DD`, con el inicio anterior o igual al final. El intervalo mostrado incluye ambos días. Las notas existentes también admiten fechas y horas ISO completas, con al menos horas y minutos, o intervalos dentro de un mismo día.

Una nota de intervalo necesita las propiedades `start` y `end` con fechas válidas. Al crearla, Chrono Notes añade `chrono-notes: interval`, por lo que se reconocerá en todo el Vault.

Si falta la propiedad `chrono-notes`, la nota solo se reconoce dentro del ámbito configurado para notas de intervalo sin marcar. Si el valor es distinto de `interval`, no se reconoce. Las notas existentes no se modifican automáticamente.

## Configuración

En **General**, pulsa **Ver guía** en la fila **Guía de uso**. Para comunicar un fallo, elige **Informar de un problema**.

Elige idioma, inicio de semana, formato de fecha, rutas y plantillas. Cambiar el idioma usado en las rutas no cambia los nombres de los archivos existentes: comprueba primero la vista previa. Hay ajustes específicos para apariencia, tareas, estadísticas y notas de intervalo.

En **Chrono Notes → General → Acciones al hacer clic en Obsidian**, activa **Crear notas periódicas que falten a partir de enlaces de fecha**. La opción está desactivada en los Vaults nuevos. Al actualizar, se conserva el ajuste anterior. Abre el enlace como de costumbre en la vista de lectura o en la vista previa en vivo. Editar el texto del enlace no crea una nota. Si Folder Nodes también gestiona enlaces sin destino, Chrono Notes tiene prioridad para las notas periódicas que coincidan. Los archivos existentes se abren como siempre. Si falta el archivo, solo se crea una nota si el nombre o los últimos segmentos completos de su ruta coinciden con un único patrón habilitado. Se conserva el alias. Obsidian sigue gestionando los tipos desactivados, los destinos incompletos o ambiguos y las rutas explícitamente relativas.

Con el patrón diario `[Journal]/YYYY-MM-DD/YYYY-MM-DD`, tanto `[[2026-11-19|Hoy]]` como `[[2026-11-19/2026-11-19]]` pueden crear la nota diaria. `[[Meetings/2026-11-19]]` sigue siendo un enlace normal. `[[2026-11-19#Plan]]` y `[[2026-11-19#^todo]]` crean la nota correspondiente y pasan a Obsidian la referencia al encabezado o al bloque. `[[#Plan]]` apunta dentro de la nota actual.

## Limitaciones

- Los archivos ICS son locales y de solo lectura; no se descargan suscripciones remotas. De forma predeterminada, se leen como máximo 32 fuentes por actualización y se informa de las fuentes omitidas por superar ese límite. Las series recurrentes (`RRULE` y `RDATE`) y sus excepciones (`RECURRENCE-ID`) se omiten y contabilizan.
- Las zonas horarias incluidas en el archivo admiten fechas de cambio de hora explícitas y un conjunto limitado de reglas anuales (`FREQ=YEARLY`). Si una definición es inválida, no está admitida o es demasiado compleja, se omiten los eventos que dependen de ella y se informa de ello. Consulta las reglas y los límites en la [documentación sobre fechas y zonas horarias](../calendar-boundaries.md), en inglés.
- No se predicen festivos que aún no se hayan publicado oficialmente. Los calendarios alternativos solo cambian la visualización: los nombres de notas, la navegación y las fechas de tareas siguen usando el calendario gregoriano. Las extensiones que el entorno no admita se ocultan.

## Privacidad y seguridad

El plugin lee las notas Markdown necesarias y los archivos ICS que elijas para crear índices y mostrar eventos. No envía tus archivos ni requiere una cuenta. El índice derivado se guarda localmente en IndexedDB y puede reconstruirse. Nunca lee el portapapeles; solo escribe una fecha cuando eliges «Copiar fecha».

## Desarrollo

Usa Node.js 24.19.0 y npm 11.17.0. Ejecuta `npm ci` y `npm run check`. Consulta la [arquitectura](../architecture.md) y la [estrategia de pruebas](../testing-strategy.md).

## Ayuda

Para dudas e ideas, usa [Discussions](https://github.com/ZHYX91/obsidian-chrono-notes/discussions). Comunica fallos reproducibles mediante [Issues](https://github.com/ZHYX91/obsidian-chrono-notes/issues/new/choose) y problemas de seguridad [en privado](https://github.com/ZHYX91/obsidian-chrono-notes/security/advisories/new). No publiques información personal del Vault.

## Licencia

[MIT](../../LICENSE) © ZhengYX

## Agradecimientos

Inspirado en [Calendar](https://github.com/liamcain/obsidian-calendar-plugin) y [Dust Calendar](https://github.com/a-nano-dust/dust-obsidian-calendar).
