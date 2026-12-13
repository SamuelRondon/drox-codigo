// Paso de página con las flechas: cada pulsación debe avanzar exactamente una pantalla
// (columna o doble página), sin saltarse ninguna, también entre capítulos; y lo mismo hacia atrás.
// Uso: node drox/tests/paginacion.mjs [libro.epub] [ancho] [alto]
import * as path from "node:path";
import * as fs from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { launch, libraryWindow, readerWindow, freshProfile, CORPUS, APP, OUT, sleep, log } from "./lib.mjs";

const bookFile = process.argv[2] || "04-capitulos-largos.epub";
const W = +(process.argv[3] || 1100), H = +(process.argv[4] || 800);
const profile = freshProfile("paginacion-" + path.basename(bookFile, ".epub") + "-" + W);
const require = createRequire(path.join(APP, "package.json"));
const ELECTRON = require("electron");
spawnSync(ELECTRON, [APP, "import", path.join(CORPUS, bookFile)], { env: { ...process.env, DROX_PROFILE_DIR: profile } });

const _unusedLocFile = () => {
    const dir = path.join(profile, "config-data-json", "publication");
    for (const d of fs.readdirSync(dir)) {
        const f = path.join(dir, d, "locator.json");
        if (fs.existsSync(f)) return f;
    }
    return undefined;
};

const app = await launch(profile);
await libraryWindow(app);
await sleep(4000);
const lib = await libraryWindow(app); // re-obtener: la ventana inicial puede reemplazarse al cargar
await lib.waitForLoadState("domcontentloaded");
await lib.getByText("Todos los libros", { exact: true }).first().click();
await sleep(1500);
await lib.locator("img").first().click();
const reader = await readerWindow(app);
await app.evaluate(({ BrowserWindow }, [w, h]) => {
    const win = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes("index_reader"));
    win.unmaximize(); win.setSize(w, h);
}, [W, H]);
await sleep(6000);
await reader.locator("body").click({ position: { x: 5, y: 300 } }).catch(() => {});

// Estado REAL de la página: se lee dentro del <webview> del libro (desplazamiento horizontal
// de las columnas), no del archivo locator.json, que se escribe con retraso.
async function live() {
    return app.evaluate(async ({ webContents }) => {
        const wvs = webContents.getAllWebContents().filter((w) => !w.isDestroyed() && w.getType() === "webview" && /\.xhtml/.test(w.getURL()));
        const out = [];
        for (const w of wvs) {
            out.push(await w.executeJavaScript(`(() => { const se = document.scrollingElement; return {
                href: "OEBPS/" + decodeURIComponent(location.pathname).split("/OEBPS/")[1],
                x: Math.round(se.scrollLeft), vw: document.documentElement.clientWidth, sw: se.scrollWidth,
                visible: document.visibilityState }; })()`).catch(() => null));
        }
        return out.filter(Boolean);
    });
}
async function settle(prev) {
    // espera a que la página cambie y luego se quede quieta
    let last = null, same = 0;
    for (let i = 0; i < 60; i++) {
        await sleep(120);
        const st = (await live()).find((x) => x.visible === "visible") || (await live())[0];
        if (!st) continue;
        const k = `${st.href}@${st.x}`;
        if (last === k) { same++; } else { same = 0; last = k; }
        if (same >= 3 && (!prev || k !== `${prev.href}@${prev.x}`)) return st;
        if (same >= 12) return st; // no cambió (fin del libro)
    }
    return null;
}
const page = (st) => Math.round(st.x / st.vw);
const pages = (st) => Math.round(st.sw / st.vw);
const key = (st) => st && `${st.href}#${page(st)}/${pages(st)}`;

await sleep(1500);
log("estado inicial:", JSON.stringify(await live()));
let cur = await settle(null);
const seq = [cur];
let retriesFwd = 0;
for (let i = 0; i < 400; i++) {
    await reader.keyboard.press("ArrowRight");
    let nxt = await settle(cur);
    if (!nxt || key(nxt) === key(cur)) {
        await sleep(4000); // el capítulo siguiente puede tardar en cargarse
        nxt = (await live()).find((x) => x.visible === "visible");
        if (!nxt || key(nxt) === key(cur)) {
            retriesFwd++;
            await reader.locator("body").click({ position: { x: 5, y: 300 } }).catch(() => {});
            await reader.keyboard.press("ArrowRight");
            nxt = await settle(cur);
            if (!nxt || key(nxt) === key(cur)) break; // fin del libro
            log("⚠️ hizo falta una segunda pulsación en", key(cur), "->", key(nxt));
        }
    }
    seq.push(nxt); cur = nxt;
}
log(`avance: ${seq.length} pantallas; última ${key(seq.at(-1))}`);

const spine = [...new Set(seq.map((s) => s.href))];
const problems = [];
for (let i = 1; i < seq.length; i++) {
    const a = seq[i - 1], b = seq[i];
    if (a.href === b.href) {
        if (page(b) !== page(a) + 1) problems.push(`salto dentro de ${a.href}: ${key(a)} -> ${key(b)}`);
    } else {
        if (page(a) + 1 < pages(a)) problems.push(`cambió de capítulo antes del final: ${key(a)} -> ${key(b)}`);
        if (page(b) !== 0) problems.push(`capítulo no empieza en su 1.ª pantalla: ${key(b)}`);
        if (spine.indexOf(b.href) !== spine.indexOf(a.href) + 1) problems.push(`capítulo saltado: ${a.href} -> ${b.href}`);
    }
}
const lastSt = seq.at(-1);
const reachedEnd = page(lastSt) + 1 >= pages(lastSt);

// vuelta atrás completa
let back = [cur];
for (let i = 0; i < 400; i++) {
    await reader.keyboard.press("ArrowLeft");
    let nxt = await settle(cur);
    if (!nxt || key(nxt) === key(cur)) {
        // el capítulo anterior puede tardar en cargarse: esperar sin pulsar de nuevo
        await sleep(4000);
        nxt = (await live()).find((x) => x.visible === "visible");
        if (!nxt || key(nxt) === key(cur)) {
            await reader.locator("body").click({ position: { x: 5, y: 300 } }).catch(() => {}); // recuperar foco
            await reader.keyboard.press("ArrowLeft");
            nxt = await settle(cur);
            if (!nxt || key(nxt) === key(cur)) break;
        }
    }
    back.push(nxt); cur = nxt;
}
const fwdKeys = seq.map(key), backKeys = back.map(key).reverse();
const sameBack = JSON.stringify(fwdKeys) === JSON.stringify(backKeys);

await app.close();
const res = {
    libro: bookFile, ventana: `${W}x${H}`, capitulos: spine.length, pantallas: seq.length,
    llegaAlFinal: reachedEnd, problemas: problems,
    vueltaAtrasIdentica: sameBack, segundasPulsaciones: retriesFwd, pantallasPorCapitulo: spine.map((h) => `${h}: ${pages(seq.find((s) => s.href === h))}`),
};
fs.writeFileSync(path.join(OUT, `paginacion-${path.basename(bookFile, ".epub")}-${W}.json`), JSON.stringify({ res, seq: fwdKeys, back: back.map(key) }, null, 2));
console.log(JSON.stringify(res, null, 2));
process.exit(problems.length || !reachedEnd || !sameBack ? 1 : 0);
