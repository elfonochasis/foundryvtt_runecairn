"""Saca de los PDF del juego las ilustraciones de licencia abierta y las deja listas en assets/.

- Bestiario: tintas de Kim Diaz Holm, CC BY 4.0 (las páginas que lista su página de créditos).
- Wardensaga: grabados de dominio público (George Roux, H. J. Ford, S. H. Vedder, L. Speed…).
Uso: python3 tools/arte.py <Bestiary.pdf> <Wardensaga.pdf>
"""
import io, pathlib, sys
import numpy as np
import pymupdf
from PIL import Image, ImageDraw, ImageOps

RAIZ = pathlib.Path(__file__).resolve().parents[1]
CRIATURAS = {  # página impresa: criatura
    6: "bat-vampire", 7: "bearskin", 8: "bee-raven", 9: "brookdweller", 10: "bull-of-the-stone", 12: "colossus-draugr", 13: "colossus-fire",
    14: "colossus-frost", 17: "cultist-hanged", 18: "deathseer", 19: "death-warden", 23: "dragon-of-the-mists", 24: "eagle-of-the-glacier",
    28: "helworm", 29: "hidden-folk", 30: "homefolk", 33: "jotunn-of-ash", 35: "many-mouthed-howler", 36: "mirth", 37: "muspelhound",
    39: "ogre", 42: "sasquatch", 43: "reaver", 48: "seer-grim", 49: "seer-swamp", 50: "shade-faded", 52: "spider-corpse", 56: "viking",
    57: "vampire", 61: "wolfskin"}
LAMINAS = {7: "vidente", 9: "espada", 23: "raiz", 33: "guerrero", 34: "explorador", 43: "escaldo", 44: "piromante", 77: "nave"}


def mayor(doc, pagina):
    """La imagen más grande de una página, con su máscara como transparencia."""
    p = doc[pagina]
    im = max(p.get_images(full=True), key=lambda i: i[2] * i[3])
    px = Image.open(io.BytesIO(doc.extract_image(im[0])["image"])).convert("RGB")
    if im[1]:
        px.putalpha(Image.open(io.BytesIO(doc.extract_image(im[1])["image"])).convert("L").resize(px.size))
    return px


# Centro del retrato en cada lámina (fracción de ancho y alto) y lado del recorte, para la ficha redonda.
FOCO = {"bull-of-the-stone": (.45, .45, .62), "colossus-draugr": (.5, .22, .36), "colossus-fire": (.52, .45, .5), "colossus-frost": (.5, .4, .5), "death-warden": (.5, .22, .4), "dragon-of-the-mists": (.55, .62, .55), "eagle-of-the-glacier": (.5, .3, .6),
        "homefolk": (.42, .3, .5), "muspelhound": (.36, .5, .5), "hidden-folk": (.5, .27, .4), "jotunn-of-ash": (.62, .3, .46), "many-mouthed-howler": (.62, .33, .5), "reaver": (.5, .48, .62), "sasquatch": (.58, .22, .42), "shade-faded": (.5, .2, .36), "spider-corpse": (.42, .5, .5), "viking": (.5, .25, .42), "bearskin": (.52, .36, .55), "wolfskin": (.5, .5, .6), "vampire": (.48, .46, .6)}


def ficha(im, nombre):
    """Ficha redonda: la lámina sobre papel, con el borde rojo del bestiario."""
    x, y, k = FOCO.get(nombre, (.5, .42, .62))
    lado = k * max(im.size); caja = (x * im.width - lado / 2, y * im.height - lado / 2, x * im.width + lado / 2, y * im.height + lado / 2)
    base = Image.new("RGBA", im.size, "white"); base.alpha_composite(im)
    L = 1024; r = base.convert("RGB").transform((L, L), Image.EXTENT, caja, Image.BICUBIC, fillcolor="white").convert("RGBA")
    m = Image.new("L", (L, L)); ImageDraw.Draw(m).ellipse((8, 8, L - 8, L - 8), fill=255); r.putalpha(m)
    ImageDraw.Draw(r).ellipse((8, 8, L - 8, L - 8), outline="#a5170f", width=52)
    r.resize((256, 256), Image.LANCZOS).save(RAIZ / f"assets/fichas/{nombre}.webp", quality=84, method=6)


def granito():
    """Grano de granito que encaja consigo mismo por los cuatro lados, para que no se vea la junta."""
    g, n = np.random.default_rng(1), 640
    f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None, :]) * n; f[0, 0] = 1
    capa = lambda e, corte: (lambda z: z / z.std())(np.fft.ifft2(np.fft.fft2(g.normal(size=(n, n))) * f ** -e * (f > corte)).real)
    v = 212 + 3.2 * capa(1.3, 6) + 4.2 * capa(.35, 40); motas = capa(.8, 30)
    v = np.where(motas > 2.5, v - 26, np.where(motas < -2.7, v + 20, v))
    Image.fromarray(np.stack([v - 2, v + 1, v - 2], -1).clip(0, 255).astype("uint8")).save(RAIZ / "assets/arte/granito.webp", quality=70, method=6)


def main(bestiario, wardensaga):
    (RAIZ / "assets/fichas").mkdir(exist_ok=True)
    granito()
    b, w = pymupdf.open(bestiario), pymupdf.open(wardensaga)
    for pag, nombre in CRIATURAS.items():
        im = mayor(b, pag + 1).convert("RGBA")
        caja = im.getchannel("A").getbbox()
        im = im.crop(caja)
        im.thumbnail((720, 720), Image.LANCZOS)
        im.save(RAIZ / f"assets/criaturas/{nombre}.webp", quality=80, method=6)
        ficha(im, nombre)
    for pag, nombre in LAMINAS.items():
        im = mayor(w, pag + 1).convert("L")
        im = ImageOps.autocontrast(im, cutoff=1)
        im.thumbnail((1000, 1400), Image.LANCZOS)
        im.save(RAIZ / f"assets/arte/{nombre}.webp", quality=72, method=6)


if __name__ == "__main__":
    main(*sys.argv[1:3])
