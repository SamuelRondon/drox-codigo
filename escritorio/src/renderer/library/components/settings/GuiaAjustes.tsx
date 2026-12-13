// Drox — «Guía de ajustes»: explica en lenguaje simple qué hace cada opción y qué cambia.
import * as React from "react";
import { useSelector } from "readium-desktop/renderer/common/hooks/useSelector";
import { ICommonRootState } from "readium-desktop/common/redux/states/commonRootState";

type Item = { t: string; d: string };
type Group = { title: string; items: Item[] };

const ES: Group[] = [
    {
        title: "Biblioteca · General",
        items: [
            { t: "Selección de idioma", d: "Cambia el idioma de los menús y botones de Drox. No traduce tus libros." },
            { t: "Mejorar la experiencia con lectores de pantalla", d: "Si usas un lector de pantalla (Narrador, NVDA…), adapta los textos y el orden de los controles para que se oigan mejor. Si no lo usas, déjalo apagado." },
            { t: "Minimizar la biblioteca al área de notificación", d: "Al minimizar la biblioteca, Drox queda en la bandeja junto al reloj en lugar de la barra de tareas." },
            { t: "Minimizar la biblioteca después de abrir ventanas de lectura", d: "Cuando abres un libro, la ventana de la biblioteca se esconde para que solo veas el libro." },
            { t: "Mantener la biblioteca en segundo plano al cerrar el lector", d: "Al cerrar un libro, no se vuelve a mostrar la biblioteca. Útil si abres varios libros seguidos." },
            { t: "Usar una sola ventana de lectura por publicación", d: "Si ya tienes un libro abierto y lo vuelves a abrir, Drox te lleva a esa ventana en lugar de abrir otra." },
            { t: "Borrar datos de autenticación", d: "Borra las contraseñas guardadas de catálogos en línea. No toca tus libros ni tu progreso." },
            { t: "Autor de las anotaciones", d: "Tu nombre, opcional, que se incluye en las notas cuando las exportas." },
        ],
    },
    {
        title: "Biblioteca · Aspecto visual",
        items: [
            { t: "Paleta de la biblioteca", d: "Cambia los colores de la biblioteca: Papel y bosque (claro), Tinta nocturna (oscuro), Papel y ciruela, o «según el sistema». No cambia el color de la página de lectura; eso se elige dentro del libro." },
        ],
    },
    {
        title: "Lector · Aa → Visualización",
        items: [
            { t: "Diseño (tema de la página)", d: "Color de fondo y de letra de la página: Papel, Blanco, Sepia, Noche o alto contraste. Papel y Sepia cansan menos la vista; Noche es para leer con poca luz." },
            { t: "Disposición: Paginado / Desplazable", d: "Paginado pasa de pantalla en pantalla con las flechas; Desplazable es una tira continua que subes y bajas con la rueda." },
            { t: "Alineación", d: "Cómo se alinean los párrafos: automático (como pide el libro), justificado (bordes rectos) o a la izquierda." },
            { t: "Columnas", d: "Una o dos columnas. En ventanas anchas, dos columnas parecen un libro abierto; en ventanas estrechas, una." },
            { t: "Mostrar barra de progreso del libro", d: "Muestra u oculta la barra de abajo y el «% del libro». Si prefieres no saber cuánto falta, desmárcala." },
            { t: "Reducir el movimiento", d: "Quita las animaciones al pasar de página." },
            { t: "Ocultar notas al pie / quitar el contorno al navegar", d: "Opciones de limpieza visual: esconden las notas flotantes y el recuadro que aparece al saltar a un lugar." },
        ],
    },
    {
        title: "Lector · Aa → Texto y Espaciado",
        items: [
            { t: "Personalizar el estilo del texto", d: "Activado: Drox usa tu letra, tamaño y espaciado. Desactivado: se muestra el libro exactamente como lo diseñó la editorial." },
            { t: "Tamaño de fuente y tipo de letra", d: "Agranda o reduce el texto y cambia la letra. Tu párrafo actual se mantiene en pantalla." },
            { t: "Interlineado, márgenes y espacio entre párrafos", d: "Más espacio hace el texto más aireado y fácil de seguir; menos espacio cabe más texto por pantalla." },
        ],
    },
    {
        title: "Lector · Voz (altavoz)",
        items: [
            { t: "Voz natural de Drox", d: "Al pulsar el altavoz, Drox lee el libro en voz alta sin internet: con una voz mexicana si el libro está en español y una voz inglesa si está en inglés. La frase que suena se resalta y la palabra va subrayada. Se puede cambiar la velocidad y volver a las voces de Windows desde las opciones del altavoz." },
            { t: "Pausar / Detener", d: "Pausar guarda el lugar; Detener termina la lectura en voz alta." },
        ],
    },
    {
        title: "Lector · PDF",
        items: [
            { t: "Zoom a tu medida", d: "Desliza para acercar o alejar de 25 % a 500 % con el control que prefieras, o usa los atajos: ajuste de página, ancho de página, 50 %, 100 %…" },
        ],
    },
];

const EN: Group[] = ES.map((g) => ({ title: g.title, items: g.items }));
// Traducción al inglés pendiente: se muestra el texto en español (ver PROGRESS.md).

export default function GuiaAjustes() {
    const locale = useSelector((s: ICommonRootState) => s.i18n.locale);
    const groups = /^en/i.test(locale) ? EN : ES;
    return (
        <div style={{ fontFamily: "var(--drox-font-ui)", paddingBottom: 24 }}>
            <p style={{ margin: "0 0 18px", opacity: 0.85 }}>
                Qué hace cada opción y qué cambia cuando la tocas.
            </p>
            {groups.map((g) => (
                <section key={g.title} style={{ marginBottom: 22 }}>
                    <h3 style={{ fontFamily: "var(--drox-font-editorial)", fontWeight: 500, fontSize: 20, margin: "0 0 8px" }}>{g.title}</h3>
                    <dl style={{ margin: 0 }}>
                        {g.items.map((it) => (
                            <div key={it.t} style={{ padding: "8px 0", borderTop: "1px solid var(--color-gray-250)" }}>
                                <dt style={{ fontWeight: 600 }}>{it.t}</dt>
                                <dd style={{ margin: "2px 0 0", lineHeight: 1.45 }}>{it.d}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            ))}
        </div>
    );
}
