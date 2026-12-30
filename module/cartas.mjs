// Tarjetas de chat y diálogos.
import * as C from "./config.mjs";
import { aplicarModo } from "./modos.mjs";
const { ID, t } = C;
export const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

/** Publica una tarjeta. `acciones`: [[acción, texto, icono, solo ("dueno" | "dj" | "")]]. */
export async function carta(actor, { titulo, cuerpo = "", tono = "", rolls = [], flags = {}, acciones = [], pie = "", img = actor?.img }) {
  const botones = acciones.map(([a, texto, ic, solo = "dueno"]) => `<button type="button" data-rc="${a}" data-solo="${solo}"><i class="fa-solid ${ic}" inert></i>${esc(texto)}</button>`).join("");
  const content = `<article class="rc-carta ${tono ? `rc-t-${tono}` : ""}"><header>${img ? `<img src="${esc(img)}" alt="">` : ""}<div><h3>${esc(titulo)}</h3>${actor ? `<p>${esc(actor.name)}</p>` : ""}</div></header><div class="rc-cuerpo">${cuerpo}</div>${pie ? `<footer>${pie}</footer>` : ""}${botones ? `<div class="rc-botones">${botones}</div>` : ""}</article>`;
  const datos = { speaker: ChatMessage.getSpeaker({ actor }), content, rolls, flags: { [ID]: { actor: actor?.uuid ?? "", ...flags } }, ...(rolls.length ? { sound: CONFIG.sounds?.dice } : {}) };
  aplicarModo(datos);
  return ChatMessage.create(datos);
}

/** El dado como piedra tallada: el que cuenta, grande; el descartado, tachado. */
export const piedra = (n, { fuera = false, tono = "" } = {}) => `<span class="rc-piedra ${fuera ? "rc-fuera" : ""} ${tono ? `rc-p-${tono}` : ""}">${n}</span>`;

const { DialogV2 } = foundry.applications.api;
/** Pregunta con formulario. Devuelve sus valores y el botón, o null si se cierra. */
export async function pregunta({ titulo, contenido, botones, ancho = 420, alPintar }) {
  const leer = (ev, boton) => ({ ...Object.fromEntries(new FormData(boton.form)), boton: boton.dataset.action });
  return DialogV2.wait({
    window: { title: titulo }, classes: [ID, "rc-dialogo"], position: { width: ancho }, content: contenido, rejectClose: false,
    buttons: botones.map(b => ({ ...b, callback: leer })), render: (ev, d) => alPintar?.(d.element ?? ev.target.element)
  });
}
export const confirma = async (titulo, texto, si = t("Boton.si")) => (await pregunta({ titulo, contenido: `<p>${texto}</p>`, botones: [{ action: "si", label: si, icon: "fa-solid fa-check", default: true }, { action: "no", label: t("Boton.no"), icon: "fa-solid fa-xmark" }] }))?.boton === "si";
/** Grupo de opciones como piedras que se marcan. */
export const opciones = (nombre, mapa, valor) => `<div class="rc-opciones" role="radiogroup">${Object.entries(mapa).map(([k, v]) => `<label><input type="radio" name="${nombre}" value="${esc(k)}" ${String(k) === String(valor) ? "checked" : ""}><span>${v}</span></label>`).join("")}</div>`;
export const VENTAJAS = () => ({ "-1": t("Tirada.desventaja"), 0: t("Tirada.normal"), 1: t("Tirada.ventaja") });
