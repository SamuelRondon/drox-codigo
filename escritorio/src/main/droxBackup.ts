// Drox — copia de seguridad del progreso. Mismo formato que la app del celular ("drox-copia" v1):
// cada libro se identifica por la huella SHA-256 de su archivo, así sirve entre equipos.
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import debug_ from "debug";
import { BrowserWindow, dialog, ipcMain } from "electron";
import { publicationActions as publicationActionsFromCommonAction } from "readium-desktop/common/redux/actions";
import { diMainGet } from "readium-desktop/main/di";
import { PublicationParsePromise } from "@r2-shared-js/parser/publication-parser";

const debug = debug_("readium-desktop:main/droxBackup");

type Entry = { hash: string, title: string, pos: { si: number, frac: number }, progress: number, finished: boolean, lastRead: number, win?: any };

const num = (v: unknown, min: number, max: number) => (typeof v === "number" && isFinite(v) ? Math.min(max, Math.max(min, v)) : min);
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);

const sha256File = (p: string) => new Promise<string>((resolve, reject) => {
    const h = crypto.createHash("sha256");
    fs.createReadStream(p).on("error", reject).on("data", (d) => h.update(d)).on("end", () => resolve(h.digest("hex")));
});

const spineOf = async (file: string): Promise<string[]> => {
    try {
        const r2 = await PublicationParsePromise(file);
        const hrefs = (r2.Spine || []).map((l) => l.Href);
        r2.freeDestroy();
        return hrefs;
    } catch (e) {
        debug("spine", e);
        return [];
    }
};

// lista de libros de la biblioteca con su huella y su estado de lectura
const readLibrary = async () => {
    const state = diMainGet("store").getState();
    const storage = diMainGet("publication-storage");
    const data = diMainGet("publication-data");
    const lastReading = new Map((state.publication.lastReadingQueue || []).map(([t, id]) => [id, t]));
    const finished = new Set((state.publication.readingFinishedQueue || []).map(([, id]) => id));
    const out = [];
    for (const [id, doc] of Object.entries(state.publication.db || {})) {
        try {
            const file = await storage.getPublicationEpubPath(id);
            const locator = await data.readJsonObj(id, "locator") as any;
            const title = typeof (doc as any).title === "string" ? (doc as any).title : (doc as any).documentTitle || "";
            const lastRead = Math.max(lastReading.get(id) || 0, num(locator?.droxLastRead, 0, 1e14));
            out.push({ id, title: String(title), file, hash: await sha256File(file), locator, lastRead, finished: finished.has(id) });
        } catch (e) {
            debug("libro omitido", id, e);
        }
    }
    return out;
};

export const buildBackup = async () => {
    const books: Entry[] = [];
    for (const b of await readLibrary()) {
        const href: string | undefined = b.locator?.locator?.href;
        if (!href && !b.finished) {
            continue; // nunca se abrió: no hay nada que guardar
        }
        const spine = href ? await spineOf(b.file) : [];
        const si = Math.max(0, spine.indexOf((href || "").split("#")[0]));
        const frac = num(b.locator?.locator?.locations?.progression, 0, 1);
        const progress = b.finished ? 1 : spine.length ? num((si + frac) / spine.length, 0, 1) : 0;
        books.push({ hash: b.hash, title: b.title.slice(0, 300), pos: { si, frac }, progress, finished: b.finished, lastRead: b.lastRead || 1, win: b.locator });
    }
    return { app: "drox-copia", v: 1, fecha: new Date().toISOString(), books };
};

export const restoreBackup = async (text: string) => {
    let data: any;
    try { data = JSON.parse(text); } catch { throw new Error("El archivo no es una copia de Drox."); }
    if (!isObj(data) || data.app !== "drox-copia" || data.v !== 1 || !Array.isArray(data.books)) {
        throw new Error("El archivo no es una copia de Drox.");
    }
    const library = await readLibrary();
    const store = diMainGet("store");
    const open = new Set(Object.values(store.getState().win.session.reader || {}).map((r: any) => r.publicationIdentifier));
    const res = { applied: 0, newer: 0, missing: 0, open: 0 };
    for (const raw of data.books.slice(0, 5000)) {
        if (!isObj(raw) || typeof raw.hash !== "string") {
            continue;
        }
        const book = library.find((b) => b.hash === raw.hash);
        if (!book) { res.missing++; continue; }
        if (open.has(book.id)) { res.open++; continue; }
        const lastRead = num(raw.lastRead, 0, 1e14);
        if (book.lastRead > lastRead) { res.newer++; continue; }

        // posición exacta si la copia viene de Windows; si viene del celular, se reconstruye por capítulo
        let locator: any;
        const winHref = raw.win?.locator?.href;
        const spine = await spineOf(book.file);
        if (typeof winHref === "string" && spine.includes(winHref.split("#")[0])) {
            locator = raw.win;
        } else if (spine.length && isObj(raw.pos)) {
            const si = Math.floor(num(raw.pos.si, 0, spine.length - 1));
            locator = { locator: { href: spine[si], locations: { progression: num(raw.pos.frac, 0, 1) } } };
        }
        if (locator) {
            await diMainGet("publication-data").writeJsonObj(book.id, "locator", { ...locator, droxLastRead: lastRead });
        }
        if (raw.finished === true && !book.finished) {
            store.dispatch(publicationActionsFromCommonAction.readingFinished.build(book.id));
        }
        res.applied++;
    }
    return res;
};

export function initDroxBackup() {
    ipcMain.handle("drox:backup:export", async (event) => {
        const data = await buildBackup();
        const win = BrowserWindow.fromWebContents(event.sender);
        const r = await dialog.showSaveDialog(win, {
            title: "Guardar copia de Drox",
            defaultPath: `drox-copia-${data.fecha.slice(0, 10)}.json`,
            filters: [{ name: "Copia de Drox", extensions: ["json"] }],
        });
        if (r.canceled || !r.filePath) {
            return { canceled: true };
        }
        await fs.promises.writeFile(r.filePath, JSON.stringify(data, null, 1), "utf8");
        return { books: data.books.length, file: r.filePath };
    });
    ipcMain.handle("drox:backup:restore", async (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        const r = await dialog.showOpenDialog(win, {
            title: "Restaurar copia de Drox",
            properties: ["openFile"],
            filters: [{ name: "Copia de Drox", extensions: ["json", "txt"] }],
        });
        if (r.canceled || !r.filePaths[0]) {
            return { canceled: true };
        }
        try {
            if ((await fs.promises.stat(r.filePaths[0])).size > 3 * 1024 * 1024) {
                throw new Error("El archivo es demasiado grande.");
            }
            return await restoreBackup(await fs.promises.readFile(r.filePaths[0], "utf8"));
        } catch (e: any) {
            return { error: String(e?.message || e) };
        }
    });
}
