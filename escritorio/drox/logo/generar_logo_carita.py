"""Logo de Drox, versión «carita lectora»: emoticono amarillo original leyendo un libro.

Uso: python -I generar_logo_carita.py <carpeta_salida>
Genera drox-logo-1024.png, icon.png (512) e icon.ico (16–256) con fondo transparente.
"""
import math
import os
import sys
from PIL import Image, ImageDraw, ImageFilter

S = 4
N = 1024 * S


def k(v):
    return int(round(v * S))


def radial(size, center, radius, stops):
    """Degradado radial: stops = [(t, (r,g,b)), ...] con t en 0..1."""
    w, h = size
    img = Image.new("RGB", size)
    px = img.load()
    cx, cy = center
    for y in range(h):
        for x in range(w):
            t = min(1.0, math.hypot(x - cx, y - cy) / radius)
            for i in range(len(stops) - 1):
                t0, c0 = stops[i]
                t1, c1 = stops[i + 1]
                if t0 <= t <= t1:
                    u = (t - t0) / (t1 - t0) if t1 > t0 else 0
                    px[x, y] = tuple(int(c0[j] + (c1[j] - c0[j]) * u) for j in range(3))
                    break
    return img


def layer():
    return Image.new("RGBA", (N, N), (0, 0, 0, 0))


def soft(img, r):
    return img.filter(ImageFilter.GaussianBlur(k(r)))


def render():
    out = layer()

    # sombra en el suelo
    sh = layer()
    ImageDraw.Draw(sh).ellipse([k(150), k(860), k(930), k(960)], fill=(60, 40, 0, 110))
    out.alpha_composite(soft(sh, 22))

    # cara
    FCX, FCY, FR = 455, 455, 385
    small = 256  # degradado calculado en baja resolución y escalado
    g = radial((small, small), (small * 0.38, small * 0.30), small * 0.78,
               [(0.0, (255, 246, 150)), (0.35, (255, 222, 40)), (0.75, (240, 180, 0)), (1.0, (205, 130, 0))])
    g = g.resize((k(2 * FR), k(2 * FR)), Image.BICUBIC).convert("RGBA")
    mask = Image.new("L", g.size, 0)
    ImageDraw.Draw(mask).ellipse([0, 0, g.size[0] - 1, g.size[1] - 1], fill=255)
    face = layer()
    face.paste(g, (k(FCX - FR), k(FCY - FR)), mask)
    out.alpha_composite(face)

    # brillo superior
    gl = Image.new("RGBA", (N, N), (255, 255, 255, 0))
    ImageDraw.Draw(gl).ellipse([k(230), k(115), k(600), k(270)], fill=(255, 255, 255, 95))
    out.alpha_composite(soft(gl, 26))

    d = ImageDraw.Draw(out)

    # ojos: entrecerrados, mirando abajo a la derecha (hacia el libro)
    for ex in (320, 560):
        ey = 395
        # globo ocular
        d.ellipse([k(ex - 95), k(ey - 70), k(ex + 95), k(ey + 70)], fill=(255, 255, 255, 255))
        # iris + pupila desplazados hacia el libro
        ix, iy = ex + 22, ey + 22
        d.ellipse([k(ix - 52), k(iy - 52), k(ix + 52), k(iy + 52)], fill=(40, 110, 220, 255))
        d.ellipse([k(ix - 30), k(iy - 30), k(ix + 30), k(iy + 30)], fill=(15, 20, 35, 255))
        d.ellipse([k(ix - 22), k(iy - 30), k(ix - 6), k(iy - 14)], fill=(255, 255, 255, 230))
        # párpado superior (amarillo) que tapa media pupila
        lid = layer()
        ld = ImageDraw.Draw(lid)
        ld.ellipse([k(ex - 112), k(ey - 150), k(ex + 112), k(ey + 8)], fill=(250, 205, 30, 255))
        ld.arc([k(ex - 112), k(ey - 150), k(ex + 112), k(ey + 8)], start=20, end=160, fill=(190, 120, 0, 255), width=k(9))
        # recortar el párpado al contorno del ojo
        eye_mask = Image.new("L", (N, N), 0)
        ImageDraw.Draw(eye_mask).ellipse([k(ex - 100), k(ey - 75), k(ex + 100), k(ey + 75)], fill=255)
        lid_c = Image.new("RGBA", (N, N), (0, 0, 0, 0))
        lid_c.paste(lid, (0, 0), eye_mask)
        out.alpha_composite(lid_c)
        # contorno del ojo
        d.ellipse([k(ex - 98), k(ey - 73), k(ex + 98), k(ey + 73)], outline=(180, 115, 0, 255), width=k(6))

    # boca pequeña de lectura («o»)
    d.ellipse([k(205), k(590), k(285), k(640)], fill=(110, 45, 10, 255))
    d.ellipse([k(222), k(612), k(268), k(634)], fill=(200, 70, 60, 255))

    # libro abierto (marrón) delante, en perspectiva
    book = layer()
    bd = ImageDraw.Draw(book)
    cover = [(k(300), k(600)), (k(980), k(560)), (k(960), k(900)), (k(360), k(945))]
    bd.polygon(cover, fill=(120, 72, 30, 255))
    # páginas (borde superior claro)
    pages = [(k(320), k(585)), (k(640), k(560)), (k(965), k(545)), (k(950), k(600)), (k(640), k(615)), (k(330), k(640))]
    bd.polygon(pages, fill=(255, 251, 238, 255))
    bd.line([(k(330), k(640)), (k(640), k(615)), (k(950), k(600))], fill=(215, 205, 180, 255), width=k(6))
    # tapas con degradado simple: mitad izquierda más oscura
    bd.polygon([(k(330), k(640)), (k(640), k(615)), (k(645), k(925)), (k(360), k(945))], fill=(140, 88, 40, 255))
    bd.polygon([(k(640), k(615)), (k(950), k(600)), (k(960), k(900)), (k(645), k(925))], fill=(165, 108, 52, 255))
    # lomo
    bd.line([(k(640), k(612)), (k(645), k(925))], fill=(90, 52, 20, 255), width=k(16))
    # reflejo
    out.alpha_composite(book)

    # manitos sujetando el borde inferior del libro (pulgar por delante)
    for (hx, hy) in ((450, 915), (850, 890)):
        hand = layer()
        hd = ImageDraw.Draw(hand)
        # palma (asoma por debajo del libro)
        hd.ellipse([k(hx - 85), k(hy - 40), k(hx + 85), k(hy + 75)], fill=(248, 196, 18, 255), outline=(200, 130, 0, 255), width=k(6))
        # dedos sobre la tapa
        for i, dx in enumerate((-48, -16, 16, 48)):
            fx = hx + dx
            hd.rounded_rectangle([k(fx - 17), k(hy - 95 + abs(dx) * 0.25), k(fx + 17), k(hy + 5)], radius=k(17),
                                 fill=(252, 206, 30, 255), outline=(200, 130, 0, 255), width=k(5))
            hd.ellipse([k(fx - 9), k(hy - 85 + abs(dx) * 0.25), k(fx + 5), k(hy - 62 + abs(dx) * 0.25)], fill=(255, 240, 150, 200))
        out.alpha_composite(hand)

    return out.resize((1024, 1024), Image.LANCZOS)


def main(outdir):
    os.makedirs(outdir, exist_ok=True)
    big = render()
    big.save(os.path.join(outdir, "drox-logo-1024.png"))
    big.resize((512, 512), Image.LANCZOS).save(os.path.join(outdir, "icon.png"))
    big.save(os.path.join(outdir, "icon.ico"), sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
    big.resize((64, 64), Image.LANCZOS).save(os.path.join(outdir, "preview-64.png"))
    print("ok")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "out")
