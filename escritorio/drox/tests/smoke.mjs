// Arranque mínimo: abre Drox con un perfil aislado y captura la biblioteca.
import * as path from "node:path";
import { launch, libraryWindow, freshProfile, OUT, sleep, log, shot } from "./lib.mjs";

const profile = freshProfile(process.argv[2] || "smoke");
const app = await launch(profile);
log("userData", await app.evaluate(({ app }) => app.getPath("userData")));
const lib = await libraryWindow(app);
await lib.waitForLoadState("domcontentloaded");
await sleep(4000);
await shot(app, "index_library", path.join(OUT, "smoke-library.png"));
log("title", await lib.title());
log("text", (await lib.locator("body").innerText()).slice(0, 600).replace(/\n+/g, " | "));
await app.close();
