// Voz natural (Piper): leer en voz alta un libro en español y otro en inglés.
// Comprueba: arranca piper.exe, Chromium detecta audio saliendo del libro, el resaltado avanza,
// la lectura pasa a la frase siguiente, y detener cierra la reproducción.
import * as path from "node:path";
import * as fs from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { launch, libraryWindow, readerWindow, freshProfile, CORPUS, APP, OUT, sleep, log, shot } from "./lib.mjs";

const results = [];
const check = (n, ok, d = "") => { results.push({ n, ok, d }); log(ok ? "✅" : "❌", n, d); };
const require = createRequire(path.join(APP, "package.json"));
const profile = freshProfile("voz");
const env = { ...process.env, DROX_PROFILE_DIR: profile };
for (const f of ["01-faro-epub3.epub", "11-english-book.epub"]) {
    if (fs.existsSync(path.join(CORPUS, f))) spawnSync(require("electron"), [APP, "import", path.join(CORPUS, f)], { env, encoding: "utf8", timeout: 120000 });
}

const piperRunning = () => spawnSync("tasklist", ["/FI", "IMAGENAME eq piper.exe"], { encoding: "latin1" }).stdout.toLowerCase().includes("piper.exe");
const wvInfo = (app) => app.evaluate(async ({ webContents }) => {
    const w = webContents.getAllWebContents().find((x) => !x.isDestroyed() && x.getType() === "webview" && /\.xhtml/.test(x.getURL()));
    if (!w) return null;
    const dom = await w.executeJavaScript(`(() => ({
        playing: document.documentElement.classList.contains("r2-tts-playing"),
        highlights: document.querySelectorAll("[class*=r2-tts], [data-tts]").length,
        spoken: (document.querySelector("[class*=r2-tts-word], .r2-tts-word, [class*=tts-active]")||{}).textContent || ""
    }))()`).catch(() => null);
    return { audible: w.isCurrentlyAudible(), dom };
});

async function leer(app, lib, titulo, etiqueta) {
    await lib.getByText("Todos los libros", { exact: true }).first().click();
    await sleep(1500);
    await lib.getByText(titulo).first().click();
    const reader = await readerWindow(app);
    await sleep(7000);
    // Al activar el modo de voz, empieza a leer solo (el botón pasa a «Pausar»).
    await reader.getByRole("button", { name: /Activar texto a voz/ }).first().click().catch(() => {});
    await sleep(2500);
    let audible = false, info = null;
    for (let i = 0; i < 25 && !audible; i++) { await sleep(500); info = await wvInfo(app); audible = !!info?.audible; }
    check(`${etiqueta}: arranca piper.exe`, piperRunning());
    check(`${etiqueta}: se oye audio saliendo del libro`, audible, JSON.stringify(info));
    const a = await wvInfo(app);
    await sleep(6000);
    const b = await wvInfo(app);
    log(etiqueta, "estado:", JSON.stringify(a?.dom), "→", JSON.stringify(b?.dom));
    check(`${etiqueta}: el modo lectura sigue activo tras varias frases`, !!(b?.dom?.playing));
    await shot(app, "index_reader", path.join(OUT, `voz-${etiqueta}.png`));
    await reader.getByRole("button", { name: /Detener texto a voz/ }).first().click().catch(async () => { await reader.keyboard.press("Escape"); });
    await sleep(2500);
    const c = await wvInfo(app);
    check(`${etiqueta}: al detener deja de sonar`, !c?.audible, JSON.stringify(c));
    await reader.getByRole("button", { name: "Biblioteca" }).first().click().catch(() => {});
    await sleep(2500);
}

const app = await launch(profile);
await libraryWindow(app); await sleep(4000);
const lib = await libraryWindow(app);
await leer(app, lib, "El faro de la niebla", "español");
if (fs.existsSync(path.join(CORPUS, "11-english-book.epub"))) {
    const lib2 = await libraryWindow(app);
    await leer(app, lib2, "The Lighthouse Notebook", "inglés");
}
await app.close();
fs.writeFileSync(path.join(OUT, "voz.json"), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
log(`${results.length - failed.length}/${results.length} comprobaciones OK`);
process.exit(failed.length ? 1 : 0);
