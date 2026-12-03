// node --test functions/_tests/*.test.mjs — owner decisions 2026-11-29:
//   «اه امنع … [يوصل للمشتري] عرض السعر والمنتج فقط … يرجى التسجيل ويتبعتله صفحة التسجيل»: NO CONTACT DETAILS IN A SUPPLIER'S QUOTE.
//     A quote / written answer with a phone number, an e-mail address, a link, a social handle or «واتساب / اتصل / call + digits» is
//     refused whole (nothing stored, nothing sent); the buyer's e-mail and tracking page show only the product, the quote and the
//     supplier's company name; the buyer's reply goes to the platform's team mailbox, never to the supplier's own; one line invites the
//     buyer to register. The purchase order carries names only.
//   «هو بيشوف ان في عرض سعر بالكميه والمواصفات، وللاطلاع علي طلب عرض السعر وارسال عرضه للمشتري يرجي التسجيل»: THE INVITATION of an
//     unregistered factory shows the requested items with quantity, specifications and delivery time — never the buyer's name, company,
//     e-mail, phone, exact address, a price or his free notes; contacts inside the specifications are cut out.
// D1 = node:sqlite with every schema/*.sql; Resend is mocked (never real mail).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth, activatePlan } from "../_lib/auth.js";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { handleMeRequests } from "../_lib/mail-api.js";
import { handleMeOrders, trackSig, quoteFields, _resetOrdersOn } from "../_lib/orders.js";
import { contactIn, scrubContacts, scrubLines, contactInPrice, nameNoContact, CONTACT_MSG } from "../_lib/contacts.js";
import { teaserMessage, teaserItems, teaserItemsBlock, teaserText, requestFromRow, municipalityIn, routeRequest, TEASER, TEASER_CTA, REGISTER_LINE, EM } from "../_lib/rfq-route.js";
import { SITE, teamTo } from "../_lib/mail-center.js";
import { SENDER } from "../_lib/mail.js";
import { setIndex } from "../_lib/lookup.js";
import { setOwnerIndex } from "../_lib/owner-report.js";

setIndex({ factories: [], products: [], tenders: [], rfqs: [], projects: [], news: [], zones: [] });
setOwnerIndex({ factories: [], products: [], tenders: [], rfqs: [], projects: [], news: [] });
const read = p => fs.readFileSync(new URL("../../" + p, import.meta.url), "utf8");
/* this platform's own constants: its address, its team mailbox, its sender, its first two regions (code, Arabic name, English name) */
const TEAM = teamTo({}), [[RC, [R_AR, R_EN]], [, [R2_AR, R2_EN]]] = Object.entries(EM);
const rx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const YEAR = new Date(Date.now() + 365 * 864e5).toISOString();
function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; }, to(a) { return mail.filter(m => m.to[0] === a); } };
}
const rq = (path, { method = "GET", token, ip = "203.0.113.7", body } = {}) => new Request(ORIGIN + path, { method,
  headers: { "CF-Connecting-IP": ip, ...(token ? { Authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
  body: body === undefined ? undefined : JSON.stringify(body) });
const J = async r => ({ status: r.status, j: await r.clone().json().catch(() => null) });
async function member(env, email, plan, products, company) {
  await env.DB.prepare("INSERT INTO inquiries (id, ref, kind, name, company, email, email_key, municipality, plan, payload_json, created_at, updated_at) VALUES (?, ?, 'signup', 'أحمد', ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind("s" + Math.random().toString(36).slice(2, 10), "MQA-2026-9" + String(Math.floor(Math.random() * 1e5)).padStart(5, "0"), company, email, email, RC, plan,
      JSON.stringify({ products, activity: products, municipality: RC, categories: ["steel"], company }), "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z").run();
  assert.equal((await activatePlan(env, email, plan, YEAR)).ok, true);
  await env.DB.prepare("UPDATE members SET company = ?, name = ? WHERE email = ?").bind(company, "أحمد علي", email).run();
}
async function signIn(env, n, email) {
  await handleAuth(rq("/api/auth/request", { method: "POST", body: { email, lang: "ar" } }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  return (await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email, code } }), env)).json()).token;
}
async function rfq(env, fields, lang = "ar") {
  const bg = [];
  const r = await inquiries({ request: rq("/api/inquiries", { method: "POST", body: { kind: "rfq", lang, fields, idem: "idem-" + Math.random().toString(36).slice(2, 12) + "xxxxxxxx" } }), env, waitUntil: p => bg.push(p) });
  const j = await r.json(); await Promise.all(bg); return j;
}
const buyerCall = (env, path, opts) => inquiries({ request: rq(path, opts), env, waitUntil() {} }).then(J);
const reply = (env, token, body) => handleMeRequests(rq("/api/me/requests/reply", { method: "POST", token, body }), env).then(J);
const SUP = "sales@alu-member.ae", SUP_PHONE = "0501234567";
const BUYER = { name: "سالم المشتري", email: "buyer@buyer-co.ae", phone: "+971 50 123 4567", company: "شركة المشتري للتجارة", product: "مقاطع ألمنيوم للنوافذ", quantity: "500 قطعة", city: R_AR, sector: "المعادن", deadline: "خلال أسبوعين" };

/* every way a supplier could put a contact into a quote */
const CONTACTS = [
  ["phone", "عرضنا 45 درهم للقطعة، اتصل على 0501234567"], ["phone", "السعر شامل التوصيل — +971 4 398 4283"], ["phone", "للطلب ٠٥٠١٢٣٤٥٦٧ شكراً"],
  ["email", "عرضنا مرفق، راسلونا sales@alu-member.ae"], ["email", "our mail: sales at alu-member dot ae"], ["email", "sales @ alu-member . ae للتفاصيل"],
  ["link", "التفاصيل في https://alu-member.ae/offer"], ["link", "see www.alu-member.ae"], ["link", "الكتالوج alu-member.com"], ["link", "wa.me/alufactory للطلب"], ["phone", "wa.me/971501234567"], ["link", "قناتنا t.me/alumember"],
  ["handle", "تابعونا insta: alu_member"], ["handle", "حسابنا @alu_member"], ["handle", "telegram alumember"], ["handle", "انستا alu_member_ae"], ["handle", "سناب alufactory"],
  ["contact_digits", "واتساب 55 123 45"], ["contact_digits", "whatsapp: 5512345"], ["contact_digits", "call 050-1234"], ["contact_digits", "اتصل 55123 للتفاهم"], ["contact_digits", "رقمنا 55123"],
  ["contact_digits", "tel 4398 4283"], ["contact_digits", "جوال 5512 3456"], ["contact_digits", "contact us 12345"],
];
/* what a real quote says: none of it is a contact */
const CLEAN = ["السعر 1500 درهم شامل التوصيل خلال 14 يوم", "ISO 9001:2015, EN 10025-2:2004 S355JR", "العرض ساري حتى 2026-12-31", "500 pcs @ 12.50 QAR each", "mobile crane 25000 kg", "O-ring 10000 pcs",
  "Li-ion cell 18650", "snap fit connector 500", "signal cable 3x1.5mm 2000 m", "delivery in 5 days.in stock", "MOQ 10000", "الكمية 1200 م² سماكة 6 مم", "payment 50% advance, 50% on delivery",
  "WhatsApp Business API integration 5 licences", "طباعة رقمي 50000 نسخة", "contact area 12000 mm2", "هاتف 5000 قطعة", "حديد تسليح 12 مم 500 طن", "Ref: Q-2026-0012", "تواصل معنا عبر المنصة", "الدفع عند التسليم، ضمان 12 شهراً",
  "بخصوص طلبكم MQA-2026-000123 وأمر الشراء PO-MQA-2026-000123", "invoice INV-2026-000045, request MQA-2026-000123"];

test("contactIn: a phone, an e-mail, a link, a social handle or a contact word + digits is found; prices, sizes, standards and dates are not", () => {
  for (const [kind, text] of CONTACTS) assert.equal(contactIn(text), kind, text);
  for (const text of CLEAN) assert.equal(contactIn(text), "", text);
  assert.equal(contactIn(""), ""); assert.equal(contactIn(null), "");
  /* a price in figures is a price; a «price» written like a phone number is not */
  for (const p of ["45,000", "12500000.00", "١٢٬٥٠٠", "1 250 000", "47000", "12500000.00 QAR", "45,000 درهم", "USD 1,200,000.50", "$ 12000000000"]) assert.equal(contactInPrice(p), "", p);
  for (const p of ["0501234567", "+971501234567", "00971501234567", "اتصل 0501234567", "45000 call 55123"]) assert.notEqual(contactInPrice(p), "", p);
  assert.match(CONTACT_MSG.ar, /غير مسموح ببيانات التواصل في عرض السعر/); assert.match(CONTACT_MSG.ar, /المنصة توصل عرضكم إلى المشتري ويرد عليكم عبرها/);
  assert.match(CONTACT_MSG.en, /Contact details are not allowed in a quote/); assert.match(CONTACT_MSG.en, /the platform delivers your quote and the buyer answers through it/);
});

test("scrubContacts cuts the contacts out and keeps the words; a name loses an address or number written into it", () => {
  for (const [, text] of CONTACTS) { const s = scrubContacts("زجاج مقسّى 6 مم " + text + " حواف مصقولة"); assert.equal(contactIn(s), "", `${text} → ${s}`); assert.match(s, /زجاج مقسّى 6 مم/); assert.match(s, /حواف مصقولة/); }
  for (const text of CLEAN) assert.equal(scrubContacts(text, 300), text.replace(/\s+/g, " ").trim(), "a clean text is left as written: " + text);
  assert.equal(scrubContacts("1200 م² زجاج"), "1200 م² زجاج", "units keep their own characters");
  assert.equal(contactIn(scrubContacts("ｗｗｗ.ｂｕｙｅｒ.ａｅ زجاج ٠٥٠١٢٣٤٥٦٧")), "", "look-alike characters do not hide a contact");
  assert.ok(Array.from(scrubContacts("ك".repeat(500), 200)).length <= 201);
  assert.equal(scrubLines("السعر 45\nاتصل 0501234567\nالتوريد أسبوعان"), "السعر 45\nاتصل\nالتوريد أسبوعان");
  assert.equal(nameNoContact("مصنع الألمنيوم sales@alu.ae 0501234567"), "مصنع الألمنيوم"); assert.equal(nameNoContact("Noon.com Trading"), "Noon.com Trading");
});

test("a quote with a contact is refused whole — nothing is stored, nothing reaches the buyer — with a clear message in Arabic and English", async () => {
  _resetOrdersOn();
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await member(env, SUP, "basic", "مقاطع ألمنيوم، نوافذ ألمنيوم", "مصنع الألمنيوم الأول");
    const { ref } = await rfq(env, BUYER);
    const tok = await signIn(env, n, SUP), before = n.to(BUYER.email).length;
    const count = async t => (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first("n")) || 0;
    /* in the notes / the written answer */
    for (const [kind, text] of CONTACTS) {
      const r = await reply(env, tok, { ref, message: "عرضنا للتوريد خلال أسبوعين. " + text, price: "45,000", currency: "QAR" });
      assert.equal(r.status, 400, kind + ": " + text); assert.equal(r.j.code, "contact_in_text"); assert.equal(r.j.field, "message");
      const [ar, en] = r.j.error.split(" / ");
      assert.equal(ar, CONTACT_MSG.ar); assert.equal(en, CONTACT_MSG.en);
    }
    /* in an answer without a price, and in each field of the quote */
    assert.equal((await reply(env, tok, { ref, message: "نقدر نورّد، كلمونا واتساب 0501234567" })).j.code, "contact_in_text");
    for (const [k, v] of [["lead_time", "14 يوماً — واتساب 55 123 45"], ["moq", "100 قطعة، insta: alu_member"], ["price", "0501234567"], ["price", "45000 call 050-1234"]]) {
      const r = await reply(env, tok, { ref, message: "عرضنا للتوريد خلال أسبوعين شامل التوصيل", price: "45,000", currency: "QAR", [k]: v });
      assert.equal(r.status, 400, k); assert.equal(r.j.code, "contact_in_text"); assert.equal(r.j.field, "quote");
    }
    assert.throws(() => quoteFields({ price: "45000", lead_time: "اتصل 0501234567" }), e => e.code === "contact_in_text" && e.status === 400);
    assert.equal(n.to(BUYER.email).length, before, "no e-mail went to the buyer");
    assert.equal(await count("rfq_replies"), 0); assert.equal(await count("rfq_quotes"), 0);
    assert.equal((await env.DB.prepare("SELECT replies FROM rfq_routes WHERE inquiry_ref = ? AND to_email = ?").bind(ref, SUP).first("replies")) || 0, 0);
    /* the same quote without the contact goes through */
    const ok = await reply(env, tok, { ref, message: "عرضنا: توريد خلال أسبوعين شامل التوصيل، الدفع عند التسليم.", price: "45,000", currency: "QAR", lead_time: "14 يوماً", moq: "100 قطعة" });
    assert.equal(ok.status, 200); assert.ok(ok.j.quote_id); assert.equal(await count("rfq_quotes"), 1);
  } finally { n.restore(); _resetOrdersOn(); }
});

test("the buyer's quote e-mail: the product, the quote and the supplier's company name only; replies go to the platform, never to the supplier; the registration line", async () => {
  _resetOrdersOn();
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await member(env, SUP, "basic", "مقاطع ألمنيوم، نوافذ ألمنيوم", "مصنع الألمنيوم الأول");
    await env.DB.prepare("UPDATE members SET name = 'أحمد علي المورّد' WHERE email = ?").bind(SUP).run();
    const items = [{ name: "مقاطع ألمنيوم للنوافذ", qty: 500, unit: "قطعة", specs: "مطلية بودرة", delivery: "خلال أسبوعين" }, { name: "زجاج شفاف 6 مم", qty: 1200, unit: "م²" }];
    const { ref } = await rfq(env, { ...BUYER, product: undefined, quantity: undefined, items }, "en");
    const tok = await signIn(env, n, SUP), t = await trackSig(env, ref);
    const validity = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10);
    const r = await reply(env, tok, { ref, message: "السعر شامل التوصيل داخل المدينة.\nالدفع 50% مقدماً.", price: "45,000", currency: "QAR", lead_time: "14 يوماً", moq: "100 قطعة", validity });
    assert.equal(r.status, 200); assert.ok(r.j.quote_id);
    const m = n.to(BUYER.email).pop();
    /* headers: the buyer cannot answer the supplier directly — his reply goes to the platform's relay address (owner 2026-12-03) */
    assert.equal(m.reply_to, "inbox@reply.madeinqatar.qa"); assert.match(m.subject, / \[ref:[a-z0-9]{16}b[0-9a-f]{20}\]$/); assert.deepEqual(m.to, [BUYER.email]); assert.ok(m.from.includes("<" + SENDER.email + ">"));
    assert.doesNotMatch(JSON.stringify(m), /alu-member\.ae|sales@|أحمد علي المورّد/, "no supplier mailbox, domain or person anywhere (headers, subject, text, HTML)");
    assert.doesNotMatch(m.text + m.html, /0501234567|press «Reply»|اضغط «رد»|للتواصل مع المورد مباشرة|To reach the supplier directly/);
    /* the content: the company name, the product / items, the quote, the notes */
    assert.match(m.subject, /مصنع الألمنيوم الأول/);
    for (const x of [/A quote from مصنع الألمنيوم الأول on your request/, /عرض سعر من مصنع الألمنيوم الأول على طلبكم/, /Requested items \(2\):\n1\. مقاطع ألمنيوم للنوافذ — Quantity: 500 قطعة/, /2\. زجاج شفاف 6 مم — الكمية: 1200 م²/,
      /Price: 45,000 QAR/, /السعر: 45,000 QAR/, /Minimum order: 100 قطعة/, /Lead time: 14 يوماً/, new RegExp("Valid until: " + validity), /The supplier's notes:\nالسعر شامل التوصيل داخل المدينة\.\nالدفع 50% مقدماً\./, /ملاحظات المورّد:/]) assert.match(m.text, x);
    assert.ok(m.text.includes(`${SITE}/track.html#${ref}&t=${t}`), "the signed tracking link, to accept or decline");
    assert.match(m.text, /Your reply to this e-mail reaches the supplier through the platform/);
    assert.match(m.text, /ردّك على هذا البريد يصل للمورّد عبر المنصة/);
    assert.doesNotMatch(m.text, /passed on to the supplier through the platform\.|ويُنقل إلى المورّد عبرها/, "the old line (the team passes it on) is gone");
    /* the registration line, Arabic and English, with the registration page */
    assert.ok(m.text.includes(`${REGISTER_LINE.en}\n${SITE}/register.html`)); assert.ok(m.text.includes(`${REGISTER_LINE.ar}\n${SITE}/register.html`));
    assert.equal(REGISTER_LINE.ar, "للتعامل المباشر مع المورّدين، واستلام عروض أسعار أكثر، ومتابعة المناقصات، يرجى التسجيل في المنصة:");
    assert.equal(REGISTER_LINE.en, "For direct dealing with suppliers, more quotes and following tenders, please register on the platform:");
    assert.ok(m.html.includes("For direct dealing with suppliers, more quotes and following tenders, please register on the platform:") && m.html.includes("register.html"));
    assert.ok(m.text.indexOf("A quote from") < m.text.indexOf("عرض سعر من"), "an English buyer reads English first");
    /* an answer without a price: the same rules */
    const r2 = await reply(env, tok, { ref, message: "نحتاج توضيح المقاسات المطلوبة قبل التسعير." });
    assert.equal(r2.status, 200);
    const m2 = n.to(BUYER.email).pop();
    assert.equal(m2.reply_to, "inbox@reply.madeinqatar.qa"); assert.equal(m2.subject.slice(-44), m.subject.slice(-44), "the same thread"); assert.match(m2.text, /An answer from مصنع الألمنيوم الأول/); assert.match(m2.text, /The supplier's answer:\nنحتاج توضيح المقاسات/);
    assert.doesNotMatch(JSON.stringify(m2), /alu-member\.ae|sales@/); assert.ok(m2.text.includes(`${REGISTER_LINE.ar}\n${SITE}/register.html`));
  } finally { n.restore(); _resetOrdersOn(); }
});

test("the tracking page and the purchase order: names only — no supplier e-mail or phone before or on the order; an old quote's contacts are cut out", async () => {
  _resetOrdersOn();
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await member(env, SUP, "basic", "مقاطع ألمنيوم، نوافذ ألمنيوم", "مصنع الألمنيوم الأول");
    const { ref } = await rfq(env, BUYER);
    const tok = await signIn(env, n, SUP), t = await trackSig(env, ref);
    const q = await reply(env, tok, { ref, message: "عرضنا: توريد خلال أسبوعين شامل التوصيل.", price: "45,000", currency: "QAR", lead_time: "14 يوماً" });
    /* a quote stored before the rule, with a phone number and an address in its notes */
    const me = await env.DB.prepare("SELECT id FROM members WHERE email = ?").bind(SUP).first("id");
    await env.DB.prepare("INSERT INTO rfq_quotes (id, inquiry_ref, member_id, supplier_name, price, currency, note, created_at) VALUES ('oldquote00000001', ?, ?, 'مصنع الألمنيوم الأول sales@alu-member.ae', '44000', 'QAR', ?, '2026-11-01T00:00:00Z')")
      .bind(ref, me, "عرض قديم.\nاتصل 0501234567 أو sales@alu-member.ae\nwww.alu-member.ae").run();
    const v = await buyerCall(env, `/api/inquiries/${ref}/orders?t=${t}`);
    assert.equal(v.status, 200); assert.equal(v.j.quotes.length, 2);
    assert.doesNotMatch(JSON.stringify(v.j), /alu-member|sales@|0501234567|www\./, "the buyer's page data holds no supplier contact");
    assert.ok(v.j.quotes.every(x => x.from === "مصنع الألمنيوم الأول")); assert.match(v.j.quotes.find(x => x.id === "oldquote00000001").note, /^عرض قديم\./);
    assert.equal(v.j.about, BUYER.product); assert.equal(v.j.register, "register.html");
    assert.deepEqual(Object.keys(v.j.quotes[0]).sort(), ["can_accept", "can_decline", "created_at", "currency", "decision", "decline_reason", "expired", "from", "id", "latest", "lead_time", "moq", "note", "price", "thread_id", "validity"]);
    /* what the buyer and the supplier write to each other on the way: no contact */
    for (const reason of ["اتصل بي 0501234567", "راسلني على insta: buyer_co", "واتساب 55 123 45"]) assert.equal((await buyerCall(env, `/api/inquiries/${ref}/quotes/oldquote00000001/decline`, { method: "POST", body: { t, reason } })).status, 400, reason);
    const acc = await buyerCall(env, `/api/inquiries/${ref}/quotes/${q.j.quote_id}/accept`, { method: "POST", body: { t } });
    assert.equal(acc.status, 201);
    const poBuyer = n.to(BUYER.email).pop(), poSup = n.to(SUP).pop();
    assert.match(poBuyer.subject, /أمر الشراء PO-/); assert.match(poSup.subject, /أمر شراء جديد/);
    assert.equal(poBuyer.reply_to, TEAM); assert.equal(poSup.reply_to, TEAM);
    assert.doesNotMatch(poBuyer.text + poBuyer.html + poBuyer.subject, /alu-member|sales@|0501234567/, "the buyer's purchase order e-mail: the supplier's name only");
    assert.doesNotMatch(poSup.text + poSup.html + poSup.subject, /buyer@|buyer-co|123 4567/, "the supplier's purchase order e-mail: the buyer's name and company only");
    assert.match(poBuyer.text, /المورّد: مصنع الألمنيوم الأول/); assert.match(poSup.text, /المشتري: سالم — شركة المشتري للتجارة/);
    const page = await (await inquiries({ request: rq("/api/inquiries/po?t=" + new URL(acc.j.order.url).searchParams.get("t")), env })).text();
    assert.doesNotMatch(page, /[\w.]+@[\w-]+\.\w|mailto:|0501234567|123 4567|alu-member|buyer-co/, "the printable purchase order: names only");
    assert.doesNotMatch(JSON.stringify(acc.j.order), /alu-member|sales@|buyer@|123 4567/);
    const po = acc.j.order.po_no;
    for (const note of ["واتساب 0501234567", "insta: alu_member", "راسلونا sales@alu-member.ae", "call 050-1234"]) assert.equal((await J(await handleMeOrders(rq(`/api/me/orders/${po}/shipped`, { method: "POST", token: tok, body: { note } }), env))).status, 400, note);
    assert.equal((await J(await handleMeOrders(rq(`/api/me/orders/${po}/shipped`, { method: "POST", token: tok, body: { note: "مع شركة الشحن غداً" } }), env))).j.ok, true);
    await handleMeOrders(rq(`/api/me/orders/${po}/delivered`, { method: "POST", token: tok, body: {} }), env);
    await buyerCall(env, `/api/inquiries/${ref}/received`, { method: "POST", body: { t } });
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/rate`, { method: "POST", body: { t, supplier_stars: 5, platform_stars: 5, supplier_comment: "ممتاز، حسابي @buyer_co" } })).status, 400);
  } finally { n.restore(); _resetOrdersOn(); }
});

test("the pages say it: the quote form warns the supplier, the tracking page shows the product and invites the buyer to register (Arabic + English)", () => {
  const dash = read("dash.part.html"), track = read("data/orders.js");
  assert.match(dash, /لا تكتب بيانات تواصل \(رقم هاتف أو واتساب، بريد إلكتروني، رابط أو حساب تواصل اجتماعي\): المنصة توصل عرضك إلى المشتري ويرد عليك عبرها/);
  assert.match(dash, /Do not write contact details \(a phone or WhatsApp number, an e-mail address, a link or a social handle\): the platform delivers your quote and the buyer answers through it/);
  assert.doesNotMatch(dash, /وطريقة التواصل|how to reach you/, "the form no longer asks the supplier how to reach him");
  assert.match(track, /للتعامل المباشر مع المورّدين، واستلام عروض أسعار أكثر، ومتابعة المناقصات، يرجى التسجيل في المنصة/);
  assert.match(track, /For direct dealing with suppliers, more quotes and following tenders, please register on the platform/);
  assert.match(track, /j\.register \|\| "register\.html"/);
});

/* ---------- the invitation of an unregistered factory (the teaser) ---------- */
const PRIVATE = [/سالم/, /المشتري للتجارة/, /buyer@/, /buyer-co/, /0501234567/, /123 4567/, /القوز/, /مستودع 12/, /ملاحظات حرة/, /50,?000/, /الميزانية/, /12 QAR/i, /target price/i, /www\.buyer/, /insta/i, /MQA-2026-000123/];
const REQ = { ref: "MQA-2026-000123", kind: "rfq", name: "سالم المشتري", company: "شركة المشتري للتجارة", email: "buyer@buyer-co.ae", municipality: RC, subject: "زجاج شفاف 6 مم", lang: "ar", created_at: "2026-11-29T08:00:00Z", status: "new",
  payload_json: JSON.stringify({ product: "زجاج شفاف 6 مم", quantity: "1200 م²", city: "القوز الصناعية 3، مستودع 12", sector: "الزجاج", deadline: "2099-12-15", message: "ملاحظات حرة: هاتفي 0501234567، الميزانية 50,000 درهم",
    items: [{ name: "زجاج شفاف 6 مم", qty: 1200, unit: "م²", specs: "مقسّى، حواف مصقولة، للتواصل 0501234567 أو buyer@buyer-co.ae — الميزانية 50,000 درهم", delivery: "خلال أسبوع" },
      { name: "ألمنيوم قطاعات", qty: "500", unit: "قطعة", specs: "target price 12 QAR per piece, see www.buyer-co.ae/specs insta: buyer_co" }, { name: "سيليكون", qty: 40, unit: "كرتون" }] }) };

test("the invitation shows the items with quantity, specifications and delivery time, then the registration line — never the buyer, a contact, a price or his notes", () => {
  const q = requestFromRow(REQ), stop = { url: SITE + "/api/mail/stop?t=teaser&e=x&k=y", ar: "إيقاف هذه الإشعارات", en: "Stop these notices" };
  for (const [upgrade, reminder] of [[false, false], [false, true], [true, false]]) {
    const t = teaserMessage(q, { company: "مصنع الدليل للزجاج", sector: "الزجاج" }, stop, upgrade, reminder), all = t.subject + "\n" + t.text + "\n" + t.html;
    /* what it shows */
    assert.match(t.text, /الطلب: زجاج شفاف/); assert.match(t.text, /القطاع: الزجاج/); assert.match(t.text, new RegExp("البلدية: " + rx(R_AR) + "\n")); assert.match(t.text, new RegExp("Municipality: " + rx(R_EN) + "\n")); assert.match(t.text, /آخر موعد: 2099-12-15/);
    assert.match(t.text, /الأصناف المطلوبة \(3\):\n1\. زجاج شفاف 6 مم — الكمية: 1200 م² — المواصفات: مقسّى، حواف مصقولة.* — وقت التوريد: خلال أسبوع\n2\. ألمنيوم قطاعات — الكمية: 500 قطعة.*\n3\. سيليكون — الكمية: 40 كرتون/);
    assert.match(t.text, /Requested items \(3\):\n1\. زجاج شفاف 6 مم — Quantity: 1200 م² — Specifications: مقسّى، حواف مصقولة.* — Delivery: within a week\n2\. ألمنيوم قطاعات — Quantity: 500 قطعة/);
    /* what it never shows */
    for (const x of PRIVATE) assert.doesNotMatch(all, x, `${x} (upgrade ${upgrade}, reminder ${reminder})`);
    /* the line and the link, then the stop link as before */
    const cta = upgrade ? [TEASER_CTA.arUp, TEASER_CTA.enUp] : [TEASER_CTA.ar, TEASER_CTA.en];
    assert.ok(t.text.includes(cta[0] + "\n" + SITE + "/register.html#basic")); assert.ok(t.text.includes(cta[1] + "\n" + SITE + "/register.html#basic"));
    assert.ok(t.text.includes(stop.url)); assert.ok(t.html.includes("api/mail/stop?t=teaser"));
    if (reminder) { assert.match(t.subject, /^تذكير: /); assert.match(t.text, /ما زال مفتوحاً/); }
  }
  assert.equal(TEASER_CTA.ar, "للاطلاع على طلب عرض السعر كاملاً وإرسال عرضكم للمشتري يرجى التسجيل في المنصة:");
  assert.equal(TEASER_CTA.en, "To see the full request for quotation and send your quote to the buyer, please register on the platform:");
});

test("the invitation's items: every item up to 10 lines then «و N أصناف أخرى»; a request without a table shows its product and quantity; long specifications are cut", () => {
  const many = { items: Array.from({ length: 14 }, (_, i) => ({ name: "صنف " + (i + 1), qty: i + 1, unit: "قطعة" })) };
  const ar = teaserItemsBlock(many, false), en = teaserItemsBlock(many, true);
  assert.equal(ar.split("\n").length, 1 + TEASER.items + 1); assert.match(ar, /^الأصناف المطلوبة \(14\):\n1\. صنف 1 — الكمية: 1 قطعة/); assert.match(ar, /\n10\. صنف 10 — الكمية: 10 قطعة\nو4 أصناف أخرى$/);
  assert.match(en, /^Requested items \(14\):/); assert.match(en, /\n10\. صنف 10 — Quantity: 10 قطعة\nand 4 more items$/);
  assert.equal(teaserItemsBlock({ product: "حديد تسليح 12 مم", quantity: "500 طن" }, false), "الأصناف المطلوبة (1):\n1. حديد تسليح 12 مم — الكمية: 500 طن");
  assert.equal(teaserItemsBlock({ product: "" }, false), "");
  const long = teaserItems({ items: [{ name: "ن".repeat(400), specs: "م".repeat(900), qty: 5 }] })[0];
  assert.ok(Array.from(long.name).length <= TEASER.name + 1); assert.ok(Array.from(long.specs).length <= TEASER.specs + 1);
  /* money amounts and contacts are cut out of the buyer's words; sizes and quantities stay */
  assert.equal(teaserText("زجاج 6 مم بسعر 45 درهم للمتر", 200), "زجاج 6 مم للمتر");
  assert.equal(teaserText("budget: 50,000 QAR — tempered 6 mm", 200), "tempered 6 mm");
  assert.equal(teaserText("USD 1,200 per ton, grade B500B", 200), "per ton, grade B500B");
  assert.equal(teaserText("مقاس 90×210 سماكة 1.4 مم، 300 قطعة", 200), "مقاس 90×210 سماكة 1.4 مم، 300 قطعة");
  /* the place: the municipality only — one named in the delivery place, else the country; never the address itself */
  assert.deepEqual(municipalityIn("المنطقة الصناعية 3، " + R_AR), [R_AR, R_EN]); assert.deepEqual(municipalityIn("Warehouse M-12, " + R2_EN), [R2_AR, R2_EN]); assert.equal(municipalityIn("مستودع 12، شارع 4"), null);
  const noEm = teaserMessage({ ref: "R", product: "زجاج", city: "مستودع 12، شارع 4", items: [] }, { company: "شركة" }, "", false);
  assert.match(noEm.text, /البلدية: قطر/); assert.match(noEm.text, /Municipality: Qatar/); assert.doesNotMatch(noEm.text, /مستودع|شارع/);
});

test("through the real flow: a directory company's invitation and a locked dashboard row show the same items and nothing private", async () => {
  _resetOrdersOn();
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await member(env, "profile@alu-three.ae", "profile", "ألمنيوم، زجاج", "شركة الباقة الأولى");
    const f = JSON.parse(REQ.payload_json);
    const a = await rfq(env, { ...BUYER, product: undefined, quantity: undefined, city: f.city, sector: f.sector, deadline: f.deadline, message: f.message, items: f.items });
    await env.DB.prepare("DELETE FROM rfq_routes WHERE member_id = ''").run();
    const DIR = [{ name: "مصنع الخليج للزجاج", email: "info@gulf-glass.ae", website: "gulf-glass.ae", source_url: "https://www.gulf-glass.ae/contact", sector: "الزجاج", products: "زجاج شفاف، ألمنيوم", municipality: RC }];
    const r = await routeRequest(env, a.ref, { contacts: DIR });
    assert.equal(r.directory, 1);
    const t = n.to("info@gulf-glass.ae")[0], all = t.subject + t.text + t.html;
    assert.match(t.text, /1\. زجاج شفاف 6 مم — الكمية: 1200 م² — المواصفات: مقسّى، حواف مصقولة/); assert.ok(t.text.includes("يرجى التسجيل في المنصة:\n" + SITE + "/register.html#basic"));
    for (const x of PRIVATE.filter(p => !/MQA/.test(p.source))) assert.doesNotMatch(all, x);
    assert.doesNotMatch(all, new RegExp(a.ref)); assert.match(t.headers["List-Unsubscribe"], /t=teaser/); assert.equal(t.reply_to, TEAM);
    /* the company-data plan's dashboard row: the invitation's items, the upgrade link, nothing else of the request */
    const tp = await signIn(env, n, "profile@alu-three.ae");
    const row = (await (await handleMeRequests(rq("/api/me/requests", { token: tp }), env)).json()).requests[0];
    assert.equal(row.locked, true); assert.equal(row.items.length, 3); assert.equal(row.items[0].qty, "1200 م²"); assert.equal(row.items_more, 0);
    for (const x of PRIVATE.filter(p => !/MQA/.test(p.source))) assert.doesNotMatch(JSON.stringify(row), x);
    for (const k of ["from", "details", "city", "product", "quantity", "deadline_text"]) assert.equal(row[k], undefined, k);
  } finally { n.restore(); _resetOrdersOn(); }
});
