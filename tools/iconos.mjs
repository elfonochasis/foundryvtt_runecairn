// Genera assets/iconos/ a partir de game-icons.net (CC BY 3.0): los estados, los tipos de criatura y las tablas. El equipo y las criaturas llevan grabados: ver tools/grabados.py.
// Uso: node tools/iconos.mjs
import { createRequire } from "node:module";
import fs from "node:fs";
import * as C from "../module/config.mjs";
const { icons } = createRequire(import.meta.url)("@iconify-json/game-icons/icons.json");
const OUT = new URL("../assets/iconos/", import.meta.url).pathname;
const K = { tinta: "#17181c", piedra: "#c9ccc8", rojo: "#a5170f", oro: "#f0b51c", noche: "#15161a", hueso: "#eceeec", acero: "#35597c", humo: "#5b5f66" };
const TIPOM = { humanoid: "three-friends", beast: "paw", colossus: "round-shield", demon: "flame", dragon: "snake", horror: "sharp-smile", jotunn: "fist", ooze: "drop", spirit: "wind-slap", undead: "death-skull", legendary: "crossed-axes" };
const M = {}, sobre = (k, g, fondo, tinta) => { M[k] = [g, fondo, tinta]; };
for (const [k, e] of Object.entries(C.ESTADOS)) { sobre(`estado-${k}`, e.glifo, null, "currentColor"); sobre(`token-${k}`, e.glifo, e.bueno ? K.acero : k === "dead" ? K.noche : K.rojo, K.hueso); }
for (const [k, g] of Object.entries(TIPOM)) sobre(`tipom-${k}`, g, null, K.hueso);
for (const [k, g] of Object.entries({ "tipo-adventurer": "viking-head", presagio: "raven", oraculo: "rune-stone", descenso: "cave-entrance" })) sobre(k, g, K.noche, K.hueso);
const faltan = Object.entries(M).filter(([, [g]]) => !icons[g]); if (faltan.length) { console.error("Glifos inexistentes:", faltan.map(([k, [g]]) => `${k}→${g}`).join(", ")); process.exit(1); }
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
for (const [k, [g, fondo, tinta]] of Object.entries(M)) {
  const glifo = icons[g].body.replaceAll("currentColor", tinta === "currentColor" ? K.tinta : tinta);
  fs.writeFileSync(`${OUT}${k}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${fondo ? `<circle cx="256" cy="256" r="248" fill="${fondo}" stroke="${K.hueso}" stroke-width="12"/><g transform="translate(77 77) scale(.7)">${glifo}</g>` : glifo}</svg>\n`);
}
console.log(`${Object.keys(M).length} iconos`);
