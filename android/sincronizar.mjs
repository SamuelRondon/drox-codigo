// Construye la app móvil y la copia dentro del proyecto Android (sin service worker: ya va dentro del APK)
import * as fs from "node:fs"; import * as path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const root = path.dirname(fileURLToPath(import.meta.url)), movil = path.join(root, "..", "movil");
let r = spawnSync("node", ["build.mjs"], { cwd: movil, stdio: "inherit" }); if (r.status) process.exit(r.status);
fs.rmSync(path.join(root, "www"), { recursive: true, force: true }); fs.mkdirSync(path.join(root, "www"));
let html = fs.readFileSync(path.join(movil, "dist", "index.html"), "utf8");
html = html.replace(/<link rel="manifest"[^>]*>/, "");
fs.writeFileSync(path.join(root, "www", "index.html"), html);
r = spawnSync("npx", ["cap", "sync", "android"], { cwd: root, stdio: "inherit", shell: true }); process.exit(r.status || 0);
