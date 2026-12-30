// Lo que hace un Aventurero fuera de las tiradas: beber, descansar, morir, lanzar conjuros y usar objetos.
import * as C from "./config.mjs";
import { atacar, caer, ponerEstado, salvacion, tirar } from "./tiradas.mjs";
import { carta, confirma, esc, piedra, pregunta } from "./cartas.mjs";
const { ID, t } = C;
const variante = () => (game.settings.get(ID, "variante") === "lista" ? "lista" : "clase");

/** Un trago: 10 de Res y 2 puntos de Fatiga. */
export async function beber(a) {
  const s = a.system; if (!s.mead.value) return void ui.notifications.warn(t("Aviso.sinHidromiel"));
  const f = Math.min(2, s.fatigue);
  await a.update({ "system.mead.value": s.mead.value - 1, "system.fatigue": s.fatigue - f });
  const r = await a.curar(10);
  return carta(a, { titulo: t("Hoguera.bebe"), tono: "bien", img: C.pieza("parte-cuerno"), cuerpo: `<p>${t("Hoguera.trago", { r, f })}</p>`, pie: t("Hoguera.quedan", { n: a.system.mead.value }) });
}

/** Descanso en la hoguera. Devuelve lo perdido, rellena el cuerno y permite gastar almas y quemar un fardo. */
export async function descansar(a) {
  const s = a.system, fardos = a.items.find(i => i.system.use === "bundle" && i.system.quantity > 0), puedeFardo = fardos && s.vigour.value < s.vigour.max;
  const claves = [...C.CARACTERISTICAS, "vitality"];
  const v = await pregunta({
    titulo: t("Hoguera.titulo"), ancho: 480,
    contenido: `<p>${t("Hoguera.texto")}</p><label class="rc-campo"><span>${t("Hoguera.lugar")}</span><input type="text" name="lugar" value="${esc(s.bonfire)}"></label>
      ${s.souls ? `<fieldset class="rc-gasto"><legend>${t("Hoguera.gasta")} <output data-quedan>${s.souls}</output></legend>${claves.map(k => `<label><span>${t(k === "vitality" ? "Hoja.vitality" : `Car.${k}`)}</span><small>${k === "vitality" ? s.vitality : s[k].max}</small><input type="number" name="${k}" value="0" min="0" max="${s.souls}"></label>`).join("")}</fieldset>` : ""}
      ${puedeFardo ? `<label class="rc-marca"><input type="checkbox" name="fardo"><span>${t("Hoguera.fardo")}</span></label>` : ""}`,
    botones: [{ action: "ok", label: t("Boton.descansar"), icon: "fa-solid fa-fire", default: true }],
    alPintar: el => { const n = [...el.querySelectorAll(".rc-gasto input")], q = el.querySelector("[data-quedan]"); n.forEach(i => i.addEventListener("input", () => { let q0 = s.souls; for (const x of n) { const val = Math.clamp(Math.trunc(Number(x.value) || 0), 0, q0); if (String(val) !== x.value) x.value = val; q0 -= val; } q.value = q0; })); }
  });
  if (!v) return;
  const suben = {}; let quedan = s.souls;
  for (const k of claves) { const n = Math.min(quedan, Math.max(0, Math.trunc(Number(v[k] ?? 0)))); if (n) { suben[k] = n; quedan -= n; } }
  const fuente = a.toObject().system, cambios = { "system.souls": quedan, "system.fatigue": 0, "system.toxic": 0, "system.temp": 0, "system.bleed": { dmg: 0, left: 0 }, "system.mead.value": s.mead.max, "system.bonfire": v.lugar.trim() };
  for (const k of C.CARACTERISTICAS) { const m = fuente[k].max + (suben[k] ?? 0); cambios[`system.${k}`] = { value: m, max: m }; }
  if (suben.vitality) cambios["system.vitality"] = s.vitality + suben.vitality;
  if (v.fardo) { cambios["system.vigour.value"] = s.vigour.value + 1; await gastar(fardos); }
  for (const e of C.SE_VAN) await a.estado(e, false);
  await a.update(cambios); await a.update({ "system.res.value": a.system.lleno ? 0 : a.system.res.max });
  const lista = [t("Hoguera.recupera"), ...Object.entries(suben).map(([k, n]) => `${t(k === "vitality" ? "Hoja.vitality" : `Car.${k}`)} +${n}`), v.fardo ? t("Hoguera.vigor") : ""].filter(Boolean);
  return carta(a, { titulo: v.lugar.trim() || t("Hoguera.titulo"), tono: "hoguera", img: C.pieza("parte-caldero"), cuerpo: `<ul>${lista.map(x => `<li>${esc(x)}</li>`).join("")}</ul><p class="rc-ayuda">${t("Hoguera.vuelven")}</p>`, acciones: [["revivir", t("Hoguera.revivir"), "fa-skull", "dj"]] });
}
/** Devuelve a la vida a los enemigos caídos de la escena que renacen con la hoguera. */
export async function revivir() {
  let n = 0;
  for (const x of canvas.scene?.tokens ?? []) {
    const a = x.actor; if (a?.type !== "monster" || !a.statuses.has("dead") || !a.system.respawn) continue;
    for (const e of Object.keys(C.ESTADOS)) await a.estado(e, false);
    await a.update({ "system.res.value": a.system.res.max, "system.bleed": { dmg: 0, left: 0 }, "system.toxic": 0, ...Object.fromEntries(C.CARACTERISTICAS.map(k => [`system.${k}.value`, a.system[k].max])) }); await a.unsetFlag(ID, "critica"); n++;
  }
  ui.notifications.info(t("Hoguera.revividos", { n }));
}

/** Quitar Fatiga sin hoguera: 1 alma quita d4, y la introspección, una vez al día, se juega el Vigor. */
export async function calmarse(a) {
  const s = a.system; if (!s.fatigue) return void ui.notifications.info(t("Aviso.sinFatiga"));
  const v = await pregunta({ titulo: t("Calma.titulo"), contenido: `<p>${t("Calma.texto", { n: s.fatigue })}</p><ul class="rc-ayuda"><li>${t("Calma.almaTexto")}</li><li>${t("Calma.introTexto", { n: s.vigour.value })}</li></ul>`, botones: [...(s.souls ? [{ action: "alma", label: t("Calma.alma"), icon: "fa-solid fa-ghost", default: true }] : []), ...(s.introspection ? [] : [{ action: "intro", label: t("Calma.intro"), icon: "fa-solid fa-om", default: !s.souls }]), { action: "no", label: t("Boton.no"), icon: "fa-solid fa-xmark" }] });
  if (!v || v.boton === "no") return;
  if (v.boton === "alma") {
    const r = await tirar("1d4"), n = Math.min(s.fatigue, r.total); await a.update({ "system.souls": s.souls - 1, "system.fatigue": s.fatigue - n });
    return carta(a, { titulo: t("Calma.alma"), tono: "bien", rolls: [r], cuerpo: tirada(r, t("Calma.quita", { n })) });
  }
  // «Por debajo» del Vigor es éxito y «por encima», fallo; si empatas, el manual no dice nada y no pasa nada.
  const r = await tirar("1d6"), pasa = r.total < s.vigour.value, falla = r.total > s.vigour.value, n = pasa ? Math.min(s.fatigue, r.total) : 0;
  await a.update({ "system.introspection": true, "system.fatigue": s.fatigue - n, ...(falla ? { "system.vigour.value": s.vigour.value - 1 } : {}) });
  await ajustarRes(a);
  await carta(a, { titulo: t("Calma.intro"), tono: pasa ? "bien" : falla ? "mal" : "", rolls: [r], cuerpo: tirada(r, pasa ? t("Calma.quita", { n }) : t(falla ? "Calma.pierde" : "Calma.nada")) });
  if (falla && a.system.vigour.value === 0) return perderse(a);
}
const tirada = (r, texto, tono = "") => `<div class="rc-tirada">${piedra(r.total, { tono })}<div><strong>${esc(texto)}</strong><small>${r.formula}</small></div></div>`;
const ajustarRes = a => (a.system.res.value > a.system.res.max ? a.update({ "system.res.value": a.system.res.max }) : null);
const perderse = a => carta(a, { titulo: t("Muerte.perdido"), tono: "muerte", cuerpo: `<p>${t("Muerte.perdidoTexto", { n: esc(a.name) })}</p>` });

/** Muere y despierta en la última hoguera: pierde 1 de Vigor y deja caer las almas donde cayó. */
export async function despertar(a) {
  const s = a.system; if (!a.statuses.has("dead")) return;
  const vigor = Math.max(0, s.vigour.value - 1), fuente = a.toObject().system, donde = canvas.scene?.name ?? "";
  await a.update({ "system.vigour.value": vigor, "system.souls": 0, "system.lost": s.souls ? { souls: s.souls, where: donde } : { souls: 0, where: "" } });
  if (vigor === 0) return perderse(a);
  for (const e of C.SE_VAN) await a.estado(e, false);
  await a.update({ "system.fatigue": 0, "system.toxic": 0, "system.temp": 0, "system.bleed": { dmg: 0, left: 0 }, "system.mead.value": s.mead.max, ...Object.fromEntries(C.CARACTERISTICAS.map(k => [`system.${k}.value`, fuente[k].max])) });
  await a.update({ "system.res.value": a.system.lleno ? 0 : a.system.res.max });
  return carta(a, { titulo: t("Muerte.despierta"), tono: "hoguera", img: C.pieza("parte-caldero"), cuerpo: `<p>${t("Muerte.despiertaTexto", { l: esc(s.bonfire || t("Hoguera.ultima")), n: vigor })}</p>${s.souls ? `<p>${t("Muerte.caen", { n: s.souls, l: esc(donde) })}</p>` : ""}${fuente.lost.souls ? `<p>${t("Muerte.perdidas", { n: fuente.lost.souls })}</p>` : ""}`, acciones: [["revivir", t("Hoguera.revivir"), "fa-skull", "dj"]] });
}
export async function recuperarAlmas(a) {
  const { souls } = a.system.lost; if (!souls) return;
  await a.update({ "system.souls": a.system.souls + souls, "system.lost": { souls: 0, where: "" } });
  return carta(a, { titulo: t("Muerte.recupera", { n: souls }), tono: "alma", img: C.pieza("parte-alma") });
}
export const morir = async a => { if (await confirma(t("Muerte.titulo"), t("Muerte.confirma", { n: esc(a.name) }))) return caer(a); };

/* ---------- Conjuros y objetos ---------- */

/** Lanza un conjuro: 1 de Fatiga, salvo si es un pergamino, que se gasta. */
export async function lanzar(a, i) {
  const s = i.system, foco = a.items.some(x => x.system.equipped && x.system.casts === s.school);
  if (!foco && !s.scroll) ui.notifications.warn(t(`Aviso.foco.${s.school}`));
  if (!s.scroll) await a.fatigar(1);
  const texto = await foundry.applications.ux.TextEditor.implementation.enrichHTML(s.description, { relativeTo: i }), acciones = [];
  // En peligro o privado, el Guardián puede pedir una tirada para evitar los efectos adversos.
  if (!s.scroll) acciones.push([`adverso-${s.school === "seer" ? "wit" : "spi"}`, t("Magia.adverso", { c: t(`Car.${s.school === "seer" ? "wit" : "spi"}`) }), "fa-triangle-exclamation"]);
  if (s.effect || s.clears.length || ["heal", "respite"].includes(s.special) || s.heal) acciones.push(["recibir", t("Magia.recibir"), "fa-hand-sparkles", ""]);
  if (s.special === "homeward") acciones.push(["hogar", t("Magia.hogar"), "fa-fire"]);
  if (s.dmg) {
    // La lanza oscilante tiene ventaja contra dragones y gigantes (jotunn).
    const tipos = [...game.user.targets][0]?.actor?.system.types ?? [], ventaja = s.special === "swaying" && tipos.some(x => ["dragon", "jotunn"].includes(x)) ? 1 : 0;
    await atacar(a, { nombre: i.name, img: i.img, formula: s.dmg, magia: true, elemento: s.element, explosivo: s.blast, alcance: s.range, distancia: true, ventaja, nota: `${texto}${s.special === "3d6" ? `<button type="button" class="rc-enlace" data-rc="tirar" data-solo="dueno" data-f="3d6">3d6</button>` : ""}` });
    if (acciones.length) await carta(a, { titulo: i.name, img: i.img, tono: "magia", cuerpo: `<p>${t("Magia.lanzado")}</p>`, acciones });
  } else await carta(a, { titulo: i.name, img: i.img, tono: "magia", cuerpo: `${texto}${/^\d+d\d+$/.test(s.special) ? `<button type="button" class="rc-enlace" data-rc="tirar" data-solo="dueno" data-f="${s.special}">${s.special}</button>` : ""}`, acciones, flags: { conjuro: { effect: s.effect, clears: s.clears, special: s.special, heal: s.heal } } });
  if (s.scroll) return gastar(i);
}
/** Quien pulsa «Recibir» se queda con el efecto del conjuro. */
export async function recibir(a, m) {
  const x = m.flags[ID].conjuro;
  if (x.special === "heal" || x.heal) {
    const v = x.special === "heal" ? C.VARIANTE_CURAR[variante()] : { formula: x.heal };
    if (v.quita) await a.estado(v.quita, false);
    const r = await tirar(v.formula), n = await a.curar(r.total);
    return carta(a, { titulo: t("Magia.cura", { n }), tono: "bien", rolls: r.dice.length ? [r] : [] });
  }
  if (x.special === "respite") {
    const k = C.CARACTERISTICAS.reduce((p, q) => (a.system[q].max - a.system[q].value > a.system[p].max - a.system[p].value ? q : p));
    if (a.system[k].value >= a.system[k].max) return void ui.notifications.info(t("Aviso.nadaPerdido"));
    await a.update({ [`system.${k}.value`]: a.system[k].value + 1 }); return carta(a, { titulo: `${t(`Car.${k}`)} +1`, tono: "bien" });
  }
  for (const e of x.clears) { await a.estado(e, false); if (e === "toxic" && a.esAventurero) await a.update({ "system.toxic": 0 }); }
  if (x.effect) await ponerEstado(a, x.effect);
  return carta(a, { titulo: x.effect ? t(`Estado.${x.effect}`) : t("Magia.purga"), tono: "bien", cuerpo: x.effect ? `<p>${t(`EstadoTexto.${x.effect}`)}</p>` : "" });
}
export const gastar = i => (i.system.quantity > 1 ? i.update({ "system.quantity": i.system.quantity - 1 }) : i.delete());

/** Usa un objeto del inventario según su regla. */
export async function usarObjeto(a, i) {
  const s = i.system, u = s.use, di = (titulo, o = {}) => carta(a, { titulo, img: i.img, ...o });
  const texto = `<div>${await foundry.applications.ux.TextEditor.implementation.enrichHTML(s.description, { relativeTo: i })}</div>`;
  if (i.type === "relic") {
    if (!s.charges.value) return void ui.notifications.warn(t("Aviso.sinCargas", { i: i.name }));
    await i.update({ "system.charges.value": s.charges.value - 1 });
    return di(i.name, { tono: "magia", cuerpo: texto, pie: t("Magia.cargas", { n: i.system.charges.value, m: s.charges.max }) });
  }
  if (u === "apple") { const n = Math.min(1, a.system.fatigue); await a.fatigar(-n); await gastar(i); return di(i.name, { tono: "bien", cuerpo: `<p>${t("Calma.quita", { n })}</p>` }); }
  if (u === "stockfish") {
    const v = await pregunta({ titulo: i.name, contenido: texto, botones: [{ action: "comer", label: t("Usa.comer"), icon: "fa-solid fa-fish", default: true }, { action: "dar", label: t("Usa.dar"), icon: "fa-solid fa-paw" }] }); if (!v) return;
    if (v.boton === "comer") await a.update({ "system.spi.value": Math.min(a.system.spi.max, a.system.spi.value + 1) });
    await gastar(i); return di(i.name, { tono: "bien", cuerpo: `<p>${t(v.boton === "comer" ? "Usa.comido" : "Usa.dado")}</p>` });
  }
  if (u === "waters") {
    const v = await pregunta({ titulo: i.name, contenido: texto, botones: [{ action: "beber", label: t("Usa.beber"), icon: "fa-solid fa-glass-water", default: true }, { action: "lanzar", label: t("Usa.lanzar"), icon: "fa-solid fa-burst" }] }); if (!v) return;
    await gastar(i);
    if (v.boton === "beber") return di(i.name, { tono: "bien", cuerpo: `<p>${t("Magia.cura", { n: await a.curar(8) })}</p>` });
    const no = [...game.user.targets].filter(x => x.actor?.noMuerto).map(x => ({ uuid: x.actor.uuid, nombre: x.name, actor: x.actor }));
    if (game.user.targets.size && !no.length) ui.notifications.warn(t("Aviso.soloNoMuertos"));
    return atacar(a, { nombre: i.name, img: i.img, formula: "1d10", magia: true, explosivo: true, distancia: true, a: no });
  }
  if (u === "oil") { await gastar(i); return atacar(a, { nombre: i.name, img: i.img, formula: "1d8", explosivo: true, elemento: "fire", distancia: true }); }
  if (u === "bundle") return void ui.notifications.info(t("Usa.fardo"));
  if (u === "bale") { await gastar(i); await di(t("Usa.hoguera"), { tono: "hoguera", cuerpo: texto }); return descansar(a); }
  if (u === "skeletonKey" || u === "jawbone") {
    const r = await tirar("1d20"), n = r.total, q = u === "jawbone" ? (n === 1 ? "habla" : n === 20 ? "venga" : "calla") : n <= 2 ? "abre" : n === 20 ? "rompe" : "nada";
    if (q === "rompe") await gastar(i);
    return di(i.name, { rolls: [r], tono: ["abre", "habla"].includes(q) ? "bien" : n === 20 ? "mal" : "", cuerpo: tirada(r, t(`Usa.${q}`)) });
  }
  if (u === "effigy") {
    if (!await confirma(i.name, t("Usa.efigie"))) return;
    await a.update({ "system.vigour.value": Math.max(0, a.system.vigour.value - 1) }); await ajustarRes(a);
    await di(i.name, { tono: "magia", cuerpo: `<p>${t("Usa.llamado")}</p>` }); if (a.system.vigour.value === 0) return perderse(a); return;
  }
  if (u === "memento") { if (!await confirma(i.name, t("Usa.recuerdo", { n: a.system.souls }))) return; await a.update({ "system.souls": 0 }); return di(i.name, { tono: "hoguera", cuerpo: `<p>${t("Magia.vuelve", { l: esc(a.system.bonfire || t("Hoguera.ultima")) })}</p>` }); }
  return di(i.name, { cuerpo: s.description ? texto : "" });
}

/* ---------- Paso de los turnos (lo ejecuta el cliente del Guardián) ---------- */
export async function alEmpezarTurno(a) {
  const { danar, perderCaracteristica } = await import("./tiradas.mjs"), s = a.system; if (a.statuses.has("dead")) return;
  if (s.regen && s.res.value < s.res.max) { const v = Math.min(s.res.max, s.res.value + s.regen); await a.update({ "system.res.value": v }); await carta(a, { titulo: t("Combate.regenera", { n: v - s.res.value }), tono: "bien" }); }
  if (s.toxic) await perderCaracteristica(a, "str", s.toxic);
  if (s.bleed.left > 0) {
    await danar(a, s.bleed.dmg, { nombre: t("Estado.bleeding"), ignora: true }); const left = a.system.bleed.left - 1;
    await a.update({ "system.bleed": { dmg: left ? s.bleed.dmg : 0, left } }); if (!left) await a.estado("bleeding", false);
  }
  if (a.statuses.has("poisoned")) await carta(a, { titulo: t("Estado.poisoned"), tono: "peligro", cuerpo: `<p>${t("EstadoTexto.poisoned")}</p>`, flags: { pide: { k: "str", cura: "poisoned", a: [a.uuid], texto: "" } }, acciones: [["salvar", t("Tirada.salvacion", { c: t("Car.str") }), "fa-dice-d20", ""]] });
  if (a.statuses.has("replenishment")) await a.curar(1);
  for (const e of ["replenishment", "muspell", "raging"]) {
    if (!a.statuses.has(e) || a.system.left[e] === undefined) continue;
    const n = a.system.left[e] - 1; await a.update({ [`system.left.${e}`]: Math.max(0, n) });
    if (n > 0) continue;
    if (e !== "raging") { await a.estado(e, false); continue; }
    await carta(a, { titulo: t("Rabia.acaba"), tono: "peligro", cuerpo: `<p>${t("Rabia.texto")}</p>`, acciones: [["rabiaTira", t("Tirada.salvacion", { c: t("Car.spi") }), "fa-dice-d20", "dueno"], ["rabiaFalla", t("Rabia.falla"), "fa-paw", "dueno"]] });
  }
}
/** Al acabar el turno se van los estados de un solo turno. */
export async function alAcabarTurno(a) { for (const e of ["dazed", "noReaction", "sanctuary"]) await a.estado(e, false); }
export async function acabarRabia(a, falla = false) {
  if (!a.statuses.has("raging")) return;
  const r = falla ? { exito: false } : await salvacion(a, "spi", { motivo: t("Hab.rage.n") });
  if (r.exito) { await a.estado("raging", false); await a.fatigar(2); return; }
  await a.update({ "system.spi.value": Math.max(0, a.system.spi.value - 1) });
  await carta(a, { titulo: t("Rabia.bestia"), tono: "mal", cuerpo: `<p>${t("Rabia.bestiaTexto")}</p>` });
  if (a.system.spi.value === 0) return caer(a);
}
