// Hito 1 — importación real por el botón de la biblioteca (selector múltiple).
// El diálogo nativo de Windows se sustituye en el proceso principal para devolver rutas del corpus;
// el resto del flujo (IPC → saga importFromFs → validación → hash → almacenamiento) es el real.
import * as path from "node:path";
import * as fs from "node:fs";
import { launch, libraryWindow, freshProfile, CORPUS, OUT, ROOT, sleep, log, shot } from "./lib.mjs";

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); log(ok ? "✅" : "❌", name, detail); };
const c = (f) => path.join(CORPUS, f);

const profile = freshProfile("hito1");
const sentinels = [
    path.resolve(ROOT, "..", "..", "DROX_TRAVERSAL_PWNED.xhtml"),
    path.resolve(ROOT, "..", "..", "..", "DROX_TRAVERSAL_PWNED.xhtml"),
    path.resolve(ROOT, "..", "..", "..", "..", "DROX_TRAVERSAL_PWNED.xhtml"),
    path.resolve(profile, "..", "..", "DROX_TRAVERSAL_PWNED.xhtml"),
    "C:\\DROX_ABSOLUTE_PWNED.txt", "C:\\DROX_DRIVE_PWNED.txt", "C:\\DROX_TRAVERSAL_PWNED.xhtml",
];
for (const s of sentinels) try { fs.rmSync(s, { force: true }); } catch { /* */ }

function stateDb() {
    const st = JSON.parse(fs.readFileSync(path.join(profile, "config-data-json", "state.json"), "utf8"));
    return Object.values(st.publication?.db || {});
}

async function stubDialog(app, files) {
    await app.evaluate(({ dialog }, paths) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: paths });
    }, files);
}

async function collectToasts(lib, ms) {
    const seen = new Set();
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
        const texts = await lib.evaluate(() =>
            Array.from(document.querySelectorAll("[role=alert], [role=status], [class*=toast]"))
                .map((e) => e.innerText.trim()).filter(Boolean));
        texts.forEach((t) => seen.add(t.replace(/\s+/g, " ")));
        await sleep(400);
    }
    return [...seen];
}

async function clickImport(lib) {
    const btn = lib.getByRole("button", { name: /Importar/ }).first();
    await btn.click();
}

async function countCards(lib) {
    return lib.evaluate(() => document.querySelectorAll("[class*=publication_image_wrapper], [class*=publicationCard], [class*=publication_wrapper]").length);
}

// ---------- Sesión 1
let app = await launch(profile);
let lib = await libraryWindow(app);
await lib.waitForLoadState("domcontentloaded");
await sleep(3000);
await shot(app, "index_library", path.join(OUT, "hito1-0-vacia.png"));

// 1) tres válidos por selector múltiple
await stubDialog(app, [c("01-faro-epub3.epub"), c("02-cartografia-epub2.epub"), c("03-sin-portada.epub")]);
await clickImport(lib);
let toasts = await collectToasts(lib, 8000);
log("avisos lote 1:", toasts);
await sleep(1000);

// 2) duplicado exacto + otra edición con el mismo título + no latino + ruta con espacios/acentos
await stubDialog(app, [c("08-faro-duplicado-exacto.epub"), c("07-faro-otra-edicion.epub"), c("05-no-latino.epub"), c("06 ruta con espacios y ácentos.epub")]);
await clickImport(lib);
toasts = await collectToasts(lib, 8000);
log("avisos lote 2:", toasts);
check("duplicado exacto avisado", toasts.some((t) => /ya (est|se)|already|existe|importad/i.test(t) && /faro/i.test(t)), JSON.stringify(toasts));

// 3) inválidos y hostil
await stubDialog(app, [c("90-corrupto.epub"), c("91-zip-sin-epub.epub"), c("92-hostil-traversal.epub"), c("93-no-es-epub.txt.epub")]);
await clickImport(lib);
toasts = await collectToasts(lib, 10000);
log("avisos lote 3:", toasts);
const alive = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
check("la app sigue viva tras inválidos", alive > 0, `ventanas=${alive}`);

await lib.getByText("Todos los libros", { exact: true }).first().click();
await sleep(2500);
await shot(app, "index_library", path.join(OUT, "hito1-1-todos.png"));
await app.close();

// ---------- verificación persistida
const db = stateDb();
const titles = db.map((d) => d.title).sort();
log("biblioteca persistida:", titles);
check("7 libros válidos (01,02,03,05,06,07 + sin duplicar 08) → 6 entradas", db.length === 6, `n=${db.length}`);
check("dos ediciones con el mismo título no se fusionan", titles.filter((t) => t === "El faro de la niebla").length === 2);
check("ningún inválido/hostil importado", !titles.includes("Hostil"), titles.join(" | "));
const hashes = new Set(db.map((d) => d.hash));
check("hashes únicos", hashes.size === db.length);
for (const s of sentinels) check("sin escritura fuera: " + s, !fs.existsSync(s));
// copia administrada sin mover el original
check("original conservado", fs.existsSync(c("01-faro-epub3.epub")));
const managed = fs.readdirSync(path.join(profile, "publications"));
check("copias administradas", managed.length === 6, `dirs=${managed.length}`);
const leaked = managed.filter((d) => !db.some((p) => p.identifier === d));
check("sin carpetas huérfanas", leaked.length === 0, leaked.join(","));

// ---------- Sesión 2: reinicio conserva libros, cubiertas y metadatos
app = await launch(profile);
lib = await libraryWindow(app);
await lib.waitForLoadState("domcontentloaded");
await sleep(2000);
await lib.getByText("Todos los libros", { exact: true }).first().click();
await sleep(3000);
const covers = await lib.evaluate(() => Array.from(document.querySelectorAll("img")).map((i) => ({ alt: i.alt, ok: i.complete && i.naturalWidth > 0, src: i.src.slice(0, 60) })));
log("imágenes tras reinicio:", covers.filter((x) => x.alt).map((x) => `${x.alt}:${x.ok}`));
const bodyText = await lib.locator("main, body").first().innerText();
for (const t of ["El faro de la niebla", "Cartografía de un patio", "Un libro sin portada", "Faros · Маяки · 灯台", "Ñandú en el jardín"]) {
    check("visible tras reinicio: " + t, bodyText.includes(t));
}
check("cubiertas cargadas (5 con portada)", covers.filter((x) => x.ok).length >= 5, `${covers.filter((x) => x.ok).length} ok`);

// búsqueda por título
const search = lib.locator("input[type=search], input[placeholder*='úsqueda'], input[aria-label*='úsqueda']").first();
if (await search.count()) {
    await search.fill("cartografía");
    await search.press("Enter");
    await sleep(2500);
    const txt = await lib.locator("body").innerText();
    check("búsqueda por título encuentra Cartografía", txt.includes("Cartografía de un patio") && !txt.includes("Ñandú en el jardín"));
    await shot(app, "index_library", path.join(OUT, "hito1-2-busqueda.png"));
} else check("campo de búsqueda presente", false);
await app.close();

fs.writeFileSync(path.join(OUT, "hito1-import.json"), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
log(`\n${results.length - failed.length}/${results.length} comprobaciones OK`);
process.exit(failed.length ? 1 : 0);
