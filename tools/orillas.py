"""Orillas de las láminas: máscaras donde la imagen no se difumina, sino que el rayado del buril se abre hasta desaparecer.
Uso: python3 tools/orillas.py   (Pillow, numpy y scipy)"""
import pathlib
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SALIDA = pathlib.Path(__file__).resolve().parents[1] / "assets/orillas"; SALIDA.mkdir(exist_ok=True)
azar = np.random.default_rng(1889)


def nube(h, w, s): n = nd.gaussian_filter(azar.standard_normal((h, w)), s, mode="wrap"); return n / n.std()


def raya(densidad, angulo, paso):
    """densidad 1 = lleno, 0 = nada; entre medias, trazos que adelgazan y se cortan."""
    h, w = densidad.shape; y, x = np.mgrid[:h, :w].astype(float); a = np.radians(angulo)
    u = x * np.sin(a) + y * np.cos(a) + nube(h, w, 60) * 7 + nube(h, w, 14) * .9            # líneas a pulso
    onda = np.abs((u / paso) % 1 - .5) * 2; largo = nube(h, w, 9) * .10 + nube(h, w, 34) * .13    # cada trazo acaba donde quiere
    d = np.clip(densidad + largo * np.clip(4 * densidad * (1 - densidad), 0, 1), 0, 1)
    d[densidad <= 0] = 0
    return np.clip((d * 1.12 - onda) * paso / 1.6 + .5, 0, 1) * (d > .04)


def guarda(n, d, angulo, paso=6.5):
    m = np.maximum(raya(d, angulo, paso), raya(np.clip(d * 1.9 - .9, 0, 1), angulo + 62, paso))   # donde aún hay cuerpo, trama cruzada
    m = np.where(d >= .995, 1, m); im = Image.new("RGBA", (d.shape[1], d.shape[0])); im.putalpha(Image.fromarray((m * 255).astype("uint8"))); im.save(SALIDA / f"{n}.webp", lossless=False, quality=60, alpha_quality=70, method=6)


def rampa(v, a, b): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


y, x = np.mgrid[0:1000, 0:1100] / np.array([1000, 1100])[:, None, None]
# Retrato: sale por arriba y por la izquierda de la ventana; se deshace hacia la derecha y hacia abajo.
# Arriba llega lejos; a la altura de los datos se recoge antes de tocarlos.
fin = .93 - .33 * rampa(y, .06, .32); n = nube(1000, 1100, 70) * .022; guarda("retrato", (1 - rampa(x + n, fin - .30, fin)) * (1 - rampa(y + n * 1.4 - (x - .3) * .12, .62, .99)), 28)
# Cabecera de monstruo: a sangre por tres lados, se deshace por abajo.
y, x = np.mgrid[0:760, 0:1240] / np.array([760, 1240])[:, None, None]
guarda("cabecera", 1 - rampa(y + (x - .5) ** 2 * .35 + nube(760, 1240, 70) * .03, .46, .98), 18)
y, x = np.mgrid[0:480, 0:480] / 480
guarda("medalla", 1 - rampa(np.hypot(x - .5, y - .5) * 2, .62, .99), 35, 9)
y, x = np.mgrid[0:600, 0:400] / np.array([600, 400])[:, None, None]
guarda("pie", 1 - rampa(y, .5, .92), 18, 7)
