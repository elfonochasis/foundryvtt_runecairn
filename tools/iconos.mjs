// Genera assets/iconos/ a partir de game-icons.net (CC BY 3.0): tinta sobre piedra, tinta sola o piedra para las fichas.
// Uso: node tools/iconos.mjs
import { createRequire } from "node:module";
import fs from "node:fs";
import * as C from "../module/config.mjs";
import * as O from "./objetos.mjs";
import { MONSTRUOS, claveDe, claveMonstruo } from "./contenido.mjs";
const { icons } = createRequire(import.meta.url)("@iconify-json/game-icons/icons.json");
const OUT = new URL("../assets/iconos/", import.meta.url).pathname;
const K = { tinta: "#17181c", piedra: "#c9ccc8", rojo: "#a5170f", oro: "#f0b51c", noche: "#15161a", hueso: "#eceeec", acero: "#35597c", humo: "#5b5f66" };
const TIPOM = { humanoid: "three-friends", beast: "paw", colossus: "round-shield", demon: "flame", dragon: "snake", horror: "sharp-smile", jotunn: "fist", ooze: "drop", spirit: "wind-slap", undead: "death-skull", legendary: "crossed-axes" };
/** Contorno de piedra irregular, repetible por nombre. */
function canto(s) {
  let x = [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261); const r = () => ((x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0) % 1000) / 1000;
  const n = 11; return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + r() * .25, d = 222 + r() * 30; return `${(256 + Math.cos(a) * d).toFixed(0)},${(256 + Math.sin(a) * d).toFixed(0)}`; }).join(" ");
}
const M = {}, sobre = (k, g, fondo, tinta) => { M[k] = [g, fondo, tinta]; };
for (const o of [...O.ARMAS, ...O.ARMADURAS, ...O.EQUIPO, ...O.RELIQUIAS, ...O.ANILLOS]) sobre(claveDe(o), o.glifo, K.piedra, K.tinta);
for (const o of O.CONJUROS) sobre(claveDe(o).replace(":", "-"), o.glifo, { seer: K.acero, skald: K.oro, pyre: K.rojo }[o.s.school], { skald: K.tinta }[o.s.school] ?? K.hueso);
for (const o of O.CLASES) sobre(`clase-${o.k}`, o.glifo, K.noche, K.hueso);
for (const m of MONSTRUOS) sobre(`mon-${claveMonstruo(m)}`, m.icon, K.hueso, K.tinta);
for (const [k, e] of Object.entries(C.ESTADOS)) { sobre(`estado-${k}`, e.glifo, null, "currentColor"); sobre(`token-${k}`, e.glifo, e.bueno ? K.acero : k === "dead" ? K.noche : K.rojo, K.hueso); }
for (const [k, g] of Object.entries(TIPOM)) sobre(`tipom-${k}`, g, null, K.hueso);
for (const [k, g] of Object.entries({ weapon: "battered-axe", armour: "mail-shirt", gear: "knapsack", spell: "rune-stone", relic: "candle-skull", ring: "ring", class: "campfire" })) sobre(`tipo-${k}`, g, K.piedra, K.tinta);
sobre("tipo-adventurer", "viking-head", K.noche, K.hueso); sobre("tipo-monster", "wolf-howl", K.rojo, K.hueso);
sobre("hoguera", "campfire", K.noche, K.oro); sobre("hidromiel", "beer-horn", K.oro, K.tinta); sobre("alma", "soul", K.acero, K.hueso); sobre("presagio", "raven", K.noche, K.hueso); sobre("oraculo", "rune-stone", K.noche, K.oro); sobre("descenso", "cave-entrance", K.noche, K.hueso);
const faltan = Object.entries(M).filter(([, [g]]) => !icons[g]); if (faltan.length) { console.error("Glifos inexistentes:", faltan.map(([k, [g]]) => `${k}→${g}`).join(", ")); process.exit(1); }
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
for (const [k, [g, fondo, tinta]] of Object.entries(M)) {
  const glifo = icons[g].body.replaceAll("currentColor", tinta === "currentColor" ? K.tinta : tinta);
  fs.writeFileSync(`${OUT}${k}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${fondo ? `<polygon points="${canto(k)}" fill="${fondo}" stroke="${K.tinta}" stroke-width="14" stroke-linejoin="round"/><g transform="translate(77 77) scale(.7)">${glifo}</g>` : glifo}</svg>\n`);
}
console.log(`${Object.keys(M).length} iconos`);
