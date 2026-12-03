/* «الطلبيات» — the order lifecycle after a quote (owner decision 2026-11-29; schema/orders.sql; the reference design is Made in Egypt Gate's
   worker/src/orders.js):
     buyer request → quotes ONLY from registered members, sent from their dashboard «طلبات واردة لي» (POST /api/me/requests/reply with a
     price: rfq-route.js replyRequest → saveQuote) → the buyer accepts ONE quote (or declines quotes) on the tracking page → purchase order
     PO-<ref> (both parties get it by e-mail with its printable page and a PDF) → the supplier marks «تم الشحن / جاري التسليم» then «تم التسليم»
     from his dashboard → the buyer confirms «تم الاستلام» and rates the supplier and the platform (1–5 + comment) → the owner's /admin and
     daily report see the pipeline and the ratings.
   E-mail is only the notice channel: every e-mail carries a link into the platform (the tracking page, the dashboard, the PO page).
   Buyer API (the signed token `t` of the tracking link track.html#<ref>&t=<sig>, which only the buyer's own e-mails carry):
     GET  /api/inquiries/<ref>/orders?t=                 → {ref, status, quotes:[…], order, can_accept}
     POST /api/inquiries/<ref>/quotes/<id>/accept {t}     → 201 {ok, order} (the same quote again → {ok, already}; another → 409 already_ordered)
     POST /api/inquiries/<ref>/quotes/<id>/decline {t, reason} → {ok} (the supplier is told; he may send a revised quote)
     POST /api/inquiries/<ref>/received {t, supplier_stars?, …} → {ok, order}
     POST /api/inquiries/<ref>/rate {t, supplier_stars, supplier_comment, platform_stars, platform_comment} → {ok} (once, after receipt)
     POST /api/inquiries/<ref>/messages {t, thread, text} → 201 {ok, thread} — «رسالة للمورّد» (owner 2026-12-03, functions/_lib/relay.js:
       the GET above carries one thread per supplier who answered, and every quote its thread_id)
     GET  /api/inquiries/po?t=<id>.<sig>[&format=pdf]     → the printable purchase order (HTML, or the PDF)
   Supplier API (signed in; his own orders only): GET /api/me/orders · POST /api/me/orders/<po_no>/shipped|delivered {note}
   Cron (POST /api/mail/followup-run, every 15 minutes): ONE reminder to the buyer 3 days after «تم التسليم», or after a receipt without a rating.
   Privacy: the buyer's e-mail / phone never appear on a purchase order or reach the supplier through these pages, and the supplier's
   never reach the buyer: a purchase order carries NAMES only (the buyer's first name and company, the supplier's company). Owner
   2026-11-29 «اه امنع»: a quote (price, minimum order, lead time, its notes), a shipping note, a decline reason or a rating comment that
   carries a phone number, an e-mail address, a link, a social handle or «واتساب / اتصل / call + digits» is refused whole (400,
   functions/_lib/contacts.js) — nothing is stored or sent; quotes stored before that rule are shown with their contacts cut out.
   Without the tables every endpoint answers 503 orders_off. */
import { ApiError, json, errOut, needDb, readJson, sameOrigin, line, lines, rid, now, iso, rateOk, ipHash } from "./db.js";
import { sendMail, bilingual, mailOn, esc } from "./mail.js";
import { authMember, secretOf, hmac, safeEq, bearer, effPlan } from "./auth.js";
import { SITE } from "./mail-center.js";
import { REF_RX } from "./inquiries.js";
import { maskPII } from "./websearch.js";
import { reportPdf, toBase64 } from "./report-pdf.js";
import { contactIn, contactInPrice, scrubLines, nameNoContact, CONTACT_MSG, CONTACT_MSG_TEXT } from "./contacts.js";
import { buyerThreads, buyerMessage, memberThread } from "./relay.js";

/* the brand of this platform (the only lines to change when this module is copied to another Gulf platform) */
export const BRAND = Object.freeze({ ar: "منصة صنع في قطر", en: "Made in Qatar Gate", currency: "QAR", tz: 3, color: "#5E0F27" });
export const ORD = Object.freeze({ remindDays: 3, comment: 1000, reason: 300, note: 300, buyerPerRefHour: 30, buyerPerIpHour: 60, supplierPerHour: 60, failIpHour: 20 });
export const CURRENCIES = ["AED", "SAR", "QAR", "OMR", "KWD", "BHD", "USD", "EUR", "GBP", "CNY", "EGP"];
const PO_RX = /^PO-[A-Z]{3,5}-\d{4}-\d{6,}$/;
const err = (status, code, error, extra) => new ApiError(status, code, error, extra);
const jp = (s, d) => { try { return JSON.parse(s || "") || d; } catch (e) { return d; } };
const localDay = (ms = Date.now()) => new Date(ms + BRAND.tz * 3600e3).toISOString().slice(0, 10);
const STAR = n => "★".repeat(n) + "☆".repeat(5 - n);
export const ST_LABEL = { issued: ["صدر أمر الشراء", "Purchase order issued"], shipped: ["تم الشحن / جاري التسليم", "Shipped / being delivered"], delivered: ["تم التسليم", "Delivered"], received: ["تم الاستلام", "Received"] };
const RANK = { issued: 0, shipped: 1, delivered: 2, received: 3 };
const SAFETY = { ar: "تنبيه: المنصة لا تطلب منك أي تحويل لحسابها. الدفع والتسليم يُتفق عليهما بين المشتري والمورّد، وتأكّد من بيانات حساب المورّد البنكي من مصدر رسمي.", en: "Note: the platform never asks you to pay it. Payment and delivery are agreed between the buyer and the supplier; confirm the supplier's bank details through an official source." };

/* a phone number, an e-mail address or a link in a free text (the owner's public site edits: functions/_lib/content.js). What a buyer and
   a supplier write to each other is checked by the stricter contactIn of functions/_lib/contacts.js (also social handles, bare web
   addresses and «واتساب / اتصل / call + digits»; owner 2026-11-29: no contact details before a purchase order) */
export const hasContact = s => { const t = String(s || ""); return maskPII(t) !== t || /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(t) || /https?:\/\/|www\./i.test(t); };

/* ---------- the tables (fail soft until schema/orders.sql is applied) ---------- */
let ON = false;
export async function ordersOn(env) {
  if (ON) return true;
  if (!env || !env.DB) return false;
  try {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('rfq_quotes', 'quote_decisions', 'purchase_orders', 'order_ratings')").first("n");
    ON = n === 4; return ON;
  } catch (e) { return false; }
}
export const _resetOrdersOn = () => { ON = false; };
const OFF = () => err(503, "orders_off", "الطلبيات غير مفعّلة بعد على المنصة / orders are not enabled yet");

/* ---------- signed links ---------- */
export async function trackSig(env, ref) { const s = secretOf(env); return s ? (await hmac(s, "track|" + String(ref).toUpperCase())).slice(0, 32) : ""; }
/* the buyer's own tracking link (only his e-mails carry it): his quotes, the purchase order, the receipt and the rating */
export async function trackLink(env, ref) { const t = await trackSig(env, ref); return `${SITE}/track.html#${ref}${t ? "&t=" + t : ""}`; }
async function trackOk(env, ref, t) { const want = await trackSig(env, ref); return !!want && /^[\w-]{32}$/.test(String(t || "")) && safeEq(want, String(t)); }
const poSig = async (env, id) => (await hmac(secretOf(env), "po|" + id)).slice(0, 24);
export async function poUrl(env, id, fmt) { return `${SITE}/api/inquiries/po?t=${id}.${await poSig(env, id)}${fmt ? "&format=" + fmt : ""}`; }
async function poByTok(env, t) {
  const m = /^([a-z0-9]{16})\.([\w-]{24})$/.exec(String(t || ""));
  if (!m || !secretOf(env) || !safeEq(m[2], await poSig(env, m[1]))) return null;
  return env.DB.prepare("SELECT * FROM purchase_orders WHERE id = ?").bind(m[1]).first();
}
export const poNo = ref => "PO-" + String(ref).toUpperCase();
const DASH = `${SITE}/dashboard.html#orders`;

/* ---------- a quote from the dashboard (rfq-route.js replyRequest) ---------- */
/* the quote fields of a dashboard answer → {price, currency, moq, lead_time, validity} or null when no price was given; throws on a bad field */
export function quoteFields(b) {
  const price = line(b && b.price, 60);
  if (!price) return null;
  if (!/[0-9٠-٩]/.test(price)) throw err(400, "invalid_price", "اكتب السعر بالأرقام / Write the price in figures");
  const currency = line(b.currency, 3).toUpperCase() || BRAND.currency;
  if (!CURRENCIES.includes(currency)) throw err(400, "invalid_currency", "العملة غير صحيحة / Invalid currency");
  const validity = line(b.validity, 10);
  if (validity && (!/^\d{4}-\d{2}-\d{2}$/.test(validity) || validity < localDay())) throw err(400, "invalid_validity", "تاريخ صلاحية العرض غير صحيح / Invalid validity date");
  const q = { price, currency, moq: line(b.moq, 60), lead_time: line(b.lead_time, 80), validity };
  if (contactInPrice(q.price) || contactIn(q.moq) || contactIn(q.lead_time)) throw noContactInQuote("quote");
  return q;
}
/* the supplier's name on a quote and on its purchase order: the company of his account, else his name, else the company he REGISTERED
   with (a paid registration activates the plan without copying the company into the account, auth.js activatePlan: until he fills
   «ملف المصنع» his quote and the buyer's purchase order named him «عضو مسجّل» only) */
export async function supplierName(env, member) {
  /* an e-mail address or a phone number written into the name never reaches the buyer (functions/_lib/contacts.js) */
  const own = line(nameNoContact(member && member.company), 160) || line(nameNoContact(member && member.name), 120);
  if (own) return own;
  try {
    const c = await env.DB.prepare("SELECT company FROM inquiries WHERE kind = 'signup' AND email_key = ? AND company != '' ORDER BY created_at DESC LIMIT 1").bind(String((member && member.email) || "").toLowerCase()).first("company");
    if (nameNoContact(c)) return line(nameNoContact(c), 160);
  } catch (e) { /* no registration to read: the neutral words */ }
  return "عضو مسجّل";
}
/* 400 contact_in_text: a quote (or the written answer with it) that carries a way to reach the supplier outside the platform is refused
   whole — nothing is stored and nothing is sent (owner 2026-11-29) */
export const noContactInQuote = field => err(400, "contact_in_text", `${CONTACT_MSG.ar} / ${CONTACT_MSG.en}`, { field });
const noContactInText = (code, field) => err(400, code, `${CONTACT_MSG_TEXT.ar} / ${CONTACT_MSG_TEXT.en}`, { field });
export async function saveQuote(env, { ref, member, q, note, replyId, nowMs = Date.now() }) {
  if (!q || !(await ordersOn(env))) return null;
  const id = rid(16);
  await env.DB.prepare("INSERT INTO rfq_quotes (id, inquiry_ref, member_id, supplier_name, price, currency, moq, lead_time, validity, note, reply_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, ref, member.id, await supplierName(env, member), q.price, q.currency, q.moq, q.lead_time, q.validity, lines(note, 3000), replyId || "", iso(nowMs)).run();
  return id;
}
/* the lines of a quote, for the buyer's e-mail */
export function quoteLines(q, en) {
  return [`${en ? "Price" : "السعر"}: ${q.price} ${q.currency}`, q.moq ? `${en ? "Minimum order" : "أقل كمية"}: ${q.moq}` : "", q.lead_time ? `${en ? "Lead time" : "مدة التوريد"}: ${q.lead_time}` : "",
    q.validity ? `${en ? "Valid until" : "العرض ساري حتى"}: ${q.validity}` : ""].filter(Boolean).join("\n");
}

/* ---------- shapes ---------- */
const reqRow = (env, ref) => env.DB.prepare("SELECT id, ref, kind, status, name, company, email, municipality, subject, payload_json, lang, created_at FROM inquiries WHERE ref = ?").bind(ref).first();
const poOfRef = (env, ref) => env.DB.prepare("SELECT * FROM purchase_orders WHERE inquiry_ref = ?").bind(ref).first();
const ratingOf = (env, poId) => env.DB.prepare("SELECT * FROM order_ratings WHERE po_id = ?").bind(poId).first();
const closedSt = s => /^(closed|blocked|spam|cancell?ed|archived)$/i.test(String(s || ""));
const validityPassed = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) && String(v) < localDay();
export function poOut(p, { rating = null, side = "buyer" } = {}) {
  if (!p) return null;
  const st = ST_LABEL[p.status] || [p.status, p.status];
  return { po_no: p.po_no, ref: p.inquiry_ref, status: p.status, status_label: st[0], status_label_en: st[1], supplier_name: p.supplier_name, buyer_name: p.buyer_name, buyer_company: p.buyer_company,
    about: p.about, items: jp(p.items_json, []), terms: jp(p.terms_json, {}), price: p.price, currency: p.currency, ship_note: p.ship_note,
    issued_at: p.issued_at, shipped_at: p.shipped_at, delivered_at: p.delivered_at, received_at: p.received_at, rated: !!rating,
    ...(rating ? { rating: side === "supplier" ? { supplier_stars: rating.supplier_stars, supplier_comment: rating.supplier_comment, created_at: rating.created_at }
      : { supplier_stars: rating.supplier_stars, supplier_comment: rating.supplier_comment, platform_stars: rating.platform_stars, platform_comment: rating.platform_comment, created_at: rating.created_at } } : {}) };
}
async function poFull(env, p, side) { return { ...poOut(p, { rating: await ratingOf(env, p.id), side }), url: await poUrl(env, p.id), pdf_url: await poUrl(env, p.id, "pdf") }; }

/* every quote of a request as the buyer sees it (the latest of each supplier can be accepted while nothing was ordered) */
async function quotesOf(env, inq, po) {
  const rows = (await env.DB.prepare("SELECT q.*, d.decision, d.reason AS d_reason FROM rfq_quotes q LEFT JOIN quote_decisions d ON d.quote_id = q.id WHERE q.inquiry_ref = ? ORDER BY q.created_at, q.id").bind(inq.ref).all()).results || [];
  const latest = new Map(); for (const q of rows) latest.set(q.member_id, q.id);
  return rows.map(q => {
    const isLatest = latest.get(q.member_id) === q.id, expired = validityPassed(q.validity), accepted = !!(po && po.quote_id === q.id);
    const open = isLatest && !q.decision && !expired && !po && !closedSt(inq.status);
    return { id: q.id, from: nameNoContact(q.supplier_name) || "عضو مسجّل", price: q.price, currency: q.currency, moq: q.moq, lead_time: q.lead_time, validity: q.validity, note: scrubLines(q.note), created_at: q.created_at,
      latest: isLatest, decision: accepted ? "accepted" : q.decision || "", decline_reason: q.decision === "declined" ? q.d_reason || "" : "", expired, can_accept: open, can_decline: open };
  });
}
export async function buyerView(env, inq) {
  const po = await poOfRef(env, inq.ref), quotes = await quotesOf(env, inq, po);
  /* the buyer's page shows only: his product / items, the quotes (price, minimum order, lead time, validity, notes) with each supplier's
     company name, and the purchase order — never a supplier's e-mail or phone (owner 2026-11-29) */
  const f = jp(inq.payload_json, {});
  const items = (Array.isArray(f.items) ? f.items : []).slice(0, 50).map(it => ({ name: line(it && it.name, 200), qty: line(it && it.qty, 60), unit: line(it && it.unit, 30) })).filter(it => it.name);
  /* «رسالة للمورّد» (owner 2026-12-03): one thread per supplier who answered; each quote names its supplier's thread (never his member id) */
  const threads = await buyerThreads(env, inq), byMember = new Map((threads || []).map(t => [t.member, t.id]));
  const rows = (await env.DB.prepare("SELECT id, member_id FROM rfq_quotes WHERE inquiry_ref = ?").bind(inq.ref).all()).results || [], qm = new Map(rows.map(r => [r.id, r.member_id]));
  for (const q of quotes) q.thread_id = byMember.get(qm.get(q.id)) || "";
  return { ok: true, ref: inq.ref, status: inq.status, about: line(f.product || inq.subject, 200), items, quotes, can_accept: quotes.some(q => q.can_accept), order: po ? await poFull(env, po, "buyer") : null, register: "register.html",
    messages_on: !!threads, threads: (threads || []).map(t => ({ id: t.id, from: t.from, messages: t.messages, can_write: t.can_write, last_at: t.last_at })) };
}

/* ---------- buyer actions ---------- */
export async function acceptQuote(env, inq, qid, nowMs = Date.now()) {
  if (closedSt(inq.status)) throw err(409, "closed", "هذا الطلب مغلق / this request is closed");
  const q = await env.DB.prepare("SELECT * FROM rfq_quotes WHERE id = ? AND inquiry_ref = ?").bind(qid, inq.ref).first();
  if (!q) throw err(404, "quote_not_found", "العرض غير موجود على هذا الطلب / quote not found on this request");
  const have = await poOfRef(env, inq.ref);
  if (have) {
    if (have.quote_id === q.id) return { status: 200, body: { ok: true, already: true, order: await poFull(env, have, "buyer") } };
    throw err(409, "already_ordered", "وافقت على عرض آخر وصدر له أمر شراء / you already accepted another quote and a purchase order was issued", { po_no: have.po_no });
  }
  const last = await env.DB.prepare("SELECT id FROM rfq_quotes WHERE inquiry_ref = ? AND member_id = ? ORDER BY created_at DESC, id DESC LIMIT 1").bind(inq.ref, q.member_id).first("id");
  if (last !== q.id) throw err(409, "superseded", "أرسل المورّد عرضاً معدّلاً بعد هذا العرض — وافق على آخر عرض / the supplier sent a revised quote: accept the latest one");
  const d = await env.DB.prepare("SELECT decision FROM quote_decisions WHERE quote_id = ?").bind(q.id).first("decision");
  if (d === "declined") throw err(409, "quote_declined", "رفضت هذا العرض من قبل / you declined this quote");
  if (validityPassed(q.validity)) throw err(409, "quote_expired", "انتهت صلاحية هذا العرض — اطلب من المورّد عرضاً جديداً / this quote's validity has passed: ask the supplier for a new one");
  const sup = await env.DB.prepare("SELECT id, email, name, company FROM members WHERE id = ?").bind(q.member_id).first();
  if (!sup) throw err(409, "supplier_unavailable", "هذا المورّد لم يعد متاحاً / this supplier is no longer available");
  const f = jp(inq.payload_json, {}), t = iso(nowMs), id = rid(16), no = poNo(inq.ref);
  const items = (Array.isArray(f.items) ? f.items : []).slice(0, 50).map(it => ({ name: line(it.name, 200), qty: line(it.qty, 60), unit: line(it.unit, 30) })).filter(it => it.name);
  const terms = { price: q.price, currency: q.currency, moq: q.moq, lead_time: q.lead_time, validity: q.validity, note: lines(scrubLines(q.note || "", 1500), 1500), quantity: line(f.quantity, 100), city: line(f.city, 100), municipality: inq.municipality || "", needed_by: line(f.deadline, 60) };
  const ins = await env.DB.prepare(`INSERT INTO purchase_orders (id, po_no, inquiry_ref, quote_id, supplier_id, supplier_name, buyer_name, buyer_company, about, items_json, terms_json, price, currency, status, issued_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'issued', ?, ?) ON CONFLICT DO NOTHING`)
    .bind(id, no, inq.ref, q.id, sup.id, q.supplier_name, line(String(f.name || inq.name || "").split(" ")[0], 60), line(f.company || inq.company, 160), line(f.product || inq.subject, 200), JSON.stringify(items), JSON.stringify(terms), q.price, q.currency, t, t).run();
  if (!ins.meta || !ins.meta.changes) return acceptQuote(env, { ...inq, status: (await reqRow(env, inq.ref)).status }, qid, nowMs); // a parallel accept won: answer as it did
  await env.DB.prepare("INSERT INTO quote_decisions (quote_id, inquiry_ref, decision, reason, created_at) VALUES (?, ?, 'accepted', '', ?) ON CONFLICT(quote_id) DO UPDATE SET decision = 'accepted', created_at = excluded.created_at").bind(q.id, inq.ref, t).run();
  await env.DB.prepare("UPDATE inquiries SET status = 'ordered', updated_at = ? WHERE ref = ?").bind(t, inq.ref).run();
  const po = await poOfRef(env, inq.ref), mails = await poMails(env, inq, po, sup);
  return { status: 201, body: { ok: true, order: await poFull(env, po, "buyer"), buyer_notified: mails.buyer, supplier_notified: mails.supplier } };
}

export async function declineQuote(env, inq, qid, b, nowMs = Date.now()) {
  const q = await env.DB.prepare("SELECT * FROM rfq_quotes WHERE id = ? AND inquiry_ref = ?").bind(qid, inq.ref).first();
  if (!q) throw err(404, "quote_not_found", "العرض غير موجود على هذا الطلب / quote not found on this request");
  const po = await poOfRef(env, inq.ref);
  if (po && po.quote_id === q.id) throw err(409, "accepted", "وافقت على هذا العرض وصدر له أمر شراء / this quote was accepted (purchase order issued)");
  if (await env.DB.prepare("SELECT decision FROM quote_decisions WHERE quote_id = ?").bind(q.id).first("decision")) return { status: 200, body: { ok: true, already: true } };
  const reason = line(b && b.reason, ORD.reason);
  if (reason && contactIn(reason)) throw noContactInText("invalid_reason", "reason");
  await env.DB.prepare("INSERT INTO quote_decisions (quote_id, inquiry_ref, decision, reason, created_at) VALUES (?, ?, 'declined', ?, ?) ON CONFLICT(quote_id) DO NOTHING").bind(q.id, inq.ref, reason, iso(nowMs)).run();
  const sup = await env.DB.prepare("SELECT email, company FROM members WHERE id = ?").bind(q.member_id).first();
  let sent = false;
  if (sup && sup.email) {
    const dash = `${SITE}/dashboard.html#myrfq`;
    const m = bilingual({ lang: "ar", ar: `لم يقبل المشتري عرض السعر الذي أرسلته على الطلب ${inq.ref}.${reason ? "\nالسبب: " + reason : ""}\n\nتستطيع إرسال عرض معدّل من لوحة المصنع («طلبات واردة لي»):\n${dash}`,
      en: `The buyer declined the quote you sent on request ${inq.ref}.${reason ? "\nReason: " + reason : ""}\n\nYou can send a revised quote from your factory dashboard («Requests for me»):\n${dash}`,
      footAr: `${BRAND.ar} — وصلتك لأنك أرسلت عرض سعر على طلب في المنصة.`, footEn: `${BRAND.en} — you sent a quote on a platform request.`, button: { url: dash, ar: "لوحة المصنع", en: "Factory dashboard" } });
    const r = await sendMail(env, { to: sup.email, id: "qdec-" + q.id, subject: `لم يقبل المشتري عرضك على الطلب ${inq.ref} / Quote declined`, text: m.text, html: m.html, log: { kind: "order_mail", company: sup.company, what: "رفض المشتري عرض السعر / Quote declined " + inq.ref } });
    sent = !!r.sent;
  }
  return { status: 200, body: { ok: true, supplier_notified: sent } };
}

const starOf = v => { const n = typeof v === "string" && /^\s*[1-5]\s*$/.test(v) ? +v : v; return Number.isInteger(n) && n >= 1 && n <= 5 ? n : 0; };
export async function rateOrder(env, inq, b, nowMs = Date.now()) {
  const po = await poOfRef(env, inq.ref);
  if (!po) throw err(404, "no_order", "لا يوجد أمر شراء على هذا الطلب / no purchase order on this request");
  if (po.status !== "received") throw err(409, "not_received", "أكّد استلام الطلبية أولاً ثم قيّم / confirm receipt first, then rate");
  const ss = starOf(b.supplier_stars), ps = starOf(b.platform_stars);
  if (!ss || !ps) throw err(400, "stars_required", "اختر تقييماً من 1 إلى 5 للمورّد وللمنصة / choose 1 to 5 stars for the supplier and for the platform");
  const sc = lines(b.supplier_comment, ORD.comment), pc = lines(b.platform_comment, ORD.comment);
  if (contactIn(sc) || contactIn(pc)) throw noContactInText("invalid_comment", contactIn(sc) ? "supplier_comment" : "platform_comment");
  const ins = await env.DB.prepare("INSERT INTO order_ratings (po_id, inquiry_ref, supplier_id, supplier_stars, supplier_comment, platform_stars, platform_comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(po_id) DO NOTHING")
    .bind(po.id, inq.ref, po.supplier_id, ss, sc, ps, pc, iso(nowMs)).run();
  if (!ins.meta || !ins.meta.changes) return { status: 200, body: { ok: true, already: true } };
  const sup = await env.DB.prepare("SELECT email, company FROM members WHERE id = ?").bind(po.supplier_id).first();
  if (sup && sup.email) {
    const m = bilingual({ lang: "ar", ar: `قيّم المشتري الطلبية — أمر الشراء ${po.po_no}: ${STAR(ss)} (${ss} من 5)${sc ? "\nتعليقه: " + sc : ""}\n\nلوحة المصنع: ${DASH}`,
      en: `The buyer rated the order — purchase order ${po.po_no}: ${ss} of 5${sc ? "\nComment: " + sc : ""}\n\nDashboard: ${DASH}`, footAr: `${BRAND.ar} — لديك أمر شراء على المنصة.`, footEn: `${BRAND.en} — you have a purchase order on the platform.` });
    await sendMail(env, { to: sup.email, id: "orate-" + po.id, subject: `تقييم المشتري للطلبية ${po.po_no} / Buyer rating`, text: m.text, html: m.html, log: { kind: "order_mail", company: sup.company, what: "تقييم المشتري / Buyer rating " + po.po_no } });
  }
  return { status: 200, body: { ok: true } };
}
export async function markReceived(env, inq, b, nowMs = Date.now()) {
  const po = await poOfRef(env, inq.ref);
  if (!po) throw err(404, "no_order", "لا يوجد أمر شراء على هذا الطلب / no purchase order on this request");
  let already = po.status === "received";
  if (!already) {
    const t = iso(nowMs);
    const up = await env.DB.prepare("UPDATE purchase_orders SET status = 'received', received_at = ?, updated_at = ? WHERE id = ? AND status != 'received'").bind(t, t, po.id).run();
    if (!up.meta || !up.meta.changes) already = true;
    else {
      await env.DB.prepare("UPDATE inquiries SET status = 'completed', updated_at = ? WHERE ref = ?").bind(t, inq.ref).run();
      const sup = await env.DB.prepare("SELECT email, company FROM members WHERE id = ?").bind(po.supplier_id).first();
      if (sup && sup.email) {
        const m = bilingual({ lang: "ar", ar: `أكّد المشتري استلام الطلبية — أمر الشراء ${po.po_no} (${po.about}).\n\nأمر الشراء: ${await poUrl(env, po.id)}\nلوحة المصنع: ${DASH}`,
          en: `The buyer confirmed receipt of the order — purchase order ${po.po_no}.\n\nPurchase order: ${await poUrl(env, po.id)}\nDashboard: ${DASH}`, footAr: `${BRAND.ar} — لديك أمر شراء على المنصة.`, footEn: `${BRAND.en} — you have a purchase order on the platform.` });
        await sendMail(env, { to: sup.email, id: "orcv-" + po.id, subject: `أكّد المشتري استلام الطلبية ${po.po_no} / Receipt confirmed`, text: m.text, html: m.html, log: { kind: "order_mail", company: sup.company, what: "تأكيد الاستلام / Receipt confirmed " + po.po_no } });
      }
    }
  }
  let rated;
  if (b && (b.supplier_stars != null || b.platform_stars != null)) { const r = await rateOrder(env, inq, b, nowMs); rated = !r.body.already; }
  const fresh = await poOfRef(env, inq.ref);
  return { status: 200, body: { ok: true, ...(already ? { already: true } : {}), ...(rated !== undefined ? { rated } : {}), order: await poFull(env, fresh, "buyer") } };
}

/* ---------- the purchase order: its lines, the two e-mails, the PDF and the printable page ---------- */
export function poLines(po, en) {
  const T = jp(po.terms_json, {}), items = jp(po.items_json, []), L = [];
  L.push(`${en ? "Purchase order" : "أمر الشراء"}: ${po.po_no}`, `${en ? "Request" : "رقم الطلب"}: ${po.inquiry_ref}`, `${en ? "Date" : "التاريخ"}: ${String(po.issued_at).slice(0, 10)}`);
  L.push(`${en ? "Buyer" : "المشتري"}: ${[po.buyer_name, po.buyer_company].filter(Boolean).join(" — ") || "—"}`, `${en ? "Supplier" : "المورّد"}: ${po.supplier_name}`);
  if (po.about) L.push(`${en ? "Subject" : "الموضوع"}: ${po.about}`);
  items.forEach((it, i) => L.push(`${i + 1}. ${it.name}${it.qty ? " × " + it.qty : ""}${it.unit ? " " + it.unit : ""}`));
  if (T.quantity && !items.length) L.push(`${en ? "Quantity" : "الكمية"}: ${T.quantity}`);
  if (T.price) L.push(`${en ? "Price (the supplier's quote)" : "السعر (من عرض المورّد)"}: ${T.price} ${T.currency || ""}`);
  if (T.moq) L.push(`${en ? "Minimum order" : "أقل كمية"}: ${T.moq}`);
  if (T.lead_time) L.push(`${en ? "Lead time" : "مدة التوريد"}: ${T.lead_time}`);
  if (T.validity) L.push(`${en ? "Quote valid until" : "العرض ساري حتى"}: ${T.validity}`);
  if (T.city) L.push(`${en ? "Delivery" : "التسليم"}: ${T.city}`);
  if (T.needed_by) L.push(`${en ? "Needed by" : "مطلوب قبل"}: ${T.needed_by}`);
  return L;
}
export function poPdf(po) {
  const B = [{ h: `أمر الشراء ${po.po_no} / Purchase order` }];
  for (const l of poLines(po, false)) B.push({ li: l });
  B.push({ gap: true });
  for (const l of poLines(po, true)) B.push({ li: l });
  B.push({ gap: true }, { p: `صدر أمر الشراء هذا من ${BRAND.ar} عندما وافق المشتري على عرض المورّد المرسل من لوحة المصنع. السعر والشروط من عرض المورّد كما كتبه. المنصة ليست طرفاً في الدفع.` },
    { p: `Issued by ${BRAND.en} when the buyer accepted the supplier's quote sent from the factory dashboard. Price and terms are the supplier's quote as written. The platform is not a party to the payment.` });
  return reportPdf({ title: `Purchase order ${po.po_no}`, subtitle: `${BRAND.ar} · ${BRAND.en}`, blocks: B });
}
async function poMails(env, inq, po, sup) {
  const url = await poUrl(env, po.id), track = await trackLink(env, inq.ref), lang = inq.lang === "en" ? "en" : "ar";
  let att; try { att = [{ filename: `${po.po_no}.pdf`, content: toBase64(poPdf(po)) }]; } catch (e) { att = undefined; }
  const bm = bilingual({ lang, ar: `وافقت على عرض ${po.supplier_name} على طلبك ${inq.ref}، وأرسلت المنصة أمر الشراء إلى المورّد.\n\n${poLines(po, false).join("\n")}\n\nأمر الشراء (للطباعة): ${url}${att ? "\n(نسخة PDF مرفقة.)" : ""}\nتابع الشحن والتسليم، ثم أكّد الاستلام وقيّم المورّد والمنصة من صفحة التتبع:\n${track}\n\n${SAFETY.ar}`,
    en: `You accepted the quote of ${po.supplier_name} on your request ${inq.ref}; the platform sent the purchase order to the supplier.\n\n${poLines(po, true).join("\n")}\n\nPurchase order (printable): ${url}${att ? "\n(A PDF copy is attached.)" : ""}\nFollow shipping and delivery, then confirm receipt and rate the supplier and the platform on the tracking page:\n${track}\n\n${SAFETY.en}`,
    footAr: `${BRAND.ar} — وصلتك لأنك وافقت على عرض سعر في المنصة.`, footEn: `${BRAND.en} — you accepted a quote on the platform.`, button: { url: track, ar: "متابعة الطلبية", en: "Follow the order" } });
  const rb = await sendMail(env, { to: inq.email, id: "pob-" + po.id, subject: lang === "en" ? `Purchase order ${po.po_no} — ${BRAND.en}` : `أمر الشراء ${po.po_no} — ${BRAND.ar}`, text: bm.text, html: bm.html, attachments: att,
    log: { kind: "order_mail", company: po.buyer_company, what: "أمر شراء للمشتري / Purchase order to the buyer " + po.po_no } });
  const sm = bilingual({ lang: "ar", ar: `وافق المشتري على عرض السعر الذي أرسلته من لوحة المصنع على الطلب ${inq.ref}، وأصدرت المنصة أمر الشراء التالي:\n\n${poLines(po, false).join("\n")}\n\nأمر الشراء (للطباعة): ${url}${att ? "\n(نسخة PDF مرفقة.)" : ""}\nحدّث الحالة من لوحة المصنع («أوامر الشراء»): «تم الشحن / جاري التسليم» ثم «تم التسليم»:\n${DASH}\nالتواصل مع المشتري يستمر عبر المنصة.`,
    en: `The buyer accepted the quote you sent from your factory dashboard on request ${inq.ref}; the platform issued this purchase order:\n\n${poLines(po, true).join("\n")}\n\nPurchase order (printable): ${url}${att ? "\n(A PDF copy is attached.)" : ""}\nUpdate its status from your dashboard («Purchase orders»): "Shipped / being delivered", then "Delivered":\n${DASH}\nContact with the buyer goes on through the platform.`,
    footAr: `${BRAND.ar} — وافق مشترٍ على عرض سعر أرسلته في المنصة.`, footEn: `${BRAND.en} — a buyer accepted a quote you sent on the platform.`, button: { url: DASH, ar: "أوامر الشراء", en: "Purchase orders" } });
  const rs = await sendMail(env, { to: sup.email, id: "pos-" + po.id, subject: `أمر شراء جديد ${po.po_no} — وافق المشتري على عرضك / New purchase order`, text: sm.text, html: sm.html, attachments: att,
    log: { kind: "order_mail", company: sup.company, what: "أمر شراء للمورّد / Purchase order to the supplier " + po.po_no } });
  return { buyer: !!rb.sent, supplier: !!rs.sent };
}
const PO_CSS = `body{font-family:Tahoma,Arial,sans-serif;background:#f3f6f4;color:#1f2937;margin:0;padding:24px 16px}main{max-width:760px;margin:auto;background:#fff;border-radius:16px;padding:24px;box-shadow:0 10px 30px -15px rgba(0,0,0,.25)}h1{font-size:1.3rem;margin:0 0 4px;color:${BRAND.color}}p{line-height:1.8}.muted{color:#666;font-size:.88rem}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:.95rem}th,td{border-bottom:1px solid #e3e3e3;padding:8px 6px;text-align:start;vertical-align:top;overflow-wrap:anywhere}th{color:#555;font-weight:700;width:34%}.en{direction:ltr;text-align:left;color:#555}.st{display:inline-block;border-radius:99px;padding:2px 12px;background:#e9f7ef;color:#0b5d3b;font-weight:700;font-size:.85rem}.box{background:#f3f7f4;border-radius:12px;padding:10px 14px}@media print{body{background:#fff;padding:0}main{box-shadow:none;border-radius:0;padding:0}.noprint{display:none}}`;
const poHtml = (title, body, status = 200) => new Response(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title><style>${PO_CSS}</style></head><body><main>${body}<p class="muted" style="margin-top:22px">${esc(BRAND.ar)} · ${esc(BRAND.en)}</p></main></body></html>`,
  { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" } });
async function poPage(env, url) {
  const po = await poByTok(env, url.searchParams.get("t"));
  if (!po) return poHtml("أمر شراء / Purchase order", "<h1>رابط غير صالح / Invalid link</h1>", 404);
  if (url.searchParams.get("format") === "pdf") return new Response(poPdf(po), { status: 200, headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${po.po_no}.pdf"`, "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff" } });
  const T = jp(po.terms_json, {}), items = jp(po.items_json, []), st = ST_LABEL[po.status] || [po.status, po.status];
  const row = (ar, en, v) => (v ? `<tr><th>${esc(ar)}<br><span class="en">${esc(en)}</span></th><td dir="auto">${esc(v)}</td></tr>` : "");
  const dates = [["issued_at", "تاريخ الإصدار", "Issued"], ["shipped_at", "تم الشحن", "Shipped"], ["delivered_at", "تم التسليم", "Delivered"], ["received_at", "تم الاستلام", "Received"]].map(([k, a, e]) => row(a, e, po[k] ? String(po[k]).slice(0, 16).replace("T", " ") + " UTC" : "")).join("");
  return poHtml(`${po.po_no} — أمر شراء`, `<h1>أمر شراء <span dir="ltr">${esc(po.po_no)}</span></h1><p class="en">Purchase order ${esc(po.po_no)}</p><p><span class="st">${esc(st[0])} · ${esc(st[1])}</span></p>
<table>${row("رقم الطلب", "Request", po.inquiry_ref)}${row("المشتري", "Buyer", [po.buyer_name, po.buyer_company].filter(Boolean).join(" — "))}${row("المورّد", "Supplier", po.supplier_name)}${row("الموضوع", "Subject", po.about)}
${items.map((it, i) => row("بند " + (i + 1), "Item " + (i + 1), `${it.name}${it.qty ? " × " + it.qty : ""}${it.unit ? " " + it.unit : ""}`)).join("")}
${row("الكمية", "Quantity", items.length ? "" : T.quantity)}${row("السعر (من عرض المورّد)", "Price (the supplier's quote)", T.price ? `${T.price} ${T.currency || ""}` : "")}${row("أقل كمية", "Minimum order", T.moq)}${row("مدة التوريد", "Lead time", T.lead_time)}
${row("العرض ساري حتى", "Quote valid until", T.validity)}${row("التسليم", "Delivery", T.city)}${row("مطلوب قبل", "Needed by", T.needed_by)}${row("ملاحظة الشحن", "Shipping note", po.ship_note)}${dates}</table>
<div class="box"><p>صدر أمر الشراء هذا من ${esc(BRAND.ar)} عندما وافق المشتري على عرض المورّد المرسل من لوحة المصنع. السعر والشروط من عرض المورّد كما كتبه، والتواصل بين الطرفين يستمر عبر المنصة. المنصة ليست طرفاً في الدفع.</p><p class="en">Issued by ${esc(BRAND.en)} when the buyer accepted the supplier's quote sent from the factory dashboard. Price and terms are the supplier's quote as written; contact between the parties goes on through the platform. The platform is not a party to the payment.</p></div>
<p class="muted noprint">للطباعة: Ctrl+P · To print: Ctrl+P · <a href="${esc(await poUrl(env, po.id, "pdf"))}">PDF</a></p>`);
}

/* ---------- /api/inquiries/<ref>/… and /api/inquiries/po (functions/api/inquiries/[[path]].js) ---------- */
export const isBuyerOrdersPath = p => /^\/api\/inquiries\/(po|[A-Za-z0-9-]{6,30}\/(orders|quotes\/[a-z0-9]{16}\/(accept|decline)|received|rate|messages))$/.test(p);
export async function handleBuyerOrders(request, env, nowMs = Date.now()) {
  env = env || {};
  const url = new URL(request.url), p = url.pathname.replace(/\/+$/, "");
  try {
    needDb(env);
    if (!secretOf(env)) throw err(503, "auth_off", "الخدمة غير متاحة بعد / not available yet");
    if (!(await ordersOn(env))) { if (p === "/api/inquiries/po") return poHtml("أمر شراء / Purchase order", "<h1>الخدمة غير متاحة الآن / Service unavailable</h1>", 503); throw OFF(); }
    if (p === "/api/inquiries/po") return request.method === "GET" ? await poPage(env, url) : json(405, { error: "GET only", code: "method" });
    const m = /^\/api\/inquiries\/([A-Za-z0-9-]{6,30})\/(orders|quotes\/([a-z0-9]{16})\/(accept|decline)|received|rate|messages)$/.exec(p);
    if (!m) throw err(404, "not_found", "غير موجود / not found");
    const ref = m[1].toUpperCase(), what = m[4] || m[2], isGet = what === "orders";
    if (isGet ? request.method !== "GET" : request.method !== "POST") return json(405, { error: "method not allowed", code: "method" });
    if (!isGet) sameOrigin(request, url);
    const b = isGet ? {} : await readJson(request, 16384);
    const ih = await ipHash(request, env);
    const row = REF_RX.test(ref) ? await reqRow(env, ref) : null;
    if (!row || row.kind !== "rfq" || !(await trackOk(env, ref, url.searchParams.get("t") || b.t))) {
      /* an unknown request and a wrong token look the same; wrong tries are counted per network */
      if (!(await rateOk(env, "ordfail|" + ih, ORD.failIpHour, 3600, nowMs))) throw err(429, "rate_limited", "محاولات كثيرة، حاول لاحقاً / too many attempts");
      throw err(404, "not_found", "غير موجود / not found");
    }
    if (isGet) return json(200, await buyerView(env, row));
    if (!(await rateOk(env, "ordbuy|" + ref, ORD.buyerPerRefHour, 3600, nowMs)) || !(await rateOk(env, "ordip|" + ih, ORD.buyerPerIpHour, 3600, nowMs))) throw err(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل / too many requests, try again later");
    const r = what === "accept" ? await acceptQuote(env, row, m[3], nowMs) : what === "decline" ? await declineQuote(env, row, m[3], b, nowMs) : what === "received" ? await markReceived(env, row, b, nowMs)
      : what === "messages" ? await buyerMessage(env, row, b, nowMs) : await rateOrder(env, row, b, nowMs);
    return json(r.status, r.body);
  } catch (e) { return errOut(e, "orders"); }
}

/* ---------- /api/me/orders (functions/api/me/orders/[[path]].js): the supplier ---------- */
export async function handleMeOrders(request, env, nowMs = Date.now()) {
  env = env || {};
  const url = new URL(request.url), p = url.pathname.replace(/\/+$/, "");
  try {
    needDb(env);
    if (!secretOf(env)) throw err(503, "auth_off", "الحسابات غير متاحة بعد / accounts are not available yet");
    const me = bearer(request) ? await authMember(request, env) : null;
    if (!me) throw err(401, "unauthorized", "سجّل الدخول أولاً / sign in first");
    if (!(await ordersOn(env))) throw OFF();
    if (p === "/api/me/orders") {
      if (request.method !== "GET") return json(405, { error: "GET only", code: "method" });
      const rows = (await env.DB.prepare("SELECT * FROM purchase_orders WHERE supplier_id = ? ORDER BY issued_at DESC LIMIT 200").bind(me.id).all()).results || [];
      /* each order with the supplier's thread with its buyer («رسالة للمشتري», functions/_lib/relay.js) */
      const out = [], plan = effPlan(me); for (const r of rows) { const o = await poFull(env, r, "supplier"), th = await memberThread(env, me, plan, r.inquiry_ref); if (th) o.thread = th; out.push(o); }
      return json(200, { ok: true, as_supplier: out });
    }
    const m = /^\/api\/me\/orders\/([A-Za-z0-9-]{8,40})\/(shipped|delivered)$/.exec(p);
    if (!m) throw err(404, "not_found", "غير موجود / not found");
    if (request.method !== "POST") return json(405, { error: "POST only", code: "method" });
    sameOrigin(request, url);
    const b = await readJson(request, 8192), no = m[1].toUpperCase();
    const po = PO_RX.test(no) ? await env.DB.prepare("SELECT * FROM purchase_orders WHERE po_no = ?").bind(no).first() : null;
    if (!po || po.supplier_id !== me.id) throw err(404, "not_found", "غير موجود / not found"); // another member's order looks like none
    if (!(await rateOk(env, "ordsup|" + me.id, ORD.supplierPerHour, 3600, nowMs))) throw err(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل / too many requests, try again later");
    return json(200, await supplierStep(env, po, m[2], b, nowMs));
  } catch (e) { return errOut(e, "me-orders"); }
}
export async function supplierStep(env, po, step, b, nowMs = Date.now()) {
  const note = line(b && b.note, ORD.note);
  if (note && contactIn(note)) throw noContactInText("invalid_note", "note");
  const want = step === "shipped" ? 1 : 2;
  if (RANK[po.status] >= want) return { ok: true, already: true, order: poOut(po, { side: "supplier" }) };
  const t = iso(nowMs);
  const up = step === "shipped"
    ? await env.DB.prepare("UPDATE purchase_orders SET status = 'shipped', shipped_at = ?, ship_note = CASE WHEN ? != '' THEN ? ELSE ship_note END, updated_at = ? WHERE id = ? AND status = 'issued'").bind(t, note, note, t, po.id).run()
    : await env.DB.prepare("UPDATE purchase_orders SET status = 'delivered', delivered_at = ?, ship_note = CASE WHEN ? != '' THEN ? ELSE ship_note END, updated_at = ? WHERE id = ? AND status IN ('issued', 'shipped')").bind(t, note, note, t, po.id).run();
  const fresh = await env.DB.prepare("SELECT * FROM purchase_orders WHERE id = ?").bind(po.id).first();
  if (!up.meta || !up.meta.changes) return { ok: true, already: true, order: poOut(fresh, { side: "supplier" }) };
  const inq = await reqRow(env, po.inquiry_ref);
  let sent = false;
  if (inq && inq.email) {
    const track = await trackLink(env, po.inquiry_ref), lang = inq.lang === "en" ? "en" : "ar";
    const S = step === "shipped"
      ? { ar: `سجّل المورّد ${po.supplier_name} «تم الشحن / جاري التسليم» لأمر الشراء ${po.po_no}.${note ? "\nملاحظته: " + note : ""}`, en: `The supplier ${po.supplier_name} marked purchase order ${po.po_no} as shipped / being delivered.${note ? "\nNote: " + note : ""}`, sa: `الطلبية ${po.po_no} في الطريق`, se: `Order ${po.po_no} shipped` }
      : { ar: `سجّل المورّد ${po.supplier_name} «تم التسليم» لأمر الشراء ${po.po_no}.${note ? "\nملاحظته: " + note : ""}\nإذا وصلتك الطلبية: أكّد «تم الاستلام» وقيّم المورّد والمنصة من صفحة التتبع.`, en: `The supplier ${po.supplier_name} marked purchase order ${po.po_no} as delivered.${note ? "\nNote: " + note : ""}\nIf the order reached you, confirm receipt and rate the supplier and the platform on the tracking page.`, sa: `الطلبية ${po.po_no} سُلّمت — أكّد الاستلام`, se: `Order ${po.po_no} delivered — confirm receipt` };
    const mm = bilingual({ lang, ar: `${S.ar}\n\nصفحة التتبع: ${track}`, en: `${S.en}\n\nTracking page: ${track}`, footAr: `${BRAND.ar} — تحديث تلقائي على طلبيتك.`, footEn: `${BRAND.en} — an automatic update on your order.`, button: { url: track, ar: "متابعة الطلبية", en: "Follow the order" } });
    const r = await sendMail(env, { to: inq.email, id: `ordb-${step}-${po.id}`, subject: lang === "en" ? S.se : S.sa, text: mm.text, html: mm.html, log: { kind: "order_mail", company: po.buyer_company, what: `${step} ${po.po_no}` } });
    sent = !!r.sent;
  }
  return { ok: true, buyer_notified: sent, order: poOut(fresh, { side: "supplier" }) };
}
/* «طلبات واردة لي» (rfq-route.js memberRequests): the purchase order of a request as its supplier may see it — null, or {mine:false}
   when the buyer chose another supplier (never his name) */
export async function poForSupplier(env, ref, memberId) {
  if (!(await ordersOn(env))) return null;
  const p = await poOfRef(env, ref);
  return p ? (p.supplier_id === memberId ? { mine: true, po_no: p.po_no, status: p.status } : { mine: false }) : null;
}

/* ---------- cron: ONE reminder to the buyer to confirm receipt / rate ---------- */
export async function ordersRemind(env, nowMs = Date.now()) {
  const out = { reminded: 0 };
  if (!env || !env.DB || !mailOn(env) || !(await ordersOn(env))) return { ...out, skipped: true };
  const cut = iso(nowMs - ORD.remindDays * 864e5);
  const rows = (await env.DB.prepare("SELECT * FROM purchase_orders WHERE reminded_at = '' AND ((status = 'delivered' AND delivered_at != '' AND delivered_at < ?) OR (status = 'received' AND received_at < ? AND id NOT IN (SELECT po_id FROM order_ratings))) LIMIT 30").bind(cut, cut).all()).results || [];
  for (const po of rows) {
    const claim = await env.DB.prepare("UPDATE purchase_orders SET reminded_at = ? WHERE id = ? AND reminded_at = ''").bind(iso(nowMs), po.id).run();
    if (!claim.meta || !claim.meta.changes) continue;
    const inq = await reqRow(env, po.inquiry_ref); if (!inq || !inq.email) continue;
    const track = await trackLink(env, po.inquiry_ref), rcv = po.status === "received", lang = inq.lang === "en" ? "en" : "ar";
    const mm = bilingual({ lang, ar: rcv ? `تذكير واحد فقط: أكّدت استلام الطلبية (أمر الشراء ${po.po_no} من ${po.supplier_name}). يهمنا رأيك: قيّم المورّد والمنصة من 1 إلى 5 من صفحة التتبع:\n${track}`
      : `تذكير واحد فقط: سجّل المورّد ${po.supplier_name} «تم التسليم» لأمر الشراء ${po.po_no}. إذا وصلتك الطلبية أكّد «تم الاستلام» وقيّم المورّد والمنصة من صفحة التتبع:\n${track}`,
      en: rcv ? `One reminder only: you confirmed receipt of purchase order ${po.po_no} from ${po.supplier_name}. Your opinion matters: rate the supplier and the platform from 1 to 5 on the tracking page:\n${track}`
        : `One reminder only: the supplier ${po.supplier_name} marked purchase order ${po.po_no} as delivered. If it reached you, confirm receipt and rate the supplier and the platform on the tracking page:\n${track}`,
      footAr: `${BRAND.ar} — تذكير تلقائي واحد على طلبيتك.`, footEn: `${BRAND.en} — one automatic reminder on your order.`, button: { url: track, ar: "صفحة التتبع", en: "Tracking page" } });
    const r = await sendMail(env, { to: inq.email, id: "ordrem-" + po.id, subject: lang === "en" ? (rcv ? `How was order ${po.po_no}?` : `Did order ${po.po_no} reach you?`) : (rcv ? `قيّم الطلبية ${po.po_no}` : `هل وصلتك الطلبية ${po.po_no}؟`), text: mm.text, html: mm.html,
      log: { kind: "order_mail", company: po.buyer_company, what: "تذكير بالاستلام / التقييم / Receipt / rating reminder " + po.po_no } });
    if (r.sent) out.reminded++;
  }
  return out;
}

/* ---------- the pipeline (the owner's /admin: functions/_lib/admin.js) ---------- */
export const STAGES = ["request", "quotes", "accepted", "shipped", "delivered", "received", "rated"];
export const STAGE_LABEL = { request: ["طلب بلا عروض", "Request, no quote yet"], quotes: ["وصلته عروض", "Quotes received"], accepted: ["وافق — أمر شراء", "Accepted — purchase order"], shipped: ["تم الشحن", "Shipped"], delivered: ["تم التسليم", "Delivered"], received: ["تم الاستلام", "Received"], rated: ["تم التقييم", "Rated"] };
const stageOf = r => (r.rated_at ? "rated" : r.po_status === "received" ? "received" : r.po_status === "delivered" ? "delivered" : r.po_status === "shipped" ? "shipped" : r.po_id ? "accepted" : r.nq > 0 ? "quotes" : "request");
const avg = a => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 100) / 100 : null);
export async function pipelineRows(env, { from = "", q = "" } = {}) {
  const where = ["i.kind = 'rfq'"], args = [];
  if (from) { where.push("i.created_at >= ?"); args.push(from); }
  if (q) { const l = "%" + String(q).replace(/[%_]/g, "") + "%"; where.push("(i.ref LIKE ? OR i.company LIKE ? OR i.subject LIKE ? OR p.po_no LIKE ? OR p.supplier_name LIKE ?)"); args.push(l, l, l, l, l); }
  const rows = (await env.DB.prepare(`SELECT i.ref, i.status, i.created_at, i.company AS buyer_company, i.subject, (SELECT COUNT(*) FROM rfq_quotes x WHERE x.inquiry_ref = i.ref) AS nq,
      (SELECT COUNT(DISTINCT x.member_id) FROM rfq_quotes x WHERE x.inquiry_ref = i.ref) AS nsup, p.id AS po_id, p.po_no, p.status AS po_status, p.supplier_id, p.supplier_name, p.about, p.price, p.currency,
      p.issued_at, p.shipped_at, p.delivered_at, p.received_at, r.supplier_stars, r.supplier_comment, r.platform_stars, r.platform_comment, r.created_at AS rated_at
    FROM inquiries i LEFT JOIN purchase_orders p ON p.inquiry_ref = i.ref LEFT JOIN order_ratings r ON r.po_id = p.id WHERE ${where.join(" AND ")} ORDER BY i.created_at DESC LIMIT 5000`).bind(...args).all()).results || [];
  return rows.map(r => ({ ...r, stage: stageOf(r) }));
}
const rowOut = r => ({ ref: r.ref, inquiry_status: r.status, created_at: r.created_at, buyer_company: r.buyer_company, about: r.about || line(r.subject, 120), quotes: r.nq, suppliers_quoting: r.nsup, stage: r.stage,
  po_no: r.po_no || "", supplier_name: r.supplier_name || "", price: r.price || "", currency: r.currency || "", issued_at: r.issued_at || "", shipped_at: r.shipped_at || "", delivered_at: r.delivered_at || "", received_at: r.received_at || "",
  supplier_stars: r.supplier_stars || null, platform_stars: r.platform_stars || null, supplier_comment: r.supplier_comment || "", platform_comment: r.platform_comment || "", rated_at: r.rated_at || "" });
export async function pipeline(env, opts = {}) {
  if (!(await ordersOn(env))) return { available: false, stages: STAGES, labels: STAGE_LABEL };
  const rows = await pipelineRows(env, opts), counts = {}, reached = {};
  for (const s of STAGES) { counts[s] = 0; reached[s] = 0; }
  for (const r of rows) { counts[r.stage]++; for (let i = 0; i <= STAGES.indexOf(r.stage); i++) reached[STAGES[i]]++; }
  const rated = rows.filter(r => r.rated_at), bySup = new Map();
  for (const r of rated) { if (!bySup.has(r.supplier_id)) bySup.set(r.supplier_id, { supplier_name: r.supplier_name, stars: [] }); bySup.get(r.supplier_id).stars.push(r.supplier_stars); }
  const list = rows.filter(r => (opts.stage ? r.stage === opts.stage : true));
  return { available: true, stages: STAGES, labels: STAGE_LABEL, total: rows.length, counts, reached,
    ratings: { platform: { avg: avg(rated.map(r => r.platform_stars)), n: rated.length }, supplier: { avg: avg(rated.map(r => r.supplier_stars)), n: rated.length },
      suppliers: [...bySup.values()].map(s => ({ supplier_name: s.supplier_name, avg: avg(s.stars), n: s.stars.length })).sort((a, b) => b.n - a.n || b.avg - a.avg).slice(0, 100) },
    items: list.slice(0, 300).map(rowOut), items_total: list.length, completed: rows.filter(r => r.stage === "received" || r.stage === "rated").slice(0, 200).map(rowOut) };
}
export const PIPE_CSV = ["ref", "inquiry_status", "created_at", "stage", "quotes", "suppliers_quoting", "po_no", "buyer_company", "supplier_name", "about", "price", "currency", "issued_at", "shipped_at", "delivered_at", "received_at", "supplier_stars", "platform_stars", "supplier_comment", "platform_comment", "rated_at"];

/* ---------- the owner's daily report (owner-report.js): a short block for the day [from, to) ---------- */
export async function ordersDayBlock(env, from, to) {
  if (!(await ordersOn(env))) return { text: "", counts: null };
  const n = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).first("n")) || 0;
  const issued = (await env.DB.prepare("SELECT po_no, supplier_name, price, currency, about FROM purchase_orders WHERE issued_at >= ? AND issued_at < ? ORDER BY issued_at LIMIT 30").bind(from, to).all()).results || [];
  const shipped = await n("SELECT COUNT(*) AS n FROM purchase_orders WHERE shipped_at >= ? AND shipped_at < ?", from, to);
  const delivered = await n("SELECT COUNT(*) AS n FROM purchase_orders WHERE delivered_at >= ? AND delivered_at < ?", from, to);
  const received = await n("SELECT COUNT(*) AS n FROM purchase_orders WHERE received_at >= ? AND received_at < ?", from, to);
  const quotes = await n("SELECT COUNT(*) AS n FROM rfq_quotes WHERE created_at >= ? AND created_at < ?", from, to);
  const day = await env.DB.prepare("SELECT COUNT(*) AS n, AVG(supplier_stars) AS s, AVG(platform_stars) AS p FROM order_ratings WHERE created_at >= ? AND created_at < ?").bind(from, to).first();
  const all = await env.DB.prepare("SELECT COUNT(*) AS n, AVG(platform_stars) AS p, AVG(supplier_stars) AS s FROM order_ratings WHERE created_at < ?").bind(to).first();
  const f = x => (x == null ? "—" : String(Math.round(x * 100) / 100));
  const L = [`الطلبيات / Orders`, `عروض أسعار من لوحات المصانع / Quotes from the dashboards: ${quotes}`, `أوامر شراء جديدة / New purchase orders: ${issued.length}`];
  for (const p of issued) L.push(`  - ${p.po_no} — ${p.supplier_name}${p.price ? " — " + p.price + " " + p.currency : ""}${p.about ? " — " + line(p.about, 80) : ""}`);
  L.push(`تم الشحن / Shipped: ${shipped} · تم التسليم / Delivered: ${delivered} · أكّد المشتري الاستلام / Received: ${received}`);
  L.push(`تقييمات اليوم / Ratings today: ${(day && day.n) || 0}${day && day.n ? ` (المورّدون / suppliers ${f(day.s)}/5 · المنصة / platform ${f(day.p)}/5)` : ""}`);
  L.push(`متوسط رضا المشترين عن المنصة / Average buyer satisfaction with the platform: ${all && all.n ? `${f(all.p)}/5 (${all.n}) · المورّدون / suppliers ${f(all.s)}/5` : "لا تقييمات بعد / no ratings yet"}`);
  return { text: L.join("\n"), counts: { quotes, issued: issued.length, shipped, delivered, received, ratings: (day && day.n) || 0, platform_avg: all && all.n ? Math.round(all.p * 100) / 100 : null } };
}
