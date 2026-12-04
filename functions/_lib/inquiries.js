// Requests sent to the platform: POST /api/inquiries {kind: signup | rfq | contact, …} → 201 {ref: "MQA-YYYY-NNNNNN"}.
// signup also issues the subscription invoice: the fee comes from PLANS below (never from the browser), no VAT (VAT_BP), amounts in dirhams (1/100 QAR),
// and an unguessable payment link → 201 {ref, invoice: {no, plan, net, vat, total, currency: "QAR", pay_url: "/pay.html#inv=<token>"}}.
// Every field is validated and bounded; card fields are refused (payment is made on the invoice page: N-Genius's own page or a bank transfer, functions/_lib/pay.js, pay-bank.js); files are not
// accepted here; the sender's network is rate-limited by a keyed hash (no raw IP is stored). A repeated send with the same client
// key (`idem`, a random value the page makes once per form) returns the first answer instead of a second request.
import { ApiError, needDb, line, lines, rid, token32, ipHash, keyHash, rateOk, nextSeq, pad6, uaeYear, noTable } from "./db.js";
import { spamCheck, SPAM_MSG } from "./link-guard.js";
import { cleanItems, qtyText } from "./rfq-items.js";

/* yearly prices in QAR (approved by the owner 2026-11-28), no taxes (owner 2026-11-28) (register.part.py shows the same numbers) */
export const PLANS = Object.freeze({
  profile:   { fee: 4000,   products: 0,        ar: "تسجيل بيانات الشركة فقط", en: "Company profile only" },
  basic:     { fee: 10000,  products: 20,       ar: "الباقة الأساسية", en: "Basic package" },
  premium:   { fee: 25000,  products: 80,       ar: "الباقة المميزة", en: "Premium package" },
  partner:   { fee: 50000,  products: 200,      ar: "باقة الشريك الأساسي", en: "Core Partner package" },
  strategic: { fee: 100000, products: Infinity, ar: "باقة الشريك الاستراتيجي", en: "Strategic Partner package" },
});
export const VAT_BP = 0; // Qatar has no VAT today (basis points; a later rate is set here and the invoice gets its VAT line)
export const CURRENCY = "QAR";
export const PERIOD_DAYS = 365;
export const KINDS = ["signup", "rfq", "contact"];
export const EMIRATES = ["DOH", "RAY", "WAK", "KHO", "SHA", "USL", "DAA", "SHH"];
export const CATEGORIES = ["steel", "wood", "plastic", "food", "paper", "chem", "oil", "other"];
/* free-text fields scanned for pasted card numbers (TRN, licence and phone numbers are digits by design and are not scanned) */
const FREE_TEXT = ["products", "activity", "message", "address", "subject", "product", "quantity", "city", "sector", "deadline"];
const DOCS = ["cr", "lic", "vat", "icv", "quality", "logo", "prof", "stamp"];
export const LIM = { perNet10min: 6, perNetDay: 40, perEmailDay: 10 };
export const CLAIM_RX = /^\/[A-Za-z0-9][A-Za-z0-9\-._~\/#%]{0,198}$/;

/* fee, VAT and total of a plan, in dirhams (1/100 QAR) (integers only) */
export function quote(plan) {
  const p = PLANS[plan]; if (!p) throw new ApiError(400, "bad_plan", "اختر باقة صحيحة. / Choose a valid plan.");
  const net = p.fee * 100, vat = Math.round(net * VAT_BP / 10000);
  return { plan, plan_name_ar: p.ar, plan_name_en: p.en, net_minor: net, vat_bp: VAT_BP, vat_minor: vat, total_minor: net + vat, currency: CURRENCY, period_days: PERIOD_DAYS };
}
export const fromMinor = m => Math.round(m) / 100;

export const refFor = (year, n) => `MQA-${year}-${pad6(n)}`;
export const invoiceNoFor = (year, n) => `INV-${year}-${pad6(n)}`;
export const REF_RX = /^MQA-\d{4}-\d{6,}$/, INV_RX = /^INV-\d{4}-\d{6,}$/;

/* card numbers never reach our pages or API */
const CARD_RX = /^(?:card(?:_?(?:number|no|num|holder|cvv|cvc|expiry|exp))?|cc_?(?:number|num|no|exp|cvv)|pan|cvv2?|cvc2?|csc|security_?code|expiry(?:_?date)?|exp(?:iry)?_?(?:month|year|date|mm|yy)|c-(?:no|exp|cvv))$/i;
export function hasCardFields(o, d = 0) {
  if (!o || typeof o !== "object" || d > 4) return false;
  for (const k of Object.keys(o)) if (CARD_RX.test(k) || hasCardFields(o[k], d + 1)) return true;
  return false;
}
/* a 13–19 digit run that passes the Luhn check, anywhere in the text values */
export function hasCardNumber(o, d = 0) {
  if (o == null || d > 4) return false;
  if (typeof o === "string") {
    for (const m of o.match(/(?:\d[ -]?){13,19}/g) || []) { const s = m.replace(/\D/g, ""); if (s.length >= 13 && s.length <= 19 && luhn(s) && !/^(\d)\1+$/.test(s)) return true; }
    return false;
  }
  if (typeof o === "object") return Object.values(o).some(v => hasCardNumber(v, d + 1));
  return false;
}
function luhn(s) { let sum = 0, alt = false; for (let i = s.length - 1; i >= 0; i--) { let n = +s[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } sum += n; alt = !alt; } return sum % 10 === 0; }

const EMAIL_RX = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
export const isEmail = s => typeof s === "string" && s.length <= 254 && EMAIL_RX.test(s) && /\.[A-Za-z]{2,}$/.test(s);
export const isPhone = s => typeof s === "string" && /^[+]?[\d\s().-]{7,24}$/.test(s) && (s.replace(/\D/g, "").length >= 7 && s.replace(/\D/g, "").length <= 15);

/* field rules: [name, required, max, kind] — kind: text | multi | email | phone | digits | taxid | code | url */
const RULES = {
  signup: [
    ["company", 1, 160, "text"], ["manager", 1, 120, "text"], ["tel", 1, 24, "phone"], ["pob", 0, 12, "digits"], ["municipality", 1, 3, "municipality"],
    ["address", 1, 300, "text"], ["licence_no", 1, 60, "text"], ["industrial_licence", 0, 60, "text"], ["trn", 0, 20, "taxid"], ["website", 0, 200, "url"],
    ["email", 1, 254, "email"], ["activity", 1, 300, "text"], ["products", 1, 6000, "multi"],
    ["officer_name", 1, 120, "text"], ["officer_mobile", 1, 24, "phone"], ["officer_email", 1, 254, "email"],
  ],
  rfq: [["name", 1, 120, "text"], ["email", 1, 254, "email"], ["phone", 0, 24, "phone"], ["company", 0, 160, "text"], ["product", 1, 200, "text"],
    ["quantity", 0, 100, "text"], ["city", 0, 100, "text"], ["sector", 0, 100, "text"], ["deadline", 0, 60, "text"], ["message", 0, 5000, "multi"], ["municipality", 0, 3, "municipality"]],
  contact: [["name", 1, 120, "text"], ["email", 1, 254, "email"], ["phone", 0, 24, "phone"], ["company", 0, 160, "text"], ["subject", 0, 200, "text"], ["message", 1, 5000, "multi"]],
};
const LABEL = {
  company: ["اسم الشركة", "Company name"], manager: ["اسم المدير", "Manager name"], tel: ["رقم الهاتف", "Telephone"], pob: ["ص.ب", "P.O. Box"], municipality: ["البلدية", "Municipality"],
  address: ["العنوان", "Address"], licence_no: ["رقم السجل التجاري", "Commercial registration (CR) number"], industrial_licence: ["الرخصة الصناعية", "Industrial licence"], trn: ["الرقم الضريبي", "Tax ID"],
  website: ["الموقع الإلكتروني", "Website"], email: ["البريد الإلكتروني", "E-mail"], activity: ["النشاط", "Activity"], products: ["المنتجات", "Products"],
  officer_name: ["اسم مسؤول التسجيل", "Registration officer name"], officer_mobile: ["رقم متحرك مسؤول التسجيل", "Registration officer mobile"], officer_email: ["بريد مسؤول التسجيل", "Registration officer e-mail"],
  name: ["الاسم", "Name"], phone: ["الهاتف", "Phone"], product: ["المنتج المطلوب", "Product"], quantity: ["الكمية", "Quantity"], city: ["المدينة", "City"], sector: ["القطاع", "Sector"],
  deadline: ["آخر موعد", "Deadline"], message: ["الرسالة", "Message"], subject: ["الموضوع", "Subject"], categories: ["القطاعات", "Categories"], terms: ["الموافقة على الشروط", "Acceptance of the terms"],
  plan: ["الباقة", "Plan"],
};
function bad(field, why) {
  const l = LABEL[field] || [field, field], w = why === "missing" ? ["مطلوب", "is required"] : why === "long" ? ["أطول من المسموح", "is too long"] : ["غير صحيح", "is not valid"];
  return new ApiError(400, "invalid_field", `${l[0]} ${w[0]} / ${l[1]} ${w[1]}`, { field, why });
}
function clean(kind, v) {
  if (v == null) return "";
  if (typeof v !== "string" && typeof v !== "number") return null;
  return kind === "multi" ? lines(v, 100000) : line(v, 100000);
}

/* validates a request body → {fields, plan, email, …}; throws ApiError(400) naming the first bad field */
export function validate(body) {
  const kind = String(body.kind || "");
  if (!KINDS.includes(kind)) throw new ApiError(400, "bad_kind", "نوع الطلب غير صحيح. / Unknown request kind.");
  if (hasCardFields(body)) throw new ApiError(400, "card_data", "لا ترسل بيانات البطاقة هنا؛ الدفع يتم من صفحة الفاتورة. / Do not send card details here; payment is made on the invoice page.");
  const src = body.fields && typeof body.fields === "object" && !Array.isArray(body.fields) ? body.fields : body;
  /* the RFQ form's line items (owner 2026-11-29, functions/_lib/rfq-items.js): the first item is also the request's product / quantity */
  const items = kind === "rfq" ? cleanItems(src.items) : [];
  const from = items.length ? { ...src, product: line(src.product, 300) || items[0].name, quantity: line(src.quantity, 200) || qtyText(items[0]) } : src;
  const f = {};
  for (const [name, req, max, k] of RULES[kind]) {
    let v = clean(k, from[name]);
    if (v === null) throw bad(name, "invalid");
    if (k === "email") v = v.toLowerCase();
    if (k === "trn" || k === "taxid" || k === "digits") v = v.replace(/[\s-]/g, "");
    if (!v) { if (req) throw bad(name, "missing"); f[name] = ""; continue; }
    if (v.length > max) throw bad(name, "long");
    if (k === "email" && !isEmail(v)) throw bad(name, "invalid");
    if (k === "phone" && !isPhone(v)) throw bad(name, "invalid");
    if (k === "digits" && !/^\d{1,12}$/.test(v)) throw bad(name, "invalid");
    if (k === "trn" && !/^\d{15}$/.test(v)) throw bad(name, "invalid");
    if (k === "taxid" && !/^\d{1,20}$/.test(v)) throw bad(name, "invalid"); // Qatar: the tax ID is optional, digits only
    if (k === "municipality" && !EMIRATES.includes(v)) throw bad(name, "invalid");
    if (k === "url" && !/^(?:https?:\/\/)?[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9-]{1,63})+(?:[/?#][^\s<>"'`]*)?$/.test(v)) throw bad(name, "invalid");
    f[name] = v;
  }
  const out = { kind, fields: f, plan: "", email: f.email, name: f.name || f.manager || "", company: f.company || "", phone: f.phone || f.tel || "", municipality: f.municipality || "",
    subject: f.subject || f.product || "", message: f.message || "" };
  if (kind === "signup") {
    const plan = String(src.plan || body.plan || "");
    if (!PLANS[plan]) throw bad("plan", "invalid");
    const cats = Array.isArray(src.categories) ? src.categories.map(String) : [];
    if (!cats.length) throw bad("categories", "missing");
    if (cats.length > CATEGORIES.length || cats.some(c => !CATEGORIES.includes(c))) throw bad("categories", "invalid");
    f.categories = [...new Set(cats)];
    const n = f.products.split("\n").filter(x => x.trim()).length, lim = PLANS[plan].products;
    if (lim > 0 && lim !== Infinity && n > lim) throw new ApiError(400, "too_many_products", `عدد المنتجات (${n}) أكبر من حد الباقة (${lim}). / ${n} products is more than the plan allows (${lim}).`, { field: "products", limit: lim });
    if (src.terms !== true) throw bad("terms", "missing");
    f.terms = true;
    f.signed = src.signed === true;
    f.docs = Array.isArray(src.docs) ? [...new Set(src.docs.map(String).filter(d => DOCS.includes(d)))] : [];
    /* «هل هذه منشأتك؟» (owner 2026-12-04): the directory profile this registration claims, a path of the site (/company-<slug>,
       /company.html#…). Kept with the request and, after payment, on the member as a claim the team verifies (pay-activate.js); a
       malformed value is dropped, never an error (the registration itself does not depend on it) */
    const claim = line(src.claim, 200);
    if (CLAIM_RX.test(claim)) { f.claim = claim; f.claim_name = line(src.claim_name, 160); }
    out.plan = plan;
  }
  if (items.length) f.items = items;
  if (hasCardNumber(FREE_TEXT.map(k => f[k] || "").concat(items.map(it => [it.name, it.qty, it.unit, it.specs, it.delivery].join(" "))))) throw new ApiError(400, "card_data", "يبدو أن أحد الحقول يحتوي رقم بطاقة؛ لا ترسل بيانات البطاقة هنا. / A field looks like a card number; do not send card details here.");
  /* owner 2026-12-03: links together with spam / phishing wording, risky links, a flood of links → refused (the form says why) */
  const sp = spamCheck([f.subject, f.message, f.products, f.activity].filter(Boolean).join("\n"));
  if (sp.spam) throw new ApiError(400, "spam_suspected", SPAM_MSG, { reasons: sp.reasons });
  out.lang = body.lang === "en" ? "en" : "ar";
  out.source = body.source === "maryam" ? "maryam" : "form";
  out.page = line(body.page, 200).replace(/[^\w\-./#?=&%]/g, "");
  out.idem = /^[A-Za-z0-9_-]{16,64}$/.test(String(body.idem || "")) ? String(body.idem) : "";
  return out;
}

function answer(inq, inv) {
  const r = { ref: inq.ref };
  if (inv) r.invoice = { no: inv.no, plan: inv.plan, net: fromMinor(inv.net_minor), vat: fromMinor(inv.vat_minor), total: fromMinor(inv.total_minor), currency: inv.currency, pay_url: "/pay.html#inv=" + inv.pay_token };
  return r;
}
async function existing(env, v) {
  if (!v.idem) return null;
  const inq = await env.DB.prepare("SELECT ref, kind, email_key FROM inquiries WHERE client_key = ?").bind(v.idem).first();
  if (!inq) return null;
  if (inq.email_key !== v.email || inq.kind !== v.kind) throw new ApiError(409, "duplicate_key", "أعد تحميل الصفحة وأرسل الطلب من جديد. / Reload the page and send the form again.");
  const inv = inq.kind === "signup" ? await env.DB.prepare("SELECT no, plan, net_minor, vat_minor, total_minor, currency, pay_token FROM invoices WHERE inquiry_ref = ?").bind(inq.ref).first() : null;
  return answer(inq, inv);
}

/* POST /api/inquiries → {status, body} */
export async function createInquiry(env, request, body, nowMs = Date.now()) {
  needDb(env);
  const v = validate(body);
  const dup = await existing(env, v); if (dup) return { status: 200, body: { ...dup, repeated: true } };
  const net = await ipHash(request, env), ek = await keyHash(env, "email|" + v.email);
  if (!(await rateOk(env, "inq10|" + net, LIM.perNet10min, 600, nowMs)) || !(await rateOk(env, "inqday|" + net, LIM.perNetDay, 86400, nowMs)) || !(await rateOk(env, "inqmail|" + ek, LIM.perEmailDay, 86400, nowMs)))
    throw new ApiError(429, "rate_limited", "طلبات كثيرة خلال وقت قصير، حاول بعد قليل. / Too many requests in a short time, please try again later.");
  const year = uaeYear(nowMs), t = new Date(nowMs).toISOString();
  const inq = { id: rid(16), ref: refFor(year, await nextSeq(env, "inq:" + year)) };
  const stmts = [env.DB.prepare("INSERT INTO inquiries (id, ref, kind, status, name, company, email, email_key, phone, municipality, plan, subject, message, payload_json, lang, source, page, ip_hash, client_key, created_at, updated_at) VALUES (?, ?, ?, 'received', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(inq.id, inq.ref, v.kind, v.name, v.company, v.email, v.email, v.phone, v.municipality, v.plan, v.subject, v.message, JSON.stringify(v.fields), v.lang, v.source, v.page, net, v.idem, t, t)];
  let inv = null;
  if (v.kind === "signup") {
    const q = quote(v.plan);
    inv = { id: rid(16), no: invoiceNoFor(year, await nextSeq(env, "inv:" + year)), pay_token: token32(), ...q };
    stmts.push(env.DB.prepare("INSERT INTO invoices (id, no, inquiry_ref, email, company, plan, plan_name_ar, plan_name_en, period_days, net_minor, vat_bp, vat_minor, total_minor, currency, status, pay_token, issued_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?)")
      .bind(inv.id, inv.no, inq.ref, v.email, v.company, q.plan, q.plan_name_ar, q.plan_name_en, q.period_days, q.net_minor, q.vat_bp, q.vat_minor, q.total_minor, q.currency, inv.pay_token, t, t, t));
  }
  try { await env.DB.batch(stmts); }
  catch (e) {
    if (noTable(e)) throw e;
    if (v.idem && /unique/i.test(String(e && e.message))) { const again = await existing(env, v); if (again) return { status: 200, body: { ...again, repeated: true } }; }
    throw e;
  }
  return { status: 201, body: answer(inq, inv) };
}
