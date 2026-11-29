// cd worker-inbox && npm ci && npm test — the e-mail Worker (src/index.js): a forwarded copy of the platform mailbox → ONE row of
// inbox_queue (the real schema/*.sql on node:sqlite) → the ping of POST /api/mail/inbox-run; never a reject, never an exception; and the
// two halves together: the row the Worker wrote is answered by the site (functions/_lib/inbox-auto.js). fetch is mocked: no real e-mail
// and no real request leaves.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { store, ping, htmlToText, LIM } from "../src/index.js";
import { D1 } from "../../functions/_tests/pay-helpers.mjs";
import { inboxRun, messageOf } from "../../functions/_lib/inbox-auto.js";
import { setIndex } from "../../functions/_lib/lookup.js";

setIndex({ factories: [], products: [], tenders: [], rfqs: [], projects: [], news: [], zones: [] });
const INBOX = "inbox@reply.madeinqatar.qa", SITE = "https://madeinqatar.qa", MAILBOX = "info@madeinqatar.qa";
const b64 = s => Buffer.from(s, "utf8").toString("base64");
const subj = s => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
/* a forwarded copy as the mail server re-sends it: the writer's From kept, the envelope is the forwarder's */
function raw({ from, subject = "", body = "", html = "", headers = [], attach = null, replyTo = "", id = "<orig-123@sender.example>" }) {
  const head = [...headers, `From: ${from}`, `To: ${MAILBOX}`, `Subject: ${subj(subject)}`, ...(id ? [`Message-ID: ${id}`] : []), "MIME-Version: 1.0", ...(replyTo ? [`Reply-To: ${replyTo}`] : [])];
  if (html) return [...head, "Content-Type: text/html; charset=utf-8", "Content-Transfer-Encoding: base64", "", b64(html), ""].join("\r\n");
  if (!attach) return [...head, "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", b64(body), ""].join("\r\n");
  return [...head, 'Content-Type: multipart/mixed; boundary="BND"', "", "--BND", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", b64(body),
    "--BND", `Content-Type: application/pdf; name="${attach}"`, `Content-Disposition: attachment; filename="${attach}"`, "Content-Transfer-Encoding: base64", "", b64("%PDF-1.4 x"), "--BND--", ""].join("\r\n");
}
function fakeEmail(o, { from = "srs0=ab=cd=sender.example=x@mailserver.example", to = INBOX } = {}) {
  const bytes = new TextEncoder().encode(typeof o === "string" ? o : raw(o));
  const m = { from, to, rawSize: bytes.length, rejected: null, headers: new Headers(), raw: new ReadableStream({ start(c) { c.enqueue(bytes); c.close(); } }), setReject(r) { m.rejected = r; } };
  return m;
}
const envOf = over => ({ DB: new D1(), SITE_ORIGIN: SITE, SITE_FALLBACK: "https://madeinqatargate.pages.dev", ...(over || {}) });
function net(answer) {
  const calls = [], mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    calls.push({ url: String(u), method: init.method || "GET", body: init.body || "" });
    return answer ? answer(String(u)) : new Response('{"ok":true}', { status: 200 });
  };
  return { calls, mail, restore() { globalThis.fetch = real; } };
}
const ctxOf = () => { const bg = []; return { bg, waitUntil(p) { bg.push(p); } }; };
const UPDATE = { from: "Gulf Alu <GulfAlu2010@gmail.com>", subject: "تحديث عنوان مصنع الخليج للألمنيوم", replyTo: "Office <office@gmail.com>",
  body: "السلام عليكم،\nنرجو تحديث العنوان القديم لشركتنا في المنصة.\n\nمصنع الخليج للألمنيوم",
  headers: ["Authentication-Results: mx.cloudflare.net; spf=pass smtp.mailfrom=mailserver.example", "Authentication-Results: mx.mailserver.example; dkim=pass header.d=gmail.com; dmarc=pass header.from=gmail.com",
    "Received-SPF: pass (mx.cloudflare.net)", "X-Mailer: something", "Received: from a by b"] };

test("email(): one row of inbox_queue with what the decision reads, then the ping; never a reject", async () => {
  const env = envOf(), n = net(), ctx = ctxOf();
  try {
    const m = fakeEmail(UPDATE);
    const r = await worker.email(m, env, ctx);
    await Promise.all(ctx.bg);
    assert.equal(r.stored, true); assert.equal(m.rejected, null);
    const rows = env.DB.rows("SELECT * FROM inbox_queue");
    assert.equal(rows.length, 1);
    const q = rows[0];
    assert.deepEqual([q.status, q.env_from, q.env_to, q.from_addr, q.from_name, q.reply_to, q.subject], ["pending", "srs0=ab=cd=sender.example=x@mailserver.example", INBOX, "gulfalu2010@gmail.com", "Gulf Alu", "office@gmail.com", "تحديث عنوان مصنع الخليج للألمنيوم"]);
    assert.match(q.body, /^السلام عليكم،\nنرجو تحديث العنوان القديم/);
    assert.equal(q.raw_size, m.rawSize); assert.match(q.received_at, /^\d{4}-\d\d-\d\dT/); assert.match(q.msg_key, /^[0-9a-f]{40}$/);
    const H = JSON.parse(q.headers);
    assert.deepEqual(H.filter(h => h[0] === "authentication-results").map(h => h[1].split(";")[0]), ["mx.cloudflare.net", "mx.mailserver.example"], "topmost first");
    assert.ok(H.some(h => h[0] === "received-spf") && H.some(h => h[0] === "message-id" && h[1] === "<orig-123@sender.example>"));
    assert.ok(!H.some(h => ["x-mailer", "received", "from", "to", "subject"].includes(h[0])), "only the headers the decision reads");
    assert.deepEqual(JSON.parse(q.attachments), []);
    assert.deepEqual(n.calls, [{ url: SITE + "/api/mail/inbox-run", method: "POST", body: "{}" }]);
    // the same copy delivered twice is stored once (and not pinged again)
    const again = await worker.email(fakeEmail(UPDATE), env, ctxOf());
    assert.deepEqual([again.stored, again.reason], [false, "duplicate"]);
    assert.equal(env.DB.rows("SELECT COUNT(*) AS n FROM inbox_queue")[0].n, 1); assert.equal(n.calls.length, 1);
  } finally { n.restore(); }
});

test("attachment names and types (never the file), the HTML part as text, the 20 KB limit, list headers", async () => {
  const env = envOf(), n = net();
  try {
    await worker.email(fakeEmail({ from: "Accounts <billing@payments-portal.example>", subject: "Payment Successful", body: "Your payment was successful.", attach: "payment-receipt .pdf", id: "<a1@x.example>" }), env, ctxOf());
    await worker.email(fakeEmail({ from: "News <news@list.example>", subject: "Offers", html: "<style>p{}</style><p>Hello&nbsp;<b>there</b></p><p>" + "x".repeat(30000) + "</p>", headers: ["List-Unsubscribe: <https://list.example/u>", "Precedence: bulk"], id: "<a2@x.example>" }), env, ctxOf());
    const [a, b] = env.DB.rows("SELECT * FROM inbox_queue ORDER BY id");
    assert.deepEqual(JSON.parse(a.attachments), [["payment-receipt .pdf", "application/pdf", "attachment"]]);
    assert.ok(!a.attachments.includes("%PDF") && !a.body.includes("%PDF"));
    assert.match(b.body, /^Hello there\n/); assert.equal(b.body.length, LIM.body);
    assert.deepEqual(messageOf(b).headers.filter(h => /^list-|^precedence$/.test(h.key)).map(h => h.key), ["list-unsubscribe", "precedence"]);
    assert.equal(htmlToText("<div>a</div><script>x()</script><br>b &amp; c"), "a\n\nb & c");
  } finally { n.restore(); }
});

test("dropped quietly, never rejected and never thrown: over 10 MiB, a flood, no database, no table, an unreadable message, a dead site", async () => {
  const n = net(() => { throw new Error("down"); });
  try {
    const big = fakeEmail(UPDATE); big.rawSize = 11 * 1024 * 1024;
    const env = envOf();
    assert.deepEqual(await worker.email(big, env, ctxOf()), { stored: false, reason: "too_large" }); assert.equal(big.rejected, null);
    assert.equal((await store(fakeEmail(UPDATE), {})).reason, "db_off");
    assert.equal((await store(fakeEmail(UPDATE), { DB: new D1({ schema: false }) })).reason, "store_off");
    assert.equal((await store({ from: "a@b.example", to: INBOX }, env)).reason, "no_message");
    const bad = fakeEmail(UPDATE); bad.raw = new ReadableStream({ start(c) { c.error(new Error("stream")); } });
    assert.equal((await worker.email(bad, env, ctxOf())).stored, false);
    assert.equal(env.DB.rows("SELECT COUNT(*) AS n FROM inbox_queue")[0].n, 0);
    // a flood: the rows of the last 24 hours are counted first
    const t = new Date().toISOString();
    env.DB.db.exec("BEGIN"); const ins = env.DB.db.prepare("INSERT INTO inbox_queue (received_at) VALUES (?)"); for (let i = 0; i < LIM.perDay; i++) ins.run(t); env.DB.db.exec("COMMIT");
    assert.equal((await store(fakeEmail(UPDATE), env)).reason, "flood");
    // a site that does not answer: the message is stored all the same (the site's own follow-up run takes it), both addresses were tried
    const env2 = envOf(), ctx = ctxOf(), m = fakeEmail(UPDATE);
    assert.equal((await worker.email(m, env2, ctx)).stored, true);
    assert.deepEqual(await Promise.all(ctx.bg), [false]); assert.equal(m.rejected, null);
    assert.equal(await ping({ SITE_ORIGIN: "http://not-https.example", SITE_FALLBACK: "" }), false);
  } finally { n.restore(); }
  const n2 = net(u => new Response("{}", { status: u.startsWith(SITE + "/") ? 503 : 200 }));
  try {
    assert.equal(await ping(envOf()), true);
    assert.deepEqual(n2.calls.map(c => c.url), [SITE + "/api/mail/inbox-run", "https://madeinqatargate.pages.dev/api/mail/inbox-run"]);
  } finally { n2.restore(); }
  assert.equal((await worker.fetch()).status, 404);
});

test("the two halves together: the Worker's row is answered ONCE by the site, with the register link and the assistant's live link; a list mail is not", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", AUTH_SECRET: "test-secret-not-real-0123456789" }), n = net();
  try {
    await worker.email(fakeEmail(UPDATE), env, ctxOf());
    await worker.email(fakeEmail({ from: "Sales <sales@list.example>", subject: "Offers", body: "x", headers: ["List-Id: <list.example>"], id: "<l1@x.example>" }), env, ctxOf());
    await worker.email(fakeEmail({ from: "Accounts <billing@payments-portal.example>", subject: "Payment Successful", body: "Dear customer", attach: "payment-receipt .pdf", id: "<p1@x.example>" }), env, ctxOf());
    await worker.email(fakeEmail({ from: `"Us" <${MAILBOX}>`, subject: "loop", body: "x", id: "<o1@x.example>" }), env, ctxOf());
    const r = (await inboxRun(env)).body;
    assert.deepEqual([r.processed, r.answered, r.skipped], [4, 1, 3]);
    assert.deepEqual(env.DB.rows("SELECT reason FROM inbox_queue ORDER BY id").map(x => x.reason), ["sent", "bulk", "suspicious_attachment", "relay_no_reply_to"]);   // our own From with no customer in Reply-To
    assert.equal(n.mail.length, 1);
    const s = n.mail[0];
    assert.deepEqual(s.to, ["gulfalu2010@gmail.com"], "the writer: a Reply-To on a free-mail domain is another person's mailbox");
    assert.equal(s.reply_to, MAILBOX);
    assert.ok(s.text.includes(SITE + "/register.html") && s.text.includes(SITE + "/?live=1"));
    assert.equal(s.headers["In-Reply-To"], "<orig-123@sender.example>"); assert.equal(s.headers["Auto-Submitted"], "auto-replied");
    assert.equal(env.DB.rows("SELECT COUNT(*) AS n FROM inbox_queue WHERE body != '' OR from_addr != '' OR subject != ''")[0].n, 0, "nothing personal stays");
  } finally { n.restore(); }
});

test("a relayed copy (the mail server sends it again through Resend): EVERY Authentication-Results header, the Reply-To address and its name are stored; the site answers the customer", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", AUTH_SECRET: "test-secret-not-real-0123456789" }), n = net();
  try {
    const AUTH = ["ARC-Authentication-Results: i=1; mx.cloudflare.net; dkim=pass header.d=madeinegyptgate.com header.s=resend header.b=AAAA; dmarc=pass header.from=madeinegyptgate.com policy.dmarc=none; spf=pass smtp.mailfrom=send.madeinegyptgate.com",
      "Authentication-Results: mx.cloudflare.net; dkim=pass header.d=amazonses.com header.s=abc header.b=CCCC; dkim=pass header.d=madeinegyptgate.com header.s=resend header.b=AAAA",
      "Authentication-Results: mx.cloudflare.net; dmarc=pass header.from=madeinegyptgate.com policy.dmarc=none; spf=pass smtp.mailfrom=send.madeinegyptgate.com"];
    const COPY = { from: "Janna <janna@madeinegyptgate.com>", replyTo: '"Customer Co" <Buyer@Customer-Co.example>', subject: "Registration", body: "We are a manufacturer and want to receive tenders. How do we register?",
      headers: [...AUTH, "Feedback-ID: 1.eu-west-1.AbCdEf123:AmazonSES"], id: "<0100018f-relay-1@eu-west-1.amazonses.com>" };
    const envelope = { from: "0100018f-bounce@send.madeinegyptgate.com" };
    assert.equal((await worker.email(fakeEmail(COPY, envelope), env, ctxOf())).stored, true);
    const q = env.DB.rows("SELECT * FROM inbox_queue")[0], H = JSON.parse(q.headers);
    assert.deepEqual([q.from_addr, q.from_name, q.reply_to], ["janna@madeinegyptgate.com", "Janna", "buyer@customer-co.example"]);
    assert.deepEqual(H.filter(h => /authentication-results$/.test(h[0])).map(h => h[0]), ["arc-authentication-results", "authentication-results", "authentication-results"], "all of them, in the message's order");
    assert.ok(H.some(h => h[0] === "feedback-id")); assert.deepEqual(H.at(-1), ["reply-to-name", "Customer Co"]);
    const m = messageOf(q);
    assert.deepEqual([m.replyTo, m.replyName], ["buyer@customer-co.example", "Customer Co"]);
    assert.ok(!m.headers.some(h => h.key === "reply-to"), "the Reply-To header itself is not kept: its address has its own column");
    // a message that names no Reply-To has no such entry; a header a sender calls «Reply-To-Name» is not kept
    await worker.email(fakeEmail({ ...COPY, replyTo: "", headers: [...AUTH, "Reply-To-Name: Forged Co"], id: "<relay-2@x.example>" }, envelope), env, ctxOf());
    // the same copy without authentication, and one whose Reply-To is our own mailbox
    await worker.email(fakeEmail({ ...COPY, replyTo: "victim@third.example", headers: ["Feedback-ID: 1.eu-west-1.AbCdEf123:AmazonSES"], id: "<relay-3@x.example>" }, envelope), env, ctxOf());
    await worker.email(fakeEmail({ ...COPY, replyTo: `Team <${MAILBOX}>`, id: "<relay-4@x.example>" }, envelope), env, ctxOf());
    assert.ok(!JSON.parse(env.DB.rows("SELECT headers FROM inbox_queue ORDER BY id")[1].headers).some(h => h[0] === "reply-to-name"));
    const r = (await inboxRun(env)).body;
    assert.deepEqual([r.processed, r.answered, r.skipped], [4, 1, 3]);
    assert.deepEqual(env.DB.rows("SELECT reason FROM inbox_queue ORDER BY id").map(x => x.reason), ["sent", "relay_no_reply_to", "relay_unverified", "relay_no_reply_to"]);
    assert.equal(n.mail.length, 1);
    assert.deepEqual(n.mail[0].to, ["buyer@customer-co.example"], "the customer in Reply-To, although the copy carries Feedback-ID");
    assert.equal(n.mail[0].reply_to, MAILBOX);
    assert.ok(n.mail[0].text.includes(SITE + "/register.html") && n.mail[0].text.includes(SITE + "/?live=1"));
    assert.equal(env.DB.rows("SELECT COUNT(*) AS n FROM inbox_queue WHERE body != '' OR from_addr != '' OR reply_to != '' OR headers != ''")[0].n, 0, "nothing personal stays");
  } finally { n.restore(); }
});
