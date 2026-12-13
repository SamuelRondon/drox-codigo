// Capturas reales de Drox móvil a 2x (390x844 CSS) para la web de descargas.
// Uso (desde drox/app): node ../web/herramientas/capturas.mjs   (con drox-movil sirviendo en :8801)
import { createRequire } from "node:module";
import * as path from "node:path";
import * as fs from "node:fs";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(here, "..", "..", "app");
const OUT = path.resolve(here, "..", "img");
fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(path.join(APP, "package.json"));
const { _electron } = require("playwright");

const main = path.join(here, "capturas-main.cjs");
fs.writeFileSync(main, `
const { app, BrowserWindow, ipcMain } = require("electron");
app.setPath("userData", require("path").join(require("os").tmpdir(), "drox-capturas-" + Date.now()));
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 390, height: 844, useContentSize: true, show: true, webPreferences: { zoomFactor: 2 } });
  w.setContentSize(780, 1688);
  w.loadURL("http://localhost:8801/dist/index.html");
});
`);
const el = await _electron.launch({ executablePath: require("electron"), args: [main] });
const page = await el.firstWindow();
await page.waitForLoadState("domcontentloaded");
await page.waitForTimeout(1500);
const shot = async (name) => {
    const b64 = await el.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString("base64"));
    fs.writeFileSync(path.join(OUT, name), Buffer.from(b64, "base64"));
    console.log("captura", name);
};
await page.evaluate(async () => {
    const files = [];
    for (let i = 1; i <= 6; i++) { const r = await fetch(`/prueba/demo/0${i}-demo.epub`); files.push(new File([await r.blob()], `0${i}.epub`)); }
    await window.Drox.importFiles(files);
    for (let i = 0; i < 60 && (await window.Drox.DB.all("books")).length < 6; i++) await new Promise((r) => setTimeout(r, 250));
    const all = await window.Drox.DB.all("books");
    const set = async (t, p, last, fin) => { const b = all.find((x) => x.title === t); b.progress = p; b.lastRead = last; b.finished = !!fin; b.pos = { si: 1, frac: 0.3 }; await window.Drox.DB.put("books", b); };
    await set("El faro de la niebla", 0.42, Date.now());
    await set("Las horas del puerto", 0.71, Date.now() - 60000);
    await set("El cuaderno azul", 1, Date.now() - 120000, true);
    document.getElementById("toast").hidden = true;
    window.Drox.showTab("home");
    await window.Drox.renderLibrary();
});
await page.waitForFunction(async () => (await window.Drox.DB.all("books")).length >= 6 && document.querySelectorAll("#homeBody .resume").length >= 2, null, { timeout: 30000, polling: 300 }).catch(() => {});
await page.waitForTimeout(800);
await page.evaluate(() => { document.getElementById("toast").hidden = true; });
await shot("movil-inicio.png");
await page.evaluate(() => window.Drox.showTab("books"));
await page.waitForTimeout(900);
await shot("movil-biblioteca.png");
await page.evaluate(async () => {
    const b = (await window.Drox.DB.all("books")).find((x) => x.title === "El faro de la niebla");
    b.pos = { si: 0, frac: 0 }; await window.Drox.DB.put("books", b);
    await window.Drox.openBook(b.id);
});
await page.waitForTimeout(1500);
await shot("movil-lector.png");
await page.evaluate(() => document.getElementById("bAa").click());
await page.waitForTimeout(800);
await shot("movil-ajustes-lectura.png");
await page.evaluate(() => { document.getElementById("scrim").click(); document.getElementById("bBack").click(); });
await page.waitForTimeout(600);
await page.evaluate(() => { window.Drox.showTab("home"); document.getElementById("toast").hidden = true; });
await page.waitForTimeout(1200);
await shot("movil-inicio.png");
await el.close();
fs.rmSync(main, { force: true });
