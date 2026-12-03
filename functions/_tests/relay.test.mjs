// node --test functions/_tests/*.test.mjs — «رسائل عبر المنصة» (owner 2026-12-03, functions/_lib/relay.js): the automatic relay of
// messages between a buyer and a supplier. The web (the buyer's tracking page ↔ the supplier's dashboard), e-mail replies (the thread's
// signed token in the subject or in the inbox+<token>@ address; also through the relayed copy of the team's mailbox), a writer who is not
// the thread's side and a forged token ignored, contact details refused (by e-mail: the writer told once), never the automatic answer for
// a relay, never the other side's address in a notification, and everything fail-soft without schema/relay.sql.
// D1 = node:sqlite with every schema/*.sql; fetch is mocked (never a real e-mail).
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth, activatePlan } from "../_lib/auth.js";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { handleMeRequests } from "../_lib/mail-api.js";
import { handleMeOrders, trackSig, BRAND, _resetOrdersOn } from "../_lib/orders.js";
import { EM, RELAY_REPLY, BUYER_REPLY } from "../_lib/rfq-route.js";
import { inboxRun, RELAY_FROM, relayText } from "../_lib/inbox-auto.js";
import { threadToken, tokenCheck, tokensIn, relayAddress, relayInbox, _resetRelayOn } from "../_lib/relay.js";
import { CONTACT_MSG_TEXT } from "../_lib/contacts.js";
import { REF_RX } from "../_lib/inquiries.js";
import { SITE, teamTo } from "../_lib/mail-center.js";
import { setIndex } from "../_lib/lookup.js";
import { setOwnerIndex } from "../_lib/owner-report.js";

setIndex({ factories: [], products: [], tenders: [], rfqs: [], projects: [], news: [], zones: [] });
setOwnerIndex({ factories: [], products: [], tenders: [], rfqs: [], projects: [], news: [] });
/* this platform's own constants */
const TEAM = teamTo({}), [[RC, [R_AR]]] = Object.entries(EM), PFX = /\^\(?([A-Z]+)-/.exec(REF_RX.source)[1], INBOX = relayInbox({}), CUR = BRAND.currency;
const YEAR = new Date(Date.now() + 365 * 864e5).toISOString();
const SUP = "sales@alu-member.ae", SUP2 = "office@alu-two.ae";
const BUYER = { name: "سالم المشتري", email: "buyer@buyer-co.ae", phone: "+971 50 123 4567", company: "شركة المشتري للتجارة", product: "مقاطع ألمنيوم للنوافذ", quantity: "500 قطعة", city: R_AR, sector: "المعادن", deadline: "خلال أسبوعين" };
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
    .bind("s" + Math.random().toString(36).slice(2, 10), PFX + "-2026-9" + String(Math.floor(Math.random() * 1e5)).padStart(5, "0"), company, email, email, RC, plan,
      JSON.stringify({ products, activity: products, municipality: RC, categories: ["steel"], company }), "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z").run();
  assert.equal((await activatePlan(env, email, plan, YEAR)).ok, true);
  await env.DB.prepare("UPDATE members SET company = ?, name = ? WHERE email = ?").bind(company, "أحمد علي", email).run();
}
async function signIn(env, n, email) {
  await handleAuth(rq("/api/auth/request", { method: "POST", body: { email, lang: "ar" } }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  return (await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email, code } }), env)).json()).token;
}
async function rfq(env, fields) {
  const bg = [];
  const r = await inquiries({ request: rq("/api/inquiries", { method: "POST", body: { kind: "rfq", lang: "ar", fields, idem: "idem-" + Math.random().toString(36).slice(2, 12) + "xxxxxxxx" } }), env, waitUntil: p => bg.push(p) });
  const j = await r.json(); await Promise.all(bg); return j;
}
const buyer = (env, path, opts) => inquiries({ request: rq(path, opts), env, waitUntil() {} }).then(J);
const meReq = (env, path, opts) => handleMeRequests(rq(path, opts), env).then(J);
/* a request, two matching members, the first answers with a quote; drop = without schema/relay.sql */
async function setup({ drop = false, over = {} } = {}) {
  _resetOrdersOn(); _resetRelayOn();
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", ...over }), n = net();
  if (drop) env.DB.db.exec("DROP TABLE relay_messages; DROP TABLE relay_threads;");
  await member(env, SUP, "basic", "مقاطع ألمنيوم، نوافذ ألمنيوم", "مصنع الألمنيوم الأول");
  await member(env, SUP2, "premium", "مقاطع ألمنيوم", "شركة الألمنيوم الثانية");
  const { ref } = await rfq(env, BUYER);
  const tok = await signIn(env, n, SUP), tok2 = await signIn(env, n, SUP2), t = await trackSig(env, ref);
  const q = await meReq(env, "/api/me/requests/reply", { method: "POST", token: tok, body: { ref, message: "عرضنا: توريد خلال أسبوعين شامل التوصيل.", price: "45,000", currency: CUR, lead_time: "14 يوماً" } });
  assert.equal(q.status, 200);
  return { env, n, ref, tok, tok2, t, q: q.j, quoteMail: n.to(BUYER.email).pop() };
}
const tagOf = s => (/\[ref:([a-z0-9]{37})\]/.exec(String(s)) || [])[1] || "";
const noAddr = (m, ...addrs) => { const all = JSON.stringify(m); for (const a of addrs) assert.ok(!all.includes(a), "never " + a); };
let SEQ = 0;
/* one row of inbox_queue as worker-inbox/src/index.js writes it */
async function put(env, { from, to = INBOX, name = "", subject = "", body = "", headers = [], replyTo = "", at = Date.now() }) {
  const H = [["message-id", `<re-${++SEQ}@mail.example>`], ["to", to], ...headers];
  const r = await env.DB.prepare(`INSERT INTO inbox_queue (msg_key, env_from, env_to, from_addr, from_name, reply_to, subject, headers, body, attachments, raw_size, received_at, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 2000, ?, 'pending')`)
    .bind("r" + SEQ + Math.random(), from.toLowerCase(), to.toLowerCase(), from.toLowerCase(), name, replyTo.toLowerCase(), subject, JSON.stringify(H), body, new Date(at).toISOString()).run();
  return r.meta.last_row_id;
}
async function one(env, msg) { const id = await put(env, msg); await inboxRun(env, Date.now(), { contacts: [] }); return env.DB.prepare("SELECT * FROM inbox_queue WHERE id = ?").bind(id).first(); }
const msgs = env => env.DB.rows("SELECT side, body, via, notified FROM relay_messages ORDER BY created_at, rowid");

test("the web, both ways: the buyer writes under the quote, the supplier on his dashboard; each side gets an e-mail with the text and its own page, never the other's address", async () => {
  const { env, n, ref, tok, tok2, t, q, quoteMail } = await setup();
  try {
    /* the quote e-mail: Reply-To = the relay address, the buyer side's token in the subject, the new line */
    assert.equal(quoteMail.reply_to, INBOX); assert.match(quoteMail.subject, / \[ref:[a-z0-9]{16}b[0-9a-f]{20}\]$/);
    assert.ok(quoteMail.text.includes(RELAY_REPLY.ar) && quoteMail.text.includes(RELAY_REPLY.en)); assert.ok(!quoteMail.text.includes(BUYER_REPLY.ar));
    assert.match(RELAY_REPLY.ar, /^ردّك على هذا البريد يصل للمورّد عبر المنصة/);
    noAddr(quoteMail, SUP, "alu-member");
    /* the buyer's page: one thread, named by the quote */
    const v = await buyer(env, `/api/inquiries/${ref}/orders?t=${t}`);
    assert.equal(v.status, 200); assert.equal(v.j.messages_on, true); assert.equal(v.j.threads.length, 1);
    const th = v.j.threads[0];
    assert.equal(v.j.quotes[0].thread_id, th.id); assert.equal(th.from, "مصنع الألمنيوم الأول"); assert.equal(th.can_write, true); assert.deepEqual(th.messages, []);
    assert.deepEqual(Object.keys(th).sort(), ["can_write", "from", "id", "last_at", "messages"]); noAddr(v.j, SUP, "alu-member");
    assert.equal((await tokenCheck(env, tagOf(quoteMail.subject))).id, th.id, "the quote e-mail's token names this thread");
    /* the buyer writes */
    const before = n.mail.length;
    const w = await buyer(env, `/api/inquiries/${ref}/messages`, { method: "POST", body: { t, thread: th.id, text: "هل يمكن التوريد خلال 10 أيام؟" } });
    assert.equal(w.status, 201); assert.equal(w.j.supplier_notified, true); assert.equal(w.j.thread.messages.length, 1);
    const toSup = n.to(SUP).pop();
    assert.match(toSup.text, /رسالة من المشتري \(شركة المشتري للتجارة\) على الطلب/); assert.match(toSup.text, /هل يمكن التوريد خلال 10 أيام؟/);
    assert.ok(toSup.text.includes(`${SITE}/dashboard.html#myrfq`)); assert.match(toSup.text, /ردّك يصل للمشتري عبر المنصة/);
    assert.equal(toSup.reply_to, INBOX); assert.equal((await tokenCheck(env, tagOf(toSup.subject))).side, "supplier");
    noAddr(toSup, BUYER.email, "buyer-co.ae", "123 4567");
    /* the team's monitoring copy: names only, no token */
    const copy = n.mail.slice(before).find(m => m.to[0] === TEAM);
    assert.ok(copy, "a copy for the team"); assert.match(copy.text, /هل يمكن التوريد خلال 10 أيام؟/); assert.equal(tagOf(copy.subject), ""); noAddr(copy, BUYER.email, SUP);
    /* the supplier sees it on his dashboard and answers */
    const lr = await meReq(env, "/api/me/requests", { token: tok });
    const mine = lr.j.requests.find(x => x.ref === ref);
    assert.equal(mine.thread.can_write, true); assert.deepEqual(mine.thread.messages.map(x => [x.side, x.text]), [["buyer", "هل يمكن التوريد خلال 10 أيام؟"]]);
    noAddr(mine.thread, BUYER.email);
    const s = await meReq(env, "/api/me/requests/message", { method: "POST", token: tok, body: { ref, text: "نعم نستطيع خلال 10 أيام بنفس السعر." } });
    assert.equal(s.status, 201); assert.equal(s.j.buyer_notified, true);
    const toBuyer = n.to(BUYER.email).pop();
    assert.match(toBuyer.text, /رسالة من مصنع الألمنيوم الأول على طلبك/); assert.match(toBuyer.text, /نعم نستطيع خلال 10 أيام بنفس السعر\./);
    assert.ok(toBuyer.text.includes(`${SITE}/track.html#${ref}&t=${t}`)); assert.equal(toBuyer.reply_to, INBOX);
    assert.equal(tagOf(toBuyer.subject), tagOf(quoteMail.subject), "the buyer's side of the same thread");
    noAddr(toBuyer, SUP, "alu-member", "أحمد علي");
    const v2 = await buyer(env, `/api/inquiries/${ref}/orders?t=${t}`);
    assert.deepEqual(v2.j.threads[0].messages.map(x => x.side), ["buyer", "supplier"]);
    /* refusals: another request's thread, a wrong token, a member who did not answer, a non-member */
    assert.equal((await buyer(env, `/api/inquiries/${ref}/messages`, { method: "POST", body: { t, thread: "a".repeat(16), text: "مرحبا" } })).status, 404);
    assert.equal((await buyer(env, `/api/inquiries/${ref}/messages`, { method: "POST", body: { t: "x".repeat(32), thread: th.id, text: "مرحبا" } })).status, 404);
    assert.equal((await meReq(env, "/api/me/requests/message", { method: "POST", token: tok2, body: { ref, text: "نحن أيضاً نورّد" } })).j.code, "answer_first");
    assert.equal((await meReq(env, "/api/me/requests/message", { method: "POST", body: { ref, text: "مرحبا" } })).status, 401);
    /* after the purchase order the thread stays, on «أوامر الشراء» too */
    assert.equal((await buyer(env, `/api/inquiries/${ref}/quotes/${q.quote_id}/accept`, { method: "POST", body: { t } })).status, 201);
    const po = await J(await handleMeOrders(rq("/api/me/orders", { token: tok }), env));
    assert.equal(po.j.as_supplier[0].thread.messages.length, 2); assert.equal(po.j.as_supplier[0].thread.can_write, true);
    assert.deepEqual(msgs(env).map(m => [m.side, m.via, m.notified]), [["buyer", "web", 1], ["supplier", "web", 1]]);
  } finally { n.restore(); }
});

test("contact details are refused both ways with the existing contact_in_text message: nothing stored, nothing sent", async () => {
  const { env, n, ref, tok, t } = await setup();
  try {
    const th = (await buyer(env, `/api/inquiries/${ref}/orders?t=${t}`)).j.threads[0], before = n.mail.length;
    for (const text of ["اتصل بي 0501234567", "راسلني على buyer@buyer-co.ae", "واتساب 55 123 45", "www.buyer-co.ae", "insta: buyer_co", "call me +971 50 123 4567"]) {
      const b = await buyer(env, `/api/inquiries/${ref}/messages`, { method: "POST", body: { t, thread: th.id, text } });
      assert.deepEqual([b.status, b.j.code], [400, "contact_in_text"], text); assert.equal(b.j.error, `${CONTACT_MSG_TEXT.ar} / ${CONTACT_MSG_TEXT.en}`);
      const s = await meReq(env, "/api/me/requests/message", { method: "POST", token: tok, body: { ref, text } });
      assert.deepEqual([s.status, s.j.code], [400, "contact_in_text"], text);
    }
    assert.equal(msgs(env).length, 0); assert.equal(n.mail.length, before, "nothing sent");
    /* a quantity, a date, a size and the request's own reference are not contacts */
    assert.equal((await buyer(env, `/api/inquiries/${ref}/messages`, { method: "POST", body: { t, thread: th.id, text: `الطلب ${ref}: 500 قطعة بمقاس 6000 مم قبل 2026-12-20` } })).status, 201);
  } finally { n.restore(); }
});

test("an e-mail reply with the thread's token (in the subject, or in the inbox+<token>@ address) is relayed: only the new text, never the automatic answer", async () => {
  const { env, n, ref, tok, quoteMail } = await setup({ over: { RELAY_SUBADDRESS: "1" } });
  try {
    /* with Subaddressing on, the quote e-mail's Reply-To is the thread's plus-address */
    const tb = tagOf(quoteMail.subject);
    assert.equal(quoteMail.reply_to, INBOX.replace("@", "+" + tb + "@")); assert.equal(relayAddress({ RELAY_SUBADDRESS: "1" }, tb), quoteMail.reply_to);
    /* the subject variant: the buyer replies to the e-mail (to the plain inbox@), the quoted history and his signature are cut */
    const before = n.mail.length;
    const r1 = await one(env, { from: BUYER.email, name: "Salem", subject: "Re: " + quoteMail.subject,
      body: "نوافق على السعر، متى يمكن التوريد؟\n\nBest regards\nسالم المشتري\n+971 50 123 4567\n\nOn Mon, 1 Dec 2026 at 10:00, منصة صنع في قطر <no-reply@madeinqatar.qa> wrote:\n> عرض سعر من مصنع الألمنيوم الأول\n> 0501234567" });
    assert.deepEqual([r1.status, r1.reason, r1.body, r1.from_addr, r1.subject], ["skipped", "relayed", "", "", ""], "settled and emptied");
    const sent1 = n.mail.slice(before);
    assert.deepEqual(sent1.map(m => m.to[0]).sort(), [TEAM, SUP].sort(), "the supplier and the team's copy — no automatic answer to the buyer");
    const toSup = sent1.find(m => m.to[0] === SUP);
    assert.match(toSup.text, /نوافق على السعر، متى يمكن التوريد؟\n\nBest regards\n/); assert.doesNotMatch(toSup.text, /0501234567|123 4567|wrote:/);
    noAddr(toSup, BUYER.email, "buyer-co.ae");
    const ts = tagOf(toSup.subject);
    assert.equal(toSup.reply_to, INBOX.replace("@", "+" + ts + "@"));
    /* the subaddress variant: the supplier replies to inbox+<token>@ — a subject without the tag */
    const b2 = n.mail.length;
    const r2 = await one(env, { from: SUP, to: toSup.reply_to, subject: "Re: رسالة من المشتري", body: "نعم، التوريد خلال 10 أيام.\n\n-- \nمصنع الألمنيوم الأول\nsales@alu-member.ae" });
    assert.equal(r2.reason, "relayed");
    const toBuyer = n.mail.slice(b2).find(m => m.to[0] === BUYER.email);
    assert.match(toBuyer.text, /نعم، التوريد خلال 10 أيام\./); noAddr(toBuyer, SUP, "alu-member.ae");
    assert.ok(!n.mail.slice(b2).some(m => m.to[0] === SUP), "no automatic answer to the supplier");
    /* the relayed copy of the team's mailbox (From = the relay address, the customer in Reply-To, the relay authenticated) */
    const DKIM = ["authentication-results", "mx.cloudflare.net; dkim=pass header.d=madeinegyptgate.com header.s=resend; dmarc=pass header.from=madeinegyptgate.com"];
    const r3 = await one(env, { from: RELAY_FROM, name: "Janna", replyTo: BUYER.email, subject: "Re: " + quoteMail.subject, body: "شكراً، ننتظر أمر الشراء.", headers: [DKIM, ["feedback-id", "1.eu-west-1.x:AmazonSES"]] });
    assert.equal(r3.reason, "relayed");
    assert.deepEqual(msgs(env).map(m => [m.side, m.via]), [["buyer", "email"], ["supplier", "email"], ["buyer", "email"]]);
    const v = await buyer(env, `/api/inquiries/${ref}/orders?t=${await trackSig(env, ref)}`);
    assert.deepEqual(v.j.threads[0].messages.map(m => m.text), ["نوافق على السعر، متى يمكن التوريد؟\n\nBest regards", "نعم، التوريد خلال 10 أيام.", "شكراً، ننتظر أمر الشراء."]);
    assert.equal(r1.reason + r2.reason + r3.reason, "relayedrelayedrelayed");
    /* both places are read (the plus-address first); the relay works while the automatic answers are switched off */
    assert.deepEqual(tokensIn({ env_to: toSup.reply_to, headers: [], subject: "x [ref:" + tb + "]" }), [ts, tb]);
    env.INBOX_AUTO_REPLY = "0";
    assert.equal((await one(env, { from: BUYER.email, subject: "Re: " + quoteMail.subject, body: "تمام." })).reason, "relayed");
  } finally { n.restore(); }
});

test("ignored: another writer, the other side's token, a forged token, an automatic reply; contact details → not relayed, the writer told once a day", async () => {
  const { env, n, ref, quoteMail } = await setup();
  try {
    const tb = tagOf(quoteMail.subject), th = (await tokenCheck(env, tb)).id, ts = await threadToken(env, th, "supplier");
    const before = n.mail.length;
    assert.equal((await one(env, { from: "someone@third-co.example", subject: "Re: [ref:" + tb + "]", body: "أنا مشترٍ آخر" })).reason, "relay_wrong_sender");
    assert.equal((await one(env, { from: SUP, subject: "Re: [ref:" + tb + "]", body: "المورّد برمز المشتري" })).reason, "relay_wrong_sender", "the buyer's token, the supplier's mailbox");
    assert.equal((await one(env, { from: BUYER.email, subject: "Re: [ref:" + ts + "]", body: "المشتري برمز المورّد" })).reason, "relay_wrong_sender");
    assert.equal((await one(env, { from: BUYER.email, subject: "Re: [ref:" + th + "b" + "0".repeat(20) + "]", body: "رمز مزوّر" })).reason, "relay_bad_token");
    assert.equal((await one(env, { from: BUYER.email, to: INBOX.replace("@", "+" + th + "b" + "f".repeat(20) + "@"), subject: "Re: hi", body: "رمز مزوّر" })).reason, "relay_bad_token");
    assert.equal((await one(env, { from: BUYER.email, subject: "Automatic reply: " + quoteMail.subject, body: "I am out of the office.", headers: [["auto-submitted", "auto-replied"]] })).reason, "auto_submitted");
    assert.equal((await one(env, { from: "mailer-daemon@buyer-co.ae", subject: "Undeliverable: [ref:" + tb + "]", body: "x" })).reason, "robot_sender");
    assert.equal((await one(env, { from: BUYER.email, subject: "Re: [ref:" + tb + "]", body: "x", headers: [["authentication-results", "mx.cloudflare.net; dmarc=fail header.from=buyer-co.ae"]] })).reason, "dmarc_fail");
    assert.equal(n.mail.length, before, "nothing sent for any of them — no relay, no automatic answer");
    /* contact details: not relayed; the buyer learns why ONCE a day */
    const c1 = await one(env, { from: BUYER.email, subject: "Re: [ref:" + tb + "]", body: "اتصلوا بي على 0501234567 للتفاصيل" });
    assert.equal(c1.reason, "relay_contact");
    const told = n.mail.slice(before);
    assert.equal(told.length, 1); assert.deepEqual(told[0].to, [BUYER.email]); assert.ok(told[0].text.includes(CONTACT_MSG_TEXT.ar));
    assert.equal(tagOf(told[0].subject), tb); assert.equal(told[0].headers["Auto-Submitted"], "auto-replied"); noAddr(told[0], SUP);
    assert.equal((await one(env, { from: BUYER.email, subject: "Re: [ref:" + tb + "]", body: "واتساب 0501234567" })).reason, "relay_contact");
    assert.equal(n.mail.length, before + 1, "told once");
    assert.equal(msgs(env).length, 0, "nothing stored");
    /* the text helper: quoted history and signature cut, the message itself kept */
    assert.equal(relayText("موافق.\n\nSent from my iPhone\n\n> old"), "موافق.");
    assert.equal(relayText("شكراً\nنوافق على السعر"), "شكراً\nنوافق على السعر");
    void ref;
  } finally { n.restore(); }
});

test("fail-soft without schema/relay.sql: the quote e-mail keeps the team's mailbox, the pages show no box, the endpoints answer 503 relay_off, a token mail gets no answer", async () => {
  const { env, n, ref, tok, t, quoteMail } = await setup({ drop: true });
  try {
    assert.equal(quoteMail.reply_to, TEAM); assert.equal(tagOf(quoteMail.subject), ""); assert.ok(quoteMail.text.includes(BUYER_REPLY.ar));
    const v = await buyer(env, `/api/inquiries/${ref}/orders?t=${t}`);
    assert.equal(v.status, 200); assert.equal(v.j.messages_on, false); assert.deepEqual(v.j.threads, []); assert.equal(v.j.quotes[0].thread_id, "");
    assert.deepEqual([(await buyer(env, `/api/inquiries/${ref}/messages`, { method: "POST", body: { t, thread: "a".repeat(16), text: "مرحبا" } })).j.code], ["relay_off"]);
    const lr = await meReq(env, "/api/me/requests", { token: tok });
    assert.equal(lr.status, 200); assert.equal(lr.j.requests.find(x => x.ref === ref).thread, undefined);
    assert.deepEqual(await meReq(env, "/api/me/requests/message", { method: "POST", token: tok, body: { ref, text: "مرحبا" } }).then(r => [r.status, r.j.code]), [503, "relay_off"]);
    const tokb = await threadToken(env, "abcdefghjkmnpqrs", "buyer"), before = n.mail.length;
    assert.equal((await one(env, { from: BUYER.email, subject: "Re: [ref:" + tokb + "]", body: "نوافق" })).reason, "relay_off");
    assert.equal(n.mail.length, before, "no automatic answer either");
  } finally { n.restore(); _resetRelayOn(); }
});

import { relayMailOn as _relayMailOnQa } from "../_lib/relay.js";
test("Qatar: the relay Reply-To stays OFF until the owner sets RELAY_EMAIL = 1 (madeinqatar.qa has no Email Routing yet)", () => {
  assert.equal(_relayMailOnQa({}), false);
  assert.equal(_relayMailOnQa({ RELAY_EMAIL: "0" }), false);
  assert.equal(_relayMailOnQa({ RELAY_EMAIL: "1" }), true);
});
