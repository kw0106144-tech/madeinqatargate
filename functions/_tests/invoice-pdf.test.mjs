// node --test functions/_tests/*.test.mjs — the INVOICE («فاتورة», PDF) of a paid subscription on Made in Qatar Gate (owner 2026-11-28:
// «مفيش ضريبه»: no VAT line, no VAT number, no tax QR; the invoice data, the bank account block, the contacts at the very end). Attached
// to the «تم تفعيل حسابك» e-mail for every paid flow (the owner's bank-transfer confirmation and N-Genius), downloadable from the
// customer's invoice page (payment token) and the owner's review page (review key), never before the payment is confirmed. The bank
// values exactly as the owner's document (and the one English name the owner chose), the IBAN's checksum, the customer from the member's
// own registration (empty fields left out), the line from the plan in QAR; no Saudi and no UAE value. Resend and N-Genius are mocked.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { onRequest as pay } from "../api/pay/[[path]].js";
import { reviewKey } from "../_lib/pay-bank.js";
import { invoicePdf, shapeArabic, visualRtl, customerBoxes, CUSTOMER_ROWS } from "../_lib/invoice-pdf.js";
import { invoiceValues, invoiceDocument, issuerReady, ibanOk, TEMPLATE_READY, lineOf } from "../_lib/invoice-doc.js";
import { LAYOUT, SELLER } from "../_lib/invoice-assets.js";
import { BANK, bankLines } from "../_lib/bank.js";
import { PLANS } from "../_lib/inquiries.js";
import { _clearTokenCache } from "../_lib/pay-ngenius.js";
import { envOf, payEnv, call, signupBody, mockNgenius } from "./pay-helpers.mjs";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
function mockResend() {
  const sent = [], real = globalThis.fetch; let n = 0;
  globalThis.fetch = async (url, init = {}) => {
    if (String(url) !== "https://api.resend.com/emails") throw new Error("unexpected fetch " + url);
    sent.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ id: "mail-" + (++n) }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { sent, restore() { globalThis.fetch = real; } };
}
async function signedUp(env, plan = "premium", fields = {}) {
  const r = await call(inquiries, env, "/api/inquiries", { method: "POST", body: signupBody({ plan, lang: "ar" }, fields) });
  assert.equal(r.status, 201);
  const inv = env.DB.rows("SELECT * FROM invoices WHERE no = ?", r.data.invoice.no)[0];
  const t = r.data.invoice.pay_url.split("#inv=")[1], k = await reviewKey(env, inv.id);
  return { t, k, id: inv.id, no: inv.no };
}
const markPaid = env => env.DB.db.exec("UPDATE invoices SET status = 'paid', paid_at = '2026-12-01T08:00:00.000Z', paid_mode = 'live', provider = 'bank_transfer'");
const latin1 = b => Buffer.from(b).toString("latin1");
/* the PDF's text, run by run: each «<glyphs> Tj» through its font's ToUnicode map; an Arabic run (drawn as presentation forms in
   visual order) back to logical order and plain letters */
const logical = t => Array.from(t).reverse().join("").normalize("NFKC").replace(/[()]/g, c => (c === "(" ? ")" : "("))
  .replace(/[A-Za-z0-9](?:[A-Za-z0-9 .,:/%+@-]*[A-Za-z0-9])?/g, r => Array.from(r).reverse().join(""));
function pdfTexts(bytes) {
  const s = latin1(bytes), objs = {};
  for (const m of s.matchAll(/(\d+) 0 obj\n([\s\S]*?)\nendobj/g)) objs[m[1]] = m[2];
  const res = /\/Font << ([^>]*) >>/.exec(s)[1], maps = {};
  for (const [, f, id] of res.matchAll(/\/(F\d+) (\d+) 0 R/g)) {
    const tu = /\/ToUnicode (\d+) 0 R/.exec(objs[id])[1], map = {};
    for (const [, g, u] of objs[tu].matchAll(/<([0-9a-f]{4})> <([0-9a-f]{4,8})>/g)) map[g] = String.fromCharCode(...u.match(/.{4}/g).map(h => parseInt(h, 16)));
    maps[f] = map;
  }
  const out = [];
  for (const [, f, hex] of s.matchAll(/BT \/(F\d+) [^<]*<([0-9a-f]*)> Tj ET/g)) {
    const t = hex.match(/.{4}/g).map(g => maps[f][g] || "?").join("");
    out.push(/[ﭐ-﻿]/.test(t) ? logical(t) : t);
  }
  return out;
}
const has = (t, x) => t.some(s => s === x || s.includes(x));
/* the other platforms' invoice values (Saudi: efc507f of the Saudi repository; UAE: the platform this one was copied from) */
const FOREIGN = /madeinsaudigate|madesaudi|ksatenders|اتحاد الخليج|Gulf Union|314192111100003|7051473424|SA6430400108095796350010|0108095796350010|ARNBSARI|البنك العربي الوطني|الرياض|Riyadh|ZATCA|زاتكا|ريال سعودي|SAR\b|dubai|دبي|ADCB|AE86|ETENDER|madeinuaegate|الإمارات|U\.?A\.?E\b|AED|104120863600003|درهم/i;
const TAXWORDS = /ضريب|VAT|TRN|tax/i;

test("Arabic shaping: contextual forms, lam-alef, right-to-left order with Latin and numbers kept", () => {
  assert.deepEqual(shapeArabic("مصنع"), [0xFEE3, 0xFEBC, 0xFEE8, 0xFECA]);
  assert.deepEqual(shapeArabic("الإنتاج"), [0xFE8D, 0xFEF9, 0xFEE7, 0xFE98, 0xFE8E, 0xFE9D], "lam + alef with hamza below = one ligature");
  const v = visualRtl(shapeArabic("مصنع ABC 12"));
  assert.equal(String.fromCodePoint(...v), "ABC 12 " + String.fromCodePoint(0xFECA, 0xFEE8, 0xFEBC, 0xFEE3), "like the Unicode bidi order: the Latin run on the left of the Arabic");
});

test("the PDF: one A4 page, the template's background, the values as text in the template's own font", () => {
  const b = invoicePdf({ no: "INV-2026-000001", date: "2026/12/01", company: "شركة الاختبار ذ.م.م", total: "10,000.00 ريال قطري", qty: "1" });
  const s = latin1(b);
  assert.ok(s.startsWith("%PDF-1.7")); assert.ok(s.trimEnd().endsWith("%%EOF"));
  assert.match(s, /\/MediaBox \[0 0 595\.276 841\.89\]/); assert.equal((s.match(/\/Type \/Page /g) || []).length, 1);
  assert.match(s, /\/Filter \/DCTDecode/); assert.match(s, /\/FontFile2/); assert.match(s, /\/ToUnicode/);
  assert.match(s, /\/BaseFont \/Cairo/, "Cairo, for Arabic and Latin");
  assert.match(s, /\/Title \(INV-2026-000001 - Invoice - Made in Qatar Gate\) \/Author \(Alethadi Organization and Service Center\)/);
  const xref = Number(/startxref\n(\d+)/.exec(s)[1]);
  assert.equal(s.slice(xref, xref + 4), "xref", "the cross-reference offset is right");
  assert.ok(b.length < 600 * 1024, "small enough for an e-mail: " + b.length);
  const t = pdfTexts(b);
  assert.ok(t.includes("شركة الاختبار ذ.م.م"), "an Arabic value reads back in logical order: " + t.join(" | "));
});

test("the bank block: exactly the owner's document (the one English name the owner chose as the account name), the IBAN's checksum", () => {
  assert.deepEqual({ ...SELLER.bank }, { account_name: "Alethadi Organization and Service Center", account_no: "0251-027493-001", bank: "Qatar National Bank", bank_ar: "بنك قطر الوطني",
    iban: "QA36QNBA000000000251027493001", country: "Doha, Qatar", country_ar: "الدوحة، قطر" });
  const ib = SELLER.bank.iban;
  assert.equal(ib.length, 29, "a Qatar IBAN has 29 characters");
  const n = (ib.slice(4) + ib.slice(0, 4)).replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55));
  assert.equal(BigInt(n) % 97n, 1n, "ISO 13616 mod 97");
  assert.equal(ibanOk(ib), true); assert.equal(ib.slice(4, 8), "QNBA", "Qatar National Bank's code"); assert.ok(ib.endsWith(SELLER.bank.account_no.replace(/-/g, "")), "the account number is inside the IBAN");
  for (const bad of ["QA37QNBA000000000251027493001", "QA36QNBA00000000025102749300", "QA36QNBA000000000251027493002", "SA6430400108095796350010"]) assert.equal(ibanOk(bad), false, bad);
  // the operator's English name is the same one name (owner 2026-11-28)
  assert.equal(SELLER.name_en, "Alethadi Organization and Service Center"); assert.equal(SELLER.name_ar, "المركز الاتحادي للخدمات والتنظيم");
  // one source: the server's copy and the payment page's copy are the invoice's
  assert.deepEqual([BANK.account_name, BANK.account_no, BANK.iban, BANK.bank, BANK.country], [SELLER.bank.account_name, SELLER.bank.account_no, ib, SELLER.bank.bank, SELLER.bank.country]);
  const browser = read("data/bank.js"), mig = JSON.parse(browser.slice(browser.indexOf("window.MIGBANK = ") + 17, browser.lastIndexOf(";")));
  assert.deepEqual(mig, { account_name: SELLER.bank.account_name, account_no: SELLER.bank.account_no, bank: SELLER.bank.bank, bank_ar: SELLER.bank.bank_ar, iban: ib,
    country: SELLER.bank.country, country_ar: SELLER.bank.country_ar, currency: "QAR" });
  assert.deepEqual(JSON.parse(read("tools/invoice/seller.json")).bank, { ...SELLER.bank }, "the generated assets are current");
  // on every invoice, as text
  const t = pdfTexts(invoicePdf({ no: "INV-2026-000002" }));
  for (const v of ["Alethadi Organization and Service Center", "0251-027493-001", "Qatar National Bank", "بنك قطر الوطني", "QA36QNBA000000000251027493001", "Doha, Qatar", "INV-2026-000002"])
    assert.ok(has(t, v), v + " is on the invoice: " + t.join(" | "));
  const page = LAYOUT.texts.join("\n");
  for (const v of ["بيانات الحساب البنكي", "اسم الحساب", "رقم الحساب", "اسم البنك", "الآيبان", "الدولة"]) assert.ok(page.includes(v), v);
});

test("the page: «فاتورة», the platform and its operator, the invoice data, the bank block, the approved contacts at the very end", () => {
  const page = LAYOUT.texts;
  for (const v of ["فاتورة", "منصة صنع في قطر", "Made in Qatar Gate", "المشغّل : المركز الاتحادي للخدمات والتنظيم", "Operator: Alethadi Organization and Service Center",
    "رقم الفاتورة :", "التاريخ :", "الحالة :", "بيانات العميل", "البيان", "الكمية", "سعر الوحدة", "المبلغ", "المجموع الفرعي :", "الإجمالي :", "جميع المبالغ بالريال القطري (QAR)."])
    assert.ok(page.includes(v), v);
  // the contacts: exactly the approved ones (docs/IDENTITY-APPROVED.md), and they are the last lines of the page
  const ident = read("docs/IDENTITY-APPROVED.md");
  assert.ok(ident.includes("| المقر | " + SELLER.address_ar + " |")); assert.ok(ident.includes("+974 4402 3000")); assert.ok(ident.includes("info@madeinqatar.qa"));
  assert.deepEqual(page.slice(-2), [SELLER.address_ar, "Tel: +974 4402 3000  |  Email: info@madeinqatar.qa  |  www.madeinqatar.qa"]);
  assert.equal(SELLER.address_ar, "جلوبل بيزنس سنتر، قرية الهتمي، مبنى 36، الدور الرابع، شارع 230، منطقة 27، طريق الكورنيش، الدوحة، قطر");
  const lowest = Math.max(...LAYOUT.fields.map(f => f.top));
  assert.ok(lowest < LAYOUT.page[1] - 80, "every value sits above the contacts");
  // no commercial registration of the operator (none was given): never printed, never invented
  assert.ok(!("cr" in SELLER) && !/السجل التجاري/.test(page.join("\n")), "no seller CR");
  assert.ok(!LAYOUT.qr, "no QR");
  assert.equal(read("tools/invoice/template.py").includes("img\", \"logo-site.png\""), true, "the platform's official logo");
});

test("no VAT anywhere on the invoice: no VAT line, no VAT number, no «ضريبية», no QR; and no Saudi or UAE value", async () => {
  const env = envOf(); await signedUp(env, "premium"); markPaid(env);
  const inv = env.DB.rows("SELECT * FROM invoices")[0], v = await invoiceValues(env, inv);
  const pdf = invoicePdf(v), t = pdfTexts(pdf).join("\n"), page = LAYOUT.texts.join("\n");
  for (const x of [t, page, JSON.stringify(SELLER).replace('"vat_bp":0,', ""), JSON.stringify(v).replace('"vat_bp":0', "")]) { assert.doesNotMatch(x, TAXWORDS); assert.doesNotMatch(x, FOREIGN); }
  assert.doesNotMatch(latin1(pdf), FOREIGN);
  assert.ok(!("trn" in v) && !("vat" in v) && !("qr" in v), "no VAT values at all");
  assert.ok(!CUSTOMER_ROWS.some(r => r[0] === "trn"), "the customer's tax number is not printed either");
  assert.ok(!(latin1(pdf).match(/ re\n/g)), "no QR squares");
  for (const f of ["tools/invoice/seller.json", "tools/invoice/template.py", "tools/invoice/build_assets.py", "functions/_lib/invoice-doc.js", "functions/_lib/invoice-pdf.js", "functions/_lib/bank.js", "data/bank.js"])
    assert.doesNotMatch(read(f), FOREIGN, f);
  assert.doesNotMatch(read("functions/_lib/invoice-assets.js").split("\n").filter(l => !/^export const (BG|FONTS|AR_FORMS) /.test(l)).join("\n"), FOREIGN, "the generated assets");
  assert.doesNotMatch(read("pay.part.py") + read("functions/_lib/pay-bank.js") + read("functions/_lib/invoice-doc.js"), /ضريبية|tax invoice/i, "the pay flow says «الفاتورة», never «الفاتورة الضريبية»");
  assert.equal(SELLER.vat_bp, 0); assert.equal(inv.vat_bp, 0); assert.equal(inv.vat_minor, 0);
});

test("the customer block comes from the member's own registration; a field the member did not give is left out with its label", async () => {
  const env = envOf();
  await signedUp(env, "premium", { company: "شركة تجربة للتصنيع", address: "المنطقة الصناعية", municipality: "RAY", pob: "", licence_no: "CR-TEST-0001",
    tel: "+974 4000 0000", email: "billing@example.com" });
  markPaid(env);
  const v = await invoiceValues(env, env.DB.rows("SELECT * FROM invoices")[0]);
  assert.deepEqual([v.company, v.address, v.cr, v.tel, v.email], ["شركة تجربة للتصنيع", "المنطقة الصناعية، الريان", "CR-TEST-0001", "+974 4000 0000", "billing@example.com"]);
  let t = pdfTexts(invoicePdf(v));
  for (const x of ["اسم الشركة :", "شركة تجربة للتصنيع", "العنوان :", "المنطقة الصناعية، الريان", "رقم السجل التجاري :", "CR-TEST-0001", "الهاتف :", "+974 4000 0000", "البريد الإلكتروني :", "billing@example.com"])
    assert.ok(t.includes(x), x + ": " + t.join(" | "));
  // without a CR and an e-mail: their labels are gone and the rows close up
  const thin = { ...v, cr: "", email: " " }, boxes = customerBoxes(thin);
  assert.deepEqual(boxes.map(b => b.name), ["company", "address", "tel"]);
  assert.deepEqual(boxes.map(b => b.top), [210, 228, 246]);
  t = pdfTexts(invoicePdf(thin));
  for (const x of ["رقم السجل التجاري :", "البريد الإلكتروني :", "billing@example.com", "CR-TEST-0001"]) assert.ok(!t.includes(x), "left out: " + x);
  assert.deepEqual(customerBoxes({}), [], "no registration data: no customer rows (nothing invented)");
  assert.ok(!pdfTexts(invoicePdf({ no: "INV-2026-000009" })).some(x => /اسم الشركة|الهاتف :/.test(x)));
});

test("the line and the totals for all five plans: «الاشتراك في <الباقة> – منصة صنع في قطر – سنة واحدة», quantity 1, total = subtotal in QAR", async () => {
  const want = { profile: "الاشتراك في باقة تسجيل بيانات الشركة فقط", basic: "الاشتراك في الباقة الأساسية", premium: "الاشتراك في الباقة المميزة", partner: "الاشتراك في باقة الشريك الأساسي", strategic: "الاشتراك في باقة الشريك الاستراتيجي" };
  const fees = { profile: 4000, basic: 10000, premium: 25000, partner: 50000, strategic: 100000 };
  assert.deepEqual(Object.fromEntries(Object.entries(PLANS).map(([k, p]) => [k, p.fee])), fees, "the code's plans (QAR)");
  const plans = JSON.parse(read("config/plans.json")).plans;
  assert.deepEqual(Object.fromEntries(plans.map(p => [p.key, p.fee])), fees, "config/plans.json agrees");
  const money = n => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  for (const plan of Object.keys(PLANS)) {
    const env = envOf(); await signedUp(env, plan); markPaid(env);
    const inv = env.DB.rows("SELECT * FROM invoices")[0], v = await invoiceValues(env, inv), fee = fees[plan];
    assert.deepEqual([inv.net_minor, inv.vat_minor, inv.total_minor, inv.currency], [fee * 100, 0, fee * 100, "QAR"], plan);
    assert.equal(v.line, want[plan] + " – منصة صنع في قطر – سنة واحدة", plan);
    assert.deepEqual([v.qty, v.unit, v.amount, v.subtotal, v.total], ["1", money(fee), money(fee), money(fee) + " ريال قطري", money(fee) + " ريال قطري"], plan);
    assert.match(inv.no, /^INV-\d{4}-\d{6}$/); assert.equal(v.no, inv.no); assert.equal(v.date, "2026/12/01"); assert.equal(v.status, "مدفوعة");
    const t = pdfTexts(invoicePdf(v));
    for (const x of [want[plan], "منصة صنع في قطر – سنة واحدة", inv.no, "2026/12/01", "مدفوعة", money(fee), money(fee) + " ريال قطري"]) assert.ok(t.includes(x), plan + ": " + x + " in " + t.join(" | "));
  }
  assert.equal(lineOf({ plan_name_ar: "الباقة المميزة", period_days: 30 }).description, "منصة صنع في قطر – 30 يوماً");
});

test("issued: the issuer is complete (a valid QA IBAN that carries the account number, no VAT); anything broken stops it", async () => {
  assert.equal(issuerReady(SELLER), true); assert.equal(TEMPLATE_READY, true);
  assert.equal(issuerReady({ ...SELLER, bank: { ...SELLER.bank, iban: "QA37QNBA000000000251027493001" } }), false, "a broken checksum");
  assert.equal(issuerReady({ ...SELLER, bank: { ...SELLER.bank, account_no: "0251-027493-002" } }), false, "an account number that is not the IBAN's");
  assert.equal(issuerReady({ ...SELLER, name_en: "" }), false);
  assert.equal(issuerReady({ ...SELLER, vat_bp: 500 }), false, "the page has no VAT line");
  const env = envOf(); await signedUp(env, "basic"); markPaid(env);
  const inv = env.DB.rows("SELECT * FROM invoices")[0];
  const doc = await invoiceDocument(env, inv);
  assert.equal(doc.filename, `Invoice-${inv.no}.pdf`); assert.ok(latin1(doc.bytes).startsWith("%PDF-"));
  assert.equal(await invoiceDocument(env, { ...inv, vat_bp: 500, vat_minor: 50000, total_minor: inv.net_minor + 50000 }), null, "never a VAT invoice printed without its VAT");
  assert.equal(await invoiceDocument(env, { ...inv, status: "open" }), null);
  assert.equal(await invoiceDocument(env, inv, { ready: false }), null);
});

test("bank transfer: 409 before the payment; the «تم تفعيل حسابك» e-mail carries the invoice PDF and its link, once; the downloads work", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_not_real", TEAM_EMAIL: "team@example.com" }), rs = mockResend();
  try {
    const s = await signedUp(env);
    const before = await call(pay, env, "/api/pay/invoice-pdf?t=" + s.t);
    assert.equal(before.status, 409); assert.equal(before.data.code, "not_paid"); assert.doesNotMatch(before.data.error, /ضريبية|tax/i);
    rs.sent.length = 0;
    await call(pay, env, "/api/pay/proof", { method: "POST", body: { t: s.t, file: PNG, type: "image/png", name: "r.png" } });
    assert.match(rs.sent[0].text, /Alethadi Organization and Service Center/, "the team checks the transfer against the account name");
    rs.sent.length = 0;
    const a = await call(pay, env, "/api/pay/activate", { method: "POST", body: { i: s.id, k: s.k } });
    assert.equal(a.status, 200); assert.equal(a.data.mailed, true);
    assert.equal(rs.sent.length, 1);
    const m = rs.sent[0];
    assert.deepEqual(m.to, ["info@example.qa"]); assert.match(m.subject, /تم تفعيل حسابك/);
    assert.equal(m.attachments.length, 1); assert.equal(m.attachments[0].filename, `Invoice-${s.no}.pdf`);
    assert.match(m.text, /الفاتورة مرفقة بهذا البريد \(PDF\)/); assert.match(m.text, /Your invoice is attached/); assert.match(m.text, /بالتحويل البنكي/);
    assert.doesNotMatch(m.text, /ضريبية|tax invoice/i);
    assert.ok(m.text.includes("/api/pay/invoice-pdf?t=" + s.t + "&dl=1"), "the download link");
    const att = pdfTexts(Buffer.from(m.attachments[0].content, "base64"));
    for (const x of [s.no, "مصنع الاختبار للصناعات", "الاشتراك في الباقة المميزة", "25,000.00 ريال قطري", "QA36QNBA000000000251027493001"]) assert.ok(att.includes(x), x);
    const byToken = await call(pay, env, "/api/pay/invoice-pdf?t=" + s.t + "&dl=1");
    assert.equal(byToken.status, 200); assert.equal(byToken.headers.get("Content-Type"), "application/pdf");
    assert.match(byToken.headers.get("Content-Disposition"), /^attachment; filename="Invoice-INV-/); assert.match(byToken.headers.get("Cache-Control"), /no-store/);
    assert.equal((await call(pay, env, `/api/pay/invoice-pdf?i=${s.id}&k=${s.k}`)).status, 200);
    const again = await call(pay, env, "/api/pay/activate", { method: "POST", body: { i: s.id, k: s.k } });
    assert.equal(again.data.mailed, false); assert.equal(rs.sent.length, 1, "one paid e-mail per invoice");
    await call(pay, env, "/api/pay/invoice?t=" + s.t); assert.equal(rs.sent.length, 1, "the invoice view sends no second one");
    assert.equal((await call(pay, env, `/api/pay/invoice-pdf?i=${s.id}&k=${"0".repeat(s.k.length)}`)).status, 403, "a wrong review key");
    assert.equal((await call(pay, env, "/api/pay/invoice-pdf?t=" + "x".repeat(32))).status, 404);
    assert.equal((await call(pay, env, "/api/pay/invoice-pdf?t=" + s.t, { method: "POST", body: {} })).status, 405);
  } finally { rs.restore(); }
});

test("N-Genius: a live payment activates the plan and the paid e-mail carries the invoice (PDF); a lost e-mail is sent by the next view", async () => {
  _clearTokenCache();
  const env = payEnv({ NGENIUS_ENV: "live", RESEND_API_KEY: "re_test_not_real" }), ng = mockNgenius({ state: "PURCHASED" }), ngFetch = globalThis.fetch, sent = [];
  let down = true;
  globalThis.fetch = async (url, init = {}) => {
    if (String(url) === "https://api.resend.com/emails") { if (down) return new Response("{}", { status: 503 }); sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "m" + sent.length }), { status: 200 }); }
    return ngFetch(url, init);
  };
  try {
    const s = await signedUp(env, "basic");
    const c = await call(pay, env, "/api/pay/checkout", { method: "POST", body: { t: s.t } });
    assert.equal(c.status, 200);
    const [p] = env.DB.rows("SELECT * FROM payments");
    const r = await call(pay, env, `/api/pay/return/ngenius?t=${s.t}?ref=${p.provider_ref}`);
    assert.equal(r.status, 303);
    const inv = env.DB.rows("SELECT * FROM invoices")[0];
    assert.deepEqual([inv.status, inv.provider, inv.paid_mode], ["paid", "ngenius", "live"]);
    assert.equal(sent.length, 0, "Resend was down");
    down = false;
    const v = await call(pay, env, "/api/pay/invoice?t=" + s.t);
    assert.equal(v.data.activation.status, "done");
    assert.equal(sent.length, 1, "the view sent the paid e-mail");
    const m = sent[0];
    assert.match(m.text, /بالدفع الإلكتروني/); assert.match(m.text, /الفاتورة مرفقة/); assert.equal(m.attachments[0].filename, `Invoice-${s.no}.pdf`);
    const t = pdfTexts(Buffer.from(m.attachments[0].content, "base64"));
    for (const x of [s.no, "10,000.00 ريال قطري", "الاشتراك في الباقة الأساسية"]) assert.ok(t.includes(x), x);
    await call(pay, env, "/api/pay/webhook/ngenius", { method: "POST", body: { order: { reference: p.provider_ref } } });
    await call(pay, env, "/api/pay/invoice?t=" + s.t);
    assert.equal(sent.length, 1, "once");
  } finally { globalThis.fetch = ngFetch; ng.restore(); }
});

test("N-Genius sandbox: no money moved, nothing activated, no paid e-mail", async () => {
  _clearTokenCache();
  const env = payEnv({ RESEND_API_KEY: "re_test_not_real" }), ng = mockNgenius({ state: "PURCHASED" }), ngFetch = globalThis.fetch, sent = [];
  globalThis.fetch = async (url, init = {}) => {
    if (String(url) === "https://api.resend.com/emails") { sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "m1" }), { status: 200 }); }
    return ngFetch(url, init);
  };
  try {
    const s = await signedUp(env, "basic");
    await call(pay, env, "/api/pay/checkout", { method: "POST", body: { t: s.t } });
    const [p] = env.DB.rows("SELECT * FROM payments");
    await call(pay, env, `/api/pay/return/ngenius?t=${s.t}?ref=${p.provider_ref}`);
    assert.equal(env.DB.rows("SELECT paid_mode FROM invoices")[0].paid_mode, "sandbox");
    const v = await call(pay, env, "/api/pay/invoice?t=" + s.t);
    assert.equal(v.data.invoice.sandbox, true); assert.equal(v.data.activation, null);
    assert.equal(sent.length, 0);
  } finally { globalThis.fetch = ngFetch; ng.restore(); }
});

test("the bank details appear only on the invoice and the payment page: never in the e-mails, SEO pages, llms.txt or the assistants' texts", () => {
  const VALUES = [SELLER.bank.iban, SELLER.bank.account_no, SELLER.bank.account_no.replace(/-/g, ""), "027493"];
  assert.doesNotMatch(bankLines("ar") + bankLines("en"), /QA36|0251|027493|Qatar National Bank|بنك قطر الوطني/);
  for (const f of ["seo.part.py", "site.py", "pages.part.py", "about.part.py", "legal.part.py", "register.part.py", "data/bot.js", "config/assistants.mjs", "functions/_lib/inquiry-mail.js",
    "functions/_lib/mail.js", "functions/_lib/session.js", "docs/maryam/system-prompt.md", "docs/maryam/knowledge-base.md", "docs/jassim/system-prompt.md", "docs/jassim/knowledge-base.md", "docs/IDENTITY-APPROVED.md"])
    for (const v of VALUES) assert.ok(!read(f).includes(v), v + " in " + f);
  const page = read("pay.part.py");
  assert.match(page, /<script src="data\/bank\.js"><\/script>/, "the payment page loads the account");
  assert.ok(!VALUES.some(v => page.includes(v)), "the page reads them from data/bank.js, generated from seller.json");
});
