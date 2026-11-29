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
import { inboxRun, inboxReply, inboxAuth, bulkReason, attachmentReason, phishingHit, classify, findProfile, isOwnAddress, isRobot, emailKey, P, LIM } from "../_lib/inbox-auto.js";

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
const SITE = "https://madeinqatar.qa", TEAM = "info@madeinqatar.qa";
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
/* one row of inbox_queue as worker-inbox/src/index.js writes it: headers [[key, value]], attachments [[name, mime, disposition]] */
async function put(env, { from, name = "", subject = "", body = "", headers = [], atts = [], replyTo = "", at = T0, size = 2000 }) {
  const H = [["message-id", `<orig-${++SEQ}@sender.example>`], ...headers];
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
    assert.equal(n.mail.length, 0);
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
    for (const [from, why] of [["no-reply@madeinqatar.qa", "own_address"], [TEAM, "own_address"], ["x@reply.madeinqatar.qa", "own_address"], ["someone@madeinqatargate.pages.dev", "own_address"],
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
    const rep = await ownerReport(env, ORIGIN, T0, "2026-11-29");
    assert.match(rep.text, /الرد التلقائي على بريد المنصة اليوم \/ Mailbox auto-answer today: 1 رد \/ answered · 2 بلا رد \/ not answered · 0 لم يُرسل \/ failed · 1 في الانتظار \/ waiting/);
    assert.match(rep.text, /قائمة بريدية \/ list or bulk: 1/); assert.match(rep.text, /عبارات احتيال \/ phishing words: 1/);
    assert.deepEqual(rep.counts.inbox, { answered: 1, skipped: 2, failed: 0, waiting: 1 });
    assert.match(rep.text, /رد تلقائي على بريد المنصة \/ inbox_reply: 1/);
    assert.ok(!rep.text.includes("news.example") && !rep.text.includes("payments-portal"), "a skipped sender is never written down");
  } finally { n.restore(); }
});
