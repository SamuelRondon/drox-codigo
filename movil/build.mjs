// Arma dist/: index.html (todo en uno), manifest, service worker e iconos.
// Uso: node build.mjs      (requiere Python con Pillow solo para generar los iconos)
import * as fs from "node:fs";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => path.join(root, "src", f);
const dist = (f) => path.join(root, "dist", f);
fs.mkdirSync(path.join(root, "dist"), { recursive: true });

// iconos (la carita con gafas, ya aprobada) a 64, 192 y 512 px
const logo = path.resolve(root, "..", "app", "drox", "logo", "drox-logo-1024.png");
const py = `
from PIL import Image
im = Image.open(r"${logo}").convert("RGBA")
for s in (64, 180, 192, 512):
    im.resize((s, s), Image.LANCZOS).save(r"${dist("icon-" + "%d")}.png".replace("%d", str(s)))
`;
const r = spawnSync("python", ["-c", py], { encoding: "utf8" });
if (r.status !== 0) { console.error(r.stderr); process.exit(1); }

const b64 = (p) => fs.readFileSync(p).toString("base64");
let html = fs.readFileSync(src("index.template.html"), "utf8");
const APP_VERSION = "1.5";
html = html.split("{{VERSION}}").join(APP_VERSION);
const rep = {
    "{{ICON64}}": b64(dist("icon-64.png")),
    "{{LORA500}}": b64(src("lora-500.woff2")),
    "{{INTER400}}": b64(src("inter-400.woff2")),
    "{{INTER600}}": b64(src("inter-600.woff2")),
};
for (const [k, v] of Object.entries(rep)) html = html.split(k).join(v);
// JSZip se inserta al final (contiene "{{" en su código) y sin cerrar la etiqueta script por accidente
const jszip = fs.readFileSync(src("jszip.min.js"), "utf8").replace(/<\/script/gi, "<\\/script");
html = html.replace("{{JSZIP}}", () => jszip);
fs.writeFileSync(dist("index.html"), html);

fs.writeFileSync(dist("manifest.webmanifest"), JSON.stringify({
    name: "Drox — El lugar donde quieres leer", short_name: "Drox", lang: "es", start_url: "./index.html", scope: "./",
    display: "standalone", background_color: "#F7F4EE", theme_color: "#F7F4EE",
    icons: [{ src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" }, { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }],
}, null, 2));

// la versión cambia solo si cambia la app: así el celular recibe las actualizaciones
const { createHash } = await import("node:crypto");
const version = createHash("sha256").update(html).digest("hex").slice(0, 12);
fs.writeFileSync(dist("sw.js"), `// Drox móvil — funciona sin internet una vez abierto por HTTPS
const C = "drox-movil-${version}";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];
// cache: "reload" pide los archivos al servidor y no a la memoria del navegador (GitHub Pages la guarda 10 minutos)
self.addEventListener("install", (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("drox-movil-") && k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => { if (e.request.method !== "GET" || !e.request.url.startsWith(self.location.origin)) return; e.respondWith(caches.open(C).then((c) => c.match(e.request, { ignoreSearch: true })).then((m) => m || fetch(e.request))); });
`);
console.log("OK", fs.statSync(dist("index.html")).size, "bytes");
