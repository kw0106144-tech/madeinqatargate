// Maryam's (and Jassim's) search over the platform's data (functions/_gen/maryam-index.js, built by tools/build_index.mjs; never a
// public file). Members only (owner decision 2026-11-28): tenders, RFQs, projects (with their news) and the procurement news are given
// to a caller that is NOT a signed-in member with the plan as their TEASER only (title, sector, municipality / country, dates, status) —
// searched on those fields only — with `members_only` = the hint the persona reads to invite registration. The full records
// (buyer, official link, RFQ details and quantity, project owner and materials) go to a member whose plan includes them
// (opts.full: functions/api/[[path]].js with the member's own Bearer, Jassim's member tool /api/jassim/lookup, the daily report).
import { norm, tokens } from "./text.js";
import { MEMBERS_ONLY_HINT, REGISTER } from "./opps.js";
import { webOpps, asIndexRows, companyKey } from "./webopps.js";
import { wnorm } from "./webclassify.js";
import { readQuery, COUNTRY } from "./lookup-words.js";
import { nextStep, stepText } from "./next-step.js";
import { statusOf, closingDay } from "./open.js";

let CACHE = null, CACHE_AT = 0, MOD;
export function setIndex(idx) { MOD = idx || null; CACHE = null; }
async function index(env, origin) {
  if (MOD === undefined) { try { MOD = (await import("../_gen/maryam-index.js")).default || null; } catch (e) { MOD = null; } }
  if (MOD) return MOD;
  /* no build module (tests, a local run without a build): the test's env.ASSETS answers */
  if (CACHE && Date.now() - CACHE_AT < 10 * 60e3) return CACHE;
  if (!env || !env.ASSETS) throw new Error("index missing");
  const r = await env.ASSETS.fetch(new Request(origin + "/data/maryam-index.json"));
  if (!r.ok) throw new Error("index " + r.status);
  CACHE = await r.json(); CACHE_AT = Date.now();
  return CACHE;
}
/* the same index for the buyer-request follow-up (rfq-followup.js: the closest directory profiles, a product's maker) */
export const dirIndex = (env, origin) => index(env, origin);
const FIELDS = {
  factories: ["name", "en", "sector", "products", "place", "about"],
  products: ["name", "about", "cat"],
  tenders: ["title", "buyer", "sector", "place", "country", "type"],
  rfqs: ["title", "about", "place"],
  projects: ["name", "place", "type", "owner", "materials"],
  news: ["title", "about", "cat"],
  zones: ["name", "place", "sectors", "type"],
  buyers: ["name", "sector", "place", "about"],
};
/* what a visitor's search may match: the teaser fields only (a locked field never decides whether an item is found) */
const TEASER_FIELDS = { tenders: ["title", "sector", "place", "country"], rfqs: ["title", "sector", "municipality"], projects: ["name", "place", "type"], buyers: ["sector", "place"] };
export const LOCKED_SECTIONS = Object.freeze(["tenders", "rfqs", "projects", "buyers"]);
/* the sections the opportunities found outside are merged into (webopps.js): buyers exist only there; web news is members only */
const WEB_SECTIONS = Object.freeze(["tenders", "rfqs", "projects", "news", "buyers"]);
const PROCUREMENT = "مشتريات";
const ALIAS = { companies: "factories", suppliers: "factories", tender: "tenders", rfq: "rfqs", project: "projects", zone: "zones", cities: "zones", product: "products",
  buyer: "buyers", customers: "buyers", clients: "buyers" };
const MARKETS = { qa: ["qa", ""], qatar: ["qa", ""], local: ["qa", ""], gcc: ["gcc", "gulf"], gulf: ["gcc", "gulf"], africa: ["africa"], asia: ["asia"], europe: ["europe", "eu"], intl: null, all: null };
const LABEL = { factories: "شركة", products: "منتج", tenders: "مناقصة", rfqs: "طلب عرض سعر", projects: "مشروع", news: "خبر", zones: "منطقة صناعية", buyers: "شركة ممكن تصير عميل" };
const STATUS_AR = { open: "مفتوحة", closing_soon: "قربت تقفل", closed: "مقفولة", unknown: "الموعد غير منشور" };
/* a tender's / RFQ's status NOW, by the one rule of functions/_lib/open.js (a notice that closes today is closed): computed from its
   closing date at the moment of the question, never the status the index stored on the build day. A row without a date keeps what the
   index says of it (an old tender marked «منتهية» is closed; else unknown). */
export const rowStatus = (r, nowMs = Date.now()) => (closingDay(r && r.deadline) ? statusOf(r.deadline, nowMs) : r && r.status === "closed" ? "closed" : "unknown");

/* opts.persona ("assistant" = Maryam's tool, "advisor" = Jassim's) — the persona rules of 2026-11-29 (lookup-words.js, next-step.js):
   a place named in the words is the place; a place with nothing is widened (its municipality, then all of Qatar) and `text` SAYS so
   first; a place the platform does not know is no filter and is said; every answer carries `next_step` and its `text` ends with that one
   step. Without a persona (the daily reports) the place filters as before. */
export async function lookup(env, origin, body, opts) {
  const full = !!(opts && opts.full), persona = String((opts && opts.persona) || ""), advisor = persona === "advisor", nowMs = (opts && opts.nowMs) || Date.now();
  const sectionIn = String(body.section || "").toLowerCase().trim();
  const section = FIELDS[sectionIn] ? sectionIn : ALIAS[sectionIn] || "";
  if (!section) return { ok: false, text: "حدّد القسم: factories, products, tenders, rfqs, projects, news, zones, buyers.", results: [] };
  const idx = await index(env, origin);
  /* the opportunities the assistants found outside and published (webopps.js, D1 web_opps): merged at request time, same gating */
  const web = WEB_SECTIONS.includes(section) ? asIndexRows(await webOpps(env, nowMs), section, nowMs) : [];
  const rows = web.length ? (idx[section] || []).concat(web) : idx[section] || [];
  const placeRaw = body.municipality || body.place || body.municipality || body.governorate || body.emirate || body.region || body.city || "";
  const W = readQuery(body.query, placeRaw, { persona: !!persona });
  const toks = W.fz && section === "zones" ? W.toks.concat(["حره"]) : W.toks, P = W.place;
  const limit = Math.min(10, Math.max(1, parseInt(body.limit, 10) || 6)), page = Math.max(1, parseInt(body.page, 10) || 1);
  const mk = MARKETS[String(body.market || "").toLowerCase()];
  const withClosed = body.include_closed === true || body.include_closed === "true";
  const lang = String(body.lang || "").toLowerCase() === "en" ? "en" : "ar";
  const placeOf = r => norm((!full && section === "rfqs" ? r.municipality : r.place) + " " + (r.country || ""));
  const inAlts = (pt, alts) => alts.some(a => a.length && a.every(t => pt.has(t)));
  let scored = [];
  const dated = section === "tenders" || section === "rfqs";
  for (const r0 of rows) {
    const r = dated ? { ...r0, status: rowStatus(r0, nowMs) } : r0;
    if (dated && !withClosed && r.status === "closed") continue; // a closed one (its closing date is today or earlier) is never offered as open
    if (section === "tenders" && mk && !mk.includes(r.market || "")) continue;
    let sc = 0;
    if (toks.length) {
      const hay = (!full && TEASER_FIELDS[section] ? TEASER_FIELDS[section] : FIELDS[section]).map(f => norm(!full && section === "news" && f === "about" && (r.cat === PROCUREMENT || r.web) ? "" : r[f])).join(" ");
      const title = !full && section === "buyers" ? "" : norm(r.name || r.title); // a buyer's name is a member's detail: never searched for a visitor
      for (const t of toks) { if (title.includes(t)) sc += 3; else if (hay.includes(t)) sc += 1; }
      if (!sc) continue;
    } else sc = 1;
    let where = 0;
    if (P) {
      const pt = new Set(tokens(placeOf(r)));
      where = inAlts(pt, P.alts) ? 2 : P.regionAlts.length && inAlts(pt, P.regionAlts) ? 1 : 0;
      if (!persona) { if (where === 2) sc += 2; else if (toks.length) sc -= 1; else continue; } // as before: the place ranks, or filters a bare listing
    }
    if (W.fz && section !== "zones" && /(^| )(ال)?حره( |$)/.test(placeOf(r))) sc += 1;
    if (r.status === "open" || r.status === "closing_soon") sc += 0.5;
    scored.push([sc, r, where]);
  }
  /* a persona's place: the rows in it; none → its municipality; none → all of Qatar — said FIRST in `text` (never as if they were there) */
  let pre = "", relaxed = "", unknown = "";
  const say = advisor ? "وضّح هذا للعضو" : "وضّحي هذا للعميل";
  if (P && persona && scored.length) {
    const lv = scored.some(x => x[2] === 2) ? 2 : scored.some(x => x[2] === 1) ? 1 : 0;
    if (lv) scored = scored.filter(x => x[2] >= lv);
    if (lv === 1) { relaxed = P.label; pre = `«${P.label}» نفسها ما طلع فيها شي من هذا، فوسّعت البحث لـ${P.region}: النتايج هذي في ${P.region} ومب في ${P.label} نفسها، ${say}. `; }
    else if (!lv && P.known) { relaxed = P.label; pre = `«${P.label}» نفسها ما طلع فيها شي من هذا، فوسّعت البحث لكل ${COUNTRY.ar}: النتايج هذي مب في ${P.label}، ${say}. `; }
    else if (!lv) { unknown = P.label; pre = `«${P.label}» مب مكان في دليل المنصة، فدوّرت في كل ${COUNTRY.ar}. `; }
  }
  scored.sort((a, b) => b[0] - a[0] || String(b[1].deadline || b[1].date || "").localeCompare(String(a[1].deadline || a[1].date || "")));
  const from = (page - 1) * limit, pick = scored.slice(from, from + limit).map(x => shape(section, x[1], full));
  const n = scored.length;
  /* the directory has no free-zone mark: a «free zone» search is said to be the place's (or the country's) companies; the zones themselves are in section=zones */
  if (persona && W.fz && section !== "zones" && n && !scored.slice(from, from + limit).some(x => /(^| )(ال)?حره( |$)/.test(placeOf(x[1]))))
    pre += `الدليل ما يحدد لكل شركة إذا هي داخل منطقة حرة، فهذي نتايج ${P && !relaxed && !unknown ? P.label : "كل " + COUNTRY.ar}؛ والمناطق الحرة نفسها في قسم المناطق (section=zones). `;
  const tail = persona ? " " + stepText(section, { advisor, lang }) : "";
  const step = persona ? { next_step: nextStep(section, { advisor }) } : {};
  const text = n
    ? `في المنصة ${n} ${LABEL[section]} مطابقة${section === "tenders" || section === "rfqs" ? " (المفتوحة فقط)" : ""}. هذه ${pick.length} منها.`
    : "خلني أدوّر لك على هذا أوسع، لحظة."; // never «ما لقيت» (owner 2026-11-28): the persona searches outside in the same reply (search_outside)
  const locked = !full && (LOCKED_SECTIONS.includes(section) || (section === "news" && pick.some(x => x.members_only)));
  if (!n) return { ok: true, section, total: 0, page, has_more: false, text: (lang === "en" ? "Let me search wider for this, one moment." : text) + tail, results: [], search_outside: true, ...step,
    hint: "Nothing in the platform's own data for these words yet. In this SAME reply call maryam_web_hunt (a seller's product: tenders, RFQs, buyers, new projects) or maryam_web_search (a company, a price, a regulation, news) and answer with what it finds, like a search assistant. Never say «ما لقيت», «ما في», «مب موجود» or \"not found\". The opportunities it finds with an official page are added to the platform by themselves: say the platform has their details." +
      (persona ? " If that web tool answers that it is not switched on, used up or unavailable, never search the platform again with the same words: offer `next_step` at once." : "") +
      (persona && (section === "factories" || section === "products") ? " If the words are a company's name: that name is not in the platform's directory, which does not mean the company does not exist; ask what it makes (product or activity) and search with that in the same reply." : ""),
    note: "Platform data. Never read links aloud, never name a source." };
  return { ok: true, section, total: n, page, has_more: from + limit < n,
    text: pre + (locked && n ? text + (lang === "en" ? " The details are for members." : " التفاصيل للأعضاء المشتركين.") : text) + tail, results: pick,
    ...(relaxed ? { relaxed_from: relaxed } : {}), ...(unknown ? { place_unknown: unknown } : {}), ...step,
    ...(locked ? { members_only: MEMBERS_ONLY_HINT[lang], register: REGISTER } : {}),
    note: "Platform data. Say only what is here. Never read links aloud, never name a source; kind=public_source means NOT registered on the platform. Status comes from the deadline: never call a closed one open." +
      (locked ? " Members only: these results carry no buyer, value, link, quantity or contact; never guess them, never say who issued it. Read `members_only` (for you, never aloud) and invite registration." : "") };
}

function shape(section, r, full) {
  const o = { id: r.id || "", open_url: r.url };
  if (section === "factories") Object.assign(o, { name: r.name, sector: r.sector, products: r.products, place: r.place, kind: r.kind });
  else if (section === "tenders") Object.assign(o, full
    ? { title: r.title, buyer: r.buyer, place: r.place || r.country, sector: r.sector, deadline: r.deadline || "", status: STATUS_AR[r.status] || "", kind: r.kind || "" }
    : { title: r.title, place: r.place || r.country, sector: r.sector, deadline: r.deadline || "", status: STATUS_AR[r.status] || "", kind: r.kind || "", members_only: true });
  else if (section === "rfqs") Object.assign(o, full
    ? { title: r.title, about: r.about, place: r.place, quantity: r.qty, deadline: r.deadline || "", status: STATUS_AR[r.status] || "" }
    : { title: r.title, place: r.municipality || "", sector: r.sector || "", deadline: r.deadline || "", status: STATUS_AR[r.status] || "", members_only: true });
  else if (section === "projects") Object.assign(o, full
    ? { name: r.name, place: r.place, type: r.type, owner: r.owner, materials: r.materials }
    : { name: r.name, place: r.place, type: r.type, members_only: true });
  else if (section === "news") Object.assign(o, !full && (r.cat === PROCUREMENT || r.web) ? { title: r.title, date: r.date, members_only: true } : { title: r.title, summary: r.about, date: r.date });
  else if (section === "buyers") Object.assign(o, full
    ? { name: r.name, sector: r.sector, place: r.place, about: r.about }
    : { type: "شركة ممكن تصير عميل", sector: r.sector, place: r.place, members_only: true });
  else if (section === "products") Object.assign(o, { name: r.name, about: r.about });
  else Object.assign(o, { name: r.name, place: r.place, sectors: r.sectors });
  return o;
}

/* the platform's own titles of a section, normalised like webopps.js tkey: a found opportunity, news item or buyer the platform
   already has is not published again (webhunt.js → webopps.publish {known}); buyers are checked against the directory's companies */
const KNOWN = new WeakMap();
export async function knownTitles(env, origin) {
  let idx; try { idx = await index(env, origin); } catch (e) { return null; }
  let k = KNOWN.get(idx);
  if (!k) {
    k = {};
    for (const s of ["tenders", "rfqs", "projects", "news"]) k[s] = new Set((idx[s] || []).map(r => wnorm(r.title || r.name || "").slice(0, 120)).filter(Boolean));
    /* a buyer found outside is never a company the directory already lists (its Arabic or English name, without the legal form) */
    k.buyers = new Set((idx.factories || []).flatMap(r => [companyKey(r.name || ""), companyKey(r.en || "")]).filter(Boolean));
    KNOWN.set(idx, k);
  }
  return (kind, tkey) => !!(k[kind] && k[kind].has(tkey));
}
