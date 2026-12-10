"""Portada del README de PC-2027.

Negro. Una línea de luz barre la escena y deja la radiografía del equipo. Otra pasada revela el
equipo real, apagado. Se enciende la corona del disipador y luego cada ventilador. Unos segundos de
color y vuelve a la oscuridad: así el loop no tiene costura.

    uv run --with pillow --with numpy python portada.py cuadros media [--cuadros=0,60,...]
"""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FR, OUT = sys.argv[1], sys.argv[2]
W, H = 1840, 920
FPS, T = 30, 12.0
N = int(FPS * T)
IGN = 4.9                                   # encendido (fijo en la captura)
LED = [0, .55, .95, 1.25, 1.5, 1.7, 1.88, 2.04, 2.18]   # el GameMax y los ocho ventiladores
SCAN1 = (.7, 2.5)                           # negro -> radiografía
SCAN2 = (3.4, 4.8)                          # radiografía -> equipo real
OSCURO = (10.6, 11.9)                       # todo vuelve al negro
X0, X1 = 640, W

FD = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'node_modules', '@fontsource-variable')
SANS = FD + '/geist/files/geist-latin-wght-normal.woff2'
MONO = FD + '/geist-mono/files/geist-mono-latin-wght-normal.woff2'


def fuente(ruta, tam, peso):
    f = ImageFont.truetype(ruta, tam)
    try:
        f.set_variation_by_axes([peso])
    except Exception:
        pass
    return f


F_TIT = fuente(SANS, 132, 250)
F_MONO = fuente(MONO, 20, 400)
F_MONO_S = fuente(MONO, 19, 420)

MENTA = np.array([95, 227, 192]) / 255
BLANCO = np.array([236, 240, 239]) / 255
PAGINA = {'dark': (13, 17, 23), 'light': (255, 255, 255)}


def suave(k):
    k = min(1, max(0, k))
    return k * k * (3 - 2 * k)


ESC, OX, OY = .92, 150, 58


def leer(pasada, i):
    im = Image.open(os.path.join(FR, pasada, f'{i:04d}.jpg')).convert('RGB')
    a = np.asarray(im, np.float32)
    piso = 4
    if pasada == 'rayos':
        # la radiografía trae un resplandor violeta de fondo: se apaga todo lo que no tiene verde
        k = np.clip((a[..., 1:2] - 20) / 18, 0, 1)
        a = a * (k * k * (3 - 2 * k))
    im = Image.fromarray(np.clip((a - piso) * (255 / (255 - piso)), 0, 255).astype(np.uint8))
    lienzo = Image.new('RGB', (W, H))
    lienzo.paste(im.resize((round(W * ESC), round(H * ESC)), Image.LANCZOS), (OX, OY))
    return np.asarray(lienzo, np.float32) / 255 * BORDE


yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
# los bordes del cuadro del equipo se desvanecen: nunca se ve un rectángulo
_u = np.clip(np.minimum(xx - OX, OX + W * ESC - xx) / 260, 0, 1)
_v = np.clip(np.minimum(yy - OY, OY + H * ESC - yy) / 90, 0, 1)
BORDE = (_u * _u * (3 - 2 * _u) * _v * _v * (3 - 2 * _v))[..., None]
NEGRO = np.zeros((H, W, 3), np.float32)


def pos(t, tramo):
    a, b = tramo
    return X0 + (X1 - X0 + 160) * suave((t - a) / (b - a)) - 80


def escena(t, i):
    """(imagen, escáner o None)."""
    if t < SCAN1[0]:
        return NEGRO, None
    if t <= SCAN1[1]:
        x = pos(t, SCAN1)
        m = np.clip((x - xx[0]) / 30 + .5, 0, 1)[None, :, None]
        return leer('rayos', i) * m, (x, t - SCAN1[0])
    if t < SCAN2[0]:
        return leer('rayos', i), None
    if t <= SCAN2[1]:
        x = pos(t, SCAN2)
        m = np.clip((x - xx[0]) / 30 + .5, 0, 1)[None, :, None]
        return leer('rgb', i) * m + leer('rayos', i) * (1 - m), (x, t - SCAN2[0])
    img = leer('rgb', i)
    if t >= OSCURO[0]:
        img = img * (1 - suave((t - OSCURO[0]) / (OSCURO[1] - OSCURO[0])))
    return img, None


def linea(img, x, edad):
    """Una línea finísima de luz menta, con algo de bruma, más intensa sobre el equipo."""
    d = np.abs(xx[0] - x)
    perfil = np.exp(-(d / 1.6) ** 2) + np.exp(-(d / 26) ** 2) * .22 + np.exp(-(d / 140) ** 2) * .05
    lum = np.asarray(Image.fromarray((img.mean(2) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(50)), np.float32) / 255
    vertical = .12 + .88 * np.clip(lum * 8, 0, 1)
    vertical *= np.clip(1 - np.abs(yy[:, 0:1] - H / 2) / (H * .52), 0, 1) ** .5
    k = (perfil[None, :] * vertical)[..., None]
    return img + MENTA * k * (1 - img)


def destello(t):
    t0 = IGN + LED[-1] + .3
    if t < t0 - .05 or t > t0 + 1.2:
        return 0
    return math.exp(-max(0, t - t0) * 4.5) * suave((t - t0 + .05) / .05)


GLIFOS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'


def descifrar(texto, k, semilla):
    r = random.Random(semilla)
    fijos = int(k * len(texto))
    return ''.join(c if j < fijos or c in ' -·/' else r.choice(GLIFOS) for j, c in enumerate(texto))


def espaciado(d, xy, texto, fuente, fill, tracking):
    """Texto con interletra (Pillow no la tiene)."""
    x, y = xy
    for c in texto:
        d.text((x, y), c, font=fuente, fill=fill, anchor='ls')
        x += fuente.getlength(c) + tracking
    return x


def visible(t, entra, sale=OSCURO[0], dur=.5):
    return suave((t - entra) / dur) * (1 - suave((t - sale) / (OSCURO[1] - sale)))


def capa(t, i):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    x0 = 124

    # título: aparece descifrándose cuando pasa el primer escáner
    a = visible(t, SCAN1[0] + .2, dur=.9)
    if a > 0:
        k = suave((t - SCAN1[0] - .2) / 1.4)
        espaciado(d, (x0, 512), descifrar('PC-2027', k, i // 2), F_TIT, (236, 240, 239, int(255 * a)), 14)

    # estado, una sola línea
    if t >= SCAN1[0]:
        if t < IGN:
            pct = min(100, int(100 * (t - SCAN1[0]) / (SCAN2[1] - SCAN1[0] - .2)))
            txt, col = f'SCAN  {pct:03d}%', (95, 227, 192)
        else:
            n = sum(1 for l in LED if t - IGN >= l)
            txt, col = ('ONLINE' if n == len(LED) else f'BOOT  {n}/{len(LED)}'), (236, 240, 239)
        a = visible(t, SCAN1[0], dur=.3)
        espaciado(d, (x0 + 6, 340), txt, F_MONO, col + (int(230 * a),), 6)
        # un trazo fino que crece con el escaneo
        largo = 260 * min(1, max(0, (t - SCAN1[0]) / (SCAN2[1] - SCAN1[0])))
        d.line([(x0 + 6, 362), (x0 + 6 + 260, 362)], fill=(236, 240, 239, int(40 * a)), width=1)
        d.line([(x0 + 6, 362), (x0 + 6 + largo, 362)], fill=col + (int(220 * a),), width=1)

    # ficha, apagada, aparece con el equipo real
    a = visible(t, SCAN2[0] + .3, dur=.8)
    if a > 0:
        espaciado(d, (x0 + 6, 582), 'RYZEN 5 5600X  /  RADEON RX 9070 GRE  /  32 GB DDR4', F_MONO_S, (170, 180, 184, int(235 * a)), 3)

    # firma abajo, siempre muy tenue
    espaciado(d, (x0 + 6, H - 96), 'DRAYZU', F_MONO_S, (120, 128, 132, 150), 6)
    return np.asarray(im, np.float32) / 255


def tarjeta(r=28):
    im = Image.new('L', (W * 3, H * 3), 0)
    ImageDraw.Draw(im).rounded_rectangle((0, 0, W * 3 - 1, H * 3 - 1), r * 3, fill=255)
    return np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255


TARJETA = tarjeta()
# un halo muy leve detrás del equipo, para que la oscuridad tenga profundidad
HALO = np.exp(-(((xx - 1300) / 620) ** 2 + ((yy - 470) / 420) ** 2))[..., None] * np.array([.010, .018, .020])


def cuadro(i, tema):
    t = i / FPS
    img, sc = escena(t, i)
    if sc:
        img = linea(img, sc[0], sc[1])
    f = destello(t)
    if f:
        img = img + (1 - img) * f * .3
    page = np.array(PAGINA['dark'], np.float32) / 255
    base = page + HALO * visible(t, SCAN1[0], dur=1.5)
    out = base + img * (1 - base)
    txt = capa(t, i)
    a = txt[..., 3:4]
    out = txt[..., :3] * a + out * (1 - a)
    if tema == 'light':
        out = out * TARJETA[..., None] + np.array(PAGINA['light'], np.float32) / 255 * (1 - TARJETA[..., None])
    return out


def img8(x):
    return Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8), 'RGB')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    sueltos = [a for a in sys.argv if a.startswith('--cuadros=')]
    if sueltos:
        ids = list(map(int, sueltos[0].split('=')[1].split(',')))
        ims = [img8(cuadro(i, 'dark')).resize((920, 460)) for i in ids]
        cols = 2
        S = Image.new('RGB', (920 * cols, 460 * ((len(ims) + 1) // cols)))
        for k, im in enumerate(ims):
            S.paste(im, ((k % cols) * 920, (k // cols) * 460))
        S.save(os.path.join(OUT, 'hoja.jpg'), quality=88)
        sys.exit(0)
    for tema in ('dark', 'light'):
        grandes, chicos = [], []
        for i in range(N):
            im = img8(cuadro(i, tema))
            grandes.append(im)
            if i % 2 == 0:
                chicos.append(im.resize((920, 460), Image.LANCZOS))
        dst = os.path.join(OUT, f'cover-{tema}')
        grandes[0].save(dst + '.avif', save_all=True, append_images=grandes[1:], duration=round(1000 / FPS), loop=0, quality=60, speed=6)
        chicos[0].save(dst + '.webp', save_all=True, append_images=chicos[1:], duration=round(2000 / FPS), loop=0, quality=72, method=4)
        print(tema, 'avif', round(os.path.getsize(dst + '.avif') / 1e6, 2), 'MB  webp', round(os.path.getsize(dst + '.webp') / 1e6, 2), 'MB', flush=True)
