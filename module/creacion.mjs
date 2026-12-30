// Creación del Aventurero, en el orden de las páginas 14 y 15.
import * as C from "./config.mjs";
import { NOMBRES, RASGOS, tx } from "./tablas.mjs";
import { carta, confirma, esc } from "./cartas.mjs";
const { ID, RUTA, t } = C;
const tirar = async f => new Roll(f).evaluate();
const deCompendio = async (nombre, claves) => { const p = game.packs.get(C.pack(nombre)); return p ? (await Promise.all(claves.map(k => p.getDocument(C.idDe(k))))).filter(Boolean) : []; };
const esConjuro = k => k.startsWith("spell:");
/** Da a un actor el equipo inicial de una clase y lo equipa. */
async function equipar(actor, claves) {
  const docs = [...await deCompendio("equipment", claves.filter(k => !esConjuro(k))), ...await deCompendio("spells", claves.filter(esConjuro))];
  const l = docs.map(d => { const o = d.toObject(); delete o._id; delete o.folder; if ("equipped" in o.system) o.system.equipped = true; return o; });
  return actor.createEmbeddedDocuments("Item", l);
}
/** La lámina de la clase como retrato, solo si el actor conserva una de las que trae el sistema. */
const retrato = (a, clase) => (a.img?.startsWith(`${RUTA}/assets/arte/`) || a.img?.startsWith("icons/svg/") ? { img: `${RUTA}/assets/${C.LAMINAS[clase]}.webp`, "prototypeToken.texture.src": `${RUTA}/assets/fichas/clase-${clase}.webp` } : {});
export async function ponerClase(actor, item) {
  const s = item.system;
  if (!await confirma(item.name, t("Creacion.clase", { c: esc(item.name) }))) return null;
  await actor.update({ "system.clase": s.clase, ...retrato(actor, s.clase) }); await equipar(actor, s.gear.map(g => g[0])); await actor.comprobarCarga(); return null;
}

export class Creacion extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rc-creacion", classes: [ID, "rc-hoja", "rc-creacion"], tag: "form", window: { resizable: true, icon: "fa-solid fa-fire" }, position: { width: 820, height: 860 },
    actions: {
      async todo() { await this.#nombre(); await this.#rasgos(); await this.#car(); await this.#uno("vigour"); await this.#uno("vitality"); const k = Object.keys(C.CLASES); this.e.clase = k[(await tirar("1d6")).total - 1]; return this.render(); },
      async nombre() { await this.#nombre(); return this.render(); }, async rasgos() { await this.#rasgos(); return this.render(); }, async car() { await this.#car(); return this.render(); },
      async uno(ev, el) { await this.#uno(el.dataset.k); return this.render(); },
      cambiar(ev, el) { const i = Number(el.dataset.i), e = this.e; if (!e.car.length || e.cambiado) return; if (e.sel === null) e.sel = i; else { if (e.sel !== i) { [e.car[e.sel], e.car[i]] = [e.car[i], e.car[e.sel]]; e.cambiado = true; } e.sel = null; } return this.render(); },
      clase(ev, el) { this.e.clase = el.dataset.k; return this.render(); }, elige(ev, el) { this.e.elige = el.dataset.k; return this.render(); }, async acabar() { return this.#acabar(); }
    }
  };
  static PARTS = { hoja: { template: `${RUTA}/templates/creacion.hbs`, scrollable: [".rc-pagina"] } };
  constructor(actor, o = {}) { super(o); this.actor = actor; this.e = { nombre: actor.name, rasgos: {}, car: [], sel: null, cambiado: false, vigour: 0, vitality: 0, clase: "", elige: "" }; }
  get title() { return t("Creacion.titulo"); }
  async #nombre() { this.e.nombre = NOMBRES[(await tirar("1d100")).total - 1]; }
  async #rasgos() { for (const k of C.RASGOS) this.e.rasgos[k] = tx(RASGOS[k][(await tirar("1d10")).total - 1]); }
  async #car() { this.e.car = []; for (let i = 0; i < 4; i++) this.e.car.push((await tirar("3d6")).total); this.e.cambiado = false; this.e.sel = null; }
  async #uno(k) { this.e[k] = (await tirar("1d6")).total; }
  async _prepareContext() {
    const e = this.e, clases = await deCompendio("classes", Object.keys(C.CLASES)), c = clases.find(x => x.system.clase === e.clase);
    const nombres = {}; if (c) for (const d of [...await deCompendio("equipment", c.system.gear.flat().filter(k => !esConjuro(k))), ...await deCompendio("spells", c.system.gear.flat().filter(esConjuro))]) nombres[d.flags[ID].key] = d;
    const doble = c?.system.gear.find(g => g.length > 1); if (doble && !doble.includes(e.elige)) e.elige = doble[0];
    return {
      e, runas: C.enRunas(e.nombre), rasgos: C.RASGOS.map(k => ({ k, label: t(`Rasgo.${k}`), v: e.rasgos[k] ?? "" })), car: C.CARACTERISTICAS.map((k, i) => ({ k, i, label: t(`Car.${k}`), v: e.car[i] ?? "", sel: e.sel === i })), res: e.vigour + e.vitality,
      clases: clases.map(x => ({ k: x.system.clase, n: x.name, car: t(`Car.${x.system.ability}`), sel: x.system.clase === e.clase, lamina: `${RUTA}/assets/${C.LAMINAS[x.system.clase]}.webp` })),
      clase: c ? { n: c.name, texto: c.system.description, equipo: c.system.gear.filter(g => g.length === 1).map(g => nombres[g[0]]).filter(Boolean).map(d => ({ n: d.name, img: d.img })), opciones: doble?.map(k => ({ k, n: nombres[k]?.name, img: nombres[k]?.img, sel: k === e.elige })) } : null,
      listo: e.nombre && e.car.length && e.vigour && e.vitality && e.clase
    };
  }
  async _onRender(c, o) { await super._onRender(c, o); this.element.querySelector("[name=nombre]")?.addEventListener("change", ev => { this.e.nombre = ev.target.value.trim(); this.render(); }); this.element.querySelectorAll("[data-rasgo]").forEach(i => i.addEventListener("change", () => { this.e.rasgos[i.dataset.rasgo] = i.value; })); }
  async #acabar() {
    const e = this.e, a = this.actor, [c] = await deCompendio("classes", [e.clase]);
    if (a.items.size && !await confirma(t("Creacion.titulo"), t("Creacion.sustituye"))) return;
    if (a.items.size) await a.deleteEmbeddedDocuments("Item", a.items.map(i => i.id));
    const res = e.vigour + e.vitality;
    await a.update({ name: e.nombre, "prototypeToken.name": e.nombre, ...retrato(a, e.clase), "system.clase": e.clase, "system.traits": { ...e.rasgos }, ...Object.fromEntries(C.CARACTERISTICAS.map((k, i) => [`system.${k}`, { value: e.car[i], max: e.car[i] }])), "system.vigour": { value: e.vigour, max: e.vigour }, "system.vitality": e.vitality, "system.res.value": res, "system.mead": { value: 2, max: 2 }, "system.fatigue": 0, "system.souls": 0 });
    await equipar(a, c.system.gear.map(g => (g.includes(e.elige) ? e.elige : g[0])));
    await carta(a, { titulo: e.nombre, tono: "hoguera", cuerpo: `<p>${t("Creacion.hecho", { c: esc(c.name) })}</p><p class="rc-ayuda">${C.CARACTERISTICAS.map((k, i) => `${t(`Car.${k}`)} ${e.car[i]}`).join(", ")}. ${t("Hoja.res")} ${res}.</p>` });
    await this.close(); return a.sheet.render({ force: true });
  }
}
