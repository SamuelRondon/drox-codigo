// Utilidades compartidas por las pruebas E2E de Drox (Playwright + Electron).
import { createRequire } from "node:module";
import * as path from "node:path";
import * as fs from "node:fs";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."); // app/drox
export const APP = path.resolve(ROOT, "..");
export const CORPUS = path.join(ROOT, "fixtures", "corpus");
export const OUT = path.join(ROOT, "tests", "out");
fs.mkdirSync(OUT, { recursive: true });

const require = createRequire(path.join(APP, "package.json"));
export const { _electron: electron } = require("playwright");
const ELECTRON = require("electron"); // ruta al ejecutable

export function freshProfile(name) {
    const dir = path.join(ROOT, "tests", "profiles", name);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    return dir;
}

export async function launch(profileDir, extraArgs = []) {
    const app = await electron.launch({
        executablePath: ELECTRON,
        args: [APP, ...extraArgs],
        cwd: APP,
        env: { ...process.env, DROX_PROFILE_DIR: profileDir, DEBUG: "" },
        timeout: 120000,
    });
    const userData = await app.evaluate(({ app }) => app.getPath("userData"));
    if (path.resolve(userData) !== path.resolve(profileDir)) {
        await app.close();
        throw new Error(`Perfil no aislado: ${userData}`);
    }
    return app;
}

export async function libraryWindow(app) {
    for (let i = 0; i < 120; i++) {
        for (const w of app.windows()) {
            const url = w.url();
            if (url.includes("index_library")) return w;
        }
        await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error("No apareció la ventana de biblioteca");
}

export async function readerWindow(app, timeoutMs = 60000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
        for (const w of app.windows()) {
            if (w.url().includes("index_reader")) return w;
        }
        await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error("No apareció la ventana del lector");
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function log(...a) {
    console.log(new Date().toISOString().slice(11, 19), ...a);
}

// Captura una ventana desde el proceso principal (más fiable que page.screenshot en Electron).
export async function shot(app, urlPart, file) {
    const b64 = await app.evaluate(async ({ BrowserWindow }, part) => {
        const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes(part));
        if (!w) return null;
        const img = await w.webContents.capturePage();
        return img.toPNG().toString("base64");
    }, urlPart);
    if (!b64) throw new Error("ventana no encontrada para captura: " + urlPart);
    const fsm = await import("node:fs");
    fsm.writeFileSync(file, Buffer.from(b64, "base64"));
    return file;
}
