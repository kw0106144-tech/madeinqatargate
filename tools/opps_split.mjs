// The members-only split of the opportunities (owner decision 2026-11-28: tenders, RFQs, project news, procurement news and contract
// awards are FOR MEMBERS ONLY). Run by deploy/build.sh on the built folder, after the data files were copied into it:
//   node tools/opps_split.mjs <built dir> [<functions/_gen dir>]
// The repository's data/*.js keep the FULL records (tools/daily_media/merge.py writes them as before); this script
//   1. rewrites <built dir>/data/{oldtend,oldrfq,real,projects}.js with the TEASER of every item only (id, title ar/en, sector,
//      municipality / country / city, publish and closing date, kind, status, stage): the locked fields keep their type but are empty
//      ("" / null / []), so every page still runs; each file then calls MIGOPP.merge (data/opps.js), which puts back the details a
//      signed-in member's plan includes (fetched from /api/opps, kept in his own browser);
//   2. writes the locked fields to functions/_gen/opps.js (an ES module bundled into the Pages Functions: never served as a file),
//      read only by functions/_lib/opps.js behind the member's session and plan;
//   3. appends the build's version to <built dir>/data/opps.js (MIGOPP.V), so a member's browser fetches the details again after a
//      deploy;
//   4. refuses the build when a locked value is still in a public file.
// Keys: every item is found by its kind and its id (ref / number); a repeated id gets "~2", "~3" … in file order, and every patch
// carries the first 24 characters of the item's title ("_t"), so an older copy in a browser is never put on the wrong item.
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.resolve(process.argv[2] || path.join(ROOT, "_stage"));
const GEN = path.resolve(process.argv[3] || path.join(ROOT, "functions/_gen"));
const s = v => (v == null ? "" : String(v));
const die = m => { console.error("opps_split: " + m); process.exit(1); };

/* the locked fields of each kind. Arrays: column numbers; objects: property names. */
export const LOCK = {
  tend: [4, 7, 8, 11],                                   // data/oldtend.js MIGTEND: entity, booklet fee, bond, official link
  rfq: [3, 4, 5, 8, 10],                                 // data/oldrfq.js MIGRFQ: details, delivery place, quantity, link, [the same in English]
  rt: ["entity_ar", "entity_en", "procurement_type", "estimated_value_aed", "estimated_value_sar", "estimated_value", "currency", "source_name", "source_url", "detail_url", "via"],
  ri: ["entity_ar", "entity_en", "procurement_type", "estimated_value", "estimated_value_aed", "currency", "source_name", "source_url", "detail_url", "via"],
  aw: ["winner_ar", "winner_en", "awarding_entity_ar", "awarding_entity_en", "value_aed_million", "value_sar_million", "value_million", "currency", "source_url"],
  pr: [6, 7, 8, 9, 12, 13, 15, 17],                      // data/projects.js PROJECTS_REAL: value, owner, contractor, consultant, progress, packages, source, official contacts (14: texts of the updates)
  nw: ["summary_ar", "summary_en", "source_name", "url", "image_source_url"],
};
/* … and any field a later daily update adds whose name says it is a buyer, a winner, a value, a link or a contact */
export const LOCKED_NAME = /entity|winner|buyer|owner|value|amount|price|budget|url|link|source|via|contact|phone|mobile|whatsapp|email|e_mail|document|attachment|address/i;
export const PROCUREMENT_NEWS = "مشتريات"; // REAL.news category of the procurement news (members only); every other news item stays public
const empty = v => (Array.isArray(v) ? [] : typeof v === "number" ? null : v === null ? null : typeof v === "boolean" ? false : "");
export const titleOf = (kind, x) => s(kind === "tend" ? x[3] : kind === "rfq" ? x[2] : kind === "pr" ? x[1] : x.title_ar).slice(0, 24);
export const idOf = (kind, x) => s(kind === "tend" || kind === "rfq" || kind === "pr" ? x[0] : kind === "aw" || kind === "nw" ? x.date + "|" + s(x.title_ar).slice(0, 40) : x.ref || x.title_ar);

/* one list → [teaser list, {key: patch}] */
export function split(kind, list) {
  const seen = {}, det = {}, pub = [];
  (list || []).forEach(x => {
    if (x == null) { pub.push(x); return; }
    if (kind === "nw" && x.category_ar !== PROCUREMENT_NEWS) { pub.push(x); return; }
    const id = idOf(kind, x); seen[id] = (seen[id] || 0) + 1;
    const key = seen[id] > 1 ? id + "~" + seen[id] : id, patch = { _t: titleOf(kind, x) };
    let t;
    if (Array.isArray(x)) {
      t = x.slice();
      for (const c of LOCK[kind]) if (c < t.length) { patch[c] = t[c]; t[c] = empty(t[c]); }
      if (kind === "pr" && Array.isArray(t[14])) { patch[14] = x[14]; t[14] = x[14].map(u => [Array.isArray(u) ? u[0] : "", ""]); }
    } else {
      t = { ...x };
      for (const f of Object.keys(t)) if (LOCK[kind].includes(f) || LOCKED_NAME.test(f)) { patch[f] = t[f]; t[f] = empty(t[f]); }
      if (kind === "nw") t.locked = true;
      if (kind === "ri") patch._m = s(x.market); // the server gives a plan only the markets it includes
    }
    det[key] = patch; pub.push(t);
  });
  return [pub, det];
}

function load(file, box) {
  const p = path.join(ROOT, "data", file);
  try { vm.runInContext(fs.readFileSync(p, "utf8"), box, { filename: p }); } catch (e) { die("could not load data/" + file + ": " + e.message); }
}
/* replaces the one line of <built>/data/<file> that starts with `prefix` by `prefix + JSON + ";"` + the merge hook */
function rewrite(file, prefix, value, hook) {
  const p = path.join(OUT, "data", file);
  const lines = fs.readFileSync(p, "utf8").split("\n");
  const i = lines.findIndex(l => l.startsWith(prefix));
  if (i < 0) die("data/" + file + ": no line starting with " + prefix);
  lines[i] = prefix + JSON.stringify(value) + ";\n" + hook;
  fs.writeFileSync(p, lines.join("\n"));
}

function main() {
  if (!fs.existsSync(path.join(OUT, "data"))) die("no data/ folder in " + OUT);
  const box = { MIG: {} }; box.window = box; vm.createContext(box);
  for (const f of ["oldtend.js", "oldrfq.js", "real.js", "projects.js"]) load(f, box);
  const R = box.REAL || {}, M = box.MIG || {};
  const D = {};
  const [tend, dTend] = split("tend", box.MIGTEND); D.tend = dTend;
  const [rfq, dRfq] = split("rfq", box.MIGRFQ); D.rfq = dRfq;
  const real = { ...R };
  [real.tenders, D.rt] = split("rt", R.tenders);
  [real.tenders_intl, D.ri] = split("ri", R.tenders_intl);
  [real.awards, D.aw] = split("aw", R.awards);
  [real.news, D.nw] = split("nw", R.news);
  const [proj, dProj] = split("pr", M.PROJECTS_REAL); D.pr = dProj;
  /* the markets of the international tenders: the server gives a plan only the markets it includes */
  const mk = {}; (R.tenders_intl || []).forEach(t => { mk[t.market || ""] = 1; });

  const hook = k => "if (window.MIGOPP && MIGOPP.merge) MIGOPP.merge(" + JSON.stringify(k) + ");";
  rewrite("oldtend.js", "window.MIGTEND=", tend, hook("tend"));
  rewrite("oldrfq.js", "window.MIGRFQ=", rfq, hook("rfq"));
  rewrite("real.js", "window.REAL=", real, hook("real"));
  rewrite("projects.js", "MIG.PROJECTS_REAL = ", proj, hook("pr"));

  const body = JSON.stringify(D);
  const v = crypto.createHash("sha256").update(body).digest("hex").slice(0, 12);
  const today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  fs.mkdirSync(GEN, { recursive: true });
  fs.writeFileSync(path.join(GEN, "opps.js"), "// GENERATED by tools/opps_split.mjs at build time (git-ignored): the members-only details. Never edit; never commit.\nexport default " + JSON.stringify({ v, built: today, d: D }) + ";\n");
  const oj = path.join(OUT, "data", "opps.js");
  if (!fs.existsSync(oj)) die("data/opps.js is missing in the build");
  fs.appendFileSync(oj, "\nif (window.MIGOPP) MIGOPP.V = " + JSON.stringify(v) + ";\n");

  /* 4. no locked value may stay public: every non-trivial locked string must be absent from the public files */
  const pubText = ["oldtend.js", "oldrfq.js", "real.js", "projects.js"].map(f => fs.readFileSync(path.join(OUT, "data", f), "utf8")).join("\n");
  const pubJson = pubText.replace(/\\u[0-9a-f]{4}/gi, m => String.fromCharCode(parseInt(m.slice(2), 16)));
  let leaks = 0, checked = 0;
  const leak = (kind, key, val) => {
    /* links and long texts (details, summaries, update texts); a short name (an entity) may also be part of a public title */
    if (typeof val !== "string" || !(/^https?:\/\//.test(val) || val.length >= 40) || /^(—|-|لم يُعلن|غير محدد|غير معلن)/.test(val)) return;
    checked++;
    if (pubJson.includes(JSON.stringify(val).slice(1, -1))) { if (leaks++ < 5) console.error("opps_split: still public: " + kind + " " + key + " " + val.slice(0, 60)); }
  };
  /* values that also appear as a PUBLIC field elsewhere (a link shared by a news item, an entity that is also a city…) are fine */
  const allowed = new Set();
  (real.news || []).forEach(n => { if (!n.locked) [n.url, n.source_name, n.summary_ar, n.image_source_url].forEach(x => x && allowed.add(x)); });
  (R.events || []).forEach(e => { [e.url, e.organizer, e.venue].forEach(x => x && allowed.add(x)); });
  (R.market || []).forEach(m => { [m.source_url, m.cross_check_url].forEach(x => x && allowed.add(x)); });
  /* … and a name that is part of a public title (an entity named in a tender's own title) */
  const titles = [].concat(tend.map(x => x && x[3]), rfq.map(x => x && x[2]), proj.map(x => x && x[1]),
    ...["tenders", "tenders_intl", "awards", "news"].map(k => (real[k] || []).map(x => x && (x.title_ar + " " + (x.title_en || "") + " " + (x.title_original || ""))))).join("\n");
  for (const kind of Object.keys(D)) for (const key of Object.keys(D[kind])) {
    const p = D[kind][key];
    for (const f of Object.keys(p)) {
      if (f[0] === "_") continue;
      const vals = Array.isArray(p[f]) ? (kind === "pr" && f === "14" ? p[f].map(u => u[1]) : kind === "pr" && f === "13" ? [] : p[f]) : [p[f]];
      vals.forEach(val => { if (!allowed.has(val) && !(typeof val === "string" && !/^https?:/.test(val) && titles.includes(val))) leak(kind, key, val); });
    }
  }
  if (leaks) die(leaks + " locked value(s) are still in the public data files");
  const n = k => Object.keys(D[k]).length;
  console.log(`opps_split: members-only details of ${n("tend") + n("rt") + n("ri")} tenders, ${n("rfq")} RFQs, ${n("aw")} awards, ${n("pr")} projects, ${n("nw")} procurement news moved to functions/_gen/opps.js (${(body.length / 1024) | 0} KB, v ${v}); ${checked} values checked, none public; intl markets: ${Object.keys(mk).join(",")}`);
}

if (import.meta.url === "file://" + process.argv[1]) main();
