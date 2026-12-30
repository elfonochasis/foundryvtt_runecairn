// Documentos de los compendios, una vez por idioma. El identificador de cada entrada es el mismo en los dos.
import fs from "node:fs";
import * as C from "../module/config.mjs";
import * as TB from "../module/tablas.mjs";
import { ANILLOS, ARMADURAS, ARMAS, CLASES, CONJUROS, EQUIPO, PERSONAJES, RELIQUIAS } from "./objetos.mjs";
import { REGLAS } from "./reglas.mjs";
import { TEXTOS } from "./textos.mjs";
const MONSTRUOS = JSON.parse(fs.readFileSync(new URL("./monstruos.json", import.meta.url), "utf8"));
const { ID, idDe, slug, icono } = C;
export const IDIOMAS = ["en", "es"];
const p = (x, i) => (Array.isArray(x) ? x[i] : x), T = TEXTOS.RC;
const parrafos = s => (s ? s.split("|").map(x => `<p>${x}</p>`).join("") : "");
const claveDe = o => `${{ spell: "spell:", class: "" }[o.type] ?? ""}${slug(o.n[0])}`;
const refs = Object.fromEntries([...ARMAS, ...ARMADURAS, ...EQUIPO, ...CONJUROS].map(o => [o.n[0], claveDe(o)]));
const poseer = { default: 0 };

const item = (o, i) => { const k = claveDe(o); return { _id: idDe(k), name: o.n[i], type: o.type, img: C.pieza(k.replace(":", "-")), system: { ...o.s, description: parrafos(p(o.d, i)), ...(o.recharge !== undefined ? { recharge: p(o.recharge, i) || "" } : {}) }, effects: [], flags: { [ID]: { key: k } }, ownership: poseer }; };
const clase = (o, i) => ({ _id: idDe(o.k), name: o.n[i], type: "class", img: `${C.RUTA}/assets/${C.LAMINAS[o.k]}.webp`, system: { clase: o.k, ability: o.ability, gear: o.gear.map(g => g.map(x => refs[x])), description: parrafos(o.d[i]) }, effects: [], flags: { [ID]: { key: o.k } }, ownership: poseer });

const conArte = new Set(fs.readdirSync(new URL("../assets/criaturas/", import.meta.url)).map(f => f.replace(".webp", "")));
export const claveMonstruo = m => slug(m.name[0].replace(/ \(.*/, ""));
/** «Fire colossus» → «colossus-fire», el nombre de su lámina. */
const lamina = m => { const k = claveMonstruo(m), q = k.split("-"), alt = [...q.slice(1), q[0]].join("-"); return [k, alt].find(x => conArte.has(x)); };
function monstruo(m, i) {
  const k = `monster:${claveMonstruo(m)}`, l = lamina(m), img = `${C.RUTA}/assets/criaturas/${l}.webp`, fic = `${C.RUTA}/assets/fichas/${l}.webp`;
  const { line, ...defeat } = m.defeat, grande = m.types.includes("colossus") || m.types.includes("legendary") ? 3 : m.types.includes("jotunn") || m.types.includes("dragon") ? 2 : 1;
  return {
    _id: idDe(k), name: m.name[i], type: "monster", img, items: [], effects: [], flags: { [ID]: { key: k } }, ownership: poseer,
    prototypeToken: { name: m.name[i], actorLink: false, disposition: -1, width: grande, height: grande, texture: { src: fic }, sight: { enabled: false }, bar1: { attribute: "res" }, displayBars: 20, displayName: 20 },
    system: {
      types: m.types, defBase: m.def ?? 0, ...Object.fromEntries(["str", "dex", "wit", "spi", "res"].map(q => [q, { value: m[q], max: m[q] }])), speed: m.speed, move: m.move, resist: m.resist, weak: m.weak, immune: m.immune, critAdv: m.critAdv, regen: m.regen, respawn: m.respawn, souls: m.souls,
      attacks: m.attacks.map(a => ({ name: a.name[i], dmg: a.dmg, magic: a.magic, blast: a.blast, dual: a.dual, ranged: a.ranged, range: a.range, element: a.element ?? "", veces: a.veces ?? 1 })),
      lines: m.lines.map(x => ({ text: x.text[i], dire: !!x.dire, attack: x.attack ?? -1, save: x.save ?? "", dis: !!x.dis, effect: x.effect ?? "", dmg: x.dmg ?? "" })),
      defeat: { die: "", max: 0, reform: false, dmg: "", ...defeat, text: line === undefined ? "" : m.lines[line].text[i] }, description: `<p>${i ? "Bestiario" : "Bestiary"}, ${i ? "página" : "page"} ${m.pag}.</p>`
    }
  };
}
function personaje(o, i) {
  const k = `hero:${slug(o.n[0])}`, todos = [...ARMAS, ...ARMADURAS, ...EQUIPO, ...CONJUROS], res = o.vigour + o.vitality, img = `${C.RUTA}/assets/${C.LAMINAS[o.clase]}.webp`;
  const items = o.gear.map(n => item(todos.find(x => x.n[0] === n), i)).map(d => ({ ...d, _id: idDe(`${k}/${d.flags[ID].key}`), system: { ...d.system, ...(["weapon", "armour"].includes(d.type) || d.system.key ? { equipped: true } : {}) } }));
  return {
    _id: idDe(k), name: o.n[i], type: "adventurer", img, items, effects: [], flags: { [ID]: { key: k } }, ownership: poseer, prototypeToken: { name: o.n[i], actorLink: true, disposition: o.role === "fetch" ? -1 : 1, texture: { src: `${C.RUTA}/assets/fichas/clase-${o.clase}.webp` }, sight: { enabled: true }, bar1: { attribute: "res" } },
    system: { role: o.role, clase: o.clase, ...Object.fromEntries(C.CARACTERISTICAS.map((q, j) => [q, { value: o.c[j], max: o.c[j] }])), vigour: { value: o.vigour, max: o.vigour }, vitality: o.vitality, res: { value: res }, mead: { value: o.role === "fetch" ? 1 : 2, max: o.role === "fetch" ? 1 : 2 }, traits: Object.fromEntries(Object.entries(o.traits ?? {}).map(([q, n]) => [q, TB.RASGOS[q][n][i]])) }
  };
}

const tabla = (nombre, formula, filas, img, carpeta) => ({ nombre, formula, filas, img, carpeta });
function tablas(i) {
  const n = l => l.map((x, j) => [j + 1, j + 1, x]), r2 = (tab, g) => { let a = 2; return tab.map(([h, k]) => { const f = [a, h, p(T[g][k], i)]; a = h + 1; return f; }); };
  let ant = 0;
  const nom = [["Omens", "Presagios"], ["Names", "Nombres"], ["Oracle", "Oráculo"], ["Adventurer", "Aventurero"], ["Delve", "Descenso"]].map(x => x[i]);
  return [
    tabla(nom[0], "1d8", n(TB.PRESAGIOS.map(x => x.t[i])), "presagio", nom[3]), tabla(nom[1], "1d100", n(TB.NOMBRES), "tipo-adventurer", nom[3]),
    ...C.RASGOS.map(k => tabla(p(T.Rasgo[k], i), "1d10", n(TB.RASGOS[k].map(x => x[i])), "tipo-adventurer", nom[3])),
    tabla(p(T.Oraculo.favor, i), "2d6", r2(C.FAVOR, "Favor"), "oraculo", nom[2]), tabla(["Focus", "Foco"][i], "1d10", n(TB.FOCOS.map(x => x[i])), "oraculo", nom[2]), tabla(["Emotion", "Emoción"][i], "1d8", n(TB.EMOCIONES.map(x => x[i])), "oraculo", nom[2]),
    tabla(["Rune", "Runa"][i], "1d20", TB.RUNAS.map(x => { const f = [ant + 1, x[0], `${x[1]} ${x[2]}: ${x[3 + i]}`]; ant = x[0]; return f; }), "oraculo", nom[2]),
    tabla(p(T.Reaccion2.titulo, i), "2d6", r2(C.REACCIONES, "Reaccion2"), "descenso", nom[4]),
    tabla(p(T.Accion.titulo, i), "2d6", r2(C.ACCIONES, "Accion").map(([a, b, x], j) => [a, b, [x, T.AccionTexto[C.ACCIONES[j][1]][i]].filter(Boolean).join(". ")]), "descenso", nom[4]),
    ...C.LUGARES.flatMap(([k]) => [tabla(`${T.Lugar[k][i]}: ${["objectives", "objetivos"][i]}`, "1d6", n(TB.OBJETIVOS[k].map(x => x[i])), "descenso", nom[4]), ...["treasure", "mystery", "mundane", "obstacle", "conflict"].map((c, j) => tabla(`${T.Lugar[k][i]}: ${T.Encuentro[c][i].toLowerCase()}`, "1d6", n(TB.ENCUENTROS[k].map(x => x[j][i])), "descenso", nom[4]))])
  ];
}
const docTabla = (t, j) => { const id = idDe(`table:${j}`); return { _id: id, name: t.nombre, img: icono(t.img), formula: t.formula, replacement: true, displayRoll: true, description: "", ownership: poseer, flags: {}, carpeta: t.carpeta, results: t.filas.map(([a, b, x], q) => ({ _id: idDe(`table:${j}:${q}`), type: "text", name: "", description: x, weight: b - a + 1, range: [a, b], drawn: false, flags: {} })) }; };
const diario = i => [{ _id: idDe("rules"), name: ["Runecairn: rules at hand", "Runecairn: reglas a mano"][i], ownership: { default: 2 }, flags: {}, pages: REGLAS.map(([n, x], j) => ({ _id: idDe(`rules:${j}`), name: n[i], type: "text", title: { show: true, level: 1 }, text: { format: 1, content: x[i] }, sort: j * 100000, ownership: { default: -1 }, flags: {} })) }];

const grupos = (l, nombre) => l.map(d => ({ ...d, carpeta: nombre(d) }));
const tipos = { weapon: ["Weapons", "Armas"], armour: ["Armour and shields", "Armaduras y escudos"], gear: ["Items", "Objetos"], relic: ["Relics", "Reliquias"], ring: ["Rings", "Anillos"] };
const escuelas = { seer: ["Runestones (seer)", "Piedras rúnicas (vidente)"], skald: ["Sagas (skald)", "Sagas (escalda)"], pyre: ["Flame runes (pyre)", "Runas ígneas (piromante)"] };
const JUG = { PLAYER: "OBSERVER", ASSISTANT: "OWNER" }, DJ = { PLAYER: "NONE", ASSISTANT: "OWNER" };
const BASE = [
  { name: "classes", label: ["Classes", "Clases"], type: "Item", ownership: JUG, docs: i => CLASES.map(o => clase(o, i)) },
  { name: "equipment", label: ["Equipment", "Equipo"], type: "Item", ownership: JUG, docs: i => grupos([...ARMAS, ...ARMADURAS, ...EQUIPO, ...RELIQUIAS, ...ANILLOS].map(o => item(o, i)), d => tipos[d.type][i]) },
  { name: "spells", label: ["Spells", "Conjuros"], type: "Item", ownership: JUG, docs: i => grupos(CONJUROS.map(o => item(o, i)), d => escuelas[d.system.school][i]) },
  { name: "monsters", label: ["Bestiary", "Bestiario"], type: "Actor", ownership: DJ, docs: i => grupos(MONSTRUOS.map(m => monstruo(m, i)), d => T.TipoM[d.system.types[0]][i]) },
  { name: "adventurers", label: ["Adventurers and invaders", "Aventureros e invasores"], type: "Actor", ownership: JUG, docs: i => PERSONAJES.map(o => personaje(o, i)) },
  { name: "tables", label: ["Tables", "Tablas"], type: "RollTable", ownership: JUG, docs: i => tablas(i).map(docTabla) },
  { name: "rules", label: ["Rules at hand", "Reglas a mano"], type: "JournalEntry", ownership: JUG, docs: i => diario(i) }
];
export const PACKS = IDIOMAS.flatMap((l, i) => BASE.map(b => ({ name: `${b.name}-${l}`, label: b.label[i], type: b.type, ownership: b.ownership, idioma: l, docs: b.docs(i) })));
const COLECCION = { Item: "items", Actor: "actors", RollTable: "tables", JournalEntry: "journal" };
/** Documentos de un compendio con la clave que pide el CLI de Foundry, incluidas sus carpetas. */
export function documentos(pack) {
  const col = COLECCION[pack.type], nombres = [...new Set(pack.docs.map(d => d.carpeta).filter(Boolean))], idCarpeta = n => idDe(`folder:${pack.name}:${n}`);
  const carpetas = nombres.map((n, j) => ({ _id: idCarpeta(n), _key: `!folders!${idCarpeta(n)}`, name: n, type: pack.type, sorting: "a", sort: j * 100, folder: null, color: null, description: "", flags: {} }));
  const hijos = (d, campo, sub) => (d[campo] ? { [campo]: d[campo].map(x => ({ ...x, _key: `!${sub}!${d._id}.${x._id}` })) } : {});
  return [...carpetas, ...pack.docs.map(({ carpeta, ...d }, j) => ({ ...d, folder: carpeta ? idCarpeta(carpeta) : null, sort: j * 100, _key: `!${col}!${d._id}`, ...(pack.type === "Actor" ? hijos(d, "items", "actors.items") : {}), ...hijos(d, "results", "tables.results"), ...hijos(d, "pages", "journal.pages") }))];
}
export { MONSTRUOS, claveDe };
