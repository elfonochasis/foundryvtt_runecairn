"""Saca de libros en dominio público los grabados del sistema y los deja listos en assets/.

- Objetos: Paul Du Chaillu, *The Viking Age* (1889), escaneado en Archive.org. Cada pieza se separa de la página por su silueta.
- Criaturas sin lámina en el Bestiario: H. J. Ford, Figuier, Holbein y otros, desde Project Gutenberg.
Uso: python3 tools/grabados.py [carpeta de descargas]     (necesita Pillow, numpy, scipy y @iconify-json/game-icons)
"""
import io, json, pathlib, subprocess, sys, urllib.request
import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage as nd

RAIZ = pathlib.Path(__file__).resolve().parents[1]
CACHE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/grabados"); CACHE.mkdir(parents=True, exist_ok=True)
TOMOS = {"1": ("vikingageearlyhi01duch", 27), "2": ("vikingageearlyhi21890duch", 13)}  # tomo: (escaneo, páginas antes de la 1)
TINTA, HUESO = np.array([22, 19, 17.]), np.array([240, 233, 217.])


def baja(url, nombre):
    f = CACHE / nombre
    if not f.exists() or f.stat().st_size < 500:
        f.write_bytes(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "runecairn-foundry"}), timeout=180).read())
    return f


# ---------- Objetos ----------
def limpia(f):
    """0 es tinta y 1 papel, sin el tono ni las sombras del escaneo."""
    g = np.asarray(Image.open(f).convert("L")).astype(float)
    s = Image.fromarray(g.astype("uint8")).resize((g.shape[1] // 8, g.shape[0] // 8), Image.BOX)
    p = nd.gaussian_filter(nd.percentile_filter(np.asarray(s).astype(float), 88, size=41), 14)
    p = np.asarray(Image.fromarray(p.astype("uint8")).resize((g.shape[1], g.shape[0]), Image.BICUBIC)).astype(float)
    return np.clip((np.clip(g / np.maximum(p, 40), 0, 1.05) - .30) / .56, 0, 1)


PAGINAS = {}
def pagina(k):
    """La página limpia y sus piezas: [(x0, y0, x1, y1, etiqueta)]."""
    if k not in PAGINAS:
        t, n = k.split("-"); ident, salto = TOMOS[t]
        v = limpia(baja(f"https://archive.org/download/{ident}/page/n{int(n) + salto}_w1800.jpg", f"{k}.jpg"))
        m = v < .6; m[:40] = m[-40:] = False; m[:, :30] = m[:, -30:] = False
        l, _ = nd.label(nd.binary_dilation(m, iterations=5)); out = []
        for i, s in enumerate(nd.find_objects(l)):
            h, w = s[0].stop - s[0].start, s[1].stop - s[1].start
            if max(h, w) >= 220 and min(h, w) >= 62 and (l[s] == i + 1).sum() >= 14000: out.append((s[1].start, s[0].start, s[1].stop, s[0].stop, i + 1))
        PAGINAS[k] = v, l, out
    return PAGINAS[k]


def silueta(v, cierre=14, hueco=False):
    t = v < .55; s = nd.binary_closing(t, iterations=cierre) if cierre else t
    if not hueco: s = nd.binary_fill_holes(s)
    s = nd.binary_opening(s, iterations=3)
    l, n = nd.label(s)  # solo la mancha mayor: fuera números de figura y motas
    if n > 1: tam = nd.sum(s, l, range(1, n + 1)); s = np.isin(l, 1 + np.flatnonzero(tam > tam.max() * .06))
    return s


def recorte(k, giro=0, caja=None, cierre=14, hueco=False):
    p, j = k.split("."); v, l, piezas = pagina(p); x0, y0, x1, y1, i = piezas[int(j)]
    v = np.where(l[y0:y1, x0:x1] == i, v[y0:y1, x0:x1], 1)
    if caja: h, w = v.shape; v = v[int(caja[1] * h):int(caja[3] * h), int(caja[0] * w):int(caja[2] * w)]
    v = np.pad(v, 24, constant_values=1); s = silueta(v, cierre, hueco); a = np.clip((nd.gaussian_filter(s.astype(float), 1) - .35) / .5, 0, 1)
    media = v[s].mean()
    if media < .4: v = nd.gaussian_filter(v, 1.6) ** (np.log(.46) / np.log(max(media, .05))) * .7 + v * .3  # el hierro muy negro se aclara para que se lea sobre negro
    im = Image.fromarray(np.dstack([TINTA + (HUESO - TINTA) * v[..., None], a * 255]).clip(0, 255).astype("uint8"), "RGBA")
    if giro: im = im.rotate(giro, expand=True, resample=Image.BICUBIC)
    return im.crop(im.getchannel("A").getbbox())


def guarda(im, ruta, lado, q=84):
    im = im.copy(); im.thumbnail((lado, lado), Image.LANCZOS); f = RAIZ / "assets" / f"{ruta}.webp"; f.parent.mkdir(parents=True, exist_ok=True); im.save(f, quality=q, method=6)


GLIFOS = json.loads((RAIZ / "node_modules/@iconify-json/game-icons/icons.json").read_text())["icons"]
def glifo(nombre, lado):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{lado}" height="{lado}" viewBox="0 0 512 512">{GLIFOS[nombre]["body"]}</svg>'
    png = subprocess.run(["rsvg-convert", "-w", str(lado)], input=svg.encode(), capture_output=True, check=True).stdout
    return np.asarray(Image.open(io.BytesIO(png)).convert("RGBA").getchannel("A")).astype(float) / 255


def tallado(nombre, k="2-88.2", caja=(.46, .36, .68, .62)):
    """Lo que el libro no trae: la forma, rellena con la trama de una pieza grabada."""
    L = 700; g = glifo(nombre, L); p, j = k.split("."); v, _, ps = pagina(p); x0, y0, x1, y1, _i = ps[int(j)]; w, h = x1 - x0, y1 - y0
    t = Image.fromarray((v[y0 + int(caja[1] * h):y0 + int(caja[3] * h), x0 + int(caja[0] * w):x0 + int(caja[2] * w)] * 255).astype("uint8")).resize((L, L), Image.LANCZOS)
    d = nd.distance_transform_edt(g > .5); borde = np.clip(1 - np.abs(d - 5) / 5, 0, 1); luz = np.clip(np.asarray(t) / 255 * .75 + .3, 0, 1) * (1 - borde)
    return Image.fromarray(np.dstack([TINTA + (HUESO - TINTA) * luz[..., None], g * 255]).clip(0, 255).astype("uint8"), "RGBA")


FONDO = {}
def conjuro(escuela, nombre):
    """El signo del conjuro, tallado y pintado: piedra (vidente), tabla (escalda) o estela al rojo (piromante)."""
    k, color, y, tam = {"seer": ("1-169.0", (24, 78, 128), .5, .74), "skald": ("1-201.0", (126, 78, 0), .5, .66), "pyre": ("1-352.0", (190, 38, 14), .45, .95)}[escuela]
    if k not in FONDO: im = recorte(k); im.thumbnail((640, 640), Image.LANCZOS); FONDO[k] = im
    im = FONDO[k].copy(); L = int(min(im.size) * tam); g = glifo(nombre, L); x0, y0 = (im.width - L) // 2, int(im.height * y - L / 2)
    a = np.asarray(im).astype(float).copy(); z = a[y0:y0 + L, x0:x0 + L, :3]
    halo = np.clip(nd.gaussian_filter(g, 9) * 1.5, 0, 1)[..., None]; z[:] = z * (1 - halo * .92) + HUESO * halo * .92      # se alisa la piedra alrededor del signo
    canto = np.clip(nd.gaussian_filter(np.roll(g, (3, 3), (0, 1)), 1) - g, 0, 1)[..., None]; z[:] = z * (1 - canto * .7)
    z[:] = z * (1 - g[..., None]) + np.array(color) * g[..., None]
    return Image.fromarray(a.clip(0, 255).astype("uint8"), "RGBA")


OBJETOS = {  # clave del equipo: pieza de The Viking Age (tomo-página.pieza) o forma tallada
    "ash-spear": "1-225.2", "bearded-axe": "2-90.0", "broad-axe": "2-88.2", "hand-axe": "1-226.2", "cudgel": "1-226.0", "fire-grippers": "=gauntlet", "blacksmith-hammer": "1-354.0", "hunting-knives": "2-277.3",
    "elm-longbow": "=high-shot", "breaking-maul": "1-354.2", "seax": "2-80.2", "elm-shortbow": "=pocket-bow", "stone-sling": "=sling", "hewing-spear": "1-214.3", "yew-staff": "1-214.0", "grave-sword": "2-67.0", "steel-sword": "2-70.0",
    "fur-cloak": "1-91.4", "stout-linen": "1-200.0", "plated-leather": "=leather-armor", "quilted-cloth": "1-200.2", "reindeer-hide": "1-91.3", "chain-mail": "1-215.1", "laced-iron-plate": "=scale-mail", "iron-helmet": "2-151.3", "leather-hood": "1-91.1",
    "buckler": "1-114.0", "linden-wood-shield": "1-184.0", "kite-shield": "=shield", "dried-apple": "=shiny-apple", "beaststone": "2-314.3", "bleached-jawbone": "1-258.5", "chalk": "=stone-block", "chisel": "1-226.3", "effigy-stone": "2-77.0",
    "face-paint": "1-142.0", "fire-oil": "1-280.0", "horn": "1-104.1", "kindled-bale": "1-217.0", "lantern-oil": "=old-lantern", "leather-rucksack": "=knapsack", "lockpicks": "2-362.1", "memento-of-defeat": "2-66.7", "pole-10ft": "1-225.1",
    "quill-ink": "=quill-ink", "rope-25ft": "=rope-coil", "runic-focus": "2-328.2", "sack": "=swap-bag", "sacred-waters": "1-142.1", "sacrificial-bundle": "1-201.2", "skeleton-key": "2-231.2", "spike": "2-171.2", "tar": "1-142.2", "torch": "=primitive-torch",
    "large-trap": "=wolf-trap", "net": "=fishing-net", "pick": "1-226.4", "saw": "=hand-saw", "sacred-stockfish": "=fish-corpse",
    "eye-of-odinn": "2-343.2", "mischief-horn": "1-242.0", "mistletoe-dart": "1-228.6", "skull-beacon": "1-258.3", "staff-of-walking-weald": "1-214.2", "iron-ring": "1-119.1", "red-berserkr-ring": "1-254.3", "ring-of-the-mists": "2-77.5", "sylva-s-ring": "1-119.2",
}
CALADAS = {"horn", "skeleton-key", "blacksmith-hammer", "breaking-maul", "runic-focus", "lockpicks"}  # su hueco deja ver el fondo
# Armas largas: cruzan la hoja de lado a lado. El número es el giro.
ANCHAS = {"ash-spear": -90, "hand-axe": 90, "cudgel": 90, "seax": 90, "hewing-spear": 90, "yew-staff": 90, "steel-sword": 90, "hunting-knives": 0}
ANCHAS_DE = {"grave-sword": ("2-74.1", 90), "broad-axe": ("2-88.2", 0), "spell-lightning-spear": ("1-225.2", -90), "spell-seidr-spear": ("1-214.1", 90), "spell-swaying-spear": ("1-225.0", 90)}
PARTES = {"escudo": ("1-184.0", {}), "cuerno": ("1-242.2", {}), "caldero": ("1-263.0", {}), "mascara": ("1-212.5", {}), "fatiga-1": ("1-352.0", {}), "fatiga-2": ("1-182.2", {"giro": -90}), "alma": ("1-201.3", {"hueco": True, "cierre": 6})}

# ---------- Criaturas ----------
G = lambda libro, f: (f"https://www.gutenberg.org/cache/epub/{libro}/images/{f}", f"{libro}-{f}")
CRIATURAS = {  # clave del bestiario: (libro, lámina, recorte en fracciones)
    "giant-ant": (45596, "f360.jpg", None), "auroch": (28314, "0297.png", (.03, .04, .97, .9)), "bandit": (24624, "p059.png", (.04, .03, .96, .92)), "cave-bear": (38208, "asb20.jpg", None), "fire-beetle": (45596, "f447.jpg", None), "wild-boar": (42508, "i_235.jpg", (.4, 0, 1, 1)), "boarskin": ("2-291.7", None, None),
    "brigand": (24624, "p033.png", (.04, .03, .96, .92)), "sabre-tooth-cat": (34098, "177.jpg", (.03, .1, .97, 1)), "panther": (38208, "asb06.jpg", (.15, .02, .85, .5)), "spined-catfish": (47626, "i_660.jpg", None), "cave-locust": (45596, "f308.jpg", None), "bone-colossus": (21790, "p104-t.png", (.4, .3, .98, .97)), "giant-centipede": (47626, "i_333.jpg", None),
    "ghost-colossus": (33571, "i033.jpg", (.04, .03, .96, .95)), "stone-colossus": (41283, "i115.jpg", None), "thunder-colossus": (28497, "p230.jpg", None), "infested-corpse": (21790, "p054-t.png", (.04, .3, .75, .97)), "giant-crab": (47626, "i_548.jpg", None), "cultist": (28314, "0146.png", (.04, .03, .96, .88)), "cormorant": (45873, "i_305.jpg", None), "wild-dog": (38208, "asb46.jpg", None),
    "bone-demon": (24624, "p327.png", (.04, .03, .96, .9)), "fire-demon": (24624, "p079.png", (.04, .03, .96, .94)), "frost-demon": (28314, "0264.png", (.05, .04, .95, .88)), "stone-demon": (33571, "i068.jpg", (.03, .02, .97, .6)), "draugr": (28314, "0301.png", (.08, .05, .95, .85)), "duergar": (33571, "i099.jpg", (.12, .08, .88, .92)), "dwarf": (41283, "i172.jpg", None),
    "elf": (31201, "bfb34.jpg", (.08, .06, .92, .9)), "dark-elf": (28314, "0126.png", (.03, .02, .97, .88)), "thorned-elk": (28096, "i047.png", (.05, .04, .8, .84)), "fallsdweller": (28314, "0150.png", (.05, .04, .95, .88)), "gargoyle": (28314, "0120.png", (.12, .06, .88, .88)), "ghost": (28314, "0193.png", (.05, .04, .95, .88)), "hawk": (45873, "i_627.jpg", None), "hitchhiker": (24624, "p100.png", (.03, .04, .97, .84)),
    "fire-jotunn": (28497, "p002.jpg", None), "frost-jotunn": (41283, "i086.jpg", None), "wildwood-jotunn": (36532, "ofb04.jpg", (.06, .04, .94, .86)), "headless-jotunn": (31201, "bfb24.jpg", (.04, .03, .96, .9)), "lindworm": (24624, "p367.png", (.04, .03, .96, .92)), "lynx": (34098, "165.jpg", (.03, .1, .97, 1)), "lynxskin": (24624, "p019.png", (.04, .04, .96, .9)), "mastodon": (39723, "illo356.png", None),
    "mimic": (28314, "0284.png", (.35, .05, .97, .8)), "moose": (61398, "i_039.jpg", (.03, .3, .97, .8)), "muskox": (61398, "i_040.jpg", None), "grave-newt": (45873, "i_051.jpg", None), "niflmare": (28497, "p222.jpg", None), "giant-octopus": (47626, "i_522.jpg", None), "bone-ooze": (47626, "i_224.jpg", None), "fire-ooze": (47626, "i_248.jpg", None), "poison-ooze": (47626, "i_246.jpg", None), "purple-ooze": (47626, "i_280.jpg", None), "shield-ooze": (47626, "i_245.jpg", None),
    "otter": (34098, "073.jpg", (.05, .06, .95, .9)), "giant-scorpion": (42508, "i_263.jpg", None), "seafolk": (33571, "i093.jpg", (.04, .03, .96, .95)), "sealhead": (42508, "i_236.jpg", None), "sea-reek": (42508, "i_218.jpg", None), "shade": (28314, "0132.png", (.03, .04, .97, .84)), "shambling-mound": (28314, "0273.png", (.04, .04, .96, .84)), "skeleton": (21790, "p128-t.png", (.04, .04, .96, .96)), "bonewheel-skeleton": (21790, "p140-t.png", (.04, .04, .96, .96)), "giant-skeleton": (21790, "p108-t.png", (.35, .04, .97, .96)),
    "adder": (45873, "i_111.jpg", None), "crushing-snake": (45873, "i_082.jpg", None), "giant-spider": (72233, "fig210.jpg", (.18, 0, 1, 1)), "realm-spider": (72233, "fig214.jpg", (.3, .36, .72, .95)), "treant": (28096, "i033.png", (.05, .04, .95, .9)), "troll": (33547, "i059.jpg", (.04, .03, .96, .86)), "rock-troll": (36532, "ofb35.jpg", (.05, .04, .95, .9)), "wayfaring-turtle": (45873, "i_196.jpg", None), "river-turtle": (45873, "i_181.jpg", None),
    "warg": (28497, "p092.jpg", None), "heather-backed-whale": (61398, "i_060.jpg", None), "wolf": (31201, "bfb13.jpg", (.4, .4, .97, .95)), "white-worm": (45873, "i_122.jpg", None), "wolverine": (34098, "183.jpg", (.02, .12, .98, .96)),
}


def lamina(clave, libro, f, caja):
    if f is None: im = ImageOps.grayscale(Image.alpha_composite(Image.new("RGBA", (r := recorte(libro)).size, "white"), r))
    else: im = Image.open(baja(*G(libro, f))).convert("L")
    if caja: w, h = im.size; im = im.crop((int(caja[0] * w), int(caja[1] * h), int(caja[2] * w), int(caja[3] * h)))
    v = np.asarray(ImageOps.autocontrast(im, cutoff=(1, 3))).astype(float)[..., None] / 255
    im = Image.fromarray((TINTA + (HUESO - TINTA) * v).astype("uint8"))
    if max(im.size) < 700: k = 700 / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    guarda(im, f"criaturas/{clave}", 760, 74)
    return im


def redonda(im, clave, foco=(.5, .4)):
    """Ficha redonda para el tablero, con borde rojo."""
    from PIL import ImageDraw
    L = 1024; lado = min(im.size); x = int((im.width - lado) * foco[0]); y = int((im.height - lado) * foco[1])
    r = im.convert("RGB").crop((x, y, x + lado, y + lado)).resize((L, L), Image.LANCZOS).convert("RGBA"); m = Image.new("L", (L, L)); ImageDraw.Draw(m).ellipse((8, 8, L - 8, L - 8), fill=255); r.putalpha(m)
    ImageDraw.Draw(r).ellipse((8, 8, L - 8, L - 8), outline="#a5170f", width=44); guarda(r, f"fichas/{clave}", 256)


def main():
    datos = json.loads(subprocess.run(["node", "--input-type=module", "-e", 'import * as O from "./tools/objetos.mjs"; import { claveDe } from "./tools/contenido.mjs"; console.log(JSON.stringify(O.CONJUROS.map(c => [claveDe(c).replace(":", "-"), c.s.school, c.glifo])))'], cwd=RAIZ, capture_output=True, check=True, text=True).stdout)
    solo = set(sys.argv[2:])  # claves sueltas, para rehacer solo esas
    for d in (OBJETOS, ANCHAS, ANCHAS_DE, PARTES, CRIATURAS):
        for k in [k for k in d if solo and k not in solo]: del d[k]
    for k, o in OBJETOS.items(): guarda(tallado(o[1:]) if o[0] == "=" else recorte(o, (45 if ANCHAS[k] else 40) if k in ANCHAS else 0, hueco=k in CALADAS), f"piezas/{k}", 420)
    for k, giro in ANCHAS.items(): guarda(recorte(OBJETOS[k], giro), f"piezas/ancha-{k}", 1300)
    for k, (o, giro) in ANCHAS_DE.items(): guarda(recorte(o, giro), f"piezas/ancha-{k}", 1300)
    for k, (o, op) in PARTES.items(): guarda(recorte(o, **op), f"piezas/parte-{k}", 700)
    for k, escuela, g in datos: guarda(conjuro(escuela, g), f"piezas/{k}", 420)
    for k, l, alto in [("warrior", "arte/guerrero", .05), ("skald", "arte/escaldo", .3), ("scout", "arte/explorador", .05), ("seer", "arte/vidente", .1), ("berserkr", "criaturas/bearskin", .4), ("pyre", "arte/piromante", .2), ("", "arte/nave", .15)]:
        if not solo: redonda(Image.alpha_composite(Image.new("RGBA", (r := Image.open(RAIZ / f"assets/{l}.webp").convert("RGBA")).size, "white"), r), f"clase-{k}", (.5, alto))
    for k, (libro, f, caja) in CRIATURAS.items(): redonda(lamina(k, libro, f, caja), k)


if __name__ == "__main__": main()
