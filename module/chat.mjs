// Botones de las tarjetas de chat.
import * as C from "./config.mjs";
import { esc, carta } from "./cartas.mjs";
import * as T from "./tiradas.mjs";
import * as A from "./acciones.mjs";
const { ID, t } = C;

/** El Aventurero de quien juega: el de la ficha seleccionada o el asignado al usuario. */
export const miActor = () => canvas.tokens?.controlled[0]?.actor ?? game.user.character ?? null;
const propio = () => { const a = miActor(); if (!a?.isOwner) { ui.notifications.warn(t("Aviso.elige")); return null; } return a; };

const ACCIONES = {
  async salvar(m) {
    const p = m.flags[ID].pide, a = propio(); if (!a) return;
    const r = await T.salvacion(a, p.k, { ventaja: p.dis ? -1 : 0, motivo: p.texto });
    if (r.exito) return p.cura ? a.estado(p.cura, false) : null;
    if (p.fatiga) await a.fatigar(p.fatiga);
    if (p.efecto || p.dmg) await T.sufrir(a, p.efecto, p.dmg);
  },
  critica: (m, a) => T.critica(a), despertar: (m, a) => A.despertar(a), hogar: (m, a) => carta(a, { titulo: t("Magia.vuelve", { l: a.system.bonfire || t("Hoguera.ultima") }), tono: "hoguera" }),
  rabiaTira: (m, a) => A.acabarRabia(a), rabiaFalla: (m, a) => A.acabarRabia(a, true), revivir: () => A.revivir(),
  "adverso-wit": (m, a) => T.salvacion(a, "wit", { motivo: t("Magia.adversoMotivo") }), "adverso-spi": (m, a) => T.salvacion(a, "spi", { motivo: t("Magia.adversoMotivo") }),
  recibir(m) { const a = propio(); return a && A.recibir(a, m); },
  async almas(m) { const a = propio(), n = m.flags[ID].almas; if (!a?.esAventurero || a.getFlag(ID, "almas")?.includes(m.id)) return; await a.update({ "system.souls": a.system.souls + n }); await a.setFlag(ID, "almas", [...(a.getFlag(ID, "almas") ?? []), m.id].slice(-20)); return carta(a, { titulo: t("Muerte.almas", { n }), tono: "alma", img: C.pieza("parte-alma") }); },
  async tirar(m, a, b) { const r = await T.tirar(b.dataset.f); return carta(a, { titulo: m.flags[ID].ataque?.nombre ?? b.dataset.f, rolls: [r], cuerpo: `<p class="rc-cambio"><b>${r.total}</b></p>` }); },
  async deshacer(m) { const { uuid, ...antes } = m.flags[ID].deshacer, a = fromUuidSync(uuid); if (!a) return; await a.update(antes); await a.estado("dead", false); await m.setFlag(ID, "deshecho", true); ui.notifications.info(t("Aviso.deshecho", { n: a.name })); }
};

/** Filas de los objetivos de un ataque: reaccionar, encajarlo o ya resuelto. */
function pintarGolpes(m, caja) {
  const at = m.flags[ID].ataque;
  caja.innerHTML = at.golpes.map((g, i) => {
    const a = fromUuidSync(g.uuid); if (!a) return "";
    const hecho = T.resuelto(m, i), puede = a.isOwner && !hecho && !a.statuses.has("dead");
    const botones = !puede ? "" : [a.esAventurero && !at.sinDano ? ["reaccionar", t("Boton.reaccionar"), "fa-shield-halved"] : null, ["encajar", t(at.sinDano ? "Boton.resolver" : "Boton.encajar", { n: g.total }), "fa-burst"]].filter(Boolean).map(([q, x, ic]) => `<button type="button" data-golpe="${q}" data-i="${i}"><i class="fa-solid ${ic}" inert></i>${esc(x)}</button>`).join("");
    return `<div class="rc-golpe ${hecho ? "rc-hecho" : ""}"><span>${esc(g.nombre)}</span>${hecho ? `<small><i class="fa-solid fa-check" inert></i> ${t("Dano.resuelto")}</small>` : `<div>${botones}</div>`}</div>`;
  }).join("");
  caja.querySelectorAll("[data-golpe]").forEach(b => b.addEventListener("click", async () => { caja.querySelectorAll("button").forEach(x => { x.disabled = true; }); await (b.dataset.golpe === "reaccionar" ? T.reaccionar(m, Number(b.dataset.i)) : T.encajar(m, Number(b.dataset.i))); pintarGolpes(m, caja); }));
}
/** Al cambiar un actor se repintan los golpes que lo citan en el chat. */
export function repintarGolpes(actor) {
  for (const caja of document.querySelectorAll(".rc-carta [data-rc-golpes]")) {
    const m = game.messages.get(caja.closest("[data-message-id]")?.dataset.messageId);
    if (m?.flags[ID]?.ataque?.golpes.some(g => g.uuid === actor.uuid)) pintarGolpes(m, caja);
  }
}
export function prepararMensaje(m, html) {
  const f = m.flags?.[ID]; if (!f) return;
  html.classList.add("rc-chat");
  const actor = f.actor ? fromUuidSync(f.actor) : null, caja = html.querySelector("[data-rc-golpes]");
  if (caja && f.ataque) pintarGolpes(m, caja);
  html.querySelectorAll("[data-rc]").forEach(b => {
    const { solo } = b.dataset;
    if ((solo === "dueno" && !actor?.isOwner) || (solo === "dj" && !game.user.isGM) || (b.dataset.rc === "deshacer" && f.deshecho)) return b.remove();
    b.addEventListener("click", async () => { b.disabled = true; try { await ACCIONES[b.dataset.rc](m, actor, b); } finally { b.disabled = false; } });
  });
}
/** Ajuste «aplicar solo»: el Guardián activo aplica al momento el daño contra monstruos. */
export async function alCrearMensaje(m) {
  const at = m.flags?.[ID]?.ataque; if (!at || game.user !== game.users.activeGM || !game.settings.get(ID, "autoDano")) return;
  for (const [i, g] of at.golpes.entries()) if (fromUuidSync(g.uuid)?.type === "monster") await T.encajar(m, i);
}
