// Comprueba que existe todo lo que se cita: manifiesto, plantillas, iconos, textos, acciones e identificadores.
import fs from "node:fs";
import Handlebars from "handlebars";
import * as C from "../module/config.mjs";
import { PACKS, documentos } from "./contenido.mjs";
import { TEXTOS, rama } from "./textos.mjs";
const lee = f => fs.readFileSync(f, "utf8"), m = JSON.parse(lee("system.json")), faltan = [];
const existe = f => { if (!fs.existsSync(f)) faltan.push(f); };
[...m.esmodules, ...m.styles, ...m.languages.map(l => l.path), m.license].forEach(existe);
for (const p of PACKS) if (!m.packs.some(x => x.name === p.name && x.type === p.type)) faltan.push(`compendio ${p.name}`);
if (m.packs.length !== PACKS.length) faltan.push("compendios de más");
for (const [i, l] of ["en", "es"].entries()) if (JSON.stringify(JSON.parse(lee(`lang/${l}.json`))) !== JSON.stringify(rama(TEXTOS, i))) faltan.push(`lang/${l}.json no está al día: node tools/textos.mjs`);
const dir = (d, ext) => fs.readdirSync(d).filter(f => f.endsWith(ext) && f !== "soporte.mjs").map(f => lee(`${d}/${f}`)).join("\n"), js = dir("module", ".mjs") + lee("runecairn.mjs"), hbs = dir("templates", ".hbs"), T = JSON.parse(lee("lang/es.json"));
const hay = k => k.split(".").reduce((o, q) => o?.[q], T) !== undefined;
for (const [, k] of js.matchAll(/\bt\("([\w.]+)"/g)) if (!hay(`RC.${k}`)) faltan.push(`texto ${k}`);
for (const [, k] of (js + hbs).matchAll(/"((?:RC|TYPES)\.[\w.]+)"/g)) if (!k.endsWith(".") && !hay(k)) faltan.push(`texto ${k}`);
for (const [k, h] of Object.entries(C.HABILIDADES)) if (!hay(`RC.Hab.${k}.d`) || (h.dire && !hay(`RC.Hab.${k}.dire`))) faltan.push(`habilidad ${k}`);
for (const k of Object.keys(C.ESTADOS)) { if (!hay(`RC.Estado.${k}`) || !hay(`RC.EstadoTexto.${k}`)) faltan.push(`estado ${k}`); existe(`assets/iconos/estado-${k}.svg`); existe(`assets/iconos/token-${k}.svg`); }
for (const [, i] of js.matchAll(/icono\("([\w-]+)"\)/g)) existe(`assets/iconos/${i}.svg`);
for (const l of Object.values(C.LAMINAS)) existe(`assets/${l}.webp`);
for (const [, u] of lee("styles/runecairn.css").matchAll(/url\("\.\.\/([^"]+)"\)/g)) existe(u);
for (const f of fs.readdirSync("templates")) Handlebars.precompile(lee(`templates/${f}`));
for (const [, a] of hbs.matchAll(/data-action="(\w+)"/g)) if (!new RegExp(`\\b${a}\\b\\s*[:(,}]`).test(js)) faltan.push(`acción ${a}`);
for (const [, a] of js.matchAll(/\["([\w-]+)", t\("[\w.]+"(?:, \{[^}]*\{?[^}]*\}?[^}]*\})?\), "fa-[\w-]+"(?:, "\w*")?\]/g)) if (!/^(encajar|reaccionar)$/.test(a) && !new RegExp(`["\\s]${a}"?[:(,]`).test(lee("module/chat.mjs"))) faltan.push(`botón ${a}`);
let n = 0;
for (const p of PACKS) {
  const l = documentos(p), ids = l.flatMap(d => [d, ...(d.items ?? []), ...(d.pages ?? [])]).map(d => d._id); n += p.docs.length;
  if (ids.some(i => !/^[A-Za-z0-9]{16}$/.test(i))) faltan.push(`identificadores de ${p.name}`);
  if (new Set(l.map(d => d._id)).size !== l.length) faltan.push(`identificadores repetidos en ${p.name}`);
  for (const [, f] of JSON.stringify(l).matchAll(/systems\/runecairn\/([\w./-]+)/g)) existe(f);
  for (const d of l) if (d.name !== undefined && !d.name) faltan.push(`nombre vacío en ${p.name}`);
}
if (faltan.length) { console.error("Faltan:", [...new Set(faltan)].join(", ")); process.exit(1); }
console.log(`Todo en orden: ${n} documentos`);
