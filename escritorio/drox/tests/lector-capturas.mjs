// Capturas y comprobaciones del lector propio de Drox (hito 2).
import * as path from "node:path";
import * as fs from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { launch, libraryWindow, readerWindow, freshProfile, CORPUS, APP, OUT, sleep, log, shot } from "./lib.mjs";

const results = [];
const check = (n, ok, d = "") => { results.push({ n, ok, d }); log(ok ? "✅" : "❌", n, d); };
const profile = freshProfile("lector");
const require = createRequire(path.join(APP, "package.json"));
spawnSync(require("electron"), [APP, "import", path.join(CORPUS, "01-faro-epub3.epub")], { env: { ...process.env, DROX_PROFILE_DIR: profile } });

const app = await launch(profile);
await libraryWindow(app); await sleep(4000);
const lib = await libraryWindow(app);
await lib.getByText("Todos los libros", { exact: true }).first().click();
await sleep(1500);
await lib.locator("img").first().click();
const reader = await readerWindow(app);
await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes("index_reader"));
    w.unmaximize(); w.setSize(1280, 820);
});
await sleep(7000);

const pageBg = await app.evaluate(async ({ webContents }) => {
    const w = webContents.getAllWebContents().find((x) => !x.isDestroyed() && x.getType() === "webview" && /\.xhtml/.test(x.getURL()));
    return w ? w.executeJavaScript("getComputedStyle(document.documentElement).backgroundColor + ' | ' + getComputedStyle(document.body).color") : null;
});
check("página color Papel por defecto (#FBF8F1 / #292B25)", /251, 248, 241/.test(pageBg || "") && /41, 43, 37/.test(pageBg || ""), pageBg);

const labels = await reader.evaluate(() => Array.from(document.querySelectorAll("[data-drox-label]")).map((e) => e.getAttribute("data-drox-label")));
check("botones con nombre en la barra superior", ["Biblioteca", "Índice", "Buscar", "Marcador", "Ajustes"].every((l) => labels.includes(l)), labels.join(", "));

await reader.locator("body").click({ position: { x: 5, y: 400 } }).catch(() => {});
await reader.keyboard.press("ArrowRight");
await sleep(2500);
const info = await reader.evaluate(() => document.querySelector(".drox_footer_info")?.textContent || "");
check("línea inferior con capítulo, pantalla y %", /I\. La torre|II\. El cuaderno/.test(info) && /pantalla \d+ de \d+/.test(info) && /% del libro/.test(info), info);
await shot(app, "index_reader", path.join(OUT, "lector-papel.png"));

await reader.getByRole("button", { name: "Ajustes de lectura" }).first().click();
await sleep(1500);
const tabs = await reader.locator("[role=tab]").allInnerTexts();
check("pestañas Texto y Espaciado activas sin «Personalizar»", !tabs.some((t) => /desactivad/i.test(t)), tabs.map((t) => t.replace(/\n/g, " ")).join(" | "));
const themeNames = await reader.locator("[role=radiogroup] [role=radio], [role=radio]").allInnerTexts().catch(() => []);
log("temas:", themeNames.slice(0, 8).join(" | "));
await shot(app, "index_reader", path.join(OUT, "lector-aa.png"));
await reader.getByText("Noche", { exact: true }).first().click();
await sleep(2500);
await reader.keyboard.press("Escape");
await sleep(1500);
await shot(app, "index_reader", path.join(OUT, "lector-noche.png"));
await app.close();

fs.writeFileSync(path.join(OUT, "lector.json"), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
log(`${results.length - failed.length}/${results.length} comprobaciones OK`);
process.exit(failed.length ? 1 : 0);
