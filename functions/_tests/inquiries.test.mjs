// node --test functions/_tests/  — POST /api/inquiries: validation, fees + VAT from the server, numbering, invoice, limits, fail-soft.
import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../api/inquiries/[[path]].js";
import { PLANS, quote, validate, refFor, invoiceNoFor, hasCardNumber } from "../_lib/inquiries.js";
import { D1, envOf, call, signupBody } from "./pay-helpers.mjs";

const post = (env, body, opts = {}) => call(onRequest, env, "/api/inquiries", { method: "POST", body, ...opts });

test("plan table: the five prices in QAR (dirhams, 1/100 QAR), no VAT in Qatar today", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(PLANS).map(([k, v]) => [k, v.fee])), { profile: 4000, basic: 10000, premium: 25000, partner: 50000, strategic: 100000 });
  assert.deepEqual([quote("profile").net_minor, quote("profile").vat_minor, quote("profile").total_minor], [400000, 0, 400000]);
  assert.equal(quote("basic").total_minor, 1000000);
  assert.equal(quote("premium").total_minor, 2500000);
  assert.equal(quote("partner").total_minor, 5000000);
  assert.equal(quote("strategic").total_minor, 10000000);
  for (const p of Object.keys(PLANS)) { const q = quote(p); assert.ok(Number.isInteger(q.vat_minor) && q.currency === "QAR" && q.vat_bp === 0); }
  assert.throws(() => quote("gold"), { code: "bad_plan" });
});

test("numbering format", () => {
  assert.equal(refFor(2026, 1), "MQA-2026-000001");
  assert.equal(invoiceNoFor(2026, 42), "INV-2026-000042");
});

test("signup → 201 with ref, invoice and pay link; fee from the server, never from the browser", async () => {
  const env = envOf();
  const r = await post(env, signupBody({ plan: "partner", fee: 1, total: 1, price: 1 }, { total: 1 }));
  assert.equal(r.status, 201);
  assert.match(r.data.ref, /^MQA-\d{4}-000001$/);
  assert.match(r.data.invoice.no, /^INV-\d{4}-000001$/);
  assert.deepEqual([r.data.invoice.net, r.data.invoice.vat, r.data.invoice.total, r.data.invoice.currency], [50000, 0, 50000, "QAR"]);
  assert.match(r.data.invoice.pay_url, /^\/pay#inv=[A-Za-z0-9_-]{32}$/);
  const [inv] = env.DB.rows("SELECT * FROM invoices");
  assert.equal(inv.total_minor, 5000000); assert.equal(inv.status, "open"); assert.equal(inv.email, "info@example.qa"); assert.equal(inv.inquiry_ref, r.data.ref);
  const [inq] = env.DB.rows("SELECT * FROM inquiries");
  assert.equal(inq.kind, "signup"); assert.equal(inq.plan, "partner"); assert.equal(inq.municipality, "DOH");
  assert.match(inq.ip_hash, /^[0-9a-f]{32}$/); assert.ok(!JSON.stringify(inq).includes("203.0.113.7"), "no raw IP stored");
  const p = JSON.parse(inq.payload_json); assert.deepEqual(p.categories, ["plastic"]); assert.equal(p.trn, "100123456700003");
});

test("numbers run on: second request gets 000002", async () => {
  const env = envOf();
  await post(env, signupBody());
  const r = await post(env, { kind: "contact", fields: { name: "Ali", email: "ali@example.com", message: "Hello" } });
  assert.equal(r.status, 201); assert.match(r.data.ref, /-000002$/); assert.equal(r.data.invoice, undefined);
  const r3 = await post(env, signupBody({ plan: "profile" }));
  assert.match(r3.data.ref, /-000003$/); assert.match(r3.data.invoice.no, /-000002$/); assert.equal(r3.data.invoice.total, 4000);
});

test("same client key → the first answer again, no second invoice", async () => {
  const env = envOf(), b = signupBody();
  const a = await post(env, b), c = await post(env, b);
  assert.equal(a.status, 201); assert.equal(c.status, 200); assert.equal(c.data.ref, a.data.ref); assert.equal(c.data.invoice.pay_url, a.data.invoice.pay_url); assert.equal(c.data.repeated, true);
  assert.equal(env.DB.rows("SELECT * FROM invoices").length, 1);
  const other = await post(env, { ...b, fields: { ...b.fields, email: "else@example.qa" } });
  assert.equal(other.status, 409);
});

test("validation: every field bounded and checked", async () => {
  const env = envOf();
  const cases = [
    [{ plan: "gold" }, {}, "plan"], [{}, { trn: "12a45" }, "trn"], [{}, { email: "not-an-email" }, "email"], [{}, { municipality: "XX" }, "municipality"],
    [{}, { company: "" }, "company"], [{}, { company: "x".repeat(161) }, "company"], [{}, { tel: "abc" }, "tel"], [{}, { categories: [] }, "categories"],
    [{}, { categories: ["steel", "nuclear"] }, "categories"], [{}, { terms: false }, "terms"], [{}, { company: { a: 1 } }, "company"], [{}, { pob: "12a" }, "pob"],
    [{}, { website: "javascript:alert(1)" }, "website"],
  ];
  for (const [over, fields, field] of cases) {
    const r = await post(env, signupBody(over, fields));
    assert.equal(r.status, 400, field); assert.equal(r.data.field, field); assert.match(r.data.error, / \/ /, "bilingual error");
  }
  const many = await post(env, signupBody({ plan: "basic" }, { products: Array.from({ length: 31 }, (_, i) => "p" + i).join("\n") }));
  assert.equal(many.status, 400); assert.equal(many.data.code, "too_many_products");
  assert.equal((await post(env, { kind: "spam" })).status, 400);
  assert.equal((await post(env, { kind: "contact", fields: { name: "A", email: "a@b.co" } })).data.field, "message");
  assert.equal((await post(env, { kind: "rfq", fields: { name: "A", email: "a@b.co" } })).data.field, "product");
  assert.equal(env.DB.rows("SELECT * FROM inquiries").length, 0);
});

test("card data is refused (fields and pasted numbers); TRN digits are not mistaken for a card", async () => {
  const env = envOf();
  assert.equal((await post(env, signupBody({}, { card_number: "4111111111111111" }))).data.code, "card_data");
  assert.equal((await post(env, signupBody({ cvv: "123" }))).data.code, "card_data");
  assert.equal((await post(env, signupBody({}, { products: "my card 4111 1111 1111 1111" }))).data.code, "card_data");
  assert.equal(hasCardNumber(["100123456700003"]), true, "this TRN happens to pass the Luhn check …");
  const ok = await post(env, signupBody({}, { trn: "100123456700003" })); // … and is still accepted: the TRN field is not scanned
  assert.equal(ok.status, 201);
});

test("bodies: JSON only, bounded, POST only, same origin", async () => {
  const env = envOf();
  assert.equal((await post(env, "{bad")).status, 400);
  assert.equal((await post(env, JSON.stringify({ kind: "contact", fields: { name: "A", email: "a@b.co", message: "x".repeat(40000) } }))).status, 413);
  assert.equal((await call(onRequest, env, "/api/inquiries")).status, 405);
  assert.equal((await post(env, signupBody(), { headers: { Origin: "https://evil.example" } })).status, 403);
  assert.equal((await call(onRequest, env, "/api/inquiries/health")).data.db, true);
});

test("rate limit per network (hashed), not per request id", async () => {
  const env = envOf(); let last;
  for (let i = 0; i < 7; i++) last = await post(env, { kind: "contact", fields: { name: "A", email: `a${i}@b.co`, message: "hi" } });
  assert.equal(last.status, 429); assert.equal(last.data.code, "rate_limited");
  const other = await post(env, { kind: "contact", fields: { name: "A", email: "z@b.co", message: "hi" } }, { ip: "198.51.100.9" });
  assert.equal(other.status, 201);
  assert.ok(env.DB.rows("SELECT k FROM mqa_rl").every(r => !r.k.includes("203.0.113")), "no raw IP in the counters");
});

test("fail soft: no binding or no schema → 503 db_off", async () => {
  assert.equal((await post({}, signupBody())).data.code, "db_off");
  const r = await post({ DB: new D1({ schema: false }), AUTH_SECRET: "x".repeat(32) }, signupBody());
  assert.equal(r.status, 503); assert.equal(r.data.code, "db_off");
  assert.equal((await post({}, signupBody())).status, 503);
});

test("validate keeps only known fields", () => {
  const v = validate(signupBody({}, { evil: "<script>", docs: ["cr", "../../etc"] }));
  assert.equal(v.fields.evil, undefined); assert.deepEqual(v.fields.docs, ["cr"]); assert.equal(v.email, "info@example.qa");
});
