// Drox — copia de seguridad del progreso (compatible con la app del celular).
import * as React from "react";
import { ipcRenderer } from "electron";
import * as stylesButtons from "readium-desktop/renderer/assets/styles/components/buttons.scss";

const CopiaSeguridad = () => {
    const [msg, setMsg] = React.useState("");
    const [busy, setBusy] = React.useState(false);
    const run = async (channel: string, done: (r: any) => string) => {
        setBusy(true);
        setMsg("Trabajando…");
        try {
            const r = await ipcRenderer.invoke(channel);
            setMsg(r?.canceled ? "" : r?.error ? r.error : done(r));
        } catch (e) {
            setMsg("No se pudo completar: " + String(e));
        }
        setBusy(false);
    };
    return (
        <section style={{ maxWidth: "640px", lineHeight: 1.6 }}>
            <p>Guarda tu avance y los libros terminados en un archivo. Ponlo en Drive, envíatelo por correo o cópialo a un USB.
                Los libros no van dentro: conserva tus EPUB.</p>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", margin: "16px 0" }}>
                <button type="button" disabled={busy} className={stylesButtons.button_primary_blue}
                    onClick={() => run("drox:backup:export", (r) => `Copia guardada (${r.books} libros con avance): ${r.file}`)}>
                    Guardar copia
                </button>
                <button type="button" disabled={busy} className={stylesButtons.button_secondary_blue}
                    onClick={() => run("drox:backup:restore", (r) =>
                        `Libros actualizados: ${r.applied}.`
                        + (r.missing ? ` ${r.missing} no están en tu biblioteca: impórtalos y restaura otra vez.` : "")
                        + (r.open ? ` ${r.open} estaban abiertos: ciérralos y restaura otra vez.` : "")
                        + (r.newer ? ` ${r.newer} ya tenían una lectura más reciente y no se tocaron.` : ""))}>
                    Restaurar copia
                </button>
            </div>
            <p role="status" style={{ fontWeight: 600 }}>{msg}</p>
            <p>Para recuperar tu avance: primero importa los libros y después pulsa «Restaurar copia».
                El mismo archivo sirve en la app del celular.</p>
        </section>
    );
};

export default CopiaSeguridad;
