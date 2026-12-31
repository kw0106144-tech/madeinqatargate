/* «لوحة الإدارة» — the owner's /admin (owner 2026-11-29: «madeinqatar.qa/admin — هل ده موجود؟» … «عاوزه متاح فيها التعديل عشان اضيف اعضاء
   او اعدل عالموقع»). The page is admin (owner-admin.part.py); every call here checks, EVERY time:
     1. a signed-in session (the usual e-mail code sign-in, functions/_lib/auth.js authMember), and
     2. that its mailbox is an admin mailbox (auth.js adminEmails: the Pages variable ADMIN_EMAILS, else TEAM_EMAIL, else info@…).
   Anyone else gets 401 / 403 and nothing else. Rate-limited per admin; every write (and every CSV export) is written to admin_audit
   (who, what, before / after, when) and shown in «سجل العمليات».
   Read (GET /api/me/admin/…):
     whoami · overview (counts computed from D1 only) · requests?days= (status, items, who received it, quotes, the follow-up steps) ·
     orders?stage=&q= · orders.csv (functions/_lib/orders.js pipeline) · members?q= · members.csv · directory (which companies close to the
     open requests have an official address, functions/_lib/dir-contacts.js) · invoices (with the pay-admin review link) · audit
   Write (POST, same origin):
     members {email, company, name?, phone?, sector?, region?, products?, profile_url?, plan?, until?, reason?, note?} → add a member (he
       signs in with the e-mail code to that address only once he has a plan: «مفيش حساب من غير دفع»)
     members/<id> {name?, company?, phone?, sector?, region?, products?, profile_url?, note?}               → edit his data
     members/<id>/plan {plan, until, reason}                                                                → set / extend his plan by hand
       (reason = the receipt / invoice number or the management's decision: required for any plan but «visitor»)
       (auth.js activatePlan, the same entry point the paid invoice uses; pay_audit «تفعيل يدوي من الإدارة»)
     members/<id>/pause {paused: true|false}                                                                → pause (no sign-in, no requests) / resume
     content {coll, key, op, data} → a draft site edit · content/<id>/publish · content/<id>/revert (functions/_lib/content.js)
     partners/<id> {status: live | rejected | closed, note} · partners/switch {on} → «شراكات صناعية» (functions/_lib/partners.js; GET partners?status=)
   Nothing here deletes a member, an invoice or a request. Never logs an address or a body. */
import { ApiError, json, errOut, needDb, readJson, sameOrigin, line, lines, now, iso, rateOk, ipHash } from "./db.js";
import { authMember, bearer, secretOf, isAdminEmail, activatePlan, effPlan, PLANS, isEmail, renewSession } from "./auth.js";
import { SITE } from "./mail-center.js";
import { EMIRATES, PLANS as PRICES } from "./inquiries.js";
import { pipeline, pipelineRows, PIPE_CSV, ordersOn, STAGES } from "./orders.js";
import { requestFromRow, REQUEST_COLS, EM } from "./rfq-route.js";
import { closestFactories, contactsByName, contactOf } from "./rfq-followup.js";
import { DIRECTORY_CONTACTS } from "./dir-contacts.js";
import { dirIndex } from "./lookup.js";
import { reviewKey, reviewUrl } from "./pay-bank.js";
import { schema as contentSchema, listEdits, saveDraft, setStatus, compileOverlay } from "./content.js";
import { partnersAdmin } from "./partners.js";

export const ADM = Object.freeze({ readsPerHour: 900, writesPerHour: 150, rows: 2000 });
export const REGIONS = EMIRATES;
const err = (s, c, m, x) => new ApiError(s, c, m, x);
const PHONE_RE = /^\+?[0-9][0-9 ()-]{5,22}$/;
const DAY = 864e5;
const csvCell = v => { const s = String(v == null ? "" : v); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = (cols, rows) => "﻿" + cols.join(",") + "\n" + rows.map(r => cols.map(c => csvCell(r[c])).join(",")).join("\n") + "\n";
const csvResp = (name, body) => new Response(body, { status: 200, headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" } });
const has = async (env, t) => { try { return !!(await env.DB.prepare("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = ?").bind(t).first("x")); } catch (e) { return false; } };
const hexId = () => "u" + [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, "0")).join("");

export async function audit(env, actor, action, target, before, after, ih) {
  try {
    await env.DB.prepare("INSERT INTO admin_audit (actor, action, target, before_json, after_json, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(actor, action, line(target, 200), before ? JSON.stringify(before).slice(0, 4000) : "", after ? JSON.stringify(after).slice(0, 4000) : "", ih || "", now()).run();
  } catch (e) { console.warn("admin audit", action, e && e.name); }
}

/* ---------- the router ---------- */
export async function handleAdmin(request, env) {
  env = env || {};
  const url = new URL(request.url), p = url.pathname.replace(/^\/api\/me\/admin/, "").replace(/\/+$/, "") || "/", M = request.method;
  try {
    needDb(env);
    if (!secretOf(env)) throw err(503, "auth_off", "الحسابات غير متاحة بعد / accounts are not available yet");
    const me = bearer(request) ? await authMember(request, env) : null;
    if (!me) throw err(401, "unauthorized", "سجّل الدخول أولاً / sign in first");
    if (!isAdminEmail(env, me.email)) throw err(403, "not_admin", "هذه الصفحة لإدارة المنصة فقط / this page is for the platform's management only");
    const ih = await ipHash(request, env), write = M === "POST";
    if (M !== "GET" && M !== "POST") return json(405, { error: "GET / POST only", code: "method" });
    if (write) sameOrigin(request, url);
    if (!(await rateOk(env, (write ? "admw|" : "admr|") + me.id, write ? ADM.writesPerHour : ADM.readsPerHour, 3600))) throw err(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل / too many requests, try again later");
    const actor = String(me.email).toLowerCase();
    if (!write) {
      /* the sign-in does not run out on the owner: under 20 days left → a fresh 30-day session the page keeps (auth.js renewSession) */
      if (p === "/" || p === "/whoami" || p === "/me") { const fresh = await renewSession(env, me); return json(200, { ok: true, admin: true, email: actor, ...(fresh ? { token: fresh.token, expires_at: fresh.expires_at } : {}) }); }
      if (p === "/overview") return json(200, await overview(env));
      if (p === "/requests") return json(200, await requests(env, url));
      if (p === "/orders") return json(200, { ok: true, ...(await pipeline(env, { stage: line(url.searchParams.get("stage"), 20), q: line(url.searchParams.get("q"), 100) })) });
      if (p === "/orders.csv") {
        await audit(env, actor, "export", "orders.csv", null, null, ih);
        const pl = await pipeline(env, {}); const rows = pl.available ? (await pipelineRows(env, {})) : [];
        return csvResp("orders.csv", csv(PIPE_CSV, rows.map(r => ({ ...r, about: r.about || r.subject, quotes: r.nq, suppliers_quoting: r.nsup, inquiry_status: r.status }))));
      }
      if (p === "/members") return json(200, await members(env, url));
      if (p === "/members.csv") {
        await audit(env, actor, "export", "members.csv", null, null, ih);
        const m = await members(env, url, 20000);
        return csvResp("members.csv", csv(["email", "company", "name", "phone", "plan", "plan_saved", "plan_until", "state", "sector", "region", "profile_url", "added_by", "created_at", "last_login"], m.members));
      }
      if (p === "/directory") return json(200, await directory(env));
      if (p === "/invoices") return json(200, await invoices(env));
      if (p === "/audit") return json(200, await auditList(env));
      if (p === "/content/schema") return json(200, contentSchema());
      if (p === "/content") return json(200, { ...(await listEdits(env, line(url.searchParams.get("coll"), 20))), live: await compileOverlay(env) });
      if (p === "/partners") return json(200, await partnersAdmin(env, { actor, ih, audit }, "GET", p, url));
      throw err(404, "not_found", "غير موجود / not found");
    }
    const b = await readJson(request, 16384);
    if (p === "/members") return json(201, await addMember(env, actor, b, ih));
    /* «شراكات صناعية» (functions/_lib/partners.js): publish / reject / close a post, the owner's switch — audited there */
    if (p.startsWith("/partners/")) { const r = await partnersAdmin(env, { actor, ih, audit }, "POST", p, url, b); if (r) return json(200, r); }
    /* site edits (functions/_lib/content.js): a draft, then «نشر» / «تراجع» */
    if (p === "/content") { const e = await saveDraft(env, actor, b); await audit(env, actor, "content_draft", `${e.coll} ${e.key}`, null, e, ih); return json(201, { ok: true, edit: e }); }
    let c = /^\/content\/(\d{1,12})\/(publish|revert)$/.exec(p);
    if (c) { const r = await setStatus(env, actor, +c[1], c[2] === "publish" ? "published" : "reverted"); await audit(env, actor, c[2] === "publish" ? "content_publish" : "content_revert", `${r.after.coll} ${r.after.key}`, r.before, r.after, ih); return json(200, { ok: true, edit: r.after }); }
    let m = /^\/members\/([A-Za-z0-9_-]{2,40})$/.exec(p);
    if (m) return json(200, await editMember(env, actor, m[1], b, ih));
    m = /^\/members\/([A-Za-z0-9_-]{2,40})\/plan$/.exec(p);
    if (m) return json(200, await setPlan(env, actor, m[1], b, ih));
    m = /^\/members\/([A-Za-z0-9_-]{2,40})\/pause$/.exec(p);
    if (m) return json(200, await pause(env, actor, m[1], b, ih));
    throw err(404, "not_found", "غير موجود / not found");
  } catch (e) { return errOut(e, "admin"); }
}

/* ---------- overview: counts computed from D1 only ---------- */
export async function overview(env, nowMs = Date.now()) {
  const n = async (sql, ...a) => { try { return (await env.DB.prepare(sql).bind(...a).first("n")) || 0; } catch (e) { return 0; } };
  const t = iso(nowMs), week = iso(nowMs - 7 * DAY), month = iso(nowMs - 30 * DAY);
  const ms = (await env.DB.prepare("SELECT plan, plan_until FROM members").all()).results || [];
  const byPlan = {}; for (const k of PLANS) byPlan[k] = 0; let expired = 0;
  for (const r of ms) { const e = effPlan(r, t); byPlan[e] = (byPlan[e] || 0) + 1; if (e === "visitor" && r.plan && r.plan !== "visitor") expired++; }
  const paused = await n("SELECT COUNT(*) AS n FROM member_admin WHERE paused = 1");
  const out = { ok: true, at: t,
    members: { total: ms.length, by_plan: byPlan, expired, paused },
    requests: { rfq_week: await n("SELECT COUNT(*) AS n FROM inquiries WHERE kind = 'rfq' AND created_at >= ?", week), contact_week: await n("SELECT COUNT(*) AS n FROM inquiries WHERE kind = 'contact' AND created_at >= ?", week),
      signup_week: await n("SELECT COUNT(*) AS n FROM inquiries WHERE kind = 'signup' AND created_at >= ?", week), rfq_month: await n("SELECT COUNT(*) AS n FROM inquiries WHERE kind = 'rfq' AND created_at >= ?", month),
      unanswered_month: await n("SELECT COUNT(*) AS n FROM inquiries i WHERE i.kind = 'rfq' AND i.created_at >= ? AND NOT EXISTS (SELECT 1 FROM rfq_replies r WHERE r.inquiry_ref = i.ref AND r.status = 'sent')", month) },
    invoices: { open: await n("SELECT COUNT(*) AS n FROM invoices WHERE status = 'open'"), paid: await n("SELECT COUNT(*) AS n FROM invoices WHERE status = 'paid'"),
      receipts_waiting: await n("SELECT COUNT(DISTINCT invoice_id) AS n FROM pay_proofs WHERE status = 'pending'") } };
  const pl = await pipeline(env, {});
  out.orders = pl.available ? { available: true, counts: pl.counts, labels: pl.labels, stages: pl.stages, total: pl.total, ratings: { platform: pl.ratings.platform, supplier: pl.ratings.supplier } } : { available: false };
  return out;
}

/* ---------- requests: status, items, who received them, quotes, follow-up ---------- */
export async function requests(env, url) {
  const days = Math.min(180, Math.max(1, parseInt(url.searchParams.get("days"), 10) || 30)), since = iso(Date.now() - days * DAY), q = line(url.searchParams.get("q"), 100);
  const args = [since]; let extra = "";
  if (q) { const l = "%" + q.replace(/[%_]/g, "") + "%"; extra = " AND (ref LIKE ? OR company LIKE ? OR subject LIKE ? OR email LIKE ?)"; args.push(l, l, l, l); }
  const rows = (await env.DB.prepare(`SELECT ${REQUEST_COLS} FROM inquiries WHERE kind = 'rfq' AND created_at >= ?${extra} ORDER BY created_at DESC LIMIT 300`).bind(...args).all()).results || [];
  const on = await ordersOn(env), fu = await has(env, "rfq_followups"), out = [];
  for (const r of rows) {
    const rq = requestFromRow(r);
    const routes = (await env.DB.prepare("SELECT company, tier, member_id, status, replies FROM rfq_routes WHERE inquiry_ref = ?").bind(r.ref).all()).results || [];
    const sent = routes.filter(x => x.status === "sent");
    const replies = (await env.DB.prepare("SELECT COUNT(*) AS n FROM rfq_replies WHERE inquiry_ref = ? AND status = 'sent'").bind(r.ref).first("n")) || 0;
    const steps = fu ? ((await env.DB.prepare("SELECT kind, status, day FROM rfq_followups WHERE inquiry_ref = ? ORDER BY created_at").bind(r.ref).all()).results || []) : [];
    let quotes = 0, po = null;
    if (on) { quotes = (await env.DB.prepare("SELECT COUNT(*) AS n FROM rfq_quotes WHERE inquiry_ref = ?").bind(r.ref).first("n")) || 0; po = await env.DB.prepare("SELECT po_no, status, supplier_name FROM purchase_orders WHERE inquiry_ref = ?").bind(r.ref).first(); }
    out.push({ ref: r.ref, created_at: r.created_at, status: r.status, product: line(rq.product, 200), items: (rq.items || []).length, municipality: r.municipality, closes: rq.closes,
      buyer: { name: line(r.name, 120), company: line(r.company, 160), email: r.email },
      received: { members_full: sent.filter(x => x.member_id && x.tier === "full").map(x => x.company), members_teaser: sent.filter(x => x.member_id && x.tier === "teaser").length,
        directory_teasers: sent.filter(x => !x.member_id).length, failed: routes.filter(x => x.status === "failed").length },
      replies, quotes, po: po || null,
      followup: { reminders: steps.filter(s => s.kind === "reminder" && s.status === "sent").length, buyer_list: steps.some(s => s.kind === "buyer" && s.status === "sent"), team_list: steps.some(s => s.kind === "team" && s.status === "sent"), done: steps.some(s => s.kind === "run") },
      answered: replies > 0 });
  }
  return { ok: true, days, total: out.length, unanswered: out.filter(x => !x.answered).length, requests: out };
}

/* ---------- members ---------- */
const ADMIN_COLS = "a.sector, a.region, a.products, a.profile_url, a.paused, a.note, a.added_by";
async function memberRows(env, where = "", args = [], limit = ADM.rows) {
  const base = "SELECT m.id, m.email, m.name, m.company, m.phone, m.plan, m.plan_until, m.created_at, m.last_login";
  try { return (await env.DB.prepare(`${base}, ${ADMIN_COLS} FROM members m LEFT JOIN member_admin a ON a.member_id = m.id ${where} ORDER BY m.created_at DESC LIMIT ${limit | 0}`).bind(...args).all()).results || []; }
  catch (e) { return (await env.DB.prepare(`${base} FROM members m ${where} ORDER BY m.created_at DESC LIMIT ${limit | 0}`).bind(...args).all()).results || []; }
}
const memberOut = r => {
  const plan = effPlan(r);
  return { id: r.id, email: r.email, name: r.name || "", company: r.company || "", phone: r.phone || "", plan, plan_saved: r.plan || "visitor", plan_until: r.plan_until || "",
    state: r.paused ? "paused" : plan === "visitor" ? (r.plan && r.plan !== "visitor" ? "expired" : "no_plan") : "active",
    sector: r.sector || "", region: r.region || "", products: r.products || "", profile_url: r.profile_url || "", note: r.note || "", added_by: r.added_by || "", created_at: r.created_at || "", last_login: r.last_login || "" };
};
export async function members(env, url, limit = ADM.rows) {
  const q = line(url && url.searchParams.get("q"), 100);
  let where = "", args = [];
  if (q) { const l = "%" + q.replace(/[%_]/g, "") + "%"; where = "WHERE m.email LIKE ? OR m.company LIKE ? OR m.name LIKE ?"; args = [l, l, l]; }
  const rows = await memberRows(env, where, args, limit);
  return { ok: true, plans: PLANS, regions: REGIONS.map(c => ({ code: c, ar: (EM[c] || [c])[0], en: (EM[c] || [c, c])[1] })), prices: Object.fromEntries(Object.entries(PRICES).map(([k, v]) => [k, { fee: v.fee, ar: v.ar, en: v.en }])), members: rows.map(memberOut), total: rows.length };
}
const byId = async (env, id) => (await memberRows(env, "WHERE m.id = ?", [id], 1))[0] || null;
/* the fields a member's row may take from /admin, validated */
function memberFields(b, { adding } = {}) {
  const f = {};
  const s = (k, max) => { if (k in b) f[k] = line(b[k], max); };
  s("name", 120); s("company", 160); s("sector", 120); s("products", 1500); s("note", 500);
  if ("products" in b) f.products = lines(b.products, 1500);
  if ("phone" in b) { const p = line(b.phone, 30).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)); if (p && !PHONE_RE.test(p)) throw err(400, "invalid_phone", "رقم الهاتف غير صحيح / invalid phone number", { field: "phone" }); f.phone = p; }
  if ("region" in b) { const r = line(b.region, 3).toUpperCase(); if (r && !REGIONS.includes(r)) throw err(400, "invalid_region", "المنطقة غير صحيحة / invalid region", { field: "region" }); f.region = r; }
  if ("profile_url" in b) {
    let u = line(b.profile_url, 300);
    if (u.startsWith(SITE)) u = u.slice(SITE.length);
    if (u && !/^\/[A-Za-z0-9\-._~/%#?=&]{0,299}$/.test(u)) throw err(400, "invalid_profile", "رابط ملف الشركة يجب أن يكون صفحة في المنصة (مثل /company#12) / the profile link must be a page of the platform", { field: "profile_url" });
    f.profile_url = u;
  }
  if (adding && !f.company) throw err(400, "invalid_field", "اسم الشركة مطلوب / the company name is required", { field: "company" });
  if ("company" in f && !f.company) throw err(400, "invalid_field", "اسم الشركة مطلوب / the company name is required", { field: "company" });
  return f;
}
function untilOf(b) {
  const d = line(b.until, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw err(400, "invalid_until", "اكتب تاريخ انتهاء الباقة (YYYY-MM-DD) / write the plan's end date", { field: "until" });
  const ms = Date.parse(d + "T23:59:59Z");
  if (!Number.isFinite(ms) || ms <= Date.now()) throw err(400, "invalid_until", "تاريخ الانتهاء يجب أن يكون في المستقبل / the end date must be in the future", { field: "until" });
  return iso(ms);
}
async function putAdminRow(env, id, f, addedBy) {
  if (!(await has(env, "member_admin"))) { if (["sector", "region", "products", "profile_url", "note"].some(k => k in f) || addedBy) throw err(503, "admin_off", "جداول الإدارة غير مفعّلة بعد / the admin tables are not applied yet"); return; }
  await env.DB.prepare("INSERT INTO member_admin (member_id, added_by, updated_at) VALUES (?, ?, ?) ON CONFLICT(member_id) DO NOTHING").bind(id, addedBy || "", now()).run();
  const keys = ["sector", "region", "products", "profile_url", "note"].filter(k => k in f);
  if (keys.length) await env.DB.prepare(`UPDATE member_admin SET ${keys.map(k => k + " = ?").join(", ")}, updated_at = ? WHERE member_id = ?`).bind(...keys.map(k => f[k]), now(), id).run();
}
/* a plan set by hand needs its reason: the receipt / invoice number or the management's decision (owner 2026-12-04 «مفيش حساب من غير
   دفع»: a plan by hand is the exception, so the audit says why); ending a plan («visitor») needs none */
export function reasonOf(b, plan) {
  const r = line(b && b.reason, 200);
  if (plan !== "visitor" && r.length < 3) throw err(400, "reason_required", "اكتب سبب التفعيل اليدوي أو رقم الإيصال / الفاتورة / write the reason for the manual activation, or the receipt / invoice number", { field: "reason" });
  return r;
}
async function manualPlan(env, actor, m, plan, until, ih, reason = "") {
  if (!PLANS.includes(plan)) throw err(400, "invalid_plan", "الباقة غير صحيحة / invalid plan", { field: "plan" });
  const r = await activatePlan(env, m.email, plan, plan === "visitor" ? "" : until);
  if (!r.ok) throw err(400, r.code || "invalid_plan", "تعذّر تفعيل الباقة / the plan could not be set", { field: "plan" });
  try { await env.DB.prepare("INSERT INTO pay_audit (invoice_id, action, actor, detail, ip_hash, created_at) VALUES ('', 'manual_activate', 'owner', ?, ?, ?)").bind(line(`تفعيل يدوي من الإدارة / Manual activation by the admin: ${m.email} ${plan} → ${until || "-"} (${actor})${reason ? " — " + reason : ""}`, 500), ih || "", now()).run(); } catch (e) { /* the admin audit has it too */ }
  return r.member;
}
export async function addMember(env, actor, b, ih) {
  const email = line(b.email, 254).toLowerCase();
  if (!isEmail(email)) throw err(400, "invalid_email", "اكتب بريداً إلكترونياً صحيحاً / valid e-mail required", { field: "email" });
  const f = memberFields(b, { adding: true });
  if (!(await has(env, "member_admin"))) throw err(503, "admin_off", "جداول الإدارة غير مفعّلة بعد / the admin tables are not applied yet");
  if (await env.DB.prepare("SELECT 1 AS x FROM members WHERE email = ?").bind(email).first("x")) throw err(409, "exists", "هذا البريد له حساب بالفعل — عدّله من القائمة / this e-mail already has an account: edit it from the list", { field: "email" });
  const plan = line(b.plan, 20) || "visitor", until = plan === "visitor" ? "" : untilOf(b);
  if (!PLANS.includes(plan)) throw err(400, "invalid_plan", "الباقة غير صحيحة / invalid plan", { field: "plan" });
  const reason = reasonOf(b, plan);
  const id = hexId(), t = now();
  await env.DB.prepare("INSERT INTO members (id, email, name, company, phone, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING").bind(id, email, f.name || "", f.company, f.phone || "", t).run();
  const row = await env.DB.prepare("SELECT id FROM members WHERE email = ?").bind(email).first();
  await putAdminRow(env, row.id, f, actor);
  if (plan !== "visitor") await manualPlan(env, actor, { email }, plan, until, ih, reason);
  const after = memberOut(await byId(env, row.id));
  await audit(env, actor, "member_add", email, null, reason ? { ...after, reason } : after, ih);
  return { ok: true, member: after };
}
export async function editMember(env, actor, id, b, ih) {
  const before = await byId(env, id); if (!before) throw err(404, "not_found", "العضو غير موجود / member not found");
  const f = memberFields(b);
  const mk = ["name", "company", "phone"].filter(k => k in f);
  if (mk.length) await env.DB.prepare(`UPDATE members SET ${mk.map(k => k + " = ?").join(", ")} WHERE id = ?`).bind(...mk.map(k => f[k]), id).run();
  await putAdminRow(env, id, f, "");
  const after = memberOut(await byId(env, id));
  await audit(env, actor, "member_edit", before.email, memberOut(before), after, ih);
  return { ok: true, member: after };
}
export async function setPlan(env, actor, id, b, ih) {
  const before = await byId(env, id); if (!before) throw err(404, "not_found", "العضو غير موجود / member not found");
  const plan = line(b.plan, 20), until = plan === "visitor" ? "" : untilOf(b), reason = reasonOf(b, plan);
  await manualPlan(env, actor, before, plan, until, ih, reason);
  const after = memberOut(await byId(env, id));
  await audit(env, actor, "member_plan", before.email, { plan: before.plan, plan_until: before.plan_until }, { plan: after.plan_saved, plan_until: after.plan_until, how: "تفعيل يدوي من الإدارة / manual activation by the admin", reason }, ih);
  return { ok: true, member: after };
}
export async function pause(env, actor, id, b, ih) {
  const before = await byId(env, id); if (!before) throw err(404, "not_found", "العضو غير موجود / member not found");
  if (typeof b.paused !== "boolean") throw err(400, "invalid_field", "paused: true / false", { field: "paused" });
  if (!(await has(env, "member_admin"))) throw err(503, "admin_off", "جداول الإدارة غير مفعّلة بعد / the admin tables are not applied yet");
  await putAdminRow(env, id, {}, "");
  await env.DB.prepare("UPDATE member_admin SET paused = ?, updated_at = ? WHERE member_id = ?").bind(b.paused ? 1 : 0, now(), id).run();
  if (b.paused) await env.DB.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE member_id = ? AND revoked_at = ''").bind(now(), id).run(); // his open sessions end now
  const after = memberOut(await byId(env, id));
  await audit(env, actor, b.paused ? "member_pause" : "member_resume", before.email, { state: memberOut(before).state }, { state: after.state }, ih);
  return { ok: true, member: after };
}

/* ---------- the directory's official addresses: the companies closest to the open requests, with or without an address ---------- */
export async function directory(env, nowMs = Date.now()) {
  let idx = null; try { idx = await dirIndex(env, SITE); } catch (e) { idx = null; }
  const by = contactsByName();
  const rows = (await env.DB.prepare(`SELECT ${REQUEST_COLS} FROM inquiries WHERE kind = 'rfq' AND created_at >= ? ORDER BY created_at DESC LIMIT 25`).bind(iso(nowMs - 14 * DAY)).all()).results || [];
  const reqs = rows.map(r => {
    const q = requestFromRow(r), c = idx ? closestFactories(idx, q) : [];
    return { ref: r.ref, product: line(q.product, 160), created_at: r.created_at, companies: c.map(x => { const k = contactOf(x, by); return { name: x.name, en: x.en || "", url: x.url || "", maker: !!x.maker, has_address: !!k, email: k ? k.email : "", source_url: k ? k.source_url : "" }; }) };
  });
  const missing = new Map();
  for (const r of reqs) for (const c of r.companies) if (!c.has_address) { const k = c.name; if (!missing.has(k)) missing.set(k, { name: c.name, en: c.en, url: c.url, requests: 0 }); missing.get(k).requests++; }
  return { ok: true, official_addresses: DIRECTORY_CONTACTS.length, directory_companies: idx && idx.factories ? idx.factories.length : 0, requests: reqs,
    missing: [...missing.values()].sort((a, b) => b.requests - a.requests).slice(0, 100) };
}

/* ---------- invoices (the review itself stays on pay-admin) ---------- */
export async function invoices(env) {
  const rows = (await env.DB.prepare("SELECT id, no, inquiry_ref, email, company, plan, plan_name_ar, plan_name_en, total_minor, currency, status, issued_at, paid_at, paid_via FROM invoices ORDER BY issued_at DESC LIMIT 500").all()).results || [];
  let pend = new Set(); try { pend = new Set(((await env.DB.prepare("SELECT DISTINCT invoice_id FROM pay_proofs WHERE status = 'pending'").all()).results || []).map(r => r.invoice_id)); } catch (e) { pend = new Set(); }
  const out = [];
  for (const r of rows) { const k = await reviewKey(env, r.id); out.push({ ...r, id: undefined, receipt_waiting: pend.has(r.id), review_url: k ? reviewUrl(SITE, r.id, k) : "" }); }
  return { ok: true, invoices: out, total: out.length };
}
export async function auditList(env) {
  if (!(await has(env, "admin_audit"))) return { ok: true, available: false, rows: [] };
  const rows = (await env.DB.prepare("SELECT id, actor, action, target, before_json, after_json, created_at FROM admin_audit ORDER BY id DESC LIMIT 500").all()).results || [];
  return { ok: true, available: true, rows };
}
export { STAGES };
