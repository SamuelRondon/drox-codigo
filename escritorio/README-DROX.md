# Drox — El lugar donde quieres leer

Lector de libros electrónicos para escritorio (Windows primero), derivado de
[Thorium Reader](https://github.com/edrlab/thorium-reader) v3.5.1 de EDRLab.
Drox no está avalado por EDRLab. El estado detallado, las pruebas y los pendientes
están en [PROGRESS.md](PROGRESS.md).

## Arranque

Requisitos: Node ≥ 22, npm ≥ 12.0.2 (el repositorio lo exige), Python 3 para el corpus de pruebas.

```bash
npm ci --no-audit --no-fund
node node_modules/electron/install.js   # npm 12 no ejecuta el script de instalación de Electron
npm run build                           # compilación completa (producción)
node_modules/electron/dist/electron.exe .
```

Compilación incremental durante el desarrollo: `bash drox/build-fast.sh`.

## Instalador de Windows

Ver la sección «Hito 5» de PROGRESS.md. Resultado: `release/Drox-Setup-<versión>.exe` (sin firma de código: Windows SmartScreen pedirá confirmación).

## Datos y aislamiento

- Datos de Drox: `%APPDATA%\Drox`. Nunca se abre ni modifica `%APPDATA%\EDRLab.ThoriumReader`;
  si la carpeta de datos resuelta perteneciera a Thorium, Drox se niega a arrancar.
- `DROX_PROFILE_DIR=<carpeta>` usa un perfil aislado (lo usan todas las pruebas).
- Drox no registra los esquemas `opds:`/`thorium:` de Thorium; la versión empaquetada solo registrará `drox:`.
- Sin telemetría ni comprobación de actualizaciones de Thorium.

## Pruebas

Desde `app/`:

```bash
python -I drox/fixtures/generar_corpus.py drox/fixtures/corpus   # EPUB propios de prueba
node drox/tests/spike0.mjs <perfil-con-libro>                    # abrir, navegar, reiniciar, restaurar
node drox/tests/hito1-import.mjs                                  # importación real + duplicados + hostiles
node drox/tests/hito1-tema.mjs                                    # paletas y persistencia
bash drox/tests/thorium-intacto.sh node drox/tests/hito1-tema.mjs # prueba que Thorium no se toca
```

## Licencias y recursos

| Recurso | Licencia | Ubicación |
|---|---|---|
| Código base Thorium Reader 3.5.1 (EDRLab) | BSD-3-Clause, avisos conservados en cada archivo | `LICENSE`, `src/**` |
| Inter 5.3.0 (fontsource) | SIL OFL 1.1 | `src/renderer/assets/fonts/drox/Inter-OFL.txt` |
| Lora 5.3.0 (fontsource) | SIL OFL 1.1 | `src/renderer/assets/fonts/drox/Lora-OFL.txt` |
| Dependencias npm | ver `package-lock.json`; auditoría de licencias completa pendiente (hito 5) | — |
| Corpus de pruebas | texto original creado para Drox | `drox/fixtures/generar_corpus.py` |

LCP (DRM de Readium) no es compatible: el código público no incluye el módulo de producción.
