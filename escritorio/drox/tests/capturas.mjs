// Capturas de revisión visual de la biblioteca (perfil hito1 ya poblado).
// Las paletas se fijan aquí con data-theme solo para la captura; la selección
// persistente por la interfaz se prueba en hito1-tema.mjs.
import * as path from "node:path";
import { launch, libraryWindow, OUT, ROOT, sleep, log, shot } from "./lib.mjs";

const profile = path.join(ROOT, "tests", "profiles", process.argv[2] || "hito1");
const app = await launch(profile);
const lib = await libraryWindow(app);
await lib.waitForLoadState("domcontentloaded");
await sleep(2500);
await shot(app, "index_library", path.join(OUT, "cap-inicio.png"));
await lib.getByText("Todos los libros", { exact: true }).first().click();
await sleep(2500);
for (const t of ["light", "dark", "plum"]) {
    await lib.evaluate((th) => document.body.setAttribute("data-theme", th), t);
    await sleep(600);
    await shot(app, "index_library", path.join(OUT, `cap-todos-${t}.png`));
}
await lib.evaluate(() => document.body.setAttribute("data-theme", "light"));
const list = lib.getByText("Presentación en lista").first();
if (await list.count()) {
    await list.click();
    await sleep(2000);
    await shot(app, "index_library", path.join(OUT, "cap-lista.png"));
}
log("ok");
await app.close();
