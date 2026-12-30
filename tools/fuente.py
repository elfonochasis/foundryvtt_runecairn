"""Dibuja «Bautasteinn», la tipografía de títulos del sistema: palos rectos, como tallados en piedra.

Cada letra son trazos rectos en una retícula de 10 de alto; aquí se engordan y se guardan en WOFF2.
Uso: python3 tools/fuente.py
"""
import pathlib
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely.geometry import LineString, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

SALIDA = pathlib.Path(__file__).resolve().parents[1] / "fonts/bautasteinn.woff2"
U, G = 70, 1.35  # unidades por paso de retícula y grosor del trazo
L = {
    "A": "0,0 0,6.6 2.1,10 4.2,6.6 4.2,0|0,3 4.2,4.6", "B": "0,0 0,10 3.4,7.8 0,5.4 3.8,2.6 0,0", "C": "3.8,10 0,6.4 0,3.6 3.8,0",
    "D": "0,0 0,10 2,10 4,7 4,3 2,0 0,0 0,2", "E": "3.5,10 0,8.4 0,0 3.5,0|0,5.4 3,6.6", "F": "0,0 0,10|0,6.6 3.4,10|0,3.4 3.2,6.6",
    "G": "3.9,10 0,6.4 0,3.6 3.9,0 3.9,4.6 2,4.6", "H": "0,0 0,10|4,0 4,10|0,6.2 4,4", "I": "0,0 0,10", "J": "2.6,10 2.6,2.6 0,0",
    "K": "0,0 0,10|3.7,10 0,4.8 3.9,0", "L": "0,10 0,0 3.4,1.4", "M": "0,0 0,10 2.6,5.8 5.2,10 5.2,0", "N": "0,0 0,10 4,1.6|4,0 4,10",
    "O": "2.1,10 0,6.9 0,3.1 2.1,0 4.2,3.1 4.2,6.9 2.1,10 0,6.9", "P": "0,0 0,10 3.8,7.2 0,4.2", "Q": "2.1,10 0,6.9 0,3.1 2.1,0 4.2,3.1 4.2,6.9 2.1,10 0,6.9|2.4,2.8 4.6,-1",
    "R": "0,0 0,10 3.7,7.4 0,4.8 3.9,0", "S": "3.7,10 0,7.4 3.7,3 0,0", "T": "2.2,0 2.2,10|0,7.6 2.2,10 4.4,7.6", "U": "0,10 0,2 2.6,0 4,1.6|4,0 4,10",
    "V": "0,10 2.1,0 4.2,10", "W": "0,10 0,0 2.6,4.2 5.2,0 5.2,10", "X": "0,0 4,10|0,10 4,0", "Y": "2.1,0 2.1,4.8|0,10 2.1,4.8 4.2,10", "Z": "0,10 3.8,10 0,0 3.8,0",
    "Æ": "0,0 2.6,10 6,10|2.6,10 2.6,0 6,0|.9,3.6 2.6,3.6|2.6,5 5.4,5.8", "Ð": "0,0 0,10 2,10 4,7 4,3 2,0 0,0 0,2|-1.2,5 1.8,5", "Þ": "0,0 0,10|0,8 3.6,5.6 0,2.8",
    "Ø": "2.1,10 0,6.9 0,3.1 2.1,0 4.2,3.1 4.2,6.9 2.1,10 0,6.9|0,0 4.2,10", "ẞ": "0,0 0,10 3.4,7.8 1.6,5.8 3.8,2.6 1.6,0",
    "0": "2,10 0,6.9 0,3.1 2,0 4,3.1 4,6.9 2,10 0,6.9", "1": "0,7.4 2,10 2,0", "2": "0,7.6 1.9,10 3.8,7.6 0,0 3.9,0", "3": "0,10 3.8,10 1.2,6 3.8,3 0,0",
    "4": "2.8,10 0,3.2 4.4,3.2|3.1,5.4 3.1,0", "5": "3.6,10 0,10 0,5.6 3.8,3.2 0,0", "6": "3.4,10 0,5 0,2.4 2,0 4,2.6 2,5.2 0,3.2", "7": "0,10 3.8,10 1.2,0",
    "8": "2,5.4 0,7.8 2,10 4,7.8 2,5.4 0,2.6 2,0 4,2.6 2,5.4 0,7.8", "9": "0,0 4,5 4,7.6 2,10 0,7.4 2,4.8 4,6.8", "-": "0,4.6 2.4,5.4", "–": "0,5 4,5", "+": "0,5 4,5|2,3 2,7", "/": "0,0 3.4,10",
    ".": "0,0 0,1.3", ",": ".5,1.3 0,-1.4", ":": "0,1.6 0,2.9|0,6.4 0,7.7", "'": "0,10 0,7.6", "’": "0,10 0,7.6", "!": "0,10 0,3|0,0 0,1.3", "¡": "0,7 0,0|0,8.7 0,10",
    "?": "0,8 1.8,10 3.6,7.8 1.6,5 1.6,3|1.6,0 1.6,1.3", "¿": "3.6,2 1.8,0 0,2.2 2,5 2,7|2,8.7 2,10", "(": "2,11 0,7.6 0,2.4 2,-1", ")": "0,11 2,7.6 2,2.4 0,-1", "&": "4.2,0 .6,7.6 2.2,10 3.6,7.8 0,2.6 1.6,0 4.2,4", "·": "0,4.4 0,5.7",
}
ACENTOS = {"´": "-.3,11.4 1.1,13.4", "¨": "-1,11.8 -1,13.1|1,11.8 1,13.1", "~": "-1.4,11.8 -.4,13 .4,11.8 1.4,13", "°": "0,13.9 -.9,12.6 0,11.3 .9,12.6 0,13.9 -.9,12.6", "¸": ".3,-.4 -.6,-2.2"}
COMP = {"Á": "A´", "É": "E´", "Í": "I´", "Ó": "O´", "Ú": "U´", "Ý": "Y´", "Ñ": "N~", "Ü": "U¨", "Ö": "O¨", "Ä": "A¨", "Å": "A°", "Ç": "C¸"}


def trazos(t, dx=0):
    return [LineString([(float(x) + dx, float(y)) for x, y in (p.split(",") for p in s.split())]) for s in t.split("|")]


def engordar(ls):
    return unary_union([s.buffer(G / 2, cap_style=2, join_style=2, mitre_limit=2.2) for s in ls])


def dibujar(forma, dx):
    pluma = TTGlyphPen(None)
    for p in getattr(forma, "geoms", [forma]):
        p = orient(Polygon(p), -1)
        for anillo in [p.exterior, *p.interiors]:
            pts = [(round((x + dx) * U), round(y * U)) for x, y in anillo.coords[:-1]]
            pluma.moveTo(pts[0]); [pluma.lineTo(q) for q in pts[1:]]; pluma.closePath()
    return pluma.glyph()


def main():
    glifos, avances, mapa = {".notdef": TTGlyphPen(None).glyph(), "space": TTGlyphPen(None).glyph()}, {".notdef": (300, 0), "space": (210, 0)}, {32: "space", 160: "space"}
    formas = {c: engordar(trazos(t)) for c, t in L.items()}
    for c, (b, a) in COMP.items():
        x0, _, x1, _ = formas[b].bounds
        formas[c] = unary_union([formas[b], engordar(trazos(ACENTOS[a], (x0 + x1) / 2))])
    for c, f in formas.items():
        base = formas[COMP[c][0]] if c in COMP else f
        x0, _, x1, _ = base.bounds
        n = f"u{ord(c):04X}"
        glifos[n], avances[n] = dibujar(f, .55 - x0), (round((x1 - x0 + 1.1) * U), 0)
        mapa[ord(c)] = n
        if c == "ẞ": mapa[ord("ß")] = n
        elif c.lower() != c and len(c.lower()) == 1: mapa[ord(c.lower())] = n
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(list(glifos)); fb.setupCharacterMap(mapa); fb.setupGlyf(glifos)
    fb.setupHorizontalMetrics({n: (w, glifos[n].xMin if hasattr(glifos[n], "xMin") else 0) for n, (w, _) in avances.items()})
    fb.setupHorizontalHeader(ascent=980, descent=-180); fb.setupOS2(sTypoAscender=980, sTypoDescender=-180, usWinAscent=1000, usWinDescent=200, sCapHeight=700, sxHeight=700)
    fb.setupNameTable({"familyName": "Bautasteinn", "styleName": "Regular", "licenseDescription": "SIL Open Font License 1.1"}); fb.setupPost()
    fb.font.flavor = "woff2"; fb.save(SALIDA)
    print(SALIDA, SALIDA.stat().st_size)


if __name__ == "__main__":
    main()
