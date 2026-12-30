// Tiradas de salvación, ataques, reacciones y daño.
import * as C from "./config.mjs";
import { carta, esc, opciones, piedra, pregunta, VENTAJAS } from "./cartas.mjs";
import { PRESAGIOS, tx } from "./tablas.mjs";
const { ID, t } = C;
const signo = n => Math.sign(n);
const ajuste = k => game.settings.get(ID, k);
export const tirar = async f => new Roll(f).evaluate();
/** Una habilidad con los valores de la página de clase o los de la lista de equipo, según el ajuste. */
export const habilidad = k => { const h = C.HABILIDADES[k]; return { ...h, ...(ajuste("variante") === "lista" ? h.lista : {}) }; };

/* ---------- Salvaciones ---------- */

/** Tira 1d20 contra una característica: igual o menos pasa, el 1 siempre y el 20 nunca. */
export async function salvacion(actor, k, { ventaja = 0, motivo = "", opc = false, critica = false, magica = false, sigue = null } = {}) {
  const s = actor.system, porque = [];
  if (k === "dex" && s.torpe) { ventaja -= 1; porque.push(t("Tirada.torpe")); }
  if (critica && s.critAdv && (s.critAdv === "always" || !actor.getFlag(ID, "critica"))) { ventaja += 1; porque.push(t("Tirada.legendaria")); }
  if (opc) {
    const v = await pregunta({ titulo: t("Tirada.salvacion", { c: t(`Car.${k}`) }), contenido: opciones("v", VENTAJAS(), signo(ventaja)) + `<label class="rc-campo"><span>${t("Tirada.motivo")}</span><input type="text" name="motivo" value="${esc(motivo)}"></label>`, botones: [{ action: "ok", label: t("Boton.tirar"), icon: "fa-solid fa-dice-d20", default: true }] });
    if (!v) return null; ventaja = Number(v.v); motivo = v.motivo;
  }
  if (actor.statuses.has("fortune")) { ventaja += 1; porque.push(t("Estado.fortune")); await actor.estado("fortune", false); }
  if (magica && actor.statuses.has("magicProtection")) { ventaja += 1; porque.push(t("Estado.magicProtection")); }
  if (critica && s.critAdv === "first") await actor.setFlag(ID, "critica", true);
  const neto = signo(ventaja), rolls = [await tirar("1d20")]; if (neto) rolls.push(await tirar("1d20"));
  const n = rolls.map(r => r.total), total = neto > 0 ? Math.min(...n) : neto < 0 ? Math.max(...n) : n[0], valor = s[k].value;
  const exito = total === 1 || (total !== 20 && total <= valor), i = n.indexOf(total);
  const dados = n.map((x, j) => piedra(x, { fuera: j !== i, tono: j === i ? (exito ? "bien" : "mal") : "" })).join("");
  const m = await carta(actor, {
    titulo: critica ? t("Tirada.critica") : t("Tirada.salvacion", { c: t(`Car.${k}`) }), tono: exito ? "bien" : "mal", rolls,
    cuerpo: `${motivo ? `<p class="rc-motivo">${esc(motivo)}</p>` : ""}<div class="rc-tirada">${dados}<div><strong>${t(exito ? "Tirada.pasa" : "Tirada.falla")}</strong><small>${t("Tirada.contra", { c: t(`Car.${k}`), n: valor })}</small></div></div>`,
    pie: porque.length ? esc(porque.join(", ")) : "", flags: { salvacion: { k, exito, total } }
  });
  await sigue?.(exito);
  return { exito, total, mensaje: m };
}

/** Pide una tirada a los objetivos: cada dueño pulsa el botón de la tarjeta y, si falla, sufre el efecto. */
export async function pedirSalvacion(actor, { k, dis = false, efecto = "", dmg = "", texto = "" }) {
  const a = [...game.user.targets].map(x => x.actor?.uuid).filter(Boolean);
  return carta(actor, { titulo: t("Tirada.pide", { c: t(`Car.${k}`) }), tono: "peligro", cuerpo: `<p>${esc(texto)}</p>`, flags: { pide: { k, dis, efecto, dmg, texto, a } }, acciones: [["salvar", t("Tirada.salvacion", { c: t(`Car.${k}`) }), "fa-dice-d20", ""]] });
}

/** Sorpresa: una tirada de Destreza para actuar antes; quien falla no reacciona en su primer turno. */
export async function preguntarSorpresa(actor) {
  const v = await pregunta({ titulo: actor.name, contenido: `<p>${t("Combate.sorpresa")}</p>`, botones: [{ action: "no", label: t("Combate.noSorpresa"), icon: "fa-solid fa-eye", default: true }, { action: "si", label: t("Combate.siSorpresa"), icon: "fa-solid fa-bolt" }] });
  if (v?.boton !== "si") return 20;
  const r = await salvacion(actor, "dex", { motivo: t("Combate.motivoSorpresa") });
  if (r.exito) return 20;
  await actor.estado("noReaction"); return 0;
}

/* ---------- Ataques ---------- */

const multiplicar = (f, n) => (n === 1 ? f : f.replace(/(\d*)d(\d+)/g, (_, a, b) => `${(Number(a) || 1) * n}d${b}`));
const maximo = r => r.dice.some(d => d.results.some(x => x.active !== false && x.result === d.faces));
/** Tira daño con ventaja (el mayor de dos) o desventaja (el menor). */
async function dado(f, neto) {
  const a = await tirar(f); if (!neto) return { r: a, todas: [a] };
  const b = await tirar(f), r = (neto > 0 ? b.total > a.total : b.total < a.total) ? b : a; return { r, todas: [a, b] };
}
const objetivos = () => [...game.user.targets].filter(x => x.actor).map(x => ({ uuid: x.actor.uuid, nombre: x.name, actor: x.actor }));
/** Resistencias, debilidades y conjuros del objetivo que cambian la tirada de daño. */
function frente(actor, { magia, elemento }) {
  const s = actor?.system, que = [magia ? "magic" : "mundane", elemento].filter(Boolean); if (!s) return { v: 0, notas: [] };
  const notas = []; let v = 0;
  const r = que.find(q => s.resist?.includes(q)), w = que.find(q => s.weak?.includes(q));
  if (r) { v -= 1; notas.push(t("Dano.resiste", { q: t(`Defensa.${r}`) })); }
  if (w) { v += 1; notas.push(t("Dano.debil", { q: t(`Defensa.${w}`) })); }
  if (magia && actor.statuses.has("resistMagic")) { v -= 1; notas.push(t("Estado.resistMagic")); }
  return { v, notas };
}

/**
 * Tira el daño y publica la tarjeta con sus objetivos.
 * d: { nombre, formula, ventaja, magia, ignora, explosivo, elemento, distancia, alcance, extra, estado, sangra, objetivo, direTexto, direObjetivo, nota, a, img }
 */
export async function atacar(actor, d) {
  let a = d.a ?? objetivos(); const rolls = [], golpes = [], cuerpo = !d.distancia && !d.magia;
  if (!a.length) a = [{ uuid: "", nombre: "", actor: null }];
  let f = d.formula; if (cuerpo && actor.items?.some(i => i.type === "ring" && i.system.equipped && i.system.reroll)) f = f.replace(/(\d*d\d+)/g, "$1r1");
  const una = !d.explosivo; let comun = null;
  for (const x of a) {
    const fr = frente(x.actor, d), neto = signo((d.ventaja ?? 0) + fr.v);
    const tirada = una && comun?.neto === neto ? comun : { ...(await dado(f, neto)), neto };
    if (tirada !== comun) {
      tirada.dire = maximo(tirada.r); tirada.total = tirada.r.total; rolls.push(...tirada.todas);
      if (d.extra && tirada.dire) { const e = await tirar(multiplicar(d.extra, 1)); rolls.push(e); tirada.mas = e.total; tirada.total += e.total; }
      comun = tirada;
    }
    golpes.push({ uuid: x.uuid, nombre: x.nombre, total: tirada.total, dire: tirada.dire, dados: tirada.todas.map(r => r.total), mas: tirada.mas ?? 0, cual: tirada.todas.indexOf(tirada.r), neto, notas: fr.notas });
  }
  const sangra = d.sangra ? (await tirar("1d4")).total : 0;
  const marcas = [d.magia && t("Dano.magico"), d.elemento && t(`Defensa.${d.elemento}`), d.explosivo && t("Dano.explosivo"), d.alcance].filter(Boolean);
  const fila = g => `<div class="rc-tirada">${g.dados.map((n, j) => piedra(n, { fuera: j !== g.cual, tono: j === g.cual && g.dire ? "atroz" : "" })).join("")}${g.mas ? piedra(`+${g.mas}`, { tono: "atroz" }) : ""}<div><strong>${t("Dano.dano", { n: g.total })}</strong><small>${esc([f.replace(/r1\b/g, ""), g.neto ? VENTAJAS()[g.neto].toLowerCase() : "", ...g.notas].filter(Boolean).join(", "))}</small></div></div>`;
  const dire = golpes.some(g => g.dire) && d.direTexto;
  const m = await carta(actor, {
    titulo: d.nombre, tono: dire ? "atroz" : "ataque", rolls, img: d.img ?? actor.img,
    cuerpo: `${d.nota ? `<p class="rc-motivo">${d.nota}</p>` : ""}${(una ? [golpes[0]] : golpes).map((g, i) => (una || !g.nombre ? "" : `<h4>${esc(g.nombre)}</h4>`) + fila(g)).join("")}${sangra ? `<p>${t("Dano.sangra", { n: sangra })}</p>` : ""}${dire ? `<p class="rc-dire"><strong>${t("Dano.atroz")}</strong> ${esc(d.direTexto)}</p>` : ""}<div data-rc-golpes></div>`,
    pie: esc(marcas.join(", ")),
    flags: { ataque: { nombre: d.nombre, formula: f, magia: !!d.magia, ignora: !!d.ignora, elemento: d.elemento ?? "", golpes: golpes.filter(g => g.uuid).map(({ uuid, nombre, total, dire }) => ({ uuid, nombre, total, dire })), estado: d.estado ?? "", sangra, objetivo: d.objetivo ?? null, direObjetivo: d.direObjetivo ?? null } }
  });
  return m;
}

/** Ventaja al daño, multiplicador y dado de un arma en manos de este actor. */
function golpeDe(actor, item) {
  const s = item?.system, cuerpo = !s?.ranged; let f = s?.dmg || "1d4", n = 1;
  if (item && actor.statuses.has("temper")) f = f.replace(/\d*d\d+/, "1d12");
  if (cuerpo && actor.statuses.has("raging")) n *= 2;
  if (cuerpo && actor.statuses.has("ignited")) n *= 2;
  return { f, n, ventaja: s?.dual || s?.bulky ? 1 : 0, ignora: cuerpo && actor.statuses.has("ignited") };
}
/** Ataque normal con un arma, o sin armas (1d4). Con dos armas o a dos manos hay ventaja al daño. */
export async function atacarCon(actor, item, { opc = false, ventaja, a, n = 1 } = {}) {
  const g = golpeDe(actor, item), s = item?.system ?? {}; ventaja ??= g.ventaja; let ignora = g.ignora;
  if (opc) {
    const v = await pregunta({ titulo: item?.name ?? t("Dano.sinArmas"), contenido: opciones("v", VENTAJAS(), signo(ventaja)) + `<p class="rc-ayuda">${t("Dano.cuando")}</p><label class="rc-marca"><input type="checkbox" name="ignora" ${ignora ? "checked" : ""}><span>${t("Dano.ignora")}</span></label>`, botones: [{ action: "ok", label: t("Boton.atacar"), icon: "fa-solid fa-hand-fist", default: true }] });
    if (!v) return; ventaja = Number(v.v); ignora = !!v.ignora;
  }
  return atacar(actor, { nombre: item?.name ?? t("Dano.sinArmas"), img: item?.img, formula: multiplicar(g.f, g.n * n), ventaja, ignora, magia: s.magic, elemento: s.element, distancia: s.ranged, alcance: s.range, a });
}
export async function atacarMonstruo(actor, i, { opc = false } = {}) {
  const x = actor.system.attacks[i], lineas = actor.system.lines.filter(l => l.dire && (l.attack === i || l.attack === -1)); let ventaja = x.dual ? 1 : 0, formula = x.dmg;
  if (!formula) return;
  if (opc) { const v = await pregunta({ titulo: x.name, contenido: opciones("v", VENTAJAS(), ventaja), botones: [{ action: "ok", label: t("Boton.atacar"), icon: "fa-solid fa-hand-fist", default: true }] }); if (!v) return; ventaja = Number(v.v); }
  if (x.veces > 1) formula = `${x.veces}${formula.replace(/^\d*/, "")}kh`; // varios dados y se queda el mayor
  const salva = lineas.find(l => l.save || l.effect || l.dmg);
  return atacar(actor, { nombre: x.name, formula, ventaja, magia: x.magic, explosivo: x.blast, elemento: x.element, distancia: x.ranged, alcance: x.range, direTexto: lineas.map(l => l.text).join(" "), direObjetivo: salva ? { salv: salva.save, dis: salva.dis, estado: salva.effect, dmg: salva.dmg, texto: salva.text } : null });
}

/** Usa una habilidad activa con el objeto que la da. */
export async function usarHabilidad(actor, k, { opc = false } = {}) {
  const h = habilidad(k), item = actor.habilidades.find(x => x.k === k)?.item, nombre = t(`Hab.${k}.n`);
  if (h.reaccion) return ui.notifications.info(t("Aviso.reaccion"));
  if (h.propio) {
    if (h.fatiga) await actor.fatigar(h.fatiga);
    await ponerEstado(actor, h.propio); const n = actor.system.left[h.propio];
    return carta(actor, { titulo: nombre, tono: "ataque", img: item?.img, cuerpo: `<p>${t(`Hab.${k}.d`)}</p>${n ? `<p><strong>${t("Dano.asaltos", { n })}</strong></p>` : ""}` });
  }
  const g = golpeDe(actor, item), doble = h.dados === "doble", f = { arma: g.f, doble: g.f }[h.dados] ?? h.dados; let ventaja = h.ventaja ? 1 : 0;
  if (opc) { const v = await pregunta({ titulo: nombre, contenido: `<p>${t(`Hab.${k}.d`)}</p>${f ? opciones("v", VENTAJAS(), ventaja) : ""}`, botones: [{ action: "ok", label: t("Boton.usar"), icon: "fa-solid fa-hand-fist", default: true }] }); if (!v) return; ventaja = Number(v.v ?? 0); }
  let exito = true;
  if (h.salv) { const r = await salvacion(actor, h.salv, { motivo: nombre }); if (!r) return; exito = r.exito; }
  if (h.fatiga) await actor.fatigar(h.fatiga);
  if (!exito && h.contra) return carta(actor, { titulo: nombre, tono: "peligro", img: item?.img, cuerpo: `<p>${t(`Dano.contra.${h.falla}`)}</p>` });
  if (!f) { // desarmar y frenesí: solo tirada del rival
    const a = objetivos();
    return carta(actor, { titulo: nombre, tono: "ataque", img: item?.img, cuerpo: `<p>${t(`Hab.${k}.d`)}</p><div data-rc-golpes></div>`, flags: { ataque: { nombre, sinDano: true, golpes: a.map(x => ({ uuid: x.uuid, nombre: x.nombre, total: 0 })), objetivo: h.objetivo } } });
  }
  const arma = ["arma", "doble"].includes(h.dados);
  return atacar(actor, {
    nombre, img: item?.img, formula: multiplicar(f, (doble ? 2 : 1) * (h.distancia ? 1 : g.n)), ventaja, ignora: g.ignora && !h.distancia, magia: h.magia ?? (arma && item?.system.magic), elemento: h.elemento, distancia: h.distancia, alcance: h.alcance ?? (h.distancia ? item?.system.range : ""),
    extra: h.extra ? g.f : "", estado: h.estado, sangra: h.sangra, objetivo: h.objetivo, direTexto: h.dire ? t(`Hab.${k}.dire`) : "", direObjetivo: h.direObjetivo
  });
}
export async function ponerEstado(actor, e) {
  const { turnos } = C.ESTADOS[e];
  if (turnos) await actor.update({ [`system.left.${e}`]: (await tirar(turnos)).total });
  if (e === "innerFire") await actor.update({ "system.temp": (await tirar("1d6")).total });
  return actor.estado(e);
}

/* ---------- Golpes y reacciones ---------- */

export const resuelto = (m, i) => { const a = fromUuidSync(m.flags[ID].ataque.golpes[i]?.uuid); return !!a?.getFlag(ID, "resueltos")?.includes(`${m.id}.${i}`); };
const resolver = (a, m, i) => a.setFlag(ID, "resueltos", [...(a.getFlag(ID, "resueltos") ?? []), `${m.id}.${i}`].slice(-30));

/** Aplica un golpe de la tarjeta a su objetivo, con sus efectos. */
export async function encajar(m, i, total) {
  const at = m.flags[ID].ataque, g = at.golpes[i], a = fromUuidSync(g.uuid);
  if (!a?.isOwner || resuelto(m, i)) return;
  await resolver(a, m, i);
  if (!at.sinDano) await danar(a, total ?? g.total, { magia: at.magia, ignora: at.ignora, elemento: at.elemento, nombre: at.nombre });
  if (at.estado) await a.estado(at.estado);
  if (at.sangra) { await a.update({ "system.bleed": { dmg: at.sangra, left: at.sangra } }); await a.estado("bleeding"); }
  for (const o of [at.objetivo, g.dire ? at.direObjetivo : null]) {
    if (!o || a.statuses.has("dead") || (o.nota === "frenzy" && a.noMuerto)) continue;
    // Un golpe atroz sin tirada (el abrazo del oso, la maldición del alce) se sufre sin más.
    const r = o.salv ? await salvacion(a, o.salv, { ventaja: o.dis ? -1 : 0, motivo: o.texto ?? at.nombre }) : { exito: false };
    if (!r.exito) await sufrir(a, o.estado, o.dmg);
  }
}
/** Lo que sufre quien falla una tirada pedida: un estado, daño a una característica o ambos. */
export async function sufrir(a, estado, dmg) {
  if (estado === "toxic" && a.esAventurero) await a.update({ "system.toxic": a.system.toxic + 1 });
  if (estado) await ponerEstado(a, estado);
  if (estado === "armLost" || estado === "legLost") dmg ||= estado === "armLost" ? "1d4 str" : "1d6 dex";
  if (dmg) { const [f, k] = dmg.split(" "), r = await tirar(f); await perderCaracteristica(a, k, r.total, [r]); }
  if (a.esAventurero) await a.comprobarCarga();
}
export async function perderCaracteristica(a, k, n, rolls = []) {
  const antes = a.system[k].value, v = Math.max(0, antes - n);
  await a.update({ [`system.${k}.value`]: v });
  await carta(a, { titulo: t("Dano.pierde", { n, c: t(`Car.${k}`) }), tono: "mal", rolls, cuerpo: `<p class="rc-cambio">${t(`Car.${k}`)} <s>${antes}</s> <b>${v}</b></p>`, flags: { deshacer: { uuid: a.uuid, [`system.${k}.value`]: antes } }, acciones: [["deshacer", t("Boton.deshacer"), "fa-rotate-left", "dj"]] });
  if (v === 0) await caer(a);
}

/** Reacción de un Aventurero ante un golpe. */
export async function reaccionar(m, i) {
  const at = m.flags[ID].ataque, g = at.golpes[i], a = fromUuidSync(g.uuid); if (!a?.isOwner || resuelto(m, i)) return;
  if (a.system.sinReaccion) return void ui.notifications.warn(t("Aviso.sinReaccion", { n: a.name }));
  const l = [...["roll", "withdraw"].map(k => ({ k, ...habilidad(k) })), ...a.habilidades.filter(h => h.reaccion).map(h => ({ ...h, ...habilidad(h.k) }))].filter(h => !(h.fisico && at.magia));
  const v = await pregunta({
    titulo: t("Reaccion.titulo", { n: at.nombre }), ancho: 460, contenido: `<p>${t("Reaccion.llega", { n: g.total, d: at.magia ? a.system.defMagica : a.system.def })}</p>${opciones("k", Object.fromEntries(l.map(h => [h.k, `<b>${t(`Hab.${h.k}.n`)}</b><small>${t(`Car.${h.salv}`)} ${a.system[h.salv].value}${h.fatiga ? `, ${t("Hoja.fatiga1")}` : ""}. ${t(`Hab.${h.k}.d`)}</small>`])), l[0].k).replace("rc-opciones", "rc-opciones rc-largas")}`,
    botones: [{ action: "ok", label: t("Boton.reaccionar"), icon: "fa-solid fa-shield-halved", default: true }]
  });
  if (!v || resuelto(m, i)) return;
  const h = l.find(x => x.k === v.k), r = await salvacion(a, h.salv, { motivo: t(`Hab.${h.k}.n`), magica: at.magia });
  if (h.fatiga) await a.fatigar(h.fatiga);
  if (r.exito) {
    await resolver(a, m, i);
    if (!h.replica) return;
    const de = fromUuidSync(m.flags[ID].actor), arma = a.items.find(x => x.type === "weapon" && x.system.equipped && !x.system.ranged) ?? null;
    return atacarCon(a, arma, { ventaja: h.replica === "adv" ? 1 : undefined, n: h.replica === "double" ? 2 : 1, a: de ? [{ uuid: de.uuid, nombre: de.name, actor: de }] : undefined });
  }
  let total = g.total;
  if (h.falla) {
    const f = h.falla === "d4" ? "1d4" : at.formula, o = await tirar(f);
    total = { d4: o.total, adv: Math.max(total, o.total), dis: Math.min(total, o.total), double: total + o.total }[h.falla];
    await carta(a, { titulo: t(`Hab.${h.k}.n`), tono: "peligro", rolls: [o], cuerpo: `<div class="rc-tirada">${piedra(o.total)}<div><strong>${t("Dano.dano", { n: total })}</strong><small>${t(`Reaccion.falla.${h.falla}`)}</small></div></div>` });
  }
  return encajar(m, i, total);
}

/* ---------- Daño ---------- */

/** Resta el daño: Defensa, Resiliencia temporal, Resiliencia y, lo que sobra, Fuerza. */
export async function danar(a, n, { magia = false, ignora = false, elemento = "", nombre = "" } = {}) {
  const s = a.system, pasos = [], antes = { "system.res.value": s.res.value, "system.str.value": s.str.value, "system.temp": s.temp ?? 0 }; let d = n;
  const inmune = [magia ? "magic" : "mundane", elemento].find(q => q && s.immune?.includes(q)) ?? (elemento === "fire" && a.statuses.has("muspell") ? "fire" : "");
  if (inmune) { d = 0; pasos.push(t("Dano.inmune", { q: t(`Defensa.${inmune}`) })); }
  if (d && !magia && a.statuses.has("seidrShield")) { d = 0; pasos.push(t("Estado.seidrShield")); await a.estado("seidrShield", false); }
  const def = ignora ? 0 : magia ? s.defMagica : s.def;
  if (d && def) { pasos.push(t("Dano.def", { n: Math.min(def, d) })); d = Math.max(0, d - def); }
  if (d && magia && a.statuses.has("magicProtection")) { pasos.push(t("Dano.absorbe", { n: Math.min(8, d) })); d = Math.max(0, d - 8); await a.estado("magicProtection", false); }
  const temp = Math.min(s.temp ?? 0, d); d -= temp;
  const res = Math.max(0, s.res.value - d), sobra = Math.max(0, d - s.res.value), str = Math.max(0, s.str.value - sobra);
  await a.update({ "system.res.value": res, "system.str.value": str, ...(a.esAventurero ? { "system.temp": (s.temp ?? 0) - temp } : {}) });
  const presagio = a.esAventurero && antes["system.res.value"] > 0 && res === 0 && !sobra;
  const cuerpo = `<p class="rc-cambio">${t("Hoja.res")} <s>${antes["system.res.value"]}</s> <b>${res}</b>${sobra ? `<span>${t("Car.str")} <s>${antes["system.str.value"]}</s> <b>${str}</b></span>` : ""}</p>${pasos.length ? `<p class="rc-ayuda">${esc(pasos.join(", "))}</p>` : ""}`;
  const pide = sobra > 0 && str > 0;
  await carta(a, { titulo: t(d + temp ? "Dano.recibe" : "Dano.nada", { n: d + temp }), tono: d ? "mal" : "bien", cuerpo, pie: esc(nombre), flags: { deshacer: { uuid: a.uuid, ...antes } }, acciones: [...(pide && a.esAventurero ? [["critica", t("Tirada.critica"), "fa-skull", "dueno"]] : []), ["deshacer", t("Boton.deshacer"), "fa-rotate-left", "dj"]] });
  if (presagio) await presagiar(a);
  if (sobra && str === 0) await caer(a);
  else if (pide && !a.esAventurero) await critica(a);
  return d + temp;
}
/** Salvación contra daño crítico: quien falla, muere. */
export async function critica(a) {
  if (a.statuses.has("dead")) return;
  const r = await salvacion(a, "str", { critica: true }); if (!r || r.exito) return;
  if (a.statuses.has("rebirth")) {
    await a.estado("rebirth", false); await a.update({ "system.res.value": a.system.res.max, "system.fatigue": Math.max(0, a.system.fatigue - 2) });
    return carta(a, { titulo: t("Estado.rebirth"), tono: "bien", cuerpo: `<p>${t("Combate.renace")}</p>` });
  }
  return caer(a);
}
export async function caer(a) {
  if (a.statuses.has("dead")) return;
  const s = a.system; await a.estado("dead");
  if (a.esAventurero) return carta(a, { titulo: t("Muerte.titulo"), tono: "muerte", cuerpo: `<p>${t(`Muerte.${s.role || "adventurer"}`)}</p>`, acciones: s.role === "adventurer" ? [["despertar", t("Muerte.boton"), "fa-fire", "dueno"]] : [] });
  const rolls = []; let texto = "";
  if (s.defeat.die) {
    const r = await tirar(s.defeat.die); rolls.push(r); const si = r.total <= s.defeat.max; texto = `<div class="rc-tirada">${piedra(r.total, { tono: si ? "atroz" : "" })}<div><small>${esc(s.defeat.text)}</small></div></div>`;
    if (si && s.defeat.reform) { await a.estado("dead", false); await a.update({ "system.res.value": Math.floor(s.res.max / 2), "system.str.value": s.str.max }); return carta(a, { titulo: t("Muerte.reforma"), tono: "peligro", rolls, cuerpo: texto }); }
  }
  return carta(a, { titulo: t("Muerte.cae"), tono: "muerte", rolls, cuerpo: `${texto}${s.souls ? `<p>${t("Muerte.almas", { n: s.souls })}</p>` : ""}`, flags: { almas: s.souls }, acciones: s.souls ? [["almas", t("Boton.recoger"), "fa-ghost", ""]] : [] });
}
export async function presagiar(a, cueva = false) {
  const r = await tirar("1d8"), x = PRESAGIOS[r.total - 1];
  return carta(a, { titulo: t("Presagio"), tono: "presagio", rolls: [r], cuerpo: `<div class="rc-tirada">${piedra(r.total)}<p>${esc(tx(x.t))}</p></div>`, flags: { pide: { k: x.k, efecto: x.e ?? "", fatiga: x.fatiga ?? 0, texto: "", a: a ? [a.uuid] : [] } }, acciones: [["salvar", t("Tirada.salvacion", { c: t(`Car.${x.k}`) }), "fa-dice-d20", ""]] });
}
