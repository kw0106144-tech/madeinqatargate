// The mail centre (owner decisions 2026-11-28): buyer requests routed to the matching companies (registered members get the full request,
// directory companies with an OFFICIAL company e-mail the teaser only), one per request per recipient, a working one-click stop link that
// blocks, the daily teaser cap; the 10:00 member report; the owner's daily report; the instant alerts to info@.
// D1 = node:sqlite with every schema/*.sql (applied twice: idempotent); fetch is mocked (never a real e-mail, never a provider).
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth, activatePlan } from "../_lib/auth.js";
import { setIndex } from "../_lib/lookup.js";
import { setOppsData } from "../_lib/opps.js";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { handleMail, handleAssist, handleMeRequests } from "../_lib/mail-api.js";
import { routeRequest, teaserTitle, matchScore, rfqText } from "../_lib/rfq-route.js";
import { officialEmail, directoryContacts, DIRECTORY_CONTACTS } from "../_lib/dir-contacts.js";
import { readFileSync } from "node:fs";
import { registerTrouble, stopUrl, qaDay } from "../_lib/mail-center.js";
import { memberDailyRun, setAwards } from "../_lib/member-daily.js";
import { dailyRun, dailyStop, stopSig as jassimStopSig } from "../_lib/jassim-daily.js";
import { ownerRun, setOwnerIndex } from "../_lib/owner-report.js";
import { toolSecret } from "../_lib/websearch.js";
import { NAMES as N } from "../_lib/names.js";

const INDEX = {
  tenders: [
    { id: "T1", title: "توريد مقاطع ألمنيوم للواجهات", buyer: "بلدية الدوحة", market: "qa", place: "الدوحة", sector: "المعادن", published: "2026-11-29", deadline: "2099-12-20", status: "open", url: "/tenders.html#t1" },
    { id: "T2", title: "توريد ألمنيوم لمشروع في كينيا", buyer: "وزارة كينية", market: "africa", place: "نيروبي", sector: "المعادن", deadline: "2099-12-20", status: "open", url: "/tenders.html#t2" },
    { id: "T3", title: "صيانة مكيفات", buyer: "جهة", market: "qa", place: "الدوحة", sector: "تكييف", deadline: "2099-12-20", status: "open", url: "/tenders.html#t3" },
  ],
  rfqs: [{ id: "Q1", title: "طلب سعر نوافذ ألمنيوم", about: "نوافذ ألمنيوم بمواصفات خاصة", place: "الريان", municipality: "الريان", sector: "المعادن", qty: "40 قطعة", posted: "2026-11-29", deadline: "2099-12-10", status: "open", url: "/rfqs.html#q1" }],
  projects: [{ id: "r1", name: "مجمع سكني", place: "الوكرة", type: "سكني", owner: "مطور عقاري", materials: "ألمنيوم وزجاج", url: "/project.html#r1" }],
  news: [{ title: "ترسية عقد توريد ألمنيوم", about: "تفاصيل الترسية", cat: "مشتريات", date: "2026-11-29" }, { title: "نمو صناعة الألمنيوم في قطر", about: "ملخص عام", cat: "صناعة", date: "2026-11-29" }],
  factories: [{ id: "x1", name: "مصنع قديم", sector: "المعادن", products: "ألمنيوم", place: "الدوحة" }], products: [], zones: [],
};
setIndex(INDEX); setOwnerIndex(INDEX);
setOppsData({ v: "t", built: "2026-11-29", d: { aw: { "2026-11-29|ترسية مشروع واجهات ألمنيوم لبرج في الدوحة": { winner_ar: "شركة الواجهات", awarding_entity_ar: "مطور البرج" } } } });
setAwards([{ key: "2026-11-29|ترسية مشروع واجهات ألمنيوم لبرج في الدوحة", title: "ترسية مشروع واجهات ألمنيوم لبرج في الدوحة", place: "الدوحة", date: "2026-11-29" }]);

const D10 = Date.UTC(2026, 10, 29, 7, 30), D23 = Date.UTC(2026, 10, 29, 20, 40); // 10:30 and 23:40 Qatar on 29 Nov 2026
const YEAR = "2099-01-01T00:00:00.000Z";
function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; }, to(a) { return mail.filter(m => m.to[0] === a); } };
}
const rq = (path, { method = "GET", token, ip = "203.0.113.7", body, headers = {} } = {}) => new Request(ORIGIN + path, { method,
  headers: { "CF-Connecting-IP": ip, ...(token ? { Authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
  body: body === undefined ? undefined : JSON.stringify(body) });
/* a registered member: his registration (products, municipality) and his plan in force */
async function member(env, email, plan, products, municipality = "DOH", company, cats = /عصائر|ألبان/.test(products) ? ["food"] : ["steel"]) {
  await env.DB.prepare("INSERT INTO inquiries (id, ref, kind, name, company, email, email_key, municipality, plan, payload_json, created_at, updated_at) VALUES (?, ?, 'signup', 'أحمد', ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind("s" + Math.random().toString(36).slice(2, 10), "MQA-2026-9" + String(Math.floor(Math.random() * 1e5)).padStart(5, "0"), company || "شركة " + email, email, email, municipality, plan,
      JSON.stringify({ products, activity: products, municipality, categories: cats, company: company || "شركة " + email }), "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z").run();
  assert.equal((await activatePlan(env, email, plan, YEAR)).ok, true);
  await env.DB.prepare("UPDATE members SET company = ?, name = ? WHERE email = ?").bind(company || "شركة " + email, "أحمد علي", email).run();
}
async function signIn(env, n, email) {
  await handleAuth(rq("/api/auth/request", { method: "POST", body: { email, lang: "ar" } }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  const v = await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email, code } }), env)).json();
  assert.ok(v.token, "signed in"); return v.token;
}
/* a buyer's request through the real endpoint; the background work (mails, routing, alerts) is awaited */
async function rfq(env, fields, kind = "rfq") {
  const bg = [];
  const r = await inquiries({ request: rq("/api/inquiries", { method: "POST", body: { kind, lang: "ar", fields, idem: "idem-" + Math.random().toString(36).slice(2, 12) + "xxxxxxxx" } }), env, waitUntil: p => bg.push(p) });
  const j = await r.json(); await Promise.all(bg); return j;
}
const BUYER = { name: "سالم المشتري", email: "buyer@buyer-co.qa", phone: "+974 5512 3456", company: "شركة المشتري للتجارة", product: "توريد 500 قطعة مقاطع ألمنيوم للنوافذ",
  quantity: "500 قطعة", city: "الدوحة", sector: "المعادن", deadline: "2099-12-15", message: "نحتاج مقاطع ألمنيوم مطلية بودرة، للتواصل 0501234567 أو buyer@buyer-co.qa" };
const DIR = [
  { name: "مصنع الخليج للألمنيوم", email: "info@gulf-alu.qa", website: "gulf-alu.qa", source_url: "https://www.gulf-alu.qa/contact", sector: "المعادن", products: "مقاطع ألمنيوم، نوافذ", municipality: "RAY" },
  { name: "مصنع الواحة للألمنيوم", email: "sales@oasis-alu.com", website: "www.oasis-alu.com", source_url: "https://oasis-alu.com/about", sector: "المعادن", products: "ألمنيوم", municipality: "KHO" },
  { name: "شخص", email: "ahmed.k@person-alu.qa", website: "person-alu.qa", source_url: "https://person-alu.qa/", products: "ألمنيوم" },   // a person's address: never
  { name: "بريد مجاني", email: "info@gmail.com", website: "gmail.com", source_url: "https://gmail.com/", products: "ألمنيوم" },          // free mail: never
  { name: "مصنع الأغذية", email: "info@food.qa", website: "food.qa", source_url: "https://food.qa/contact", products: "عصائر، ألبان" },     // does not match
];

test("only an official generic company address on the company's own domain can receive a teaser", () => {
  assert.equal(officialEmail(DIR[0]), "info@gulf-alu.qa");
  assert.equal(officialEmail(DIR[1]), "sales@oasis-alu.com");
  assert.equal(officialEmail(DIR[2]), "");
  assert.equal(officialEmail(DIR[3]), "");
  assert.equal(officialEmail({ email: "info@other.qa", website: "gulf-alu.qa", source_url: "https://gulf-alu.qa/" }), "");   // not its own domain
  assert.equal(officialEmail({ email: "info@gulf-alu.qa", website: "gulf-alu.qa", source_url: "http://gulf-alu.qa/" }), "");  // the source must be https
  assert.equal(directoryContacts(DIR).length, 3);
});

test("the shipped list is generated from the directory data: each entry is that company's own published official mailbox", () => {
  const s = readFileSync(new URL("../../data/factories.js", import.meta.url), "utf8");
  const rows = JSON.parse(s.slice(s.indexOf("window.MIGFAC=") + 14, s.lastIndexOf(";"))).filter(Boolean);
  const by = new Map(rows.filter(f => f.official_email).map(f => [f.official_email.toLowerCase(), f]));
  assert.ok(DIRECTORY_CONTACTS.length > 0);
  assert.equal(directoryContacts().length, DIRECTORY_CONTACTS.length, "every shipped address passes officialEmail()");
  for (const x of DIRECTORY_CONTACTS) {
    const f = by.get(x.email);
    assert.ok(f, x.email + " is the official_email of a directory row (python3 -I tools/dir_contacts.py writes this list)");
    assert.equal(x.name, f.name_en); assert.equal(x.source_url, f.official_email_src); assert.equal(x.municipality, f.region_code);
  }
});

test("the teaser title keeps no number, contact or link; matching is by the product / sector words", () => {
  assert.equal(teaserTitle("توريد 500 طن حديد تسليح 12 مم"), "توريد حديد تسليح");
  assert.doesNotMatch(teaserTitle("Supply 1,000 PVC pipes, call 0501234567 or a@b.qa http://x.qa"), /\d|@|http/);
  const rt = rfqText({ product: "مقاطع ألمنيوم", sector: "المعادن", message: "", city: "الدوحة" });
  assert.ok(matchScore(["ألمنيوم"], [], "DOH", rt) >= 3);
  assert.equal(matchScore(["عصائر"], [], "DOH", rt), 0);
});

test("a buyer request: matching members get the FULL request, the company-data plan and directory companies the teaser only; never twice", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await member(env, "basic@alu-member.qa", "basic", "مقاطع ألمنيوم، نوافذ ألمنيوم");
    await member(env, "premium@alu-two.qa", "premium", "ألمنيوم");
    await member(env, "profile@alu-three.qa", "profile", "ألمنيوم");
    await member(env, "food@food-member.qa", "basic", "عصائر، ألبان");              // does not match: nothing
    await member(env, "old@alu-old.qa", "basic", "ألمنيوم");
    await env.DB.prepare("UPDATE members SET plan_until = '2020-01-01T00:00:00Z' WHERE email = 'old@alu-old.qa'").run(); // expired: nothing
    const a = await rfq(env, BUYER);
    assert.match(a.ref, /^MQA-\d{4}-\d{6}$/);
    const ref = a.ref;
    /* before the routing, the buyer's confirmation and the team's copy went as before */
    assert.equal(n.to("buyer@buyer-co.qa").length, 1); assert.equal(n.to("info@madeinqatar.qa").length, 1);
    const full = n.to("basic@alu-member.qa")[0], prem = n.to("premium@alu-two.qa")[0], prof = n.to("profile@alu-three.qa")[0];
    for (const m of [full, prem]) {
      assert.ok(m, "full request sent");
      assert.match(m.text, new RegExp(ref)); assert.match(m.text, /الكمية: 500 قطعة/); assert.match(m.text, /مطلية بودرة/); assert.match(m.text, /شركة المشتري للتجارة/);
      assert.match(m.text, /خلال يوم عمل واحد/); assert.match(m.text, /within one business day/); assert.match(m.text, /dashboard\.html#myrfq/);
      assert.doesNotMatch(m.text, /buyer@buyer-co\.qa|0501234567|123 4567|سالم/);     // the buyer's contact and name stay with the platform
      assert.match(m.headers["List-Unsubscribe"], /^<https:\/\/madeinqatargate\.pages\.dev\/api\/mail\/stop\?t=requests&e=[\w-]+&k=\w{24}>$/);
      assert.equal(m.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
      assert.match(m.text, /api\/mail\/stop\?t=requests/); assert.match(m.html, /api\/mail\/stop\?t=requests/);
    }
    assert.ok(n.mail.indexOf(prem) < n.mail.indexOf(full), "the higher plan first");
    /* the company-data plan gets the teaser: the product with its quantity (owner 2026-11-29), never the buyer, his notes or a contact */
    assert.ok(prof, "the company-data plan gets the teaser"); assert.match(prof.text, /الكمية: 500 قطعة/); assert.doesNotMatch(prof.text + prof.html, /مطلية|شركة المشتري|سالم|buyer@|0501234567|123 4567/);
    assert.match(prof.text, /ترقية باقتكم إلى الباقة الأساسية فأعلى:\nhttps:\/\/madeinqatargate\.pages\.dev\/register\.html#basic/); assert.match(prof.text, /please upgrade to the Basic plan or above/);
    assert.equal(n.to("food@food-member.qa").length, 0); assert.equal(n.to("old@alu-old.qa").length, 0);
    /* the directory's teasers wait for the follow-up (~10 minutes, rfq-followup.js): none went with the members' routing */
    assert.equal(n.mail.filter(m => /^طلب عرض سعر جديد في قطاعكم/.test(m.subject) && !/alu-three/.test(m.to[0])).length, 0);
    /* nobody twice: routing the same request again sends nothing */
    const before = n.mail.length, again = await routeRequest(env, ref, { directory: false });
    assert.equal(n.mail.length, before); assert.ok(again.already >= 3);
    /* the member's dashboard: the full request; his answer reaches the buyer through the platform — the buyer's reply goes to the
       platform's team mailbox, never to the supplier's own (owner 2026-11-29) */
    const tb = await signIn(env, n, "basic@alu-member.qa");
    const list = await (await handleMeRequests(rq("/api/me/requests", { token: tb }), env)).json();
    assert.equal(list.requests.length, 1); assert.equal(list.requests[0].ref, ref); assert.equal(list.requests[0].quantity, "500 قطعة");
    assert.doesNotMatch(JSON.stringify(list), /buyer@buyer-co\.qa|0501234567/);
    const rep = await handleMeRequests(rq("/api/me/requests/reply", { method: "POST", token: tb, body: { ref, message: "نقدر نورّد خلال أسبوعين، السعر حسب المواصفات." } }), env);
    assert.equal(rep.status, 200);
    const toBuyer = n.to("buyer@buyer-co.qa").pop();
    assert.match(toBuyer.text, /نقدر نورّد خلال أسبوعين/); assert.equal(toBuyer.reply_to, "inbox@reply.madeinqatar.qa"); assert.match(toBuyer.subject, /\[ref:[a-z0-9]{37}\]$/);
    assert.doesNotMatch(JSON.stringify(toBuyer), /basic@alu-member\.qa|alu-member/, "the supplier's mailbox is nowhere in the buyer's e-mail (not even inside a company name)");
    assert.doesNotMatch(toBuyer.text, /اضغط «رد»|press «Reply»/);
    assert.match(toBuyer.text, /للتعامل المباشر مع المورّدين، واستلام عروض أسعار أكثر، ومتابعة المناقصات، يرجى التسجيل في المنصة:\nhttps:\/\/madeinqatargate\.pages\.dev\/register\.html/);
    assert.match(toBuyer.text, /For direct dealing with suppliers, more quotes and following tenders, please register on the platform:\nhttps:\/\/madeinqatargate\.pages\.dev\/register\.html/);
    const tp = await signIn(env, n, "profile@alu-three.qa");
    const pl = await (await handleMeRequests(rq("/api/me/requests", { token: tp }), env)).json();
    assert.equal(pl.requests[0].locked, true); assert.equal(pl.requests[0].quantity, undefined); assert.equal(pl.requests[0].from, undefined); assert.equal(pl.requests[0].details, undefined);
    assert.equal(pl.requests[0].items[0].qty, "500 قطعة"); assert.doesNotMatch(JSON.stringify(pl), /شركة المشتري|سالم|مطلية|buyer@|0501234567/);   // what the invitation shows, nothing more
    assert.equal((await handleMeRequests(rq("/api/me/requests/reply", { method: "POST", token: tp, body: { ref, message: "نقدر نورّد هذا المنتج بسرعة." } }), env)).status, 403);
    assert.equal((await handleMeRequests(rq("/api/me/requests"), env)).status, 401);
  } finally { n.restore(); }
});

test("directory companies: the teaser only, at their official address, one per request, a stop link that blocks, the daily cap, the switch", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    const a = await rfq(env, BUYER);
    await env.DB.prepare("DELETE FROM rfq_routes").run(); // route again with the test's directory list
    let r = await routeRequest(env, a.ref, { contacts: DIR });
    assert.equal(r.directory, 2);
    const t = n.to("info@gulf-alu.qa")[0];
    assert.ok(t); assert.equal(n.to("ahmed.k@person-alu.qa").length + n.to("info@gmail.com").length + n.to("info@food.qa").length, 0);
    assert.match(t.text, /الطلب: توريد قطعة مقاطع ألمنيوم للنوافذ|الطلب: توريد مقاطع ألمنيوم للنوافذ/); assert.match(t.text, /القطاع: المعادن/); assert.match(t.text, /البلدية: الدوحة/);
    assert.match(t.text, /آخر موعد: 2099-12-15/); assert.match(t.text, /register\.html#basic/); assert.match(t.text, /خلال يوم عمل واحد/); assert.match(t.text, /within one business day/);
    /* owner 2026-11-29: the invitation shows the product with its quantity, then the registration line; never the buyer, his notes or a contact */
    assert.match(t.text, /الأصناف المطلوبة \(1\):\n1\. .*مقاطع ألمنيوم للنوافذ — الكمية: 500 قطعة/); assert.match(t.text, /Requested items \(1\):\n1\. .* — Quantity: 500 قطعة/);
    assert.match(t.text, /للاطلاع على طلب عرض السعر كاملاً وإرسال عرضكم للمشتري يرجى التسجيل في المنصة:\nhttps:\/\/madeinqatargate\.pages\.dev\/register\.html#basic/);
    assert.match(t.text, /To see the full request for quotation and send your quote to the buyer, please register on the platform:\nhttps:\/\/madeinqatargate\.pages\.dev\/register\.html#basic/);
    for (const x of [/مطلية/, /شركة المشتري/, /سالم/, /buyer@/, /buyer-co/, /0501234567/, /123 4567/, new RegExp(a.ref)]) assert.doesNotMatch(t.text + t.html + t.subject, x);
    assert.match(t.headers["List-Unsubscribe"], /t=teaser/);
    /* one per request */
    r = await routeRequest(env, a.ref, { contacts: DIR }); assert.equal(r.directory, 0); assert.equal(n.to("info@gulf-alu.qa").length, 1);
    /* the stop link works (GET) and blocks the next request; a wrong signature does nothing */
    const url = new URL(await stopUrl(env, "teaser", "info@gulf-alu.qa"));
    assert.equal((await handleMail(new Request(ORIGIN + url.pathname + url.search.replace(/k=\w+/, "k=nope")), env)).status, 400);
    assert.equal((await handleMail(new Request(ORIGIN + url.pathname + url.search), env)).status, 200);
    const b = await rfq(env, { ...BUYER, product: "مقاطع ألمنيوم للأبواب" });
    await routeRequest(env, b.ref, { contacts: DIR });
    assert.equal(n.to("sales@oasis-alu.com").length, 1, "one teaser a day per address: the second request waits");
    await env.DB.prepare("DELETE FROM rfq_routes WHERE inquiry_ref = ?").bind(b.ref).run();
    await routeRequest(env, b.ref, { contacts: DIR, nowMs: Date.now() + 864e5 });
    assert.equal(n.to("info@gulf-alu.qa").length, 1, "a stopped address never gets another teaser");
    assert.equal(n.to("sales@oasis-alu.com").length, 2, "the next day it does");
    /* the daily cap */
    const env2 = envOf({ RESEND_API_KEY: "re_test_dummy", TEASER_DAILY_CAP: "1" });
    const c = await rfq(env2, BUYER); await env2.DB.prepare("DELETE FROM rfq_routes").run();
    r = await routeRequest(env2, c.ref, { contacts: DIR }); assert.equal(r.directory, 1); assert.equal(r.capped, 1);
    /* the switch */
    const env3 = envOf({ RESEND_API_KEY: "re_test_dummy", RFQ_TEASER: "off" });
    const d = await rfq(env3, BUYER); await env3.DB.prepare("DELETE FROM rfq_routes").run();
    r = await routeRequest(env3, d.ref, { contacts: DIR }); assert.equal(r.directory, 0);
    /* a registered member's company is never teased as a directory company */
    const env4 = envOf({ RESEND_API_KEY: "re_test_dummy" });
    await member(env4, "info@gulf-alu.qa", "basic", "مقاطع ألمنيوم");
    const e = await rfq(env4, BUYER); await env4.DB.prepare("DELETE FROM rfq_routes").run();
    const before = n.to("info@gulf-alu.qa").length;
    r = await routeRequest(env4, e.ref, { contacts: DIR });
    assert.equal(r.full, 1); assert.equal(n.to("info@gulf-alu.qa").length, before + 1); assert.match(n.to("info@gulf-alu.qa").pop().text, /الكمية: 500 قطعة/);
  } finally { n.restore(); }
});

test("a member who stops the request e-mails: no more of them, and an instant alert to info@ (company, e-mail, time)", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await member(env, "basic@alu-member.qa", "basic", "مقاطع ألمنيوم", "DOH", "مصنع الأعضاء للألمنيوم");
    const url = new URL(await stopUrl(env, "requests", "basic@alu-member.qa"));
    const res = await handleMail(new Request(ORIGIN + url.pathname + url.search, { method: "POST" }), env);   // a mail app's one-click
    assert.equal(res.status, 200); assert.match(await res.text(), /تم الإيقاف/);
    const al = n.to("info@madeinqatar.qa").pop();
    assert.match(al.subject, /عضو أوقف/); assert.match(al.text, /مصنع الأعضاء للألمنيوم/); assert.match(al.text, /basic@alu-member\.qa/); assert.match(al.text, /\(Qatar\)/);
    assert.match(al.text, /لم يُغلق أي حساب/);
    await handleMail(new Request(ORIGIN + url.pathname + url.search), env);
    assert.equal(n.to("info@madeinqatar.qa").length, 1, "one alert, however often the link is pressed");
    await rfq(env, BUYER);
    assert.equal(n.to("basic@alu-member.qa").length, 0);
    const m = await (await handleMe(env)).json();
    assert.equal(m.plan, "basic", "the account stays as it is");
  } finally { n.restore(); }
});
async function handleMe(env) { const r = await env.DB.prepare("SELECT plan FROM members WHERE email = 'basic@alu-member.qa'").first(); return new Response(JSON.stringify(r)); }

test("the 10:00 member report: matching new items by plan, the members-only details only for the plan, activity, nothing → no e-mail, once a day, stop", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", ASSETS: { fetch: async () => new Response("", { status: 404 }) } }), n = net();
  try {
    await member(env, "basic@alu-member.qa", "basic", "ألمنيوم");
    await member(env, "profile@alu-three.qa", "profile", "ألمنيوم");
    await member(env, "food@food-member.qa", "basic", "عصائر");
    await member(env, "stop@alu-stop.qa", "premium", "ألمنيوم");
    const su = new URL(await stopUrl(env, "daily", "stop@alu-stop.qa")); await handleMail(new Request(ORIGIN + su.pathname + su.search), env);
    const sent0 = n.mail.length;
    assert.equal((await memberDailyRun(env, ORIGIN, Date.UTC(2026, 10, 29, 5, 0))).body.skipped, "before_10am_qa");
    const r = await memberDailyRun(env, ORIGIN, D10);
    assert.equal(r.body.sent, 2); assert.equal(r.body.nothing_new, 1); assert.equal(r.body.stopped, 1);
    const b = n.to("basic@alu-member.qa").pop(), p = n.to("profile@alu-three.qa").pop();
    assert.equal(n.mail.length, sent0 + 2);
    assert.match(b.text, /توريد مقاطع ألمنيوم للواجهات — بلدية الدوحة/); assert.match(b.text, /طلب سعر نوافذ ألمنيوم/); assert.match(b.text, /مجمع سكني — مطور عقاري/);
    assert.match(b.text, /ترسية عقد توريد ألمنيوم/); assert.match(b.text, /ترسية مشروع واجهات ألمنيوم لبرج في الدوحة — الفائز: شركة الواجهات، الجهة: مطور البرج/);
    assert.doesNotMatch(b.text, /كينيا/, "an Africa tender is not in the Basic plan's markets"); assert.doesNotMatch(b.text, /صيانة مكيفات/);
    assert.match(b.headers["List-Unsubscribe"], /t=daily/); assert.match(b.text, /api\/mail\/stop\?t=daily/);
    /* the company-data plan: teasers, no members-only details, the upgrade link */
    assert.match(p.text, /توريد مقاطع ألمنيوم للواجهات/); assert.doesNotMatch(p.text, /بلدية الدوحة|مطور عقاري|شركة الواجهات/); assert.match(p.text, /🔒/); assert.match(p.text, /register\.html#basic/);
    /* once a day; the same items never again */
    assert.equal((await memberDailyRun(env, ORIGIN, D10 + 3600e3)).body.members, 0);
    const next = await memberDailyRun(env, ORIGIN, D10 + 864e5);
    assert.equal(next.body.sent, 0); assert.equal(next.body.nothing_new, 3);
    /* the member's own activity is reported: a request routed to him and waiting for his answer */
    await rfq(env, BUYER);
    const later = Date.parse(qaDay(Date.now() + 5 * 864e5) + "T07:30:00Z"); // 10:30 Qatar, five days on
    const act = await memberDailyRun(env, ORIGIN, later);
    assert.equal(act.body.sent, 1); assert.match(n.to("basic@alu-member.qa").pop().text, /طلبات تنتظر ردّكم: 1/);
    assert.equal((await handleMail(rq("/api/mail/daily-run"), env)).status, 405);
  } finally { n.restore(); }
});

test(("a partner member gets ONE daily e-mail: " + N.advisor.en + "'s 06:15 report with the PDF and the members' daily report inside it; each stop still stops its own part"), async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", ASSETS: { fetch: async () => new Response("", { status: 404 }) } }), n = net();
  try {
    await member(env, "partner@alu-partner.qa", "partner", "ألمنيوم");
    await member(env, "jassimstop@alu-partner2.qa", "strategic", "ألمنيوم");
    await member(env, "dailystop@alu-partner3.qa", "partner", "ألمنيوم");
    await member(env, "basic@alu-member.qa", "basic", "ألمنيوم");
    const idOf = async e => (await env.DB.prepare("SELECT id FROM members WHERE email = ?").bind(e).first()).id, s2 = await idOf("jassimstop@alu-partner2.qa");
    await dailyStop(env, new URL(ORIGIN + "/api/jassim/daily-stop?m=" + s2 + "&k=" + (await jassimStopSig(env, s2))));
    const su = new URL(await stopUrl(env, "daily", "dailystop@alu-partner3.qa")); await handleMail(new Request(ORIGIN + su.pathname + su.search), env);
    const sent0 = n.mail.length, D6 = Date.UTC(2026, 10, 29, 3, 30); // 06:30 Qatar
    const r = await dailyRun(env, ORIGIN, D6);
    assert.equal(r.body.sent, 2); assert.equal(r.body.with_daily, 1); assert.equal(r.body.stopped, 1);
    const r10 = await memberDailyRun(env, ORIGIN, D10);
    assert.equal(r10.body.sent, 2, ("the 10:00 run: the basic member and the partner who stopped " + N.advisor.en + "'s report only"));
    const day = n.mail.slice(sent0), of = a => day.filter(m => m.to[0] === a);
    /* the partner: exactly one e-mail that day, with everything and the PDF */
    assert.equal(of("partner@alu-partner.qa").length, 1, "one e-mail a day for a partner member");
    const p = of("partner@alu-partner.qa")[0];
    assert.equal(p.attachments.length, 1); assert.match(p.attachments[0].filename, /^Jassim-daily-report-2026-11-29\.pdf$/);
    assert.match(Buffer.from(p.attachments[0].content, "base64").toString("latin1"), /^%PDF-1\.7[\s\S]*%%EOF\n$/);
    assert.match(p.subject, /^جاسم: \d+ فرصة جديدة لك اليوم \+ تقريرك اليومي · 2026-11-29$/);
    assert.match(p.text, /توريد مقاطع ألمنيوم للواجهات — بلدية الدوحة/);                                         // Jassim's part
    assert.match(p.text, /ومن التقرير اليومي للأعضاء/);
    assert.match(p.text, /ترسية مشروع واجهات ألمنيوم لبرج في الدوحة — الفائز: شركة الواجهات، الجهة: مطور البرج/); // the members' report part (his plan's details)
    assert.equal(p.text.match(/توريد مقاطع ألمنيوم للواجهات/g).length, 2, "an item is listed once (in each language), never twice");
    assert.match(p.headers["List-Unsubscribe"], /api\/jassim\/daily-stop\?m=/); assert.match(p.text, /api\/jassim\/daily-stop\?m=/); assert.match(p.text, /api\/mail\/stop\?t=daily/);
    /* stopped Jassim's report: the 10:00 members' report as before (no PDF); stopped the members' report: Jassim's report alone */
    const s = of("jassimstop@alu-partner2.qa");
    assert.equal(s.length, 1); assert.match(s[0].subject, /^تقريركم اليومي/); assert.equal(s[0].attachments, undefined); assert.match(s[0].headers["List-Unsubscribe"], /t=daily/);
    const d = of("dailystop@alu-partner3.qa");
    assert.equal(d.length, 1); assert.equal(d[0].attachments.length, 1); assert.doesNotMatch(d[0].text, /ومن التقرير اليومي للأعضاء|t=daily|شركة الواجهات/);
    /* a non-partner member: unchanged, the 10:00 report only */
    assert.equal(of("basic@alu-member.qa").length, 1); assert.match(of("basic@alu-member.qa")[0].subject, /^تقريركم اليومي/);
    /* never twice a day, and the same items never again */
    assert.equal((await dailyRun(env, ORIGIN, D6 + 3600e3)).body.sent, 0);
    const next = await dailyRun(env, ORIGIN, D6 + 864e5);
    assert.equal(next.body.sent, 0); assert.equal(next.body.daily_only, 0); assert.equal(next.body.nothing_new, 2);
    assert.equal((await memberDailyRun(env, ORIGIN, D10 + 864e5)).body.sent, 0);
    assert.equal(n.mail.slice(sent0).filter(m => /alu-partner/.test(m.to[0])).length, 3);
  } finally { n.restore(); }
});

test("the owner's daily report: what was published today and every e-mail of the day (company, address, what), once a day", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", ASSETS: { fetch: async () => new Response("", { status: 404 }) } }), n = net();
  try {
    await member(env, "basic@alu-member.qa", "basic", "ألمنيوم", "DOH", "مصنع الأعضاء للألمنيوم");
    await memberDailyRun(env, ORIGIN, D10);
    await env.DB.prepare("UPDATE mail_log SET day = '2026-11-29'").run();
    assert.equal((await ownerRun(env, ORIGIN, D10)).body.skipped, "before_11pm_qa");
    const r = await ownerRun(env, ORIGIN, D23);
    assert.equal(r.body.sent, true); assert.equal(r.body.baseline, true);
    const o = n.to("info@madeinqatar.qa").pop();
    assert.match(o.subject, /تقرير المنصة اليومي 2026-11-29/);
    assert.match(o.text, /المناقصات \/ Tenders: 1\n  - توريد مقاطع ألمنيوم للواجهات/);   // dated today (the first report has no snapshot)
    assert.match(o.text, /طلبات عروض الأسعار \/ RFQs: 1/); assert.match(o.text, /الأخبار \/ News: 2/); assert.match(o.text, /ترسيات العقود \/ Contract awards: 1/);
    assert.match(o.text, /مصنع الأعضاء للألمنيوم · basic@alu-member\.qa · تقريركم اليومي/);
    assert.equal(o.attachments[0].filename, "emails-2026-11-29.csv");
    assert.match(Buffer.from(o.attachments[0].content, "base64").toString("utf8"), /basic@alu-member\.qa/);
    assert.equal((await ownerRun(env, ORIGIN, D23 + 600e3)).body.skipped, "already_sent");
    /* the next day: only what is new since the snapshot */
    INDEX.tenders.push({ id: "T9", title: "توريد زجاج جديد", buyer: "جهة", market: "qa", place: "الدوحة", deadline: "2099-12-20", status: "open", url: "/tenders.html#t9" });
    const r2 = await ownerRun(env, ORIGIN, D23 + 864e5);
    assert.equal(r2.body.baseline, false); assert.equal(r2.body.counts.tenders, 1); assert.equal(r2.body.counts.news, 0);
    assert.match(n.to("info@madeinqatar.qa").pop().text, /Tenders: 1\n  - توريد زجاج جديد/);
    INDEX.tenders.pop();
  } finally { n.restore(); }
});

test("«wanted to register but could not»: the assistants' tool and the site's form alert info@ at once, with what was said and the contact", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", ANAM_API_KEY: "anam_test_dummy" }), n = net();
  try {
    for (const s of ["حاولت أسجل بس ما قدرت أكمل التسجيل", "التسجيل ما يشتغل عندي", "عندي مشكلة في التسجيل", "I tried but couldn't register my company", "The registration form is not working"]) assert.equal(registerTrouble(s), true, s);
    for (const s of ["أبي أسجل شركتي", "كم سعر الباقة الأساسية؟", "I want to register"]) assert.equal(registerTrouble(s), false, s);
    const h = { "X-Maryam-Tool": await toolSecret(env) };
    const r = await (await handleAssist(rq("/api/assist/register-help", { method: "POST", headers: h, body: { what: "يقول حاول يسجل ثلاث مرات والصفحة تعلق عند رفع الرخصة", company: "مصنع النور", email: "owner@noor-factory.qa", phone: "+971 50 765 4321", persona: "maryam" } }), env)).json();
    assert.equal(r.ok, true); assert.match(r.text, /فريق المنصة/);
    const al = n.to("info@madeinqatar.qa").pop();
    assert.match(al.subject, /أراد التسجيل ولم يستطع/); assert.match(al.text, /الصفحة تعلق عند رفع الرخصة/); assert.match(al.text, /owner@noor-factory\.qa/); assert.match(al.text, /\+971 50 765 4321/);
    assert.match(al.text, /مريم \/ Maryam/); assert.doesNotMatch(al.text, /unverified/); assert.match(al.text, /\(Qatar\)/);
    await handleAssist(rq("/api/assist/register-help", { method: "POST", headers: h, body: { what: "يقول حاول يسجل ثلاث مرات والصفحة تعلق عند رفع الرخصة", email: "owner@noor-factory.qa" } }), env);
    assert.equal(n.to("info@madeinqatar.qa").length, 1, "the same words and contact: one alert");
    const bad = await (await handleAssist(rq("/api/assist/register-help", { method: "POST", body: { what: "" } }), env)).json();
    assert.equal(bad.ok, false); assert.equal(bad.code, "what_required");
    /* the site's contact form */
    await rfq(env, { name: "خالد", email: "k@khalid-co.qa", company: "شركة خالد", subject: "مشكلة", message: "حاولت أسجل الشركة من الموقع وما قدرت، الصفحة ترجع خطأ" }, "contact");
    const f = n.to("info@madeinqatar.qa").filter(m => /أراد التسجيل/.test(m.subject)).pop();
    assert.match(f.text, /الصفحة ترجع خطأ/); assert.match(f.text, /k@khalid-co\.qa/); assert.match(f.text, /MQA-\d{4}-\d{6}/);
    assert.equal((await handleAssist(rq("/api/assist/register-help"), env)).status, 405);
  } finally { n.restore(); }
});

test("health and every e-mail logged for the owner (a sign-in code is never written down)", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    const h = await (await handleMail(rq("/api/mail/health"), env)).json();
    assert.deepEqual(h, { ok: true, db: true, mail: true, teaser: true, teaser_cap: 100, inbox: true, inbox_today: {}, inbox_last: null, inbox_waiting: 0, relay: true, relay_email: true, relay_subaddress: false });
    await member(env, "basic@alu-member.qa", "basic", "ألمنيوم");
    await signIn(env, n, "basic@alu-member.qa");
    const rows = env.DB.rows("SELECT kind, to_email, what FROM mail_log");
    const code = rows.find(r => r.kind === "signin_code");
    assert.ok(code); assert.equal(code.what, "رمز الدخول / Sign-in code"); assert.doesNotMatch(JSON.stringify(rows), /\b\d{6}\b/);
  } finally { n.restore(); }
});
