// node --test functions/_tests/webopps.test.mjs — «فرص من الإنترنت»: an opportunity Maryam / Jassim found outside the platform is published
// on it automatically (functions/_lib/webopps.js), members only. Mocked fetch only: no provider, no Anam, no live site.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { d1, mockFetch, toolReq, ctx, tavily, ANAM_KEY, WS_KEY, ROOT } from "./websearch-helpers.mjs";
import * as WS from "../_lib/websearch.js";
import * as O from "../_lib/webopps.js";
import { classify, productNeed, industryNeed } from "../_lib/webclassify.js";
import { lookup, setIndex } from "../_lib/lookup.js";
import { onRequest as huntRoute } from "../api/maryam/hunt/index.js";
import { onRequest as oppsRoute } from "../api/opps/[[path]].js";

const NOW = Date.UTC(2026, 10, 28, 9, 0, 0); // 2026-11-28, Qatar 12:00
/* A fixed clock for this file (each test file runs in its own process): the hunt, the lookup and /api/opps read the real clock, while the
   closing dates below are fixed (2026-12-2x). Without it these tests fail from the day those dates pass, and every deploy stops at the tests. */
const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };
const db = () => { const x = d1(); x._db.exec(readFileSync(ROOT + "schema/web-opps.sql", "utf8")); return x; };
const env = (o = {}) => ({ ANAM_API_KEY: ANAM_KEY, WEBSEARCH_KEY: WS_KEY, DB: db(), ...o });
const INDEX = { factories: [], products: [], tenders: [{ id: "t1", title: "توريد كابلات كهربائية لمحطة", buyer: "هيئة", sector: "كهرباء", place: "الدوحة", country: "", market: "qa", deadline: "2026-12-30", status: "open", url: "tenders.html" }], rfqs: [], projects: [], news: [], zones: [] };
setIndex(INDEX);
const need = productNeed("مقاطع ألمنيوم", "aluminium extrusions");
const R = (title, url, snippet = "") => ({ title, raw_title: title, url, snippet, date: "2026-11-25" });

test("deadlineOf: the closing date written after a closing word, in the future and at most 400 days ahead", () => {
  assert.equal(O.deadlineOf("Closing date: 2026-12-20. Bid bond 2%", NOW), "2026-12-20");
  assert.equal(O.deadlineOf("Deadline for submission 15 January 2027", NOW), "2027-01-15");
  assert.equal(O.deadlineOf("Bids due on December 3, 2026", NOW), "2026-12-03");
  assert.equal(O.deadlineOf("آخر موعد لتقديم العروض ١٥/١٢/٢٠٢٦", NOW), "2026-12-15");
  assert.equal(O.deadlineOf("تاريخ الإغلاق 10 ديسمبر 2026", NOW), "2026-12-10");
  assert.equal(O.deadlineOf("Closing date: 2026-11-20", NOW), "", "a past date is never published");
  assert.equal(O.deadlineOf("Published 2026-12-20 for supply of cables", NOW), "", "a date without a closing word is not a deadline");
  assert.equal(O.deadlineOf("Closing date: 2029-01-01", NOW), "", "too far ahead");
  assert.equal(O.deadlineOf("Closing date: 31/02/2027", NOW), "", "not a real date");
});

test("publishable: an official tender with a future closing date; never an aggregator, a page without a date, a contact, news or a buyer list", () => {
  const ok = R("Tender: supply of aluminium extrusions for schools | Doha eSupply", "https://esupply.dubai.gov.ae/notice/77", "Supply of aluminium profiles. Closing date: 2026-12-20.");
  const c = classify(ok, { need });
  assert.equal(c.type, "tender"); assert.equal(c.official, true);
  const p = O.publishable(ok, c, { nowMs: NOW, market: WS.WS_MARKETS.qa, product: "مقاطع ألمنيوم" });
  assert.equal(p.kind, "tenders"); assert.equal(p.deadline, "2026-12-20"); assert.equal(p.url, "https://esupply.dubai.gov.ae/notice/77");
  assert.equal(p.title, "Tender: supply of aluminium extrusions for schools"); assert.equal(p.place, "قطر");
  const agg = R("Tender: supply of aluminium extrusions", "https://www.tendersinfo.com/x/1", "Closing date: 2026-12-20");
  assert.equal(O.publishable(agg, classify(agg, { need }), { nowMs: NOW }), null);
  const noDate = R("Tender: supply of aluminium extrusions", "https://esupply.dubai.gov.ae/notice/78", "Supply of aluminium profiles.");
  assert.equal(O.publishable(noDate, classify(noDate, { need }), { nowMs: NOW }), null);
  const contact = R("Tender: supply of aluminium extrusions", "https://esupply.dubai.gov.ae/notice/79", "Closing date: 2026-12-20. Contact ahmed@example.qa or 0501234567");
  assert.equal(O.publishable(contact, classify(contact, { need }), { nowMs: NOW }), null);
  const list = R("أكبر شركات الألمنيوم في الدوحة", "https://www.yellowpages.qa/search/aluminium");
  assert.equal(O.publishable(list, { type: "buyer_list", official: false }, { nowMs: NOW }), null);
  const news = R("Aluminium prices rise", "https://www.gulfnews.com/a");
  assert.equal(O.publishable(news, { type: "news", official: false }, { nowMs: NOW }), null);
  /* a project on a government host needs no closing date; an award on an official page is an award */
  const pj = R("New aluminium plant project in Khalifa Industrial Zone", "https://www.adgm.gov.ae/news/plant");
  assert.equal(O.publishable(pj, { type: "project", official: false }, { nowMs: NOW }).kind, "projects");
  assert.equal(O.publishable(R("New plant", "https://www.plant-news.example.com/p"), { type: "project", official: false }, { nowMs: NOW }), null);
});

test("publish: stored once (same link, same title), skipped when the platform has it, a daily cap; read back and merged into the lookup", async () => {
  /* the lookup below reads the store on the real clock, so this test runs on today's clock with closing dates 31-35 days ahead:
     every lot reads "open" whatever day the suite runs (a fixed 2026-12-2n date closed lot 1 on 2026-12-22) */
  const T0 = Date.now(), DLn = n => new Date(T0 + (30 + n) * 864e5).toISOString().slice(0, 10);
  O.forgetWebOpps();
  const e = env();
  const mk = (n, extra = "") => O.publishable(R("Tender: supply of aluminium extrusions lot " + n + extra, "https://esupply.dubai.gov.ae/notice/" + n, "Closing date: " + DLn(n)), { type: "tender", official: true }, { nowMs: T0, market: WS.WS_MARKETS.qa, product: "ألمنيوم" });
  let r = await O.publish(e, [mk(1), mk(1), mk(2)], { nowMs: T0 });
  assert.equal(r.published, 2); assert.equal(r.on.size, 2);
  r = await O.publish(e, [mk(1)], { nowMs: T0 });
  assert.equal(r.published, 0); assert.ok(r.on.has("https://esupply.dubai.gov.ae/notice/1"), "a duplicate is on the platform already");
  r = await O.publish(e, [mk(3)], { nowMs: T0, known: (k, t) => k === "tenders" && /lot 3/.test(t) });
  assert.equal(r.published, 0);
  O.forgetWebOpps();
  const rows = await O.webOpps(e, T0);
  assert.equal(rows.length, 2);
  /* a visitor's search: the teaser + the members-only hint, never the link or the issuing site */
  const v = await lookup(e, "https://madeinqatargate.pages.dev", { section: "tenders", query: "aluminium extrusions" }, { full: false });
  assert.equal(v.total, 2); assert.ok(v.members_only); assert.equal(v.results[0].members_only, true);
  const vs = JSON.stringify(v); assert.ok(!vs.includes("esupply") && !vs.includes("http"), vs);
  /* Jassim / a member: the issuing site */
  const f = await lookup(e, "https://madeinqatargate.pages.dev", { section: "tenders", query: "aluminium extrusions" }, { full: true });
  assert.equal(f.results[0].buyer, "esupply.dubai.gov.ae");
  /* no database: nothing published, nothing read, no error */
  assert.equal((await O.publish({}, [mk(4)], { nowMs: T0 })).published, 0);
  assert.deepEqual(await O.webOpps({}, T0), []);
  /* the table not applied yet: fail soft */
  assert.equal((await O.publish({ DB: d1() }, [mk(5)], { nowMs: T0 })).published, 0);
});

test("the daily cap: at most DAILY_CAP a day", async () => {
  O.forgetWebOpps();
  const e = env();
  const recs = Array.from({ length: O.DAILY_CAP + 5 }, (_, i) => ({ kind: "projects", title: "Project number " + i, tkey: "project number " + i, deadline: "", published: "", url: "https://x.gov.ae/p/" + i, host: "x.gov.ae", about: "", place: "", market: "qa", sector: "", by: "maryam" }));
  let n = 0; for (let i = 0; i < recs.length; i += O.PER_HUNT) n += (await O.publish(e, recs.slice(i, i + O.PER_HUNT), { nowMs: NOW })).published;
  assert.equal(n, O.DAILY_CAP);
});

test("nothing on the platform: the lookup never says «ما لقيت», it tells the persona to search outside", async () => {
  O.forgetWebOpps();
  const j = await lookup(env(), "https://madeinqatargate.pages.dev", { section: "tenders", query: "zzqq nothing" }, {});
  assert.equal(j.total, 0); assert.equal(j.search_outside, true);
  assert.doesNotMatch(j.text, /ما لقيت|ما في|not found/); assert.match(j.hint, /maryam_web_hunt/);
});

test("a hunt publishes the official opportunity with a closing date; its result says on_platform and loses the issuing body; /api/opps/web lists the teaser; a member gets the link", async () => {
  WS.forgetWebCache(); WS.forgetCounters(); O.forgetWebOpps();
  const m = mockFetch([{ match: /^https:\/\/api\.tavily\.com\/search$/, reply: (u, init) => {
    const q = JSON.parse(init.body).query;
    if (/^مناقصة توريد/.test(q)) return tavily([
      { title: "مناقصة توريد مقاطع ألمنيوم لمبنى حكومي | Esupply", url: "https://esupply.dubai.gov.ae/tender/77", snippet: "توريد مقاطع ألمنيوم. آخر موعد لتقديم العروض 2026-12-20", date: "2026-11-25" },
      { title: "مناقصة توريد مقاطع ألمنيوم - بدون موعد", url: "https://esupply.dubai.gov.ae/tender/78", snippet: "توريد مقاطع ألمنيوم", date: "2026-11-25" },
    ]);
    return tavily([]);
  } }]);
  try {
    const e = env(), c = ctx();
    const r = await huntRoute({ request: await toolReq("/api/maryam/hunt", { product: "مقاطع ألمنيوم", product_en: "aluminium extrusions" }), env: e, waitUntil: c.waitUntil });
    await c.flush();
    const j = await r.json();
    assert.equal(j.published, 1, JSON.stringify(j));
    const on = j.results.filter(x => x.on_platform);
    assert.equal(on.length, 1); assert.equal(on[0].deadline, "2026-12-20"); assert.equal(on[0].entity, undefined);
    assert.match(j.hint, /published on the platform/);
    assert.ok(!JSON.stringify(j.results).includes("http"));
    O.forgetWebOpps();
    const w = await (await oppsRoute({ request: new Request("https://madeinqatargate.pages.dev/api/opps/web?k=tenders"), env: e })).json();
    assert.equal(w.items.length, 1); assert.equal(w.items[0].deadline, "2026-12-20"); assert.equal(w.items[0].url, undefined);
    assert.equal(w.items[0].status, "open");
    const pj = await (await oppsRoute({ request: new Request("https://madeinqatargate.pages.dev/api/opps/web", { method: "POST" }), env: e }));
    assert.equal(pj.status, 405);
  } finally { m.restore(); }
});

/* ---------- buyers and news (owner 2026-11-28: «النشر التلقائي للمشترين والأخبار بشرط المصدر الرسمي: اه») ---------- */
const inds = industryNeed("construction");
const RD = (title, url, snippet = "", date = "2026-11-27") => ({ title, raw_title: title, url, snippet, date });

test("buyers: a company on its own official domain (or a public body) is published with its sector as the teaser; never a directory, a marketplace, social media, a person or a contact", () => {
  const own = RD("Al Ghurair Construction Aluminium LLC | Home", "https://www.alghurairconstruction.com/", "Facade and construction contractor using aluminium extrusions across Qatar.");
  const c = classify(own, { intent: "buyers", need, inds });
  assert.equal(c.type, "buyer");
  const p = O.publishable(own, c, { nowMs: NOW, market: WS.WS_MARKETS.qa, product: "مقاطع ألمنيوم", industries: "construction" });
  assert.equal(p.kind, "buyers"); assert.equal(p.title, "Al Ghurair Construction Aluminium LLC"); assert.equal(p.url, "https://alghurairconstruction.com");
  assert.equal(p.sector, "construction"); assert.equal(p.tkey, "al ghurair construction aluminium");
  const about = RD("About us - Arabian Construction Co", "https://www.arabianconstructionco.com/about-us/", "A construction group in Doha.");
  assert.equal(O.publishable(about, { type: "buyer", official: false }, { nowMs: NOW }).title, "Arabian Construction Co");
  const gov = RD("Doha Municipality", "https://www.dm.gov.ae/", "Construction and infrastructure projects of Doha.");
  assert.equal(O.publishable(gov, { type: "buyer", official: false }, { nowMs: NOW }).kind, "buyers", "a government body is an official buyer");
  const refused = [
    RD("Al Ghurair Construction Aluminium LLC - Kompass", "https://ae.kompass.com/c/al-ghurair-construction/ae012345/", "Construction company in Doha."), // a directory
    RD("Al Ghurair Construction | Yellow Pages Qatar", "https://www.yellowpages-uae.com/uae/al-ghurair-construction", "Construction company."), // a directory
    RD("Construction Aluminium Co Ltd - buy aluminium", "https://www.alibaba.com/company/construction-aluminium", "Construction supplier."), // a B2B marketplace
    RD("Al Ghurair Construction | LinkedIn", "https://www.linkedin.com/company/al-ghurair-construction/", "Construction company."), // social media
    RD("Arabian Construction Co on Facebook", "https://www.facebook.com/arabianconstruction", "Construction company."), // social media
    RD("Construction companies Doha - Gulf News", "https://gulfnews.com/business/construction-co-1.123", "Construction company."), // a newspaper
    RD("Eng. Ahmed Ali - Construction Co", "https://www.ahmedali-construction.com/", "Construction consultant."), // a person
    RD("Ahmed Ali | Founder & CEO", "https://www.ahmedali.com/", "Construction."), // a person
    RD("Arabian Construction Co", "https://www.arabianconstructionco.com/projects/tower-12", "Construction."), // not its home / about page
    RD("Arabian Construction Co | Home", "https://www.arabianconstructionco.com/", "Call us on 0501234567 or sales@arabianconstructionco.com"), // a contact
    RD("Arabian Construction Co | Home", "https://www.arabianconstructionco.com/?phone=0501234567", "Construction."), // a contact in the link
    RD("Welcome | Home", "https://www.blog-site.wordpress.com/", "Construction."), // a blog host
  ];
  for (const r of refused) assert.equal(O.publishable(r, { type: "buyer", official: false }, { nowMs: NOW }), null, r.url);
  assert.equal(O.publishable(own, { type: "buyer_list", official: false }, { nowMs: NOW }), null, "a list of companies is never published");
  /* the teaser hides the name; the member's details carry it */
  const row = { ...p, id: "w1", created_day: "2026-11-28" };
  assert.deepEqual(O.teaser(row, NOW), { id: "w1", kind: "buyers", title: "", place: "قطر", sector: "construction", deadline: "", added: "2026-11-28", status: "unknown" });
  assert.equal(O.details(row).entity, "Al Ghurair Construction Aluminium LLC"); assert.equal(O.details(row).url, "https://alghurairconstruction.com");
});

test("news: published from an official source within the news window; never a newspaper, a news aggregator, an old or undated item, or a contact", () => {
  const gov = RD("Doha Municipality: new standard for aluminium extrusions in facades", "https://www.dm.gov.ae/news/aluminium-standard", "The new standard for aluminium extrusions applies from January.", "2026-11-27");
  const c = classify(gov, { need });
  assert.equal(c.type, "news");
  const p = O.publishable(gov, c, { nowMs: NOW, market: WS.WS_MARKETS.qa, product: "مقاطع ألمنيوم" });
  assert.equal(p.kind, "news"); assert.equal(p.published, "2026-11-27"); assert.equal(p.title, "Doha Municipality: new standard for aluminium extrusions in facades");
  const wam = RD("Qatar aluminium extrusions exports grow", "https://www.qna.org.qa/en/article/abc123", "Exports of aluminium extrusions grew.", "2 days ago");
  assert.equal(O.publishable(wam, { type: "news", official: false }, { nowMs: NOW }).published, "2026-11-26", "an official news agency");
  const own = RD("Gulf Extrusions opens a new aluminium extrusions press", "https://www.gulfex.com/news/new-press", "Gulf Extrusions opened a new press.", "2026-11-28");
  assert.equal(O.publishable(own, { type: "news", official: false }, { nowMs: NOW }).kind, "news", "the company's own newsroom");
  const refused = [
    RD("Aluminium extrusions demand rises", "https://news.google.com/articles/CBMi123", "Demand rises."), // a news aggregator
    RD("Aluminium extrusions demand rises", "https://www.msn.com/en-ae/money/news/aluminium/ar-AA1", "Demand rises."), // a news aggregator
    RD("Aluminium extrusions demand rises", "https://www.zawya.com/en/business/aluminium-demand", "Demand rises."), // the press, not an official source
    RD("Aluminium extrusions demand rises", "https://gulfnews.com/business/aluminium-demand-1.5000", "Demand rises."), // a newspaper
    RD("Aluminium extrusions demand rises", "https://myblog.blogspot.com/2026/11/aluminium.html", "Demand rises."), // a blog host
    RD("Gulf Extrusions opens a new press", "https://www.gulfex.com/products/press", "Gulf Extrusions opened a new press."), // a company page that is not its newsroom
    RD("Doha Municipality: aluminium standard", "https://www.dm.gov.ae/news/old", "Standard.", "2026-11-10"), // older than the news window
    RD("Doha Municipality: aluminium standard", "https://www.dm.gov.ae/news/nodate", "Standard.", ""), // no date
    RD("Doha Municipality: aluminium standard", "https://www.dm.gov.ae/news/future", "Standard.", "2026-12-05"), // a future date
    RD("Doha Municipality: aluminium standard", "https://www.dm.gov.ae/news/contact", "For details call +971 4 221 5555 or info@dm.gov.qa"), // a contact
  ];
  for (const r of refused) assert.equal(O.publishable(r, { type: "news", official: false }, { nowMs: NOW }), null, r.url);
  const row = { ...p, id: "w2", created_day: "2026-11-28" };
  const t = O.teaser(row, NOW);
  assert.equal(t.title, p.title); assert.equal(t.date, "2026-11-27"); assert.equal(t.url, undefined); assert.equal(t.about, undefined);
  assert.equal(O.details(row).entity, "dm.gov.ae");
});

test("buyers and news are stored once, a buyer the directory already lists is skipped, and the lookup gives a visitor the teaser only", async () => {
  O.forgetWebOpps();
  setIndex({ ...INDEX, factories: [{ id: "x1", name: "الغرير للإنشاءات", en: "Al Ghurair Construction Aluminium L.L.C", sector: "مقاولات", place: "الدوحة", kind: "member", url: "/company.html#1" }], news: [{ title: "Qatar aluminium extrusions exports grow", about: "", date: "2026-11-26", cat: "", url: "/news.html" }] });
  try {
    /* the lookup reads the store on the real clock (news are shown for NEWS_SHOW_DAYS): today's clock, news dated yesterday */
    const T0 = Date.now(), Y = new Date(T0 - 864e5).toISOString().slice(0, 10);
    const e = env();
    const known = await (await import("../_lib/lookup.js")).knownTitles(e, "https://madeinqatargate.pages.dev");
    const pb = (title, url, snippet) => O.publishable(RD(title, url, snippet, Y), { type: "buyer", official: false }, { nowMs: T0, market: WS.WS_MARKETS.qa, industries: "مقاولات" });
    const pn = (title, url) => O.publishable(RD(title, url, "News about aluminium extrusions.", Y), { type: "news", official: false }, { nowMs: T0, market: WS.WS_MARKETS.qa });
    const recs = [pb("Al Ghurair Construction Aluminium LLC | Home", "https://www.alghurairconstruction.com/", "Contractor."), // in the directory already
      pb("Arabian Construction Co | Home", "https://www.arabianconstructionco.com/", "A construction group."),
      pb("Arabian Construction Co | About", "https://www.arabianconstructionco.com/about/", "A construction group."), // the same company again
      pn("Qatar aluminium extrusions exports grow", "https://www.qna.org.qa/en/article/abc123"), // the platform's news has it
      pn("Doha Municipality sets an aluminium extrusions standard", "https://www.dm.gov.ae/news/aluminium-standard")];
    assert.ok(recs.every(Boolean));
    const r = await O.publish(e, recs, { nowMs: T0, known });
    assert.equal(r.published, 2, JSON.stringify(r));
    O.forgetWebOpps();
    const v = await lookup(e, "https://madeinqatargate.pages.dev", { section: "buyers", query: "مقاولات" }, { full: false });
    assert.equal(v.total, 1); assert.ok(v.members_only); assert.equal(v.results[0].members_only, true);
    const vs = JSON.stringify(v); assert.ok(!vs.includes("Arabian") && !vs.includes("http") && !vs.includes("arabianconstructionco"), vs);
    assert.equal((await lookup(e, "https://madeinqatargate.pages.dev", { section: "buyers", query: "Arabian" }, { full: false })).total, 0, "a visitor never finds a buyer by its name");
    const f = await lookup(e, "https://madeinqatargate.pages.dev", { section: "buyers", query: "Arabian" }, { full: true });
    assert.equal(f.results[0].name, "Arabian Construction Co");
    const n = await lookup(e, "https://madeinqatargate.pages.dev", { section: "news", query: "Municipality" }, { full: false });
    assert.equal(n.total, 1); assert.equal(n.results[0].members_only, true); assert.equal(n.results[0].summary, undefined);
    const w = await (await oppsRoute({ request: new Request("https://madeinqatargate.pages.dev/api/opps/web?k=buyers,news"), env: e })).json();
    assert.equal(w.items.length, 2); assert.ok(!JSON.stringify(w).includes("http") && !JSON.stringify(w).includes("Arabian"), JSON.stringify(w));
  } finally { setIndex(INDEX); O.forgetWebOpps(); }
});

test("a hunt publishes an official buyer and official news; the buyer's name stays out of the persona's answer; directory and aggregator results are not published", async () => {
  WS.forgetWebCache(); WS.forgetCounters(); O.forgetWebOpps();
  const today = WS.qaDay(Date.now());
  const m = mockFetch([{ match: /^https:\/\/api\.tavily\.com\/search$/, reply: (u, init) => {
    const q = JSON.parse(init.body).query;
    if (/^مصانع مقاولات/.test(q)) return tavily([
      { title: "Arabian Construction Co | Home", url: "https://www.arabianconstructionco.com/", snippet: "شركة مقاولات في الدوحة", date: "" },
      { title: "Arabian Construction Co - Kompass", url: "https://ae.kompass.com/c/arabian-construction/ae0099/", snippet: "شركة مقاولات في الدوحة", date: "" },
    ]);
    if (/^مناقصة توريد/.test(q)) return tavily([
      { title: "Doha Municipality: new standard for aluminium extrusions", url: "https://www.dm.gov.ae/news/aluminium-standard", snippet: "The standard for aluminium extrusions in facades.", date: today },
      { title: "Aluminium extrusions demand rises in Qatar", url: "https://news.google.com/articles/CBMi999", snippet: "Demand for aluminium extrusions rises.", date: today },
    ]);
    return tavily([]);
  } }]);
  try {
    const e = env(), c = ctx();
    const r = await huntRoute({ request: await toolReq("/api/maryam/hunt", { product: "مقاطع ألمنيوم", product_en: "aluminium extrusions", buyer_industries: "مقاولات" }), env: e, waitUntil: c.waitUntil });
    await c.flush();
    const j = await r.json();
    assert.equal(j.published, 2, JSON.stringify(j));
    const on = j.results.filter(x => x.on_platform);
    const b = on.find(x => x.type === "buyer");
    assert.ok(b, JSON.stringify(j.results)); assert.equal(b.title, "مشتري"); assert.ok(!JSON.stringify(on).includes("Arabian Construction"));
    assert.ok(!JSON.stringify(j.results).includes("http"));
    O.forgetWebOpps();
    const rows = await O.webOpps(e);
    assert.deepEqual(rows.map(x => x.kind).sort(), ["buyers", "news"]);
    assert.ok(!rows.some(x => /kompass|google/.test(x.url)));
  } finally { m.restore(); O.forgetWebOpps(); }
});
