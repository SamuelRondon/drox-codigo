# Drox — PROGRESS

Drox — El lugar donde quieres leer. Derivación de Thorium Reader (EDRLab, BSD-3-Clause).

Convenciones: ✅ verificado con prueba ejecutada · 🟡 implementado sin verificación completa · ⏳ pendiente · ❌ fallo conocido.

## Base reproducible

| Dato | Valor |
|---|---|
| Upstream | https://github.com/edrlab/thorium-reader |
| Tag | `v3.5.1` (no `develop`) |
| SHA | `137e8901196bc47173580856105fe78b40473570` |
| Rama Drox | `drox` (commits locales sobre el tag) |
| Electron | 41.10.7 (según `package.json` del tag) |
| Node / npm | Node 24.20.0 · npm 12.2.2 (el tag exige `npm >=12.0.2` vía `devEngines`; npm 12 se instala local en `../tools`) |
| Máquina de prueba | Windows 10 Pro 19045, 12 hilos, 16 GB RAM |

### Comandos reales (Windows, Git Bash)

```bash
git clone --depth 1 --branch v3.5.1 https://github.com/edrlab/thorium-reader.git app
# npm 12 local (el global es 11.19 y el tag lo rechaza con EBADDEVENGINES)
cd ../tools && npm i npm@12
cd ../app
export PATH="$(pwd)/../tools/node_modules/.bin:$PATH"
npm ci --no-audit --no-fund            # 1866 paquetes, ~1 min
node node_modules/electron/install.js  # npm 12 no ejecuta scripts de instalación: hay que bajar el binario de Electron a mano
npm run build                          # producción; 6 bundles; ~4-5 min
python -I drox/fixtures/generar_corpus.py drox/fixtures/corpus
```

Compilación incremental (main + biblioteca + lector en paralelo, ~1 min): `bash drox/build-fast.sh`. Requiere un `npm run build` completo previo (PDF, preload y `dist/node_modules`).

Abrir Drox: `Abrir Drox.bat` (carpeta superior) o `node_modules/electron/dist/electron.exe .` desde `app/`. Pruebas: `node drox/tests/<prueba>.mjs` desde `app/`.

---

## Hito 0 — Base reproducible ✅

**Resultado:** Thorium 3.5.1 compila sin cambios (main con 3 avisos de webpack, resto sin avisos; `npm ci` de `dist` → 0 vulnerabilidades). Spike de importación/lectura/restauración superado con perfil aislado.

### Riesgo detectado antes de ejecutar

El código del tag, al arrancar (incluso en desarrollo), llama `app.setAsDefaultProtocolClient` para `opds://`, `thorium://`, `com.thoriumreader:` y `com.thoriumreader.desktop:`, y usa `%APPDATA%\EDRLab.ThoriumReader`. En esta máquina existe una instalación real de Thorium con datos en esa carpeta. Ejecutar la base sin tocar habría desplazado los manejadores de protocolo y abierto la biblioteca real. Por eso el **único** cambio previo al spike fue de aislamiento (commit del hito 0):

| Cambio | Archivo |
|---|---|
| `name` `Androx.Drox`, `productName` `Drox`, `appId` `com.androx.drox` → datos en `%APPDATA%\Drox` | `package.json`, `src/package.json` |
| `DROX_PROFILE_DIR` para perfiles aislados + rechazo de arranque si la carpeta de datos es de Thorium/EDRLab (sale con código 3) | `src/main/droxProfile.ts` (primera importación de `src/main.ts`) |
| `AppUserModelId` propio; no se registran los esquemas de Thorium; la versión empaquetada solo registrará `drox:` | `src/main/redux/sagas/app.ts` |
| Protocolos del instalador → solo `drox`; quitada asociación `.thorium`; destino Windows solo `nsis` (sin `appx` de EDRLab) | `package.json` |
| URL de telemetría vacía siempre (antes apuntaba a `telemetry.edrlab.org` en builds empaquetados) | `webpack.config-preprocessor-directives.js` |
| Comprobación de actualizaciones de Thorium: ya queda desactivada porque depende de `_APP_NAME === "Thorium"` | — |

### Spike ejecutado (`drox/tests/spike0.mjs`)

1. Perfil vacío `drox/tests/profiles/spike0`.
2. Importación con la CLI real del motor: `electron.exe . import fixtures/corpus/01-faro-epub3.epub` → `Import success`. Se crea `publications/<uuid>/{book.epub,cover.png,manifest.json}` y la entrada en `config-data-json/state.json` con hash SHA-1 del archivo.
3. Playwright (`_electron`) abre la biblioteca → «Todos los libros» → clic en la cubierta → se abre la ventana lectora con `OEBPS/cap1.xhtml`.
4. `Ctrl+Shift+Alt+→` ×2 (siguiente capítulo) y `→` (siguiente pantalla) → `OEBPS/cap3.xhtml`.
5. Se cierra la app y se relanza. Al abrir el libro, el lector carga `cap3.xhtml` con `r2_GOTO` = `{"cfi":"/4/16","cssSelector":"p:nth-child(8)","progression":0.333}`; la captura muestra como primer párrafo visible el 7.º párrafo del capítulo (el 8.º hijo tras el `h1`). **Pasaje restaurado.**
6. Localizador persistido en `config-data-json/publication/<uuid>/locator.json`: `{ locator: { href, locations: { cfi, cssSelector, progression }, title }, headings, docInfo, paginationInfo }`.

Evidencia: `drox/tests/out/spike0-{1-abierto,2-navegado,3-restaurado}.png` (no versionadas).

### Mapa de la arquitectura heredada (lo que se reutiliza)

- Procesos: main (`src/main`), biblioteca (`src/renderer/library`), lector (`src/renderer/reader`), webview de PDF y preload del navegador Readium. Fronteras impuestas por `scripts/webpack-loader-scope-checker.js` (ver `AGENTS.md`).
- Persistencia: Redux en main, serializado a `config-data-json/state.json` (+ parches), estado por publicación en `config-data-json/publication/<id>/`, anotaciones en SQLite (`sqlite-database/db.sqlite`), archivos administrados en `publications/<id>/`. **Se conserva tal cual**; no se introduce otra base de datos.
- Importación: `publication-api` → `importFromFs` (verifica estructura vía r2-shared-js, hash SHA-1, copia administrada).
- Lector: r2-navigator-js en `<webview>` con protocolo propio `httpsr2://` y ReadiumCSS.
- Temas: tokens CSS `--color-*` en `src/renderer/assets/styles/partials/variables.scss`, activados con `data-theme` en `<body>`.

### Limitaciones registradas en el hito 0

- **LCP:** el código público no incluye el módulo nativo de producción (`lcp.node`) ni certificados; Drox no puede abrir libros con DRM LCP. Se documentará como no compatible.
- Solo EPUB reflowable sin DRM probado. PDF, audiolibros, DAISY, cómics, fixed layout y RTL: sin probar.
- Las capturas de `page.screenshot` de Playwright se cuelgan en esta versión de Electron; se usa `webContents.capturePage()` desde main.
- Arrastrar archivos con el ratón no es automatizable desde Playwright (Electron necesita rutas reales del sistema); queda como prueba manual.

---

## Hito 1 — Biblioteca Drox ✅ (con pendientes listados)

**Resultado:** biblioteca con identidad Drox, paletas intercambiables por tokens, tipografía local, importación real verificada (selector múltiple, duplicados, ediciones homónimas, inválidos y hostiles) y persistencia tras reinicio. Se reutilizan íntegros el repositorio, la importación y la persistencia de Thorium; los cambios son de identidad, estilo y mensajes.

### Cambios

| Área | Qué | Archivos |
|---|---|---|
| Identidad visible | Rótulo «Drox» + «El lugar donde quieres leer» en el lateral (Lora); título de ventanas «Drox - …»; versión propia 0.1.0; pie con atribución «Basado en Thorium Reader 3.5.1 de EDRLab (BSD-3-Clause). Drox no está avalado por EDRLab.»; sin logo de EDRLab ni aviso persistente que enlaza a las notas de Thorium | `header.scss`, `LibraryHeader.tsx`, `AboutThoriumButton.tsx`, `package.json` |
| Textos | «Thorium/Thorium Reader» → «Drox» en `es.json`/`en.json` (salvo referencias técnicas a la base); espacio de nombres `drox.*` con textos propios; tipos i18n regenerados (`npm run i18n-typed`) | `src/resources/locales/{es,en}.json`, `src/typings/*` |
| Paletas | Tokens de Thorium reasignados: `light` = **Papel y bosque** (inicial), `dark` = **Tinta nocturna**, nuevo `plum` = **Papel y ciruela**; «Según el sistema» alterna bosque/nocturna. Selector en Ajustes → Aspecto visual → «Paleta de la biblioteca». Corregida errata heredada `--color-app-name` en la paleta oscura | `partials/variables.scss`, `states/theme.ts`, `reducers/theme.ts`, `ThemesSettings.tsx` |
| Tipografía | Inter (UI) y Lora (títulos) empaquetadas en `assets/fonts/drox` con sus licencias OFL 1.1; `@font-face` local (sin red); el texto de los EPUB conserva su tipografía | `renderer/common/droxFonts.ts`, `*/components/App.tsx`, `global.scss` |
| Portadas | Rejilla adaptativa `minmax(150px, 1fr)` con 24 px; cubierta completa 2:3 con `object-fit: contain`; quitado el brillo diagonal superpuesto y el giro 3D; título a dos líneas; metadatos y acciones agrupados; portada ausente = composición tipográfica (Lora) con franja de color, sin cortar palabras | `publications.scss`, `allPublicationsPage.scss`, `Cover.tsx` |
| Importación | Defecto heredado corregido: cada aviso de error listaba **todas** las rutas del lote; ahora nombra solo el archivo y explica el motivo en español (ZIP dañado, falta `container.xml`, rutas inseguras, OPF ilegible, otro) | `sagas/api/publication/import/index.ts` |
| Movimiento | `prefers-reduced-motion` reduce transiciones y animaciones | `global.scss` |

Contraste WCAG con los valores finales:

| Paleta | texto/fondo | secundario/fondo | secundario/superficie | acento/fondo | acento/superficie |
|---|---|---|---|---|---|
| Papel y bosque | 13.9 | 5.4 | 4.9 | 7.8 | 7.2 |
| Tinta nocturna | 14.9 | 9.0 | 7.8 | 10.7 | 9.3 |
| Papel y ciruela | 14.1 | 5.4 | 5.0 | 7.3 | 6.7 |

### Pruebas del hito 1

- `drox/tests/hito1-import.mjs` — **23/23**. Flujo real del botón «Importar publicación»; solo se sustituye `dialog.showOpenDialog` para devolver rutas del corpus.
  - Lote 1: 01 (EPUB 3), 02 (EPUB 2), 03 (sin portada) → importados.
  - Lote 2: 08 (copia exacta de 01) → «El faro de la niebla ya estaba importado»; 07 (mismo título, otra edición) → importado aparte; 05 (griego, cirílico, japonés, árabe) y «06 ruta con espacios y ácentos» → importados.
  - Lote 3: 90 corrupto, 91 ZIP sin `container.xml`, 92 traversal `../../../../` + ruta absoluta + `C:/`, 93 texto con extensión `.epub` → los cuatro rechazados con motivo; la app sigue viva; ningún archivo centinela escrito fuera del perfil (7 rutas comprobadas, incluida la raíz `C:\`).
  - Persistencia: 6 entradas, hashes únicos, 6 carpetas administradas sin huérfanas, originales intactos. Tras reiniciar: títulos, autores y 5 cubiertas visibles; la búsqueda «cartografía» filtra correctamente.
- `drox/tests/hito1-tema.mjs` — **7/7**: paleta inicial bosque (`rgb(247,244,238)`), Inter y Lora cargadas (`document.fonts.check`), selector abierto **con teclado** (Alt+↓) con las 4 opciones, cambio inmediato a ciruela, persistido en `state.json`, restaurado tras reinicio.
- `drox/tests/perfil-defecto.mjs` — sin `DROX_PROFILE_DIR` la app usa `%APPDATA%\Drox` y `app.getName() === "Drox"`.
- `drox/tests/thorium-intacto.sh <prueba>` — huella de fechas de `%APPDATA%\EDRLab.ThoriumReader` antes/después: **idéntica** tras `hito1-tema` y `perfil-defecto` (solo lee fechas, no abre archivos de Thorium).
- `spike0.mjs` repetido tras los cambios: restaura el mismo recurso; título de ventana «Drox - El faro de la niebla».
- Inicio con un libro empezado muestra «Reanudar lectura» (`drox/tests/inicio.mjs`).
- `tsc --noEmit -p tsconfig.json`: 0 errores. ESLint sobre los 13 archivos TS/TSX tocados: 0 avisos.

Observación: la carpeta de Thorium tiene escrituras a las 02:33 (hora local) del 12/11 con patrón de cierre normal de Thorium (`state.json`, `cookie_jar.json`, cachés). Coincide en hora con una prueba de Drox, pero cada lanzamiento de Drox verifica su `userData` y la comprobación con huella demuestra que una ejecución de Drox no la modifica; lo más probable es que fuera el cierre de la propia instalación de Thorium. **Pendiente de confirmar con el usuario.**

### Pendiente del hito 1 (no hecho, no afirmado)

- ⏳ **Arrastrar y soltar**: el código heredado lo soporta (`App.tsx` → `publication/importFromFs`), pero Playwright no puede simular un arrastre con rutas reales; requiere prueba manual. Falta la superposición «Suelta tus EPUB para añadirlos» durante el arrastre.
- ⏳ **Cola de importación con cancelación**: Thorium importa en paralelo con un aviso por archivo; no hay cancelación ni lista de resultados por lote. Con más de 5 archivos abre un diálogo heredado.
- ⏳ **Selector de densidad** (cómoda / compacta).
- ⏳ **Avance en «Reanudar lectura»** (porcentaje y capítulo bajo la cubierta).
- ⏳ Prueba de orden y filtros por la interfaz (existen heredados; solo se probó la búsqueda).
- ⏳ Colección grande (1.000 metadatos con carga diferida de portadas) y estado «almacenamiento sin espacio».
- ⏳ Validación visual a 1440×900, 1920×1080 y escala 125/150 % (solo se capturó la ventana por defecto, unos 1280×920).
- ⏳ Lector de pantalla de Windows (Narrador / NVDA): no probado.
- ⏳ Los idiomas distintos de es/en siguen diciendo «Thorium».
- ⏳ La página del lector sigue el tema de lectura heredado (blanco «neutral»); el papel `#FBF8F1` y los temas de lectura de Drox son del hito 2.

### Siguiente acción

Hito 2 — lector principal: temas de lectura Drox (papel, sepia, noche) independientes de la biblioteca, barra inferior con capítulo y porcentaje, índice, Aa, concentración, búsqueda con historial y restauración robusta tras cambiar fuente o ventana.

---


## Hito 5 (adelantado) — Instalador de Windows 🟡

**Resultado:** `Drox-Setup-0.1.0.exe` (NSIS, x64, 115 MB) generado y la app empaquetada verificada con perfil aislado. No se instaló en esta PC ni se probó en otra PC (pendiente).

Versión actual: **0.5.0** (14/11/2026) — `Androx/drox/instalador/Drox-Setup-0.5.0.exe` (243 MB: +159 MB de motor y voces), copia en el escritorio.
SHA-256: `ff14e8f7fe6935c625fd9283804b92d45a8c88f86e1a579b49e732cf0ad7e593`
Incluye todo lo de 0.4.0 y la **voz natural sin internet** (ver «Voz natural» más abajo). `empaquetado.mjs` 7/7 con huella de Thorium intacta; el motor y las voces dentro del paquete generan audio.
Versiones anteriores retiradas del escritorio y de `instalador/`.

### Configuración (`package.json` → `build`)

- Instalador NSIS en español (`es_ES`), por usuario (sin pedir administrador por defecto), carpeta elegible, accesos directos en escritorio y menú Inicio («Drox»), abre Drox al terminar, **no** borra los libros del usuario al desinstalar.
- Asociación de archivos solo `.epub` y `.epub3` (únicos formatos probados).
- Avisos de licencia copiados como archivos en `licencias/` dentro de la instalación (base BSD-3-Clause, Inter OFL, Lora OFL); no se muestran en la interfaz.
- Esquema registrado: solo `drox:`.

### Comandos

```bash
export PATH="$(pwd)/../tools/node_modules/.bin:$PATH"
npm run clean && npx cross-env PACKAGING=1 npm run build
CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --win --x64 --publish never
# salida: release/Drox-Setup-0.1.0.exe y release/win-unpacked/
npm run build   # volver a la compilación normal para desarrollo y el acceso directo local
```

### Pruebas

- `drox/tests/empaquetado.mjs` con `release/win-unpacked/Drox.exe` — **7/7**: importación por CLI en perfil aislado; abrir un EPUB como doble clic; ventanas «Drox» y «Drox - El faro de la niebla» (sin «Thorium»); posición de lectura guardada (`OEBPS/cap1.xhtml`). Capturas por `PrintWindow` solo de las ventanas de Drox.
- `thorium-intacto.sh` alrededor de la prueba: huella idéntica.
- Firma: `Get-AuthenticodeSignature` → `NotSigned`.

### Limitaciones y pendientes

- ⚠️ **Sin firma de código:** Windows SmartScreen mostrará «Windows protegió tu PC» → «Más información» → «Ejecutar de todas formas». Requiere un certificado de firma de código para evitarlo.
- ✅ **Icono:** el cachorro con gafas leyendo se dibujó como alternativa y el usuario lo descartó; icono vigente: carita con gafas. (Antes: cachorro con gafas leyendo, dibujo original (`drox/logo/perrito.py`) inspirado en una foto de referencia del usuario que NO se usa por no poder verificar sus derechos. Hasta 0.3.0: «A · Carita con gafas» (`drox/logo/propuestas.py`). La imagen de terceros usada en 0.1.0 se retiró del proyecto (sigue en el historial de git, commit 690111c).
- La versión empaquetada rechaza `--inspect` y `--remote-*` (protección heredada que se mantiene), por eso la prueba no puede inspeccionar el DOM: verifica ventanas, perfil y capturas.
- El módulo nativo `windows-registry.node` (detección del proxy del sistema) no se compiló: no hay Visual Studio Build Tools. Es opcional en el código; sin él no se lee la configuración de proxy de Windows.
- ⏳ Instalar y desinstalar en una PC o usuario de Windows limpio; actualización sobre una versión anterior; respaldo/restauración; auditoría de licencias de todas las dependencias.

---


## Mejoras de lectura (13/11) ✅

| Cambio | Archivos | Prueba |
|---|---|---|
| **Paso de página con flechas** verificado sin saltos: se mide el desplazamiento real dentro de la página del libro tras cada pulsación. Dos páginas (1100 px): 78 pantallas, vuelta atrás idéntica. Una columna (760 px): 153 pantallas, vuelta atrás idéntica. Libro corto con notas: 7 pantallas. | `drox/tests/paginacion.mjs` | ✅ |
| **Arreglo**: en una columna, la primera → al final de un capítulo solo desplazaba un sobrante de píxeles (el ancho del capítulo no es múltiplo exacto de la pantalla) y hacía falta otra pulsación. Ahora, si queda menos de media pantalla, pasa directamente al capítulo siguiente. | `src/r2-xxx-js/.../webview/preload.ts` | ✅ antes 3 segundas pulsaciones, ahora solo la de fin de libro |
| **Ocultar barra de progreso**: casilla «Mostrar barra de progreso del libro» en Aa → Visualización; preferencia `droxHideProgress` guardada con el resto de la configuración de lectura | `ReaderFooter.tsx`, `ReadingDisplayCheckboxSettings.tsx`, `models/reader.ts`, `states/reader.ts` | ✅ |
| **Reanudación**: el párrafo que se leía sigue en pantalla tras agrandar la letra (137,5 %), achicar la ventana (1100→760 px) y reiniciar | `drox/tests/reanudar.mjs` | ✅ 6/6 |
| **Ajustes simplificados**: fuera Perfiles, Espacio de almacenamiento, bibliotecas francesas (APIAPP), ordenador compartido (LCP) y plantilla HTML de notas. Quedan General, Aspecto visual y Atajos | `settings/Settings.tsx` | ✅ `drox/tests/ajustes.mjs` |
| **Propuestas de icono** originales A–E | `drox/logo/propuestas.py` | pendiente de elección del usuario |

Observación: las pestañas Texto y Espaciado del panel Aa están desactivadas hasta marcar «Personalizar el estilo del texto» (comportamiento heredado: respeta el estilo de la editorial por defecto). Candidato a simplificar en el lector propio.

---

## Hito 2 — Lector propio (primera parte) ✅

| Cambio | Archivos |
|---|---|
| Temas de página Drox: **Papel** #FBF8F1/#292B25 (predeterminado), **Sepia** #F3EAD7/#3B2F20, **Noche** #1E221F/#E6E7DC, Blanco; contrastes 1–4 se conservan por accesibilidad. Marco del lector con los mismos colores; enlaces en verde bosque en Papel | `computeReadiumCssJsonMessage.ts`, `reader-app.scss`, `ReaderSettings/Themes.tsx`, `states/reader.ts` |
| Barra superior con nombres: Biblioteca, Buscar, Marcador, Subrayar, Índice, Ajustes (pastillas icono + texto; por debajo de 980 px solo iconos) | `ReaderHeader.tsx`, `header/BookmarkButton.tsx`, `header/HeaderSearch.tsx`, `readerHeader.scss` |
| Línea inferior siempre visible: «capítulo · pantalla X de Y · N % del libro» (pantallas, no páginas impresas; el % se oculta junto con la barra) | `ReaderFooter.tsx` |
| Panel Aa sin paso previo: «Personalizar el estilo del texto» activado por defecto; desmarcarlo restaura el estilo de la editorial | `states/renderer/allowCustom.ts` |

Pruebas: `drox/tests/lector-capturas.mjs` 4/4 (color Papel medido dentro de la página, nombres de botones, línea inferior, pestañas activas) con capturas en Papel, Aa y Noche; regresión `reanudar` 6/6, `hito1-tema` 7/7, `ajustes` ✅; `tsc` y ESLint 0 errores.

Pendiente del hito 2: cabecera y barra inferior oscuras en el tema Noche (hoy siguen la paleta de la biblioteca), iconos propios, tiempo restante estimado, estanterías en Inicio y avance bajo «Reanudar lectura».

---

## Novedades 14/11 ✅ (pedidos del usuario tras usar Drox)

| Pedido | Resultado | Prueba |
|---|---|---|
| Marcar libros como terminados | Botón visible «Terminé este libro» en la barra inferior del lector (se resalta con ✓ en la última pantalla). Usa la acción del motor: cierra el lector y deja el libro como «Finalizado» (insignia en portada, columna de estado en lista). **No hay desmarcar** todavía. | `drox/tests/novedades.mjs` ✅ |
| Zoom progresivo de PDF | Deslizador 25–500 % con − y +, etiqueta «Zoom a tu medida: N %»; el visor informa el porcentaje exacto (antes solo preajustes). Los preajustes se conservan | ✅ ancho de página 450 → 1286 → 334 px |
| Explicación de ajustes | Pestaña «Guía de ajustes» en Ajustes: qué hace y qué cambia cada opción de biblioteca, Aa y PDF (en español; inglés pendiente) | ✅ |

Voz natural (investigación, sin implementar): en esta PC solo hay voces del sistema en inglés (Microsoft David y Zira), por eso los libros en español suenan como un robot deletreando. Opciones: (1) instalar voces en español de Windows (gratis, ajustes del sistema); (2) Piper TTS offline con voces neuronales (motor MIT; **cada voz tiene su licencia**: evitar las derivadas de Lessac por ser no comerciales; es_ES mls (CC BY 4.0), es_MX ald (unlicense) y en_US libritts (CC BY 4.0) figuran como permisivas según un espejo comunitario; verificar en la ficha oficial antes de usarlas). Pendiente de autorización para descargar.

---

## Voz natural (Piper) ✅ 14/11

- **Cómo funciona:** el visor del libro (aislado, sin Node) sustituye `speechSynthesis` por un reemplazo (`webview/droxSpeech.ts`) que, para las voces «Drox · …», pide el WAV por IPC al proceso principal (`main/piper/piperService.ts`), que ejecuta `piper.exe` (proceso persistente por voz y velocidad; modelo cargado una vez, ~0,3 s por frase) y se reproduce con WebAudio. Resaltado palabra a palabra por reparto proporcional del tiempo. Las voces de Windows siguen funcionando si el usuario las elige.
- **Voces incluidas:** es_MX-claude-high (Apache-2.0) para libros en español; en_US-ljspeech-medium (dominio público) para inglés. Motor Piper 2023.11.14-2 (MIT) con espeak-ng (GPL-3.0: revisar antes de distribuir públicamente). Archivos fuente fuera del repo en `Androx/drox/voces/paquete` (ver `voces/LEEME.md`); `package.json` los copia a `<instalación>/voces`.
- **Seguridad:** solo responde a webviews con el protocolo de publicaciones; voz y texto validados (máx. 4000 caracteres); WAV leído solo de una carpeta temporal propia; el texto del libro no se registra.
- **Hallazgos:** el navegador solo admite voces reales en `utterance.voice` (hubo que extender la clase); al activar el modo de voz empieza a leer solo.
- **Pruebas:** `drox/tests/voz.mjs` 8/8 (español e inglés: arranca piper, Chromium detecta audio, sigue leyendo varias frases, al detener se calla).
- **Pendiente:** hay una pequeña pausa entre frases (se sintetiza al terminar la anterior); selector de voz en la interfaz para elegir entre las de Drox y las de Windows; más voces (p. ej. España); calidad «alta» solo medida por oído del usuario.

---

## Registro de pruebas

| Fecha | Prueba | Resultado |
|---|---|---|
| 2026-11-12 | `npm run build` (base sin cambios) | ✅ 6 bundles |
| 2026-11-12 | `tests/smoke.mjs` arranque con perfil aislado | ✅ userData = perfil de prueba, UI en español |
| 2026-11-12 | CLI `import` de `01-faro-epub3.epub` | ✅ |
| 2026-11-12 | `tests/spike0.mjs` abrir → capítulo → reiniciar → restaurar | ✅ mismo recurso y pasaje |
| 2026-11-12 | `tests/hito1-import.mjs` | ✅ 23/23 |
| 2026-11-12 | `tests/hito1-tema.mjs` | ✅ 7/7 |
| 2026-11-12 | `tests/perfil-defecto.mjs` | ✅ `%APPDATA%Drox` |
| 2026-11-12 | `tests/thorium-intacto.sh` (con hito1-tema y perfil-defecto) | ✅ huella idéntica |
| 2026-11-12 | `tsc --noEmit` y ESLint de archivos tocados | ✅ 0 errores |
| 2026-11-12 | `tests/empaquetado.mjs` (Drox.exe empaquetado) | ✅ 7/7 |
| 2026-11-13 | `tests/paginacion.mjs` (3 configuraciones) | ✅ sin saltos |
| 2026-11-13 | `tests/reanudar.mjs` | ✅ 6/6 |
| 2026-11-13 | `tests/ajustes.mjs` | ✅ |
| 2026-11-13 | `tests/lector-capturas.mjs` | ✅ 4/4 |
| 2026-11-14 | `tests/novedades.mjs` (guía, zoom PDF, terminar libro) | ✅ 8/8 |
| 2026-11-14 | `tests/voz.mjs` (voz Piper es/en) | ✅ 8/8 |
| — | Arrastrar y soltar, lector de pantalla, escalas 125/150 %, 1.000 libros | ⏳ no ejecutadas |
