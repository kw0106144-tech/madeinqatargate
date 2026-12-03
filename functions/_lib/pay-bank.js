// Bank-transfer payment of an invoice (owner decision 2026-11-26: no online card payment).
//   POST /api/pay/proof {t, file: base64, type, name, note}  → the customer's transfer receipt (pay token = the only key) → stored in
//        pay_proofs, the team (TEAM_EMAIL, default info@madeinqatar.qa) gets it ATTACHED with the invoice summary and the review link.
//   GET  /api/pay/review?i=<invoice id>&k=<key>                → the owner's review: invoice, company details, receipts, history
//   GET  /api/pay/proof-file?i=&k=&n=<1..>                     → one receipt file (its sniffed Content-Type, no-store)
//   POST /api/pay/activate {i, k}                             → invoice paid (bank_transfer), plan activated, customer e-mailed with the
//                                                               invoice attached (mailActivated, also used by the N-Genius flow)
//   POST /api/pay/reject {i, k, reason}                       → receipts rejected, invoice stays open, customer e-mailed the reason
// The review key k = hex HMAC-SHA256(AUTH_SECRET, "activate|" + invoice id): unguessable, sent only in the team e-mail, compared in
// constant time. A GET never changes anything (mail scanners open links). Every action is written to pay_audit.
import { checkFile, logRefusal, servedHeaders } from "./file-guard.js";
import { ApiError, needDb, line, lines, now, rid, ipHash, rateOk, safeEq, TOKEN_RX } from "./db.js";
import { sendMail, bilingual, mailOn } from "./mail.js";
import { activate, activationState } from "./pay-activate.js";
import { BANK } from "./bank.js";
import { invoiceDocument, asAttachment } from "./invoice-doc.js";

export const MAX_PROOF = Math.floor(1.6 * 1024 * 1024);   // decoded bytes
export const MAX_PENDING = 3, MAX_TOTAL = 12;
export const PROOF_BODY_MAX = 2400000;                    // JSON body: base64 of 1.6 MiB + the other fields
const MIMES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
const ID_RX = /^[a-z0-9]{16}$/, KEY_RX = /^[0-9a-f]{64}$/;
const NOT_FOUND = "رابط الدفع غير صحيح. / This payment link is not valid.";
const BAD_KEY = "رابط المراجعة غير صحيح. / This review link is not valid.";
const FOOT_AR = "منصة صنع في قطر · info@madeinqatar.qa", FOOT_EN = "Made in Qatar Gate · info@madeinqatar.qa";
const DAY = s => { try { return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Qatar" }).format(new Date(s)); } catch (e) { return String(s).slice(0, 10); } };
const money = m => (Math.round(m) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " QAR";

/* ---------------------------------------------------------------- helpers ---------------------------------------------------------------- */
const enc = new TextEncoder();
export async function reviewKey(env, invoiceId) {
  const secret = String((env && env.AUTH_SECRET) || "").trim();
  if (!secret) return "";
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode("activate|" + invoiceId)));
  return [...sig].map(b => b.toString(16).padStart(2, "0")).join("");
}
export const reviewUrl = (origin, invoiceId, k) => `${origin}/pay-admin.html#i=${invoiceId}&k=${k}`;

/* base64 (optionally a data: URL) → bytes, or null when it is not valid base64 */
export function b64bytes(s) {
  let t = String(s || "");
  const c = t.indexOf(","); if (/^data:/i.test(t) && c > 0) t = t.slice(c + 1);
  t = t.replace(/\s+/g, "");
  if (!t || t.length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(t)) return null;
  let bin; try { bin = atob(t); } catch (e) { return null; }
  const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return { bytes: out, b64: t };
}
const at = (b, i, arr) => arr.every((x, j) => b[i + j] === x);
/* the real type from the first bytes (the declared type is never trusted) */
export function sniff(b) {
  if (!b || b.length < 12) return "";
  if (at(b, 0, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (at(b, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (at(b, 0, [0x52, 0x49, 0x46, 0x46]) && at(b, 8, [0x57, 0x45, 0x42, 0x50])) return "image/webp";
  if (at(b, 0, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return "";
}
async function bytesHash(b) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join(""); }
/* D1 gives a BLOB back as an ArrayBuffer, a typed array or an array of numbers, depending on the runtime */
export function toBytes(v) {
  if (v == null) return new Uint8Array(0);
  if (v instanceof Uint8Array) return v;
  if (v instanceof ArrayBuffer) return new Uint8Array(v);
  if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  if (Array.isArray(v)) return Uint8Array.from(v);
  return new Uint8Array(0);
}
const invByToken = (env, t) => (TOKEN_RX.test(String(t || "")) ? env.DB.prepare("SELECT * FROM invoices WHERE pay_token = ?").bind(t).first() : null);
const invById = (env, id) => env.DB.prepare("SELECT * FROM invoices WHERE id = ?").bind(id).first();
const inquiryOf = (env, inv) => (inv.inquiry_ref ? env.DB.prepare("SELECT ref, name, company, email, phone, municipality, lang, payload_json FROM inquiries WHERE ref = ?").bind(inv.inquiry_ref).first() : null);
const proofsOf = (env, id) => env.DB.prepare("SELECT id, mime, size, sha256, name, note, status, reason, mail, created_at, reviewed_at FROM pay_proofs WHERE invoice_id = ? ORDER BY created_at, rowid").bind(id).all().then(r => r.results || []);
export async function audit(env, invoiceId, action, actor, detail, ipH) {
  try { await env.DB.prepare("INSERT INTO pay_audit (invoice_id, action, actor, detail, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(invoiceId || "", action, actor || "", line(detail, 300), ipH || "", now()).run(); }
  catch (e) { console.warn("pay audit", action, (e && e.message) || e); }
}
const audited = (env, invoiceId, action) => env.DB.prepare("SELECT 1 AS x FROM pay_audit WHERE invoice_id = ? AND action = ? LIMIT 1").bind(invoiceId, action).first();

/* the public review state of an invoice (for GET /api/pay/invoice): proof_submitted while a receipt waits for the owner */
export async function reviewState(env, inv) {
  let ps = []; try { ps = await proofsOf(env, inv.id); } catch (e) { return { state: inv.status, proofs: 0 }; }
  const pending = ps.filter(p => p.status === "pending"), lastRej = [...ps].reverse().find(p => p.status === "rejected");
  if (inv.status === "open" && pending.length) return { state: "proof_submitted", proofs: pending.length, at: pending[pending.length - 1].created_at };
  if (inv.status === "open" && lastRej) return { state: "rejected", proofs: 0, reason: lastRej.reason, at: lastRej.reviewed_at };
  return { state: inv.status, proofs: 0 };
}

/* ---------------------------------------------------------------- the customer's receipt ---------------------------------------------------------------- */
export async function submitProof(env, request, origin, body, wait) {
  needDb(env);
  const net = await ipHash(request, env);
  if (!(await rateOk(env, "proofip|" + net, 20, 3600))) throw new ApiError(429, "rate_limited", "محاولات رفع كثيرة، حاول بعد قليل. / Too many uploads, please try again shortly.");
  const inv = await invByToken(env, line(body && body.t, 64));
  if (!inv) throw new ApiError(404, "not_found", NOT_FOUND);
  if (inv.status === "paid") throw new ApiError(409, "already_paid", "هذه الفاتورة مدفوعة ومفعّلة بالفعل. / This invoice is already paid.");
  if (inv.status !== "open") throw new ApiError(409, "state", "هذه الفاتورة غير مفتوحة للدفع. / This invoice is not open for payment.", { status: inv.status });
  const declared = line(body && body.type, 40).toLowerCase().replace("image/jpg", "image/jpeg");
  if (!MIMES[declared]) throw new ApiError(415, "bad_type", "ارفع صورة (JPG أو PNG أو WEBP) أو ملف PDF. / Upload an image (JPG, PNG or WEBP) or a PDF.");
  const d = b64bytes(body && body.file);
  if (!d || !d.bytes.length) throw new ApiError(400, "bad_file", "الملف غير صالح، اختره مرة أخرى. / The file is not valid, please choose it again.");
  if (d.bytes.length > MAX_PROOF) throw new ApiError(413, "too_large", "الملف أكبر من 1.6 ميجابايت. / The file is larger than 1.6 MB.");
  const mime = sniff(d.bytes);
  if (!mime || mime !== declared) throw new ApiError(415, "bad_type", "نوع الملف غير مقبول: صورة (JPG أو PNG أو WEBP) أو PDF فقط. / File type not accepted: an image (JPG, PNG or WEBP) or a PDF only.");
  /* owner 2026-12-03: the shared byte rules (functions/_lib/file-guard.js) — a script or a program hidden in the image, a PDF with a script,
     an automatic action or an embedded file, a protected PDF, a double extension or hidden characters in the name → refused */
  const g = await checkFile(d.bytes, { allow: Object.keys(MIMES), max: MAX_PROOF, name: body && body.name, declared });
  if (!g.ok) { logRefusal("pay-proof", g); throw new ApiError(g.status, g.code === "too_large" ? "too_large" : "unsafe_file", g.error, { why: g.code }); }
  if (!(await rateOk(env, "proofinv|" + inv.id, 8, 86400))) throw new ApiError(429, "rate_limited", "محاولات رفع كثيرة لهذه الفاتورة، حاول غداً أو تواصل معنا. / Too many uploads for this invoice; try tomorrow or contact us.");
  const ps = await proofsOf(env, inv.id), hash = await bytesHash(d.bytes);
  const pending = ps.filter(p => p.status === "pending");
  if (pending.some(p => p.sha256 === hash)) return { ok: true, repeated: true, status: "proof_submitted", proofs: pending.length };
  if (pending.length >= MAX_PENDING || ps.length >= MAX_TOTAL) throw new ApiError(409, "too_many_proofs", "وصل الحد الأقصى للإيصالات لهذه الفاتورة؛ فريق المنصة يراجعها الآن. / The receipt limit for this invoice is reached; the platform team is reviewing them.");
  const id = rid(16), t = now(), name = line(body && body.name, 120).replace(/[^\p{L}\p{N} ._()-]/gu, "") || "receipt." + MIMES[mime], note = lines(body && body.note, 1000);
  await env.DB.prepare("INSERT INTO pay_proofs (id, invoice_id, mime, size, sha256, name, data, note, status, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)")
    .bind(id, inv.id, mime, d.bytes.length, hash, name, d.bytes, note, net, t).run();
  await audit(env, inv.id, "proof", "customer", `${mime} ${d.bytes.length} bytes`, net);
  const n = ps.length + 1;
  const job = mailTeam(env, origin, inv, { id, n, mime, size: d.bytes.length, name, note, b64: d.b64 }).catch(e => console.warn("pay proof mail", (e && e.message) || e));
  if (wait) wait(job); else await job;
  return { ok: true, status: "proof_submitted", proofs: pending.length + 1 };
}

async function mailTeam(env, origin, inv, pf) {
  const to = String((env && env.TEAM_EMAIL) || "info@madeinqatar.qa").trim();
  const q = (await inquiryOf(env, inv).catch(() => null)) || {};
  const k = await reviewKey(env, inv.id), link = k ? reviewUrl(origin, inv.id, k) : "";
  const summary = [
    `الفاتورة / Invoice: ${inv.no}`, `الإجمالي / Total: ${money(inv.total_minor)}`, `الباقة / Plan: ${inv.plan_name_ar} / ${inv.plan_name_en}`,
    `الشركة / Company: ${inv.company || q.company || "-"}`, `البريد / E-mail: ${inv.email}`, `الهاتف / Phone: ${q.phone || "-"}`, `الاسم / Name: ${q.name || "-"}`,
    `رقم طلب التسجيل / Registration ref: ${inv.inquiry_ref || "-"}`, `الإيصال / Receipt: #${pf.n} — ${pf.mime}, ${Math.round(pf.size / 1024)} KB${pf.note ? "\nملاحظة العميل / Customer note: " + pf.note : ""}`,
  ].join("\n");
  const ar = `إيصال تحويل بنكي جديد للفاتورة ${inv.no}\n\n${summary}\n\nالإيصال مرفق بهذه الرسالة. تحقّق من وصول المبلغ (${money(inv.total_minor)}) إلى حساب ${BANK.account_name} بالمرجع ${inv.no}، ثم افتح صفحة المراجعة لتفعيل الحساب أو رفض الإيصال.${link ? "" : "\n\n(رابط المراجعة غير متاح: AUTH_SECRET غير مضبوط.)"}`;
  const en = `New bank-transfer receipt for invoice ${inv.no}\n\nThe receipt is attached. Check that ${money(inv.total_minor)} reached the ${BANK.account_name} account with the reference ${inv.no}, then open the review page to activate the account or reject the receipt.`;
  const m = bilingual({ lang: "ar", ar, en, footAr: FOOT_AR, footEn: FOOT_EN, button: link ? { url: link, ar: "مراجعة وتفعيل الحساب", en: "Review and activate the account" } : undefined });
  const r = await sendMail(env, { to, id: "proof-" + pf.id, replyTo: inv.email, subject: `[${inv.no}] إيصال تحويل بنكي / Bank transfer receipt — ${inv.company || inv.email}`, ...m,
    attachments: [{ filename: `${inv.no}-receipt-${pf.n}.${MIMES[pf.mime]}`, content: pf.b64 }] });
  await env.DB.prepare("UPDATE pay_proofs SET mail = ? WHERE id = ?").bind(r.sent ? "sent:" + r.id : "error:" + line(r.error, 60), pf.id).run().catch(() => {});
  return r;
}

/* ---------------------------------------------------------------- the owner's review ---------------------------------------------------------------- */
export async function checkKey(env, request, i, k) {
  needDb(env);
  if (!(await rateOk(env, "review|" + await ipHash(request, env), 60, 600))) throw new ApiError(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل. / Too many requests, please try again shortly.");
  if (!String((env && env.AUTH_SECRET) || "").trim()) throw new ApiError(503, "review_off", "المراجعة غير متاحة: مفتاح التوقيع غير مضبوط. / Review is unavailable: the signing key is not set.");
  i = String(i || ""); k = String(k || "").toLowerCase();
  const want = ID_RX.test(i) ? await reviewKey(env, i) : "";
  if (!want || !KEY_RX.test(k) || !safeEq(k, want)) throw new ApiError(403, "bad_key", BAD_KEY);
  const inv = await invById(env, i);
  if (!inv) throw new ApiError(404, "not_found", BAD_KEY);
  return inv;
}

export async function review(env, request, url) {
  const inv = await checkKey(env, request, url.searchParams.get("i"), url.searchParams.get("k"));
  const q = (await inquiryOf(env, inv).catch(() => null)) || {};
  let f = {}; try { f = JSON.parse(q.payload_json || "{}") || {}; } catch (e) { f = {}; }
  const ps = await proofsOf(env, inv.id);
  const { results: ev } = await env.DB.prepare("SELECT action, actor, detail, created_at FROM pay_audit WHERE invoice_id = ? ORDER BY id DESC LIMIT 30").bind(inv.id).all();
  const rs = await reviewState(env, inv);
  return {
    invoice: { id: inv.id, no: inv.no, status: inv.status, review: rs.state, plan: inv.plan, plan_name: inv.plan_name_ar, plan_name_en: inv.plan_name_en, period_days: inv.period_days,
      net_minor: inv.net_minor, vat_bp: inv.vat_bp, vat_minor: inv.vat_minor, total_minor: inv.total_minor, currency: inv.currency, issued_at: inv.issued_at, paid_at: inv.paid_at, method: inv.provider },
    customer: { company: inv.company || q.company || "", email: inv.email, name: q.name || "", phone: q.phone || "", municipality: q.municipality || "", ref: inv.inquiry_ref,
      licence_no: f.licence_no || "", trn: f.trn || "", address: f.address || "", officer_name: f.officer_name || "", officer_mobile: f.officer_mobile || "", officer_email: f.officer_email || "", lang: q.lang || "ar" },
    proofs: ps.map((p, n) => ({ n: n + 1, mime: p.mime, size: p.size, name: p.name, note: p.note, status: p.status, reason: p.reason, at: p.created_at, mailed: /^sent:/.test(p.mail || "") })),
    activation: await activationState(env, inv),
    events: ev || [],
  };
}

export async function proofFile(env, request, url) {
  const inv = await checkKey(env, request, url.searchParams.get("i"), url.searchParams.get("k"));
  const n = +url.searchParams.get("n");
  if (!Number.isInteger(n) || n < 1 || n > MAX_TOTAL) throw new ApiError(404, "not_found", "not found");
  const p = await env.DB.prepare("SELECT mime, size, data FROM pay_proofs WHERE invoice_id = ? ORDER BY created_at, rowid LIMIT 1 OFFSET ?").bind(inv.id, n - 1).first();
  if (!p || !MIMES[p.mime]) throw new ApiError(404, "not_found", "not found");
  const b = toBytes(p.data);
  return new Response(b, { status: 200, headers: { ...servedHeaders(p.mime), "Content-Type": p.mime, "Content-Length": String(b.length), "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
    "Content-Disposition": `inline; filename="${inv.no}-receipt-${n}.${MIMES[p.mime]}"`, "X-Robots-Tag": "noindex, nofollow" } });
}

export async function activateInvoice(env, request, origin, body) {
  let inv = await checkKey(env, request, body && body.i, body && body.k);
  const net = await ipHash(request, env);
  if (inv.status === "void" || inv.status === "refunded") throw new ApiError(409, "state", "هذه الفاتورة ملغاة أو مستردة. / This invoice is cancelled or refunded.", { status: inv.status });
  let already = inv.status === "paid";
  if (!already) {
    const t = now();
    const u = await env.DB.prepare("UPDATE invoices SET status = 'paid', paid_at = ?, paid_via = 'owner', paid_mode = 'live', provider = 'bank_transfer', provider_ref = ?, updated_at = ? WHERE id = ? AND status = 'open'")
      .bind(t, "bank:" + inv.no, t, inv.id).run();
    already = !(u.meta && u.meta.changes === 1);
    await env.DB.prepare("UPDATE pay_proofs SET status = 'accepted', reviewed_at = ? WHERE invoice_id = ? AND status = 'pending'").bind(t, inv.id).run();
    if (!already) await audit(env, inv.id, "activate", "owner", "bank transfer confirmed", net);
    inv = await invById(env, inv.id);
  }
  const result = await activate(env, inv);
  const st = await activationState(env, inv);
  const mailed = !!(await mailActivated(env, inv, origin, st)).sent;
  if (st && st.status !== "done") await audit(env, inv.id, "activation_error", "system", result);
  return { ok: true, already, invoice: { no: inv.no, status: inv.status, paid_at: inv.paid_at, method: inv.provider }, activation: st, mailed };
}

export async function rejectInvoice(env, request, origin, body) {
  const inv = await checkKey(env, request, body && body.i, body && body.k);
  const reason = lines(body && body.reason, 500);
  if (reason.length < 3) throw new ApiError(400, "reason", "اكتب سبب الرفض. / Write the reason for the rejection.");
  if (inv.status === "paid") throw new ApiError(409, "already_paid", "هذه الفاتورة مدفوعة ومفعّلة؛ لا يمكن رفضها. / This invoice is already paid; it cannot be rejected.");
  if (inv.status !== "open") throw new ApiError(409, "state", "هذه الفاتورة غير مفتوحة. / This invoice is not open.", { status: inv.status });
  const t = now(), net = await ipHash(request, env);
  const u = await env.DB.prepare("UPDATE pay_proofs SET status = 'rejected', reason = ?, reviewed_at = ? WHERE invoice_id = ? AND status = 'pending'").bind(reason, t, inv.id).run();
  await audit(env, inv.id, "reject", "owner", reason, net);
  const r = await mailCustomer(env, inv, "rejected", { reason, origin });
  await audit(env, inv.id, r.sent ? "mail_rejected" : "mail_failed", "system", r.sent ? "sent:" + r.id : "rejected mail: " + r.error);
  return { ok: true, invoice: { no: inv.no, status: inv.status }, rejected: (u.meta && u.meta.changes) || 0, mailed: !!r.sent };
}

/* the «paid and activated» e-mail with the INVOICE attached (PDF), once per invoice, for every paid flow: the owner's confirmation of a
   bank transfer (activateInvoice) and the online payment through N-Genius (pay.js applyResult / invoiceView). Sent only once the plan is
   active (a live payment); a failed send is retried by the next callback or invoice view (Resend's Idempotency-Key "act-<id>" keeps a
   retry or two callbacks at the same time to one message). → {sent, id, invoice_pdf} | {sent: false, error} | {skipped} */
export async function mailActivated(env, inv, origin, st) {
  if (!inv || inv.status !== "paid") return { skipped: "not_paid" };
  st = st || (await activationState(env, inv));
  if (!st || st.status !== "done") return { skipped: "not_active" };
  if (await audited(env, inv.id, "mail_activated")) return { skipped: "already" };
  const r = await mailCustomer(env, inv, "activated", { until: st.plan_until, origin });
  if (r.sent) await audit(env, inv.id, "mail_activated", "system", "sent:" + r.id + (r.invoice_pdf ? " +invoice" : ""));
  else await audit(env, inv.id, "mail_failed", "system", "activated mail: " + r.error);
  return r;
}

async function mailCustomer(env, inv, kind, o) {
  if (!mailOn(env)) return { sent: false, error: "mail_off" };
  const q = (await inquiryOf(env, inv).catch(() => null)) || {}, lang = q.lang === "en" ? "en" : "ar";
  const hello = { ar: `مرحباً ${q.name || ""}،`, en: `Hello ${q.name || ""},` };
  if (kind === "activated") {
    const until = DAY(o.until), signin = o.origin + "/dashboard.html", bank = inv.provider === "bank_transfer";
    let doc = null; try { doc = await invoiceDocument(env, inv); } catch (e) { console.error("invoice pdf", e && e.message); doc = null; }
    const pdf = doc && inv.pay_token ? o.origin + "/api/pay/invoice-pdf?t=" + inv.pay_token + "&dl=1" : "";
    const ar = `تم تفعيل حسابك في منصة صنع في قطر\n\n${hello.ar}\n\nوصل مبلغ الفاتورة ${inv.no} (${money(inv.total_minor)}) ${bank ? "بالتحويل البنكي" : "بالدفع الإلكتروني"}، وتم تفعيل ${inv.plan_name_ar} لشركة ${inv.company || ""} حتى ${until}.\n\nللدخول: افتح ${signin} واكتب بريد الشركة (${inv.email})، وسيصلك كود دخول من 6 أرقام على هذا البريد. لا توجد كلمة مرور.${doc ? "\n\nالفاتورة مرفقة بهذا البريد (PDF)" + (pdf ? "، وتقدر تحمّلها في أي وقت من هذا الرابط:\n" + pdf : ".") : ""}`;
    const en = `Your account on Made in Qatar Gate is active\n\n${hello.en}\n\nThe amount of invoice ${inv.no} (${money(inv.total_minor)}) arrived ${bank ? "by bank transfer" : "by online payment"}, and the ${inv.plan_name_en} of ${inv.company || "your company"} is active until ${until}.\n\nTo sign in: open ${signin} and type the company e-mail (${inv.email}); a 6-digit sign-in code arrives at this e-mail. There is no password.${doc ? "\n\nYour invoice is attached to this e-mail (PDF)" + (pdf ? "; you can download it at any time here:\n" + pdf : ".") : ""}`;
    const r = await sendMail(env, { to: inv.email, id: "act-" + inv.id, subject: lang === "en" ? `Your account is active — ${inv.no} — Made in Qatar Gate` : `تم تفعيل حسابك — ${inv.no} — منصة صنع في قطر`,
      ...bilingual({ lang, ar, en, footAr: FOOT_AR, footEn: FOOT_EN, button: { url: signin, ar: "الدخول إلى حسابك", en: "Sign in to your account" } }),
      ...(doc ? { attachments: [asAttachment(doc)] } : {}) });
    return { ...r, invoice_pdf: !!doc };
  }
  const link = o.origin + "/pay.html#inv=" + inv.pay_token;
  const ar = `لم نتمكن من تأكيد التحويل للفاتورة ${inv.no}\n\n${hello.ar}\n\nراجع فريق المنصة إيصال التحويل الذي رفعتموه ولم يتمكن من تأكيده للسبب التالي:\n${o.reason}\n\nحسابكم لم يُفعَّل بعد. حوّلوا مبلغ الفاتورة كاملاً (${money(inv.total_minor)}) واكتبوا رقم الفاتورة ${inv.no} مرجعاً للتحويل، ثم ارفعوا الإيصال الصحيح من صفحة الفاتورة:\n${link}`;
  const en = `We could not confirm the transfer for invoice ${inv.no}\n\n${hello.en}\n\nThe platform team reviewed the transfer receipt you uploaded and could not confirm it, for this reason:\n${o.reason}\n\nYour account is not active yet. Transfer the full invoice amount (${money(inv.total_minor)}) with the invoice number ${inv.no} as the reference, then upload the correct receipt on the invoice page:\n${link}`;
  return sendMail(env, { to: inv.email, id: "rej-" + inv.id + "-" + Date.now(), subject: lang === "en" ? `Transfer not confirmed — ${inv.no} — Made in Qatar Gate` : `لم يتأكد التحويل — ${inv.no} — منصة صنع في قطر`,
    ...bilingual({ lang, ar, en, footAr: FOOT_AR, footEn: FOOT_EN, button: { url: link, ar: "رفع إيصال التحويل", en: "Upload the transfer receipt" } }) });
}

