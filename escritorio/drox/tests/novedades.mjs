// Novedades: guía de ajustes, botón «Terminé este libro» (marca «Finalizado» en la biblioteca) y zoom progresivo de PDF.
import * as path from "node:path";
import * as fs from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { launch, libraryWindow, readerWindow, freshProfile, CORPUS, APP, OUT, sleep, log, shot } from "./lib.mjs";

const results = [];
const check = (n, ok, d = "") => { results.push({ n, ok, d }); log(ok ? "✅" : "❌", n, d); };
const profile = freshProfile("novedades");
const require = createRequire(path.join(APP, "package.json"));
const env = { ...process.env, DROX_PROFILE_DIR: profile };
for (const f of ["01-faro-epub3.epub"]) {
    const r = spawnSync(require("electron"), [APP, "import", path.join(CORPUS, f)], { env, encoding: "utf8", timeout: 120000 });
    log("import", f, (r.stdout || "").trim().slice(0, 80));
}

let app = await launch(profile);
await libraryWindow(app); await sleep(4000);
let lib = await libraryWindow(app);

// 1) Guía de ajustes
await lib.getByText("Opciones de configuración").first().click();
await sleep(1500);
await lib.getByText("Guía de ajustes").first().click();
await sleep(1000);
const guide = await lib.locator("[role=dialog]").first().innerText();
check("guía de ajustes visible con explicaciones", /Qué hace cada opción/.test(guide) && /Zoom a tu medida/.test(guide) && /Mostrar barra de progreso/.test(guide));
await shot(app, "index_library", path.join(OUT, "novedades-guia.png"));
await lib.keyboard.press("Escape");
await sleep(800);

// 2) PDF: importar por el botón (diálogo nativo sustituido) y probar el zoom progresivo
await app.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }); }, path.join(CORPUS, "10-prueba-zoom.pdf"));
await lib.getByRole("button", { name: /Importar/ }).first().click();
await sleep(15000);
await lib.getByText("Todos los libros", { exact: true }).first().click();
await sleep(2000);
log("biblioteca:", (await lib.locator("main").first().innerText()).split("\n").join(" | ").slice(0, 200));
await lib.getByText(/prueba.zoom/i).first().click();
let reader = await readerWindow(app);
await sleep(9000);
await reader.getByRole("button", { name: "Ajustes de lectura" }).first().click();
await sleep(1500);
const tabs = await reader.locator("[role=tab]").allInnerTexts();
log("pestañas PDF:", tabs.map((t) => t.replace(/\n/g, " ")).join(" | "));
const zt = reader.locator("[role=tab]").filter({ hasText: /Zoom/ }).first();
if (await zt.count()) await zt.click();
await sleep(800);
const slider = reader.locator("input[type=range][aria-labelledby=drox-zoom-label]");
check("deslizador de zoom presente", await slider.count() > 0);
if (await slider.count()) {
    const measure = () => app.evaluate(async ({ webContents }) => {
        const w = webContents.getAllWebContents().find((x) => !x.isDestroyed() && x.getType() === "webview" && /index_pdf|pdf/i.test(x.getURL()));
        if (!w) return null;
        return w.executeJavaScript("(() => { const p = document.querySelector('.page'); return p ? Math.round(p.getBoundingClientRect().width) : null; })()");
    });
    const w0 = await measure();
    await slider.focus();
    for (let i = 0; i < 12; i++) await reader.keyboard.press("ArrowRight"); // +60 %
    await sleep(2500);
    const label = await reader.locator("#drox-zoom-label").innerText();
    const w1 = await measure();
    for (let i = 0; i < 24; i++) await reader.keyboard.press("ArrowLeft");
    await sleep(2500);
    const w2 = await measure();
    log("ancho de página:", w0, "→", w1, "→", w2, "|", label);
    check("el zoom crece de forma progresiva", w0 && w1 && w1 > w0 * 1.25, `${w0} → ${w1}`);
    check("y vuelve a bajar", w2 && w1 && w2 < w1 * 0.8, `${w1} → ${w2}`);
    check("la etiqueta muestra el porcentaje", /\d+ %/.test(label), label);
}
await shot(app, "index_reader", path.join(OUT, "novedades-pdf-zoom.png"));
await app.close();

// 3) EPUB: botón «Terminé este libro» → marca «Finalizado»
app = await launch(profile);
await libraryWindow(app); await sleep(4000);
lib = await libraryWindow(app);
await lib.getByText("Todos los libros", { exact: true }).first().click();
await sleep(1500);
await lib.getByText("El faro de la niebla").first().click();
reader = await readerWindow(app);
await sleep(7000);
await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes("index_reader"));
    w.unmaximize(); w.setSize(1280, 820);
});
await sleep(2000);
const btn = reader.getByRole("button", { name: "Terminé este libro" });
check("botón «Terminé este libro» visible en el lector", await btn.count() > 0);
await shot(app, "index_reader", path.join(OUT, "novedades-terminar.png"));
await btn.first().click();
await sleep(6000);
const readerOpen = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((x) => x.webContents.getURL().includes("index_reader") && !x.isDestroyed()));
check("el lector se cierra y vuelve a la biblioteca", !readerOpen);
lib = await libraryWindow(app);
await lib.getByText("Todos los libros", { exact: true }).first().click();
await sleep(2500);
const txt = await lib.locator("main").first().innerText();
check("el libro aparece con la marca «Finalizado»", /Finalizado/.test(txt), txt.replace(/\n+/g, " | ").slice(0, 160));
await shot(app, "index_library", path.join(OUT, "novedades-leido.png"));
await app.close();

fs.writeFileSync(path.join(OUT, "novedades.json"), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
log(`${results.length - failed.length}/${results.length} comprobaciones OK`);
process.exit(failed.length ? 1 : 0);
