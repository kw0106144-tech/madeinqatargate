// «للأعضاء فقط» (owner decision 2026-11-28): the members-only details of tenders, RFQs, projects, awards and procurement news.
//   - GET /api/opps (functions/_lib/opps.js): visitor 401, wrong / low plan 403, expired 403, basic 200 without the markets outside
//     its plan, premium 200 with them; rate limited;
//   - the assistants' search (functions/_lib/lookup.js): a visitor gets the teaser only + the members_only hint, and a locked field
//     never decides what is found; a member with the plan and Jassim's tool (its own secret) get the full records;
//   - the build split (tools/opps_split.mjs) and the browser merge (data/opps.js) put back exactly what was taken out.
// D1 = node:sqlite with every schema/*.sql (pay-helpers.mjs); fetch is mocked (never a real e-mail).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth, activatePlan } from "../_lib/auth.js";
import { handleOpps, setOppsData, forPlan } from "../_lib/opps.js";
import { lookup, setIndex } from "../_lib/lookup.js";
import { jassimLookup, jassimToolSecret } from "../_lib/jassim-lookup.js";
import { toolSecret } from "../_lib/websearch.js";
import { onRequest as api } from "../api/[[path]].js";
import { split, LOCK } from "../../tools/opps_split.mjs";
import { NAMES as N } from "../_lib/names.js";

const DATA = { v: "abc123", built: "2026-11-28", d: {
  tend: { "OFF:1": { _t: "توريد كابلات", 4: "هيئة كهرباء ومياه الدوحة", 11: "https://portal.example/t/1" } },
  rt: { "T-9": { _t: "توريد ألمنيوم", entity_ar: "بلدية الدوحة", source_url: "https://esupply.example/9" } },
  ri: { "K-1": { _t: "مناقصة كينيا", _m: "africa", entity_ar: "وزارة", source_url: "https://wb.example/1" }, "S-1": { _t: "مناقصة عمان", _m: "gulf", entity_ar: "جهة", source_url: "https://om.example/1" } },
  rfq: {}, aw: {}, pr: {}, nw: {} } };
const INDEX = {
  tenders: [{ id: "T-9", title: "توريد ألمنيوم للواجهات", buyer: "بلدية الدوحة", market: "qa", place: "الدوحة", sector: "المعادن", deadline: "2099-12-01", status: "open", official: "https://esupply.example/9", url: "/tenders.html" }],
  rfqs: [{ id: "q1", title: "طلب سعر زجاج", about: "زجاج مقسى لمشروع حدائق الفلاح", place: "مشروع حدائق الفلاح، الوكرة", municipality: "الوكرة", sector: "الزجاج", qty: "1,112 قطعة", deadline: "2099-12-01", status: "open", url: "/rfqs.html" }],
  projects: [{ id: "r1", name: "مجمع سكني", place: "الوكرة", type: "سكني", owner: "مدن القابضة", materials: "خرسانة جاهزة", url: "/project.html#r1" }],
  news: [{ title: "ترسية عقد", about: "تفاصيل الترسية", cat: "مشتريات", date: "2026-11-20" }, { title: "خبر صناعي", about: "ملخص عام", cat: "صناعة", date: "2026-11-21" }],
  factories: [], products: [], zones: [],
};
setOppsData(DATA); setIndex(INDEX);

function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; } };
}
const rq = (path, { method = "GET", token, ip = "203.0.113.7", body, headers = {} } = {}) => new Request(ORIGIN + path, { method,
  headers: { "CF-Connecting-IP": ip, ...(token ? { Authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
  body: body === undefined ? undefined : JSON.stringify(body) });
async function signIn(env, n, email, plan, until) {
  if (plan) assert.equal((await activatePlan(env, email, plan, until || new Date(Date.now() + 365 * 864e5).toISOString())).ok, true);
  await handleAuth(rq("/api/auth/request", { method: "POST", body: { email, lang: "ar" } }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  const v = await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email, code } }), env)).json();
  assert.ok(v.token, "signed in");
  return v.token;
}
const O = async (env, o) => { const r = await handleOpps(rq("/api/opps?v=abc123", o), env); let j = null; try { j = await r.json(); } catch (e) { /* HEAD */ } return { status: r.status, j, h: r.headers }; };

test("/api/opps: visitor 401, bad token 401, profile plan 403, expired 403; nothing locked in any refusal", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    let r = await O(env, {});
    assert.equal(r.status, 401); assert.equal(r.j.code, "unauthorized"); assert.equal(r.j.register, "register.html#basic");
    r = await O(env, { token: "v2.bad.token.1.x" }); assert.equal(r.status, 401);
    const tp = await signIn(env, n, "profile@f.qa", "profile");
    r = await O(env, { token: tp }); assert.equal(r.status, 403); assert.equal(r.j.code, "plan"); assert.equal(r.j.need, "basic");
    const te = await signIn(env, n, "late@f.qa", "basic");
    await env.DB.prepare("UPDATE members SET plan_until = ? WHERE email = ?").bind("2026-01-01T00:00:00.000Z", "late@f.qa").run();
    r = await O(env, { token: te }); assert.equal(r.status, 403); assert.equal(r.j.code, "plan_expired");
    for (const x of [r]) assert.doesNotMatch(JSON.stringify(x.j), /بلدية الدوحة|esupply|portal\.example/);
    assert.equal((await O(env, { method: "POST" })).status, 405);
  } finally { n.restore(); }
});

test("/api/opps: basic gets the details of its markets only, premium all; private cache, versioned; rate limited per member", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    const tb = await signIn(env, n, "basic@f.qa", "basic");
    let r = await O(env, { token: tb });
    assert.equal(r.status, 200); assert.equal(r.j.v, "abc123"); assert.equal(r.j.plan, "basic");
    assert.equal(r.j.d.rt["T-9"].entity_ar, "بلدية الدوحة"); assert.equal(r.j.d.tend["OFF:1"][11], undefined);  // a tender's source never reaches a member either (owner 2026-12-17)
    assert.deepEqual(Object.keys(r.j.d.ri), ["S-1"]);                          // Africa is not in the Basic plan
    assert.match(r.h.get("Cache-Control"), /^private/); assert.equal(r.h.get("Vary"), "Authorization");
    const tq = await signIn(env, n, "premium@f.qa", "premium");
    r = await O(env, { token: tq }); assert.deepEqual(Object.keys(r.j.d.ri).sort(), ["K-1", "S-1"]);
    const only = await handleOpps(rq("/api/opps?k=rt", { token: tq }), env);
    assert.deepEqual(Object.keys((await only.json()).d), ["rt"]);
    let last = 200;
    for (let i = 0; i < 60; i++) last = (await O(env, { token: tb })).status;
    assert.equal(last, 429);
  } finally { n.restore(); }
});

test("forPlan: nothing below Basic, markets follow data/plan.js", () => {
  assert.deepEqual(forPlan(DATA, "visitor"), {}); assert.deepEqual(forPlan(DATA, "profile"), {});
  assert.deepEqual(Object.keys(forPlan(DATA, "partner").ri).sort(), ["K-1", "S-1"]);
  const plan = fs.readFileSync(new URL("../../data/plan.js", import.meta.url), "utf8");
  for (const f of ["tenders", "rfq", "awards", "projects", "procurement"]) assert.match(plan, new RegExp(f + ": 2\\b"));
});

test("lookup: a visitor gets the teaser + members_only, and a locked field never finds an item", async () => {
  let r = await lookup({}, ORIGIN, { section: "tenders", query: "ألمنيوم" });
  assert.equal(r.total, 1); const t = r.results[0];
  assert.equal(t.title, "توريد ألمنيوم للواجهات"); assert.equal(t.deadline, "2099-12-01"); assert.equal(t.members_only, true);
  assert.equal(t.buyer, undefined); assert.ok(r.members_only && r.register === "register.html#basic");
  assert.doesNotMatch(JSON.stringify(r), /بلدية الدوحة|esupply/);
  r = await lookup({}, ORIGIN, { section: "tenders", query: "بلدية" }); assert.equal(r.total, 0);              // the buyer is locked
  r = await lookup({}, ORIGIN, { section: "rfqs", query: "زجاج" });
  assert.deepEqual(Object.keys(r.results[0]).sort(), ["deadline", "id", "members_only", "open_url", "place", "sector", "status", "title"]);
  assert.equal(r.results[0].place, "الوكرة"); assert.doesNotMatch(JSON.stringify(r), /حدائق الفلاح|1,112/);
  r = await lookup({}, ORIGIN, { section: "rfqs", query: "الفلاح" }); assert.equal(r.total, 0);
  r = await lookup({}, ORIGIN, { section: "projects", query: "مجمع" });
  assert.doesNotMatch(JSON.stringify(r), /مدن القابضة|خرسانة/);
  r = await lookup({}, ORIGIN, { section: "news", query: "" });
  assert.doesNotMatch(JSON.stringify(r), /تفاصيل الترسية/); assert.match(JSON.stringify(r), /ملخص عام/);           // general news stays public
  r = await lookup({}, ORIGIN, { section: "tenders", query: "ألمنيوم", lang: "en" }); assert.match(r.members_only, /members only/);
});

test(("lookup: full records for a member with the plan, " + N.advisor.en + "'s tool and the daily report; " + N.assistant.en + "'s tool secret opens nothing"), async () => {
  const full = await lookup({}, ORIGIN, { section: "tenders", query: "بلدية" }, { full: true });
  assert.equal(full.results[0].buyer, "بلدية الدوحة"); assert.equal(full.members_only, undefined);
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", ANAM_API_KEY: "anam-test-key-not-real" }), n = net();
  try {
    const call = async headers => { const r = await api({ request: rq("/api/maryam/lookup", { method: "POST", body: { section: "rfqs", query: "زجاج" }, ...headers }), env }); return r.json(); };
    assert.equal((await call({})).results[0].quantity, undefined);                              // Anam's server call: teaser
    const tb = await signIn(env, n, "basic2@f.qa", "basic");
    assert.equal((await call({ token: tb })).results[0].quantity, "1,112 قطعة");               // the member's own Bearer: full
    const tp = await signIn(env, n, "prof2@f.qa", "profile");
    assert.equal((await call({ token: tp })).results[0].quantity, undefined);                   // a plan without it: teaser
    const S = async headers => { const r = await jassimLookup(rq("/api/jassim/lookup", { method: "POST", body: { section: "tenders", query: "ألمنيوم" }, ...headers }), env); return { s: r.status, j: await r.json() }; };
    assert.equal((await S({})).s, 401);
    assert.equal((await S({ headers: { "X-Jassim-Tool": await toolSecret(env) } })).s, 401);   // Maryam's secret is not Jassim's
    assert.equal((await S({ headers: { "X-Maryam-Tool": await toolSecret(env) } })).s, 401);
    const ok = await S({ headers: { "X-Jassim-Tool": await jassimToolSecret(env) } });
    assert.equal(ok.s, 200); assert.equal(ok.j.results[0].buyer, "بلدية الدوحة");
  } finally { n.restore(); }
});

test("split + merge: the public teaser keeps its shape, the patch puts back exactly the locked fields", () => {
  const T = [["OFF:1", "مناقصة", "سارية", "توريد كابلات نحاسية", "هيئة كهرباء ومياه الدوحة", "الدوحة", "الكابلات", "500", "2", "2026-12-20", "DOH", "https://portal.example/t/1"],
    ["OFF:1", "مناقصة", "سارية", "توريد كابلات ألمنيوم", "جهة ثانية", "الدوحة", "الكابلات", "", "", "2026-12-21", "DOH", "https://portal.example/t/2"]];
  const [pub, det] = split("tend", JSON.parse(JSON.stringify(T)));
  assert.deepEqual(pub[0], ["OFF:1", "مناقصة", "سارية", "توريد كابلات نحاسية", "", "الدوحة", "الكابلات", "", "", "2026-12-20", "DOH", ""]);
  assert.deepEqual(Object.keys(det), ["OFF:1", "OFF:1~2"]);
  const R = [{ ref: "T-9", kind: "gov", title_ar: "توريد ألمنيوم", entity_ar: "بلدية الدوحة", estimated_value_aed: 5e6, source_url: "https://x.example", region_code: "DOH", closing_date: "2026-12-01" }];
  const [rp, rd] = split("rt", JSON.parse(JSON.stringify(R)));
  assert.deepEqual(rp[0], { ref: "T-9", kind: "gov", title_ar: "توريد ألمنيوم", entity_ar: "", estimated_value_aed: null, source_url: "", region_code: "DOH", closing_date: "2026-12-01" });
  const N = [{ title_ar: "ترسية", summary_ar: "تفاصيل", category_ar: "مشتريات", url: "https://n.example", date: "2026-11-20" }, { title_ar: "عام", summary_ar: "ملخص", category_ar: "صناعة", url: "https://g.example", date: "2026-11-20" }];
  const [np, nd] = split("nw", JSON.parse(JSON.stringify(N)));
  assert.equal(np[0].summary_ar, ""); assert.equal(np[0].locked, true); assert.deepEqual(np[1], N[1]); assert.equal(Object.keys(nd).length, 1);
  assert.ok(LOCK.rt.includes("entity_ar") && LOCK.tend.includes(11));
  /* the browser (data/opps.js) with a member's copy: the same keys, the same values; a visitor's browser gets nothing */
  const run = (member, d) => {
    const store = {}, box = { MIG: {}, MIGTEND: JSON.parse(JSON.stringify(pub)), REAL: { tenders: JSON.parse(JSON.stringify(rp)), news: JSON.parse(JSON.stringify(np)) },
      MIGPLAN: { key: member ? "basic" : "visitor", can: () => member }, setTimeout: () => {}, document: { createElement: () => ({}), head: { appendChild() {} } },
      localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } }, location: {} };
    box.window = box; if (member) { store["mig-tok"] = "v2.x"; store["mig-opps"] = JSON.stringify({ v: "1", plan: "basic", d }); }
    vm.createContext(box); vm.runInContext(fs.readFileSync(new URL("../../data/opps.js", import.meta.url), "utf8"), box);
    box.MIGOPP.merge("tend"); box.MIGOPP.merge("real");
    return box;
  };
  const m = run(true, { tend: det, rt: rd, nw: nd });
  /* a tender's source link stays with the team (owner 2026-12-17, functions/_lib/hide-source.js): the member gets everything else back */
  assert.deepEqual(m.MIGTEND, T.map(r => r.map((c, i) => (i === 11 ? "" : c)))); assert.deepEqual(m.REAL.tenders, [{ ...R[0], source_url: "" }]); assert.deepEqual(m.REAL.news, N);
  assert.equal(m.MIGOPP.full("tenders"), true);
  const v = run(false, { tend: det });
  assert.deepEqual(v.MIGTEND, pub); assert.equal(v.MIGOPP.full("tenders"), false);
  /* an older copy whose title no longer matches is never put on the item */
  const stale = run(true, { tend: { "OFF:1": { ...det["OFF:1"], _t: "عنوان قديم" } } });
  assert.equal(stale.MIGTEND[0][4], "");
});

test("split: a notice without a publish date (an official dashboard that publishes none) keeps none: null in the teaser, never a date", () => {
  const R = [{ ref: "D-1", kind: "gov", title_ar: "بطاريات", entity_ar: "جهة حكومية", publish_date: null, closing_date: "2099-12-09",
    source_url: "https://etendering.tenderboard.gov.om/product/publicDash?viewFlag=NewTenders", detail_url: "", via: "dashboard" }];
  const [rp, rd] = split("rt", JSON.parse(JSON.stringify(R)));
  assert.equal(rp[0].publish_date, null); assert.equal(rp[0].closing_date, "2099-12-09");
  assert.equal(rp[0].entity_ar, ""); assert.equal(rp[0].source_url, "");
  assert.equal("publish_date" in Object.values(rd)[0], false);
});

test("/api/opps?k=web: a member's plan gets the summary of the opportunities found outside (functions/_lib/webopps.js); a visitor never", async () => {
  const { forgetWebOpps } = await import("../_lib/webopps.js");
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    forgetWebOpps();
    await env.DB.prepare("INSERT INTO web_opps (id, kind, tkey, title, place, market, deadline, url, host, about, created_at, created_day) VALUES ('wabc', 'tenders', 'x', 'توريد ألمنيوم لمدرسة', 'قطر', 'ae', '2099-12-01', 'https://esupply.dubai.gov.ae/t/1', 'esupply.dubai.gov.ae', 'ملخص', '2026-11-28T08:00:00Z', '2026-11-28')").run();
    await env.DB.prepare("INSERT INTO web_opps (id, kind, tkey, title, place, market, deadline, url, host, about, created_at, created_day) VALUES ('wken', 'tenders', 'y', 'Kenya tender', 'كينيا', 'ke', '2099-12-01', 'https://ppra.go.ke/t/2', 'ppra.go.ke', '', '2026-11-28T08:00:00Z', '2026-11-28')").run();
    assert.equal((await handleOpps(rq("/api/opps?k=web"), env)).status, 401);
    const t = await signIn(env, n, "basic-web@example.qa", "basic");
    const r = await handleOpps(rq("/api/opps?k=web", { token: t }), env);
    assert.equal(r.status, 200);
    const j = await r.json();
    /* the summary reaches the member; the notice link and the source site stay with the team (owner 2026-12-17) */
    assert.equal(j.d.web.wabc.url, undefined); assert.equal(j.d.web.wabc.entity, undefined);
    assert.equal(j.d.web.wken, undefined, "Africa is not in the Basic plan");
  } finally { n.restore(); }
});

test("split: a project's official contacts (column 17) are members only: the teaser carries [], the patch puts them back", () => {
  const C = [{ role: "owner", name_ar: "هيئة الأشغال العامة (أشغال)", name_en: "Public Works Authority (Ashghal)", tel: "188", email: "customerservice@ashghal.gov.qa",
    website: "https://www.ashghal.gov.qa", sources: ["https://www.ashghal.gov.qa/en/Pages/ContactUs.aspx"], checked: "2026-12-05" }];
  const P = [["r900", "مشروع", "الدوحة", "الدوحة", "صحي", 3, 100, "أشغال", "لم يُعلن", "لم يُعلن", "", "", 0, [], [["2026-12-01", "نص"]], "https://www.ashghal.gov.qa/x", "img/x.jpg", C]];
  const [pp, pd] = split("pr", JSON.parse(JSON.stringify(P)));
  assert.ok(LOCK.pr.includes(17));
  assert.deepEqual(pp[0][17], []); assert.equal(pp[0][7], ""); assert.equal(pp[0][16], "img/x.jpg");
  assert.deepEqual(pd.r900[17], C);
  assert.doesNotMatch(JSON.stringify(pp), /ashghal\.gov\.qa\/en|customerservice|"188"/);
});
