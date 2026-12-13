// Copia de seguridad: guardar en un perfil, restaurar en otro (como si fuera un PC nuevo) y con una copia "del celular".
import * as path from "node:path";
import * as fs from "node:fs";
import * as crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { launch, libraryWindow, readerWindow, freshProfile, CORPUS, APP, OUT, sleep, log, shot } from "./lib.mjs";

const require = createRequire(path.join(APP, "package.json"));
const results = [];
const check = (n, ok, d = "") => { results.push(ok); log(ok ? "✅" : "❌", n, d); };
const BOOK = path.join(CORPUS, "04-capitulos-largos.epub");
const bookHash = crypto.createHash("sha256").update(fs.readFileSync(BOOK)).digest("hex");
const copia = path.join(OUT, "copia-prueba.json");
const importBook = (profile, f) => spawnSync(require("electron"), [APP, "import", f], { env: { ...process.env, DROX_PROFILE_DIR: profile } });

async function start(profile) {
    const app = await launch(profile);
    await libraryWindow(app); await sleep(4000);
    return { app, lib: await libraryWindow(app) };
}
async function openBook(app, lib) {
    await lib.getByText("Todos los libros", { exact: true }).first().click();
    await sleep(1500);
    await lib.locator("img").first().click();
    await readerWindow(app);
    await sleep(8000);
}
const where = (app) => app.evaluate(async ({ webContents }) => {
    const w = webContents.getAllWebContents().find((x) => !x.isDestroyed() && x.getType() === "webview" && /\.xhtml/.test(x.getURL()));
    if (!w) return null;
    return w.executeJavaScript(`(() => { const ps = [...document.querySelectorAll("p")]; const vw = innerWidth, vh = innerHeight;
        return { href: location.pathname.split("/").pop(), first: ps.findIndex((e) => { const r = e.getBoundingClientRect(); return r.right > 4 && r.left < vw - 4 && r.bottom > 0 && r.top < vh; }) }; })()`);
});
const closeReader = async (app) => {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => w.webContents.getURL().includes("index_reader")).forEach((w) => w.close()));
    await sleep(4000);
};
async function settingsClick(app, lib, button, file) {
    await app.evaluate(({ dialog }, f) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] });
    }, file);
    await lib.getByText("Opciones de configuración").first().click();
    await sleep(1500);
    await lib.getByRole("tab", { name: "Copia de seguridad" }).click();
    await sleep(500);
    await lib.getByRole("button", { name: button }).click();
    await lib.waitForFunction(() => { const s = document.querySelector("[role=dialog] [role=status]"); return s && s.textContent && s.textContent !== "Trabajando…"; }, null, { timeout: 60000 });
    const msg = await lib.locator("[role=dialog] [role=status]").innerText();
    await shot(app, "index_library", path.join(OUT, `copia-${button.split(" ")[0].toLowerCase()}.png`));
    await lib.keyboard.press("Escape");
    await sleep(800);
    return msg;
}

// 1) leer unas páginas y guardar la copia
const a = freshProfile("copia-a"); importBook(a, BOOK);
let { app, lib } = await start(a);
await openBook(app, lib);
const reader = await readerWindow(app);
for (let i = 0; i < 5; i++) { await reader.keyboard.press("ArrowRight"); await sleep(1200); }
await sleep(3000);
const antes = await where(app);
await closeReader(app);
let msg = await settingsClick(app, lib, "Guardar copia", copia);
const data = JSON.parse(fs.readFileSync(copia, "utf8"));
check("guarda la copia", data.app === "drox-copia" && data.books.length === 1, msg);
check("la huella coincide con la del archivo (compatible con el celular)", data.books[0]?.hash === bookHash);
check("hay posición", antes && antes.first > 0 && data.books[0]?.progress > 0, JSON.stringify({ antes, pos: data.books[0]?.pos }));
await app.close();

// 2) PC nuevo: importar el libro y restaurar
const b = freshProfile("copia-b"); importBook(b, BOOK);
({ app, lib } = await start(b));
msg = await settingsClick(app, lib, "Restaurar copia", copia);
check("restaura", /actualizados: 1/.test(msg), msg);
await openBook(app, lib);
let despues = await where(app);
check("vuelve al mismo sitio", despues && despues.href === antes.href && despues.first === antes.first, JSON.stringify({ antes, despues }));
await app.close();

// 3) copia hecha en el celular (solo capítulo y fracción) + un libro que no está en la biblioteca + archivo ajeno
const movil = path.join(OUT, "copia-movil.txt");
fs.writeFileSync(movil, JSON.stringify({ app: "drox-copia", v: 1, books: [
    { hash: bookHash, title: "x", pos: { si: 1, frac: 0.5 }, progress: 0.5, finished: false, lastRead: Date.now() },
    { hash: "0".repeat(64), title: "no está", pos: { si: 0, frac: 0 }, progress: 0.1, finished: false, lastRead: 5 }] }));
const c = freshProfile("copia-c"); importBook(c, BOOK);
({ app, lib } = await start(c));
msg = await settingsClick(app, lib, "Restaurar copia", movil);
check("restaura una copia del celular y avisa del libro que falta", /actualizados: 1/.test(msg) && /1 no están/.test(msg), msg);
await openBook(app, lib);
despues = await where(app);
check("abre en el capítulo 2, a mitad", despues && /2/.test(despues.href) && despues.first > 0, JSON.stringify(despues));
await closeReader(app);
const basura = path.join(OUT, "basura.json"); fs.writeFileSync(basura, "no soy una copia");
msg = await settingsClick(app, lib, "Restaurar copia", basura);
check("rechaza un archivo ajeno", /no es una copia/.test(msg), msg);
await app.close();
log(`${results.filter(Boolean).length}/${results.length}`);
process.exit(results.every(Boolean) ? 0 : 1);
