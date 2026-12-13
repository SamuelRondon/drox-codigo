// Drox — voces naturales sin conexión con Piper (https://github.com/rhasspy/piper).
//
// El visor del libro NO ejecuta nada: pide audio por IPC y este servicio, en el proceso principal,
// lo sintetiza con piper.exe y devuelve un WAV. Se valida remitente, voz y tamaño del texto.
// Los procesos de Piper se mantienen cargados (el modelo tarda ~0,6 s en abrir) y se cierran tras un rato inactivos.

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { app, ipcMain, IpcMainInvokeEvent } from "electron";
import debug_ from "debug";

const debug = debug_("readium-desktop:main:piper");

export const CH_VOICES = "drox:tts:voices";
export const CH_SYNTH = "drox:tts:synth";

interface IVoice { id: string; lang: string; name: string; model: string; }

const CATALOG: IVoice[] = [
    { id: "es_MX-claude-high", lang: "es-MX", name: "Drox · Voz mexicana (natural)", model: "es_MX-claude-high.onnx" },
    { id: "en_US-ljspeech-medium", lang: "en-US", name: "Drox · English voice (natural)", model: "en_US-ljspeech-medium.onnx" },
];

const MAX_TEXT = 4000;
const IDLE_MS = 90_000;
const MAX_PROCS = 3;

function baseDir(): string | undefined {
    const candidates = [
        path.join(path.dirname(process.execPath), "voces"), // instalado
        path.resolve(app.getAppPath(), "..", "voces", "paquete"), // desarrollo: Androx/drox/voces/paquete
    ];
    return candidates.find((d) => fs.existsSync(path.join(d, "piper", "piper.exe")));
}

function availableVoices(): IVoice[] {
    const b = baseDir();
    if (!b) return [];
    return CATALOG.filter((v) => fs.existsSync(path.join(b, "modelos", v.model)));
}

class PiperProc {
    private proc: ChildProcessWithoutNullStreams | undefined;
    private pending: Array<{ resolve: (p: string) => void; reject: (e: Error) => void }> = [];
    private buf = "";
    private idle: NodeJS.Timeout | undefined;
    private chain: Promise<unknown> = Promise.resolve();
    lastUsed = Date.now();
    readonly outDir: string;

    constructor(readonly voice: IVoice, readonly lengthScale: number, private base: string) {
        this.outDir = fs.mkdtempSync(path.join(os.tmpdir(), "drox-tts-"));
    }

    private start() {
        const exe = path.join(this.base, "piper", "piper.exe");
        const model = path.join(this.base, "modelos", this.voice.model);
        this.proc = spawn(exe, ["--model", model, "--json-input", "--output_dir", this.outDir,
            "--length_scale", String(this.lengthScale), "--sentence_silence", "0.12"],
            { cwd: path.join(this.base, "piper"), windowsHide: true });
        this.proc.stdout.setEncoding("utf8");
        this.proc.stdout.on("data", (d: string) => {
            this.buf += d;
            let i: number;
            while ((i = this.buf.indexOf("\n")) >= 0) {
                const line = this.buf.slice(0, i).trim();
                this.buf = this.buf.slice(i + 1);
                if (line.toLowerCase().endsWith(".wav")) {
                    this.pending.shift()?.resolve(line);
                }
            }
        });
        this.proc.stderr.on("data", () => { /* el registro de Piper no se guarda (puede contener texto del libro) */ });
        const fail = (e: Error) => { this.pending.splice(0).forEach((p) => p.reject(e)); this.proc = undefined; };
        this.proc.on("error", fail);
        this.proc.on("exit", () => fail(new Error("piper terminó")));
    }

    synth(text: string): Promise<Buffer> {
        const run = async () => {
            if (!this.proc) this.start();
            this.lastUsed = Date.now();
            const file = await new Promise<string>((resolve, reject) => {
                this.pending.push({ resolve, reject });
                this.proc!.stdin.write(JSON.stringify({ text }) + "\n");
            });
            // solo se acepta un WAV dentro de la carpeta temporal propia
            if (path.dirname(path.resolve(file)) !== path.resolve(this.outDir)) throw new Error("ruta inesperada");
            const data = fs.readFileSync(file);
            fs.rmSync(file, { force: true });
            this.arm();
            return data;
        };
        const p = this.chain.then(run, run);
        this.chain = p.catch((): void => undefined);
        return p;
    }

    private arm() {
        if (this.idle) clearTimeout(this.idle);
        this.idle = setTimeout(() => this.close(), IDLE_MS);
    }

    close() {
        if (this.idle) clearTimeout(this.idle);
        try { this.proc?.stdin.end(); this.proc?.kill(); } catch { /* ya cerrado */ }
        this.proc = undefined;
        try { fs.rmSync(this.outDir, { recursive: true, force: true }); } catch { /* */ }
    }
}

const procs = new Map<string, PiperProc>();

function procFor(voice: IVoice, rate: number, base: string): PiperProc {
    // velocidad: se pide a Piper (length_scale = 1/rate, redondeado a 0,1) para no alterar el tono
    const r = Math.min(2, Math.max(0.5, Math.round((rate || 1) * 10) / 10));
    const ls = Math.round((1 / r) * 100) / 100;
    const key = `${voice.id}|${ls}`;
    let p = procs.get(key);
    if (!p) {
        if (procs.size >= MAX_PROCS) {
            const oldest = [...procs.entries()].sort((a, b) => a[1].lastUsed - b[1].lastUsed)[0];
            oldest[1].close();
            procs.delete(oldest[0]);
        }
        p = new PiperProc(voice, ls, base);
        procs.set(key, p);
    }
    return p;
}

// Solo el visor de libros (webview con el protocolo propio de publicaciones) puede pedir voz.
function senderAllowed(e: IpcMainInvokeEvent): boolean {
    try {
        return e.sender.getType() === "webview" && /^httpsr2:/i.test(e.senderFrame?.url || e.sender.getURL());
    } catch {
        return false;
    }
}

export function initPiper() {
    ipcMain.handle(CH_VOICES, (e) => {
        if (!senderAllowed(e)) return [];
        return availableVoices().map(({ id, lang, name }) => ({ id, lang, name }));
    });

    ipcMain.handle(CH_SYNTH, async (e, req: { voiceId?: unknown; text?: unknown; rate?: unknown }) => {
        if (!senderAllowed(e)) throw new Error("remitente no permitido");
        const base = baseDir();
        const voice = availableVoices().find((v) => v.id === req?.voiceId);
        if (!base || !voice) throw new Error("voz no disponible");
        if (typeof req.text !== "string" || !req.text.trim() || req.text.length > MAX_TEXT) throw new Error("texto no válido");
        const rate = typeof req.rate === "number" ? req.rate : 1;
        const wav = await procFor(voice, rate, base).synth(req.text.replace(/[\r\n]+/g, " "));
        debug("sintetizado %d bytes", wav.length); // nunca se registra el texto
        return new Uint8Array(wav.buffer, wav.byteOffset, wav.byteLength);
    });

    app.on("before-quit", () => { procs.forEach((p) => p.close()); procs.clear(); });
}
