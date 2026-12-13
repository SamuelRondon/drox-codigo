# Drox — El lugar donde quieres leer

Lector de libros EPUB gratuito, sin cuentas y sin internet. Un proyecto para la comunidad.

**Descargar:** https://samuelrondon.github.io/drox-web/

![Drox](web/assets/compartir.png)

- Windows (instalador), Android (APK) y app web para iPhone, Mac y el navegador.
- Lectura en voz alta (en Windows, voces naturales sin internet).
- Copia de seguridad del avance, compatible entre Windows y celular.

## Qué hay en este repositorio
| Carpeta | Contenido |
|---|---|
| `escritorio/` | Programa de Windows (derivado de Thorium Reader) |
| `movil/` | App web para celular y navegador (un solo HTML) |
| `android/` | Proyecto del APK (Capacitor) |
| `web/` | Página de descargas |

## Compilar
- **Móvil:** `cd movil && node build.mjs` (necesita Python con Pillow y `jszip.min.js` en `movil/src`).
- **Escritorio:** `cd escritorio && npm ci && npm run build && npm run electron-builder:win` (npm 12). Las voces de Piper no van en el repositorio.
- **APK:** `cd android && npm ci && node sincronizar.mjs && cd android && ./gradlew assembleRelease` (hace falta el SDK de Android y tu propia llave de firma).

## Participar
¿Algo falla o tienes una idea? Abre una [incidencia](../../issues). Cuenta tu sistema, la versión de Drox y los pasos para repetirlo.
No subas libros con derechos de autor.

## Licencias
El programa de escritorio deriva de [Thorium Reader](https://github.com/edrlab/thorium-reader) (BSD-3-Clause, © European Digital Reading Lab; ver `escritorio/LICENSE`). Drox no está avalado por EDRLab.
Componentes de terceros: ver la [página de licencias](https://samuelrondon.github.io/drox-web/licencias.html).
