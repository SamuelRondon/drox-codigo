// Hito 0 — spike: abrir un EPUB importado, cambiar de capítulo, cerrar y comprobar restauración.
// Requiere un perfil donde ya se importó 01-faro-epub3.epub (ver PROGRESS.md).
import * as path from "node:path";
import * as fs from "node:fs";
import { launch, libraryWindow, readerWindow, OUT, ROOT, sleep, log, shot } from "./lib.mjs";

const profile = path.join(ROOT, "tests", "profiles", process.argv[2] || "spike0");
const TITLE = "El faro de la niebla";

async function openBook(app) {
    const lib = await libraryWindow(app);
    await lib.waitForLoadState("domcontentloaded");
    await lib.getByText("Todos los libros", { exact: true }).first().click();
    await sleep(1500);
    const card = lib.locator(`img[alt*="${TITLE}"], [title*="${TITLE}"], [aria-label*="${TITLE}"]`).first();
    if (await card.count()) await card.click();
    else await lib.getByText(TITLE).first().click();
    const reader = await readerWindow(app);
    await reader.waitForLoadState("domcontentloaded");
    await sleep(6000);
    return reader;
}

async function readerInfo(reader) {
    return reader.evaluate(() => {
        const wv = document.querySelector("webview");
        const footer = document.querySelector("footer, [class*='footer']");
        return {
            webviewSrc: wv ? wv.getAttribute("src") : null,
            footer: footer ? footer.innerText.replace(/\s+/g, " ").slice(0, 200) : null,
            title: document.title,
        };
    });
}

function persistedLocator() {
    const dir = path.join(profile, "config-data-json", "publication");
    const out = {};
    if (!fs.existsSync(dir)) return out;
    for (const f of fs.readdirSync(dir)) {
        try {
            const j = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
            const loc = j?.locator || j?.reader?.locator || j;
            out[f] = JSON.stringify(loc).slice(0, 400);
        } catch (e) { out[f] = "ilegible: " + e.message; }
    }
    return out;
}

// --- Sesión 1
let app = await launch(profile);
let reader = await openBook(app);
log("S1 abierto", await readerInfo(reader));
await shot(app, "index_reader", path.join(OUT, "spike0-1-abierto.png"));

// siguiente capítulo dos veces (Ctrl+Shift+Alt+→ en Windows)
for (let i = 0; i < 2; i++) {
    await reader.keyboard.press("Control+Shift+Alt+ArrowRight");
    await sleep(2500);
}
// y una página más
await reader.keyboard.press("ArrowRight");
await sleep(2500);
const before = await readerInfo(reader);
log("S1 tras navegar", before);
await shot(app, "index_reader", path.join(OUT, "spike0-2-navegado.png"));
await sleep(2000); // dejar que el debounce persista
await app.close();
log("Persistido tras cierre:", persistedLocator());

// --- Sesión 2
app = await launch(profile);
reader = await openBook(app);
const after = await readerInfo(reader);
log("S2 reabierto", after);
await shot(app, "index_reader", path.join(OUT, "spike0-3-restaurado.png"));
await app.close();

const same = before.webviewSrc && after.webviewSrc && before.webviewSrc.split("?")[0] === after.webviewSrc.split("?")[0];
log(same ? "RESULTADO: restaura el mismo recurso" : "RESULTADO: NO coincide el recurso", before.webviewSrc, "=>", after.webviewSrc);
process.exit(same ? 0 : 1);
