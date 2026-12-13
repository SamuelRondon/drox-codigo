"""Genera el corpus de pruebas de Drox: EPUB originales (texto propio, sin derechos de terceros).

Uso:  python -I generar_corpus.py <carpeta_salida>

Produce:
  01-faro-epub3.epub            EPUB 3 con portada, índice jerárquico, notas al pie, imagen
  02-cartografia-epub2.epub     EPUB 2 (NCX) con portada
  03-sin-portada.epub           EPUB 3 sin portada
  04-capitulos-largos.epub      EPUB 3 con capítulos muy largos (búsqueda / progreso)
  05-no-latino.epub             EPUB 3 con griego, cirílico, japonés y árabe
  "06 ruta con espacios y ácentos.epub"  copia de 03 con otro identificador y nombre complicado
  07-faro-otra-edicion.epub     mismo título que 01, distinto identificador y contenido (no debe fusionarse)
  08-faro-duplicado-exacto.epub copia byte a byte de 01 (debe detectarse como duplicado)
  90-corrupto.epub              bytes truncados / no es ZIP válido
  91-zip-sin-epub.epub          ZIP válido sin container.xml
  92-hostil-traversal.epub      EPUB con entradas ../../ y ruta absoluta (no debe escribir fuera)
  93-no-es-epub.txt.epub        texto plano con extensión .epub
"""
import os
import shutil
import struct
import sys
import zipfile
import zlib


def png(width, height, color_a, color_b, band):
    """PNG sin dependencias: dos colores en bandas horizontales."""
    raw = bytearray()
    for y in range(height):
        raw.append(0)
        c = color_a if (y // band) % 2 == 0 else color_b
        raw.extend(bytes(c) * width)

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")


CONTAINER = """<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>"""

CSS = """body { font-family: serif; line-height: 1.5; margin: 0 5%; }
h1, h2 { font-family: sans-serif; }
.nota { font-size: 0.85em; }
figure { text-align: center; }
"""


def xhtml(title, body, lang="es", epub3=True):
    ns = ' xmlns:epub="http://www.idpf.org/2007/ops"' if epub3 else ""
    head = '<?xml version="1.0" encoding="UTF-8"?>\n'
    if not epub3:
        head += '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">\n'
    return (head + f'<html xmlns="http://www.w3.org/1999/xhtml"{ns} xml:lang="{lang}" lang="{lang}">\n'
            f'<head><meta charset="utf-8"/><title>{title}</title>'
            '<link rel="stylesheet" type="text/css" href="estilo.css"/></head>\n'
            f'<body>\n{body}\n</body></html>')


PARRAFOS = [
    "El viento del norte entraba por las rendijas de la torre y hacía temblar la llama de la lámpara.",
    "Nadie en el pueblo recordaba quién había encendido el faro por primera vez, pero todos sabían que no debía apagarse.",
    "Marta subía cada tarde los ciento doce escalones con un cuaderno bajo el brazo y una taza de café en la mano.",
    "Desde arriba el mar parecía una página sin escribir, gris y paciente, esperando que alguien le pusiera palabras.",
    "Anotaba los barcos que pasaban, el color del cielo y las frases que el viento le traía desde ninguna parte.",
    "A veces pensaba que el faro no iluminaba el mar, sino la memoria de quienes lo habían cuidado antes que ella.",
    "En el cuaderno había mapas dibujados a mano, listas de estrellas y una receta de pan que nunca le salía bien.",
    "Cuando llegaba la niebla, el mundo se reducía a la escalera, la lámpara y el sonido regular de las olas.",
]


def parrafos(n, semilla=0, marca=None):
    out = []
    for i in range(n):
        t = PARRAFOS[(i + semilla) % len(PARRAFOS)]
        if marca and i == n // 2:
            t += f" {marca}"
        out.append(f"<p>{t}</p>")
    return "\n".join(out)


def build_epub(path, *, ident, title, author, lang="es", epub3=True, cover=None, chapters, extra_files=None,
               date="2026-11-12", publisher="Drox (corpus de pruebas)"):
    """chapters: lista de (id, titulo, cuerpo_html, subcapitulos[(ancla, titulo)])"""
    files = {}
    manifest = []
    spine = []
    files["OEBPS/estilo.css"] = CSS
    manifest.append('<item id="css" href="estilo.css" media-type="text/css"/>')
    if cover:
        files["OEBPS/img/portada.png"] = cover
        prop = ' properties="cover-image"' if epub3 else ""
        manifest.append(f'<item id="portada" href="img/portada.png" media-type="image/png"{prop}/>')
    for cid, ctitle, body, _subs in chapters:
        files[f"OEBPS/{cid}.xhtml"] = xhtml(ctitle, body, lang, epub3)
        manifest.append(f'<item id="{cid}" href="{cid}.xhtml" media-type="application/xhtml+xml"/>')
        spine.append(f'<itemref idref="{cid}"/>')
    for name, (data, mime, mid) in (extra_files or {}).items():
        files[f"OEBPS/{name}"] = data
        manifest.append(f'<item id="{mid}" href="{name}" media-type="{mime}"/>')

    # navegación
    def nav_li(cid, ctitle, subs):
        inner = ""
        if subs:
            inner = "<ol>" + "".join(f'<li><a href="{cid}.xhtml#{a}">{t}</a></li>' for a, t in subs) + "</ol>"
        return f'<li><a href="{cid}.xhtml">{ctitle}</a>{inner}</li>'

    if epub3:
        nav = ('<nav epub:type="toc" id="toc"><h1>Índice</h1><ol>' +
               "".join(nav_li(c, t, s) for c, t, _b, s in chapters) + "</ol></nav>")
        files["OEBPS/nav.xhtml"] = xhtml("Índice", nav, lang, True)
        manifest.append('<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>')
    # NCX (siempre en EPUB 2, también útil en 3)
    po = 0
    navpoints = []
    for cid, ctitle, _b, subs in chapters:
        po += 1
        sub = ""
        for a, t in subs:
            po += 1
            sub += (f'<navPoint id="np{po}" playOrder="{po}"><navLabel><text>{t}</text></navLabel>'
                    f'<content src="{cid}.xhtml#{a}"/></navPoint>')
        navpoints.append(f'<navPoint id="np{po}c" playOrder="{po}"><navLabel><text>{ctitle}</text></navLabel>'
                         f'<content src="{cid}.xhtml"/>{sub}</navPoint>')
    files["OEBPS/toc.ncx"] = ('<?xml version="1.0" encoding="UTF-8"?>\n'
                              '<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">'
                              f'<head><meta name="dtb:uid" content="{ident}"/></head>'
                              f'<docTitle><text>{title}</text></docTitle><navMap>{"".join(navpoints)}</navMap></ncx>')
    manifest.append('<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>')

    meta_cover = '<meta name="cover" content="portada"/>' if cover and not epub3 else ""
    modified = '<meta property="dcterms:modified">2026-11-12T00:00:00Z</meta>' if epub3 else ""
    version = "3.0" if epub3 else "2.0"
    files["OEBPS/content.opf"] = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        f'<package xmlns="http://www.idpf.org/2007/opf" version="{version}" unique-identifier="uid" xml:lang="{lang}">'
        '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">'
        f'<dc:identifier id="uid">{ident}</dc:identifier><dc:title>{title}</dc:title>'
        f'<dc:creator>{author}</dc:creator><dc:language>{lang}</dc:language>'
        f'<dc:publisher>{publisher}</dc:publisher><dc:date>{date}</dc:date>'
        '<dc:rights>Texto original creado para pruebas de Drox. Libre uso en pruebas.</dc:rights>'
        f'{meta_cover}{modified}</metadata>'
        f'<manifest>{"".join(manifest)}</manifest>'
        f'<spine toc="ncx">{"".join(spine)}</spine></package>')

    with zipfile.ZipFile(path, "w") as z:
        z.writestr(zipfile.ZipInfo("mimetype"), "application/epub+zip", compress_type=zipfile.ZIP_STORED)
        z.writestr("META-INF/container.xml", CONTAINER, compress_type=zipfile.ZIP_DEFLATED)
        for name, data in files.items():
            z.writestr(name, data, compress_type=zipfile.ZIP_DEFLATED)


def main(out):
    os.makedirs(out, exist_ok=True)
    p = lambda n: os.path.join(out, n)  # noqa: E731

    portada_faro = png(600, 900, (41, 84, 66), (247, 244, 238), 90)
    ilustracion = png(400, 240, (98, 102, 92), (216, 217, 207), 30)

    cap1 = ("<h1 id=\"c1\">I. La torre</h1>\n" + parrafos(12) +
            '\n<p>La primera regla del faro estaba escrita en la pared<a epub:type="noteref" href="notas.xhtml#n1" id="r1">[1]</a>.</p>\n' +
            '<h2 id="c1-escalera">La escalera</h2>\n' + parrafos(10, 2) +
            '<figure><img src="img/ilustracion.png" alt="Bandas grises que representan la niebla"/><figcaption>La niebla.</figcaption></figure>')
    cap2 = ("<h1 id=\"c2\">II. El cuaderno</h1>\n" + parrafos(14, 3, marca="Palabra clave: albatros.") +
            '\n<p>Marta guardaba el cuaderno en una caja de lata<a epub:type="noteref" href="notas.xhtml#n2" id="r2">[2]</a>.</p>\n' +
            '<h2 id="c2-mapas">Los mapas</h2>\n' + parrafos(10, 5) +
            '<p>Volver al <a href="cap1.xhtml#c1-escalera">relato de la escalera</a>.</p>')
    cap3 = "<h1 id=\"c3\">III. La niebla</h1>\n" + parrafos(16, 1)
    notas = ('<h1>Notas</h1>\n<aside epub:type="footnote" id="n1" class="nota"><p>[1] «No apagues la luz aunque nadie mire.» '
             '<a href="cap1.xhtml#r1">Volver</a></p></aside>\n'
             '<aside epub:type="footnote" id="n2" class="nota"><p>[2] La caja había sido de galletas inglesas. '
             '<a href="cap2.xhtml#r2">Volver</a></p></aside>')
    build_epub(p("01-faro-epub3.epub"), ident="urn:uuid:7f1d2a40-drox-0001-faro-epub3", title="El faro de la niebla",
               author="Corpus Drox", cover=portada_faro,
               chapters=[("cap1", "I. La torre", cap1, [("c1-escalera", "La escalera")]),
                         ("cap2", "II. El cuaderno", cap2, [("c2-mapas", "Los mapas")]),
                         ("cap3", "III. La niebla", cap3, []),
                         ("notas", "Notas", notas, [])],
               extra_files={"img/ilustracion.png": (ilustracion, "image/png", "ilus")})

    portada_carto = png(600, 900, (102, 71, 89), (239, 233, 238), 60)
    caps2 = [(f"parte{i}", f"Parte {i}", f"<h1>Parte {i}</h1>\n" + parrafos(12, i), []) for i in range(1, 5)]
    build_epub(p("02-cartografia-epub2.epub"), ident="urn:uuid:7f1d2a40-drox-0002-carto-epub2",
               title="Cartografía de un patio", author="Ana Ejemplo", epub3=False, cover=portada_carto, chapters=caps2)

    caps3 = [(f"c{i}", f"Capítulo {i}", f"<h1>Capítulo {i}</h1>\n" + parrafos(9, i), []) for i in range(1, 4)]
    build_epub(p("03-sin-portada.epub"), ident="urn:uuid:7f1d2a40-drox-0003-sin-portada",
               title="Un libro sin portada", author="Corpus Drox", chapters=caps3)

    largos = [(f"largo{i}", f"Capítulo largo {i}",
               f"<h1>Capítulo largo {i}</h1>\n" + parrafos(400, i, marca=f"Marca única del capítulo {i}: cormorán{i}."), [])
              for i in range(1, 4)]
    build_epub(p("04-capitulos-largos.epub"), ident="urn:uuid:7f1d2a40-drox-0004-largos",
               title="Crónica de capítulos largos", author="Corpus Drox",
               cover=png(600, 900, (36, 38, 32), (180, 200, 180), 150), chapters=largos)

    nl_body = ("<h1>Πολλές γλώσσες · Многие языки · 多くの言語</h1>\n"
               "<p lang=\"el\">Ο φάρος ανάβει κάθε βράδυ πάνω από τη θάλασσα.</p>\n"
               "<p lang=\"ru\">Маяк зажигается каждый вечер над морем.</p>\n"
               "<p lang=\"ja\">灯台は毎晩、海の上で光をともす。</p>\n"
               "<p lang=\"ar\" dir=\"rtl\">تضيء المنارة كل مساء فوق البحر.</p>\n" + parrafos(6))
    build_epub(p("05-no-latino.epub"), ident="urn:uuid:7f1d2a40-drox-0005-no-latino",
               title="Faros · Маяки · 灯台", author="Ἀνώνυμος Δροξ",
               cover=png(600, 900, (67, 161, 215), (247, 244, 238), 45),
               chapters=[("idiomas", "Idiomas", nl_body, [])])

    build_epub(p("06 ruta con espacios y ácentos.epub"), ident="urn:uuid:7f1d2a40-drox-0006-espacios",
               title="Ñandú en el jardín", author="José Pérez Ejemplo",
               cover=png(600, 900, (216, 217, 207), (41, 84, 66), 120), chapters=caps3)

    build_epub(p("07-faro-otra-edicion.epub"), ident="urn:uuid:7f1d2a40-drox-0007-faro-segunda",
               title="El faro de la niebla", author="Corpus Drox", date="2027-01-01",
               cover=png(600, 900, (41, 84, 66), (98, 102, 92), 45),
               chapters=[("cap1", "Prólogo de la segunda edición", "<h1>Prólogo</h1>\n" + parrafos(8, 4), [])])

    shutil.copyfile(p("01-faro-epub3.epub"), p("08-faro-duplicado-exacto.epub"))

    with open(p("01-faro-epub3.epub"), "rb") as f:
        data = f.read()
    with open(p("90-corrupto.epub"), "wb") as f:
        f.write(data[: len(data) // 3])

    with zipfile.ZipFile(p("91-zip-sin-epub.epub"), "w") as z:
        z.writestr("mimetype", "application/epub+zip")
        z.writestr("hola.txt", "Este ZIP no contiene META-INF/container.xml")

    # hostil: entradas con traversal y ruta absoluta, además de un EPUB mínimo
    with zipfile.ZipFile(p("92-hostil-traversal.epub"), "w") as z:
        z.writestr(zipfile.ZipInfo("mimetype"), "application/epub+zip")
        z.writestr("META-INF/container.xml", CONTAINER)
        z.writestr("OEBPS/content.opf", '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="u"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="u">hostil</dc:identifier><dc:title>Hostil</dc:title><dc:language>es</dc:language></metadata><manifest><item id="x" href="../../../../DROX_TRAVERSAL_PWNED.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="x"/></spine></package>')
        zi = zipfile.ZipInfo("../../../../DROX_TRAVERSAL_PWNED.xhtml")
        z.writestr(zi, "<html>traversal</html>")
        zi2 = zipfile.ZipInfo("/DROX_ABSOLUTE_PWNED.txt")
        z.writestr(zi2, "absolute")
        zi3 = zipfile.ZipInfo("C:/DROX_DRIVE_PWNED.txt")
        z.writestr(zi3, "drive")

    with open(p("93-no-es-epub.txt.epub"), "w", encoding="utf-8") as f:
        f.write("Esto es texto plano, no un EPUB.\n")

    for n in sorted(os.listdir(out)):
        print(f"{os.path.getsize(os.path.join(out, n)):>9}  {n}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "corpus")
