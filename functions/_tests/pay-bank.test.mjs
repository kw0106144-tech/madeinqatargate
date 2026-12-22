// node --test functions/_tests/*.test.mjs — bank-transfer payment (owner decision 2026-11-26): the customer's receipt upload
// (POST /api/pay/proof), the team e-mail with the receipt attached and the review link, the owner's review key, GET never activates,
// activate (idempotent, activatePlan, the customer's e-mail), reject (reason e-mailed, a new receipt can follow). Resend is mocked.
import test from "node:test";
import assert from "node:assert/strict";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { onRequest as pay } from "../api/pay/[[path]].js";
import { reviewKey, sniff, b64bytes, MAX_PROOF } from "../_lib/pay-bank.js";
import { envOf, call, signupBody } from "./pay-helpers.mjs";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n").toString("base64");
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1]).toString("base64");
const mailEnv = (over = {}) => envOf({ RESEND_API_KEY: "re_test_not_real", TEAM_EMAIL: "team@example.com", ...over });

function mockResend() {
  const sent = [], real = globalThis.fetch; let n = 0;
  globalThis.fetch = async (url, init = {}) => {
    if (String(url) !== "https://api.resend.com/emails") throw new Error("unexpected fetch " + url);
    sent.push({ headers: init.headers, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ id: "mail-" + (++n) }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { sent, restore() { globalThis.fetch = real; } };
}
async function signup(env, plan = "partner", lang = "ar") {
  const r = await call(inquiries, env, "/api/inquiries", { method: "POST", body: signupBody({ plan, lang }) });
  assert.equal(r.status, 201);
  const inv = env.DB.rows("SELECT * FROM invoices WHERE no = ?", r.data.invoice.no)[0];
  return { ...r.data, t: r.data.invoice.pay_url.split("#inv=")[1], id: inv.id, k: await reviewKey(env, inv.id) };
}
const proof = (env, t, file = PNG, type = "image/png", extra = {}) => call(pay, env, "/api/pay/proof", { method: "POST", body: { t, file, type, name: "receipt.png", note: "حوّلنا اليوم", ...extra } });
const rev = (env, i, k) => call(pay, env, `/api/pay/review?i=${i}&k=${k}`);
const act = (env, i, k) => call(pay, env, "/api/pay/activate", { method: "POST", body: { i, k } });
const rej = (env, i, k, reason) => call(pay, env, "/api/pay/reject", { method: "POST", body: { i, k, reason } });

test("receipt upload: validation by magic bytes, size, token, state and the pending limit", async () => {
  const env = envOf(), s = await signup(env);
  assert.equal((await proof(env, "x".repeat(32))).status, 404);
  assert.equal((await proof(env, s.t, PNG, "image/gif")).data.code, "bad_type");
  assert.equal((await proof(env, s.t, JPG, "image/png")).data.code, "bad_type", "declared png, bytes are jpeg");
  assert.equal((await proof(env, s.t, Buffer.from("<html><script>x</script></html>").toString("base64"), "application/pdf")).data.code, "bad_type");
  assert.equal((await proof(env, s.t, "@@not base64@@", "image/png")).data.code, "bad_file");
  const big = Buffer.concat([Buffer.from(PNG, "base64"), Buffer.alloc(MAX_PROOF)]).toString("base64");
  assert.equal((await proof(env, s.t, big)).status, 413);
  assert.equal(env.DB.rows("SELECT * FROM pay_proofs").length, 0);

  const ok = await proof(env, s.t);
  assert.equal(ok.status, 200); assert.deepEqual([ok.data.ok, ok.data.status, ok.data.proofs], [true, "proof_submitted", 1]);
  const again = await proof(env, s.t);
  assert.equal(again.data.repeated, true, "the same file twice is one receipt");
  assert.equal((await proof(env, s.t, "data:application/pdf;base64," + PDF, "application/pdf")).status, 200);
  assert.equal((await proof(env, s.t, JPG, "image/jpg")).status, 200);
  assert.equal((await proof(env, s.t, Buffer.from(Buffer.from(JPG, "base64").toString("binary") + "x", "binary").toString("base64"), "image/jpeg")).data.code, "too_many_proofs");
  const rows = env.DB.rows("SELECT mime, size, status, note, ip_hash FROM pay_proofs ORDER BY created_at, rowid");
  assert.deepEqual(rows.map(r => r.mime), ["image/png", "application/pdf", "image/jpeg"]);
  assert.ok(rows.every(r => r.status === "pending" && r.ip_hash && !r.ip_hash.includes("203.0.113")));
  const v = (await call(pay, env, "/api/pay/invoice?t=" + s.t)).data;
  assert.equal(v.invoice.status, "proof_submitted"); assert.equal(v.review.proofs, 3);
  assert.equal(env.DB.rows("SELECT status FROM invoices")[0].status, "open", "the invoice itself stays open until the owner confirms");
  assert.equal(env.DB.rows("SELECT * FROM members").length, 0, "a receipt activates nothing");
});

test("the team gets the receipt attached, the invoice summary and the review link", async () => {
  const env = mailEnv(), rs = mockResend();
  try {
    const s = await signup(env, "premium");
    rs.sent.length = 0;
    const r = await proof(env, s.t);
    assert.equal(r.status, 200);
    assert.equal(rs.sent.length, 1);
    const m = rs.sent[0].body;
    assert.deepEqual(m.to, ["team@example.com"]); assert.equal(m.reply_to, "info@example.qa");
    assert.equal(m.attachments.length, 1);
    assert.equal(m.attachments[0].content, PNG); assert.equal(m.attachments[0].filename, s.invoice.no + "-receipt-1.png");
    assert.match(m.subject, new RegExp(s.invoice.no));
    for (const x of [s.invoice.no, s.ref, "25,000.00 QAR", "مصنع الاختبار للصناعات", "info@example.qa", "+974 4412 3456", "الباقة المميزة", "حوّلنا اليوم"]) assert.ok(m.text.includes(x), "team mail has " + x);
    const link = `https://madeinqatargate.pages.dev/pay-admin#i=${s.id}&k=${s.k}`;
    assert.ok(m.text.includes(link) && m.html.includes(link.replace(/&/g, "&amp;")), "review link");
    assert.match(m.html, /مراجعة وتفعيل الحساب/);
    assert.match(s.k, /^[0-9a-f]{64}$/);
    assert.equal(env.DB.rows("SELECT mail FROM pay_proofs")[0].mail, "sent:mail-1");
  } finally { rs.restore(); }
});

test("review key: wrong, foreign or missing key refused; no AUTH_SECRET → 503", async () => {
  const env = envOf(), a = await signup(env), b = await signup(env);
  await proof(env, a.t);
  assert.equal((await rev(env, a.id, b.k)).status, 403);
  assert.equal((await rev(env, a.id, "0".repeat(64))).status, 403);
  assert.equal((await rev(env, a.id, "")).status, 403);
  assert.equal((await rev(env, "zzzz", a.k)).status, 403);
  assert.equal((await act(env, a.id, b.k)).status, 403);
  assert.equal((await rej(env, a.id, b.k, "no")).status, 403);
  assert.equal((await call(pay, env, `/api/pay/proof-file?i=${a.id}&k=${b.k}&n=1`)).status, 403);
  assert.equal(env.DB.rows("SELECT status FROM invoices WHERE id = ?", a.id)[0].status, "open");
  const r = await rev({ ...env, AUTH_SECRET: "" }, a.id, a.k);
  assert.equal(r.status, 503); assert.equal(r.data.code, "review_off");
  assert.equal((await call(pay, env, "/api/pay/activate", { method: "POST", body: { i: a.id, k: a.k }, headers: { Origin: "https://evil.example" } })).status, 403);
});

test("GET review and the receipt file never activate anything", async () => {
  const env = envOf(), s = await signup(env);
  await proof(env, s.t); await proof(env, s.t, PDF, "application/pdf");
  const r = await rev(env, s.id, s.k);
  assert.equal(r.status, 200);
  assert.equal(r.data.invoice.no, s.invoice.no); assert.equal(r.data.invoice.review, "proof_submitted");
  assert.equal(r.data.customer.email, "info@example.qa"); assert.equal(r.data.customer.trn, "100123456700003");
  assert.deepEqual(r.data.proofs.map(p => [p.n, p.mime, p.status]), [[1, "image/png", "pending"], [2, "application/pdf", "pending"]]);
  const f = await call(pay, env, `/api/pay/proof-file?i=${s.id}&k=${s.k}&n=1`);
  assert.equal(f.status, 200); assert.equal(f.headers.get("Content-Type"), "image/png"); assert.equal(f.headers.get("Cache-Control"), "no-store, private");
  assert.equal(Buffer.from(await f.res.arrayBuffer()).toString("base64"), PNG);
  const f2 = await call(pay, env, `/api/pay/proof-file?i=${s.id}&k=${s.k}&n=2`);
  assert.equal(f2.headers.get("Content-Type"), "application/pdf");
  assert.equal((await call(pay, env, `/api/pay/proof-file?i=${s.id}&k=${s.k}&n=3`)).status, 404);
  assert.equal((await call(pay, env, `/api/pay/activate?i=${s.id}&k=${s.k}`)).status, 405, "activate is POST only");
  assert.equal(env.DB.rows("SELECT status FROM invoices")[0].status, "open");
  assert.equal(env.DB.rows("SELECT * FROM members").length, 0);
});

test("activate: invoice paid by bank transfer, the plan for a year (activatePlan), the customer e-mailed once; idempotent", async () => {
  const env = mailEnv(), rs = mockResend();
  try {
    const s = await signup(env, "partner", "en");
    await proof(env, s.t);
    rs.sent.length = 0;
    const a = await act(env, s.id, s.k);
    assert.equal(a.status, 200); assert.equal(a.data.already, false); assert.equal(a.data.mailed, true);
    assert.equal(a.data.activation.status, "done");
    const inv = env.DB.rows("SELECT * FROM invoices")[0];
    assert.deepEqual([inv.status, inv.provider, inv.paid_mode, inv.paid_via], ["paid", "bank_transfer", "live", "owner"]);
    const [m] = env.DB.rows("SELECT * FROM members");
    assert.equal(m.email, "info@example.qa"); assert.equal(m.plan, "partner");
    const days = (Date.parse(m.plan_until) - Date.now()) / 86400000;
    assert.ok(days > 364 && days < 366, "about one year: " + days);
    assert.equal(a.data.activation.plan_until, m.plan_until);
    assert.equal(env.DB.rows("SELECT status FROM pay_proofs")[0].status, "accepted");
    assert.equal(rs.sent.length, 1);
    const cm = rs.sent[0].body;
    assert.deepEqual(cm.to, ["info@example.qa"]); assert.match(cm.subject, /Your account is active/);
    assert.match(cm.text, /تم تفعيل حسابك/); assert.match(cm.text, /Core Partner package/); assert.match(cm.text, /6-digit sign-in code/);

    const b = await act(env, s.id, s.k);
    assert.equal(b.status, 200); assert.equal(b.data.already, true); assert.equal(b.data.mailed, false);
    assert.equal(rs.sent.length, 1, "no second customer e-mail");
    assert.equal(env.DB.rows("SELECT * FROM members").length, 1);
    assert.equal(env.DB.rows("SELECT plan_until FROM members")[0].plan_until, m.plan_until);
    assert.equal(env.DB.rows("SELECT paid_at FROM invoices")[0].paid_at, inv.paid_at);
    const v = (await call(pay, env, "/api/pay/invoice?t=" + s.t)).data;
    assert.equal(v.invoice.status, "paid"); assert.equal(v.invoice.method, "bank_transfer"); assert.equal(v.activation.status, "done");
    assert.equal((await proof(env, s.t, PDF, "application/pdf")).data.code, "already_paid");
    assert.equal((await rej(env, s.id, s.k, "too late")).data.code, "already_paid");
    assert.deepEqual(env.DB.rows("SELECT action FROM pay_audit ORDER BY id").map(r => r.action), ["proof", "activate", "mail_activated"]);
  } finally { rs.restore(); }
});

test("activation that fails (accounts table missing) is not announced; the next click finishes it", async () => {
  const env = mailEnv(), rs = mockResend();
  try {
    const s = await signup(env);
    rs.sent.length = 0;
    env.DB.db.exec("ALTER TABLE members RENAME TO members_x");
    const a = await act(env, s.id, s.k);
    assert.equal(a.status, 200); assert.equal(a.data.activation.status, "pending"); assert.equal(a.data.mailed, false);
    assert.equal(rs.sent.length, 0, "no «activated» e-mail before the plan is really set");
    env.DB.db.exec("ALTER TABLE members_x RENAME TO members");
    const b = await act(env, s.id, s.k);
    assert.equal(b.data.activation.status, "done"); assert.equal(b.data.mailed, true);
    assert.equal(env.DB.rows("SELECT plan FROM members")[0].plan, "partner");
  } finally { rs.restore(); }
});

test("reject: receipts rejected, invoice stays open, the reason reaches the customer; a new receipt can follow", async () => {
  const env = mailEnv(), rs = mockResend();
  try {
    const s = await signup(env, "basic");
    await proof(env, s.t);
    rs.sent.length = 0;
    assert.equal((await rej(env, s.id, s.k, "")).data.code, "reason");
    const r = await rej(env, s.id, s.k, "المبلغ المحوّل أقل من الإجمالي");
    assert.equal(r.status, 200); assert.equal(r.data.rejected, 1); assert.equal(r.data.mailed, true);
    assert.equal(env.DB.rows("SELECT status FROM invoices")[0].status, "open");
    assert.equal(env.DB.rows("SELECT status FROM pay_proofs")[0].status, "rejected");
    assert.equal(env.DB.rows("SELECT * FROM members").length, 0);
    const cm = rs.sent[0].body;
    assert.deepEqual(cm.to, ["info@example.qa"]); assert.match(cm.text, /المبلغ المحوّل أقل من الإجمالي/);
    assert.ok(cm.text.includes("/pay#inv=" + s.t)); assert.match(cm.html, /رفع إيصال التحويل/);
    const v = (await call(pay, env, "/api/pay/invoice?t=" + s.t)).data;
    assert.equal(v.invoice.status, "open"); assert.equal(v.review.state, "rejected"); assert.equal(v.review.reason, "المبلغ المحوّل أقل من الإجمالي");
    assert.equal((await proof(env, s.t, PDF, "application/pdf")).status, 200);
    assert.equal((await call(pay, env, "/api/pay/invoice?t=" + s.t)).data.invoice.status, "proof_submitted");
  } finally { rs.restore(); }
});

test("helpers: sniff and base64", () => {
  assert.equal(sniff(Buffer.from(PNG, "base64")), "image/png");
  assert.equal(sniff(Buffer.from(PDF, "base64")), "application/pdf");
  assert.equal(sniff(Buffer.from("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
  assert.equal(sniff(Buffer.from("GIF89a........")), "");
  assert.equal(b64bytes("a"), null); assert.equal(b64bytes(""), null);
  assert.equal(b64bytes("data:image/png;base64," + PNG).b64, PNG);
});
