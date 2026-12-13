// Drox — reemplazo de window.speechSynthesis dentro del visor del libro (mundo aislado del preload).
//
// Las voces «Drox · …» se sintetizan con Piper en el proceso principal (IPC) y se reproducen con WebAudio.
// Para el lector se comportan como voces del sistema: getVoices(), speak(), cancel(), eventos start / boundary / end.
// Las demás voces (Windows) se delegan sin cambios al motor nativo.
//
// No importa nada de la aplicación: el canal IPC se repite aquí como constante (ver piperService.ts).

import { ipcRenderer } from "electron";

const CH_VOICES = "drox:tts:voices";
const CH_SYNTH = "drox:tts:synth";
const URI_PREFIX = "drox-piper:";

interface IPiperVoiceInfo { id: string; lang: string; name: string; }

export function installDroxSpeech(win: any) {
    const native: SpeechSynthesis | undefined = win.speechSynthesis;
    if (!native || win.__droxSpeechInstalled) {
        return;
    }
    win.__droxSpeechInstalled = true;

    let piperVoices: SpeechSynthesisVoice[] = [];
    const loadVoices = () => ipcRenderer.invoke(CH_VOICES).then((list: IPiperVoiceInfo[]) => {
        piperVoices = (list || []).map((v) => ({
            default: false, lang: v.lang, localService: true, name: v.name, voiceURI: URI_PREFIX + v.id,
        } as SpeechSynthesisVoice));
    }).catch(() => { /* sin voces de Drox: se usan las del sistema */ });
    void loadVoices();

    let ctx: AudioContext | undefined;
    let current: { u: SpeechSynthesisUtterance; cancelled: boolean; src?: AudioBufferSourceNode; timer?: any } | undefined;
    let paused = false;

    const ev = (u: SpeechSynthesisUtterance, type: string, extra: any = {}) =>
        ({ type, utterance: u, name: "", charIndex: 0, charLength: 0, elapsedTime: 0, ...extra });

    const stopCurrent = () => {
        if (!current) { return; }
        current.cancelled = true;
        if (current.timer) { clearInterval(current.timer); }
        try { if (current.src) { current.src.onended = null; current.src.stop(); } } catch { /* ya detenido */ }
        current = undefined;
        paused = false;
    };

    const piperSpeak = (u: SpeechSynthesisUtterance) => {
        stopCurrent();
        const job: NonNullable<typeof current> = { u, cancelled: false };
        current = job;
        const finish = (error?: unknown) => {
            if (current !== job) { return; }
            if (job.timer) { clearInterval(job.timer); }
            current = undefined;
            if (error) { u.onerror?.(ev(u, "error", { error: "synthesis-failed" }) as any); }
            u.onend?.(ev(u, "end") as any);
        };
        const text = u.text;
        ipcRenderer.invoke(CH_SYNTH, { voiceId: (u.voice as SpeechSynthesisVoice).voiceURI.slice(URI_PREFIX.length), text, rate: u.rate || 1 })
            .then(async (bytes: Uint8Array) => {
                if (job.cancelled) { return; }
                ctx = ctx || new win.AudioContext();
                const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
                const buffer = await ctx!.decodeAudioData(ab);
                if (job.cancelled) { return; }
                const src = ctx!.createBufferSource();
                src.buffer = buffer;
                src.connect(ctx!.destination);
                job.src = src;
                src.onended = () => { if (!job.cancelled) { finish(); } };
                const t0 = ctx!.currentTime;
                src.start();
                u.onstart?.(ev(u, "start") as any);

                // resaltado palabra a palabra: se reparte el tiempo en proporción a la posición en el texto
                const words: Array<{ i: number; len: number }> = [];
                const re = /\S+/g;
                let m: RegExpExecArray | null;
                while ((m = re.exec(text))) { words.push({ i: m.index, len: m[0].length }); }
                let next = 0;
                job.timer = setInterval(() => {
                    const t = ctx!.currentTime - t0;
                    const frac = Math.min(1, t / buffer.duration);
                    while (next < words.length && words[next].i / Math.max(1, text.length) <= frac) {
                        u.onboundary?.(ev(u, "boundary", { name: "word", charIndex: words[next].i, charLength: words[next].len, elapsedTime: t * 1000 }) as any);
                        next++;
                    }
                }, 40);
            })
            .catch((e: unknown) => finish(e || new Error("error")));
    };

    const overrides: any = {
        getVoices: () => [...piperVoices, ...native.getVoices()], // las de Drox primero: ganan a las del sistema
        speak: (u: SpeechSynthesisUtterance) => {
            if (u?.voice && typeof u.voice.voiceURI === "string" && u.voice.voiceURI.startsWith(URI_PREFIX)) {
                piperSpeak(u);
            } else {
                stopCurrent();
                native.speak(u);
            }
        },
        cancel: () => { stopCurrent(); native.cancel(); },
        pause: () => { if (current) { paused = true; void ctx?.suspend(); } else { native.pause(); } },
        resume: () => { if (current && paused) { paused = false; void ctx?.resume(); } else { native.resume(); } },
    };
    const getters: any = {
        speaking: () => !!current || native.speaking,
        pending: () => native.pending,
        paused: () => (current ? paused : native.paused),
    };

    // El navegador solo admite voces reales en utterance.voice: se extiende la clase para aceptar las de Drox.
    const NativeUtterance = win.SpeechSynthesisUtterance;
    if (NativeUtterance) {
        class DroxUtterance extends NativeUtterance {
            private _droxVoice: any = null;
            get voice(): any { return this._droxVoice ?? super.voice; }
            set voice(v: any) {
                if (v && typeof v.voiceURI === "string" && v.voiceURI.startsWith(URI_PREFIX)) {
                    this._droxVoice = v;
                } else {
                    this._droxVoice = null;
                    super.voice = v;
                }
            }
        }
        try {
            Object.defineProperty(win, "SpeechSynthesisUtterance", { value: DroxUtterance, configurable: true, writable: true });
        } catch {
            // sin esto las voces de Drox no se podrán elegir; queda el motor del sistema
        }
    }

    const proxy = new Proxy(native, {
        get(target, prop) {
            if (prop in overrides) { return overrides[prop as string]; }
            if (prop in getters) { return getters[prop as string](); }
            const v = Reflect.get(target, prop, target);
            return typeof v === "function" ? v.bind(target) : v;
        },
        set(target, prop, value) { return Reflect.set(target, prop, value, target); },
    });
    try {
        Object.defineProperty(win, "speechSynthesis", { value: proxy, configurable: true, writable: true });
    } catch {
        // si el navegador no permite redefinirlo, queda el motor del sistema
    }
}
