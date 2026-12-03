// node --test functions/_tests/*.test.mjs — «الرد التلقائي على بريد المنصة» (functions/_lib/inbox-auto.js, owner 2026-11-29): the mail
// server forwards a copy of the platform mailbox to inbox@reply.<site domain>, the e-mail Worker (worker-inbox/) queues it in D1
// (inbox_queue), and POST /api/mail/inbox-run answers ONCE: the registration link + what registering gives + the assistant's live link
// for every non-member, the company's profile for a data update, the RFQ form for a buyer, the sign-in link for a member; never a loop,
// a robot, a list, a failed DMARC, a suspicious attachment or phishing. The rows here are written exactly as the Worker writes them
// (worker-inbox/test/index.test.mjs checks the Worker's side and the two together).
// D1 = node:sqlite with every schema/*.sql; fetch is mocked (never a real e-mail).
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN, D1 } from "./pay-helpers.mjs";
import { activatePlan } from "../_lib/auth.js";
import { setIndex } from "../_lib/lookup.js";
import { handleMail } from "../_lib/mail-api.js";
import { ownerReport, setOwnerIndex } from "../_lib/owner-report.js";
import { inboxRun, inboxReply, inboxAuth, bulkReason, attachmentReason, phishingHit, classify, findProfile, isOwnAddress, isRobot, emailKey, P, LIM,
  inboxHealth, relayAuthentic, isRelayFrom, relayList, RELAY_FROM } from "../_lib/inbox-auto.js";

const INDEX = {
  factories: [
    { id: "x0", name: "مصنع الخليج للألمنيوم", en: "Gulf Aluminium Factory", sector: "المعادن", place: "الشارقة", products: "مقاطع ألمنيوم", kind: "public_source", url: "/company.html#x-gulf-aluminium" },
    { id: "x1", name: "الواحة للبلاستيك", en: "Oasis Plast Industries LLC", sector: "البلاستيك", place: "عجمان", products: "عبوات", kind: "public_source", url: "/company.html#x-oasis-plast" },
    { id: "0", name: "مصنع الأغذية الذهبية", sector: "الصناعات الغذائية", place: "دبي", products: "عصائر", kind: "member", url: "/company.html#0" },
    { id: "x2", name: "مصنع بلا صفحة", en: "No Page Works", sector: "المعادن", kind: "public_source", url: "/factories.html" },
  ],
  products: [], tenders: [], rfqs: [], projects: [], news: [], zones: [],
};
setIndex(INDEX); setOwnerIndex(INDEX);
const DIR = [{ name: "Oasis Plast Industries LLC", name_ar: "الواحة للبلاستيك", email: "info@oasis-plast.ae", website: "oasis-plast.ae", source_url: "https://oasis-plast.ae/contact", sector: "البلاستيك", products: "عبوات", emirate: "AJM" }];
const SITE = "https://madeinqatargate.pages.dev", TEAM = "info@madeinqatar.qa";
const T0 = Date.UTC(2026, 10, 29, 6, 30), DAY = 864e5;

function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; }, to(a) { return mail.filter(m => m.to[0] === a); } };
}
const env0 = over => envOf({ RESEND_API_KEY: "re_test_dummy", ...(over || {}) });
let SEQ = 0;
/* one row of inbox_queue as worker-inbox/src/index.js writes it: headers [[key, value]] (the Reply-To's display name is the entry
   «reply-to-name»), attachments [[name, mime, disposition]] */
async function put(env, { from, name = "", subject = "", body = "", headers = [], atts = [], replyTo = "", replyName = "", at = T0, size = 2000 }) {
  const H = [["message-id", `<orig-${++SEQ}@sender.example>`], ...headers, ...(replyName ? [["reply-to-name", replyName]] : [])];
  const r = await env.DB.prepare(`INSERT INTO inbox_queue (msg_key, env_from, env_to, from_addr, from_name, reply_to, subject, headers, body, attachments, raw_size, received_at, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`)
    .bind("k" + SEQ, "srs0=ab=cd=sender.example=x@mailserver.example", "inbox@reply.madeinqatar.qa", from.toLowerCase(), name, replyTo.toLowerCase(), subject, JSON.stringify(H), body, JSON.stringify(atts), size, new Date(at).toISOString()).run();
  return r.meta.last_row_id;
}
const run = (env, at = T0, opts = {}) => inboxRun(env, at, { contacts: DIR, ...opts }).then(r => r.body);
const rowOf = (env, id) => env.DB.prepare("SELECT * FROM inbox_queue WHERE id = ?").bind(id).first();
/* one message → its settled row */
async function one(env, msg, at = T0) { const id = await put(env, { at, ...msg }); await run(env, at); return rowOf(env, id); }
const UPDATE = { from: "gulfalu2010@gmail.com", name: "Gulf Alu", subject: "تحديث عنوان مصنع الخليج للألمنيوم",
  body: "السلام عليكم،\nنرجو تحديث العنوان القديم لشركتنا في المنصة، العنوان الجديد: المنطقة الصناعية الثالثة.\nإن كانت هناك خطوة أخرى مطلوبة منا نرجو إبلاغنا.\n\nمصنع الخليج للألمنيوم" };

test("an update request → ONE bilingual answer: the register link, what registering gives, the assistant's live link, the company's profile; Reply-To the team; threaded", async () => {
  const env = env0(), n = net();
  try {
    const id = await put(env, UPDATE);
    const r = await run(env);
    assert.deepEqual([r.ok, r.processed, r.answered, r.skipped, r.failed], [true, 1, 1, 0, 0]);
    assert.equal(n.mail.length, 1);
    const s = n.mail[0];
    assert.deepEqual(s.to, ["gulfalu2010@gmail.com"]);
    assert.equal(s.reply_to, TEAM);
    assert.equal(s.subject, "رد: تحديث عنوان مصنع الخليج للألمنيوم");
    // registering is required, the link, the benefits (no price), the assistant's live call
    assert.match(s.text, /لتحديث بيانات شركتكم بأنفسكم/);
    assert.match(s.text, /التسجيل في المنصة شرط لاستقبال طلبات المشترين والرد عليها، فالردود وعروض الأسعار تُرسل من لوحة التحكم في المنصة فقط/);
    assert.match(s.text, /answers and quotations are sent only from the dashboard on the platform/);
    assert.ok(s.text.includes(SITE + "/register.html"));
    for (const b of ["طلبات المشترين المطابقة لمنتجاتكم تصلكم تلقائياً", "تعديل صفحة شركتكم بأنفسكم", "متابعة المناقصات وطلبات عروض الأسعار", "يصلكم أمر الشراء عبر المنصة", "تقرير يومي على بريدكم",
      "buyers' requests that match your products reach you automatically", "you edit your company's page yourselves", "you follow the tenders and the requests for quotation", "the purchase order reaches you on the platform", "a daily e-mail report"]) assert.ok(s.text.includes(b), b);
    assert.ok(s.text.includes(SITE + "/?live=1") && /مريم/.test(s.text) && /Maryam/.test(s.text), "the assistant's live call");
    assert.equal(P.live, SITE + "/?live=1");
    // the company's current profile, found by its name
    assert.ok(s.text.includes("صفحة شركتكم الحالية في المنصة: " + SITE + "/company.html#x-gulf-aluminium"), s.text);
    assert.ok(s.text.includes("Your company's current page on the platform: " + SITE + "/company.html#x-gulf-aluminium"));
    assert.match(s.text, /استلم فريق المنصة رسالتكم وسيراجع التعديل المطلوب/);
    assert.match(s.text, /The platform team has received your message and will review the change/);
    assert.ok(!/Unsubscribe|إيقاف /.test(s.text), "no list footer");
    assert.ok(/<html/.test(s.html) && s.html.includes("register.html"));
    // an automatic answer, threaded under the original
    assert.equal(s.headers["Auto-Submitted"], "auto-replied");
    assert.equal(s.headers["X-Auto-Response-Suppress"], "All");
    assert.match(s.headers["In-Reply-To"], /^<orig-\d+@sender\.example>$/);
    assert.equal(s.headers.References, s.headers["In-Reply-To"]);
    // the row is settled and holds nothing personal any more
    const row = await rowOf(env, id);
    assert.deepEqual([row.status, row.reason, row.cls, row.day, row.mail_id], ["sent", "sent", "update", "2026-11-29", "re_1"]);
    assert.deepEqual([row.env_from, row.from_addr, row.from_name, row.reply_to, row.subject, row.headers, row.body, row.attachments], ["", "", "", "", "", "", "", ""]);
    assert.ok(row.reply_key && !row.reply_key.includes("@"));
    const log = env.DB.rows("SELECT kind, to_email, company, status FROM mail_log");
    assert.deepEqual(log, [{ kind: "inbox_reply", to_email: "gulfalu2010@gmail.com", company: "مصنع الخليج للألمنيوم", status: "sent" }]);
    // a second run sends nothing
    assert.equal((await run(env)).processed, 0);
    assert.equal(n.mail.length, 1);
  } finally { n.restore(); }
});

test("a second mail from the same sender within 7 days → no answer; after 7 days → one again", async () => {
  const env = env0(), n = net();
  try {
    assert.equal((await one(env, UPDATE, T0)).status, "sent");
    const r2 = await one(env, { ...UPDATE, subject: "Re: تحديث" }, T0 + 3 * DAY);
    assert.deepEqual([r2.status, r2.reason], ["skipped", "recent_reply"]);
    const r3 = await one(env, { ...UPDATE, from: "Gulf.Alu2010+x@gmail.com" }, T0 + 6 * DAY);       // the same mailbox, written differently
    assert.deepEqual([r3.status, r3.reason], ["skipped", "recent_reply"]);
    assert.equal(emailKey("Gulf.Alu2010+x@GoogleMail.com"), "gulfalu2010@gmail.com");
    assert.equal((await one(env, UPDATE, T0 + 8 * DAY)).status, "sent");
    assert.equal(n.mail.length, 2);
    // two messages of one sender in the same run: one answer
    const a = await put(env, { from: "a@two-co.example", subject: "hello", body: "hi" }), b = await put(env, { from: "a@two-co.example", subject: "hello again", body: "hi" });
    await run(env);
    assert.deepEqual([(await rowOf(env, a)).status, (await rowOf(env, b)).reason], ["sent", "recent_reply"]);
  } finally { n.restore(); }
});

test("phishing «Payment Successful» with \"payment-receipt .pdf\" → no answer (the attachment, and the words alone)", async () => {
  const env = env0(), n = net();
  try {
    const p = { from: "billing@payments-portal.example", name: "Accounts", subject: "Payment Successful", body: "Dear customer,\nYour payment was successful. Please find the payment receipt attached." };
    const r = await one(env, { ...p, atts: [["payment-receipt .pdf", "application/pdf", "attachment"]] });
    assert.deepEqual([r.status, r.reason], ["skipped", "suspicious_attachment"]);
    assert.equal((await one(env, p)).reason, "phishing");
    assert.equal((await one(env, { from: "it@helpdesk.example", subject: "Your mailbox will be suspended", body: "Verify your account today by clicking here to confirm your password." })).reason, "phishing");
    for (const f of ["invoice.pdf.exe", "scan.html", "order.zip", "doc\u202efdp.exe", "x..pdf"]) assert.equal(attachmentReason([{ filename: f }]), "suspicious_attachment", f);
    assert.equal(attachmentReason([{ filename: "catalog.zip" }], { member: true }), "");
    assert.equal(attachmentReason([{ filename: "catalog 2026.pdf" }, { filename: "photo.jpg" }]), "");
    assert.equal(attachmentReason([{ filename: "", mimeType: "text/html", disposition: "attachment" }]), "suspicious_attachment");
    assert.equal(phishingHit("نرجو تحديث عنوان الشركة"), false);
    assert.equal(phishingHit("برجاء تأكيد حسابك وكلمة المرور"), true);
    assert.ok(n.mail.length > 0 && n.mail.every(x => /^⚠️ رسالة مشبوهة/.test(x.subject) && /^info@/.test(x.to[0]) && !x.attachments), "the team's alert only (owner 2026-12-03), never an answer");
  } finally { n.restore(); }
});

test("list / bulk / automatic mail and bounces → no answer", async () => {
  const env = env0(), n = net();
  try {
    for (const [h, why] of [[["list-unsubscribe", "<https://news.example/u>"], "bulk"], [["list-id", "<news.example>"], "bulk"], [["precedence", "bulk"], "bulk"],
      [["auto-submitted", "auto-replied"], "auto_submitted"], [["x-auto-response-suppress", "All"], "auto_submitted"], [["x-spam-flag", "YES"], "spam_flag"]]) {
      const r = await one(env, { from: "sales@news.example", name: "Sales", subject: "Our offers", body: "تحديث عنوان", headers: [h] });
      assert.deepEqual([r.status, r.reason], ["skipped", why], h[0]);
    }
    assert.equal(bulkReason([{ key: "auto-submitted", value: "no" }], "hello"), "");
    assert.equal(bulkReason([], "Undeliverable: your message"), "bounce");
    assert.equal(n.mail.length, 0);
  } finally { n.restore(); }
});

test("DMARC / SPF fail of the sender's domain → no answer; the forwarder's own hop (topmost SPF) is not held against it", async () => {
  const env = env0(), n = net();
  try {
    const r = await one(env, { from: "accounts@bank.example", name: "Bank", subject: "Update", body: "update our address",
      headers: [["authentication-results", "mx.mailserver.example; spf=softfail smtp.mailfrom=bank.example; dmarc=fail (p=reject) header.from=bank.example"]] });
    assert.deepEqual([r.status, r.reason], ["skipped", "dmarc_fail"]);
    const H = v => [{ key: "authentication-results", value: v }];
    assert.equal(inboxAuth(H("mx.cloudflare.net; spf=fail smtp.mailfrom=acme.example"), "info@acme.example", {}).ok, true, "topmost SPF = the forward hop");
    assert.equal(inboxAuth([...H("mx.cloudflare.net; spf=pass smtp.mailfrom=mailserver.example"), ...H("mx.mailserver.example; spf=fail smtp.mailfrom=acme.example")], "info@acme.example", {}).why, "spf_fail");
    assert.equal(inboxAuth(H("mx.cloudflare.net; dmarc=fail header.from=acme.example"), "info@acme.example", { INBOUND_AUTHSERV_ID: "mx.cloudflare.net" }).why, "dmarc_fail");
    assert.equal(inboxAuth([{ key: "arc-authentication-results", value: "i=1; mx.x.example; dmarc=fail header.from=acme.example" }], "info@acme.example", {}).why, "dmarc_fail");
    assert.equal(inboxAuth(H("mx.cloudflare.net; dmarc=fail header.from=other.example"), "info@acme.example", {}).ok, true, "another domain's result");
    assert.equal(inboxAuth([{ key: "received-spf", value: "pass" }, { key: "received-spf", value: "fail (x) envelope-from=a@acme.example" }], "info@acme.example", {}).why, "spf_fail");
    const ok = inboxAuth(H("mx.cloudflare.net; dkim=pass; dmarc=pass header.from=acme.example"), "info@acme.example", { INBOUND_AUTHSERV_ID: "mx.cloudflare.net" });
    assert.deepEqual([ok.ok, ok.verified], [true, true]);
    assert.equal(n.mail.length, 0);
  } finally { n.restore(); }
});

test("loops and robots → no answer: our own addresses and domains, the mailbox itself, no-reply, mailer-daemon, postmaster", async () => {
  const env = env0(), n = net();
  try {
    /* a From on our own mail domain is a relay address (owner 2026-11-29): with no customer in Reply-To it is still never answered */
    for (const [from, why] of [["no-reply@madeinqatar.qa", "relay_no_reply_to"], [TEAM, "relay_no_reply_to"], ["x@reply.madeinqatar.qa", "relay_no_reply_to"], ["someone@madeinqatargate.pages.dev", "own_address"],
      ["no-reply@acme.example", "robot_sender"], ["mailer-daemon@mx.acme.example", "robot_sender"], ["postmaster@acme.example", "robot_sender"], ["not-an-address", "no_sender"]]) {
      const r = await one(env, { from, subject: "تحديث بيانات", body: "تحديث عنوان الشركة" });
      assert.deepEqual([r.status, r.reason], ["skipped", why], from);
    }
    assert.equal(isOwnAddress(env, "boss@elsewhere.example"), false);
    assert.equal(isOwnAddress({ TEAM_EMAIL: "team@elsewhere.example" }, "x@elsewhere.example"), true, "the team mailbox's domain is ours");
    assert.equal(isRobot("notifications+abc@service.example"), true);
    assert.equal(n.mail.length, 0);
    // a Reply-To on another domain is ignored (the answer goes to the writer); a colleague on the same domain is answered;
    // X-Original-From is read when From is ours (a forwarder that rewrites From)
    assert.equal((await one(env, { from: "info@acme-plast.example", replyTo: "collect@elsewhere.example", subject: "registration", body: "We are a manufacturer and want to receive RFQs and tenders. How to register?" })).status, "sent");
    assert.deepEqual(n.mail.at(-1).to, ["info@acme-plast.example"]);
    assert.equal((await one(env, { from: "sales@delta-co.example", replyTo: "ahmed@delta-co.example", subject: "سؤال", body: "كيف نتواصل معكم" })).status, "sent");
    assert.deepEqual(n.mail.at(-1).to, ["ahmed@delta-co.example"]);
    assert.equal((await one(env, { from: TEAM, headers: [["x-original-from", "Omar <omar@buyer-co.example>"]], subject: "RFQ", body: "Please quote 500 plastic drums 220 L" })).status, "sent");
    assert.deepEqual(n.mail.at(-1).to, ["omar@buyer-co.example"]);
  } finally { n.restore(); }
});

test("a registered member → the sign-in link instead of the registration link; an account without an active plan also gets the plans", async () => {
  const env = env0(), n = net();
  try {
    await activatePlan(env, "office@golden-food.example", "basic", "2099-01-01T00:00:00.000Z");
    await env.DB.prepare("UPDATE members SET company = 'مصنع الأغذية الذهبية' WHERE email = 'office@golden-food.example'").run();
    const r = await one(env, { from: "office@golden-food.example", subject: "update", body: "please update our phone number", atts: [["catalog.zip", "application/zip", "attachment"]] });
    assert.deepEqual([r.status, r.cls], ["sent", "update"]);
    const s = n.mail[0];
    assert.equal(s.subject, "Re: update");
    assert.ok(s.text.includes(SITE + "/dashboard.html") && /حساب شركتكم مسجّل في المنصة بهذا البريد/.test(s.text) && /sign in to your dashboard/.test(s.text));
    assert.ok(!s.text.includes("register.html"), "a member with a plan is not sent to the registration page");
    assert.ok(s.text.includes(SITE + "/company.html#0"), "the member's own company page");
    assert.ok(s.text.includes(SITE + "/?live=1"));
    assert.ok(s.text.indexOf("Hello") < s.text.indexOf("السلام عليكم"), "an English message is answered English first");
    // an account that signed in but has no plan: the sign-in link AND the plans
    await env.DB.prepare("INSERT INTO members (id, email, company, plan, created_at) VALUES ('m2', 'visitor@some-co.example', 'Some Co', 'visitor', ?)").bind(new Date(T0).toISOString()).run();
    assert.equal((await one(env, { from: "visitor@some-co.example", subject: "سؤال", body: "كيف أستقبل الطلبات؟" })).status, "sent");
    const v = n.mail[1].text;
    assert.ok(v.includes(SITE + "/dashboard.html") && v.includes(SITE + "/register.html") && /لا توجد باقة مفعّلة/.test(v) && /no active plan/.test(v));
  } finally { n.restore(); }
});

test("the classes: a buyer → the RFQ form, the directory, registering and the assistant, no factory page; a supplier → register + what it gives, no price", async () => {
  assert.equal(classify("طلب عرض سعر", "نحتاج عرض سعر لتوريد 500 برميل بلاستيك").cls, "rfq");
  assert.equal(classify("Registration", "We are a manufacturer of plastic bags and want to receive tenders").cls, "join");
  assert.equal(classify("استفسار", "نود معرفة رسوم الاشتراك والباقات للتسجيل").cls, "join");
  assert.equal(classify("تعديل بيانات", "نرجو تعديل رقم الهاتف في صفحتنا").cls, "update");
  assert.equal(classify("Hello", "Good morning").cls, "other");
  const env = env0(), n = net();
  try {
    await one(env, { from: "buyer@buyer-co.example", name: "Buyer", subject: "RFQ: plastic drums", body: "Please send us your quotation for 500 plastic drums.\n\nGulf Aluminium Factory" });
    const s = n.mail.at(-1);
    assert.equal(s.subject, "Re: RFQ: plastic drums");
    assert.ok(s.text.includes(SITE + "/contact.html#rfq-form") && s.text.includes(SITE + "/factories.html"));
    assert.match(s.text, /يُرسل الطلب تلقائياً إلى الشركات المسجّلة/);
    assert.ok(!/صفحة شركتكم الحالية/.test(s.text), "a buyer is not given a factory's page");
    assert.ok(/التسجيل في المنصة شرط/.test(s.text) && s.text.includes(SITE + "/register.html") && s.text.includes(SITE + "/?live=1"), "register + the assistant for every sender");
    for (const cls of ["update", "join", "rfq", "other"]) for (const member of [null, { company: "X" }]) for (const paid of [true, false]) {
      const m = inboxReply(env, { cls, member, paid: !!member && paid, subject: "x" });
      assert.ok(!/درهم|ريال|دينار|AED|SAR|QAR|OMR|KWD|USD|\$|\d{3,}/.test(m.ar + m.en), "no price, no number: " + cls);
      assert.ok(m.ar.includes(P.live) && m.en.includes(P.live), "the assistant's link: " + cls);
      assert.ok((m.ar.includes(P.register) && m.en.includes(P.register)) || (member && paid && m.ar.includes(P.signin)), "the register link (or the member's sign-in): " + cls);
    }
    const o = inboxReply(env, { cls: "other", subject: "" });
    assert.ok([P.register, P.rfq, P.directory].every(p => o.ar.includes(p) && o.en.includes(p)));
    assert.equal(o.subject, "رد: رسالتكم إلى منصة صنع في قطر / Your message to Made in Qatar Gate");
  } finally { n.restore(); }
});

test("the profile only with confidence: an official directory address by its domain, a Latin name; nothing for free mail with no name, a page-less row or two companies", async () => {
  const env = env0();
  assert.equal((await findProfile(env, { sender: "info@oasis-plast.ae", contacts: DIR })).via, "email");
  const d = await findProfile(env, { sender: "ahmed@oasis-plast.ae", body: "hi", contacts: DIR });
  assert.deepEqual([d.url, d.via], [SITE + "/company.html#x-oasis-plast", "domain"]);
  assert.equal((await findProfile(env, { sender: "someone@gmail.com", body: "Best regards\nSales team\nGulf Aluminium Factory LLC", contacts: DIR })).url, SITE + "/company.html#x-gulf-aluminium");
  assert.equal(await findProfile(env, { sender: "someone@gmail.com", body: "Best regards\nAhmed", contacts: DIR }), null);
  assert.equal(await findProfile(env, { sender: "someone@gmail.com", subject: "No Page Works", contacts: DIR }), null, "a row without a profile page");
  assert.equal(await findProfile(env, { sender: "someone@gmail.com", subject: "Gulf Aluminium Factory and Oasis Plast Industries", contacts: DIR }), null, "two companies named");
});

test("the endpoint, the daily cap, the switch, no mail key, no table (fail soft), a message that waited too long; the follow-up run takes the queue too", async () => {
  const n = net();
  try {
    const env = env0({ INBOX_REPLY_DAILY_CAP: "1" });
    assert.equal((await handleMail(new Request(ORIGIN + "/api/mail/inbox-run"), env)).status, 405);
    const now = Date.now() - 60e3;                                                                  // the endpoint runs on the real clock
    await put(env, { ...UPDATE, at: now }); await put(env, { ...UPDATE, from: "info@other-co.example", at: now });
    const res = await handleMail(new Request(ORIGIN + "/api/mail/inbox-run", { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.9" } }), env);
    assert.equal(res.status, 200);
    const j = await res.json();
    assert.deepEqual(j, { ok: true, processed: 2, answered: 1, skipped: 1, failed: 0, more: false }, "counts only");
    assert.deepEqual(env.DB.rows("SELECT reason FROM inbox_queue ORDER BY id").map(x => x.reason), ["sent", "daily_cap"]);
    // more than LIM.perCall waiting → more:true, the next call goes on
    const many = env0(); for (let i = 0; i < LIM.perCall + 2; i++) await put(many, { from: `a${i}@co${i}.example`, subject: "hello", body: "hi" });
    const m1 = await run(many); assert.deepEqual([m1.processed, m1.more], [LIM.perCall, true]);
    const m2 = await run(many); assert.deepEqual([m2.processed, m2.more], [2, false]);
    const cap = env0({ INBOX_REPLY_DAILY_CAP: "1" });
    assert.equal((await one(cap, UPDATE)).reason, "sent");
    assert.equal((await one(cap, { ...UPDATE, from: "info@other-co.example" })).reason, "daily_cap");
    assert.equal((await one(cap, { ...UPDATE, from: "info@other-co.example" }, T0 + DAY)).reason, "sent", "the next day");
    assert.equal((await one(env0({ INBOX_AUTO_REPLY: "0" }), UPDATE)).reason, "feature_off");
    assert.equal((await one(envOf(), UPDATE)).reason, "mail_off");
    const old = env0(), id = await put(old, { ...UPDATE, at: T0 - 4 * DAY }); await run(old, T0);
    assert.equal((await rowOf(old, id)).reason, "stale");
    const bare = { DB: new D1({ schema: false }), RESEND_API_KEY: "re_test_dummy", AUTH_SECRET: "test-secret-not-real-0123456789" };
    assert.deepEqual((await inboxRun(bare, T0)).body, { ok: false, skipped: "store_off" });
    assert.equal((await inboxRun({}, T0)).status, 503);
    // a failed send: settled as failed, and the sender's next message is answered
    const bad = env0(), real = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ name: "validation_error" }), { status: 422 });
    const f = await one(bad, UPDATE);
    globalThis.fetch = real;
    assert.deepEqual([f.status, f.body, f.from_addr], ["failed", "", ""]);
    assert.equal((await one(bad, UPDATE, T0 + 60e3)).status, "sent");
    // the follow-up run (the scheduled job) also empties the queue
    const fu = env0(); await put(fu, { ...UPDATE, at: Date.now() - 60e3 });
    const fr = await (await handleMail(new Request(ORIGIN + "/api/mail/followup-run", { method: "POST" }), fu)).json();
    assert.deepEqual([fr.inbox.processed, fr.inbox.answered], [1, 1]);
    assert.equal((await (await handleMail(new Request(ORIGIN + "/api/mail/health"), fu)).json()).inbox, true);
  } finally { n.restore(); }
});

test("the owner's daily report has the line: answered / not answered by reason (counts only)", async () => {
  const env = env0({ ASSETS: { fetch: async () => new Response("", { status: 404 }) } }), n = net();
  try {
    await one(env, UPDATE);
    await one(env, { from: "sales@news.example", subject: "Offers", body: "x", headers: [["list-id", "<news.example>"]] });
    await one(env, { from: "billing@payments-portal.example", subject: "Payment Successful", body: "Your payment was successful." });
    await put(env, { from: "late@late-co.example", subject: "hi", body: "hi" });                                        // still waiting
    await env.DB.prepare("UPDATE mail_log SET day = '2026-11-29'").run();           // the mail log stamps the real clock's day: pin it to the test's day
    const rep = await ownerReport(env, ORIGIN, T0, "2026-11-29");
    assert.match(rep.text, /الرد التلقائي على بريد المنصة اليوم \/ Mailbox auto-answer today: 1 رد \/ answered · 2 بلا رد \/ not answered · 0 لم يُرسل \/ failed · 1 في الانتظار \/ waiting/);
    assert.match(rep.text, /قائمة بريدية \/ list or bulk: 1/); assert.match(rep.text, /عبارات احتيال \/ phishing words: 1/);
    assert.deepEqual(rep.counts.inbox, { answered: 1, skipped: 2, failed: 0, waiting: 1 });
    assert.match(rep.text, /رد تلقائي على بريد المنصة \/ inbox_reply: 1/);
    assert.ok(!rep.text.includes("news.example") && !rep.text.includes("payments-portal"), "a skipped sender is never written down");
  } finally { n.restore(); }
});

/* ---------- a relayed copy (owner 2026-11-29): the mail server SENDS every message of the mailbox again through Resend, From = a relay
   address, the customer's address and name in Reply-To; Resend (Amazon SES) stamps Feedback-ID on it ---------- */
const OWN = TEAM.split("@")[1];
const AR = v => ["authentication-results", "mx.cloudflare.net; " + v], FEEDBACK = ["feedback-id", "1.eu-west-1.AbCdEf123:AmazonSES"];
const DKIM = AR("dkim=pass header.d=amazonses.com header.s=abc header.b=AAAA; dkim=pass header.d=madeinegyptgate.com header.s=resend header.b=BBBB; dmarc=pass header.from=madeinegyptgate.com policy.dmarc=none; spf=pass (mx.cloudflare.net: domain of bounce@send.madeinegyptgate.com designates 54.240.0.1 as permitted sender) smtp.mailfrom=send.madeinegyptgate.com");
const COPY = { from: RELAY_FROM, name: "Janna", replyTo: "buyer@customer-co.example", replyName: "Customer Co", subject: "Registration",
  body: "We are a manufacturer and want to receive tenders. How do we register?", headers: [DKIM, FEEDBACK] };

test("a relayed copy: From = the relay address, DKIM pass for its domain, a Feedback-ID header → the answer goes to the customer in Reply-To", async () => {
  const env = env0(), n = net();
  try {
    assert.equal(RELAY_FROM, "janna@madeinegyptgate.com");
    const id = await put(env, COPY), r = await run(env);
    assert.deepEqual([r.processed, r.answered, r.skipped], [1, 1, 0]);
    const s = n.mail[0];
    assert.deepEqual(s.to, ["buyer@customer-co.example"], "the customer, never the relay");
    assert.equal(s.reply_to, TEAM); assert.equal(s.subject, "Re: Registration"); assert.equal(s.headers["Auto-Submitted"], "auto-replied");
    assert.ok(s.text.includes(P.register) && s.text.includes(P.live));
    const row = await rowOf(env, id);
    assert.deepEqual([row.status, row.reason, row.cls, row.reply_to, row.headers], ["sent", "sent", "join", "", ""]);
    // the 7-day rule is the customer's, not the relay's: his next copy is not answered, another customer's is
    assert.equal((await one(env, { ...COPY, subject: "Again" })).reason, "recent_reply");
    assert.equal((await one(env, { ...COPY, replyTo: "ahmed@second-co.example" })).status, "sent");
    assert.deepEqual(n.mail.at(-1).to, ["ahmed@second-co.example"]);
    // the customer's name (the Reply-To's display name) finds his company's page, like a writer's own name does
    assert.equal((await one(env, { ...COPY, replyTo: "someone@gmail.com", replyName: "Gulf Aluminium Factory", subject: "Hello", body: "Good morning" })).status, "sent");
    assert.deepEqual(n.mail.at(-1).to, ["someone@gmail.com"]);
    assert.match(n.mail.at(-1).text, /Your company's current page on the platform: https:\/\//);
    // authenticated by the ARC result only (header.i), or by DMARC alone
    assert.equal((await one(env, { ...COPY, replyTo: "a@third-co.example", headers: [["arc-authentication-results", "i=1; mx.cloudflare.net; dkim=pass header.i=@madeinegyptgate.com header.s=resend; spf=pass smtp.mailfrom=send.madeinegyptgate.com"], FEEDBACK] })).status, "sent");
    assert.equal((await one(env, { ...COPY, replyTo: "a@fourth-co.example", headers: [AR("spf=pass smtp.mailfrom=x.example"), AR("dmarc=pass (p=quarantine) header.from=madeinegyptgate.com"), FEEDBACK] })).status, "sent");
    // the relay address may also be on the platform's own mail domain: info@ / no-reply@ / janna@, or a sending subdomain
    for (const [from, d, to] of [[TEAM, OWN, "b1@fifth-co.example"], ["no-reply@" + OWN, OWN, "b2@sixth-co.example"], ["janna@" + OWN, OWN, "b3@seventh-co.example"], ["janna@send." + OWN, "send." + OWN, "b4@eighth-co.example"]]) {
      const x = await one(env, { ...COPY, from, replyTo: to, headers: [AR(`dkim=pass header.d=${d} header.s=resend; spf=pass smtp.mailfrom=send.${OWN}`), FEEDBACK] });
      assert.deepEqual([x.status, x.reason], ["sent", "sent"], from);
      assert.deepEqual(n.mail.at(-1).to, [to]);
    }
    // … or any address the owner lists in INBOX_RELAY_FROM; an address that is not listed is an ordinary writer (answered himself)
    const LISTED = AR("dkim=pass header.d=mailer.example; dmarc=pass header.from=mailer.example");
    const env2 = env0({ INBOX_RELAY_FROM: "Relay <relay@mailer.example>, second@other-relay.example" });
    assert.deepEqual(relayList(env2), ["janna@madeinegyptgate.com", "relay@mailer.example", "second@other-relay.example"]);
    assert.equal((await one(env2, { ...COPY, from: "relay@mailer.example", headers: [LISTED, FEEDBACK] })).status, "sent");
    assert.deepEqual(n.mail.at(-1).to, ["buyer@customer-co.example"]);
    assert.equal((await one(env0(), { ...COPY, from: "relay@mailer.example", headers: [LISTED] })).status, "sent");
    assert.deepEqual(n.mail.at(-1).to, ["relay@mailer.example"], "not a relay address: the writer is answered, a Reply-To on another domain is ignored");
    assert.ok(n.mail.every(m => m.to[0] !== RELAY_FROM && !m.to[0].endsWith("@" + OWN)), "never the relay, never ourselves");
  } finally { n.restore(); }
});

test("a relayed copy that is not authenticated → relay_unverified; no usable customer in Reply-To → relay_no_reply_to; never an answer", async () => {
  const env = env0(), n = net();
  try {
    const V = { ...COPY, replyTo: "victim@third.example" };
    for (const [headers, what] of [[[FEEDBACK], "no result at all"], [[AR("spf=pass smtp.mailfrom=madeinegyptgate.com")], "SPF alone"],
      [[AR("dkim=pass header.d=evil.example; spf=pass smtp.mailfrom=evil.example")], "DKIM of another domain"], [[AR("dkim=pass header.d=notmadeinegyptgate.com")], "a look-alike domain"],
      [[AR("dkim=fail header.d=madeinegyptgate.com; dmarc=none header.from=madeinegyptgate.com")], "DKIM fail"],
      [[AR("dkim=pass header.d=madeinegyptgate.com"), AR("dkim=pass header.d=evil.example; dmarc=fail (p=none) header.from=madeinegyptgate.com")], "a DMARC fail anywhere wins over a pass"],
      [[AR("dmarc=pass header.from=evil.example")], "DMARC of another domain"]]) {
      const r = await one(env, { ...V, headers });
      assert.deepEqual([r.status, r.reason], ["skipped", "relay_unverified"], what);
    }
    assert.equal((await one(env, { ...V, from: TEAM, headers: [AR("dkim=pass header.d=madeinegyptgate.com")] })).reason, "relay_unverified", "our own domain as the relay needs ITS domain's pass");
    for (const [replyTo, what] of [["", "no Reply-To"], [TEAM, "the mailbox itself"], ["sales@" + OWN, "our own domain"], ["x@reply." + OWN, "a subdomain of ours"], [RELAY_FROM, "the relay itself"], ["not-an-address", "not an address"]]) {
      const r = await one(env, { ...COPY, replyTo });
      assert.deepEqual([r.status, r.reason], ["skipped", "relay_no_reply_to"], what);
    }
    assert.equal(n.mail.length, 0);
    const H = (...v) => v.map(x => ({ key: "authentication-results", value: x }));
    assert.equal(relayAuthentic(H("mx.cloudflare.net; dkim=pass header.d=madeinegyptgate.com"), RELAY_FROM), true);
    assert.equal(relayAuthentic(H("mx.cloudflare.net; dkim=pass header.i=janna@mail.madeinegyptgate.com"), RELAY_FROM), true, "header.i, a subdomain");
    assert.equal(relayAuthentic(H("mx.cloudflare.net; dkim=pass (2048-bit key) header.d=madeinegyptgate.com", "mx.old.example; dmarc=fail header.from=madeinegyptgate.com"), RELAY_FROM), false);
    assert.equal(relayAuthentic(H("mx.cloudflare.net; dkim=pass header.d=madeinegyptgate.com; dmarc=fail header.from=other.example"), RELAY_FROM), true, "another domain's DMARC result");
    assert.equal(relayAuthentic([], RELAY_FROM), false); assert.equal(relayAuthentic(H("mx.cloudflare.net; dkim=pass header.d=madeinegyptgate.com"), ""), false);
    assert.equal(isRelayFrom(env, "JANNA@madeinegyptgate.com"), true); assert.equal(isRelayFrom(env, "info@madeinegyptgate.com"), false, "only the relay's address, not its whole domain");
    assert.equal(isRelayFrom(env, "anyone@" + OWN), true); assert.equal(isRelayFrom(env, "x@elsewhere.example"), false);
    assert.equal(isRelayFrom(env, "someone@" + P.own.find(o => o.endsWith(".pages.dev"))), false, "no mail comes from the Pages address");
    assert.equal(isRelayFrom({ TEAM_EMAIL: "team@gmail.com" }, "anyone@gmail.com"), false, "a free-mail domain is never a relay domain");
  } finally { n.restore(); }
});

test("every other rule holds for a relayed copy (the customer is judged, not the relay); a direct message is handled as before", async () => {
  const env = env0(), n = net();
  try {
    const why = async over => (await one(env, { ...COPY, replyTo: `c${++SEQ}@some-co.example`, ...over })).reason;
    assert.equal(await why({ replyTo: "no-reply@customer-co.example" }), "robot_sender");
    assert.equal(await why({ headers: [DKIM, FEEDBACK, ["list-unsubscribe", "<https://news.example/u>"]] }), "bulk", "a list header still counts");
    assert.equal(await why({ headers: [DKIM, FEEDBACK, ["precedence", "bulk"]] }), "bulk");
    assert.equal(await why({ headers: [DKIM, FEEDBACK, ["auto-submitted", "auto-generated"]] }), "auto_submitted");
    assert.equal(await why({ subject: "Payment Successful", body: "Your payment was successful." }), "phishing");
    assert.equal(await why({ atts: [["payment-receipt .pdf", "application/pdf", "attachment"]] }), "suspicious_attachment");
    assert.equal(await why({ at: T0 - 4 * DAY }), "stale");
    assert.ok(n.mail.length > 0 && n.mail.every(x => /^⚠️ رسالة مشبوهة/.test(x.subject) && /^info@/.test(x.to[0]) && !x.attachments), "the team's alert only (owner 2026-12-03), never an answer");
    // Feedback-ID is ignored on a relayed copy ONLY
    assert.equal(bulkReason([{ key: "feedback-id", value: "1.x:AmazonSES" }], "hello"), "bulk");
    assert.equal(bulkReason([{ key: "feedback-id", value: "1.x:AmazonSES" }], "hello", { relayed: true }), "");
    assert.equal(bulkReason([{ key: "feedback-id", value: "1.x:AmazonSES" }, { key: "list-id", value: "<l.example>" }], "hello", { relayed: true }), "bulk");
    assert.equal((await one(env, { from: "sales@campaign-co.example", subject: "hello", body: "hi", headers: [FEEDBACK] })).reason, "bulk", "a direct message with Feedback-ID is bulk as before");
    // a member who wrote to the mailbox is recognised through the copy
    await activatePlan(env, "office@golden-food.example", "basic", "2099-01-01T00:00:00.000Z");
    assert.equal(await why({ replyTo: "office@golden-food.example", subject: "question", body: "How do I see my requests?" }), "sent");
    assert.deepEqual(n.mail.at(-1).to, ["office@golden-food.example"]);
    assert.ok(n.mail.at(-1).text.includes(P.signin) && !n.mail.at(-1).text.includes(P.register));
    // direct outside messages: the writer is answered; a failed DMARC of HIS domain still stops the answer; the daily cap counts both kinds
    assert.equal((await one(env, { from: "info@direct-co.example", name: "Direct Co", subject: "registration", body: "We are a manufacturer. How to register?",
      headers: [AR("dkim=pass header.d=direct-co.example; dmarc=pass header.from=direct-co.example; spf=pass smtp.mailfrom=mailserver.example")] })).status, "sent");
    assert.deepEqual(n.mail.at(-1).to, ["info@direct-co.example"]);
    assert.equal((await one(env, { from: "info@forged-co.example", subject: "registration", body: "How to register?", headers: [AR("dmarc=fail header.from=forged-co.example")] })).reason, "dmarc_fail");
    const cap = env0({ INBOX_REPLY_DAILY_CAP: "1" });
    assert.equal((await one(cap, COPY)).reason, "sent");
    assert.equal((await one(cap, { ...COPY, replyTo: "other@second-co.example" })).reason, "daily_cap");
  } finally { n.restore(); }
});

test("GET /api/mail/health: inbox_today = today's counts by outcome, inbox_last = the latest outcome and its time, inbox_waiting; nothing personal", async () => {
  const env = env0(), n = net();
  try {
    const EMPTY = { inbox_today: {}, inbox_last: null, inbox_waiting: 0 };
    assert.deepEqual(await inboxHealth(env, T0), EMPTY);
    assert.deepEqual(await inboxHealth({}), EMPTY); assert.deepEqual(await inboxHealth({ DB: new D1({ schema: false }) }), EMPTY, "no table: fail soft");
    const now = Date.now() - 60e3;                                                                  // the endpoint runs on the real clock
    await put(env, { ...COPY, at: now });                                                                                           // answered
    await put(env, { ...COPY, replyTo: "victim@third.example", headers: [FEEDBACK], at: now });                                    // relay_unverified
    await put(env, { ...COPY, replyTo: TEAM, at: now });                                                                           // relay_no_reply_to
    await put(env, { from: "sales@news.example", subject: "Offers", body: "x", headers: [["list-id", "<news.example>"]], at: now });   // bulk
    await put(env, { from: "no-reply@acme.example", subject: "x", body: "x", at: now });                                           // robot_sender
    await put(env, { ...COPY, subject: "Again", at: now });                                                                        // recent_reply
    await put(env, { from: "it@helpdesk.example", subject: "Your mailbox will be suspended", body: "Verify your account today.", at: now });   // phishing
    const r = await run(env, Date.now());
    assert.deepEqual([r.processed, r.answered, r.skipped], [7, 1, 6]);
    await put(env, { from: "late@late-co.example", subject: "hi", body: "hi", at: now });           // not handled yet
    const res = await handleMail(new Request(ORIGIN + "/api/mail/health"), env);
    assert.equal(res.status, 200);
    const h = await res.json();
    assert.deepEqual([h.ok, h.db, h.mail, h.inbox], [true, true, true, true]);
    assert.deepEqual(h.inbox_today, { answered: 1, relay_unverified: 1, relay_no_reply_to: 1, bulk: 1, robot_sender: 1, recent_reply: 1, phishing: 1 });
    assert.equal(h.inbox_last.reason, "phishing"); assert.match(h.inbox_last.at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    assert.deepEqual(Object.keys(h.inbox_last), ["reason", "at"]);
    assert.equal(h.inbox_waiting, 1);
    assert.ok(!/@|customer-co|third\.example|news\.example|helpdesk|Registration|suspended/.test(JSON.stringify(h)), "reason words, counts and a time only");
    // another day starts from nothing; the latest outcome stays
    const later = await inboxHealth(env, Date.now() + 2 * DAY);
    assert.deepEqual(later.inbox_today, {}); assert.equal(later.inbox_last.reason, "phishing");
    // an answer that could not be sent is counted by its error word
    const bad = env0(), real = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ name: "validation_error" }), { status: 422 });
    await one(bad, COPY);
    globalThis.fetch = real;
    const hb = await inboxHealth(bad, T0);
    assert.deepEqual([hb.inbox_today, hb.inbox_last.reason], [{ resend_422: 1 }, "resend_422"]);
  } finally { n.restore(); }
});
