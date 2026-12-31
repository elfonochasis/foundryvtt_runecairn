import * as C from "./module/config.mjs";
import { AventureroData, ITEMS, MonstruoData } from "./module/datos.mjs";
import { RCActor, RCCombat, RCItem } from "./module/documentos.mjs";
import { HojaAventurero, HojaMonstruo, HojaObjeto } from "./module/hojas.mjs";
import { Creacion } from "./module/creacion.mjs";
import * as T from "./module/tiradas.mjs";
import * as A from "./module/acciones.mjs";
import { alCrearMensaje, miActor, prepararMensaje, repintarGolpes } from "./module/chat.mjs";
import { abrirMesa, refrescarMesa } from "./module/mesa.mjs";
import { registrarSoporte } from "./module/soporte.mjs";
const { ID, t } = C;
registrarSoporte({ id: ID, tipo: "system", titulo: "Runecairn", repo: "https://github.com/elfonochasis/foundryvtt_runecairn" });

Hooks.once("init", () => {
  game.runecairn = { config: C, tiradas: T, acciones: A, abrirMesa, macro, crear: a => new Creacion(a).render({ force: true }) };
  CONFIG.Actor.documentClass = RCActor; CONFIG.Item.documentClass = RCItem; CONFIG.Combat.documentClass = RCCombat;
  Object.assign(CONFIG.Actor.dataModels, { adventurer: AventureroData, monster: MonstruoData }); Object.assign(CONFIG.Item.dataModels, ITEMS);
  CONFIG.Actor.trackableAttributes = { adventurer: { bar: ["res", "str", "vigour"], value: ["souls", "fatigue"] }, monster: { bar: ["res", "str"], value: [] } };
  CONFIG.Combat.initiative = { formula: "10", decimals: 0 };

  // v13 guarda los estados en una lista y v14, por clave.
  const propios = Object.keys(C.ESTADOS).map(id => ({ id, name: `RC.Estado.${id}`, img: C.icono(`token-${id}`) }));
  if (Array.isArray(CONFIG.statusEffects)) CONFIG.statusEffects = propios;
  else { for (const k of Object.keys(CONFIG.statusEffects)) delete CONFIG.statusEffects[k]; for (const e of propios) CONFIG.statusEffects[e.id] = e; }
  Object.assign(CONFIG.specialStatusEffects ?? {}, { DEFEATED: "dead" });

  const { DocumentSheetConfig } = foundry.applications.apps, hoja = (doc, clase, types, label) => DocumentSheetConfig.registerSheet(doc, ID, clase, { types, makeDefault: true, label });
  hoja(Actor, HojaAventurero, ["adventurer"], "TYPES.Actor.adventurer"); hoja(Actor, HojaMonstruo, ["monster"], "TYPES.Actor.monster"); hoja(Item, HojaObjeto, Object.keys(ITEMS), "Runecairn");

  const ajuste = (k, d) => game.settings.register(ID, k, { scope: "world", config: true, name: `RC.Ajuste.${k}`, hint: `RC.Ajuste.${k}Nota`, ...d });
  ajuste("variante", { type: String, default: "clase", choices: { clase: "RC.Ajuste.varianteClase", lista: "RC.Ajuste.varianteLista" } });
  ajuste("autoDano", { type: Boolean, default: true });
  ajuste("idiomas", { scope: "client", type: Boolean, default: false, onChange: () => ui.compendium?.render() });
  ajuste("descenso", { config: false, type: Object, default: { lugar: "", registro: [] }, onChange: refrescarMesa });
  return foundry.applications.handlebars.loadTemplates(["parte-estados", "parte-mandos", "parte-celda"].map(n => `${C.RUTA}/templates/${n}.hbs`));
});

Hooks.on("renderChatMessageHTML", prepararMensaje);
Hooks.on("createChatMessage", alCrearMensaje);
Hooks.on("updateActor", a => { repintarGolpes(a); refrescarMesa(); });
for (const h of ["createActor", "deleteActor", "createItem", "deleteItem", "createActiveEffect", "deleteActiveEffect"]) Hooks.on(h, refrescarMesa);

// Cada turno que empieza o acaba lo resuelve un solo cliente: el del Guardián activo.
Hooks.on("updateCombat", async (combate, cambios, o) => {
  if (game.user !== game.users.activeGM || !("turn" in cambios || "round" in cambios) || !combate.started || (o.direction ?? 1) < 0) return;
  const antes = combate.combatants.get(combate.previous?.combatantId)?.actor, ahora = combate.combatant?.actor;
  if (antes && antes !== ahora) await A.alAcabarTurno(antes);
  if (ahora) await A.alEmpezarTurno(ahora);
});

// Los compendios van en los dos idiomas; solo se muestran los del idioma de quien juega.
Hooks.on("renderCompendiumDirectory", (app, html) => {
  const raiz = html instanceof HTMLElement ? html : html[0], otro = game.i18n.lang === "es" ? "en" : "es", todos = game.settings.get(ID, "idiomas");
  for (const li of raiz.querySelectorAll("[data-pack]")) if (li.dataset.pack.startsWith(`${ID}.`) && li.dataset.pack.endsWith(`-${otro}`)) li.classList.toggle("rc-oculto", !todos);
  for (const f of raiz.querySelectorAll("li.folder")) { const l = [...f.querySelectorAll("[data-pack]")]; if (l.length) f.classList.toggle("rc-oculto", l.every(x => x.classList.contains("rc-oculto"))); }
});

Hooks.on("getSceneControlButtons", controles => {
  const g = controles.tokens; if (!g?.tools) return;
  g.tools.rcHoja = { name: "rcHoja", title: "RC.Mesa.miHoja", icon: "fa-solid fa-user-large", order: 90, button: true, visible: true, onChange: () => conActor(a => a.sheet.render({ force: true })) };
  g.tools.rcMesa = { name: "rcMesa", title: game.user.isGM ? "RC.Mesa.titulo" : "RC.Oraculo.titulo", icon: "fa-solid fa-fire", order: 91, button: true, visible: true, onChange: () => abrirMesa() };
});
const conActor = f => { const a = miActor(); return a ? f(a) : void ui.notifications.warn(t("Aviso.elige")); };

/** Ataca, lanza o usa un objeto desde la barra de macros. */
function macro(nombre) {
  return conActor(a => {
    const i = a.items.find(x => x.name === nombre); if (!i) return void ui.notifications.warn(t("Aviso.noTiene", { n: a.name, i: nombre }));
    return i.type === "weapon" ? T.atacarCon(a, i) : i.type === "spell" ? A.lanzar(a, i) : i.system.use || i.type === "relic" ? A.usarObjeto(a, i) : "equipped" in i.system ? a.equipar(i) : i.sheet.render({ force: true });
  });
}
Hooks.on("hotbarDrop", (barra, datos, hueco) => {
  const i = datos.type === "Item" ? fromUuidSync(datos.uuid) : null; if (!i || i.type === "class") return;
  Macro.implementation.create({ name: i.name, type: "script", img: i.img, command: `game.runecairn.macro(${JSON.stringify(i.name)});` }).then(m => game.user.assignHotbarMacro(m, hueco));
  return false;
});
