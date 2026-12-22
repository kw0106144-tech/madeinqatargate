// Invoice payment (public, no sign-in; the 32-character pay_token of the link is the only key). Two ways, both ending in the same
// «paid and activated» e-mail with the INVOICE attached (pay-bank.js mailActivated):
//   - ONLINE through N-Genius (Network International; owner 2026-11-28: «Genius»): POST /api/pay/checkout creates an order and sends the
//     payer to N-Genius's own payment page; the invoice becomes «paid» only from the order as re-queried server-side (the return URL and
//     the webhook only say "look again"). Until the Pages secrets NGENIUS_API_KEY and NGENIUS_OUTLET_REF are set, checkout answers
//     410 bank_transfer_only and the page shows the bank transfer only. A sandbox payment moves no money and activates nothing.
//   - by BANK TRANSFER (functions/_lib/pay-bank.js: the receipt upload, the owner's review, activation).
//   GET  /api/pay/invoice?t=<token>   → {invoice: {no, status (open | proof_submitted | paid | void | refunded), plan, plan_name,
//                                        plan_name_en, period_days, net_minor, vat_bp, vat_minor, total_minor, currency, company,
//                                        issued_at, paid_at, method}, review: {state, proofs, reason?, at?}, activation,
//                                        method: "ngenius" | "bank_transfer", online, last_attempt} (no personal data beyond the company name)
//   POST /api/pay/checkout {t, lang}  → {redirect_url} (N-Genius) | 410 bank_transfer_only (no gateway keys)
//   GET|POST /api/pay/return/ngenius  → 303 to the invoice page, after re-querying the order;  POST /api/pay/webhook/ngenius → re-query
import { ApiError, needDb, line, now, iso, rid, ipHash, rateOk, safeEq, TOKEN_RX, noTable } from "./db.js";
import { ngConfig, ngCreateOrder, ngGetOrder } from "./pay-ngenius.js";
import { activate, activationState } from "./pay-activate.js";
import { reviewState, audit, mailActivated } from "./pay-bank.js";

export const BANK_ONLY = "الدفع الآن بالتحويل البنكي فقط: حوّل مبلغ الفاتورة إلى حساب المنصة واكتب رقم الفاتورة مرجعاً، ثم ارفع إيصال التحويل من صفحة الفاتورة. / Payment is by bank transfer only for now: transfer the invoice amount to the platform's account with the invoice number as the reference, then upload the transfer receipt on the invoice page.";

const PAY_OFF = "صفحة الدفع الآمنة تفتح قريباً جداً، ورابط فاتورتك يبقى صالحاً. / The secure payment page opens very soon; your invoice link stays valid.";
const NOT_FOUND = "رابط الدفع غير صحيح. / This payment link is not valid.";

async function invByToken(env, t) { return TOKEN_RX.test(String(t || "")) ? env.DB.prepare("SELECT * FROM invoices WHERE pay_token = ?").bind(t).first() : null; }
const invById = (env, id) => env.DB.prepare("SELECT * FROM invoices WHERE id = ?").bind(id).first();
const lastPayment = (env, invId) => env.DB.prepare("SELECT * FROM payments WHERE invoice_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1").bind(invId).first();

/* the public site address the gateway sends the payer back to: SITE_URL when set (https only), else this request's origin */
export function siteOrigin(env, url) {
  const s = String((env && env.SITE_URL) || "").trim().replace(/\/+$/, "");
  if (/^https:\/\/[a-z0-9.-]+$/i.test(s)) return s;
  return url.origin;
}

/* ---------------------------------------------------------------- result handling (one path for return, webhook and view) ---------------------------------------------------------------- */
async function claimEvent(env, ev, inv, pay) {
  const t = now();
  const r = await env.DB.prepare("INSERT INTO pay_events (provider, event_key, kind, invoice_id, payment_id, result, created_at) VALUES ('ngenius', ?, ?, ?, ?, 'processing', ?) ON CONFLICT(provider, event_key) DO NOTHING")
    .bind(line(ev.event_key, 200), ev.kind, inv.id, pay.id, t).run();
  if (r.meta && r.meta.changes === 1) return true;
  // a row left "processing" by a crashed attempt (> 2 min) or marked "error:" is taken over by the next try
  const u = await env.DB.prepare("UPDATE pay_events SET result = 'processing', kind = ?, created_at = ? WHERE provider = 'ngenius' AND event_key = ? AND (result LIKE 'error:%' OR (result = 'processing' AND created_at < ?))")
    .bind(ev.kind, t, line(ev.event_key, 200), iso(Date.now() - 120000)).run();
  return !!(u.meta && u.meta.changes === 1);
}
const setResult = (env, ev, result) => env.DB.prepare("UPDATE pay_events SET result = ? WHERE provider = 'ngenius' AND event_key = ?").bind(line(result, 120), line(ev.event_key, 200)).run().catch(() => {});

/* ev = the re-queried order (ngGetOrder) + kind; pay = our payments row → {result} | {duplicate: true} */
export async function applyResult(env, ev, pay, origin) {
  const inv = await invById(env, pay.invoice_id);
  if (!inv) return { result: "ignored:no_invoice" };
  if (!(await claimEvent(env, ev, inv, pay))) return { duplicate: true };
  let result;
  try { result = await decide(env, ev, inv, pay); }
  catch (e) { await setResult(env, ev, "error:" + line((e && (e.code || e.message)) || "exception", 60)); throw e; }
  await setResult(env, ev, result);
  if (result === "paid" || result === "duplicate") { // live only; retried later when it fails
    const cur = await invById(env, inv.id);
    await activate(env, cur);
    if (origin) await mailActivated(env, cur, origin).catch(e => console.warn("pay paid mail", (e && e.message) || e)); // the invoice, attached
  }
  return { result };
}
async function decide(env, ev, inv, pay) {
  const t = now(), raw = line(ev.raw_status, 40), txn = line(ev.provider_txn, 120);
  if (ev.merchant_ref !== inv.no) return "rejected:reference";
  if (ev.status === "paid") {
    if (ev.amount_minor !== inv.total_minor || ev.currency !== inv.currency) {
      await env.DB.prepare("UPDATE payments SET error = 'amount mismatch', raw_status = ?, updated_at = ? WHERE id = ?").bind(raw, t, pay.id).run();
      console.warn("pay: amount mismatch on", inv.no);
      return "rejected:amount";
    }
    const u = await env.DB.prepare("UPDATE invoices SET status = 'paid', paid_at = ?, paid_via = ?, paid_mode = ?, provider = 'ngenius', provider_ref = ?, updated_at = ? WHERE id = ? AND status = 'open'")
      .bind(t, ev.kind, pay.mode, pay.provider_ref, t, inv.id).run();
    await env.DB.prepare("UPDATE payments SET status = 'paid', provider_txn = CASE WHEN ? != '' THEN ? ELSE provider_txn END, raw_status = ?, error = '', updated_at = ? WHERE id = ?").bind(txn, txn, raw, t, pay.id).run();
    if (u.meta && u.meta.changes === 1) return pay.mode === "live" ? "paid" : "paid:sandbox";
    const cur = await invById(env, inv.id);
    if (cur.status === "paid" && cur.provider_ref === pay.provider_ref) return "duplicate";
    console.warn("pay: payment on a", cur.status, "invoice", inv.no, "(a second payment — refund it from the N-Genius portal)");
    return "paid_not_open:" + cur.status;
  }
  if (ev.status === "pending") {
    await env.DB.prepare("UPDATE payments SET status = 'pending', raw_status = ?, updated_at = ? WHERE id = ? AND status IN ('created', 'redirected', 'pending')").bind(raw, t, pay.id).run();
    return "pending";
  }
  await env.DB.prepare("UPDATE payments SET status = 'failed', raw_status = ?, updated_at = ? WHERE id = ? AND status IN ('created', 'redirected', 'pending', 'cancelled')").bind(raw, t, pay.id).run();
  return "failed";
}
/* re-query one payment attempt and apply what the gateway says */
async function requery(env, pay, kind, origin) {
  const cfg = ngConfig(env, pay.mode);
  if (!cfg.ready || !pay.provider_ref) return { result: "unconfigured" };
  const q = await ngGetOrder(cfg, pay.provider_ref);
  return { q, ...(await applyResult(env, { ...q, kind }, pay, origin)) };
}

/* ---------------------------------------------------------------- public endpoints ---------------------------------------------------------------- */
export async function invoiceView(env, request, url) {
  needDb(env);
  if (!(await rateOk(env, "payview|" + await ipHash(request, env), 120, 600))) throw new ApiError(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل. / Too many requests, please try again shortly.");
  const site = siteOrigin(env, url), online = ngConfig(env).ready;
  let inv = await invByToken(env, line(url.searchParams.get("t"), 64));
  if (!inv) throw new ApiError(404, "not_found", NOT_FOUND);
  // a lost return: an online attempt left «redirected» / «pending» for a minute is re-queried from here (rate-limited)
  let last = await lastPayment(env, inv.id).catch(() => null);
  if (inv.status === "open" && last && last.provider === "ngenius" && /^(redirected|pending)$/.test(last.status) && last.provider_ref
    && Date.parse(last.updated_at) < Date.now() - 60000 && (await rateOk(env, "ngq|" + last.provider_ref, 6, 600))) {
    try { await requery(env, last, "view", site); } catch (e) { console.warn("pay view requery", (e && (e.code || e.message)) || e); }
    inv = await invById(env, inv.id); last = await lastPayment(env, inv.id).catch(() => null);
  }
  let activation = await activationState(env, inv);
  if (activation && activation.status === "pending" && (await rateOk(env, "act|" + inv.id, 3, 300))) { await activate(env, inv); activation = await activationState(env, inv); }
  // a paid e-mail (with the invoice) that a callback could not send yet is sent from here
  if (activation && activation.status === "done" && (await rateOk(env, "actmail|" + inv.id, 3, 3600))) await mailActivated(env, inv, site, activation).catch(e => console.warn("pay paid mail", (e && e.message) || e));
  const rv = await reviewState(env, inv);
  return {
    activation, method: online ? "ngenius" : "bank_transfer", online, review: rv,
    last_attempt: last && last.provider === "ngenius" ? { status: last.status, at: last.updated_at } : null,
    invoice: { no: inv.no, status: rv.state === "proof_submitted" ? "proof_submitted" : inv.status, plan: inv.plan, plan_name: inv.plan_name_ar, plan_name_en: inv.plan_name_en, period_days: inv.period_days, net_minor: inv.net_minor, vat_bp: inv.vat_bp,
      vat_minor: inv.vat_minor, total_minor: inv.total_minor, currency: inv.currency, company: inv.company, issued_at: inv.issued_at, paid_at: inv.paid_at, method: inv.provider === "bank_transfer" ? "bank_transfer" : inv.provider || "",
      sandbox: inv.status === "paid" && inv.paid_mode === "sandbox" },
  };
}

/* online payment through N-Genius when its keys are set; without them every checkout is refused with the bank-transfer instructions */
export async function checkout(env, request, url, body) {
  needDb(env);
  if (ngConfig(env).ready) return ngeniusCheckout(env, request, url, body);
  const inv = await invByToken(env, line(body && body.t, 64)).catch(() => null);
  if (inv && (await rateOk(env, "paychk|" + inv.id, 5, 3600))) await audit(env, inv.id, "checkout_refused", "customer", "online payment is off", "");
  throw new ApiError(410, "bank_transfer_only", BANK_ONLY);
}

/* the N-Genius checkout: one order per attempt, the payer goes to N-Genius's own payment page */
export async function ngeniusCheckout(env, request, url, body) {
  needDb(env);
  const t = line(body && body.t, 64);
  if (!(await rateOk(env, "paychk|" + await ipHash(request, env), 20, 600))) throw new ApiError(429, "rate_limited", "محاولات كثيرة، حاول بعد قليل. / Too many attempts, please try again shortly.");
  const inv = await invByToken(env, t);
  if (!inv) throw new ApiError(404, "not_found", NOT_FOUND);
  if (inv.status !== "open") throw new ApiError(409, "state", "هذه الفاتورة غير مفتوحة للدفع. / This invoice is not open for payment.", { status: inv.status });
  const cfg = ngConfig(env);
  if (!cfg.ready) throw new ApiError(503, "pay_off", PAY_OFF);
  if (!(await rateOk(env, "payinv|" + inv.id, 10, 3600))) throw new ApiError(429, "rate_limited", "محاولات دفع كثيرة لهذه الفاتورة، حاول بعد ساعة. / Too many payment attempts for this invoice, try again in an hour.");
  const pid = rid(16), t0 = now();
  await env.DB.batch([ // one row per attempt; an older unfinished attempt is cancelled (bookkeeping only: a late verified payment for it still counts)
    env.DB.prepare("UPDATE payments SET status = 'cancelled', updated_at = ? WHERE invoice_id = ? AND status = 'created'").bind(t0, inv.id),
    env.DB.prepare("INSERT INTO payments (id, invoice_id, provider, mode, amount_minor, currency, status, created_at, updated_at) VALUES (?, ?, 'ngenius', ?, ?, ?, 'created', ?, ?)").bind(pid, inv.id, cfg.mode, inv.total_minor, inv.currency, t0, t0),
  ]);
  const back = siteOrigin(env, url) + "/api/pay/return/ngenius?t=" + inv.pay_token;
  try {
    const o = await ngCreateOrder(cfg, { amount_minor: inv.total_minor, currency: inv.currency, email: inv.email, merchant_ref: inv.no, lang: body && body.lang, redirect_url: back, cancel_url: back + "&c=1" });
    await env.DB.prepare("UPDATE payments SET status = 'redirected', provider_ref = ?, raw_status = ?, updated_at = ? WHERE id = ?").bind(o.ref, o.state, now(), pid).run();
    return { redirect_url: o.redirect_url };
  } catch (e) {
    const code = e instanceof ApiError ? String((e.extra && e.extra.provider_code) || e.code) : "exception";
    await env.DB.prepare("UPDATE payments SET status = 'failed', error = ?, updated_at = ? WHERE id = ?").bind(line(code, 200), now(), pid).run();
    if (e instanceof ApiError) throw e;
    console.warn("pay checkout", (e && e.message) || e);
    throw new ApiError(502, "provider_error", "بوابة الدفع لم تُكمل الطلب، حاول بعد قليل. / The payment gateway did not complete the request, please try again shortly.");
  }
}

/* N-Genius appends ?ref=<order> to our redirect URL, which already carries ?t=… (and &c=1 on cancel): "?t=X?ref=Y", "?t=X&c=1?ref=Y"
   and "?t=X&ref=Y" all read the same (a token never contains "?") */
export function returnQuery(url) { return new URLSearchParams(String(url.search || "").replace(/^\?/, "").replace(/\?/g, "&")); }
export async function providerReturn(env, request, url) {
  const sp = returnQuery(url), t = sp.get("t") || "", good = TOKEN_RX.test(t);
  const loc = "/pay#" + (good ? "inv=" + t + "&done=1" : "done=1");
  try {
    if (good && env && env.DB && (await rateOk(env, "payret|" + await ipHash(request, env), 60, 600))) {
      const inv = await invByToken(env, t);
      if (inv) {
        const ref = line(sp.get("ref"), 80), { results } = await env.DB.prepare("SELECT * FROM payments WHERE invoice_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 10").bind(inv.id).all();
        const pay = (results || []).find(p => ref && p.provider_ref === ref) || (results || []).find(p => /^(redirected|pending)$/.test(p.status));
        if (pay && pay.provider_ref && (await rateOk(env, "ngq|" + pay.provider_ref, 6, 600))) {
          const r = await requery(env, pay, "return", siteOrigin(env, url));
          if (sp.get("c") === "1" && !(r.q && r.q.status === "paid")) await env.DB.prepare("UPDATE payments SET status = 'cancelled', updated_at = ? WHERE id = ? AND status IN ('created', 'redirected', 'pending')").bind(now(), pay.id).run();
        }
      }
    }
  } catch (e) { if (!noTable(e)) console.warn("pay return", (e && (e.code || e.message)) || e); }
  return new Response(null, { status: 303, headers: { Location: loc, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" } });
}

export async function webhook(env, request, body, origin) {
  needDb(env);
  const want = String(env.NGENIUS_WEBHOOK_SECRET || "").trim();
  if (want && !safeEq(request.headers.get("X-Webhook-Secret") || "", want)) throw new ApiError(401, "invalid_signature", "invalid signature");
  const ref = String((body && body.order && body.order.reference) || (body && body.orderReference) || "");
  if (!/^[A-Za-z0-9-]{8,64}$/.test(ref)) return { ok: true, result: "ignored" };
  const pay = await env.DB.prepare("SELECT * FROM payments WHERE provider = 'ngenius' AND provider_ref = ? ORDER BY created_at DESC LIMIT 1").bind(ref).first();
  if (!pay) return { ok: true, result: "ignored" }; // an order we never created: no outbound call
  if (!(await rateOk(env, "ngq|" + ref, 6, 600))) return { ok: true, result: "limited" };
  const r = await requery(env, pay, "webhook", origin);
  return { ok: true, result: r.duplicate ? "duplicate" : r.result };
}

export function payHealth(env) {
  const ng = ngConfig(env);
  return { ok: true, db: !!(env && env.DB), method: ng.ready ? "ngenius" : "bank_transfer", online: ng.ready, mode: ng.mode, bank_transfer: true, review: !!String((env && env.AUTH_SECRET) || "").trim() };
}
