// node --test functions/_tests/*.test.mjs — the follow-up of buyer requests (owner 2026-11-29 «مفيش ولا طلب اترد عليه في اي منصة من اسبوع»):
// the maker of a named product first, the directory teaser ~10 minutes later at official addresses only, the buyer of an unmatched request
// gets the closest directory profiles + the tracking link once, the team gets who was notified / who has no address, one reminder at 48 h
// (never to a member or a stopped address), a company that registers later gets the open request, the last 7 days are caught up once.
// D1 = node:sqlite with every schema/*.sql; fetch is mocked (never a real e-mail).
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { activatePlan } from "../_lib/auth.js";
import { setIndex } from "../_lib/lookup.js";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { handleMail } from "../_lib/mail-api.js";
import { closingDate } from "../_lib/rfq-route.js";
import { followUpRun, followupTick, closestFactories, makerUrls, FOLLOW } from "../_lib/rfq-followup.js";
import { onRequest as gate } from "../_middleware.js";
import { stopUrl } from "../_lib/mail-center.js";

const INDEX = {
  factories: [
    { id: "0", name: "مصنع الألمنيوم الحديث", sector: "المعادن", place: "دبي", products: "أبواب ونوافذ", kind: "member", url: "/company.html#0" },
    { id: "1", name: "مصنع الأغذية الذهبية", sector: "الصناعات الغذائية", place: "دبي", products: "عصائر", kind: "member", url: "/company.html#1" },
    { id: "x0", name: "مصنع الخليج للألمنيوم", en: "Gulf Aluminium Factory", sector: "المعادن", place: "الشارقة", products: "مقاطع ألمنيوم، نوافذ", kind: "public_source", url: "/company.html#x-gulf-aluminium" },
    { id: "x1", name: "الواحة للألمنيوم", en: "Oasis Aluminium", sector: "المعادن", place: "عجمان", products: "ألمنيوم", kind: "public_source", url: "/company.html#x-oasis-aluminium" },
    { id: "x2", name: "مصنع بلا صفحة", en: "No Page", sector: "المعادن", products: "ألمنيوم", kind: "public_source", url: "/factories.html" },
  ],
  products: [{ id: "p0", name: "باب ألمنيوم حراري موديل T-40", about: "", cat: "steel", url: "/market.html", maker: "/company.html#0" }],
  tenders: [], rfqs: [], projects: [], news: [], zones: [],
};
setIndex(INDEX);
const DIR = [
  { name: "Gulf Aluminium Factory", name_ar: "مصنع الخليج للألمنيوم", email: "info@gulf-alu.ae", website: "gulf-alu.ae", source_url: "https://www.gulf-alu.ae/contact", sector: "المعادن", products: "مقاطع ألمنيوم، نوافذ", municipality: "SHJ" },
  { name: "Oasis Aluminium", email: "sales@oasis-alu.com", website: "oasis-alu.com", source_url: "https://oasis-alu.com/about", sector: "المعادن", products: "ألمنيوم", municipality: "AJM" },
  { name: "Person", email: "ahmed.k@person-alu.ae", website: "person-alu.ae", source_url: "https://person-alu.ae/", products: "ألمنيوم" },   // a person's address: never
  { name: "Free", email: "info@gmail.com", website: "gmail.com", source_url: "https://gmail.com/", products: "ألمنيوم" },             // free mail: never
];
const MIN = 60e3, HOUR = 3600e3;
function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; }, to(a) { return mail.filter(m => m.to[0] === a); } };
}
const rq = (path, body) => new Request(ORIGIN + path, { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.9", "Content-Type": "application/json" }, body: JSON.stringify(body) });
async function rfq(env, fields, lang = "ar") {
  const bg = [];
  const r = await inquiries({ request: rq("/api/inquiries", { kind: "rfq", lang, fields, idem: "idem-" + Math.random().toString(36).slice(2, 12) + "xxxxxxxx" }), env, waitUntil: p => bg.push(p) });
  const j = await r.json(); await Promise.all(bg); return j;
}
const run = (env, at) => followUpRun(env, at, { contacts: DIR }).then(r => r.body);
const BUYER = { name: "سالم", email: "buyer@buyer-co.ae", phone: "+971 50 123 4567", company: "شركة المشتري", product: "باب ألمنيوم حراري موديل T-40", quantity: "300 قطعة",
  city: "دبي", sector: "المعادن", deadline: "خلال أسبوعين", message: "مقاطع ألمنيوم للنوافذ أيضاً، للتواصل 0501234567" };
const teasersTo = (n, a) => n.to(a).filter(m => /^طلب عرض سعر جديد في قطاعكم/.test(m.subject));

test("the closing date of «خلال أسبوع / أسبوعين / شهر» is counted from the day the request was sent", () => {
  assert.equal(closingDate("2099-12-15", "2026-11-29T08:00:00Z"), "2099-12-15");
  assert.equal(closingDate("خلال أسبوع", "2026-11-29T08:00:00Z"), "2026-12-06");
  assert.equal(closingDate("خلال أسبوعين", "2026-11-29T08:00:00Z"), "2026-12-13");
  assert.equal(closingDate("Within a month", "2026-11-29T08:00:00Z"), "2026-12-29");
  assert.equal(closingDate("", "2026-11-29T08:00:00Z"), "");
});

test("the maker of a named product (or of a market basket's product) comes first; only public profile pages", () => {
  assert.deepEqual(makerUrls(INDEX, { product: "باب ألمنيوم حراري موديل T-40" }), ["/company.html#0"]);
  assert.deepEqual(makerUrls(INDEX, { product: "باب", message: "1. شيء — البائع: مصنع (company.html#1)" }), ["/company.html#1"]);
  const c = closestFactories(INDEX, { product: "باب ألمنيوم حراري موديل T-40", sector: "المعادن" });
  assert.equal(c[0].path, "/company.html#0"); assert.equal(c[0].maker, true);
  assert.ok(c.some(x => x.path === "/company.html#x-gulf-aluminium"));
  assert.ok(!c.some(x => x.path === "/company.html#1"), "a food company does not match aluminium");
  assert.ok(!c.some(x => /factories\.html/.test(x.url)), "a row without its own page is never listed");
  assert.ok(c.every(x => x.url.startsWith("https://madeinqatargate.pages.dev/company.html#")));
});

test("an unmatched request: teasers ~10 minutes later at official addresses, the buyer's closest companies once, the team's list, one reminder at 48 h", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    const a = await rfq(env, BUYER);
    assert.match(a.ref, /^MQA-\d{4}-\d{6}$/);
    /* at once: the buyer's confirmation and the team's copy only */
    assert.equal(n.mail.length, 2);
    assert.equal((await run(env, Date.now() + 5 * MIN)).requests, 0, "nothing before 10 minutes");
    assert.equal(n.mail.length, 2);
    const r = await run(env, Date.now() + 15 * MIN);
    assert.equal(r.requests, 1); assert.equal(r.invited, 2); assert.equal(r.buyers, 1); assert.equal(r.teams, 1);
    const g = teasersTo(n, "info@gulf-alu.ae"), o = teasersTo(n, "sales@oasis-alu.com");
    assert.equal(g.length, 1); assert.equal(o.length, 1);
    assert.equal(n.to("ahmed.k@person-alu.ae").length + n.to("info@gmail.com").length, 0, "never a person's address or free mail");
    /* owner 2026-11-29: the invitation shows the product with its quantity; never the buyer, his notes, a contact or the reference */
    assert.match(g[0].text, /1\. باب ألمنيوم حراري موديل T-40 — الكمية: 300 قطعة/); assert.match(g[0].text, /يرجى التسجيل في المنصة:\nhttps:\/\/madeinqatargate\.pages\.dev\/register\.html#basic/);
    for (const x of [/سالم/, /شركة المشتري/, /buyer@/, /0501234567/, /للنوافذ أيضاً/, new RegExp(a.ref)]) assert.doesNotMatch(g[0].text + g[0].html + g[0].subject, x);
    assert.match(g[0].text, /register\.html#basic/); assert.match(g[0].text, /خلال يوم عمل واحد/); assert.match(g[0].text, /آخر موعد: \d{4}-\d{2}-\d{2}/);
    assert.match(g[0].headers["List-Unsubscribe"], /t=teaser/);
    /* the buyer: ONE e-mail, Arabic first, the closest profiles (the maker first), the count, the tracking link, no contact */
    const b = n.to("buyer@buyer-co.ae").filter(m => /شركات قريبة من طلبكم/.test(m.subject));
    assert.equal(b.length, 1);
    const list = b[0].text.split("\n\n—\n\n")[0].split("\n").filter(l => l.startsWith("•"));
    assert.ok(list.length >= 2 && list.length <= 5);
    assert.match(list[0], /مصنع الألمنيوم الحديث.*company\.html#0/, "the product's maker first");
    assert.ok(!/@/.test(list.join(" ")), "no contact in the list");
    assert.match(b[0].text, /إلى شركتين/); assert.match(b[0].text, new RegExp("track\\.html#" + a.ref));
    assert.match(b[0].text, /حتى \d{4}-\d{2}-\d{2}/);
    assert.ok(b[0].text.indexOf("مرحباً") < b[0].text.indexOf("Hello"), "the buyer's language first");
    assert.equal(b[0].reply_to, "info@madeinqatar.qa");
    /* the team: who was notified, who has no usable address (the maker), the buyer's e-mail */
    const t = n.to("info@madeinqatar.qa").filter(m => /^\[متابعة طلب\]/.test(m.subject));
    assert.equal(t.length, 1);
    assert.match(t[0].text, /info@gulf-alu\.ae/); assert.match(t[0].text, /sales@oasis-alu\.com/);
    assert.match(t[0].text, /مصنع الألمنيوم الحديث — https:\/\/madeinqatargate\.pages\.dev\/company\.html#0 \(صاحب المنتج المطلوب/);
    assert.match(t[0].text, /المشتري وصله بريد بأقرب الشركات/);
    /* never twice */
    const before = n.mail.length;
    assert.equal((await run(env, Date.now() + 30 * MIN)).requests, 0);
    assert.equal(n.mail.length, before);
    /* 49 h later: one reminder to each address, then never again */
    let x = await run(env, Date.now() + 49 * HOUR);
    assert.equal(x.reminders.sent, 2);
    const rem = n.to("info@gulf-alu.ae").filter(m => /^تذكير: /.test(m.subject));
    assert.equal(rem.length, 1); assert.match(rem[0].text, /ما زال مفتوحاً/); assert.match(rem[0].text, /still open/); assert.doesNotMatch(rem[0].text + rem[0].html, /سالم|شركة المشتري|buyer@|0501234567/);
    assert.match(rem[0].text, /الكمية: 300 قطعة/); assert.match(rem[0].text, /يرجى التسجيل في المنصة:\nhttps:\/\/madeinqatargate\.pages\.dev\/register\.html#basic/);   // the reminder shows what the invitation showed
    x = await run(env, Date.now() + 52 * HOUR);
    assert.equal(x.reminders.sent, 0);
    assert.equal(n.to("info@gulf-alu.ae").filter(m => /^تذكير: /.test(m.subject)).length, 1);
  } finally { n.restore(); }
});

test("the reminder never goes to an address that became a member or pressed «إيقاف», nor after the request was answered or closed", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    const a = await rfq(env, BUYER);
    await run(env, Date.now() + 15 * MIN);
    assert.equal(teasersTo(n, "info@gulf-alu.ae").length, 1);
    assert.equal((await activatePlan(env, "info@gulf-alu.ae", "basic", "2099-01-01T00:00:00Z")).ok, true);    // Gulf registered
    const u = new URL(await stopUrl(env, "teaser", "sales@oasis-alu.com"));                               // Oasis stopped the notices
    assert.equal((await handleMail(new Request(ORIGIN + u.pathname + u.search), env)).status, 200);
    const x = await run(env, Date.now() + 49 * HOUR);
    assert.equal(x.reminders.sent, 0);
    assert.equal(n.mail.filter(m => /^تذكير: /.test(m.subject)).length, 0);
    /* an answered request: no reminder */
    const env2 = envOf({ RESEND_API_KEY: "re_test_dummy" });
    const b = await rfq(env2, BUYER);
    await run(env2, Date.now() + 15 * MIN);
    await env2.DB.prepare("INSERT INTO rfq_replies (id, inquiry_ref, member_id, message, status, created_at) VALUES ('r1', ?, 'm1', 'نقدر نورّد', 'sent', ?)").bind(b.ref, new Date().toISOString()).run();
    const before = n.mail.length;
    assert.equal((await run(env2, Date.now() + 49 * HOUR)).reminders.sent, 0);
    assert.equal(n.mail.length, before);
    /* past its closing date («خلال أسبوع»): no reminder either */
    const env3 = envOf({ RESEND_API_KEY: "re_test_dummy" });
    await rfq(env3, { ...BUYER, deadline: "2026-01-01" });
    const r3 = await run(env3, Date.now() + 15 * MIN);
    assert.equal(r3.requests, 0); assert.equal(r3.closed, 1);
    void a;
  } finally { n.restore(); }
});

test("an English buyer gets the list in English first; a request a registered member got in full gets no list", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await rfq(env, { ...BUYER, email: "amel@buyer.dz", name: "Amel", product: "Aluminium window profiles", sector: "المعادن", deadline: "Within a month" }, "en");
    await run(env, Date.now() + 15 * MIN);
    const b = n.to("amel@buyer.dz").filter(m => /Companies close to your request/.test(m.subject));
    assert.equal(b.length, 1);
    assert.ok(b[0].text.indexOf("Hello") < b[0].text.indexOf("مرحباً"), "English first");
    assert.match(b[0].text, /Gulf Aluminium Factory/); assert.match(b[0].text, /track\.html#MQA-/);
    /* a basic member matches: the full request at once, no «closest companies» e-mail to the buyer */
    const env2 = envOf({ RESEND_API_KEY: "re_test_dummy" });
    await env2.DB.prepare("INSERT INTO inquiries (id, ref, kind, name, company, email, email_key, municipality, plan, payload_json, created_at, updated_at) VALUES ('s1', 'MQA-2026-900001', 'signup', 'أحمد', 'مصنع العضو', 'm@member-alu.ae', 'm@member-alu.ae', 'DXB', 'basic', ?, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')")
      .bind(JSON.stringify({ products: "مقاطع ألمنيوم، نوافذ ألمنيوم", activity: "ألمنيوم", municipality: "DXB", categories: ["steel"], company: "مصنع العضو" })).run();
    assert.equal((await activatePlan(env2, "m@member-alu.ae", "basic", "2099-01-01T00:00:00Z")).ok, true);
    await rfq(env2, { ...BUYER, email: "b2@buyer.ae" });
    assert.equal(n.to("m@member-alu.ae").filter(m => /يطابق نشاطكم/.test(m.subject)).length, 1, "the member got it in full at once");
    await run(env2, Date.now() + 15 * MIN);
    assert.equal(n.to("b2@buyer.ae").filter(m => /شركات قريبة/.test(m.subject)).length, 0);
    assert.equal(teasersTo(n, "info@gulf-alu.ae").length, 2, "the directory is still notified (one per request)");
  } finally { n.restore(); }
});

test("a company that registers while a request is open gets it in full on the next run (as the buyer's e-mail says)", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    const a = await rfq(env, BUYER);
    await run(env, Date.now() + 15 * MIN);
    await env.DB.prepare("INSERT INTO inquiries (id, ref, kind, name, company, email, email_key, municipality, plan, payload_json, created_at, updated_at) VALUES ('s2', 'MQA-2026-900002', 'signup', 'خالد', 'مصنع جديد', 'new@new-alu.ae', 'new@new-alu.ae', 'DXB', 'basic', ?, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')")
      .bind(JSON.stringify({ products: "أبواب ألمنيوم حرارية", activity: "ألمنيوم", municipality: "DXB", categories: ["steel"], company: "مصنع جديد" })).run();
    assert.equal((await activatePlan(env, "new@new-alu.ae", "basic", "2099-01-01T00:00:00Z")).ok, true);
    const r = await run(env, Date.now() + 30 * MIN);
    assert.equal(r.rerouted.sent, 1);
    const m = n.to("new@new-alu.ae").filter(x => /يطابق نشاطكم/.test(x.subject));
    assert.equal(m.length, 1); assert.match(m[0].text, new RegExp(a.ref)); assert.match(m[0].text, /الكمية: 300 قطعة/);
    await run(env, Date.now() + 45 * MIN);
    assert.equal(n.to("new@new-alu.ae").filter(x => /يطابق نشاطكم/.test(x.subject)).length, 1, "once");
  } finally { n.restore(); }
});

test("the catch-up: open, unanswered requests of the last 7 days are followed up once; older ones are left alone", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    const a = await rfq(env, { ...BUYER, deadline: "" }), b = await rfq(env, { ...BUYER, email: "old@buyer.ae", deadline: "" });
    const day = 864e5, when = ms => new Date(Date.now() - ms).toISOString();
    await env.DB.prepare("UPDATE inquiries SET created_at = ? WHERE ref = ?").bind(when(3 * day), a.ref).run();
    await env.DB.prepare("UPDATE inquiries SET created_at = ? WHERE ref = ?").bind(when(8 * day), b.ref).run();
    /* before this change the directory teaser went at once: the address already notified is not notified again */
    await env.DB.prepare("INSERT INTO rfq_routes (inquiry_ref, to_email, member_id, company, tier, day, status, created_at) VALUES (?, 'info@gulf-alu.ae', '', 'Gulf Aluminium Factory', 'teaser', '2026-11-26', 'sent', ?)").bind(a.ref, when(3 * day)).run();
    const r = await run(env, Date.now());
    assert.equal(r.requests, 1);
    assert.equal(teasersTo(n, "info@gulf-alu.ae").length, 0, "already notified before");
    assert.equal(teasersTo(n, "sales@oasis-alu.com").length, 1);
    assert.equal(n.to("buyer@buyer-co.ae").filter(m => /شركات قريبة/.test(m.subject)).length, 1);
    assert.match(n.to("buyer@buyer-co.ae").filter(m => /شركات قريبة/.test(m.subject))[0].text, /إلى شركتين/);
    assert.equal(n.to("old@buyer.ae").filter(m => /شركات قريبة/.test(m.subject)).length, 0, "older than 7 days");
    await run(env, Date.now() + 15 * MIN);
    assert.equal(n.to("buyer@buyer-co.ae").filter(m => /شركات قريبة/.test(m.subject)).length, 1, "once");
    /* the old teaser (3 days ago) gets its one reminder */
    assert.equal(n.to("info@gulf-alu.ae").filter(m => /^تذكير: /.test(m.subject)).length, 1);
  } finally { n.restore(); }
});

test("fail soft: without the follow-up table or without the mail key nothing is sent; the daily cap holds the rest for tomorrow", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await rfq(env, BUYER);
    env.DB.db.exec("DROP TABLE rfq_followups");
    const before = n.mail.length;
    const r = await followUpRun(env, Date.now() + 15 * MIN, { contacts: DIR });
    assert.equal(r.status, 200); assert.equal(r.body.skipped, "store_off"); assert.equal(n.mail.length, before);
    assert.equal((await followUpRun(envOf(), Date.now())).body.skipped, "mail_off");
    assert.equal((await followUpRun({}, Date.now())).status, 503);
    /* the cap: 1 a day → one address today, the request waits (no buyer e-mail yet) */
    const env2 = envOf({ RESEND_API_KEY: "re_test_dummy", TEASER_DAILY_CAP: "1" });
    await rfq(env2, { ...BUYER, email: "cap@buyer.ae" });
    const c = await followUpRun(env2, Date.now() + 15 * MIN, { contacts: DIR });
    assert.equal(c.body.capped, true);
    assert.equal(n.mail.filter(m => /^طلب عرض سعر جديد في قطاعكم/.test(m.subject)).length, 1);
    assert.equal(n.to("cap@buyer.ae").filter(m => /شركات قريبة/.test(m.subject)).length, 0, "waits for the cap");
    /* the endpoint: POST only */
    assert.equal((await handleMail(new Request(ORIGIN + "/api/mail/followup-run"), env2)).status, 405);
    assert.equal((await handleMail(new Request(ORIGIN + "/api/mail/followup-run", { method: "POST" }), env2)).status, 200);
  } finally { n.restore(); }
});

test("the page gate's tick: a page answered starts ONE small run in the background (per isolate, and once per few minutes in all); never for /api/, without D1 or without the mail key; it never throws", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", RFQ_TEASER: "off" }), n = net();
  try {
    await rfq(env, BUYER);
    env.DB.db.prepare("UPDATE inquiries SET created_at = ?").run(new Date(Date.now() - 15 * MIN).toISOString());   // the request is 15 minutes old
    const near = () => n.to("buyer@buyer-co.ae").filter(m => /شركات قريبة من طلبكم/.test(m.subject)).length;
    assert.equal(near(), 0, "nothing yet: no cron ran");
    const waits = [], H = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0", "Accept-Language": "ar,en;q=0.8", "Sec-Fetch-Mode": "navigate", "CF-Connecting-IP": "203.0.113.40" };
    const page = () => new Response("<html></html>", { status: 200, headers: { "Content-Type": "text/html" } });
    const visit = (path, e = env, method = "GET") => gate({ request: new Request(ORIGIN + path, { method, headers: H }), env: e, next: async () => page(), waitUntil: p => waits.push(p) });
    /* who never starts it: an API call, a HEAD, a site without D1 or without the mail key, a caller without waitUntil */
    assert.equal((await visit("/api/mail/health")).status, 200);
    assert.equal((await visit("/", env, "HEAD")).status, 200);
    assert.equal((await visit("/", { RESEND_API_KEY: "re_test_dummy" })).status, 200);
    assert.equal((await visit("/", envOf())).status, 200);
    assert.equal((await gate({ request: new Request(ORIGIN + "/", { headers: H }), env, next: async () => page() })).status, 200);
    assert.equal(waits.length, 0);
    /* two pages → one tick; the page itself is answered as before */
    const a = await visit("/");
    assert.equal(a.status, 200); assert.equal(await a.text(), "<html></html>");
    assert.equal((await visit("/market.html")).status, 200);
    assert.equal(waits.length, 1, "once per few minutes per isolate");
    const done = await Promise.all(waits);
    assert.equal(done[0].ok, true); assert.equal(done[0].requests, 1); assert.equal(done[0].buyers, 1);
    assert.equal(near(), 1, "the tick did the follow-up that waited for a cron");
    /* another isolate inside the same window: the counter in D1 says no; after the window a tick runs again and repeats nothing */
    assert.equal(await followupTick(env, ORIGIN, Date.now()), null, "and once per few minutes in all");
    const later = await followupTick(env, ORIGIN, Date.now() + (FOLLOW.tickSec + 1) * 1000);
    assert.equal(later.ok, true); assert.equal(later.requests, 0); assert.equal(near(), 1, "once");
    /* never throws: no env, a D1 that fails, no follow-up table */
    assert.equal(await followupTick(null, ORIGIN), null);
    assert.equal(await followupTick({ RESEND_API_KEY: "re_test_dummy", DB: { prepare() { throw new Error("D1 is down"); } } }, ORIGIN), null);
    assert.equal(await followupTick(envOf(), ORIGIN), null, "no mail key: not even counted");
    const bare = envOf({ RESEND_API_KEY: "re_test_dummy" }); bare.DB.db.exec("DROP TABLE rfq_followups");
    assert.equal((await followupTick(bare, ORIGIN)).skipped, "store_off");
  } finally { n.restore(); }
});
