// node --test functions/_tests/  — /api/pay: public invoice view, checkout → N-Genius (owner 2026-11-28: «Genius»; mocked fetch, never the
// real gateway), return with server-side re-query, idempotent payment marking, amount / reference checks, webhook; without the gateway's
// keys every checkout answers the bank-transfer instructions (the bank transfer flow: pay-bank.test.mjs, invoice-pdf.test.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { onRequest as pay } from "../api/pay/[[path]].js";
import { ngClassify, okPayPage, ngConfig, _clearTokenCache } from "../_lib/pay-ngenius.js";
import { returnQuery } from "../_lib/pay.js";
import { envOf, payEnv, call, signupBody, mockNgenius, OUTLET } from "./pay-helpers.mjs";

async function signup(env, plan = "basic") {
  const r = await call(inquiries, env, "/api/inquiries", { method: "POST", body: signupBody({ plan }) });
  assert.equal(r.status, 201);
  return { ...r.data, t: r.data.invoice.pay_url.split("#inv=")[1] };
}
const view = (env, t, ip) => call(pay, env, "/api/pay/invoice?t=" + t, ip ? { ip } : {});
const checkout = (env, t, lang = "ar") => call(pay, env, "/api/pay/checkout", { method: "POST", body: { t, lang } });
const back = (env, t, ref, extra = "") => call(pay, env, `/api/pay/return/ngenius?t=${t}${ref ? "?ref=" + ref : ""}${extra}`);

test.beforeEach(() => _clearTokenCache());

test("public invoice view: amounts and status, no VAT, no personal data beyond the company; online only with the gateway's keys", async () => {
  const env = envOf(), s = await signup(env, "premium");
  const r = await view(env, s.t);
  assert.equal(r.status, 200);
  const i = r.data.invoice;
  assert.deepEqual([i.no, i.status, i.plan, i.net_minor, i.vat_minor, i.total_minor, i.currency, i.vat_bp], [s.invoice.no, "open", "premium", 2500000, 0, 2500000, "QAR", 0]);
  assert.equal(i.company, "مصنع الاختبار للصناعات");
  const txt = JSON.stringify(r.data);
  for (const pii of ["example.qa", "+974", "أحمد", "100123456700003", "CN-1234567"]) assert.ok(!txt.includes(pii), "no " + pii);
  assert.equal(r.data.online, false); assert.equal(r.data.method, "bank_transfer"); assert.equal(r.data.review.state, "open");
  const on = payEnv(), s2 = await signup(on);
  const r2 = await view(on, s2.t);
  assert.equal(r2.data.online, true); assert.equal(r2.data.method, "ngenius");
  assert.equal((await view(env, "x".repeat(32))).status, 404);
  assert.equal((await view(env, "short")).status, 404);
});

test("checkout without the gateway's keys → 410 bank_transfer_only, nothing sent anywhere", async () => {
  const env = envOf(), s = await signup(env), ng = mockNgenius();
  try {
    const r = await checkout(env, s.t);
    assert.equal(r.status, 410); assert.equal(r.data.code, "bank_transfer_only"); assert.match(r.data.error, /bank transfer only/);
    assert.equal(ng.calls.length, 0);
    assert.equal(env.DB.rows("SELECT * FROM payments").length, 0);
    assert.equal(env.DB.rows("SELECT action FROM pay_audit")[0].action, "checkout_refused");
  } finally { ng.restore(); }
});

test("checkout → N-Genius order in QAR dirhams, sandbox host, our return URL; then return → re-query → paid exactly once", async () => {
  const env = payEnv(), s = await signup(env, "partner"), ng = mockNgenius({ state: "PURCHASED" });
  try {
    const c = await checkout(env, s.t, "en");
    assert.equal(c.status, 200); assert.ok(okPayPage(c.data.redirect_url));
    const tokenCall = ng.calls[0], orderCall = ng.calls[1];
    assert.equal(tokenCall.url, "https://api-gateway.sandbox.ngenius-payments.com/identity/auth/access-token");
    assert.equal(tokenCall.headers.Authorization, "Basic dGVzdC1rZXktbm90LXJlYWwtMDAwMA==");
    assert.equal(orderCall.url, `https://api-gateway.sandbox.ngenius-payments.com/transactions/outlets/${OUTLET}/orders`);
    assert.deepEqual(orderCall.body.amount, { currencyCode: "QAR", value: 5000000 });
    assert.equal(orderCall.body.action, "PURCHASE"); assert.equal(orderCall.body.merchantOrderReference, s.invoice.no); assert.equal(orderCall.body.language, "en");
    assert.equal(orderCall.body.merchantAttributes.redirectUrl, "https://madeinqatargate.pages.dev/api/pay/return/ngenius?t=" + s.t);
    assert.equal(orderCall.body.merchantAttributes.cancelUrl, "https://madeinqatargate.pages.dev/api/pay/return/ngenius?t=" + s.t + "&c=1");
    assert.equal(orderCall.body.emailAddress, "info@example.qa");
    const [p] = env.DB.rows("SELECT * FROM payments");
    assert.equal(p.status, "redirected"); assert.equal(p.mode, "sandbox"); assert.equal(p.amount_minor, 5000000);
    assert.ok(!JSON.stringify(env.DB.rows("SELECT * FROM payments")).match(/card|4111/i));

    // N-Genius appends ?ref= to our URL that already has ?t=
    const r = await back(env, s.t, p.provider_ref);
    assert.equal(r.status, 303); assert.equal(r.headers.get("Location"), "/pay#inv=" + s.t + "&done=1");
    const inv1 = env.DB.rows("SELECT * FROM invoices")[0];
    assert.equal(inv1.status, "paid"); assert.equal(inv1.paid_via, "return"); assert.equal(inv1.paid_mode, "sandbox"); assert.equal(inv1.provider_ref, p.provider_ref);
    assert.ok(ng.calls.some(x => x.method === "GET" && x.url.endsWith("/orders/" + p.provider_ref)), "re-queried server-side");

    // the same return again, and a webhook: no second change
    await back(env, s.t, p.provider_ref);
    const w = await call(pay, env, "/api/pay/webhook/ngenius", { method: "POST", body: { eventName: "PURCHASED", order: { reference: p.provider_ref } } });
    assert.equal(w.status, 200); assert.equal(w.data.result, "duplicate");
    const inv2 = env.DB.rows("SELECT * FROM invoices")[0];
    assert.equal(inv2.paid_at, inv1.paid_at); assert.equal(inv2.updated_at, inv1.updated_at);
    assert.equal(env.DB.rows("SELECT * FROM pay_events WHERE result LIKE 'paid%'").length, 1);

    const v = await view(env, s.t);
    assert.equal(v.data.invoice.status, "paid"); assert.equal(v.data.invoice.sandbox, true); assert.equal(v.data.activation, null, "a sandbox payment activates nothing");
    assert.equal((await checkout(env, s.t)).data.code, "state");
  } finally { ng.restore(); }
});

test("the return URL alone proves nothing: a still-pending order stays open, a failed one is recorded, and nothing is paid", async () => {
  const env = payEnv(), s = await signup(env), ng = mockNgenius({ state: "AWAIT_3DS" });
  try {
    await checkout(env, s.t);
    const [p] = env.DB.rows("SELECT * FROM payments");
    await back(env, s.t, p.provider_ref);
    assert.equal(env.DB.rows("SELECT status FROM invoices")[0].status, "open");
    assert.equal(env.DB.rows("SELECT status FROM payments")[0].status, "pending");
    ng.orders[p.provider_ref].state = "DECLINED";
    await back(env, s.t, p.provider_ref);
    assert.equal(env.DB.rows("SELECT status FROM invoices")[0].status, "open");
    assert.equal(env.DB.rows("SELECT status FROM payments")[0].status, "failed");
    const v = await view(env, s.t);
    assert.equal(v.data.last_attempt.status, "failed"); assert.equal(v.data.online, true);
    // a forged return with a reference we never created changes nothing
    await back(env, s.t, "ord-9999-forged");
    assert.equal(env.DB.rows("SELECT status FROM invoices")[0].status, "open");
  } finally { ng.restore(); }
});

test("cancel on the gateway page (c=1) → the attempt is cancelled, the invoice stays open", async () => {
  const env = payEnv(), s = await signup(env), ng = mockNgenius({ state: "STARTED" });
  try {
    await checkout(env, s.t);
    const [p] = env.DB.rows("SELECT * FROM payments");
    const r = await call(pay, env, `/api/pay/return/ngenius?t=${s.t}&c=1?ref=${p.provider_ref}`);
    assert.equal(r.status, 303);
    assert.equal(env.DB.rows("SELECT status FROM payments")[0].status, "cancelled");
    assert.equal(env.DB.rows("SELECT status FROM invoices")[0].status, "open");
  } finally { ng.restore(); }
});

test("amount or reference mismatch in the re-queried order → rejected, invoice stays open", async () => {
  const env = payEnv(), s = await signup(env), ng = mockNgenius({ state: "PURCHASED" });
  try {
    await checkout(env, s.t);
    const [p] = env.DB.rows("SELECT * FROM payments");
    ng.orders[p.provider_ref].amount = 100;
    await back(env, s.t, p.provider_ref);
    assert.equal(env.DB.rows("SELECT status FROM invoices")[0].status, "open");
    assert.equal(env.DB.rows("SELECT result FROM pay_events")[0].result, "rejected:amount");
    ng.orders[p.provider_ref].amount = 1000000; ng.orders[p.provider_ref].currency = "USD";
    await call(pay, env, "/api/pay/webhook/ngenius", { method: "POST", body: { order: { reference: p.provider_ref } } });
    assert.equal(env.DB.rows("SELECT status FROM invoices")[0].status, "open");
    ng.orders[p.provider_ref].currency = "QAR"; ng.orders[p.provider_ref].merchant = "INV-2000-000001";
    ng.orders[p.provider_ref].state = "CAPTURED";
    await back(env, s.t, p.provider_ref);
    assert.equal(env.DB.rows("SELECT status FROM invoices")[0].status, "open");
    assert.ok(env.DB.rows("SELECT result FROM pay_events").some(r => r.result === "rejected:reference"));
  } finally { ng.restore(); }
});

test("a lost return: the invoice view re-queries the attempt and ends as paid", async () => {
  const env = payEnv(), s = await signup(env), ng = mockNgenius({ state: "PURCHASED" });
  try {
    await checkout(env, s.t);
    env.DB.db.exec("UPDATE payments SET updated_at = '2020-01-01T00:00:00.000Z'");
    const v = await view(env, s.t);
    assert.equal(v.data.invoice.status, "paid");
    assert.equal(env.DB.rows("SELECT paid_via FROM invoices")[0].paid_via, "view");
  } finally { ng.restore(); }
});

test("live mode → the live host; webhook secret enforced when set; unknown orders cause no outbound call", async () => {
  const env = payEnv({ NGENIUS_ENV: "live", NGENIUS_WEBHOOK_SECRET: "hook-secret-for-tests-only" }), s = await signup(env), ng = mockNgenius({ state: "PURCHASED" });
  try {
    await checkout(env, s.t);
    assert.ok(ng.calls.every(c => c.url.startsWith("https://api-gateway.ngenius-payments.com/")));
    const [p] = env.DB.rows("SELECT * FROM payments"); assert.equal(p.mode, "live");
    assert.equal((await call(pay, env, "/api/pay/webhook/ngenius", { method: "POST", body: { order: { reference: p.provider_ref } } })).status, 401);
    const n = ng.calls.length;
    const u = await call(pay, env, "/api/pay/webhook/ngenius", { method: "POST", body: { order: { reference: "ord-unknown-1234" } }, headers: { "X-Webhook-Secret": "hook-secret-for-tests-only" } });
    assert.equal(u.data.result, "ignored"); assert.equal(ng.calls.length, n);
    const w = await call(pay, env, "/api/pay/webhook/ngenius", { method: "POST", body: { order: { reference: p.provider_ref } }, headers: { "X-Webhook-Secret": "hook-secret-for-tests-only" } });
    assert.equal(w.data.result, "paid");
    const inv = env.DB.rows("SELECT * FROM invoices")[0]; assert.equal(inv.paid_mode, "live"); assert.equal(inv.paid_via, "webhook");
    assert.equal((await view(env, s.t)).data.invoice.sandbox, false); assert.equal((await view(env, s.t)).data.activation.status, "done", "a live payment activates the plan");
  } finally { ng.restore(); }
});

test("gateway errors → 502 provider_error, the attempt is marked failed; a foreign payment page is refused", async () => {
  let env = payEnv(), s = await signup(env), ng = mockNgenius({ tokenFail: true });
  try {
    const r = await checkout(env, s.t);
    assert.equal(r.status, 502); assert.equal(r.data.code, "provider_error"); assert.match(r.data.provider_code, /^token:http_401/);
    assert.equal(env.DB.rows("SELECT status FROM payments")[0].status, "failed");
  } finally { ng.restore(); }
  _clearTokenCache();
  env = payEnv(); s = await signup(env); ng = mockNgenius({ href: "https://evil.example/pay" });
  try {
    const r = await checkout(env, s.t);
    assert.equal(r.status, 502); assert.equal(r.data.provider_code, "redirect_url");
  } finally { ng.restore(); }
});

test("checkout: same origin only, POST only, per-invoice attempt limit", async () => {
  const env = payEnv(), s = await signup(env), ng = mockNgenius();
  try {
    assert.equal((await call(pay, env, "/api/pay/checkout", { method: "POST", body: { t: s.t }, headers: { Origin: "https://evil.example" } })).status, 403);
    assert.equal((await call(pay, env, "/api/pay/checkout")).status, 405);
    let last; for (let i = 0; i < 11; i++) last = await checkout(env, s.t);
    assert.equal(last.status, 429);
    assert.equal(env.DB.rows("SELECT * FROM payments WHERE status = 'redirected'").length, 10);
  } finally { ng.restore(); }
});

test("fail soft without D1: 503 db_off; the return still sends the payer to the pay page; health", async () => {
  const t = "A".repeat(32);
  assert.equal((await view({}, t)).data.code, "db_off");
  assert.equal((await checkout({}, t)).data.code, "db_off");
  const r = await back({}, t);
  assert.equal(r.status, 303); assert.equal(r.headers.get("Location"), "/pay#inv=" + t + "&done=1");
  assert.equal((await call(pay, {}, "/api/pay/proof", { method: "POST", body: { t } })).data.code, "db_off");
  assert.deepEqual((await call(pay, {}, "/api/pay/health")).data, { ok: true, db: false, method: "bank_transfer", online: false, mode: "sandbox", bank_transfer: true, review: false });
  assert.equal((await call(pay, payEnv({ NGENIUS_ENV: "live" }), "/api/pay/health")).data.method, "ngenius");
});

test("adapter helpers", () => {
  assert.equal(ngClassify({ _embedded: { payment: [{ state: "FAILED" }, { state: "CAPTURED", _id: "x" }] } }).status, "paid");
  assert.equal(ngClassify({ _embedded: { payment: [{ state: "DECLINED" }] } }).status, "failed");
  assert.equal(ngClassify({ _embedded: { payment: [{ state: "AWAIT_3DS" }] } }).status, "pending");
  assert.equal(ngClassify({}).status, "pending");
  assert.ok(okPayPage("https://paypage.ngenius-payments.com/?code=1"));
  for (const u of ["http://paypage.ngenius-payments.com/", "https://ngenius-payments.com.evil.io/", "https://user:pw@paypage.ngenius-payments.com/", "https://paypage.ngenius-payments.com:8443/", "javascript:alert(1)"]) assert.equal(okPayPage(u), false, u);
  assert.equal(ngConfig({ NGENIUS_API_KEY: "short", NGENIUS_OUTLET_REF: OUTLET }).ready, false);
  assert.equal(ngConfig({ NGENIUS_API_KEY: "k".repeat(20), NGENIUS_OUTLET_REF: "not-a-uuid" }).ready, false);
  assert.equal(ngConfig({ NGENIUS_ENV: "LIVE" }).host, "api-gateway.ngenius-payments.com");
  assert.equal(ngConfig({ NGENIUS_ENV: "prod" }).mode, "sandbox");
  const q = returnQuery(new URL("https://x/api/pay/return/ngenius?t=abc?ref=r1"));
  assert.deepEqual([q.get("t"), q.get("ref")], ["abc", "r1"]);
});
