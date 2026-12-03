// node --test functions/_tests/*.test.mjs — owner 2026-12-03 («عايز تخلي المساعدين يبقي عندهم فحص لل spam او ال hack»): a phishing
// e-mail or a dangerous attachment at the platform's mailbox gets no automatic answer and is never relayed, the team gets «⚠️ رسالة
// مشبوهة» with the reason only; a request full of spam links is refused; a bank receipt that hides code is refused and served sandboxed.
// The rows are written exactly as worker-inbox/ writes them (the entry «x-mig-guard» = what the e-mail Worker found in the bytes / HTML).
// D1 = node:sqlite with every schema/*.sql; fetch is mocked (never a real e-mail).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { envOf, call, signupBody } from "./pay-helpers.mjs";
import { inboxRun, P } from "../_lib/inbox-auto.js";
import { mailSigns, suspiciousAlert, workerSigns, SUSP_LIM } from "../_lib/mail-guard.js";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { onRequest as pay } from "../api/pay/[[path]].js";
import { reviewKey } from "../_lib/pay-bank.js";

/* an empty directory index where the platform has one (lookup.js); the others read their directory elsewhere */
try { const L = await import("../_lib/lookup.js"); if (typeof L.setIndex === "function") L.setIndex({ factories: [], products: [], tenders: [], rfqs: [], projects: [], news: [], zones: [] }); } catch (e) { /* no index module */ }
const T0 = Date.UTC(2026, 11, 3, 9, 0), OWN = P.own[0];
function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; } };
}
const env0 = over => envOf({ RESEND_API_KEY: "re_test_dummy", ...(over || {}) });
let SEQ = 0;
async function put(env, { from, name = "", subject = "", body = "", headers = [], atts = [], to = "inbox@reply." + OWN }) {
  const H = [["message-id", `<g-${++SEQ}@sender.example>`], ...headers];
  const r = await env.DB.prepare(`INSERT INTO inbox_queue (msg_key, env_from, env_to, from_addr, from_name, reply_to, subject, headers, body, attachments, raw_size, received_at, status)
      VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?, 2000, ?, 'pending')`)
    .bind("g" + SEQ, "fwd@mailserver.example", to, from, name, subject, JSON.stringify(H), body, JSON.stringify(atts), new Date(T0).toISOString()).run();
  return r.meta.last_row_id;
}
async function one(env, msg) { const id = await put(env, msg); await inboxRun(env, T0); return env.DB.prepare("SELECT * FROM inbox_queue WHERE id = ?").bind(id).first(); }
const alertsOnly = mail => mail.every(m => /^⚠️ رسالة مشبوهة/.test(m.subject) && /^info@/.test(m.to[0]) && !m.attachments);

test("a phishing e-mail with an .html attachment → no automatic answer; the team gets «⚠️ رسالة مشبوهة» with the reason only, no attachment, no link; once a day", async () => {
  const env = env0(), n = net();
  try {
    const r = await one(env, { from: "billing@secure-pay.example", name: "Accounts", subject: "Your invoice", body: "Open the attached invoice to see the amount.",
      atts: [["Invoice-2026.html", "text/html", "attachment"]] });
    assert.deepEqual([r.status, r.reason], ["skipped", "suspicious_attachment"]);
    assert.equal(n.mail.length, 1); assert.ok(alertsOnly(n.mail));
    const a = n.mail[0];
    assert.match(a.text, /نطاق المرسل: secure-pay\.example/); assert.match(a.text, /Sender's domain: secure-pay\.example/);
    assert.ok(!/Invoice-2026|billing@/.test(a.text + a.html), "no attachment name, no address");
    await one(env, { from: "billing@secure-pay.example", subject: "Your invoice", body: "x", atts: [["Invoice-2026.html", "text/html", "attachment"]] });
    assert.equal(n.mail.length, 1, "the same domain, place and reason: one alert a day");
    assert.equal(env.DB.rows("SELECT kind FROM mail_log").map(x => x.kind).join(), "guard_alert");
  } finally { n.restore(); }
});

test("what the e-mail Worker found in the bytes (a program behind «.pdf», an encrypted archive) → suspicious; an ordinary message is still answered", async () => {
  const env = env0(), n = net();
  try {
    for (const g of ["dangerous_attachment", "encrypted_archive", "pdf_active"]) {
      const r = await one(env, { from: `ali${g.length}@factory.example`, subject: "طلب عرض سعر", body: "نرجو عرض سعر", headers: [["x-mig-guard", g]], atts: [["receipt.pdf", "application/pdf", "attachment"]] });
      assert.deepEqual([r.status, r.reason], ["skipped", "suspicious_attachment"], g);
    }
    assert.ok(alertsOnly(n.mail));
    const before = n.mail.length;
    const ok = await one(env, { from: "buyer@factory-co.example", name: "Ali", subject: "طلب عرض سعر", body: "نحتاج 500 برميل بلاستيك سعة 220 لتر، برجاء التواصل." });
    assert.equal(ok.status, "sent", ok.reason); assert.equal(n.mail.length, before + 1); assert.equal(n.mail.at(-1).to[0], "buyer@factory-co.example");
  } finally { n.restore(); }
});

test("phishing signs: a link that shows one site and goes to another (from the Worker), the platform's name from an outside domain → no answer + alert", async () => {
  const env = env0(), n = net();
  try {
    const r = await one(env, { from: "support@platform-support.example", name: P.en, subject: "Update your company data", body: "Please update your company data on the platform.", headers: [["x-mig-guard", "href_mismatch"]] });
    assert.deepEqual([r.status, r.reason], ["skipped", "phishing_signs"]);
    assert.equal(n.mail.length, 1); assert.ok(alertsOnly(n.mail)); assert.match(n.mail[0].text, /a link whose text shows one site and leads to another/);
    assert.match(n.mail[0].text, /the platform's name shown as the sender from an outside address/);
  } finally { n.restore(); }
});

test("mailSigns / workerSigns: a sender cannot add an unknown sign; an archive counts only for a non-member; a lookalike of the platform's domain", () => {
  assert.deepEqual(workerSigns([{ key: "x-mig-guard", value: "dangerous_attachment,evil,href_mismatch" }]), ["dangerous_attachment", "href_mismatch"]);
  const m = { headers: [], attachments: [{ filename: "photos.zip", mimeType: "application/zip", disposition: "attachment" }], subject: "x", text: "y" };
  assert.deepEqual(mailSigns(m, { sender: "a@b.example" }), ["archive"]); assert.deepEqual(mailSigns(m, { sender: "a@b.example", member: true }), []);
  const look = OWN.replace(/^madein/, "madein-").replace(/\.([a-z.]+)$/, "-gate.com");
  assert.ok(mailSigns({ headers: [], attachments: [], subject: "Account", text: "Hello" }, { sender: "info@" + look, own: P.own }).includes("lookalike_sender"), look);
  assert.deepEqual(mailSigns({ headers: [], attachments: [], subject: "Hello", text: "Hi" }, { sender: "info@" + OWN, displayName: P.en, own: P.own }), []);
});

test("the alert: SUSPICIOUS_ALERTS = 0 stops it, an unknown reason sends nothing, it never throws", async () => {
  const n = net();
  try {
    assert.equal((await suspiciousAlert(env0({ SUSPICIOUS_ALERTS: "0" }), { to: "info@" + OWN, reasons: ["phishing"] })).skipped, "feature_off");
    assert.equal((await suspiciousAlert(env0(), { to: "info@" + OWN, reasons: ["nope"] })).skipped, "no_reason");
    assert.equal((await suspiciousAlert({}, { reasons: ["phishing"] })).skipped, "no_mailbox");
    assert.equal(n.mail.length, 0); assert.ok(SUSP_LIM.perDay >= 10);
  } finally { n.restore(); }
});

test("a request whose message is links + phishing wording → 400 spam_suspected (Arabic + English); an ordinary one passes", async () => {
  const env = env0(), n = net();
  try {
    const bad = await call(inquiries, env, "/api/inquiries", { method: "POST", body: { kind: "contact", name: "Visitor", email: "v@visitor.example", message: "تم تعليق حسابك! اضغط على الرابط https://bit.ly/x1 و https://198.51.100.7/login لتأكيد حسابك" } });
    assert.equal(bad.status, 400); assert.equal(bad.data.code, "spam_suspected");
    assert.match(bad.data.error, /روابط أو عبارات شبيهة.* \/ The message has links or wording typical of spam/);
    const ok = await call(inquiries, env, "/api/inquiries", { method: "POST", body: { kind: "contact", name: "Visitor", email: "v@visitor.example", message: "نرغب في معرفة طريقة التسجيل في المنصة." } });
    assert.ok(ok.status === 200 || ok.status === 201, String(ok.status));
  } finally { n.restore(); }
});

test("a bank receipt: an image that hides a script, a PDF with JavaScript, a double extension → refused with an Arabic + English reason; a clean one is served sandboxed", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_not_real", TEAM_EMAIL: "team@example.com" }), n = net();
  try {
    const s = await call(inquiries, env, "/api/inquiries", { method: "POST", body: signupBody({ plan: "partner" }) });
    const t = s.data.invoice.pay_url.split("#inv=")[1], inv = env.DB.rows("SELECT * FROM invoices WHERE no = ?", s.data.invoice.no)[0];
    const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    const proof = (bytes, type, name) => call(pay, env, "/api/pay/proof", { method: "POST", body: { t, file: Buffer.from(bytes).toString("base64"), type, name, note: "x" } });
    let r = await proof(Buffer.concat([PNG, Buffer.from("<script>fetch('https://evil.example')</script>")]), "image/png", "receipt.png");
    assert.deepEqual([r.status, r.data.code, r.data.why], [422, "unsafe_file", "hidden_script"]); assert.match(r.data.error, /شيفرة مخفية .* \/ The file contains hidden code/);
    r = await proof(Buffer.from("%PDF-1.4\n1 0 obj << /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >> endobj\n%%EOF\n", "latin1"), "application/pdf", "receipt.pdf");
    assert.deepEqual([r.status, r.data.why], [422, "pdf_active"]);
    r = await proof(PNG, "image/png", "receipt.pdf.png.exe");
    assert.ok(r.status === 422 && (r.data.why === "bad_name" || r.data.code === "bad_type"), JSON.stringify(r.data));
    r = await proof(PNG, "image/png", "receipt.png");
    assert.equal(r.status, 200, JSON.stringify(r.data));
    const f = await call(pay, env, `/api/pay/proof-file?i=${inv.id}&k=${await reviewKey(env, inv.id)}&n=1`);
    assert.equal(f.status, 200); assert.equal(f.res.headers.get("X-Content-Type-Options"), "nosniff"); assert.match(f.res.headers.get("Content-Security-Policy") || "", /sandbox/);
  } finally { n.restore(); }
});

test("no code path fetches a link someone sent: the guard modules have no fetch()", () => {
  for (const f of ["file-guard.js", "link-guard.js", "mail-guard.js"]) assert.ok(!/\bfetch\s*\(/.test(readFileSync(new URL("../_lib/" + f, import.meta.url), "utf8")), f);
});
