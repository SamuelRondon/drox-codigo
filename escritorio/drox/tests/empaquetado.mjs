// Prueba de la app EMPAQUETADA (release/win-unpacked/Drox.exe) con perfil aislado.
// La versión empaquetada rechaza --inspect y --remote-*: se prueba como usuario real
// (abrir un EPUB), leyendo títulos de ventana, capturándolas y comprobando el perfil.
import { spawn, spawnSync } from "node:child_process";
import * as path from "node:path";
import * as fs from "node:fs";
import { APP, CORPUS, OUT, freshProfile, sleep, log } from "./lib.mjs";

const EXE = process.argv[2] || path.join(APP, "release", "win-unpacked", "Drox.exe");
const results = [];
const check = (n, ok, d = "") => { results.push({ n, ok, d }); log(ok ? "✅" : "❌", n, d); };

check("existe el ejecutable", fs.existsSync(EXE), EXE);
const profile = freshProfile("empaquetado");
const env = { ...process.env, DROX_PROFILE_DIR: profile };
const book = path.join(CORPUS, "01-faro-epub3.epub");

// 1) importación por CLI del ejecutable empaquetado
const imp = spawnSync(EXE, ["import", book], { env, encoding: "utf8", timeout: 120000 });
log("CLI:", (imp.stdout || "").trim());
check("importación CLI en perfil aislado",
    fs.existsSync(path.join(profile, "publications")) && fs.readdirSync(path.join(profile, "publications")).length === 1);

// 2) abrir el EPUB como lo haría un doble clic
const proc = spawn(EXE, [book], { env, stdio: "ignore" });
await sleep(15000);
const alive = spawnSync("tasklist", ["/FI", `PID eq ${proc.pid}`], { encoding: "latin1" }).stdout.includes(String(proc.pid));
check("la app empaquetada arranca y sigue abierta", alive);

const ps = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
    path.join(APP, "drox", "tests", "captura-ventana.ps1"), "-ProcessId", String(proc.pid), "-OutDir", OUT], { encoding: "utf8" });
const lines = (ps.stdout || "").split("\n").map((l) => l.trim());
const wins = lines.filter((l) => l.startsWith("VENTANA|")).map((l) => l.split("|"));
log("ventanas:", wins.map((w) => w[1]), (ps.stderr || "").slice(0, 200));
check("ventana de biblioteca «Drox»", wins.some((w) => w[1] === "Drox"));
check("ventana del lector «Drox - El faro de la niebla»", wins.some((w) => w[1] === "Drox - El faro de la niebla"));
check("ningún título menciona Thorium", !wins.some((w) => /thorium/i.test(w[1])));

const pubDir = path.join(profile, "config-data-json", "publication");
let loc = "";
for (let i = 0; i < 10 && !loc; i++) {
    if (fs.existsSync(pubDir)) {
        for (const d of fs.readdirSync(pubDir)) {
            const f = path.join(pubDir, d, "locator.json");
            if (fs.existsSync(f)) loc = fs.readFileSync(f, "utf8");
        }
    }
    if (!loc) await sleep(1000);
}
check("el lector guardó una posición del libro", loc.includes("\"href\":\"OEBPS/cap1.xhtml\""), loc.slice(0, 120));
spawnSync("taskkill", ["/F", "/T", "/PID", String(proc.pid)]);

fs.writeFileSync(path.join(OUT, "empaquetado.json"), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
log(`${results.length - failed.length}/${results.length} comprobaciones OK`);
process.exit(failed.length ? 1 : 0);
