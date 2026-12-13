// Comprueba la carpeta de datos por defecto (sin DROX_PROFILE_DIR) y que no es la de Thorium.
import { createRequire } from "node:module";
import * as path from "node:path";
import { APP } from "./lib.mjs";
const require = createRequire(path.join(APP, "package.json"));
const { _electron } = require("playwright");
const env = { ...process.env }; delete env.DROX_PROFILE_DIR;
const app = await _electron.launch({ executablePath: require("electron"), args: [APP], cwd: APP, env });
const info = await app.evaluate(({ app }) => ({ userData: app.getPath("userData"), name: app.getName() }));
console.log(JSON.stringify(info));
await app.close();
process.exit(path.basename(info.userData) === "Drox" &&!/thorium|edrlab/i.test(info.userData) ? 0 : 1);
