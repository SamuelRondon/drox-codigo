"""Propuestas de icono originales para Drox (estilo emoticono brillante y divertido).

Uso: python -I propuestas.py <carpeta_salida>
Genera A-...png..E-...png (1024 px, fondo transparente) y una hoja comparativa.
"""
import math
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

S = 3
N = 1024 * S


def k(v):
    return int(round(v * S))


def layer(col=(0, 0, 0, 0)):
    return Image.new("RGBA", (N, N), col)


def radial_disc(cx, cy, r, stops, hl=(0.38, 0.30)):
    small = 200
    g = Image.new("RGB", (small, small))
    px = g.load()
    for y in range(small):
        for x in range(small):
            t = min(1.0, math.hypot(x - small * hl[0], y - small * hl[1]) / (small * 0.78))
            for i in range(len(stops) - 1):
                t0, c0 = stops[i]
                t1, c1 = stops[i + 1]
                if t0 <= t <= t1:
                    u = (t - t0) / (t1 - t0) if t1 > t0 else 0
                    px[x, y] = tuple(int(c0[j] + (c1[j] - c0[j]) * u) for j in range(3))
                    break
    g = g.resize((k(2 * r), k(2 * r)), Image.BICUBIC).convert("RGBA")
    m = Image.new("L", g.size, 0)
    ImageDraw.Draw(m).ellipse([0, 0, g.size[0] - 1, g.size[1] - 1], fill=255)
    out = layer()
    out.paste(g, (k(cx - r), k(cy - r)), m)
    return out


YELLOW = [(0.0, (255, 246, 150)), (0.35, (255, 222, 40)), (0.75, (240, 180, 0)), (1.0, (205, 130, 0))]


def gloss(img, box, a=95):
    gl = layer((255, 255, 255, 0))
    ImageDraw.Draw(gl).ellipse([k(v) for v in box], fill=(255, 255, 255, a))
    img.alpha_composite(gl.filter(ImageFilter.GaussianBlur(k(24))))


def shadow(img, box, a=100):
    sh = layer()
    ImageDraw.Draw(sh).ellipse([k(v) for v in box], fill=(40, 30, 0, a))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(k(22))))


def open_book(d, x0, y0, w, h, cover, cover_dark, page=(251, 248, 241), lines=True, tilt=0):
    """Libro abierto visto de frente, con páginas curvas."""
    cx = x0 + w / 2
    d.rounded_rectangle([k(x0 - 14), k(y0 + 18), k(x0 + w + 14), k(y0 + h + 22)], radius=k(18), fill=cover_dark)
    d.rounded_rectangle([k(x0 - 10), k(y0 + 10), k(x0 + w + 10), k(y0 + h + 12)], radius=k(16), fill=cover)
    for side in (-1, 1):
        pts = []
        for i in range(31):
            t = i / 30
            px_ = cx + side * (w / 2) * t
            py_ = y0 + 18 * math.sin(math.pi * t) * (-1) + 26 * (1 - t) ** 2
            pts.append((k(px_), k(py_)))
        bottom = []
        for i in range(30, -1, -1):
            t = i / 30
            px_ = cx + side * (w / 2) * t
            py_ = y0 + h - 14 * math.sin(math.pi * t) + 20 * (1 - t) ** 2
            bottom.append((k(px_), k(py_)))
        d.polygon(pts + bottom, fill=page)
        if lines:
            for j in range(4):
                ly = y0 + 40 + j * (h - 70) / 4
                d.line([(k(cx + side * 26), k(ly + 6)), (k(cx + side * (w / 2 - 26)), k(ly - 4))], fill=(190, 196, 186), width=k(9))
    d.line([(k(cx), k(y0 + 24)), (k(cx), k(y0 + h + 18))], fill=(215, 205, 180), width=k(6))


def eyes_reading(img, d, xs, ey, r=90, iris=(40, 110, 220), lid=(250, 205, 30), lid_line=(190, 120, 0)):
    for ex in xs:
        d.ellipse([k(ex - r), k(ey - r * 0.75), k(ex + r), k(ey + r * 0.75)], fill=(255, 255, 255, 255))
        ix, iy = ex + r * 0.22, ey + r * 0.25
        d.ellipse([k(ix - r * 0.55), k(iy - r * 0.55), k(ix + r * 0.55), k(iy + r * 0.55)], fill=iris + (255,))
        d.ellipse([k(ix - r * 0.32), k(iy - r * 0.32), k(ix + r * 0.32), k(iy + r * 0.32)], fill=(15, 20, 35, 255))
        d.ellipse([k(ix - r * 0.25), k(iy - r * 0.32), k(ix - r * 0.07), k(iy - r * 0.14)], fill=(255, 255, 255, 230))
        lidl = layer()
        ImageDraw.Draw(lidl).ellipse([k(ex - r * 1.2), k(ey - r * 1.6), k(ex + r * 1.2), k(ey + r * 0.05)], fill=lid + (255,))
        m = Image.new("L", (N, N), 0)
        ImageDraw.Draw(m).ellipse([k(ex - r * 1.05), k(ey - r * 0.8), k(ex + r * 1.05), k(ey + r * 0.8)], fill=255)
        c = layer()
        c.paste(lidl, (0, 0), m)
        img.alpha_composite(c)
        d.arc([k(ex - r * 1.2), k(ey - r * 1.6), k(ex + r * 1.2), k(ey + r * 0.05)], start=35, end=145, fill=lid_line + (255,), width=k(8))
        d.ellipse([k(ex - r * 1.04), k(ey - r * 0.78), k(ex + r * 1.04), k(ey + r * 0.78)], outline=lid_line + (255,), width=k(6))


# ---------------- A: carita con gafas redondas y libro Drox
def concepto_a():
    img = layer()
    shadow(img, [170, 870, 880, 960])
    img.alpha_composite(radial_disc(512, 440, 380, YELLOW))
    gloss(img, [270, 110, 640, 260])
    d = ImageDraw.Draw(img)
    eyes_reading(img, d, (390, 640), 420, r=78)
    d = ImageDraw.Draw(img)
    for ex in (390, 640):  # gafas redondas
        d.ellipse([k(ex - 112), k(420 - 108), k(ex + 112), k(420 + 108)], outline=(60, 40, 30, 255), width=k(16))
    d.arc([k(482), k(380), k(548), k(440)], start=200, end=340, fill=(60, 40, 30, 255), width=k(14))
    d.arc([k(430), k(560), k(600), k(640)], start=20, end=160, fill=(150, 70, 10, 255), width=k(14))
    open_book(d, 250, 640, 524, 250, (41, 84, 66), (25, 60, 46))
    d.polygon([(k(640), k(650)), (k(676), k(650)), (k(676), k(960)), (k(658), k(935)), (k(640), k(960))], fill=(214, 116, 74))
    for hx in (250, 774):  # manos sujetando los bordes
        d.ellipse([k(hx - 62), k(760), k(hx + 62), k(890)], fill=(252, 206, 30, 255), outline=(200, 130, 0, 255), width=k(6))
    return img


# ---------------- B: libro con cara (personaje)
def concepto_b():
    img = layer()
    shadow(img, [190, 880, 840, 965])
    d = ImageDraw.Draw(img)
    # tapa del libro (cuerpo del personaje)
    d.rounded_rectangle([k(210), k(170), k(820), k(900)], radius=k(70), fill=(25, 60, 46))
    d.rounded_rectangle([k(190), k(150), k(800), k(880)], radius=k(70), fill=(41, 84, 66))
    d.rounded_rectangle([k(760), k(190), k(830), k(870)], radius=k(30), fill=(251, 248, 241))  # canto de páginas
    for j in range(6):
        d.line([(k(775), k(240 + j * 105)), (k(818), k(240 + j * 105))], fill=(215, 205, 180), width=k(5))
    d.rounded_rectangle([k(190), k(150), k(800), k(880)], radius=k(70), outline=(18, 44, 33), width=k(8))
    gl = layer((255, 255, 255, 0))
    ImageDraw.Draw(gl).rounded_rectangle([k(240), k(190), k(520), k(330)], radius=k(60), fill=(255, 255, 255, 60))
    img.alpha_composite(gl.filter(ImageFilter.GaussianBlur(k(20))))
    d = ImageDraw.Draw(img)
    # cara feliz
    for ex in (380, 610):
        d.ellipse([k(ex - 70), k(360), k(ex + 70), k(520)], fill=(255, 255, 255))
        d.ellipse([k(ex - 38), k(400), k(ex + 38), k(500)], fill=(20, 24, 30))
        d.ellipse([k(ex - 28), k(412), k(ex - 6), k(440)], fill=(255, 255, 255))
    d.chord([k(380), k(560), k(620), k(740)], start=0, end=180, fill=(120, 30, 20))
    d.chord([k(430), k(650), k(570), k(740)], start=0, end=180, fill=(230, 90, 80))
    for bx in (300, 690):
        bl = layer((255, 140, 110, 0))
        ImageDraw.Draw(bl).ellipse([k(bx - 55), k(560), k(bx + 55), k(620)], fill=(255, 140, 110, 150))
        img.alpha_composite(bl.filter(ImageFilter.GaussianBlur(k(10))))
    d = ImageDraw.Draw(img)
    d.polygon([(k(560), k(150)), (k(610), k(150)), (k(610), k(300)), (k(585), k(275)), (k(560), k(300))], fill=(214, 116, 74))
    return img


# ---------------- C: búho lector
def concepto_c():
    img = layer()
    shadow(img, [190, 880, 840, 965])
    d = ImageDraw.Draw(img)
    d.ellipse([k(170), k(150), k(860), k(900)], fill=(150, 98, 60))
    for side in (-1, 1):  # orejitas
        x = 512 + side * 250
        d.polygon([(k(x - side * 90), k(250)), (k(x + side * 40), k(110)), (k(x + side * 60), k(290))], fill=(150, 98, 60))
    d.ellipse([k(280), k(420), k(744), k(880)], fill=(232, 205, 160))  # pecho
    for ex in (390, 634):
        d.ellipse([k(ex - 120), k(240), k(ex + 120), k(480)], fill=(255, 245, 225))
        d.ellipse([k(ex - 60), k(320), k(ex + 40), k(420)], fill=(30, 25, 25))
        d.ellipse([k(ex - 40), k(330), k(ex - 12), k(358)], fill=(255, 255, 255))
        d.ellipse([k(ex - 128), k(232), k(ex + 128), k(488)], outline=(60, 40, 30), width=k(16))  # gafas
    d.line([(k(518), k(350)), (k(506), k(350))], fill=(60, 40, 30), width=k(16))
    d.polygon([(k(482), k(470)), (k(542), k(470)), (k(512), k(540))], fill=(245, 160, 40))
    gloss(img, [300, 170, 620, 260], a=70)
    d = ImageDraw.Draw(img)
    open_book(d, 250, 640, 524, 230, (41, 84, 66), (25, 60, 46))
    for hx in (250, 774):
        d.ellipse([k(hx - 70), k(730), k(hx + 70), k(870)], fill=(130, 84, 50))
    return img


# ---------------- D: gotita de tinta lectora (mascota «Drox»)
def concepto_d():
    img = layer()
    shadow(img, [210, 880, 820, 965])
    # cuerpo de gota
    body = layer()
    bd = ImageDraw.Draw(body)
    bd.ellipse([k(200), k(330), k(824), k(940)], fill=(41, 84, 66))
    bd.polygon([(k(512), k(70)), (k(230), k(560)), (k(794), k(560))], fill=(41, 84, 66))
    img.alpha_composite(body)
    img.alpha_composite(radial_disc(512, 630, 300, [(0.0, (90, 150, 120)), (0.6, (41, 84, 66)), (1.0, (30, 64, 50))]))
    gloss(img, [330, 300, 520, 420], a=120)
    d = ImageDraw.Draw(img)
    eyes_reading(img, d, (420, 610), 560, r=62, iris=(214, 116, 74), lid=(41, 84, 66), lid_line=(18, 44, 33))
    d = ImageDraw.Draw(img)
    d.arc([k(450), k(640), k(580), k(700)], start=20, end=160, fill=(251, 248, 241), width=k(12))
    open_book(d, 270, 720, 484, 200, (214, 116, 74), (178, 88, 54))
    return img


# ---------------- E: carita lectora con estrellitas (versión original anterior, más alegre)
def concepto_e():
    img = layer()
    shadow(img, [150, 870, 930, 960])
    img.alpha_composite(radial_disc(470, 450, 380, YELLOW))
    gloss(img, [250, 110, 600, 250])
    d = ImageDraw.Draw(img)
    eyes_reading(img, d, (340, 580), 420, r=90)
    d = ImageDraw.Draw(img)
    d.arc([k(200), k(540), k(330), k(640)], start=25, end=150, fill=(150, 70, 10, 255), width=k(14))
    # libro inclinado marrón cálido
    d.polygon([(k(300), k(610)), (k(960), k(570)), (k(945), k(900)), (k(355), k(940))], fill=(120, 72, 30))
    d.polygon([(k(320), k(595)), (k(640), k(572)), (k(950), k(556)), (k(938), k(610)), (k(640), k(625)), (k(330), k(648))], fill=(255, 251, 238))
    d.polygon([(k(330), k(648)), (k(640), k(625)), (k(645), k(925)), (k(360), k(940))], fill=(140, 88, 40))
    d.polygon([(k(640), k(625)), (k(938), k(610)), (k(948), k(895)), (k(645), k(925))], fill=(165, 108, 52))
    d.line([(k(640), k(622)), (k(645), k(925))], fill=(90, 52, 20), width=k(14))
    for (hx, hy) in ((450, 905), (840, 880)):
        d.ellipse([k(hx - 80), k(hy - 40), k(hx + 80), k(hy + 70)], fill=(248, 196, 18), outline=(200, 130, 0), width=k(6))
    for (sx, sy, r) in ((860, 170, 46), (930, 330, 28), (780, 90, 24)):  # estrellitas
        pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            rr = r if i % 2 == 0 else r * 0.45
            pts.append((k(sx + rr * math.cos(a)), k(sy + rr * math.sin(a))))
        d.polygon(pts, fill=(255, 200, 40), outline=(220, 140, 0))
    return img


CONCEPTOS = [
    ("A-carita-gafas", "A · Carita con gafas", concepto_a),
    ("B-libro-feliz", "B · Libro feliz", concepto_b),
    ("C-buho-lector", "C · Búho lector", concepto_c),
    ("D-gota-de-tinta", "D · Gota de tinta", concepto_d),
    ("E-carita-estrellas", "E · Carita y estrellas", concepto_e),
]


def main(out):
    os.makedirs(out, exist_ok=True)
    thumbs = []
    for slug, label, fn in CONCEPTOS:
        im = fn().resize((1024, 1024), Image.LANCZOS)
        im.save(os.path.join(out, slug + ".png"))
        thumbs.append((label, im))
        print("ok", slug)
    # hoja comparativa: grande + tamaño de icono (48 px)
    W, H = 5 * 300 + 60, 470
    sheet = Image.new("RGB", (W, H), (247, 244, 238))
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("segoeui.ttf", 22)
    except OSError:
        font = ImageFont.load_default()
    for i, (label, im) in enumerate(thumbs):
        x = 30 + i * 300
        sheet.paste(im.resize((260, 260), Image.LANCZOS), (x + 10, 20), im.resize((260, 260), Image.LANCZOS))
        small = im.resize((48, 48), Image.LANCZOS)
        sheet.paste(small, (x + 116, 330), small)
        d.text((x + 140, 300), label, fill=(36, 38, 32), font=font, anchor="mm")
        d.text((x + 140, 400), "tamaño barra de tareas", fill=(98, 102, 92), font=ImageFont.truetype("segoeui.ttf", 15) if font != ImageFont.load_default() else font, anchor="mm")
    sheet.save(os.path.join(out, "hoja-propuestas.png"))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "propuestas")
