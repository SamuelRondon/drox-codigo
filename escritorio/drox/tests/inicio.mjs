import * as path from "node:path";
import { launch, libraryWindow, ROOT, OUT, sleep, shot, log } from "./lib.mjs";
const app = await launch(path.join(ROOT, "tests", "profiles", process.argv[2] || "spike0"));
const lib = await libraryWindow(app);
await sleep(3500);
await shot(app, "index_library", path.join(OUT, "cap-inicio-continuar.png"));
const txt = await lib.locator("main").first().innerText();
log("continuar visible:", /Continuar|Seguir|Reanudar/i.test(txt), txt.slice(0, 200).replace(/\n+/g, " | "));
await app.close();
