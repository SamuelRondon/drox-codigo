// Reanudación: el párrafo que se estaba leyendo sigue en pantalla tras cambiar el tamaño de letra,
// cambiar el tamaño de ventana y reiniciar la app. También prueba ocultar la barra de progreso.
import * as path from "node:path";
import * as fs from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { launch, libraryWindow, readerWindow, freshProfile, CORPUS, APP, OUT, sleep, log, shot } from "./lib.mjs";

const results = [];
const check = (n, ok, d = "") => { results.push({ n, ok, d }); log(ok ? "✅" : "❌", n, d); };
const profile = freshProfile("reanudar");
const require = createRequire(path.join(APP, "package.json"));
spawnSync(require("electron"), [APP, "import", path.join(CORPUS, "04-capitulos-largos.epub")], { env: { ...process.env, DROX_PROFILE_DIR: profile } });

async function openBook(app) {
    await libraryWindow(app); await sleep(4000);
    const lib = await libraryWindow(app);
    await lib.getByText("Todos los libros", { exact: true }).first().click();
    await sleep(1500);
    await lib.locator("img").first().click();
    const reader = await readerWindow(app);
    await sleep(7000);
    return reader;
}
// índice del primer párrafo visible y si un párrafo dado está en pantalla
async function view(app, idx) {
    return app.evaluate(async ({ webContents }, i) => {
        const w = webContents.getAllWebContents().find((x) => !x.isDestroyed() && x.getType() === "webview" && /\.xhtml/.test(x.getURL()));
        if (!w) return null;
        return w.executeJavaScript(`(() => {
            const ps = Array.from(document.querySelectorAll("p"));
            const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
            const on = (e) => { const r = e.getBoundingClientRect(); return r.right > 4 && r.left < vw - 4 && r.bottom > 0 && r.top < vh; };
            const first = ps.findIndex(on);
            return { href: location.pathname.split("/OEBPS/")[1], first, target: ${i ?? -1} >= 0 ? on(ps[${i ?? -1}]) : null,
                     fontSize: document.documentElement.style.getPropertyValue("--USER__fontSize") || "100%", pFont: getComputedStyle(ps[0]).fontSize };
        })()`);
    }, idx);
}
const resizeReader = (app, w, h) => app.evaluate(({ BrowserWindow }, [W, H]) => {
    const win = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes("index_reader"));
    win.unmaximize(); win.setSize(W, H);
}, [w, h]);

// --- Sesión 1: avanzar, luego cambiar letra y ventana
let app = await launch(profile);
let reader = await openBook(app);
await resizeReader(app, 1100, 800);
await sleep(2500);
await reader.locator("body").click({ position: { x: 5, y: 300 } }).catch(() => {});
for (let i = 0; i < 12; i++) { await reader.keyboard.press("ArrowRight"); await sleep(700); }
await sleep(1500);
const base = await view(app);
log("posición de lectura:", base);
const P = base.first; // el párrafo con el que empieza lo que se estaba leyendo

await reader.getByRole("button", { name: "Ajustes de lectura" }).first().click();
await sleep(1200);
log("pestañas Aa:", await reader.locator("[role=tab]").allInnerTexts());
if ((await reader.locator("[role=tab]").allInnerTexts()).some((t) => /desactivad/i.test(t))) {
    await reader.getByText("Personalizar el estilo del texto").first().click(); // solo si Texto está desactivado
}
await sleep(1200);
const tabsAa = reader.locator("[role=tab]");
for (let i = 0; i < await tabsAa.count(); i++) {
    if (/^\s*Texto/i.test(await tabsAa.nth(i).innerText())) { await tabsAa.nth(i).click(); break; }
}
await sleep(800);
for (let i = 0; i < 3; i++) { await reader.getByRole("button", { name: "Aumentar el tamaño del texto" }).first().click(); await sleep(900); }
await reader.keyboard.press("Escape");
await sleep(3500);
const afterFont = await view(app, P);
check("tras agrandar la letra el pasaje sigue en pantalla", afterFont.target === true && afterFont.fontSize !== base.fontSize, JSON.stringify(afterFont));

await resizeReader(app, 760, 820);
await sleep(4000);
const afterResize = await view(app, P);
check("tras achicar la ventana el pasaje sigue en pantalla", afterResize.target === true, JSON.stringify(afterResize));

// ocultar barra de progreso desde Aa → Disposición
await reader.getByRole("button", { name: "Ajustes de lectura" }).first().click();
await sleep(1200);
const tabs = reader.locator("[role=tab]");
for (let i = 0; i < await tabs.count(); i++) {
    const t = tabs.nth(i);
    if (/Disposici|Visualiz|Mostrar/i.test(await t.innerText())) { await t.click(); break; }
}
await sleep(800);
const cb = reader.getByText("Mostrar barra de progreso del libro").first();
check("casilla «Mostrar barra de progreso» visible en Aa", await cb.count() > 0);
if (await cb.count()) { await cb.click(); await sleep(1200); }
await reader.keyboard.press("Escape");
await sleep(1500);
const barHidden = await reader.evaluate(() => !document.querySelector("[class*=track_reading_wrapper]"));
check("la barra de progreso se oculta", barHidden);
await shot(app, "index_reader", path.join(OUT, "reanudar-sin-barra.png"));
await sleep(1500);
await app.close();

// --- Sesión 2: reabrir
app = await launch(profile);
reader = await openBook(app);
await sleep(2000);
const afterRestart = await view(app, P);
check("tras reiniciar reabre en el mismo pasaje", afterRestart.href === base.href && afterRestart.target === true, JSON.stringify(afterRestart));
const barStillHidden = await reader.evaluate(() => !document.querySelector("[class*=track_reading_wrapper]"));
check("la preferencia de ocultar la barra se recuerda", barStillHidden);
await shot(app, "index_reader", path.join(OUT, "reanudar-reabierto.png"));
await app.close();

fs.writeFileSync(path.join(OUT, "reanudar.json"), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
log(`${results.length - failed.length}/${results.length} comprobaciones OK`);
process.exit(failed.length ? 1 : 0);
