"""Logo de Drox: libro abierto sobre papel y bosque, con marcapáginas.

Uso: python -I generar_logo.py <carpeta_salida>
Genera drox-logo-1024.png, icon.png (512), icon.ico (16–256) y drox-logo.svg.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter

BOSQUE = (41, 84, 66)
BOSQUE_OSC = (30, 64, 50)
PAPEL = (251, 248, 241)
PAPEL_SOMBRA = (226, 220, 206)
LINEA = (176, 186, 172)
CINTA = (214, 116, 74)
CINTA_OSC = (178, 88, 54)

S = 4  # supermuestreo
N = 1024 * S


def bez(p0, p1, p2, n=40):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1])
            for t in (i / n for i in range(n + 1))]


def k(v):
    return v * S


def page(side):
    """Polígono de una página. side = -1 izquierda, +1 derecha."""
    cx = 512
    sx = lambda x: cx + side * x  # noqa: E731
    spine_top, spine_bot = (sx(0), 336), (sx(0), 744)
    out_top, out_bot = (sx(318), 296), (sx(318), 690)
    top = bez(spine_top, (sx(150), 262), out_top)
    bottom = bez(out_bot, (sx(160), 668), spine_bot)
    pts = top + [out_top, out_bot] + bottom
    return [(k(x), k(y)) for x, y in pts]


def text_lines(side):
    cx = 512
    lines = []
    for i in range(6):
        y0 = 372 + i * 52
        if i == 5 and side > 0:
            break  # espacio para el marcapáginas
        x_in, x_out = 52, 268 - (40 if i == 5 else 0)
        sag = 18 * (1 - i / 7)
        p0 = (cx + side * x_in, y0 + 10 - sag * 0.2)
        p2 = (cx + side * x_out, y0 - 12)
        p1 = (cx + side * 150, y0 - 18 - sag * 0.3)
        lines.append([(k(x), k(y)) for x, y in bez(p0, p1, p2, 24)])
    return lines


def render():
    img = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # fondo: cuadrado redondeado bosque con degradado vertical suave
    grad = Image.new("RGBA", (N, N))
    gd = ImageDraw.Draw(grad)
    for y in range(N):
        t = y / N
        c = tuple(int(BOSQUE[i] * (1 - t) + BOSQUE_OSC[i] * t) for i in range(3))
        gd.line([(0, y), (N, y)], fill=c + (255,))
    mask = Image.new("L", (N, N), 0)
    ImageDraw.Draw(mask).rounded_rectangle([k(40), k(40), k(984), k(984)], radius=k(220), fill=255)
    img.paste(grad, (0, 0), mask)

    # sombra del libro
    sh = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sd.ellipse([k(196), k(700), k(828), k(800)], fill=(0, 0, 0, 90))
    sh = sh.filter(ImageFilter.GaussianBlur(k(18)))
    img.alpha_composite(sh)

    # canto de las páginas (grosor)
    for side in (-1, 1):
        poly = [(x, y + k(16)) for x, y in page(side)]
        d.polygon(poly, fill=PAPEL_SOMBRA)
    for side in (-1, 1):
        d.polygon(page(side), fill=PAPEL)
    # sombra del lomo
    d.line([(k(512), k(338)), (k(512), k(742))], fill=PAPEL_SOMBRA, width=k(8))

    for side in (-1, 1):
        for ln in text_lines(side):
            d.line(ln, fill=LINEA, width=k(13), joint="curve")
            r = k(6.5)
            for (x, y) in (ln[0], ln[-1]):
                d.ellipse([x - r, y - r, x + r, y + r], fill=LINEA)

    # marcapáginas colgando de la página derecha
    x0, x1 = 700, 760
    top = 300
    d.polygon([(k(x0), k(top)), (k(x1), k(top)), (k(x1), k(812)), (k((x0 + x1) / 2), k(772)), (k(x0), k(812))], fill=CINTA)
    return img.resize((1024, 1024), Image.LANCZOS)


def svg():
    # versión vectorial aproximada para documentación
    return """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <rect x="40" y="40" width="944" height="944" rx="220" fill="#295442"/>
  <path d="M512 336 Q362 262 194 296 L194 690 Q352 668 512 744Z" fill="#FBF8F1"/>
  <path d="M512 336 Q662 262 830 296 L830 690 Q672 668 512 744Z" fill="#FBF8F1"/>
  <path d="M700 300 L760 294 L760 812 L730 772 L700 812Z" fill="#D6744A"/>
</svg>
"""


def main(out):
    os.makedirs(out, exist_ok=True)
    big = render()
    big.save(os.path.join(out, "drox-logo-1024.png"))
    big.resize((512, 512), Image.LANCZOS).save(os.path.join(out, "icon.png"))
    sizes = [(s, s) for s in (16, 24, 32, 48, 64, 128, 256)]
    big.save(os.path.join(out, "icon.ico"), sizes=sizes)
    with open(os.path.join(out, "drox-logo.svg"), "w", encoding="utf-8") as f:
        f.write(svg())
    for n in sorted(os.listdir(out)):
        print(n, os.path.getsize(os.path.join(out, n)))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "out")
