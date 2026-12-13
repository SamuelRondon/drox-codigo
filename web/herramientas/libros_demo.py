"""Libros de muestra para las capturas de la web (texto y portadas originales de Drox).

Uso: python libros_demo.py <carpeta_salida>
"""
import io
import os
import sys
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "app", "drox", "fixtures"))
import generar_corpus as g  # noqa: E402

FONT = r"C:\Windows\Fonts\georgia.ttf"
FONT_I = r"C:\Windows\Fonts\georgiai.ttf"

LIBROS = [
    ("El faro de la niebla", "Marta Ibáñez", (31, 77, 62), (240, 196, 92), "faro"),
    ("Cartografía de un patio", "Ana Robles", (176, 84, 58), (250, 238, 214), "patio"),
    ("Las horas del puerto", "Julián Sosa", (27, 41, 66), (235, 224, 200), "puerto"),
    ("Diccionario de lluvias", "Clara Venegas", (232, 223, 204), (44, 61, 52), "lluvia"),
    ("Una casa en el viento", "Tomás Arrieta", (120, 92, 140), (246, 236, 220), "viento"),
    ("El cuaderno azul", "Lucía Prado", (52, 104, 140), (250, 244, 232), "azul"),
]

TEXTO = [
    "El viento del norte entraba por las rendijas de la torre y hacía temblar la llama de la lámpara.",
    "Nadie en el pueblo recordaba quién había encendido el faro por primera vez, pero todos sabían que no debía apagarse.",
    "Marta subía cada tarde los ciento doce escalones con un cuaderno bajo el brazo y una taza de café en la mano.",
    "Desde arriba el mar parecía una página sin escribir, gris y paciente, esperando que alguien le pusiera palabras.",
    "Anotaba los barcos que pasaban, el color del cielo y las frases que el viento le traía desde ninguna parte.",
    "A veces pensaba que el faro no iluminaba el mar, sino la memoria de quienes lo habían cuidado antes que ella.",
]


def wrap(draw, text, font, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    return lines


def portada(title, author, bg, fg, motivo):
    W, H = 600, 900
    im = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(im)
    # motivo gráfico sencillo y distinto en cada libro
    if motivo == "faro":
        d.ellipse([170, 470, 430, 730], fill=fg)
        d.polygon([(280, 560), (320, 560), (340, 820), (260, 820)], fill=bg)
        d.rectangle([0, 760, W, H], fill=tuple(max(0, c - 18) for c in bg))
    elif motivo == "patio":
        for i in range(6):
            d.rectangle([90 + i * 72, 520, 140 + i * 72, 800], fill=fg if i % 2 == 0 else tuple(min(255, c + 30) for c in bg))
    elif motivo == "puerto":
        for i in range(7):
            y = 520 + i * 40
            d.arc([60, y, 540, y + 80], 200, 340, fill=fg, width=6)
    elif motivo == "lluvia":
        for i in range(40):
            x = (i * 53) % 520 + 40
            y = 470 + (i * 97) % 330
            d.line([x, y, x - 14, y + 44], fill=fg, width=5)
    elif motivo == "viento":
        for i in range(5):
            d.arc([60 + i * 18, 480 + i * 60, 540 - i * 18, 640 + i * 60], 180, 360, fill=fg, width=7)
    else:
        d.rounded_rectangle([150, 480, 450, 800], radius=18, fill=fg)
        for i in range(6):
            d.line([190, 540 + i * 40, 410, 540 + i * 40], fill=bg, width=6)
    ft = ImageFont.truetype(FONT, 64)
    fa = ImageFont.truetype(FONT_I, 34)
    y = 110
    for line in wrap(d, title, ft, 500):
        d.text((W / 2, y), line, font=ft, fill=fg, anchor="ma")
        y += 78
    d.line([240, y + 26, 360, y + 26], fill=fg, width=3)
    d.text((W / 2, y + 52), author, font=fa, fill=fg, anchor="ma")
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def main(out):
    os.makedirs(out, exist_ok=True)
    for n, (title, author, bg, fg, motivo) in enumerate(LIBROS, 1):
        caps = []
        for c in range(1, 4):
            body = f"<h1>{['I', 'II', 'III'][c - 1]}</h1>\n" + "\n".join(f"<p>{TEXTO[(i + c) % len(TEXTO)]}</p>" for i in range(28))
            caps.append((f"c{c}", f"Capítulo {['I', 'II', 'III'][c - 1]}", body, []))
        g.build_epub(os.path.join(out, f"{n:02d}-demo.epub"), ident=f"urn:uuid:drox-demo-{n:04d}", title=title,
                     author=author, cover=portada(title, author, bg, fg, motivo), chapters=caps)
    print("ok", len(LIBROS))


if __name__ == "__main__":
    main(sys.argv[1])
