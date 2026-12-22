import test from "node:test";
import assert from "node:assert/strict";
import { messagesFor, teamMessage, mailInquiry } from "../_lib/inquiry-mail.js";

const v = { kind: "signup", name: "Ali", company: "ACME Steel", email: "ali@example.com", phone: "", municipality: "DOH", subject: "", message: "", lang: "ar" };
const ans = { ref: "MQA-2026-000001", invoice: { no: "INV-2026-000001", plan: "basic", net: 10000, vat: 0, total: 10000, currency: "QAR", pay_url: "/pay#inv=abc" } };

test("signup: the payer gets the invoice with the full payment link and the amounts", () => {
  const [m] = messagesFor("https://madeinqatargate.pages.dev", v, ans);
  assert.equal(m.to, "ali@example.com");
  assert.match(m.text, /https:\/\/madeinqatargate\.pages\.dev\/pay#inv=abc/);
  assert.match(m.text, /10,000\.00 QAR/); assert.doesNotMatch(m.text, /ضريبة القيمة المضافة|VAT/, "no VAT line in Qatar");
  assert.match(m.text, /الباقة الأساسية/);
  assert.match(m.text, /Basic package/);
  assert.match(m.subject, /INV-2026-000001/);
  // Qatar: the bank details are only on the invoice page and the invoice (owner 2026-11-28): the e-mail links there, it never lists them
  for (const x of ["بيانات الحساب البنكي للتحويل في صفحة الفاتورة", "the bank account for a transfer, are on the invoice page", "INV-2026-000001"]) assert.ok(m.text.includes(x), x);
  assert.doesNotMatch(m.text + m.html, /IBAN|QA36|0251|027493|Qatar National Bank|بنك قطر الوطني|Alethadi|ADCB|AE\d{6}|ادفع الآن|Pay now/);
});

test("rfq: the sender gets the reference, no invoice", () => {
  const [m] = messagesFor("https://x", { ...v, kind: "rfq" }, { ref: "MQA-2026-000002" });
  assert.match(m.text, /MQA-2026-000002/);
  assert.doesNotMatch(m.text, /\/pay(\.html)?#/);
});

test("team copy goes to TEAM_EMAIL with reply-to the sender", () => {
  const t = teamMessage({ TEAM_EMAIL: "team@example.com" }, v, ans);
  assert.equal(t.to, "team@example.com");
  assert.equal(t.replyTo, "ali@example.com");
  assert.match(t.subject, /MQA-2026-000001/);
});

test("no e-mail key → nothing sent, no fetch", async () => {
  let called = 0; const f = globalThis.fetch; globalThis.fetch = async () => { called++; return new Response("{}"); };
  try { assert.deepEqual(await mailInquiry({}, "https://x", { kind: "contact" }, ans), { sent: 0 }); assert.equal(called, 0); }
  finally { globalThis.fetch = f; }
});
