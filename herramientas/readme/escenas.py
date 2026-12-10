"""Escenas del README de PC-2027: franjas de 1840 × 640, el equipo a la derecha y, a la izquierda,
número, título y una línea. Mismo lenguaje que la portada: negro, menta y blanco, nada más.

    uv run --with pillow --with numpy python escenas.py esc media [nombre ...] [--muestra]
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FR, OUT = sys.argv[1], sys.argv[2]
W, H, FPS = 1840, 640, 30
XF = 20                                    # cuadros de fundido para cerrar el loop

FD = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'node_modules', '@fontsource-variable')
SANS = FD + '/geist/files/geist-latin-wght-normal.woff2'
MONO = FD + '/geist-mono/files/geist-mono-latin-wght-normal.woff2'


def fuente(ruta, tam, peso):
    f = ImageFont.truetype(ruta, tam)
    f.set_variation_by_axes([peso])
    return f


F_TIT = fuente(SANS, 66, 260)
F_NUM = fuente(MONO, 19, 450)
F_LIN = fuente(MONO, 21, 400)

ESCENAS = [
    ('despiece', '01', 'DESPIECE', ['Cada pieza sale por donde', 'saldría al desarmarlo.']),
    ('gpu', '02', 'RX 9070 GRE', ['Gigabyte Gaming OC, 12 GB,', 'horizontal en la PCIe x16.']),
    ('aire', '03', 'FLUJO DE AIRE', ['El aire del gabinete en celdas', 'de 7 mm, con su temperatura.']),
    ('contrapicado', '04', 'ARGB', ['Seis G20A, dos de acrílico y la', 'corona del GameMax, en fase.']),
]
CALIDAD = {'aire': 34, 'gpu': 42}        # las partículas del aire pesan mucho en AVIF
GANANCIA = {'despiece': 1.35, 'gpu': 1.3}   # las escenas con luz de estudio quedan oscuras sobre negro
PAGINA = {'dark': (13, 17, 23), 'light': (255, 255, 255)}

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
_u = np.clip((xx - 560) / 360, 0, 1)
_v = np.clip(np.minimum(yy, H - yy) / 70, 0, 1)
BORDE = (_u * _u * (3 - 2 * _u) * _v * _v * (3 - 2 * _v))[..., None]


def espaciado(d, xy, texto, f, fill, tr):
    x, y = xy
    for c in texto:
        d.text((x, y), c, font=f, fill=fill, anchor='ls')
        x += f.getlength(c) + tr
    return x


def texto(num, titulo, lineas):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    x0, yc = 124, H // 2
    fin = espaciado(d, (x0 + 4, yc - 86), num, F_NUM, (95, 227, 192, 235), 6)
    d.line([(fin + 14, yc - 92), (fin + 14 + 70, yc - 92)], fill=(95, 227, 192, 120), width=1)
    espaciado(d, (x0, yc + 4), titulo, F_TIT, (236, 240, 239, 255), 9)
    for k, l in enumerate(lineas):
        espaciado(d, (x0 + 4, yc + 64 + 32 * k), l, F_LIN, (160, 170, 174, 235), 1)
    return np.asarray(im, np.float32) / 255


def tarjeta(r=24):
    im = Image.new('L', (W * 3, H * 3), 0)
    ImageDraw.Draw(im).rounded_rectangle((0, 0, W * 3 - 1, H * 3 - 1), r * 3, fill=255)
    return np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255


TARJETA = tarjeta()


def leer(nombre, i):
    a = np.asarray(Image.open(os.path.join(FR, nombre, f'{i:04d}.jpg')).convert('RGB'), np.float32)
    return np.clip((a - 4) / 251 * GANANCIA.get(nombre, 1), 0, 1) * BORDE


def secuencia(n):
    """El final se funde con el comienzo: el loop no tiene costura."""
    return [(i, None, 0) for i in range(XF, n - XF)] + [(n - XF + k, k, (k + 1) / (XF + 1)) for k in range(XF)]


def hacer(nombre, num, titulo, lineas, muestra=False):
    n = len([f for f in os.listdir(os.path.join(FR, nombre)) if f.endswith('.jpg')])
    txt = texto(num, titulo, lineas)
    ta = txt[..., 3:4]
    seq = secuencia(n)
    for tema in ('dark', 'light'):
        page = np.array(PAGINA['dark'], np.float32) / 255
        grandes, chicos = [], []
        for a, b, w in (seq[len(seq) // 2:len(seq) // 2 + 1] if muestra else seq):
            img = leer(nombre, a) if b is None else leer(nombre, a) * (1 - w) + leer(nombre, b) * w
            out = page + img * (1 - page)
            out = txt[..., :3] * ta + out * (1 - ta)
            if tema == 'light':
                out = out * TARJETA[..., None] + (1 - TARJETA[..., None])
            im = Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8))
            grandes.append(im)
            if len(grandes) % 2 == 1:
                chicos.append(im.resize((920, 320), Image.LANCZOS))
        dst = os.path.join(OUT, f'{nombre}-{tema}')
        if muestra:
            grandes[0].save(dst + '-muestra.jpg', quality=90)
            continue
        grandes[0].save(dst + '.avif', save_all=True, append_images=grandes[1:], duration=round(1000 / FPS), loop=0, quality=CALIDAD.get(nombre, 58), speed=6)
        chicos[0].save(dst + '.webp', save_all=True, append_images=chicos[1:], duration=round(2000 / FPS), loop=0, quality=72, method=4)
        print(nombre, tema, 'avif', round(os.path.getsize(dst + '.avif') / 1e6, 2), 'MB  webp', round(os.path.getsize(dst + '.webp') / 1e6, 2), 'MB', flush=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    pedidas = [a for a in sys.argv[3:] if not a.startswith('--')]
    for e in ESCENAS:
        if not pedidas or e[0] in pedidas:
            hacer(*e, muestra='--muestra' in sys.argv)
