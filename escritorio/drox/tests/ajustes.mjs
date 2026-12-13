// Ajustes: solo quedan las pestañas y secciones útiles para un lector.
import * as path from "node:path";
import { launch, libraryWindow, freshProfile, OUT, sleep, log, shot } from "./lib.mjs";
const app = await launch(freshProfile("ajustes"));
await libraryWindow(app); await sleep(4000);
const lib = await libraryWindow(app);
await lib.getByText("Opciones de configuración").first().click();
await sleep(1500);
const tabs = await lib.locator("[role=tab]").allInnerTexts();
const txt = await lib.locator("[role=dialog]").first().innerText();
await shot(app, "index_library", path.join(OUT, "ajustes-general.png"));
await app.close();
const fuera = ["Perfiles", "Espacio de almacenamiento", "ordenador compartido", "bibliotecas francesas", "plantilla"];
const quedan = fuera.filter((t) => (tabs.join("|") + txt).toLowerCase().includes(t.toLowerCase()));
log("pestañas:", tabs.map((t) => t.trim()).join(" | "));
log(quedan.length ? "❌ siguen visibles: " + quedan.join(", ") : "✅ opciones sobrantes fuera");
process.exit(quedan.length ? 1 : 0);
