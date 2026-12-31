// Datos fijos de las reglas. Los textos están en lang/ (se generan con tools/textos.mjs).
export const ID = "runecairn";
export const RUTA = `systems/${ID}`;
export const icono = n => `${RUTA}/assets/iconos/${n}.svg`;
/** Encuadre de las láminas propias en la cabecera: su protagonista queda a la izquierda, lejos de los datos. */
const ENCUADRES = { guerrero: "--zoom:-1 1;--lado:0;--alto:0%", explorador: "--zoom:-1 1;--lado:0;--alto:0%", vidente: "--lado:0;--alto:6%", piromante: "--zoom:-1 1;--lado:0;--alto:4%", nave: "--zoom:-1 1;--lado:-4%;--alto:6%" };
export const encuadre = img => ENCUADRES[/\/arte\/([\w-]+)\.webp$/.exec(img)?.[1]] ?? "";
/** Grabados de The Viking Age recortados con tools/grabados.py. */
export const pieza = n => `${RUTA}/assets/piezas/${n}.webp`;
/** Las armas largas tienen además su versión tendida, que cruza la hoja. */
const ANCHAS = ["ash-spear", "broad-axe", "cudgel", "grave-sword", "hand-axe", "hewing-spear", "hunting-knives", "seax", "steel-sword", "yew-staff", "spell-lightning-spear", "spell-seidr-spear", "spell-swaying-spear"];
export const ancha = img => { const k = /\/piezas\/([\w-]+)\.webp$/.exec(img)?.[1]; return ANCHAS.includes(k) ? pieza(`ancha-${k}`) : ""; };
export const t = (k, d) => (d ? game.i18n.format(`RC.${k}`, d) : game.i18n.localize(`RC.${k}`));
export const slug = s => s.replace(/[ðÐ]/g, "d").replace(/[þÞ]/g, "th").replace(/[øØ]/g, "o").replace(/[æÆ]/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const CARACTERISTICAS = ["str", "dex", "wit", "spi"];
export const CLASES = { warrior: "str", skald: "spi", scout: "dex", seer: "wit", berserkr: "str", pyre: "spi" };
/** Lámina de cabecera de cada clase (assets/). */
export const LAMINAS = { warrior: "arte/guerrero", skald: "arte/escaldo", scout: "arte/explorador", seer: "arte/vidente", berserkr: "criaturas/bearskin", pyre: "arte/piromante", ally: "arte/espada", fetch: "criaturas/cultist-hanged", "": "arte/nave" };
export const TIPOS = ["humanoid", "beast", "colossus", "demon", "dragon", "horror", "jotunn", "ooze", "spirit", "undead", "legendary"];
export const ELEMENTOS = ["fire", "ice", "lightning", "poison"];
/** Lo que puede llevar una resistencia, debilidad o inmunidad. */
export const DEFENSAS = ["mundane", "magic", ...ELEMENTOS];
export const RASGOS = ["physique", "skin", "hair", "face", "speech", "virtue", "vice"];

/**
 * Habilidades. dados: "arma" (el dado del arma), "doble" (dos dados del arma, sumados) o una fórmula.
 * salv: tirada propia. objetivo: tirada que pide al rival y estado que sufre si falla.
 * falla: qué le pasa al ataque enemigo si fallas (adv, double, dis, d4). lista: valores de la lista de
 * equipo cuando difieren de los de la página de clase (ajuste «variante»).
 */
export const HABILIDADES = {
  roll: { reaccion: true, salv: "dex", fatiga: 1, base: true },
  withdraw: { reaccion: true, salv: "dex", base: true },
  backstab: { salv: "dex", dados: "doble", falla: "adv", contra: true, dire: true, lista: { falla: "double" } },
  barrier: { reaccion: true, salv: "wit", fatiga: 1, falla: "dis" },
  block: { reaccion: true, salv: "str", fatiga: 1, fisico: true },
  charge: { reaccion: true, salv: "str", fatiga: 1 },
  cleave: { salv: "str", dados: "doble", fatiga: 1, falla: "double", contra: true, dire: true },
  clobber: { dados: "arma", ventaja: true, fatiga: 1, objetivo: { salv: "str", estado: "dazed" } },
  dash: { reaccion: true, salv: "dex", fatiga: 1, falla: "d4" },
  disarm: { fatiga: 1, objetivo: { salv: "dex", estado: "disarmed" } },
  flameshield: { reaccion: true, salv: "spi", fatiga: 1 },
  flurry: { dados: "doble", fatiga: 1, dire: true, extra: true, distancia: true },
  frenzy: { fatiga: 1, objetivo: { salv: "spi", nota: "frenzy" } },
  greystone: { dados: "1d4", magia: true, distancia: true, alcance: "30ft", lista: { dados: "1d6" } },
  hack: { dados: "doble", fatiga: 1, dire: true, direObjetivo: { salv: "str", estado: "dazed" } },
  ignite: { fatiga: 1, propio: "ignited" },
  lacerate: { dados: "1d6", fatiga: 1, sangra: true },
  lightningKnife: { dados: "1d4", magia: true, elemento: "lightning", distancia: true, alcance: "20ft" },
  parry: { reaccion: true, salv: "str", fisico: true, falla: "adv", replica: "adv", lista: { falla: "double", replica: "double" } },
  rage: { propio: "raging" },
  rend: { dados: "1d6", fatiga: 1, objetivo: { salv: "dex", estado: "halved" } },
  shout: { reaccion: true, salv: "spi", fatiga: 1 },
  shove: { reaccion: true, salv: "str", fatiga: 1 },
  smash: { dados: "arma", ventaja: true, fatiga: 1, objetivo: { salv: "str", estado: "prone" } },
  sunder: { dados: "1d6", fatiga: 1, estado: "sundered", lista: { dados: "1d4" } },
  thrust: { dados: "arma", fatiga: 1, alcance: "10ft" },
  volley: { dados: "doble", fatiga: 1, dire: true, extra: true, distancia: true }
};

/** Estados: glifo de game-icons. `bueno` separa los efectos favorables; `turnos`, los que duran una tirada de asaltos. */
export const ESTADOS = {
  cursed: { glifo: "cursed-star" }, deprived: { glifo: "heart-minus" }, poisoned: { glifo: "poison-bottle" }, toxic: { glifo: "poison-gas" },
  bleeding: { glifo: "bleeding-wound" }, burning: { glifo: "flame" }, armLost: { glifo: "arm-bandage" }, legLost: { glifo: "leg" }, dazed: { glifo: "knocked-out-stars" }, prone: { glifo: "falling" },
  disarmed: { glifo: "drop-weapon" }, halved: { glifo: "snail" }, grabbed: { glifo: "grab" }, noReaction: { glifo: "stopwatch" }, sundered: { glifo: "cracked-shield" },
  raging: { glifo: "wolf-head", bueno: true, turnos: "1d4" }, ignited: { glifo: "fire-axe", bueno: true }, armoured: { glifo: "shield-reflect", bueno: true }, innerFire: { glifo: "fire-silhouette", bueno: true },
  muspell: { glifo: "burning-passion", bueno: true, turnos: "1d4" }, fortune: { glifo: "clover", bueno: true }, rebirth: { glifo: "heart-wings", bueno: true }, replenishment: { glifo: "healing", bueno: true, turnos: "6" },
  resistMagic: { glifo: "magic-shield", bueno: true }, magicProtection: { glifo: "bell-shield", bueno: true }, seidrShield: { glifo: "vibrating-shield", bueno: true }, justice: { glifo: "scales", bueno: true },
  temper: { glifo: "sword-smithing", bueno: true }, haste: { glifo: "sprint", bueno: true }, sanctuary: { glifo: "stone-tower", bueno: true }, dead: { glifo: "raise-skeleton" }
};
/** Lo que se va al descansar en una hoguera (la maldición sigue hasta que se levante). */
export const SE_VAN = Object.keys(ESTADOS).filter(e => e !== "cursed");

/** Conjuros con efecto propio: daño, curación o estado. Los demás se narran. */
export const VARIANTE_CURAR = { clase: { formula: "1d8" }, lista: { formula: "10", quita: "deprived" } };

// Tablas de tirada fija del manual.
export const FAVOR = [[2, "favour"], [6, "favourBut"], [7, "complication"], [11, "sorrow"], [12, "sorrowBut"]];
export const REACCIONES = [[2, "helpful"], [5, "talkative"], [8, "unsure"], [11, "unfriendly"], [12, "hostile"]];
export const ACCIONES = [[2, "disarm"], [4, "grab"], [9, "attack"], [11, "feint"], [12, "wild"]];
export const ENCUENTROS = [[1, "treasure"], [4, "mystery"], [6, "mundane"], [9, "obstacle"], [12, "conflict"]];
export const LUGARES = [["cairn", ""], ["outpost", "1d4"], ["ruins", "1d6"], ["village", "1d8"], ["cave", "1d12"], ["stronghold", "1d20"]];
export const enTabla = (tabla, n) => tabla.find(([hasta]) => n <= hasta)[1];

/** Escudo, casco y protección de cuerpo: solo se lleva uno de cada. */
export const ARMADURAS = ["body", "helmet", "shield"];
export const USOS = ["", "apple", "stockfish", "waters", "oil", "bundle", "bale", "skeletonKey", "jawbone", "effigy", "memento"];
export const ROLES = ["adventurer", "ally", "fetch"];

/** Futhark joven: las 16 runas de la tabla del oráculo. Sirve para tallar el nombre, no tiene efecto en el juego. */
const RUNAS = { a: "ᛅ", b: "ᛒ", c: "ᚴ", d: "ᛏ", e: "ᛁ", f: "ᚠ", g: "ᚴ", h: "ᚼ", i: "ᛁ", j: "ᛁ", k: "ᚴ", l: "ᛚ", m: "ᛘ", n: "ᚾ", o: "ᚢ", p: "ᛒ", q: "ᚴ", r: "ᚱ", s: "ᛋ", t: "ᛏ", u: "ᚢ", v: "ᚢ", w: "ᚢ", x: "ᚴᛋ", y: "ᚢ", z: "ᛋ", þ: "ᚦ", ð: "ᚦ", æ: "ᛅ", ø: "ᚢ" };
export const enRunas = s => [...String(s).toLowerCase().replace(/th/g, "þ").normalize("NFD").replace(/[\u0300-\u036f]/g, "")].map(c => RUNAS[c] ?? (/\s/.test(c) ? "᛫" : "")).join("");
/** Identificador fijo de cada entrada de los compendios: el mismo en español y en inglés. */
export function idDe(s) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"; let a = 2166136261, b = 5381, r = "";
  for (const c of s) { a = Math.imul(a ^ c.codePointAt(0), 16777619) >>> 0; b = (Math.imul(b, 33) + c.codePointAt(0)) >>> 0; }
  for (let i = 0; i < 16; i++) { r += A[((a ^ b) >>> 0) % 62]; a = Math.imul(a ^ (a >>> 13), 1540483477) >>> 0; b = (Math.imul(b ^ (b >>> 11), 2246822519) + i) >>> 0; }
  return r;
}
export const pack = n => `${ID}.${n}-${game.i18n.lang === "es" ? "es" : "en"}`;
