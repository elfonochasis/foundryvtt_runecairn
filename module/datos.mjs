import * as C from "./config.mjs";
const f = foundry.data.fields;
const num = (initial, o = {}) => new f.NumberField({ required: true, nullable: false, integer: true, min: 0, initial, ...o });
const txt = (initial = "", o = {}) => new f.StringField({ required: true, blank: true, initial, ...o });
const si = (initial = false) => new f.BooleanField({ initial });
const html = () => new f.HTMLField({ required: true, blank: true, initial: "" });
const barra = (v, m = v) => new f.SchemaField({ value: num(v), max: num(m) });
const de = lista => ({ choices: () => ["", ...lista].filter((x, i, l) => l.indexOf(x) === i) });
const caracteristicas = () => Object.fromEntries(C.CARACTERISTICAS.map(k => [k, barra(10)]));
const etiquetas = opciones => new f.ArrayField(new f.StringField({ required: true, blank: false, choices: () => opciones }));

/** Las defensas y ataques que comparten aventureros y monstruos. */
class Base extends foundry.abstract.TypeDataModel {
  static comun() { return { ...caracteristicas(), toxic: num(0), bleed: new f.SchemaField({ dmg: num(0), left: num(0) }), left: new f.ObjectField({ initial: {} }), notes: html() }; }
  tiene(e) { return !!this.parent.statuses?.has(e); }
  /** Reduce la Defensa por hendir y suma los conjuros. */
  defensaCon(base) { return Math.max(0, base + (this.tiene("raging") ? 3 : 0) + (this.tiene("armoured") ? 2 : 0) + (this.tiene("innerFire") ? 1 : 0) - (this.tiene("sundered") ? 1 : 0)); }
  velocidadCon(base) { return this.tiene("grabbed") ? 0 : Math.floor(base / ((this.tiene("halved") ? 2 : 1) * (this.tiene("legLost") ? 2 : 1))); }
}

export class AventureroData extends Base {
  static defineSchema() {
    return {
      ...Base.comun(), role: txt("adventurer", de(C.ROLES)), clase: txt("", de(Object.keys(C.CLASES))),
      traits: new f.SchemaField(Object.fromEntries(C.RASGOS.map(k => [k, txt()]))),
      vigour: barra(3), vitality: num(3), res: new f.SchemaField({ value: num(6) }), temp: num(0),
      speed: num(40), mead: barra(2), souls: num(0), lost: new f.SchemaField({ souls: num(0), where: txt() }),
      fatigue: num(0), slots: num(10), bonfire: txt(), introspection: si()
    };
  }
  prepareDerivedData() {
    const items = this.parent.items, puesto = items.filter(i => i.system.equipped), anillos = puesto.filter(i => i.type === "ring");
    const suma = (l, k) => l.reduce((n, i) => n + (i.system[k] ?? 0), 0);
    const armadura = puesto.filter(i => i.type === "armour"), cuerpo = armadura.filter(i => i.system.kind === "body"), bono = armadura.filter(i => i.system.kind !== "body");
    // El anillo del berserkr quita la bonificación de Defensa de la armadura.
    const sin = anillos.some(i => i.system.noArmour), base = sin ? 0 : suma(cuerpo, "def") + suma(bono, "def");
    this.def = this.defensaCon(base + suma(anillos, "def"));
    this.defMagica = Math.min(this.def, sin ? 0 : suma(armadura.filter(i => i.system.magic), "def"));
    this.velocidad = this.velocidadCon(Math.max(0, this.speed + suma(anillos, "speed")));
    this.vigorTotal = Math.max(0, this.vigour.value + suma(anillos, "vigour"));
    this.res.max = Math.floor((this.vigorTotal + this.vitality) / (this.tiene("cursed") ? 2 : 1));
    this.torpe = armadura.some(i => i.system.bulky); // armadura voluminosa: desventaja en las tiradas de Destreza
    const ocupan = items.reduce((n, i) => n + i.huecos, 0);
    const max = this.slots + items.reduce((n, i) => n + (["ring"].includes(i.type) && !i.system.equipped ? 0 : i.system.holds ?? 0), 0) - (this.tiene("armLost") ? 1 : 0);
    this.inv = { max, objetos: ocupan, usados: ocupan + this.fatigue + this.toxic, libres: max - ocupan - this.fatigue - this.toxic };
    this.lleno = this.inv.libres <= 0;
    this.clave = puesto.find(i => i.system.key) ?? null;
    this.sinReaccion = this.tiene("deprived") || this.tiene("noReaction") || this.tiene("grabbed");
  }
}

export class MonstruoData extends Base {
  static defineSchema() {
    return {
      ...Base.comun(), types: etiquetas(C.TIPOS), res: barra(4), defBase: num(0), speed: num(40), move: txt("", de(["fly", "swim"])),
      attacks: new f.ArrayField(new f.SchemaField({ name: txt(), dmg: txt(), magic: si(), blast: si(), dual: si(), ranged: si(), range: txt(), element: txt("", de(C.ELEMENTOS)), veces: num(1, { min: 1 }) })),
      // Cada línea del bestiario. `save` es la tirada que pide; `effect`, lo que sufre quien la falla.
      lines: new f.ArrayField(new f.SchemaField({ text: txt(), dire: si(), attack: num(-1, { min: -1 }), save: txt("", de(C.CARACTERISTICAS)), dis: si(), effect: txt("", de(Object.keys(C.ESTADOS))), dmg: txt() })),
      resist: etiquetas(C.DEFENSAS), weak: etiquetas(C.DEFENSAS), immune: etiquetas(C.DEFENSAS),
      critAdv: txt("", de(["always", "first"])), regen: num(0), respawn: si(true), souls: num(0),
      defeat: new f.SchemaField({ die: txt(), max: num(0), text: txt(), reform: si(), dmg: txt() }), description: html()
    };
  }
  prepareDerivedData() { this.def = this.defensaCon(this.defBase); this.defMagica = 0; this.velocidad = this.velocidadCon(this.speed); this.temp = 0; }
}

// Objetos
const objeto = (mas = {}) => class extends foundry.abstract.TypeDataModel {
  static defineSchema() { return { description: html(), quantity: num(1), rare: si(), ...Object.fromEntries(Object.entries(mas).map(([k, c]) => [k, c()])) }; }
};
const peso = { bulky: () => si(), small: () => si(), equipped: () => si(), key: () => si(), magic: () => si(), holds: () => num(0, { min: -10 }), reqAbility: () => txt("", de(C.CARACTERISTICAS)), reqMin: () => num(0), skills: () => etiquetas(Object.keys(C.HABILIDADES)), casts: () => txt("", de(["seer", "skald", "pyre"])) };
export const ITEMS = {
  weapon: objeto({ ...peso, dmg: () => txt("1d6"), ranged: () => si(), dual: () => si(), range: () => txt(), element: () => txt("", de(C.ELEMENTOS)) }),
  armour: objeto({ ...peso, def: () => num(1), kind: () => txt("body", { choices: () => C.ARMADURAS, blank: false }) }),
  gear: objeto({ ...peso, use: () => txt("", de(C.USOS)) }),
  spell: objeto({ school: () => txt("seer", { choices: () => ["seer", "skald", "pyre"], blank: false }), scroll: () => si(), dmg: () => txt(), heal: () => txt(), blast: () => si(), element: () => txt("", de(C.ELEMENTOS)), range: () => txt(), effect: () => txt("", de(Object.keys(C.ESTADOS))), clears: () => etiquetas(Object.keys(C.ESTADOS)), special: () => txt() }),
  relic: objeto({ charges: () => barra(1), recharge: () => txt() }),
  ring: objeto({ equipped: () => si(), def: () => num(0), speed: () => num(0, { min: -100 }), holds: () => num(0, { min: -10 }), vigour: () => num(0, { min: -10 }), reroll: () => si(), noArmour: () => si() }),
  class: objeto({ clase: () => txt("warrior", { choices: () => Object.keys(C.CLASES), blank: false }), ability: () => txt("str", { choices: () => C.CARACTERISTICAS, blank: false }), gear: () => new f.ArrayField(new f.ArrayField(new f.StringField({ required: true, blank: false }))) })
};
