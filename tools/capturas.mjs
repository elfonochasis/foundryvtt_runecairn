// Pinta las plantillas reales con datos de los compendios y hace las capturas de docs/capturas/.
// Uso: node tools/capturas.mjs [carpeta] [idioma]   (Playwright con Chromium; rutas opcionales en PLAYWRIGHT, CHROMIUM y FA)
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { cargar, director, hablar, jugador, pintar, sim, ultima, ver } from "../tests/simulador.mjs";
const raiz = path.resolve(new URL("..", import.meta.url).pathname), salida = path.resolve(process.argv[2] ?? `${raiz}/docs/capturas`), l = process.argv[3] ?? "es";
fs.mkdirSync(salida, { recursive: true });
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("playwright"), B = await cargar(), { C } = B; hablar(l);
const de = (p, k) => { const { carpeta, folder, ...d } = structuredClone(B.PACKS.find(x => x.name === `${p}-${l}`).docs.find(x => x._id === C.idDe(k)) ?? (() => { throw new Error(k); })()); return d; };
// Lo que el CSS de Foundry aplica a formularios y ventanas, para ver que las hojas aguantan.
const nucleo = `@layer core { *{box-sizing:border-box} body{margin:0;background:#3b3d40;font:14px Signika,sans-serif;color:#eee}
 button{display:flex;align-items:center;justify-content:center;gap:4px;height:32px;width:100%;padding:0 8px;background:#333;color:#eee;border:1px solid #777;border-radius:4px;font-size:14px;line-height:1}
 input[type=text],input[type=number],select,textarea{height:32px;width:100%;padding:0 8px;background:rgba(0,0,0,.2);color:#eee;border:1px solid #777;border-radius:4px}
 h1,h2,h3{margin:0 0 .5rem;font-weight:bold;border-bottom:1px solid #999} ul,ol{margin:.5em 0;padding-left:20px} li{margin-bottom:.5em} p{margin:.5em 0} img{border:1px solid #000;max-width:100%} fieldset{border:1px solid #999;border-radius:4px;padding:8px}
 .application{display:flex;flex-direction:column;position:relative;border-radius:6px} .window-header{display:flex;align-items:center;height:36px;padding:0 8px;flex:none} .window-title{flex:1} .window-content{flex:1;display:flex;flex-direction:column;padding:16px;overflow:hidden;min-height:0} .form-footer{display:flex;gap:8px;margin-top:14px} prose-mirror{display:block}
 .chat{width:300px;display:grid;gap:10px;align-content:start;padding:0;margin:0} .chat-message{list-style:none;background:#e2ded1;color:#222;padding:8px;border-radius:4px;font-size:14px;margin:0} }`;
// La hoja lo hace en _onRender; aquí no hay Foundry que lo llame.
const aclarar = `const CLARAS = new Map(); ${B.aclarar.toString()}`;
const url = h => h.replaceAll("systems/runecairn/", "/");
const ventana = (clases, titulo, cuerpo, w, h) => `<div class="application runecairn ${clases}" style="width:${w}px;${h ? `height:${h}px` : ""}"><header class="window-header"><h4 class="window-title" style="margin:0">${titulo}</h4><button class="header-control" style="width:24px;background:none;border:0"><i class="fa-solid fa-xmark"></i></button></header><section class="window-content">${cuerpo}</section></div>`;
const parte = h => `<div data-application-part="hoja">${h}</div>`;
const dialogo = (o, w = 460) => ventana("dialog rc-dialogo", o.window.title, `<form class="dialog-form"><div class="dialog-content standard-form">${o.content}</div><footer class="form-footer">${o.buttons.map(b => `<button type="button"><i class="${b.icon ?? ""}"></i><span>${b.label}</span></button>`).join("")}</footer></form>`, w);
const tipos = { ".css": "text/css", ".svg": "image/svg+xml", ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2" };
const servidor = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]), f = u.startsWith("/fa/") ? path.join(process.env.FA ?? `${raiz}/node_modules/@fortawesome/fontawesome-free`, u.slice(3)) : u.startsWith("/_") ? salida + u : raiz + u; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": tipos[path.extname(f)] ?? "application/octet-stream" }); r.end(fs.readFileSync(f)); }).listen(0);
const nav = await chromium.launch({ args: ["--no-sandbox"], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
async function foto(nombre, html, ancho, alto, antes) {
  const p = await nav.newPage({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1.5, reducedMotion: "reduce" }), f = `${salida}/_${nombre}.html`;
  p.on("response", r => { if (r.status() === 404 && !r.url().endsWith("favicon.ico")) console.log(nombre, "404", r.url()); });
  fs.writeFileSync(f, `<!doctype html><meta charset="utf-8"><style>${nucleo}</style><link rel="stylesheet" href="/styles/runecairn.css"><link rel="stylesheet" href="/fa/css/all.min.css"><body>${url(html)}`);
  await p.goto(`http://127.0.0.1:${servidor.address().port}/_${nombre}.html`); await p.evaluate(`(async () => { ${aclarar} for (const b of document.querySelectorAll(".rc-lamina")) await aclarar(b); })()`); await p.waitForTimeout(500); if (antes) await p.evaluate(antes);
  const malos = await p.evaluate(() => {
    const t = [...document.querySelectorAll(".runecairn *, .rc-carta *")];
    return [...t.filter(e => e.scrollWidth > e.clientWidth + 2 && e.clientWidth && getComputedStyle(e).display !== "inline" && !e.matches("select, svg, svg *, .rc-pagina, .rc-sierpe span, .rc-tragos, .rc-opciones input")).map(e => `desborda ${e.tagName}.${e.className}: ${String(e.value || e.textContent).trim().slice(0, 40)}`), ...t.filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => `letra pequeña: ${e.textContent.trim().slice(0, 20)}`)];
  });
  if (malos.length) console.log(nombre, "→", [...new Set(malos)].slice(0, 8));
  await p.screenshot({ path: `${salida}/${nombre}.jpg`, type: "jpeg", quality: 84, fullPage: true }); await p.close(); fs.unlinkSync(f);
}
const hoja = async (a, ed) => { const h = new (a.type === "monster" ? B.HojaMonstruo : B.HojaAventurero)(a); h._edicion = !!ed; return parte(pintar(`templates/${a.type === "monster" ? "monstruo" : "aventurero"}.hbs`, await h._prepareContext({}))); };
const H = "rc-hoja rc-aventurero", M = "rc-hoja rc-monstruo", retrato = n => `systems/runecairn/assets/${n}.webp`;
const lind = new B.RCActor(de("adventurers", "hero:lind")); lind.dueno = jugador;
await lind.update({ img: retrato("arte/escaldo"), "system.fatigue": 2, "system.res.value": 5, "system.souls": 2, "system.dex.value": 12, "system.bonfire": l === "es" ? "Hoguera de la ladera" : "Hillside bonfire", "system.vigour": { value: 3, max: 4 } });
await foto("hoja", ventana(H, lind.name, await hoja(lind), 940, 1640), 940, 1640);
const bodil = new B.RCActor({ ...de("adventurers", "hero:bodil"), img: retrato("criaturas/viking") }); await bodil.update({ "system.role": "adventurer", "system.lost": { souls: 3, where: l === "es" ? "Túmulo de Hrafn" : "Hrafn’s cairn" }, "system.toxic": 1, "system.fatigue": 2, "system.res.value": 1, "system.mead.max": 2 }); await bodil.estado("poisoned"); await bodil.estado("toxic"); await bodil.estado("armoured");
await foto("hoja-guerrera", ventana(H, bodil.name, await hoja(bodil), 940, 1900), 940, 1900);
await foto("hoja-edicion", ventana(H, lind.name, await hoja(lind, true), 940, 1800), 940, 1800);
if (process.env.CLASES) await foto("clases", `<div style="display:grid;grid-template-columns:repeat(3,940px);gap:8px">${(await Promise.all([["warrior", "bodil"], ["skald", "lind"], ["scout", "bodil"], ["seer", "bodil"], ["berserkr", "bodil"], ["pyre", "bodil"], ["", "bodil"]].map(async ([k, h]) => ventana(H, "", await hoja(new B.RCActor({ ...de("adventurers", `hero:${h}`), name: k || "nave", img: retrato(C.LAMINAS[k]) })), 940, 600)))).join("")}</div>`, 2840, 1830);
await foto("hoja-media", ventana(H, "", await hoja(new B.RCActor({ ...de("adventurers", "hero:bodil"), name: "Sigríður Hallgrímsdóttir" })), 760, 1100), 760, 1100);
await foto("hoja-estrecha", ventana(H, bodil.name, await hoja(bodil), 480, 2600), 480, 2600);
const m1 = new B.RCActor(de("monsters", "monster:swamp-seer")), m2 = new B.RCActor(de("monsters", "monster:troll")); await m2.update({ "system.res.value": 7 });
await foto("monstruos", `<div style="display:flex;gap:14px">${ventana(M, m1.name, await hoja(m1), 620, 1060)}${ventana(M, m2.name, await hoja(m2), 620, 1060)}</div>`, 1254, 1060);
await foto("monstruo-edicion", ventana(M, m2.name, await hoja(m2, true), 620, 1500), 620, 1500);
const c = new B.Creacion(new B.RCActor({ name: "Þuríður", type: "adventurer" })); Object.assign(c.e, { car: [9, 14, 13, 8], vigour: 4, vitality: 3, clase: "seer", elige: "spell:seidr-spear", rasgos: Object.fromEntries(C.RASGOS.map((k, i) => [k, (l === "es" ? ["Recio", "Curtida", "Trenzado", "Afilado", "Ronca", "Cauto", "Vengativo"] : ["Rugged", "Weathered", "Braided", "Sharp", "Gravelly", "Cautious", "Vengeful"])[i]])) });
await foto("creacion", ventana("rc-hoja rc-creacion", c.title, parte(pintar("templates/creacion.hbs", await c._prepareContext())), 820, 1230), 820, 1230);
const obj = async (p, k) => ventana("rc-hoja rc-objeto", "", parte(pintar("templates/objeto.hbs", await new B.HojaObjeto(new B.RCItem(de(p, k)))._prepareContext({}))), 560, 640);
await foto("objetos", `<div style="display:flex;gap:14px">${await obj("equipment", "bearded-axe")}${await obj("spells", "spell:fireball")}</div>`, 1134, 640);
/* Chat */
const tok = a => ({ actor: a, name: a.name }), caja = m => `<li class="chat-message rc-chat"><header class="message-header"><h4 class="message-sender" style="margin:0">${m.speaker.alias ?? ""}</h4></header><div class="message-content">${ver(B, m).innerHTML}</div></li>`, L = [];
game.messages.clear(); const draugr = new B.RCActor(de("monsters", "monster:draugr")); game.user.targets = new Set([tok(draugr)]); sim.dados.push(6); await B.atacarCon(lind, lind.items.find(i => i.type === "weapon")); const golpe = ultima(); await B.encajar(golpe, 0);
game.user.targets = new Set([tok(lind)]); sim.dados.push(6); await B.atacarMonstruo(new B.RCActor(de("monsters", "monster:fire-jotunn")), 0); const fuego = ultima();
sim.dados.push(7); await B.salvacion(lind, "spi", { motivo: l === "es" ? "Grito" : "Shout" }); const salva = ultima(); sim.dados.push(19, 6); await lind.estado("dead", false); await B.salvacion(lind, "dex", { ventaja: -1 }); const mal = ultima();
sim.dados.push(7); await B.presagiar(lind); const pres = ultima(); await B.beber(lind); const mead = ultima(); await B.caer(lind); const muerte = ultima(); await B.despertar(lind); const desp = ultima(); sim.dados.push(4, 6, 11); await B.runas(); const run = ultima(); const dano = game.messages.contents[1];
game.user.targets = new Set(); await foto("chat", `<div style="display:flex;gap:16px;padding:16px;align-items:start">${[[golpe, dano, salva], [fuego, mal, mead], [pres, run], [muerte, desp]].map(q => `<ol class="chat">${q.map(caja).join("")}</ol>`).join("")}</div>`, 1280, 700);
/* Diálogos */
sim.dialogos.length = 0; await lind.update({ "system.souls": 3, "system.fatigue": 3 }); const w = new B.RCActor(de("monsters", "monster:wolf")); game.user.targets = new Set([tok(lind)]); sim.dados.push(4); await B.atacarMonstruo(w, 0); await B.reaccionar(ultima(), 0); await B.descansar(lind); await B.calmarse(lind); game.user.targets = new Set();
await foto("dialogos", `<div style="display:flex;gap:16px;padding:16px;align-items:start">${sim.dialogos.map(d => dialogo(d)).join("")}</div>`, 1444, 640);
/* Mesa del Guardián */
await lind.fatigar(2); const mesa = new B.Mesa(), mv = async (p, h) => { mesa.p = p; return ventana("rc-hoja rc-mesa", mesa.title, parte(pintar("templates/mesa.hbs", await mesa._prepareContext())), 540, h); };
sim.dados.push(1, 4); await B.nuevoDescenso(); sim.dados.push(3, 2, 8, 4, 12, 4); await B.encuentro(); await B.despejar(); await B.encuentro(); await B.despejar(); await B.encuentro();
await foto("mesa", `<div style="display:flex;gap:14px">${await mv("grupo", 700)}${await mv("descenso", 700)}${await mv("oraculo", 700)}</div>`, 1648, 700);
await nav.close(); servidor.close();
