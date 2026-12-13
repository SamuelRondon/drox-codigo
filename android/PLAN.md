# Drox para Android (APK) — diseño

Meta: un archivo `Drox-x.y.apk` que se descarga de la web de Drox (GitHub Releases) e instala sin Google Play.

## Decisión: Capacitor (app local) y no TWA
| | Capacitor (elegido) | TWA / Bubblewrap |
|---|---|---|
| Funciona sin internet desde el primer uso | Sí, la app va dentro del APK | Solo tras abrirla una vez |
| Barra de direcciones | Nunca | Aparece salvo que `/.well-known/assetlinks.json` esté en la raíz del dominio (aquí no: es `samuelrondon.github.io/drox/`, una subcarpeta) |
| Actualizaciones | Hay que publicar un APK nuevo | Automáticas (es la web) |
| Reutiliza `drox/movil/dist/index.html` | Sí, tal cual | Sí |

La app móvil ya es un único HTML autosuficiente: se copia a `www/` y Capacitor la envuelve en un WebView.

## Pasos
1. `npm i @capacitor/core @capacitor/cli @capacitor/android` en `drox/apk/`.
2. `npx cap init Drox com.androx.drox --web-dir=www` y `npx cap add android`.
3. Script `sincronizar.mjs`: ejecuta `drox/movil/build.mjs`, copia `dist/index.html` a `www/` (sin `sw.js`: dentro del APK no hace falta) y corre `npx cap sync`.
4. Comprobar en el WebView: importar EPUB (selector de archivos), `speechSynthesis` (voces de Android), IndexedDB, botón atrás, copia de seguridad (descarga/compartir).
5. Icono adaptativo (carita) y pantalla de arranque en papel #F7F4EE.
6. Firma: crear una llave propia con `keytool` (gratis, vale 25+ años) y compilar `./gradlew assembleRelease` con `apksigner`.
7. Publicar `Drox-x.y.apk` en la release de GitHub y poner `DROX.apk.publicado = true` en `web/index.html`.

## Firma del APK
- Android exige que el APK esté firmado, pero **no exige una autoridad**: sirve una llave propia. Costo: 0.
- **La llave (`.jks`) y su contraseña se guardan fuera del repositorio y con copia de seguridad.** Si se pierde, los usuarios no podrán actualizar sin desinstalar y perder datos.
- Google Play Protect puede avisar de «app no verificada»; la web ya lo explica.

## Qué necesita descargarse (pide permiso antes)
- Android SDK (cmdline-tools, platform-tools, build-tools 34, platform 34): ~1–2 GB. JDK 21 ya está instalado.
- Paquetes npm de Capacitor.

## Pendiente conocido
- La voz natural (Piper) es solo de escritorio; en Android se usan las voces del teléfono.
