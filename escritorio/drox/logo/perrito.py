"""Icono original de Drox: cachorro con gafas redondas leyendo un libro abierto.

Inspirado en la idea (no en una imagen concreta). Dibujo propio, generado con Pillow.
Uso: python -I perrito.py <carpeta_salida>
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter

from propuestas import N, S, k, layer, radial_disc, shadow, open_book

PELO = [(0.0, (246, 214, 150)), (0.45, (228, 180, 104)), (0.8, (200, 146, 74)), (1.0, (170, 116, 52))]
OREJA = (150, 98, 50)
OREJA_CLARA = (176, 120, 64)
CONTORNO = (120, 78, 34)
GAFAS = (52, 40, 34)


def rotated_ellipse(img, cx, cy, rx, ry, angle, fill, outline=None):
    t = layer()
    d = ImageDraw.Draw(t)
    d.ellipse([k(cx - rx), k(cy - ry), k(cx + rx), k(cy + ry)], fill=fill, outline=outline, width=k(6) if outline else 0)
    t = t.rotate(angle, center=(k(cx), k(cy)), resample=Image.BICUBIC)
    img.alpha_composite(t)


def render():
    img = layer()
    shadow(img, [150, 880, 880, 965])

    # orejas largas caídas (detrás de la cabeza)
    rotated_ellipse(img, 214, 470, 92, 232, 10, OREJA, CONTORNO)
    rotated_ellipse(img, 810, 470, 92, 232, -10, OREJA, CONTORNO)
    rotated_ellipse(img, 222, 500, 52, 170, 10, OREJA_CLARA)
    rotated_ellipse(img, 802, 500, 52, 170, -10, OREJA_CLARA)

    # cabeza
    img.alpha_composite(radial_disc(512, 430, 300, PELO, hl=(0.40, 0.28)))
    d = ImageDraw.Draw(img)
    d.ellipse([k(212), k(130), k(812), k(730)], outline=CONTORNO + (255,), width=k(6))

    # mancha clara en la frente
    fh = layer((255, 240, 205, 0))
    ImageDraw.Draw(fh).ellipse([k(452), k(150), k(572), k(330)], fill=(255, 238, 200, 150))
    img.alpha_composite(fh.filter(ImageFilter.GaussianBlur(k(14))))

    # hocico claro
    d = ImageDraw.Draw(img)
    d.ellipse([k(386), k(462), k(638), k(716)], fill=(252, 230, 184), outline=CONTORNO, width=k(5))
    # nariz
    d.rounded_rectangle([k(452), k(486), k(572), k(556)], radius=k(34), fill=(48, 36, 32))
    d.ellipse([k(480), k(496), k(520), k(520)], fill=(120, 108, 100))
    # boca pequeña
    d.line([(k(512), k(552)), (k(512), k(590))], fill=CONTORNO, width=k(7))
    d.arc([k(452), k(560), k(512), k(620)], start=10, end=150, fill=CONTORNO, width=k(7))
    d.arc([k(512), k(560), k(572), k(620)], start=30, end=170, fill=CONTORNO, width=k(7))

    d.pieslice([k(482), k(590), k(542), k(670)], start=0, end=180, fill=(238, 120, 132), outline=CONTORNO, width=k(4))
    d.line([(k(512), k(606)), (k(512), k(646))], fill=(200, 84, 100), width=k(4))

    # ojos mirando hacia abajo, al libro
    for ex in (404, 620):
        d.ellipse([k(ex - 52), k(352), k(ex + 52), k(450)], fill=(255, 255, 255))
        d.ellipse([k(ex - 26), k(380), k(ex + 26), k(440)], fill=(60, 36, 20))
        d.ellipse([k(ex - 14), k(392), k(ex + 12), k(428)], fill=(18, 12, 10))
        d.ellipse([k(ex - 10), k(394), k(ex + 2), k(406)], fill=(255, 255, 255))
        # párpado superior caído (leyendo)
        d.pieslice([k(ex - 56), k(342), k(ex + 56), k(440)], start=180, end=360, fill=(226, 176, 98))
        d.arc([k(ex - 56), k(342), k(ex + 56), k(440)], start=180, end=360, fill=CONTORNO, width=k(6))
    # cejas curiosas
    d.arc([k(344), k(300), k(464), k(350)], start=200, end=330, fill=CONTORNO, width=k(8))
    d.arc([k(560), k(300), k(680), k(350)], start=210, end=340, fill=CONTORNO, width=k(8))

    # gafas redondas
    for ex in (404, 620):
        d.ellipse([k(ex - 86), k(318), k(ex + 86), k(470)], outline=GAFAS + (255,), width=k(14))
        gl = layer()
        ImageDraw.Draw(gl).ellipse([k(ex - 72), k(332), k(ex + 72), k(456)], fill=(255, 255, 255, 38))
        img.alpha_composite(gl)
        d = ImageDraw.Draw(img)
    d.arc([k(470), k(350), k(554), k(420)], start=200, end=340, fill=GAFAS + (255,), width=k(12))
    d.line([(k(318), k(392)), (k(240), k(372))], fill=GAFAS + (255,), width=k(10))
    d.line([(k(706), k(392)), (k(784), k(372))], fill=GAFAS + (255,), width=k(10))

    # libro abierto delante (verde Drox, páginas papel, marcapáginas naranja)
    d = ImageDraw.Draw(img)
    open_book(d, 232, 668, 560, 250, (41, 84, 66), (25, 60, 46))
    d.polygon([(k(612), k(678)), (k(650), k(678)), (k(650), k(960)), (k(631), k(932)), (k(612), k(960))], fill=(214, 116, 74))

    # patitas sobre el libro
    for hx in (350, 674):
        pad = layer()
        pd = ImageDraw.Draw(pad)
        pd.ellipse([k(hx - 82), k(752), k(hx + 82), k(870)], fill=(232, 186, 112), outline=CONTORNO, width=k(6))
        for dx in (-44, -15, 15, 44):
            pd.arc([k(hx + dx - 18), k(804), k(hx + dx + 18), k(856)], start=200, end=340, fill=CONTORNO, width=k(5))
        img.alpha_composite(pad)
    return img.resize((1024, 1024), Image.LANCZOS)


def main(out):
    os.makedirs(out, exist_ok=True)
    im = render()
    im.save(os.path.join(out, "perrito-1024.png"))
    im.resize((64, 64), Image.LANCZOS).save(os.path.join(out, "perrito-64.png"))
    print("ok")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "perrito")
