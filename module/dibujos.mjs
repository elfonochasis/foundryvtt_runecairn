// Dibujos que dependen de los datos: el túmulo del inventario.
import { esc } from "./cartas.mjs";

/** Filas de un túmulo de n piedras, de la base a la cima: 10 piedras son 4, 3, 2 y 1. */
export function filas(n) {
  let r = 1; while (r * (r + 1) / 2 < n) r++;
  const l = []; for (let q = n; q > 0; r--) { l.push(Math.min(r, q)); q -= r; } return l;
}
/** Contorno irregular de una piedra, siempre igual para el mismo hueco. */
function contorno(x, y, w, h, s) {
  const j = i => ((Math.sin((s + 1) * 12.9898 + i * 78.233) * 43758.5453) % 1) * .09;
  return [[.1, .02], [.55, 0], [.9, .06], [1, .4], [.97, .86], [.7, 1], [.25, .98], [.02, .85], [0, .35]].map(([a, b], i) => `${(x + w * (a + j(i) * (a > .5 ? -1 : 1))).toFixed(1)},${(y + h * (b + j(i + 9) * (b > .5 ? -1 : 1))).toFixed(1)}`).join(" ");
}
/** piedras: [{ tipo: "objeto" | "fatiga" | "toxina" | "libre", nombre, id }] */
export function tumulo(piedras, alt) {
  const l = filas(piedras.length), W = 300, base = Math.max(4, l[0] ?? 1), w = (W - 12) / base, h = Math.min(46, w * .62), alto = l.length * h + 34; let i = 0, s = "";
  l.forEach((n, f) => {
    const y = alto - 4 - (f + 1) * h, x0 = (W - n * w) / 2 + (n < (l[f - 1] ?? 99) - 1 ? (f % 2 ? 4 : -4) : 0);
    for (let c = 0; c < n; c++, i++) {
      const p = piedras[i], accion = p.tipo === "libre" ? "sumaFatiga" : p.tipo === "fatiga" ? "restaFatiga" : p.id ? "abrir" : "", px = x0 + c * w + 1, py = y + 1, pw = w - 2, ph = h - 2;
      s += `<g class="rc-canto rc-c-${p.tipo}" ${accion ? `data-action="${accion}"` : ""} ${p.id ? `data-item-id="${p.id}"` : ""}><title>${esc(p.nombre)}</title><polygon points="${contorno(px, py, pw, ph, i)}"/>${p.tipo === "fatiga" ? `<path d="M${px + pw * .3} ${py + ph * .1}l${pw * .16} ${ph * .3}l${-pw * .1} ${ph * .14}l${pw * .2} ${ph * .38}M${px + pw * .46} ${py + ph * .4}l${pw * .24} ${ph * .12}"/>` : p.img ? `<image href="${esc(p.img)}" x="${px + pw / 2 - ph * .34}" y="${py + ph * .16}" width="${ph * .68}" height="${ph * .68}"/>` : ""}</g>`;
    }
  });
  const cima = alto - 4 - l.length * h, cx = W / 2;
  return `<svg class="rc-tumulo" viewBox="0 0 ${W} ${alto}" role="img" aria-label="${esc(alt)}">${s}<path class="rc-asta" d="M${cx} ${cima + 6}V${cima - 26}"/><path class="rc-pendon" d="M${cx} ${cima - 26}q14 -5 24 1t24 -1q-8 8 -4 13q-12 4 -22 -1t-22 1z"/></svg>`;
}
