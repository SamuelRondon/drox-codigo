// Drox — @font-face de Inter (interfaz) y Lora (títulos editoriales).
// Archivos en src/renderer/assets/fonts/drox (SIL OFL 1.1, ver *-OFL.txt).
// El texto de los EPUB NO usa estas fuentes salvo que el lector lo elija.

const LATIN = "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
const LATIN_EXT = "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF";

export function droxFontFaceCss(fontsPath: string): string {
    const base = fontsPath + "/drox/";
    const face = (family: string, file: string, weight: number, range: string, style = "normal") => `
        @font-face {
            font-family: "${family}";
            font-style: ${style};
            font-weight: ${weight};
            font-display: swap;
            src: url("${base}${file}") format("woff2");
            unicode-range: ${range};
        }`;
    let css = "";
    for (const w of [400, 500, 600]) {
        css += face("Inter", `Inter-${w}.woff2`, w, LATIN);
        css += face("Inter", `Inter-ext-${w}.woff2`, w, LATIN_EXT);
        css += face("Lora", `Lora-${w}.woff2`, w, LATIN);
        css += face("Lora", `Lora-ext-${w}.woff2`, w, LATIN_EXT);
    }
    css += face("Lora", "Lora-400-italic.woff2", 400, LATIN, "italic");
    return css;
}
