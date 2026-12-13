// Hito 1 — paleta inicial y cambio persistente de paleta por la interfaz de Ajustes.
import * as path from "node:path";
import * as fs from "node:fs";
import { launch, libraryWindow, freshProfile, OUT, sleep, log, shot } from "./lib.mjs";

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); log(ok ? "✅" : "❌", name, detail); };
const profile = freshProfile("hito1-tema");

const bodyTheme = (lib) => lib.evaluate(() => ({
    theme: document.body.getAttribute("data-theme"),
    bg: getComputedStyle(document.body).backgroundColor,
    font: getComputedStyle(document.body).fontFamily,
}));

let app = await launch(profile);
let lib = await libraryWindow(app);
await sleep(3000);
let t = await bodyTheme(lib);
log("inicial", t);
check("paleta inicial = Papel y bosque (light)", t.theme === "light" && t.bg === "rgb(247, 244, 238)", JSON.stringify(t));
check("fuente de interfaz Inter", /Inter/.test(t.font), t.font);
const fontsOk = await lib.evaluate(async () => { await document.fonts.ready; return document.fonts.check("16px Inter") && document.fonts.check("16px Lora"); });
check("Inter y Lora cargadas localmente", fontsOk);

// Ajustes → Aspecto visual → Paleta → Papel y ciruela
await lib.getByText("Opciones de configuración").first().click();
await sleep(1500);
await lib.getByText("Aspecto visual").first().click();
await sleep(1000);
await shot(app, "index_library", path.join(OUT, "hito1-tema-ajustes.png"));
const combo = lib.getByRole("combobox").first();
await combo.focus();
await lib.keyboard.press("Alt+ArrowDown"); // abrir con teclado (react-aria ComboBox)
await sleep(800);
if (!(await lib.getByRole("option").count())) { await lib.keyboard.press("ArrowDown"); await sleep(800); }
const opts = await lib.getByRole("option").allInnerTexts();
log("opciones", opts);
check("tres paletas + sistema en el selector", ["Papel y bosque", "Tinta nocturna", "Papel y ciruela"].every((o) => opts.includes(o)), opts.join(" | "));
await lib.getByRole("option", { name: "Papel y ciruela" }).click();
await sleep(1200);
t = await bodyTheme(lib);
check("cambio inmediato a ciruela", t.theme === "plum", JSON.stringify(t));
await lib.keyboard.press("Escape");
await sleep(800);
await shot(app, "index_library", path.join(OUT, "hito1-tema-ciruela.png"));
await app.close();

const st = JSON.parse(fs.readFileSync(path.join(profile, "config-data-json", "state.json"), "utf8"));
check("paleta persistida en state.json", st.theme?.name === "plum", JSON.stringify(st.theme));

app = await launch(profile);
lib = await libraryWindow(app);
await sleep(3000);
t = await bodyTheme(lib);
check("paleta restaurada tras reinicio", t.theme === "plum", JSON.stringify(t));
await app.close();

fs.writeFileSync(path.join(OUT, "hito1-tema.json"), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
log(`${results.length - failed.length}/${results.length} comprobaciones OK`);
process.exit(failed.length ? 1 : 0);
