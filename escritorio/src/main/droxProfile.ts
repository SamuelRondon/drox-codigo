// Drox — aislamiento de perfil.
//
// Este módulo DEBE importarse antes que cualquier otro módulo de la aplicación
// (ver src/main.ts), porque src/common/constant.ts lee app.getPath("userData")
// en el momento de la importación.
//
// - Por defecto, Electron deriva la carpeta de datos de productName ("Drox"),
//   es decir %APPDATA%\Drox, separada de %APPDATA%\EDRLab.ThoriumReader.
// - DROX_PROFILE_DIR permite usar un perfil aislado (pruebas, fixtures).
// - Como salvaguarda, Drox se niega a arrancar si la carpeta de datos
//   resuelta pertenece a Thorium.

import * as path from "node:path";
import { app } from "electron";

const profileDir = process.env.DROX_PROFILE_DIR;
if (profileDir) {
    const resolved = path.resolve(profileDir);
    app.setPath("userData", resolved);
    app.setPath("sessionData", resolved);
}

const userData = app.getPath("userData");
if (/thorium/i.test(path.basename(userData)) || /EDRLab/i.test(userData)) {
    // Nunca abrir, migrar ni modificar la biblioteca real de Thorium.
    process.stderr.write(`Drox: carpeta de datos rechazada (pertenece a Thorium): ${userData}\n`);
    app.exit(3);
}

export const DROX_USER_DATA = userData;
