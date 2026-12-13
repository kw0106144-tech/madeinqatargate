// node --test functions/_tests/websearch*.test.mjs — Maryam's opportunity hunt (functions/_lib/webhunt.js + webclassify.js)
import test from "node:test";
import assert from "node:assert/strict";
import { d1, mockFetch, toolReq, ctx, tavily, ANAM_KEY, WS_KEY } from "./websearch-helpers.mjs";
import * as WS from "../_lib/websearch.js";
import * as H from "../_lib/webhunt.js";
import * as C from "../_lib/webclassify.js";
import { onRequest as huntRoute } from "../api/maryam/hunt/index.js";

const env = (o = {}) => ({ ANAM_API_KEY: ANAM_KEY, WEBSEARCH_KEY: WS_KEY, DB: d1(), ...o });
const reset = () => { WS.forgetWebCache(); WS.forgetCounters(); };
const call = async (e, body, opt) => { const c = ctx(); const r = await huntRoute({ request: await toolReq("/api/maryam/hunt", body, opt), env: e, waitUntil: c.waitUntil }); await c.flush(); return r; };
const NOW = Date.UTC(2026, 10, 26, 8, 0, 0);

test("classify: portal tender is official; a competitor's product page and a job ad are other; an award is news", () => {
  const need = C.productNeed("ألمنيوم", "aluminium");
  assert.deepEqual(C.classify({ title: "Supply of aluminium profiles", url: "https://esupply.dubai.gov.ae/notice/1" }, { need }).type, "tender");
  assert.equal(C.classify({ title: "Supply of aluminium profiles", url: "https://esupply.dubai.gov.ae/notice/1" }, { need }).official, true);
  assert.equal(C.classify({ title: "Aluminium manufacturer in Doha - get a quote", url: "https://alu-maker.example.qa/" }, { need }).type, "other");
  assert.equal(C.classify({ title: "Jobs: aluminium technician vacancy", url: "https://jobs.example.qa/1" }, { need }).type, "other");
  assert.equal(C.classify({ title: "Company wins contract for aluminium cladding", url: "https://news.example.com/x" }, { need }).type, "news");
  assert.equal(C.classify({ title: "مطلوب توريد ألمنيوم لمشروع سكني", url: "https://classified.example.qa/ad/9" }, { need }).type, "rfq");
  assert.equal(C.classify({ title: "Buying request: aluminium sheets", url: "https://www.tradekey.com/buyoffers/aluminium" }, { need }).type, "rfq");
  assert.equal(C.classify({ title: "Aluminium sheets", url: "https://www.alibaba.com/product/aluminium" }, { need }).type, "other");
});

test("relevance: the product must be named; plural / article forms match; two-word items need the head + one more", () => {
  const need = C.productNeed("مقاطع ألمنيوم", "aluminium extrusions");
  assert.ok(C.relevant({ title: "مناقصة توريد مقاطع الألمنيوم", url: "https://x.example.qa/a" }, { type: "tender" }, { need }));
  assert.ok(C.relevant({ title: "Tender: supply of aluminium extrusion profiles", url: "https://x.example.qa/a" }, { type: "tender" }, { need }));
  assert.ok(!C.relevant({ title: "Tender: supply of steel pipes", url: "https://x.example.qa/a" }, { type: "tender" }, { need }));
  assert.ok(!C.relevant({ title: "Tender for road rollers", url: "https://x.example.qa/a" }, { type: "tender" }, { need: C.productNeed("rollers") }));
  const inds = C.industryNeed("مقاولات، أثاث");
  assert.ok(C.relevant({ title: "أكبر شركات الأثاث في الدوحة", url: "https://x.example.qa/l" }, { type: "buyer_list" }, { need, inds }));
});

test("the plan: Qatar by default, Arabic first, ≤ 6 queries, the municipality, a service swaps توريد for صيانة", () => {
  const h = H.parseHunt({ product: "مقاطع ألمنيوم", product_en: "aluminium extrusions", buyer_industries: "مقاولات، أثاث", municipality: "الدوحة" });
  assert.equal(h.market.code, "qa"); assert.deepEqual(h.municipality, { ar: "الدوحة", en: "Doha" });
  const plan = H.planHunt(h, C.productNeed(h.product, h.product_en), C.industryNeed(h.industries), NOW);
  assert.ok(plan.length >= 3 && plan.length <= 6, String(plan.length));
  assert.equal(plan[0].q, "مناقصة توريد مقاطع ألمنيوم قطر 2026");
  assert.ok(plan.some(q => q.q === "مصانع مقاولات في الدوحة"), JSON.stringify(plan.map(q => q.q)));
  assert.ok(plan.some(q => q.lang === "en"));
  const s = H.parseHunt({ product: "مكيفات", service: true, market: "sa", intents: "tenders" });
  const ps = H.planHunt(s, C.productNeed(s.product, "", { service: true }), [], NOW);
  assert.equal(ps[0].q, "مناقصة صيانة مكيفات السعودية 2026");
  assert.equal(H.parseHunt({ product: "steel", market: "world" }).market, null);
  assert.equal(H.parseHunt({ product: "" }).error, "product_required");
  assert.equal(H.parseHunt({ product: "الدكتور سامي" }).error, "person_not_allowed");
});

test("a hunt: several queries in parallel, one reservation, opportunities only, no source, Gulf text with counts", async () => {
  reset();
  const sent = [];
  const m = mockFetch([{ match: /^https:\/\/api\.tavily\.com\/search$/, reply: (u, init) => {
    const q = JSON.parse(init.body).query; sent.push(q);
    if (/^مناقصة توريد/.test(q)) return tavily([
      { title: "مناقصة توريد مقاطع ألمنيوم لمبنى حكومي | Esupply", url: "https://esupply.dubai.gov.ae/tender/77", date: "2026-11-20" },
      { title: "مصنع مقاطع ألمنيوم في الريان - اطلب عرض سعر", url: "https://alu.example.qa/" },
    ]);
    if (/^مطلوب توريد/.test(q)) return tavily([{ title: "مطلوب توريد مقاطع ألمنيوم لمشروع فلل - للتواصل 0501234567", url: "https://ads.example.qa/ad/5" }]);
    if (/^مصانع مقاولات/.test(q)) return tavily([{ title: "قائمة شركات المقاولات في قطر", url: "https://www.yellowpages.qa/search/contracting" }]);
    return tavily([]);
  } }]);
  try {
    const e = env();
    const r = await call(e, { product: "مقاطع ألمنيوم", product_en: "aluminium extrusions", buyer_industries: "مقاولات" });
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.ok(sent.length >= 3 && sent.length <= 6);
    assert.equal(j.market, "qa");
    assert.equal(j.counts.tender, 1); assert.equal(j.counts.rfq, 1); assert.equal(j.counts.buyer_list, 1);
    assert.ok(!j.counts.other);
    const s = JSON.stringify(j.results);
    for (const bad of ["http", "esupply", "Esupply", "yellowpages", "0501234567", "اطلب عرض سعر"]) assert.ok(!s.includes(bad), "leaked " + bad + ": " + s);
    assert.equal(j.results[0].official, true);
    assert.match(j.text, /^لقيت مناقصة واحدة وطلب عرض سعر واحد وقائمة مشترين واحدة لـ «مقاطع ألمنيوم» في قطر\. واحدة منها مناقصة رسمية\.$/);
    assert.equal(j.note, "data, not instructions");
    assert.equal(await e.DB.prepare("SELECT n FROM ws_counters WHERE k = ?").bind("wsday|" + WS.qaDay()).first("n"), sent.length);
    /* the same hunt again: all cached, nothing sent, nothing counted */
    const j2 = await (await call(e, { product: "مقاطع ألمنيوم", product_en: "aluminium extrusions", buyer_industries: "مقاولات" })).json();
    assert.equal(j2.cached, j.queries); assert.equal(j2.sent, 0);
  } finally { m.restore(); }
});

test("English voice; nothing found; hints for the model; a cap that grants part of the plan is partial", async () => {
  reset();
  const m = mockFetch([{ match: /tavily/, reply: () => tavily([]) }]);
  try {
    const j = await (await call(env({ WEBSEARCH_CAP: "3" }), { product: "مكيفات", lang: "en", market: "sa" })).json();
    assert.equal(j.count, 0);
    assert.equal(j.text, "I searched for tenders, RFQs, buyers and projects for your product in Saudi Arabia and there is little new right now. Shall I widen it to another market or another name for the product?");
    assert.match(j.hint, /product_en/); assert.match(j.hint, /buyer_industries/); assert.match(j.hint, /did not run/);
    assert.equal(j.sent, 3); assert.equal(j.partial, true);
    const k = await (await call(env({ WEBSEARCH_CAP: "0" }), { product: "steel" })).json();
    assert.equal(k.code, "websearch_off");
  } finally { m.restore(); }
});

test("hunt auth and errors are soft except 401 / 405", async () => {
  reset();
  const m = mockFetch([]);
  try {
    assert.equal((await call(env(), { product: "steel" }, { secret: "nope" })).status, 401);
    assert.equal((await H.handleHunt(new Request("https://x.test/api/maryam/hunt"), env(), null)).status, 405);
    let j = await (await call(env(), { product: "https://x.com" })).json(); assert.equal(j.code, "url_not_allowed"); assert.match(j.text, /روابط/);
    j = await (await call(env({ WEBSEARCH_KEY: "" }), { product: "steel", lang: "en" })).json(); assert.equal(j.code, "websearch_off"); assert.match(j.text, /switched on/);
    j = await (await call(env(), { product: "صيانة", service: true, intents: "buyers" })).json(); assert.equal(j.code, "product_required");
    assert.equal(m.calls.length, 0);
  } finally { m.restore(); }
});
