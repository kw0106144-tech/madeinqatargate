// Builds Maryam's search index from the site's data files:  node tools/build_index.mjs <out.js | out.json>
// No contact fields. A tender's / RFQ's `status` here is the build day's, for the summary line only: the search computes it again from
// the closing date whenever it is asked (functions/_lib/lookup.js rowStatus), by the one rule of functions/_lib/open.js — a notice that
// closes today is CLOSED (owner 2026-11-29) — so the index never calls open what the pages call closed.
// It holds the members-only fields too (buyer, official link, RFQ details, project owner and materials), so it is NEVER a public file:
// deploy/build.sh writes it as functions/_gen/maryam-index.js (an ES module bundled into the Functions, git-ignored), and
// functions/_lib/lookup.js gives those fields only to a member whose plan includes them (owner decision 2026-11-28).
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { localDay, statusOf } from "../functions/_lib/open.js";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = process.argv[2] || path.join(ROOT, "functions/_gen/maryam-index.js");
const box = { window: {}, MIG: {} };
box.window = box; vm.createContext(box);
for (const f of ["oldfac", "factories", "gccbranches", "oldprod", "oldtend", "oldrfq", "real", "projects", "zones"]) {
  const p = path.join(ROOT, "data", f + ".js");
  try { vm.runInContext(fs.readFileSync(p, "utf8"), box, { filename: p }); } catch (e) { console.error("index: could not load " + f + ".js: " + e.message); process.exit(1); }
}
const NOW = Date.now(), today = localDay(NOW);
const D = /^\d{4}-\d\d-\d\d$/;
const st = (deadline, fallback) => (D.test(deadline || "") ? statusOf(deadline, NOW) : fallback === "منتهية" ? "closed" : "unknown");
const s = v => (v == null ? "" : String(v)).trim();
const R = box.REAL || {}, M = box.MIG || {};
const idx = { built: today, factories: [], products: [], tenders: [], rfqs: [], projects: [], news: [], zones: [] };

(box.MIGFAC || []).forEach((f, i) => idx.factories.push({ id: "x" + i, name: s(f.name_ar), en: s(f.name_en), sector: s(f.sector_ar), place: s(f.city), products: (f.main_products_ar || []).join("، "), kind: "public_source", url: f.slug ? "/company.html#x-" + encodeURIComponent(f.slug) : "/factories.html" }));
/* «فروع المصانع الخليجية» (data/gccbranches.js): the Qatar arm of a factory in another GCC country, public sources, not registered */
(box.MIGGCC || []).forEach((f, i) => idx.factories.push({ id: "g" + i, name: s(f.name_ar), en: s(f.name_en), sector: s(f.sector_ar), place: s(f.city_ar), products: (f.products_ar || []).join("، "), about: s("الذراع القطرية (" + s(f.role) + ") لـ " + s(f.parent_ar) + "، والمصنع في " + s(f.factory_ar) + ". " + s(f.desc_ar)).slice(0, 300), kind: "public_source", url: "/gcc-branches.html#g-" + encodeURIComponent(f.slug) }));
(box.MIGOLDFAC || []).forEach((f, i) => idx.factories.push({ id: String(i), name: s(f[0]), sector: s(f[1]), place: s(f[2]), products: (f[9] || []).join("، "), about: s(f[8]).slice(0, 300), kind: "member", url: "/company.html#" + i }));
/* a product's maker: data/oldprod.js MIGP2F[i] = the old URL of its company (data/oldfac.js field 7) → that company's profile, so a
   request naming the product reaches its maker first (functions/_lib/rfq-followup.js) */
const OLDURL = new Map(); (box.MIGOLDFAC || []).forEach((f, i) => { if (f && f[7]) OLDURL.set(s(f[7]), i); });
const P2F = box.MIGP2F || [];
(box.MIGOLDP || []).forEach((p, i) => { const fi = OLDURL.get(s(P2F[i])); idx.products.push({ id: "p" + i, name: s(p[0]), about: s(p[1]).slice(0, 200), cat: s(p[2]), url: "/market.html", ...(fi !== undefined ? { maker: "/company.html#" + fi } : {}) }); });

const seen = new Set();
const tender = t => { if (!t.title || seen.has(t.key)) return; seen.add(t.key); delete t.key; idx.tenders.push(t); };
(R.tenders || []).forEach(t => tender({ key: s(t.ref), id: s(t.ref), title: s(t.title_ar), buyer: s(t.entity_ar), market: "qa", place: s(t.city), sector: s(t.sector_ar), type: s(t.procurement_type), kind: s(t.kind), published: s(t.publish_date), deadline: s(t.closing_date), status: st(t.closing_date), official: s(t.source_url), url: "/tenders.html" }));
(box.MIGTEND || []).forEach(t => tender({ key: s(t[0]).replace(/^OFF:/, ""), id: s(t[0]), title: s(t[3]), buyer: s(t[4]), market: "qa", place: s(t[5]), sector: s(t[6]), deadline: s(t[9]), status: st(t[9], t[2]), official: s(t[11]), url: "/tenders.html" }));
(R.tenders_intl || []).forEach(t => tender({ key: s(t.ref), id: s(t.ref), title: s(t.title_ar), buyer: s(t.entity_ar), market: s(t.market), country: s(t.country_ar), place: s(t.city), sector: s(t.sector_ar), kind: s(t.kind), published: s(t.publish_date), deadline: s(t.closing_date), status: st(t.closing_date), official: s(t.source_url), url: "/tenders.html" }));
const EM = { DOH: "الدوحة", RAY: "الريان", WAK: "الوكرة", KHO: "الخور والذخيرة", SHA: "الشمال", USL: "أم صلال", DAA: "الضعاين", SHH: "الشحانية" };
(box.MIGRFQ || []).forEach(r => idx.rfqs.push({ id: s(r[0]), title: s(r[2]), about: s(r[3]).slice(0, 300), place: s(r[4]), municipality: EM[s(r[7])] || "", sector: s(r[9]), qty: s(r[5]), posted: s(r[1]), deadline: s(r[6]), status: st(r[6]), url: "/rfqs.html" }));
(M.PROJECTS_REAL || M.PROJECTS || []).forEach(p => idx.projects.push({ id: s(p[0]), name: s(p[1]), place: s(p[2]) + (p[3] ? "، " + s(p[3]) : ""), type: s(p[4]), owner: s(p[7]), materials: (p[13] || []).map(x => s(x[0])).join("، "), url: "/project.html#" + s(p[0]) }));
(R.news || []).forEach(n => idx.news.push({ title: s(n.title_ar), about: s(n.summary_ar).slice(0, 300), date: s(n.date), cat: s(n.category_ar), url: "/news.html" }));
(box.MIGZONES || []).forEach(z => idx.zones.push({ id: s(z.id), name: s(z.name_ar), type: s(z.type), place: s(z.city), sectors: (z.focus_sectors_ar || []).join("، "), url: "/cities.html" }));

const txt = JSON.stringify(idx);
if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/.test(txt.replace(/info@madeinqatar\.qa/g, ""))) { console.error("index: an e-mail address reached the index"); process.exit(1); }
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, /\.m?js$/.test(out) ? "// GENERATED by tools/build_index.mjs at build time (git-ignored). Never edit; never commit.\nexport default " + txt + ";\n" : txt);
const open = idx.tenders.filter(t => t.status === "open" || t.status === "closing_soon").length;
console.log(`index: ${idx.factories.length} companies, ${idx.products.length} products, ${idx.tenders.length} tenders (${open} open), ${idx.rfqs.length} rfqs, ${idx.projects.length} projects, ${idx.news.length} news, ${idx.zones.length} zones; ${(txt.length / 1024) | 0} KB`);
