/* Maryam's opportunity HUNT (port of madeinegyptgate worker/src/web-hunt.js): for a SELLER (a factory, supplier or service, registered on
   the platform or not) several web searches at once for NEW public tenders, buyers' RFQs, companies whose industry uses the product, and
   new plants / expansions that will need it — after the platform's own data (maryam_lookup), which Maryam says first.
     POST /api/maryam/hunt  Anam SERVER_WEBHOOK "maryam_web_hunt", header X-Maryam-Tool = the tool secret (websearch.js toolSecret)
       body {product (alias query / q): the seller's words, 1–3 names; product_en?: the English trade name; buyer_industries?: ≤ 3
             industries whose plants buy it («ورق، كرتون، بلاستيك»); market?: qa (default) | a country | gulf | arab | africa | asia |
             europe | world; municipality?: a Qatar municipality for a Qatar hunt; intents?: tenders, rfq, buyers, projects (default all four);
             service?: the seller offers a service (detected from «صيانة / تركيب / طلاء …» too); lang?: ar | en — the language Maryam SPEAKS}
       200  {count, counts: {tender, rfq, buyer, buyer_list, project, news}, results: [{type, title, date?, market?, entity?, official?}]
             grouped by type (websearch.js sayResult: the opportunity itself — never its url, site, source or snippet), text, query,
             market, queries, sent, cached, partial, note, hint?}
       errors: HTTP 200 soft errors exactly like websearch.js (product_required, industries_required, …); 401 wrong / missing
             X-Maryam-Tool, 405 wrong method.
   How (deterministic, never an LLM): the query PLAN (planHunt: 3–6 templates by intent and market — Arabic first for Arab markets,
   English first elsewhere; a service swaps «توريد» for «صيانة») → the 1-hour cache → ONE round of counter reservations for the misses
   (websearch.js reserveUnits; what is not granted is given back) → the granted queries in parallel under ONE deadline of HUNT_MS (Brave one
   at a time; a slow or refused query is skipped: partial) → the same result hygiene as a search → classify + relevance (webclassify.js:
   competitors, job ads, awards, other pages dropped) → de-duplication, score, ≤ 6 results (≤ 2 per site, per-type caps, news only fills
   what is left) → the spoken text (≤ 3 sentences: the counts by type, the product and the market; «رسمية» as an adjective; never a site,
   a link, a contact, «موثّق», «على الإنترنت» or «مو من بيانات المنصة»). Cost: 1 cap unit per provider query sent (≤ 6 a hunt; cached
   queries free). */
import { WS_MARKETS, WS_NOTE, voiceText, isEn, soft, refusal, out, gate, queryHygiene, marketOf, runProvider, cleanResults, cacheKey, cacheGet, cachePut,
  reserveUnits, giveBack, sayable, sayResult, instructionLike, letters, qaDay, toolSoftError } from "./websearch.js";
import { productNeed, industryNeed, classify, relevant, namedIn, canonUrl, bareHost, wnorm, SERVICE_RX } from "./webclassify.js";
import { publishable, publish } from "./webopps.js";
import { knownTitles } from "./lookup.js";

export const HUNT_MS = 4500, HUNT_MAX = 6, HUNT_RESULTS = 6, HUNT_PER_SITE = 2;
export const INTENTS = Object.freeze(["tenders", "rfq", "buyers", "projects"]);
const INTENT_ALIAS = { tender: "tenders", tenders: "tenders", rfq: "rfq", rfqs: "rfq", buyer: "buyers", buyers: "buyers", customer: "buyers", customers: "buyers", client: "buyers", clients: "buyers",
  project: "projects", projects: "projects", "مناقصات": "tenders", "مناقصة": "tenders", "مناقصه": "tenders", "طلبات أسعار": "rfq", "طلبات اسعار": "rfq", "طلب عرض سعر": "rfq", "عملاء": "buyers",
  "مشترين": "buyers", "مشاريع": "projects", "مشروعات": "projects" };
const ARAB = new Set(["ae", "sa", "eg", "kw", "qa", "om", "bh", "jo", "iq", "ly", "sd", "ma", "dz", "tn", "gulf", "arab"]);
const GULF_RFQ = new Set(["gulf", "ae", "sa", "kw", "qa", "om", "bh", "jo", "iq"]); // «استدراج عروض» is the Gulf / Levant word
export const PROVIDER_CONCURRENCY = Object.freeze({ tavily: 6, serper: 6, brave: 1 });
const TYPE_ORDER = ["tender", "rfq", "buyer", "buyer_list", "project", "news"];
const TYPE_CAP = { tender: 3, rfq: 3, buyer: 3, buyer_list: 2, project: 2, news: 2 };
const TYPE_OF_INTENT = { tenders: ["tender"], rfq: ["rfq"], buyers: ["buyer", "buyer_list"], projects: ["project"] };
const ARABIC = /[؀-ۿ]/;
const T = (...xs) => xs.filter(x => x != null && String(x).trim()).join(" ").replace(/\s+/g, " ").trim();

/* ---------- arguments ---------- */
export const EMIRATES = Object.freeze([["الدوحة", "Doha", ["الدوحه", "doha"]], ["الريان", "Al Rayyan", ["rayyan", "al rayyan"]], ["الوكرة", "Al Wakrah", ["الوكره", "wakrah", "al wakrah", "مسيعيد", "mesaieed"]],
  ["الخور والذخيرة", "Al Khor and Al Thakhira", ["الخور", "al khor", "رأس لفان", "راس لفان", "ras laffan"]], ["الشمال", "Al Shamal", ["al shamal", "shamal"]], ["أم صلال", "Umm Salal", ["ام صلال", "umm salal"]],
  ["الضعاين", "Al Daayen", ["daayen", "al daayen", "لوسيل", "lusail"]], ["الشحانية", "Al Shahaniya", ["الشحانيه", "shahaniya", "al shahaniya", "دخان", "dukhan"]]]);  // the 8 municipalities of Qatar
export function municipalityOf(v) {
  const s = wnorm(String(v == null ? "" : v).slice(0, 40)); if (!s) return null;
  const e = EMIRATES.find(([ar, en, al]) => wnorm(ar) === s || wnorm(en) === s || al.some(x => wnorm(x) === s));
  return e ? { ar: e[0], en: e[1] } : null;
}
const WORLD = /^(world|intl|international|global|any|all|العالم|دولي|دولية)$/i;
/* the body → the hunt's arguments, or {error} */
export function parseHunt(a) {
  a = a && typeof a === "object" ? a : {};
  const raw = typeof a.product === "string" ? a.product : typeof a.query === "string" ? a.query : typeof a.q === "string" ? a.q : "";
  const h = queryHygiene(raw, 120);
  if (letters(h.q) < 2) return { error: h.hadUrl ? "url_not_allowed" : h.hadPII ? "pii_not_allowed" : h.hadPerson ? "person_not_allowed" : "product_required" };
  if (instructionLike(h.q, { money: false })) return { error: "product_required" };
  const pe = typeof a.product_en === "string" ? queryHygiene(a.product_en, 80).q : "";
  const indRaw = typeof a.buyer_industries === "string" ? a.buyer_industries : Array.isArray(a.buyer_industries) ? a.buyer_industries.filter(x => typeof x === "string").join("، ") : "";
  const ind = queryHygiene(indRaw, 120).q;
  const mk = String(a.market == null ? "" : a.market).trim();
  const world = WORLD.test(mk), market = !mk ? WS_MARKETS.qa : world ? null : marketOf(mk);
  const list = Array.isArray(a.intents) ? a.intents : typeof a.intents === "string" ? a.intents.split(/[,،;]+/) : [];
  const intents = [...new Set(list.map(x => INTENT_ALIAS[String(x || "").trim().toLowerCase()] || "").filter(Boolean))];
  const municipality = market && market.code === "qa" ? municipalityOf(a.municipality || a.governorate) : null;
  return { product: h.q, product_en: instructionLike(pe, { money: false }) ? "" : pe, industries: instructionLike(ind, { money: false }) ? "" : ind, market, world: !market,
    unknown_market: !!(mk && !market && !world), municipality, intents, service: a.service === true || a.service === "true", lang: String(a.lang || "").toLowerCase() === "en" ? "en" : "ar" };
}

/* ---------- the query plan (deterministic) → [{intent, q, text, lang, fresh, vertical, market, kind, prio}] (≤ HUNT_MAX) ---------- */
export function planHunt(h, need, inds, nowMs = Date.now()) {
  const Y = qaDay(nowMs).slice(0, 4), mk = h.market, code = mk ? mk.code : "", arab = !!mk && ARAB.has(code);
  const WA = mk ? mk.ar : "", WE = mk ? mk.en : "", E = code === "qa" && h.municipality ? h.municipality.ar : "";
  const P = need.ar, PE = need.en, O = need.obj || need.ar, OE = need.objEn || need.en, svc = need.service;
  const SP = svc && P && !SERVICE_RX.test(" " + wnorm(P) + " ") ? "صيانة " + P : P, SPE = svc && PE && !SERVICE_RX.test(" " + wnorm(PE) + " ") ? "maintenance " + PE : PE;
  const U = inds.map(x => x.ar).filter(Boolean), UE = inds.map(x => x.en).filter(Boolean);
  const inW = (where, ...xs) => (where ? T(...xs, "في", where) : T(...xs));
  const ar = {
    tenders: P ? [svc ? T("مناقصة", SP, WA, Y) : T("مناقصة توريد", P, WA, Y),
      code === "sa" ? (svc ? T("منافسة صيانة", O, WA) : T("منافسة توريد", P, WA)) : code === "eg" ? (svc ? T("ممارسة صيانة", O, Y) : T("ممارسة توريد", P, Y)) : (svc ? T("مناقصات صيانة", O, WA) : T("مناقصات", P, WA))] : [],
    rfq: P ? [svc ? T("مطلوب", SP, WA) : T("مطلوب توريد", P, WA), GULF_RFQ.has(code) ? T("استدراج عروض", SP, WA) : T("طلب عروض أسعار", SP)] : [],
    buyers: U.length ? U.map((u, i) => inW(i === 0 && E ? E : WA, "مصانع", u)) : !svc && P ? [T("مستوردين", P, WA), T("موزعين", P, WA)] : [],
    projects: U.length ? [T("مصنع", U[0], "جديد", WA, Y), T("توسعات مصنع", U[0], WA)] : [],
  };
  const WEE = code === "qa" && h.municipality ? h.municipality.en : WE;
  const en = {
    tenders: PE ? [svc ? T("tender", SPE, WE, Y) : T("tender supply of", PE, WE, Y), svc ? T(OE, "maintenance tender", WE) : T(PE, "tender notice", WE)] : [],
    rfq: PE ? [T("RFQ", SPE, WE), svc ? T("request for quotation", SPE, WE) : T("buying request", PE, WE)] : [],
    buyers: UE.length ? UE.map((u, i) => T(u, "manufacturers", i === 0 ? WEE : WE)) : !svc && PE ? [T(PE, "importers", WE), T(PE, "distributors", WE)] : [],
    projects: UE.length ? [T("new", UE[0], "plant", WE, Y), T(UE[0], "factory expansion", WE)] : [],
  };
  const order = i => {
    if (arab) return i === "buyers" ? [...ar[i], ...en[i]] : [ar[i][0], en[i][0], ar[i][1], en[i][1]].filter(Boolean);
    return en[i].length ? [...en[i]] : [...ar[i]];
  };
  const want = h.intents && h.intents.length ? h.intents : INTENTS;
  const lists = Object.fromEntries(INTENTS.map(i => [i, want.includes(i) ? order(i) : []]));
  const taken = [], seen = new Set();
  const take = i => { while (lists[i].length) { const q = lists[i].shift(), k = wnorm(q); if (!q || seen.has(k) || q.length > 200) continue; seen.add(k); taken.push({ intent: i, q }); return true; } return false; };
  for (const i of ["tenders", "rfq", "buyers", "projects"]) if (taken.length < HUNT_MAX) take(i);
  for (let more = true; more && taken.length < HUNT_MAX;) { more = false; for (const i of ["tenders", "buyers", "rfq", "projects"]) { if (taken.length >= HUNT_MAX) break; if (take(i)) more = true; } }
  return taken.map((x, prio) => ({ intent: x.intent, q: x.q, text: x.q, lang: ARABIC.test(x.q) ? "ar" : "en", fresh: x.intent === "projects" ? "year" : x.intent === "buyers" ? "" : "month",
    vertical: x.intent === "projects" ? "news" : "web", market: mk, kind: "h:" + x.intent, prio }));
}

/* ---------- ranking ---------- */
function ageDays(d, nowMs) {
  const s = String(d || "");
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(s); if (m) return (nowMs - Date.parse(m[1] + "T12:00:00Z")) / 864e5;
  const r = /(\d+)\s*(minute|hour|day|week|month|year|دقيق|ساع|يوم|أيام|ايام|اسبوع|أسبوع|شهر|سن)/i.exec(s); if (!r) return Infinity;
  const n = +r[1], u = r[2].toLowerCase();
  return /minute|hour|دقيق|ساع/.test(u) ? 0 : /day|يوم|أيام|ايام/.test(u) ? n : /week|اسبوع|أسبوع/.test(u) ? n * 7 : /month|شهر/.test(u) ? n * 30 : n * 365;
}
export function scoreOf(r, c, q, need, inds, nowMs) {
  const age = ageDays(r.date, nowMs);
  return (TYPE_OF_INTENT[q.intent].includes(c.type) ? 3 : 0) + (c.official ? 2 : 0) + (namedIn(r.title, need, inds) ? 2 : namedIn(r.snippet, need, inds) ? 1 : 0)
    + ((c.type === "tender" || c.type === "rfq") && age <= 45 ? 1 : c.type === "project" && age <= 365 ? 1 : 0) - (c.type === "news" ? 1 : 0) - (c.aggregator ? 1 : 0) - (c.type === "buyer_list" ? 1 : 0);
}
/* de-duplicate (the same canonical link; the same site + title; the same long title elsewhere = syndication), then ≤ max: ≤ 2 per site,
   per-type caps, round robin by type, news only fills what is left */
export function pickResults(cands, max = HUNT_RESULTS) {
  const sorted = [...cands].sort((a, b) => b.score - a.score || a.q.prio - b.q.prio || a.rank - b.rank);
  const seenU = new Set(), seenT = new Set(), seenL = new Set(), kept = [];
  for (const x of sorted) {
    const cu = canonUrl(x.r.url); if (!cu) continue;
    const host = bareHost(new URL(x.r.url).hostname), nt = wnorm(x.r.title), long = Array.from(nt.replace(/\s/g, "")).length >= 25;
    if (seenU.has(cu) || seenT.has(host + "|" + nt) || (long && seenL.has(nt))) continue;
    seenU.add(cu); seenT.add(host + "|" + nt); if (long) seenL.add(nt);
    kept.push({ ...x, host });
  }
  const queues = Object.fromEntries(TYPE_ORDER.map(t => [t, kept.filter(x => x.c.type === t)]));
  const res = [], perSite = new Map(), perType = new Map();
  const ok = x => (perSite.get(x.host) || 0) < HUNT_PER_SITE && (perType.get(x.c.type) || 0) < TYPE_CAP[x.c.type];
  const add = x => { res.push(x); perSite.set(x.host, (perSite.get(x.host) || 0) + 1); perType.set(x.c.type, (perType.get(x.c.type) || 0) + 1); };
  for (const pass of [TYPE_ORDER.slice(0, 5), ["news"]]) {
    for (let more = true; more && res.length < max;) {
      more = false;
      for (const t of pass) { if (res.length >= max) break; const q = queues[t]; while (q.length) { const x = q.shift(); if (ok(x)) { add(x); more = true; break; } } }
    }
  }
  return res.sort((a, b) => TYPE_ORDER.indexOf(a.c.type) - TYPE_ORDER.indexOf(b.c.type) || b.score - a.score);
}

/* ---------- the spoken text (≤ 3 sentences, no links) ---------- */
const NOUN_AR = { tender: n => (n === 1 ? "مناقصة واحدة" : n === 2 ? "مناقصتين" : n + " مناقصات"), rfq: n => (n === 1 ? "طلب عرض سعر واحد" : n === 2 ? "طلبين لعروض أسعار" : n + " طلبات عروض أسعار"),
  buyer: n => (n === 1 ? "مشتري واحد" : n === 2 ? "مشتريين" : n + " مشترين"),
  buyer_list: n => (n === 1 ? "قائمة مشترين واحدة" : n === 2 ? "قائمتين بالمشترين" : n + " قوائم بالمشترين"),
  project: n => (n === 1 ? "مشروع جديد واحد" : n === 2 ? "مشروعين جديدين" : n + " مشاريع جديدة"), news: n => (n === 1 ? "خبر واحد" : n === 2 ? "خبرين" : n + " أخبار") };
const NOUN_EN = { tender: n => (n === 1 ? "1 tender" : n + " tenders"), rfq: n => (n === 1 ? "1 RFQ" : n + " RFQs"),
  buyer: n => (n === 1 ? "1 buyer" : n + " buyers"),
  buyer_list: n => (n === 1 ? "1 list of buyers" : n + " lists of buyers"),
  project: n => (n === 1 ? "1 new project" : n + " new projects"), news: n => (n === 1 ? "1 news item" : n + " news items") };
const NONE_AR = { tenders: "مناقصات", rfq: "طلبات أسعار", buyers: "عملاء جدد", projects: "مشاريع جديدة" }, NONE_EN = { tenders: "tenders", rfq: "RFQs", buyers: "buyers", projects: "projects" };
const joinAr = l => (l.length <= 1 ? l[0] || "" : l.slice(0, -1).join(" و") + " و" + l[l.length - 1]);
const joinEn = (l, w = "and") => (l.length <= 1 ? l[0] || "" : l.slice(0, -1).join(", ") + " " + w + " " + l[l.length - 1]);
export function huntText(picked, h, need, voice, asked) {
  const counts = {}; for (const x of picked) counts[x.c.type] = (counts[x.c.type] || 0) + 1;
  const types = TYPE_ORDER.filter(t => counts[t]), offs = picked.filter(x => x.c.official && (x.c.type === "tender" || x.c.type === "rfq"));
  const off = offs.length, tenders = off > 0 && offs.every(x => x.c.type === "tender");
  const want = asked && asked.length ? asked : INTENTS;
  if (isEn(voice)) {
    const name = need.en && !ARABIC.test(need.en) ? `“${sayable(need.en, 40)}”` : "your product", where = h.municipality ? " in " + h.municipality.en : h.market ? " in " + h.market.en : "";
    if (!picked.length) return `I searched for ${joinEn(want.map(i => NONE_EN[i]))} for ${name}${where} and there is little new right now. Shall I widen it to another market or another name for the product?`;
    return `I found ${joinEn(types.map(t => NOUN_EN[t](counts[t])))} for ${name}${where}.`
      + (!off ? "" : picked.length === 1 ? ` It is an official ${tenders ? "tender" : "opportunity"}.` : off === 1 ? ` One of them is an official ${tenders ? "tender" : "opportunity"}.` : ` ${off} of them are official ${tenders ? "tenders" : "opportunities"}.`);
  }
  const name = sayable(h.product, 40) || "منتجك", where = h.municipality ? " في " + h.municipality.ar : h.market ? " في " + h.market.ar : "";
  if (!picked.length) return `دوّرت لك على ${want.map(i => NONE_AR[i]).join(" و")} لـ «${name}»${where}، والجديد فيه قليل الحين. أوسّع لك البحث لسوق ثاني ولا أدوّر باسم ثاني للمنتج؟`;
  return `لقيت ${joinAr(types.map(t => NOUN_AR[t](counts[t])))} لـ «${name}»${where}.`
    + (!off ? "" : picked.length === 1 ? ` وهذي ${tenders ? "مناقصة رسمية" : "فرصة رسمية"}.` : off === 1 ? ` واحدة منها ${tenders ? "مناقصة رسمية" : "فرصة رسمية"}.` : ` ${off === 2 ? "اثنتين" : off} منها ${tenders ? "مناقصات رسمية" : "فرص رسمية"}.`);
}

/* ---------- running it ---------- */
async function pool(items, n, fn) { const q = [...items], run = async () => { while (q.length) await fn(q.shift()); }; await Promise.all(Array.from({ length: Math.max(1, Math.min(n, q.length)) }, run)); }
/* → {body} | {error, reason} */
export async function runHunt(env, cfg, h, { voice = "ar", nowMs = Date.now(), ctx = null, origin = "", by = "maryam" } = {}) {
  const t0 = Date.now(), deadline = t0 + HUNT_MS, wait = p => { if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p); else p.catch(() => null); };
  const need = productNeed(h.product, h.product_en, { service: h.service }), inds = industryNeed(h.industries);
  if (need.empty) return { error: "product_required" };
  const hints = [], intents = h.intents.length ? h.intents : [...INTENTS];
  const plan = planHunt({ ...h, intents }, need, inds, nowMs);
  if (!plan.length) return { error: "industries_required" }; // a service without industries, asked only for buyers / projects: nothing to search
  if (!need.en) hints.push("call again with product_en (the usual English trade name) to search in English too");
  if (!need.ar && h.market && ARAB.has(h.market.code)) hints.push("an Arabic product name in `product` searches the Arab market in Arabic too");
  if (!inds.length && (intents.includes("buyers") || intents.includes("projects"))) hints.push("send buyer_industries (1-3 industries whose plants buy or use the product) to find buyers and new projects");
  if (h.unknown_market) hints.push("unknown market: searched without a country");
  const keys = await Promise.all(plan.map(q => cacheKey(cfg.provider, q)));
  const hits = keys.map(k => cacheGet(k, nowMs));
  const misses = plan.map((q, i) => i).filter(i => !hits[i]);
  let res = { granted: 0, back: 0, keys: [], why: "", store: "none" };
  if (misses.length) { try { res = await reserveUnits(env, cfg, misses.length, nowMs, ctx); } catch (e) { return { error: "websearch_off", reason: "no_counter" }; } }
  if (misses.length && !res.granted && !hits.some(Boolean)) { await giveBack(env, res); return { error: res.why === "cap" ? "websearch_cap" : "websearch_busy", reason: res.why === "cap" ? "" : res.why }; }
  const send = misses.slice(0, res.granted), answers = plan.map((q, i) => (hits[i] ? { results: hits[i].results, cached: true } : null));
  let skipped = 0;
  await pool(send, PROVIDER_CONCURRENCY[cfg.provider] || 6, async i => {
    if (Date.now() > deadline - 150) { skipped++; return; } // never started: its unit goes back
    const r = await runProvider(cfg.provider, cfg.key, plan[i], { deadline });
    answers[i] = r.error ? { error: r.error, status: r.status } : { results: cleanResults(r.raw, 10), cached: false };
  });
  const back = res.back + skipped;
  if (back) wait(giveBack(env, { ...res, back }));
  const refusedN = send.filter(i => answers[i] && answers[i].error === "quota").length; // refused by the provider, never billed: back to the day / hour
  if (refusedN) wait(giveBack(env, { ...res, back: refusedN, keys: res.keys.filter(k => !/^wsmin\|/.test(k)) }));
  const failed = send.filter(i => answers[i] && answers[i].error);
  if (!answers.some(a => a && !a.error)) {
    if (failed.length) console.error("web-hunt", cfg.provider, "all failed", failed.map(i => answers[i].error).join(","));
    return { error: "websearch_failed", reason: failed.length ? answers[failed[0]].error : "skipped" };
  }
  plan.forEach((q, i) => { const a = answers[i]; if (a && !a.error && !a.cached) cachePut(keys[i], { results: a.results }, nowMs); });
  const cands = [];
  plan.forEach((q, i) => {
    const a = answers[i]; if (!a || a.error) return;
    const importers = q.intent === "buyers" && !inds.length;
    a.results.forEach((r, rank) => {
      const c = classify(r, { intent: q.intent, need, inds, importers });
      if (c.type === "other" || !relevant(r, c, { need, inds, importers })) return;
      cands.push({ r, c, q, rank, score: scoreOf(r, c, q, need, inds, nowMs) });
    });
  });
  const picked = pickResults(cands);
  /* auto-publish (owner 2026-11-28, webopps.js): the official opportunities with a future closing date, and the buyers and news from an
     official source («النشر التلقائي للمشترين والأخبار بشرط المصدر الرسمي: اه»), go on the platform, members only */
  const recs = [], byUrl = new Set();
  for (const x of cands) { const p = publishable(x.r, x.c, { nowMs, market: h.market, municipality: h.municipality, product: h.product, industries: inds.length ? inds[0].label : "", by }); if (p && !byUrl.has(p.url)) { byUrl.add(p.url); recs.push(p); } }
  let pub = { published: 0, on: new Set() };
  if (recs.length && env && env.DB) {
    let known = null; try { known = origin ? await knownTitles(env, origin) : null; } catch (e) { known = null; }
    const pp = publish(env, recs, { known, nowMs }); wait(pp);
    let tm; pub = await Promise.race([pp, new Promise(r => { tm = setTimeout(() => r({ published: 0, on: new Set(), late: true }), 1500); })]); clearTimeout(tm);
  }
  const partial = misses.length > res.granted || skipped > 0 || failed.length > 0;
  if (partial) hints.push("some searches did not run or answer in time: say only what came back");
  console.log("web-hunt maryam planned", plan.length, "sent", send.length - skipped, "cached", plan.length - misses.length, "kept", picked.length, "ms", Date.now() - t0);
  const counts = {}; for (const x of picked) counts[x.c.type] = (counts[x.c.type] || 0) + 1;
  const en = isEn(voice), where = h.municipality ? (en ? h.municipality.en : h.municipality.ar) : h.market ? (en ? h.market.en : h.market.ar) : "";
  const onPlat = x => pub.on && pub.on.has(canonUrl(x.r.url));
  const shown = picked.map(x => {
    const s = sayResult(x.r, x.c, { market: where, product: en && need.en ? need.en : h.product, en });
    if (!onPlat(x)) return s;
    const rec = recs.find(p => p.url === canonUrl(x.r.url)); delete s.entity; // members only: the issuing body is a member's detail now
    /* a buyer on the platform: its name is a member's detail too — the persona says what kind of company it is, never which */
    if (x.c.type === "buyer") return { type: "buyer", title: en ? "A buyer" : "مشتري", ...(s.market ? { market: s.market } : {}),
      ...(rec && rec.sector ? { sector: rec.sector } : {}), on_platform: true, members_only: true };
    return { ...s, on_platform: true, members_only: true, ...(rec && rec.deadline ? { deadline: rec.deadline } : {}) };
  });
  const nOn = shown.filter(x => x.on_platform).length;
  if (nOn) hints.push(nOn + " of these (on_platform) are now published on the platform for members: say the platform has their full details (the issuing body or the company, the official link) for members and invite a visitor to register; never read a link, a site or a source");
  return { body: { count: picked.length, counts, published: pub.published || 0,
    results: shown,
    text: huntText(picked, h, need, voice, intents), query: [h.product, h.market ? h.market.ar : "العالم"].join(" · "), market: h.market ? h.market.code : "world",
    queries: plan.length, sent: send.length - skipped, cached: plan.length - misses.length, partial, note: WS_NOTE, ...(hints.length ? { hint: hints.join("; ") } : {}) } };
}

/* ---------- HTTP: POST /api/maryam/hunt ---------- */
export const HUNT_PATH = "/api/maryam/hunt";
async function serveHunt(request, env, ctx, nowMs) {
  const g = await gate(request, env, HUNT_PATH, ["product", "query", "q"]); if (g.res) return g.res;
  const { voice, a, cfg } = g;
  const h = parseHunt(a);
  if (h.error) return soft(HUNT_PATH, voice, h.error, 400);
  const r = await runHunt(env, cfg, h, { voice, nowMs, ctx, origin: new URL(request.url).origin });
  if (r.error === "product_required" || r.error === "industries_required") return soft(HUNT_PATH, voice, r.error, 400);
  const refused = r.error ? refusal(HUNT_PATH, voice, r) : null; if (refused) return refused;
  if (r.error) return soft(HUNT_PATH, voice, "websearch_failed", 502);
  return out(r.body);
}
export async function handleHunt(request, env, ctx, nowMs = Date.now()) {
  try { return await serveHunt(request, env, ctx, nowMs); }
  catch (e) { console.error("web-hunt", HUNT_PATH, "exception", (e && e.name) || "error"); toolSoftError(HUNT_PATH, "exception"); return out({ error: "websearch_failed", code: "websearch_failed", http: 500, count: 0, results: [], text: voiceText("ar", "websearch_failed"), note: WS_NOTE }); }
}
