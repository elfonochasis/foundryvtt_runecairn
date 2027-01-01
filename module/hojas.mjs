import * as C from "./config.mjs";
import * as T from "./tiradas.mjs";
import * as A from "./acciones.mjs";
import { confirma, esc } from "./cartas.mjs";
import { Creacion, ponerClase } from "./creacion.mjs";
import { delFormulario, listaViva } from "./guardado.mjs";
const { ID, RUTA, t } = C;
const { HandlebarsApplicationMixin } = foundry.applications.api, { ActorSheetV2, ItemSheetV2 } = foundry.applications.sheets;
const enriquecer = (doc, v) => foundry.applications.ux.TextEditor.implementation.enrichHTML(v ?? "", { relativeTo: doc, secrets: doc.isOwner });
const mapa = (claves, prefijo, vacio) => ({ ...(vacio === undefined ? {} : { "": vacio }), ...Object.fromEntries(claves.map(k => [k, t(`${prefijo}.${k}`)])) });

function elegirImagen() {
  if (!this.isEditable) return;
  const d = this.document, ficha = d.documentName === "Actor" && d.prototypeToken?.texture.src === d.img;
  return new foundry.applications.apps.FilePicker.implementation({ type: "image", current: d.img, callback: img => d.update({ img, ...(ficha ? { "prototypeToken.texture.src": img } : {}) }) }).browse();
}
/** Los formularios devuelven las listas como {0: …}; se rehacen sobre la lista guardada. */
function aLista(v, base) { return base.map((x, i) => (v[i] === undefined ? x : typeof x === "object" ? { ...x, ...v[i] } : v[i])); }

/** Los desplegables abiertos siguen abiertos cuando la hoja se repinta. */
function recordarAbiertos(hoja) {
  hoja._abiertos ??= new Set();
  hoja.element.querySelectorAll("details").forEach((d, i) => { d.open = hoja._abiertos.has(i); d.addEventListener("toggle", () => hoja._abiertos[d.open ? "add" : "delete"](i)); });
}

/** ¿Es una lámina de fondo claro? Se mira el borde de la imagen en pequeño, una vez por archivo. */
const CLARAS = new Map();
export async function aclarar(boton) {
  const img = boton?.querySelector("img"), src = img?.getAttribute("src"); if (!src) return;
  if (!CLARAS.has(src)) try {
    await img.decode(); const L = 16, l = Object.assign(document.createElement("canvas"), { width: L, height: L }).getContext("2d"); l.drawImage(img, 0, 0, L, L);
    const p = l.getImageData(0, 0, L, L).data; let suma = 0, n = 0;
    for (let i = 0; i < L * L; i++) if (i < L || i % L === 0 || i % L === L - 1) { const a = p[i * 4 + 3] / 255; suma += (p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11) * a + 255 * (1 - a); n++; }   // lo transparente cuenta como papel
    CLARAS.set(src, suma / n > 150);
  } catch { return; }   // imagen de otro servidor o rota: se queda como oscura
  boton.classList.toggle("rc-clara", CLARAS.get(src));
}

class HojaBase extends HandlebarsApplicationMixin(ActorSheetV2) {
  /** Lo que el esquema rechazaría se ajusta o se queda como estaba: un solo valor malo no puede dejar la hoja sin guardar. */
  _processFormData(ev, form, fd) { return delFormulario(this, super._processFormData(ev, form, fd)); }
  static DEFAULT_OPTIONS = {
    classes: [ID, "rc-hoja"], window: { resizable: true }, form: { submitOnChange: true, closeOnSubmit: false },
    actions: {
      elegirImagen, editar() { this._edicion = !this._edicion; return this.render(); },
      salvar(ev, el) { return T.salvacion(this.actor, el.dataset.k, { opc: ev.shiftKey }); },
      estado(ev, el) { const k = el.dataset.k; return this.actor.statuses.has(k) ? this.actor.estado(k, false) : T.ponerEstado(this.actor, k); },
      abrir(ev, el) { return this.item(el)?.sheet.render({ force: true }); },
      async borrar(ev, el) { const i = this.item(el); if (i && (ev.shiftKey || await confirma(t("Hoja.borrar"), t("Hoja.borrarTexto", { i: esc(i.name) })))) return i.delete(); }
    }
  };
  _edicion = false;
  get actor() { return this.document; }
  item(el) { return this.actor.items.get(el.closest("[data-item-id]")?.dataset.itemId); }
  async _prepareContext(o) {
    const ctx = await super._prepareContext(o), a = this.actor, activos = Object.keys(C.ESTADOS).filter(k => a.statuses.has(k));
    return Object.assign(ctx, {
      actor: a, s: a.system, fuente: a._source.system, editable: this.isEditable, edicion: this.isEditable && this._edicion, dj: game.user.isGM, notas: await enriquecer(a, a.system.notes),
      caracteristicas: C.CARACTERISTICAS.map((k, i) => ({ k, i, label: t(`Car.${k}`), ayuda: t(`CarTexto.${k}`), v: a.system[k].value, max: a.system[k].max, menos: a.system[k].value < a.system[k].max })),
      estados: Object.entries(C.ESTADOS).map(([k, e]) => ({ k, bueno: e.bueno, puesto: activos.includes(k), label: t(`Estado.${k}`), texto: t(`EstadoTexto.${k}`), img: C.icono(`estado-${k}`), quedan: activos.includes(k) && e.turnos ? a.system.left[k] : "" })), 
    });
  }
  async _onRender(ctx, o) {
    await super._onRender(ctx, o); recordarAbiertos(this); aclarar(this.element.querySelector(".rc-lamina"));
    this.element.querySelectorAll("[data-item-id][draggable='true']").forEach(el => el.addEventListener("dragstart", ev => { const i = this.item(el); if (i) ev.dataTransfer.setData("text/plain", JSON.stringify(i.toDragData())); }));
    // Las cantidades y cargas de la lista se editan sin abrir el objeto.
    this.element.querySelectorAll("[data-campo]").forEach(el => el.addEventListener("change", ev => { ev.stopPropagation(); return this.item(el)?.update({ [el.dataset.campo]: Math.max(0, Math.trunc(Number(el.value) || 0)) }); }));
  }
}

export class HojaAventurero extends HojaBase {
  static DEFAULT_OPTIONS = {
    classes: ["rc-aventurero"], position: { width: 940, height: 900 },
    actions: {
      crear() { return new Creacion(this.actor).render({ force: true }); },
      beber() { return A.beber(this.actor); }, descansar() { return A.descansar(this.actor); }, calmarse() { return A.calmarse(this.actor); }, morir() { return A.morir(this.actor); }, despertar() { return A.despertar(this.actor); }, recuperar() { return A.recuperarAlmas(this.actor); },
      critica() { return T.critica(this.actor); }, presagio() { return T.presagiar(this.actor); },
      sumaFatiga() { return this.isEditable && this.actor.fatigar(1); }, restaFatiga() { return this.isEditable && this.actor.fatigar(-1); },
      restaToxina() { return this.actor.update({ "system.toxic": Math.max(0, this.actor.system.toxic - 1) }); },
      almas(ev, el) { return this.actor.update({ "system.souls": Math.max(0, this.actor.system.souls + Number(el.dataset.n)) }); },
      vigor(ev, el) { const n = Number(el.dataset.n), v = this.actor.system.vigour.value; return this._edicion && this.actor.update({ "system.vigour.value": n === v ? n - 1 : n }); },
      atacar(ev, el) { return T.atacarCon(this.actor, this.item(el) ?? null, { opc: ev.shiftKey }); },
      habilidad(ev, el) { return el.dataset.k in C.HABILIDADES && T.usarHabilidad(this.actor, el.dataset.k, { opc: ev.shiftKey }); },
      base(ev, el) { return this.#base(el.dataset.k); },
      lanzar(ev, el) { return A.lanzar(this.actor, this.item(el)); }, usar(ev, el) { return A.usarObjeto(this.actor, this.item(el)); }, equipar(ev, el) { return this.actor.equipar(this.item(el)); },
      async nuevo(ev, el) { const [i] = await this.actor.createEmbeddedDocuments("Item", [{ name: t(`Tipo.${el.dataset.tipo}`), type: el.dataset.tipo }]); return i.sheet.render({ force: true }); },
      compendio(ev, el) { return game.packs.get(C.pack(el.dataset.pack))?.render({ force: true }); }
    }
  };
  static PARTS = { hoja: { template: `${RUTA}/templates/aventurero.hbs`, scrollable: [""] } };
  /** Una reacción pulsada desde la hoja, sin golpe en el chat: solo la tirada y su Fatiga. */
  async #base(k) { const a = this.actor, h = T.habilidad(k); if (a.system.sinReaccion) return void ui.notifications.warn(t("Aviso.sinReaccion", { n: a.name })); await T.salvacion(a, h.salv, { motivo: t(`Hab.${k}.n`) }); if (h.fatiga) await a.fatigar(h.fatiga); }

  async _prepareContext(o) {
    const ctx = await super._prepareContext(o), a = this.actor, s = a.system, orden = l => l.sort((x, y) => x.sort - y.sort), de = (...tipos) => orden(a.items.filter(i => tipos.includes(i.type)));
    const ver = i => ({ id: i.id, name: i.name, img: i.img, ancha: C.ancha(i.img), s: i.system, tipo: i.type, puesto: i.system.equipped, equipable: i.type !== "gear" ? "equipped" in i.system : i.system.key || !!i.system.casts || i.system.skills.length > 0, huecos: i.huecos, noCumple: !i.cumple, usable: !!i.system.use || i.type === "relic", cargas: i.system.charges, varios: (i.system.small && !i.system.key && "use" in i.system) || i.system.quantity !== 1, notas: [i.system.key && t("Cualidad.key"), i.system.bulky && t("Cualidad.bulky"), i.system.small && t("Cualidad.small"), i.system.scroll && t("Cualidad.scroll"), i.system.def ? t("Hoja.masDef", { n: i.system.def }) : "", i.system.holds ? t("Hoja.masHuecos", { n: i.system.holds }) : ""].filter(Boolean).join(", ") });
    // La vitrina: una celda por objeto (doble si es voluminoso), después la Fatiga y la toxina, y al final los huecos libres.
    const todo = [...de("weapon"), ...de("armour"), ...de("gear", "relic", "ring"), ...de("spell")], sinHueco = todo.filter(i => !i.huecos).map(ver), vitrina = todo.filter(i => i.huecos).map(i => ({ ...ver(i), objeto: true, doble: i.huecos > 1 }));
    for (let n = 0; n < Math.min(200, s.fatigue); n++) vitrina.push({ fatiga: true, img: C.pieza(`parte-fatiga-${n % 2 + 1}`) }); for (let n = 0; n < Math.min(200, s.toxic); n++) vitrina.push({ toxina: true, img: C.pieza("parte-fatiga-1") });
    for (let n = s.inv.usados; n < s.inv.max && vitrina.length < 200; n++) vitrina.push({ libre: true });
    const habilidad = h => { const x = { ...h, ...T.habilidad(h.k) }; return { k: h.k, id: h.item?.id ?? "", n: t(`Hab.${h.k}.n`), d: t(`Hab.${h.k}.d`), de: h.item?.name ?? "", fatiga: !!x.fatiga, reaccion: !!x.reaccion, salv: x.salv ? t(`Car.${x.salv}`) : "" }; };
    const todas = a.habilidades.map(habilidad), activas = todas.filter(h => !h.reaccion), armas = new Set(de("weapon").map(i => i.id)), rasgos = C.RASGOS.map(k => ({ k, label: t(`Rasgo.${k}`), v: s.traits[k] }));
    return Object.assign(ctx, {
      clase: s.clase ? t(`Clase.${s.clase}`) : "", papel: s.role !== "adventurer" ? t(`Papel.${s.role}`) : "",
      sinCrear: !s.clase && !a.items.size, rasgos, frase: rasgos.map(r => r.v).filter(Boolean).join(", "), clases: mapa(Object.keys(C.CLASES), "Clase", "—"), papeles: mapa(C.ROLES, "Papel"),
      muerto: a.statuses.has("dead"), llamas: Array.from({ length: Math.min(200, Math.max(s.vigour.max, s.vigour.value)) }, (_, i) => ({ n: i + 1, viva: i < s.vigour.value })), tragos: Array.from({ length: Math.min(200, Math.max(s.mead.max, s.mead.value)) }, (_, i) => i < s.mead.value),
      resPct: s.res.max ? Math.round(100 * Math.min(1, s.res.value / s.res.max)) : 0, armas: de("weapon").map(i => ({ ...ver(i), habs: activas.filter(h => h.id === i.id), dado: i.system.dmg.replace(/^1d/, "d"), ventaja: i.system.dual || i.system.bulky, alcance: i.system.range })), conjuros: de("spell").map(i => ({ ...ver(i), dado: i.system.dmg.replace(/^1d/, "d"), forma: t(i.system.scroll ? "Cualidad.scroll" : `Forma.${i.system.school}`) })),
      activas: activas.filter(h => !armas.has(h.id)), reacciones: [...["roll", "withdraw"].map(k => habilidad({ k })), ...todas.filter(h => h.reaccion)],
      resLarga: Math.max(s.res.value, s.res.max) > 9, encuadre: C.encuadre(a.img), vitrina, sinHueco, claves: a.items.filter(i => i.system.key).length > 1, pocaRes: s.res.max > 0 && s.res.value <= s.res.max / 3
    });
  }
  async _onRender(ctx, o) {
    await super._onRender(ctx, o);
    // Doble clic en «+/−» no es cómodo: la Resiliencia admite escribir «-3» o «+2».
    const r = this.element.querySelector("[data-relativo]");
    r?.addEventListener("change", ev => { ev.stopPropagation(); const v = r.value.trim(), n = /^[+-]\d+$/.test(v) ? this.actor.system.res.value + Number(v) : Number(v); return Number.isFinite(n) ? this.actor.update({ "system.res.value": Math.clamp(Math.trunc(n), 0, this.actor.system.res.max) }) : this.render(); });
  }
  async _onDropItem(ev, item) {
    if (!this.isEditable || !item) return null;
    if (item.parent === this.actor) return super._onDropItem(ev, item);
    if (item.type === "class") return ponerClase(this.actor, item);
    const d = item.toObject(), s = this.actor.system, igual = this.actor.items.find(i => i.type === d.type && i.name === d.name && i.system.small);
    if (igual) return igual.update({ "system.quantity": igual.system.quantity + (d.system.quantity ?? 1) });
    if ("equipped" in d.system) d.system.equipped = false;
    // Guantelete: solo guarda una runa ígnea a la vez.
    if (d.type === "spell" && d.system.school === "pyre" && !d.system.scroll) { const vieja = this.actor.items.find(i => i.type === "spell" && i.system.school === "pyre" && !i.system.scroll); if (vieja) { if (!await confirma(t("Forma.pyre"), t("Aviso.unaRuna", { a: esc(vieja.name), b: esc(d.name) }))) return null; await vieja.delete(); } }
    const copia = new Item.implementation(d); if (copia.huecos > s.inv.libres) { ui.notifications.warn(t("Aviso.noCabe", { i: d.name, n: Math.max(0, s.inv.libres) })); return null; }
    const [i] = await this.actor.createEmbeddedDocuments("Item", [d]); await this.actor.comprobarCarga(); return i;
  }
}

export class HojaMonstruo extends HojaBase {
  static DEFAULT_OPTIONS = {
    classes: ["rc-monstruo"], position: { width: 620, height: 760 },
    actions: {
      atacar(ev, el) { return T.atacarMonstruo(this.actor, Number(el.dataset.i), { opc: ev.shiftKey }); }, critica() { return T.critica(this.actor); },
      pedir(ev, el) { const l = this.actor.system.lines[el.dataset.i]; return T.pedirSalvacion(this.actor, { k: l.save, dis: l.dis, efecto: l.effect, dmg: l.dmg, texto: l.text }); },
      async tactica() { return tabla2d6(this.actor, "Accion", C.ACCIONES); }, async animo() { return tabla2d6(this.actor, "Reaccion2", C.REACCIONES); },
      restaurar() { const a = this.actor; return a.update({ "system.res.value": a.system.res.max, ...Object.fromEntries(C.CARACTERISTICAS.map(k => [`system.${k}.value`, a.system[k].max])) }).then(() => a.estado("dead", false)); },
      fila(ev, el) { const g = el.dataset.g, l = listaViva(this, `system.${g}`); l.push({}); return this.actor.update({ [`system.${g}`]: l }); },
      quitarFila(ev, el) { const g = el.dataset.g, l = listaViva(this, `system.${g}`); l.splice(el.dataset.i, 1); return this.actor.update({ [`system.${g}`]: l }); }
    }
  };
  static PARTS = { hoja: { template: `${RUTA}/templates/monstruo.hbs`, scrollable: [""] } };
  _processFormData(ev, form, datos) {
    const d = super._processFormData(ev, form, datos), s = d.system, base = this.actor.toObject().system; if (!s) return d;
    for (const g of ["attacks", "lines"]) if (s[g] && !Array.isArray(s[g])) s[g] = aLista(s[g], base[g]);
    for (const g of ["types", "resist", "weak", "immune"]) if (s[g] && !Array.isArray(s[g])) s[g] = Object.keys(s[g]).filter(k => s[g][k]);
    return d;
  }
  async _prepareContext(o) {
    const ctx = await super._prepareContext(o), a = this.actor, s = a.system, marca = (l, claves, p) => claves.map(k => ({ k, label: t(`${p}.${k}`), puesto: l.includes(k) })), nombres = l => l.map(k => t(`Defensa.${k}`).toLowerCase()).join(", ");
    return Object.assign(ctx, {
      tipos: s.types.map(k => ({ k, label: t(`TipoM.${k}`), texto: t(`TipoTexto.${k}`), img: C.icono(`tipom-${k}`) })), marcasTipo: marca(s.types, C.TIPOS, "TipoM"), movimiento: s.move ? t(`Mover.${s.move}`) : "", movimientos: mapa(["fly", "swim"], "Mover", "—"),
      ataques: s.attacks.map((x, i) => ({ ...x, i, dado: x.dmg.replace(/^1d/, "d"), notas: [x.magic && t("Dano.magico"), x.element && t(`Defensa.${x.element}`), x.blast && t("Dano.explosivo"), x.dual && t("Cualidad.dual"), x.range].filter(Boolean).join(", ") })),
      lineas: s.lines.map((x, i) => ({ ...x, i, boton: x.save ? t("Tirada.salvacion", { c: t(`Car.${x.save}`) }) : "" })), defensas: [["immune", nombres(s.immune)], ["resist", nombres(s.resist)], ["weak", nombres(s.weak)]].filter(x => x[1]).map(([k, v]) => ({ label: t(`Monstruo.${k}`), v })),
      marcasDef: ["immune", "resist", "weak"].map(g => ({ g, label: t(`Monstruo.${g}`), l: marca(s[g], C.DEFENSAS, "Defensa") })), elementos: mapa(C.ELEMENTOS, "Defensa", "—"), salvaciones: mapa(C.CARACTERISTICAS, "Car", "—"), efectos: mapa(Object.keys(C.ESTADOS).filter(k => !C.ESTADOS[k].bueno), "Estado", "—"), criticas: { "": "—", always: t("Monstruo.siempre"), first: t("Monstruo.primera") },
      muerto: a.statuses.has("dead"), resPct: s.res.max ? Math.round(100 * s.res.value / s.res.max) : 0
    });
  }
}
async function tabla2d6(actor, grupo, tabla) {
  const { carta, piedra } = await import("./cartas.mjs"), r = await T.tirar("2d6"), k = C.enTabla(tabla, r.total), salv = { disarm: "str", grab: "dex", feint: "wit", wild: "spi" }[k];
  return carta(actor, { titulo: t(`${grupo}.titulo`), rolls: [r], cuerpo: `<div class="rc-tirada">${piedra(r.total)}<div><strong>${t(`${grupo}.${k}`)}</strong>${grupo === "Accion" ? `<small>${t(`AccionTexto.${k}`)}</small>` : ""}</div></div>`, ...(grupo === "Accion" && salv ? { flags: { pide: { k: salv, efecto: { disarm: "disarmed", grab: "noReaction" }[k] ?? "", texto: t(`Accion.${k}`), a: [] } }, acciones: [["salvar", t("Tirada.salvacion", { c: t(`Car.${salv}`) }), "fa-dice-d20", ""]] } : {}) });
}

export class HojaObjeto extends HandlebarsApplicationMixin(ItemSheetV2) {
  static DEFAULT_OPTIONS = { classes: [ID, "rc-hoja", "rc-objeto"], position: { width: 560, height: 640 }, window: { resizable: true }, form: { submitOnChange: true, closeOnSubmit: false }, actions: { elegirImagen } };
  static PARTS = { hoja: { template: `${RUTA}/templates/objeto.hbs`, scrollable: [""] } };
  async _onRender(ctx, o) { await super._onRender(ctx, o); recordarAbiertos(this); aclarar(this.element.querySelector(".rc-lamina")); }
  _processFormData(ev, form, datos) {
    const d = delFormulario(this, super._processFormData(ev, form, datos)), s = d.system; if (!s) return d;
    for (const g of ["skills", "clears"]) if (s[g] && !Array.isArray(s[g])) s[g] = Object.keys(s[g]).filter(k => s[g][k]);
    return d;
  }
  async _prepareContext(o) {
    const ctx = await super._prepareContext(o), i = this.document, s = i.system, casillas = ["key", "bulky", "small", "rare", "dual", "ranged", "magic", "scroll", "blast", "equipped", "reroll", "noArmour"].filter(k => k in s).map(k => ({ k, label: t(`Cualidad.${k}`), v: s[k] }));
    return Object.assign(ctx, {
      item: i, s, fuente: i._source.system, editable: this.isEditable, tipo: t(`Tipo.${i.type}`), es: { [i.type]: true }, descripcion: await enriquecer(i, s.description), casillas, huecos: i.huecos, elementos: mapa(C.ELEMENTOS, "Defensa", "—"), salvaciones: mapa(C.CARACTERISTICAS, "Car", "—"), clasesArmadura: mapa(C.ARMADURAS, "Armadura"), escuelas: mapa(["seer", "skald", "pyre"], "Forma"), focos: mapa(["seer", "skald", "pyre"], "Foco", "—"), usos: mapa(C.USOS.filter(Boolean), "Uso", "—"), efectos: mapa(Object.keys(C.ESTADOS).filter(k => C.ESTADOS[k].bueno), "Estado", "—"),
      habilidades: "skills" in s ? Object.keys(C.HABILIDADES).filter(k => !C.HABILIDADES[k].base).map(k => ({ k, label: t(`Hab.${k}.n`), d: t(`Hab.${k}.d`), v: s.skills.includes(k) })) : null, suyas: (s.skills ?? []).map(k => ({ n: t(`Hab.${k}.n`), d: t(`Hab.${k}.d`), dire: C.HABILIDADES[k].dire ? t(`Hab.${k}.dire`) : "" })),
      datos: [s.dmg && [t("Hoja.dano"), s.dmg.replace(/^1d/, "d")], s.heal && [t("Hoja.cura"), s.heal], s.def ? [t("Hoja.def"), s.def] : null, s.range && [t("Hoja.alcance"), s.range], s.charges && [t("Hoja.cargas"), `${s.charges.value}/${s.charges.max}`], "huecos" in i && i.type !== "class" ? [t("Hoja.huecos"), i.huecos] : null].filter(Boolean).map(([k, v]) => ({ k, v })),
      cualidades: [s.reqMin ? `${t(`Car.${s.reqAbility}`)} ${s.reqMin}` : "", s.element ? t(`Defensa.${s.element}`) : "", ...casillas.filter(c => c.v && c.k !== "equipped").map(c => c.label)].filter(Boolean).join(", "), lamina: i.type === "class",
      claseTexto: i.type === "class" ? { car: t(`Car.${s.ability}`), equipo: s.gear } : null
    });
  }
}
