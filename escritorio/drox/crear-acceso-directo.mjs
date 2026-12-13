// Crea/actualiza el acceso directo "Drox" en el escritorio con el logo y el AppUserModelID de Drox.
// Uso (desde app/): node drox/crear-acceso-directo.mjs
import * as path from "node:path";
import { launch, freshProfile, APP } from "./tests/lib.mjs";
const app = await launch(freshProfile("acceso-directo"));
const desktop = await app.evaluate(({ app: a }) => a.getPath("desktop"));
const J = (...p) => path.join(...p);
const opts = {
    lnk: J(desktop, "Drox.lnk"),
    target: J(APP, "node_modules", "electron", "dist", "electron.exe"),
    icon: J(APP, "resources", "drox-icono.ico"),
    APPDIR: APP,
};
const res = await app.evaluate(({ shell }, o) => {
    const lnk = o.lnk;
    const ok = shell.writeShortcutLink(lnk, "create", {
        target: o.target,
        args: `"${o.APPDIR}"`,
        cwd: o.APPDIR,
        icon: o.icon,
        iconIndex: 0,
        appUserModelId: "com.androx.drox",
        description: "Drox - El lugar donde quieres leer",
    });
    return { ok, lnk, read: shell.readShortcutLink(lnk) };
}, opts);
console.log(JSON.stringify(res, null, 2));
await app.close();
