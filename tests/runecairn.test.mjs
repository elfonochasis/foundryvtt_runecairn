import test from "node:test";
import assert from "node:assert/strict";
import { cargar, director, hablar, jugador, pintar, pulsar, sim, ultima, ver } from "./simulador.mjs";
const B = await cargar(), { C } = B;
const de = (p, k, l = "es") => { const d = B.PACKS.find(x => x.name === `${p}-${l}`).docs.find(x => x._id === C.idDe(k)); if (!d) throw new Error(k); const { _id, carpeta, folder, ...o } = structuredClone(d); return o; };
const nuevo = (items = [], system = {}, name = "Lind") => { const a = new B.RCActor({ name, type: "adventurer", system: { str: { value: 9, max: 9 }, dex: { value: 14, max: 14 }, wit: { value: 10, max: 10 }, spi: { value: 16, max: 16 }, vigour: { value: 3, max: 3 }, vitality: 4, res: { value: 7 }, ...system }, items: items.map(k => { const d = de(k.startsWith("spell:") ? "spells" : "equipment", k); if (["weapon", "armour", "ring"].includes(d.type) || d.system.key) d.system.equipped = true; return d; }) }); a.dueno = jugador; return a; };
const bicho = k => new B.RCActor(de("monsters", `monster:${k}`));
const apuntar = (...l) => { game.user.targets = new Set(l.map(a => ({ actor: a, name: a.name }))); };
const limpio = () => { sim.dados.length = 0; sim.respuestas.length = 0; sim.avisos.length = 0; apuntar(); game.messages.clear(); };

test("Lind sale como en el ejemplo del manual (20 y 21)", () => {
  const { system: s } = new B.RCActor(de("adventurers", "hero:lind"));
  assert.equal(s.def, 2); assert.equal(s.res.max, 7); assert.equal(s.inv.libres, 5);
});
test("cada clase empieza con los huecos libres que da el manual", () => {
  const libres = { warrior: 4, skald: 5, scout: 5, seer: 7, berserkr: 6, pyre: 5 }, def = { warrior: 3, skald: 2, scout: 1, seer: 0, berserkr: 0, pyre: 1 };
  for (const [k, n] of Object.entries(libres)) { const c = de("classes", k), a = nuevo(c.system.gear.map(g => g[0])); assert.equal(a.system.inv.libres, n, k); assert.equal(a.system.def, def[k], k); }
});
test("salvaciones: igual o menos pasa, 1 siempre, 20 nunca, y ventaja se queda el menor", async () => {
  limpio(); const a = nuevo([], { str: { value: 25, max: 25 } });
  for (const [d, k, v, ok] of [[[16], "spi", 0, true], [[17], "spi", 0, false], [[20], "str", 0, false], [[1], "wit", 0, true], [[15, 3], "wit", 1, true], [[3, 15], "wit", -1, false]]) { sim.dados.push(...d); assert.equal((await B.salvacion(a, k, { ventaja: v })).exito, ok, `${d} ${k}`); }
});
test("la armadura voluminosa da desventaja en Destreza", async () => { limpio(); const a = nuevo(["chain-mail"]); sim.dados.push(5, 19); assert.equal((await B.salvacion(a, "dex")).exito, false); });
test("el daño resta Def, luego Res y Fuerza, y pide la tirada crítica", async () => {
  limpio(); const d = bicho("draugr"), a = nuevo(["steel-sword"]); apuntar(d); sim.dados.push(5); await B.atacarCon(a, a.items.contents[0]); const m = ultima();
  await B.alCrearMensaje(m); assert.equal(d.system.res.value, 4); // 8 − (5 − 1)
  sim.dados.push(16); await B.danar(d, 8, { magia: true }); assert.equal(d.system.str.value, 7); assert.ok(d.statuses.has("dead"));
  await B.encajar(m, 0); assert.equal(d.system.res.value, 0, "un golpe no se aplica dos veces");
});
test("quedarse justo a 0 trae un presagio y no una tirada crítica", async () => {
  limpio(); const a = nuevo(); sim.dados.push(6); await B.danar(a, 7); assert.equal(a.system.res.value, 0); assert.equal(a.system.str.value, 9); assert.equal(ultima().flags.runecairn.pide.fatiga, 2);
  apuntar(); canvas.tokens.controlled = [{ actor: a }]; sim.dados.push(20); await pulsar(B, ultima(), '[data-rc="salvar"]'); assert.equal(a.system.fatigue, 2);
});
test("inmunidad, debilidad y resistencia", async () => {
  limpio(); const f = bicho("ghost"), j = bicho("fire-jotunn"), a = nuevo(["steel-sword", "spell:sear"]);
  await B.danar(f, 6); assert.equal(f.system.res.value, 8); await B.danar(f, 3, { magia: true }); assert.equal(f.system.res.value, 5);
  await B.danar(j, 8, { magia: true, elemento: "fire" }); assert.equal(j.system.res.value, 20);
  const o = bicho("reaver"); apuntar(o); sim.dados.push(6, 2); await B.atacarCon(a, a.items.contents[0]); assert.equal(ultima().flags.runecairn.ataque.golpes[0].total, 2);
});
test("dos armas dan ventaja al daño y el anillo del berserkr repite los 1 y quita la Def", async () => {
  limpio(); const a = nuevo(["hunting-knives", "quilted-cloth", "red-berserkr-ring"]); assert.equal(a.system.def, 0); sim.dados.push(1, 4, 3); await B.atacarCon(a, a.items.contents[0]); assert.match(ver(B, ultima()).textContent, /4 de daño/);
});
test("reacciones: éxito evita, Quiebro fallido baja a d4 y la Fatiga ocupa hueco", async () => {
  limpio(); const w = bicho("wolf"), a = nuevo(["hunting-knives"]); apuntar(a); sim.dados.push(3); await B.atacarMonstruo(w, 0); let m = ultima();
  sim.respuestas.push({ k: "roll" }); sim.dados.push(4); await B.reaccionar(m, 0); assert.equal(a.system.res.value, 7); assert.equal(a.system.fatigue, 1); assert.ok(B.resuelto(m, 0));
  sim.dados.push(4); await B.atacarMonstruo(w, 0); m = ultima(); assert.match(ver(B, m).textContent, /Golpe atroz/); sim.respuestas.push({ k: "dash" }); sim.dados.push(18, 1); await B.reaccionar(m, 0); assert.equal(a.system.res.value, 6);
});
test("el golpe atroz del monstruo aplica su efecto, con tirada o sin ella", async () => {
  limpio(); const o = bicho("cave-bear"), a = nuevo([], { res: { value: 7 }, vitality: 20 }); await a.update({ "system.res.value": 20 }); apuntar(a); sim.dados.push(12); await B.atacarMonstruo(o, 1); sim.dados.push(4); await B.encajar(ultima(), 0); assert.equal(a.system.res.value, 8); assert.equal(a.system.str.value, 5);
  await a.update({ "system.res.value": 20 }); sim.dados.push(12); await B.atacarMonstruo(bicho("bone-demon"), 1); sim.dados.push(19); await B.encajar(ultima(), 0); assert.ok(a.statuses.has("cursed"));
});
test("la Parada contraataca y el Bloqueo no sirve contra magia", async () => {
  limpio(); const w = bicho("wolf"), a = nuevo(["linden-wood-shield", "bearded-axe"]); apuntar(a); sim.dados.push(3); await B.atacarMonstruo(w, 0); const m = ultima(); sim.respuestas.push({ k: "parry" }); sim.dados.push(2, 7, 5); await B.reaccionar(m, 0);
  assert.deepEqual(ultima().flags.runecairn.ataque.golpes[0].total, 7); assert.equal(ultima().flags.runecairn.ataque.golpes[0].uuid, w.uuid);
  const g = bicho("ghost"); sim.dados.push(4); await B.atacarMonstruo(g, 0); sim.dialogos.length = 0; await B.reaccionar(ultima(), 0); assert.ok(!sim.dialogos[0].content.includes('value="block"'));
});
test("con todo lleno la Resiliencia cae a 0; el hidromiel quita Fatiga y cura", async () => {
  limpio(); const a = nuevo([], { fatigue: 9 }); await a.fatigar(1); assert.equal(a.system.res.value, 0); await B.beber(a); assert.equal(a.system.fatigue, 8); assert.equal(a.system.res.value, 7); assert.equal(a.system.mead.value, 1);
  await a.estado("deprived"); await a.update({ "system.res.value": 1 }); await B.beber(a); assert.equal(a.system.res.value, 1);
});
test("morir: -1 Vigor, almas al suelo, y se recuperan o se pierden", async () => {
  limpio(); const a = nuevo([], { souls: 3 }); await B.caer(a); await B.despertar(a); assert.equal(a.system.vigour.value, 2); assert.equal(a.system.souls, 0); assert.equal(a.system.lost.souls, 3); assert.equal(a.system.res.value, 6); assert.ok(!a.statuses.has("dead"));
  await B.recuperarAlmas(a); assert.equal(a.system.souls, 3); await B.caer(a); await B.despertar(a); await B.caer(a); await B.despertar(a); assert.equal(a.system.lost.souls, 0); assert.equal(a.system.vigour.value, 0);
});
test("la hoguera lo devuelve todo menos la maldición y convierte almas en características", async () => {
  limpio(); const a = nuevo(["sacrificial-bundle"], { souls: 3, fatigue: 4, vigour: { value: 2, max: 3 }, str: { value: 4, max: 9 } }); await a.estado("cursed"); await a.estado("poisoned");
  sim.respuestas.push({ boton: "ok", lugar: "Eco", str: "1", vitality: "1", spi: "1", fardo: "on" }); await B.descansar(a); const s = a.system;
  assert.deepEqual([s.str.value, s.str.max, s.vitality, s.spi.max, s.souls, s.fatigue, s.vigour.value], [10, 10, 5, 17, 0, 0, 3]); assert.equal(s.res.value, 4); assert.ok(a.statuses.has("cursed") && !a.statuses.has("poisoned")); assert.equal(a.items.size, 0);
});
test("introspección: por debajo del Vigor quita, por encima lo cuesta, y empate no hace nada", async () => {
  limpio(); for (const [d, f, v] of [[2, 3, 3], [3, 5, 3], [5, 5, 2]]) { const a = nuevo([], { fatigue: 5 }); sim.respuestas.push({ boton: "intro" }); sim.dados.push(d); await B.calmarse(a); assert.deepEqual([a.system.fatigue, a.system.vigour.value, a.system.introspection], [f, v, true]); }
});
test("conjuros: 1 de Fatiga, los pergaminos se gastan y la magia ignora la armadura", async () => {
  limpio(); const a = nuevo(["runic-focus", "spell:lightning-spear"]), d = bicho("draugr"); apuntar(d); sim.dados.push(5); await B.lanzar(a, a.items.contents[1]); assert.equal(a.system.fatigue, 1); const m = game.messages.contents.find(x => x.flags.runecairn.ataque); await B.alCrearMensaje(m); assert.equal(d.system.res.value, 3);
  const p = a.items.contents[1]; await p.update({ "system.scroll": true }); apuntar(); await B.lanzar(a, p); assert.equal(a.system.fatigue, 1); assert.equal(a.items.size, 1);
});
test("la variante cambia las cifras de Sanar y Quebrantar", async () => {
  limpio(); const a = nuevo(["runic-focus", "spell:heal"], { res: { value: 1 } }); await a.estado("deprived"); await B.lanzar(a, a.items.contents[1]); const m = ultima(); await game.settings.set("runecairn", "variante", "lista"); await B.recibir(a, m); assert.equal(a.system.res.value, 7); assert.ok(!a.statuses.has("deprived")); assert.equal(B.habilidad("sunder").dados, "1d4");
  await game.settings.set("runecairn", "variante", "clase"); assert.equal(B.habilidad("sunder").dados, "1d6");
});
test("turnos: toxina, hemorragia, regeneración y rabia", async () => {
  limpio(); const a = nuevo([], { toxic: 2, bleed: { dmg: 2, left: 1 } }); await a.estado("bleeding"); await B.alEmpezarTurno(a); assert.equal(a.system.str.value, 7); assert.equal(a.system.res.value, 5); assert.ok(!a.statuses.has("bleeding"));
  const v = bicho("vampire"); await v.update({ "system.res.value": 5 }); await B.alEmpezarTurno(v); assert.equal(v.system.res.value, 9);
  const b = nuevo(["beaststone"]); sim.dados.push(1); await B.usarHabilidad(b, "rage"); assert.equal(b.system.def, 3); await B.alEmpezarTurno(b); sim.dados.push(2); await pulsar(B, ultima(), '[data-rc="rabiaTira"]'); assert.ok(!b.statuses.has("raging")); assert.equal(b.system.fatigue, 2);
});
test("los legendarios tiran con ventaja, los esqueletos se rehacen y los jotunn no renacen", async () => {
  limpio(); const t = bicho("bull-of-the-stone"); sim.dados.push(20, 3); await B.critica(t); assert.ok(!t.statuses.has("dead")); const e = bicho("skeleton"); await e.update({ "system.res.value": 0 }); sim.dados.push(1); await B.caer(e); assert.ok(!e.statuses.has("dead")); assert.equal(e.system.res.value, 4);
  assert.equal(bicho("frost-jotunn").system.respawn, false); assert.equal(bicho("wolf").system.respawn, true);
});
test("un solo objeto clave, una armadura de cuerpo y dos anillos", async () => {
  limpio(); const a = nuevo(["linden-wood-shield", "chain-mail"]); const [h] = await a.createEmbeddedDocuments("Item", [de("equipment", "hunting-knives")]); await a.equipar(h); assert.equal(a.system.clave.id, h.id); assert.equal(a.items.filter(i => i.system.key && i.system.equipped).length, 1);
  for (const k of ["iron-ring", "ring-of-the-mists", "sylva-s-ring"]) { const [i] = await a.createEmbeddedDocuments("Item", [de("equipment", k)]); await a.equipar(i); } assert.equal(a.items.filter(i => i.type === "ring" && i.system.equipped).length, 2); assert.equal(a.system.velocidad, 30);
});
test("jugadores: no pueden aplicar daño ajeno, y solo ven los botones de lo suyo", async () => {
  limpio(); const w = bicho("wolf"), a = nuevo(), b = nuevo([], {}, "Otro"); b.dueno = null; apuntar(a, b); sim.dados.push(2); await B.atacarMonstruo(w, 0); const m = ultima(); game.user = jugador; try { assert.equal(ver(B, m).querySelectorAll('[data-golpe="reaccionar"]').length, 1); await B.encajar(m, 1); assert.equal(b.system.res.value, 7); await B.encajar(m, 0); assert.equal(a.system.res.value, 5); } finally { game.user = director; }
});
test("descenso completo: pistas y reveses ajustan la Resolución", async () => {
  limpio(); sim.dados.push(1, 4); await B.nuevoDescenso(); const d = () => game.settings.get("runecairn", "descenso"); assert.equal(d().tam, 10); sim.dados.push(12, 1); await B.encuentro(); assert.equal(d().registro[0].tipo, "conflict");
  for (let i = 0; i < 8; i++) await B.despejar(); assert.equal(d().quedan, 2); sim.dados.push(3); await B.despejar(); assert.equal(d().pistas, 1); sim.dados.push(3); await B.despejar(); assert.equal(d().estado, "desafio");
  sim.dados.push(1, 1); await B.nuevoDescenso(); for (let i = 0; i < 8; i++) await B.despejar(); sim.dados.push(6, 6, 6, 6); for (let i = 0; i < 4; i++) await B.despejar(); assert.equal(d().estado, "fracaso");
});
test("todos los objetos se usan sin errores", async () => {
  for (const k of C.USOS.filter(Boolean)) { limpio(); const d = B.PACKS.find(p => p.name === "equipment-es").docs.find(x => x.system.use === k), a = nuevo([d.flags.runecairn.key], { fatigue: 2 }); sim.respuestas.push(k === "bale" ? { boton: "ok", lugar: "" } : { boton: "si" }); await B.usarObjeto(a, a.items.contents[0]); assert.ok(game.messages.size || sim.avisos.length, k); }
  for (const p of B.PACKS.filter(x => x.name.startsWith("spells"))) for (const d of p.docs) { limpio(); const a = nuevo([]); const { carpeta, ...o } = structuredClone(d); await a.createEmbeddedDocuments("Item", [o]); await B.lanzar(a, a.items.contents[0]); }
  for (const k of Object.keys(C.HABILIDADES).filter(k => !C.HABILIDADES[k].reaccion)) { limpio(); const i = B.PACKS.find(p => p.name === "equipment-es").docs.find(x => x.system.skills?.includes(k)); assert.ok(i, k); const a = nuevo([i.flags.runecairn.key]); await B.usarHabilidad(a, k); assert.ok(ultima(), k); }
});
test("las hojas se pintan en los dos idiomas con todo el compendio, sin claves sin traducir", async () => {
  const mira = (h, n) => { const sin = h.match(/>[^<]*\b(RC|TYPES)\.[A-Z]\w*[^<]*</); assert.equal(sin, null, `${n}: ${sin}`); assert.ok(!h.includes("undefined"), `${n}: undefined ${h.match(/.{60}undefined.{20}/)}`); };
  for (const l of ["en", "es"]) {
    hablar(l);
    for (const p of B.PACKS.filter(x => x.idioma === l)) for (const d of p.docs) {
      const { carpeta, ...o } = structuredClone(d);
      if (p.type === "Actor") { const a = new B.RCActor(o), H = a.type === "monster" ? B.HojaMonstruo : B.HojaAventurero, h = new H(a); for (const ed of [false, true]) { h._edicion = ed; mira(pintar(a.type === "monster" ? "templates/monstruo.hbs" : "templates/aventurero.hbs", await h._prepareContext({})), d.name); } }
      if (p.type === "Item") mira(pintar("templates/objeto.hbs", await new B.HojaObjeto(new B.RCItem(o))._prepareContext({})), d.name);
    }
    const c = new B.Creacion(nuevo([])); c.e.clase = "seer"; mira(pintar("templates/creacion.hbs", await c._prepareContext()), "creación"); const m = new B.Mesa(); await B.nuevoDescenso("cave"); for (const q of ["grupo", "descenso", "oraculo"]) { m.p = q; mira(pintar("templates/mesa.hbs", await m._prepareContext()), q); } await B.runas(); await B.favor();
  }
  hablar("es");
});
