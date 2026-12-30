import * as C from "./config.mjs";
const { t } = C;

export class RCItem extends Item {
  static getDefaultArtwork(d) { return { img: C.pieza({ weapon: "steel-sword", armour: "chain-mail", spell: "runic-focus", relic: "mischief-horn", ring: "iron-ring", class: "linden-wood-shield" }[d?.type] ?? "leather-rucksack") }; }
  /** Huecos que ocupa: 0 si es pequeño, 2 si es voluminoso y 1 en los demás casos. */
  get huecos() {
    const s = this.system;
    if (this.type === "class" || (this.type === "spell" && s.scroll) || s.small) return 0;
    return (s.bulky ? 2 : 1) * s.quantity;
  }
  get cumple() { const s = this.system; return !s.reqAbility || !this.actor || (this.actor.system[s.reqAbility]?.max ?? 0) >= s.reqMin; }
}

export class RCActor extends Actor {
  static getDefaultArtwork(d) { const m = d?.type === "monster"; return { img: m ? C.pieza("parte-mascara") : `${C.RUTA}/assets/arte/nave.webp`, texture: { src: m ? C.pieza("parte-mascara") : `${C.RUTA}/assets/fichas/clase-.webp` } }; }
  async _preCreate(datos, o, u) {
    if (await super._preCreate(datos, o, u) === false) return false;
    if (this.type !== "adventurer") return;
    this.updateSource({ prototypeToken: { actorLink: true, disposition: 1, sight: { enabled: true } } });
  }
  get esAventurero() { return this.type === "adventurer"; }
  get noMuerto() { return this.type === "monster" && this.system.types.includes("undead"); }
  getRollData() { const s = this.system; return { ...Object.fromEntries(C.CARACTERISTICAS.map(k => [k, s[k].value])), def: s.def, res: s.res.value, vigour: s.vigour?.value ?? 0, souls: s.souls }; }

  /** Habilidades que da lo que lleva equipado, sin repetir. */
  get habilidades() {
    const l = [];
    for (const i of this.items) if (i.system.equipped) for (const k of i.system.skills ?? []) if (!l.some(x => x.k === k)) l.push({ k, item: i, ...C.HABILIDADES[k] });
    return l;
  }
  async estado(id, active = true) { if (this.statuses.has(id) !== active) await this.toggleStatusEffect(id, { active, overlay: id === "dead" }); }

  /** Fatiga: con el inventario lleno, la Resiliencia cae a 0. */
  async fatigar(n) {
    const v = Math.max(0, this.system.fatigue + n);
    await this.update({ "system.fatigue": n > 0 ? Math.min(v, this.system.fatigue + Math.max(0, this.system.inv.libres)) : v });
    return this.comprobarCarga();
  }
  async comprobarCarga() {
    if (!this.esAventurero || !this.system.lleno || this.system.res.value === 0) return;
    await this.update({ "system.res.value": 0 });
    ui.notifications.warn(t("Aviso.lleno", { n: this.name }));
  }
  async curar(n) {
    const s = this.system;
    if (s.tiene("deprived")) { ui.notifications.warn(t("Aviso.privado", { n: this.name })); return 0; }
    if (s.lleno) { ui.notifications.warn(t("Aviso.lleno", { n: this.name })); return 0; }
    const v = Math.min(s.res.max, s.res.value + n), sube = Math.max(0, v - s.res.value);
    if (sube) await this.update({ "system.res.value": v });
    return sube;
  }

  /** Equipa o suelta. Un objeto clave, una armadura de cada clase y dos anillos como mucho. */
  async equipar(item, si = !item.system.equipped) {
    const cambios = [{ _id: item.id, "system.equipped": si }], fuera = i => i.id !== item.id && i.system.equipped && !cambios.some(c => c._id === i.id) && cambios.push({ _id: i.id, "system.equipped": false });
    if (si) {
      if (!item.cumple) ui.notifications.warn(t("Aviso.requisito", { i: item.name, c: t(`Car.${item.system.reqAbility}`), n: item.system.reqMin }));
      if (item.system.key) this.items.filter(i => i.system.key).forEach(fuera);
      if (item.type === "armour") this.items.filter(i => i.type === "armour" && i.system.kind === item.system.kind).forEach(fuera);
      if (item.type === "ring" && this.items.filter(i => i.type === "ring" && i.system.equipped).length >= 2) return void ui.notifications.warn(t("Aviso.anillos"));
    }
    await this.updateEmbeddedDocuments("Item", cambios);
    // Un anillo puede bajar el máximo de Resiliencia o los huecos.
    if (this.system.res.value > this.system.res.max) await this.update({ "system.res.value": this.system.res.max });
    return this.comprobarCarga();
  }
}

/** Runecairn no tiene iniciativa numérica: el Aventurero actúa antes, salvo que lo sorprendan y falle una tirada de Destreza. */
export class RCCombat extends Combat {
  async rollInitiative(ids, o = {}) {
    ids = typeof ids === "string" ? [ids] : ids;
    const { preguntarSorpresa } = await import("./tiradas.mjs");
    const cambios = [];
    for (const id of ids) {
      const c = this.combatants.get(id); if (!c?.isOwner) continue;
      cambios.push({ _id: id, initiative: c.actor?.esAventurero ? await preguntarSorpresa(c.actor) : 10 });
    }
    if (cambios.length) await this.updateEmbeddedDocuments("Combatant", cambios);
    return this;
  }
}
