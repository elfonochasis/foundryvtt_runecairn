// Mesa del Guardián: aventureros, descensos y oráculo. El oráculo lo puede usar todo el mundo.
import * as C from "./config.mjs";
import { EMOCIONES, ENCUENTROS, FOCOS, OBJETIVOS, RUNAS, tx } from "./tablas.mjs";
import { carta, esc, piedra } from "./cartas.mjs";
import { presagiar, tirar } from "./tiradas.mjs";
const { ID, RUTA, t } = C;
export const aventureros = () => game.actors.filter(a => a.type === "adventurer" && a.isOwner && (a.hasPlayerOwner || !game.users.some?.(u => !u.isGM)));
const leer = () => foundry.utils.deepClone(game.settings.get(ID, "descenso"));
const guardar = d => game.settings.set(ID, "descenso", d);
const fila = (n, titulo, texto = "") => `<div class="rc-tirada">${piedra(n)}<div><strong>${esc(titulo)}</strong>${texto ? `<small>${esc(texto)}</small>` : ""}</div></div>`;

/* ---------- Oráculo ---------- */
export async function favor(quien = null) { const r = await tirar("2d6"); return carta(quien, { titulo: t("Oraculo.favor"), tono: "presagio", rolls: [r], cuerpo: fila(r.total, t(`Favor.${C.enTabla(C.FAVOR, r.total)}`)) }); }
export async function runas(quien = null) {
  const f = await tirar("1d10"), e = await tirar("1d8"), r = await tirar("1d20"), x = RUNAS.find(q => r.total <= q[0]), es = game.i18n.lang === "es", [foco, emo] = [tx(FOCOS[f.total - 1]), tx(EMOCIONES[e.total - 1])], sig = es ? x[4] : x[3];
  return carta(quien, { titulo: t("Oraculo.runas"), tono: "presagio", rolls: [f, e, r], cuerpo: `<div class="rc-oraculo"><span class="rc-runa">${x[1]}</span><div><strong>${esc(es ? `${foco}, ${emo.toLowerCase()}, ${sig}` : `${foco} ${emo} ${sig}`)}</strong><small>${x[2]}: ${sig}</small></div></div>` });
}
export async function dadoDelDestino(quien = null) { const r = await tirar("1d6"); return carta(quien, { titulo: t("Oraculo.destino"), tono: r.total >= 4 ? "bien" : "mal", rolls: [r], cuerpo: fila(r.total, t(r.total >= 4 ? "Oraculo.destinoBien" : "Oraculo.destinoMal")) }); }

/* ---------- Descensos (páginas 54 a 59) ---------- */
export async function nuevoDescenso(lugar = "") {
  const rolls = [], i = lugar ? C.LUGARES.findIndex(l => l[0] === lugar) : (rolls.push(await tirar("1d6")), rolls[0].total - 1), [k, dado] = C.LUGARES[i]; let tam = 10;
  if (dado) { const r = await tirar(dado); rolls.push(r); tam += r.total; }
  const o = await tirar("1d6"); rolls.push(o);
  const d = { lugar: k, tam, quedan: tam, objetivo: o.total - 1, pistas: 0, reveses: 0, estado: "activo", registro: [] };
  await guardar(d);
  return carta(null, { titulo: t(`Lugar.${k}`), tono: "peligro", rolls, cuerpo: `<p><strong>${esc(tx(OBJETIVOS[k][d.objetivo]))}.</strong></p><p class="rc-ayuda">${t("Descenso.zonas", { n: tam })}</p>` });
}
export async function encuentro() {
  const d = leer(); if (!d.lugar) return; const r = await tirar("1d12"), q = await tirar("1d6"), tipo = C.enTabla(C.ENCUENTROS, r.total), i = ["treasure", "mystery", "mundane", "obstacle", "conflict"].indexOf(tipo), texto = tx(ENCUENTROS[d.lugar][q.total - 1][i]);
  d.registro.unshift({ tipo, texto }); d.registro = d.registro.slice(0, 40); await guardar(d);
  return carta(null, { titulo: t(`Encuentro.${tipo}`), tono: { treasure: "alma", conflict: "atroz", obstacle: "peligro", mystery: "presagio" }[tipo] ?? "", rolls: [r, q], cuerpo: `<p>${esc(texto)}.</p>`, pie: t(`Lugar.${d.lugar}`) });
}
/** Zona despejada: baja el tamaño y, al llegar a 1, se tira Resolución con -1 por pista y +1 por revés. */
export async function despejar() {
  const d = leer(); if (d.estado !== "activo") return;
  if (d.quedan > 1) d.quedan--;
  if (d.quedan > 1) { await guardar(d); return; }
  const r = await tirar("1d6"), n = r.total - d.pistas + d.reveses, q = n <= 2 ? "objetivo" : n <= 4 ? "pista" : "reves";
  if (q === "pista") d.pistas++; if (q === "reves") d.reveses++;
  d.estado = q === "objetivo" ? "desafio" : d.reveses >= 4 ? "fracaso" : "activo";
  d.registro.unshift({ tipo: q, texto: t(`Resolucion.${q}`) }); await guardar(d);
  return carta(null, { titulo: t("Resolucion.titulo"), tono: { objetivo: "bien", pista: "presagio", reves: "mal" }[q], rolls: [r], cuerpo: fila(n, t(`Resolucion.${q}`), d.estado === "fracaso" ? t("Resolucion.fracaso") : "") });
}
export async function cumplir() {
  const d = leer(); if (d.estado !== "desafio") return; d.estado = "cumplido"; await guardar(d);
  const l = aventureros().filter(a => a.system.role === "adventurer"); for (const a of l) await a.update({ "system.souls": a.system.souls + 1 });
  return carta(null, { titulo: t("Descenso.cumplido"), tono: "alma", cuerpo: `<p>${t("Descenso.premio")}</p>` });
}

export class Mesa extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rc-mesa", classes: [ID, "rc-hoja", "rc-mesa"], window: { resizable: true, icon: "fa-solid fa-fire" }, position: { width: 620, height: 720 },
    actions: {
      pestana(ev, el) { this.p = el.dataset.p; return this.render(); }, favor: () => favor(), runas: () => runas(), destino: () => dadoDelDestino(), presagio: () => presagiar(null),
      nuevo(ev, el) { return nuevoDescenso(this.element.querySelector("[name=lugar]")?.value ?? ""); }, encuentro: () => encuentro(), despejar: () => despejar(), cumplir: () => cumplir(), dejar: () => guardar({ lugar: "", registro: [] }),
      abrir: (ev, el) => fromUuidSync(el.dataset.uuid)?.sheet.render({ force: true }), alma: (ev, el) => { const a = fromUuidSync(el.dataset.uuid); return a.update({ "system.souls": a.system.souls + 1 }); },
      dia: async () => { for (const a of aventureros()) await a.update({ "system.introspection": false }); ui.notifications.info(t("Mesa.diaHecho")); }, revivir: async () => (await import("./acciones.mjs")).revivir()
    }
  };
  static PARTS = { hoja: { template: `${RUTA}/templates/mesa.hbs`, scrollable: [""] } };
  p = game.user.isGM ? "grupo" : "oraculo";
  get title() { return t(game.user.isGM ? "Mesa.titulo" : "Oraculo.titulo"); }
  async _prepareContext() {
    const d = leer(), dj = game.user.isGM;
    return {
      dj, p: { [this.p]: true }, pestanas: (dj ? ["grupo", "descenso", "oraculo"] : ["oraculo"]).map(k => ({ k, label: t(`Mesa.${k}`), sel: k === this.p })),
      grupo: aventureros().map(a => ({ uuid: a.uuid, name: a.name, img: a.img, s: a.system, clase: a.system.clase ? t(`Clase.${a.system.clase}`) : "", muerto: a.statuses.has("dead"), pct: a.system.res.max ? Math.round(100 * a.system.res.value / a.system.res.max) : 0, estados: Object.keys(C.ESTADOS).filter(k => k !== "dead" && a.statuses.has(k)).map(k => ({ img: C.icono(`estado-${k}`), n: t(`Estado.${k}`) })) })),
      d: d.lugar ? { ...d, nombre: t(`Lugar.${d.lugar}`), texto: tx(OBJETIVOS[d.lugar][d.objetivo]), [d.estado]: true, zonas: Array.from({ length: Math.min(200, d.tam) }, (_, i) => i < d.tam - d.quedan), registro: d.registro.map(x => ({ ...x, label: t(["objetivo", "pista", "reves"].includes(x.tipo) ? "Resolucion.titulo" : `Encuentro.${x.tipo}`) })) } : null,
      lugares: { "": t("Descenso.azar"), ...Object.fromEntries(C.LUGARES.map(([k]) => [k, t(`Lugar.${k}`)])) }
    };
  }
}
let mesa = null;
export const abrirMesa = () => (mesa ??= new Mesa()).render({ force: true });
export const refrescarMesa = () => { if (mesa?.rendered) mesa.render(); };
