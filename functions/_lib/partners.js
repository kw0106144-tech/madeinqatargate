/* «شراكات صناعية» — the members' industrial partnerships board (owner 2026-12-31: «ضيفها في منصات المناقصات وميد إن»), ported from Made in
   Egypt Gate (worker/src/partners.js) with the same rules, written the way this platform does things (Pages Functions, schema/partners.sql).
   A member posts that he looks for a partner — KINDS: an alliance to bid for a tender (tender_alliance: the items one factory cannot cover),
   idle production capacity offered (capacity_offer), capacity needed (capacity_need), an export agent / distributor (export_agent), an
   expansion partner (expansion). The platform TEAM reviews every post in /admin before it goes live (publish, reject with a reason the member
   sees, or close; every team action in admin_audit). Other members ask to join with a short message; the poster sees the message without the
   name, accepts or declines; once he accepts, he sees the requester's company, the requester is told by e-mail, and the team (the admin
   mailboxes) gets both companies by e-mail to introduce the two sides.
   Rules (owner decisions 2026-11-29, functions/_lib/contacts.js): no phone, e-mail, link or social account in any text (400 contact_in_text);
   no promise of returns or profit percentages (400 no_returns: a public offer of investment returns needs a licence, and the platform never
   carries one); the board shows the kind, sector and municipality, NEVER the company, the member id, his e-mail or any contact.
   Plans: posts a month = PARTNER_POSTS (config/plans.json "partners", functions/_tests/partners.test.mjs holds the two together); browsing
   and asking to join need a paid plan (lv ≥ 2). Sign-in: the e-mail code session of functions/_lib/auth.js (the only session kind here).
   The owner's switch (OFF by default): partner_settings k = 'on' (v '1' / '0', a missing row = off), toggled from /admin (audited). While off
   every member endpoint answers 503 feature_off; without the tables (schema/partners.sql not applied yet) 503 partners_off.
   Member routes (functions/api/me/partners/[[path]].js):
     GET    /api/me/partners/state                         → {on} (public, Cache-Control: public, max-age=300: pages decide whether to show the UI)
     GET    /api/me/partners/board?kind=&sector=&region=&q= → live posts (anonymous), newest first, 100 max · locked (count only) without a paid plan
     GET    /api/me/partners                               → {state, posts (mine, each with the requests it received), sent (my requests)}
     POST   /api/me/partners                               {kind, title, body, needs?, offers?, sector?, region?, tender_ref?, closing?} → 201 pending
     POST   /api/me/partners/<id> {action: "close"} · DELETE /api/me/partners/<id>          (mine only)
     POST   /api/me/partners/<id>/request {message}        → 201 (one per post per member, REQ_PER_DAY a day)
     POST   /api/me/partners/requests/<rid> {action: "accept" | "decline"} (the poster) · {action: "withdraw"} (the sender, while sent)
   Admin routes (functions/_lib/admin.js → partnersAdmin): GET /api/me/admin/partners?status= · POST /api/me/admin/partners/<id>
   {status: live | rejected | closed, note} · POST /api/me/admin/partners/switch {on}. Never logs an address or a text. */
import { ApiError, json, errOut, needDb, readJson, sameOrigin, line, lines, now, iso, rateOk } from "./db.js";
import { authMember, secretOf, adminEmails, effPlan } from "./auth.js";
import { contactIn, CONTACT_MSG_TEXT } from "./contacts.js";
import { sendMail, mailOn, bilingual } from "./mail.js";
import { SITE } from "./mail-center.js";
import { supplierName } from "./orders.js";

/* ---------- the country's lines: the only part of this module that differs between the platforms ---------- */
export const COUNTRY = Object.freeze({
  brand_ar: "منصة صنع في قطر", brand_en: "Made in Qatar Gate",
  currency: "QAR",                                       // no price is ever written on the board; kept for the other platforms' twins
  tz_hours: 3,                                           // Asia/Qatar: UTC+3 all year, no daylight saving
  site: SITE,                                            // the links of the e-mails (functions/_lib/mail-center.js)
  hosts: ["madeinqatargate.pages.dev", "madeinqatar.qa", "www.madeinqatar.qa"],   // a tender_ref may name a page of these hosts only
  tender_page: "/opportunity",                           // one tender / RFQ: /opportunity#<id> (site.py MIGOPPID)
  /* the eight municipalities (functions/_lib/inquiries.js EMIRATES, data/regions.js) */
  regions: [["DOH", "الدوحة", "Doha"], ["RAY", "الريان", "Al Rayyan"], ["WAK", "الوكرة", "Al Wakrah"], ["KHO", "الخور والذخيرة", "Al Khor and Al Thakhira"],
    ["SHA", "الشمال", "Al Shamal"], ["USL", "أم صلال", "Umm Salal"], ["DAA", "الضعاين", "Al Daayen"], ["SHH", "الشحانية", "Al Shahaniya"]],
  /* the sectors of the RFQ form (pages.part.py #r-s) */
  sectors: [["glass", "الزجاج", "Glass"], ["building", "مواد البناء", "Building Materials"], ["food", "الصناعات الغذائية", "Food Industries"],
    ["plastics", "البلاستيك والتغليف", "Plastics & Packaging"], ["electrical", "الكهرباء والتكييف", "Electricity & Air Conditioning"],
    ["metals", "المعادن والألمنيوم", "Metals & aluminium"], ["petrochem", "البتروكيماويات والكيماويات", "Petrochemicals & Chemicals"],
    ["medical", "الطبي والأدوية", "Medical & Pharmaceuticals"], ["furniture", "الأثاث", "Furniture"], ["other", "أخرى", "Other"]],
});

/* posts a month by plan (config/plans.json "partners"; -1 would be unlimited) and the plan levels (config/plans.json "lv") */
export const PARTNER_POSTS = Object.freeze({ visitor: 0, profile: 0, basic: 2, premium: 5, partner: 15, strategic: 50 });
export const PLAN_LV = Object.freeze({ visitor: 0, profile: 1, basic: 2, premium: 3, partner: 4, strategic: 5 });
export const KINDS = Object.freeze(["tender_alliance", "capacity_offer", "capacity_need", "export_agent", "expansion"]);
export const KIND_NAME = Object.freeze({ tender_alliance: ["تحالف لدخول مناقصة", "Tender alliance"], capacity_offer: ["طاقة إنتاجية متاحة", "Capacity available"],
  capacity_need: ["مطلوب طاقة إنتاجية", "Capacity needed"], export_agent: ["وكيل أو موزّع للتصدير", "Export agent / distributor"], expansion: ["شريك توسعة", "Expansion partner"] });
export const POST_DAYS = 60;                              // a post without a closing day stays up 60 days
export const REQ_PER_DAY = 10, POSTS_PER_HOUR = 4;
export const LIM = Object.freeze({ title: [8, 120], body: [30, 2000], needs: 600, offers: 600, message: [10, 800], note: 500 });
const ID_RX = /^pp-[0-9a-f]{10}$/, DAY_RX = /^\d{4}-\d{2}-\d{2}$/;
const SECTORS = COUNTRY.sectors.map(s => s[0]), REGIONS = COUNTRY.regions.map(r => r[0]);

/* a public promise of returns («عائد 30%», «أرباح مضمونة», "ROI 40%") is an investment offer: never on this board (the same pattern as Egypt) */
export const RETURNS_RX = /(عائد|أرباح|ارباح|ربح|ربحية|عوائد|فايدة|فائدة|return|roi|profit|yield)[^.\n]{0,40}?(\d+\s*(%|٪|في\s*المية|بالمائة|percent))|(\d+\s*(%|٪)\s*[^.\n]{0,20}?(عائد|أرباح|ارباح|ربح|سنوي|شهري|return|roi|profit))|(أرباح|عائد|ربح)\s*(مضمون|مضمونة|ثابت|ثابتة)|guaranteed\s+(return|profit)/i;
export const RETURNS_MSG = "لا تكتب نسب أرباح أو عائداً مضموناً: المنصة لا تعرض عروض استثمار. اكتب ما تحتاجه وما تقدّمه / no profit percentages or guaranteed returns: the platform does not carry investment offers — write what you need and what you bring";
export const toAscii = s => String(s || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
const CONTACT_ERR = `${CONTACT_MSG_TEXT.ar} / ${CONTACT_MSG_TEXT.en}`;

const err = (status, code, msg, extra) => new ApiError(status, code, msg, extra);
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");
const H = ms => ms * 3600e3;
/* today's date in Qatar, the start of this month in Qatar (as UTC), the end of a Qatar day (as UTC) */
export const localDay = (ms = Date.now()) => new Date(ms + H(COUNTRY.tz_hours)).toISOString().slice(0, 10);
const monthStart = (ms = Date.now()) => iso(Date.parse(localDay(ms).slice(0, 8) + "01T00:00:00Z") - H(COUNTRY.tz_hours));
export const dayEnd = d => iso(Date.parse(d + "T23:59:59.999Z") - H(COUNTRY.tz_hours));
const planOf = m => effPlan(m);
const paidPlan = m => (PLAN_LV[planOf(m)] || 0) >= 2;
const allowance = m => { const n = PARTNER_POSTS[planOf(m)]; return typeof n === "number" ? n : 0; };

/* ---------- the store and the owner's switch ---------- */
export async function storeOn(env) {
  try { return ((await env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('partner_posts', 'partner_requests', 'partner_settings')").first("n")) || 0) === 3; }
  catch (e) { return false; }
}
export async function switchOn(env) {
  try { return String((await env.DB.prepare("SELECT v FROM partner_settings WHERE k = 'on'").first("v")) || "") === "1"; } catch (e) { return false; }
}
const OFF_MSG = "خدمة «شراكات صناعية» غير متاحة الآن / «Industrial partnerships» is not available right now";

/* ---------- the checks ---------- */
/* a tender / RFQ page of this site only (another site's link is a contact route): /opportunity#<id> → "/opportunity#<id>"; "" when empty;
   null when it is anything else */
export function tenderRef(v) {
  let s = line(v, 300);
  if (!s) return "";
  const m = /^https?:\/\/([^/?#]+)(.*)$/i.exec(s);
  if (m) { if (!COUNTRY.hosts.includes(m[1].toLowerCase())) return null; s = m[2] || "/"; }
  const r = /^\/opportunity(?:\.html)?\/?(?:\?[^#]*)?#([A-Za-z0-9_%-]{1,120})$/.exec(s);
  if (!r) return null;
  let id = r[1]; try { id = decodeURIComponent(id); } catch (e) { return null; }
  id = id.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");   // site.py MIGOPPKEY
  return id && id.length <= 80 ? COUNTRY.tender_page + "#" + id : null;
}
/* one free text: no contacts, no promised returns */
function textOk(field, v) {
  if (contactIn(v)) throw err(400, "contact_in_text", CONTACT_ERR, { field, errors: [{ field, code: "contact_in_text" }] });
  if (RETURNS_RX.test(toAscii(v))) throw err(400, "no_returns", RETURNS_MSG, { field, errors: [{ field, code: "no_returns" }] });
}
/* the post's fields: lengths, lists, the closing day (not past in Qatar), the tender page, then the texts */
export function checkPost(b) {
  const kind = line(b.kind, 30), title = line(b.title, LIM.title[1]), body = lines(b.body, LIM.body[1]), needs = lines(b.needs, LIM.needs), offers = lines(b.offers, LIM.offers);
  const sector = line(b.sector, 30).toLowerCase(), region = line(b.region, 10).toUpperCase(), closing = line(toAscii(b.closing), 10);
  const errors = [];
  if (!KINDS.includes(kind)) errors.push({ field: "kind", code: "invalid" });
  if (title.length < LIM.title[0]) errors.push({ field: "title", code: "short", min: LIM.title[0] });
  if (body.length < LIM.body[0]) errors.push({ field: "body", code: "short", min: LIM.body[0] });
  if (sector && !SECTORS.includes(sector)) errors.push({ field: "sector", code: "invalid" });
  if (region && !REGIONS.includes(region)) errors.push({ field: "region", code: "invalid" });
  if (closing && (!DAY_RX.test(closing) || isNaN(Date.parse(closing + "T00:00:00Z")))) errors.push({ field: "closing", code: "invalid" });
  else if (closing && closing < localDay()) errors.push({ field: "closing", code: "past" });
  const ref = tenderRef(b.tender_ref);
  if (ref === null) errors.push({ field: "tender_ref", code: "invalid" });
  if (errors.length) throw err(400, "validation", "راجع البيانات المطلوبة / check the fields", { errors });
  for (const [f, v] of [["title", title], ["body", body], ["needs", needs], ["offers", offers]]) textOk(f, v);
  return { kind, title, body, needs, offers, sector, region, tender_ref: ref || "", closing };
}

/* ---------- what each side sees ---------- */
const liveNow = (r, t = now()) => r.status === "live" && String(r.expires_at) > t;
/* the board's view: never the company, never the member id */
const boardOut = r => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, needs: r.needs, offers: r.offers, sector: r.sector, region: r.region, tender_ref: r.tender_ref, closing: r.closing, created_at: r.created_at, expires_at: r.expires_at });
const mineOut = r => ({ ...boardOut(r), status: liveNow(r) ? "live" : (r.status === "live" ? "expired" : r.status), review_note: r.status === "rejected" ? r.review_note : "" });
async function usedThisMonth(env, mid) { return Number(await env.DB.prepare("SELECT COUNT(*) AS n FROM partner_posts WHERE member_id = ? AND created_at >= ?").bind(mid, monthStart()).first("n")) || 0; }

/* ---------- e-mails (best effort: a refused e-mail never undoes an action) ---------- */
const FOOT = { ar: `${COUNTRY.brand_ar} — «شراكات صناعية».`, en: `${COUNTRY.brand_en} — «Industrial partnerships».` };
async function mailTo(env, to, id, subjectAr, subjectEn, ar, en, button) {
  if (!mailOn(env) || !to) return;
  try { await sendMail(env, { to, id, subject: `${subjectAr} / ${subjectEn}`, log: { kind: "partners", what: subjectAr }, ...bilingual({ lang: "ar", ar, en, footAr: FOOT.ar, footEn: FOOT.en, button }) }); }
  catch (e) { console.warn("partners mail", (e && e.name) || "error"); }
}
async function mailTeam(env, id, subjectAr, subjectEn, ar, en) {
  let i = 0;
  for (const to of adminEmails(env)) await mailTo(env, to, `partners-${id}-${i++}`, `[للمراجعة] ${subjectAr}`, `[Action needed] ${subjectEn}`, ar, en, { url: COUNTRY.site + "/admin#partners", ar: "لوحة الإدارة", en: "Admin panel" });
}
async function memberRow(env, id) { try { return await env.DB.prepare("SELECT id, email, company, name FROM members WHERE id = ?").bind(id).first(); } catch (e) { return null; } }
async function mailMember(env, mid, key, subjectAr, subjectEn, ar, en) {
  const m = await memberRow(env, mid);
  if (m && m.email) await mailTo(env, m.email, `partners-${key}`, subjectAr, subjectEn, ar, en, { url: COUNTRY.site + "/partners#mine", ar: "شراكات صناعية", en: "Industrial partnerships" });
}
const later = (ctx, p) => (ctx && typeof ctx.waitUntil === "function" ? (ctx.waitUntil(p.catch(() => null)), null) : p.catch(() => null));

/* ---------- the member: /api/me/partners* ---------- */
export async function handlePartners(request, env, ctx) {
  env = env || {};
  const url = new URL(request.url), path = url.pathname.replace(/^\/api\/me\/partners/, "").replace(/\/+$/, "") || "/", M = request.method;
  try {
    if (path === "/state") {
      if (M !== "GET" && M !== "HEAD") return json(405, { error: "GET only", code: "method" });
      const on = !!(env.DB && typeof env.DB.prepare === "function") && (await storeOn(env)) && (await switchOn(env));
      return json(200, { on }, { "Cache-Control": "public, max-age=300" });
    }
    if (M !== "GET" && M !== "POST" && M !== "DELETE") return json(405, { error: "GET / POST / DELETE only", code: "method" });
    if (M !== "GET") sameOrigin(request, url);
    needDb(env);
    if (!secretOf(env)) throw err(503, "auth_off", "الحسابات غير متاحة بعد / accounts are not available yet");
    if (!(await storeOn(env))) throw err(503, "partners_off", "«شراكات صناعية» غير متاحة بعد / industrial partnerships are not available yet");
    if (!(await switchOn(env))) throw err(503, "feature_off", OFF_MSG);
    const m = await authMember(request, env);
    if (!m) throw err(401, "unauthorized", "سجّل الدخول أولاً / sign in first");
    const allow = allowance(m), paid = paidPlan(m);
    const state = async () => { const used = await usedThisMonth(env, m.id); return { plan: planOf(m), paid, allowance: allow, used, left: allow < 0 ? -1 : Math.max(0, allow - used), kinds: KINDS, post_days: POST_DAYS }; };
    const DB = env.DB;

    if (path === "/board" && M === "GET") {
      if (!paid) return json(200, { locked: true, count: Number(await DB.prepare("SELECT COUNT(*) AS n FROM partner_posts WHERE status = 'live' AND expires_at > ?").bind(now()).first("n")) || 0, state: await state() });
      const w = ["status = 'live'", "expires_at > ?"], a = [now()];
      const kind = line(url.searchParams.get("kind"), 30), sector = line(url.searchParams.get("sector"), 30).toLowerCase(), region = line(url.searchParams.get("region"), 10).toUpperCase(), q = line(url.searchParams.get("q"), 80);
      if (KINDS.includes(kind)) { w.push("kind = ?"); a.push(kind); }
      if (SECTORS.includes(sector)) { w.push("sector = ?"); a.push(sector); }
      if (REGIONS.includes(region)) { w.push("region = ?"); a.push(region); }
      if (q.length >= 2) { const like = "%" + q.replace(/[%_]/g, "") + "%"; w.push("(title LIKE ? OR body LIKE ? OR needs LIKE ? OR offers LIKE ?)"); a.push(like, like, like, like); }
      const rows = (await DB.prepare(`SELECT * FROM partner_posts WHERE ${w.join(" AND ")} ORDER BY created_at DESC LIMIT 100`).bind(...a).all()).results || [];
      const asked = new Set(((await DB.prepare("SELECT post_id FROM partner_requests WHERE from_member = ?").bind(m.id).all()).results || []).map(r => r.post_id));
      return json(200, { items: rows.map(r => ({ ...boardOut(r), own: r.member_id === m.id, asked: asked.has(r.id) })), state: await state() });
    }
    if (path === "/" && M === "GET") {
      const posts = (await DB.prepare("SELECT * FROM partner_posts WHERE member_id = ? AND status != 'deleted' ORDER BY created_at DESC LIMIT 50").bind(m.id).all()).results || [];
      const ids = posts.map(p => p.id);
      const got = ids.length ? ((await DB.prepare(`SELECT * FROM partner_requests WHERE post_id IN (${ids.map(() => "?").join(",")}) AND status != 'withdrawn' ORDER BY created_at DESC`).bind(...ids).all()).results || []) : [];
      const names = {};
      for (const r of got) if (r.status === "accepted" && !(r.from_member in names)) { const x = await memberRow(env, r.from_member); names[r.from_member] = x ? await supplierName(env, x) : ""; }
      const sent = (await DB.prepare("SELECT r.*, p.title AS p_title, p.kind AS p_kind, p.status AS p_status, p.expires_at AS p_exp FROM partner_requests r LEFT JOIN partner_posts p ON p.id = r.post_id WHERE r.from_member = ? ORDER BY r.created_at DESC LIMIT 50").bind(m.id).all()).results || [];
      return json(200, { state: await state(),
        posts: posts.map(p => ({ ...mineOut(p), requests: got.filter(r => r.post_id === p.id).map(r => ({ id: r.id, message: r.message, status: r.status, created_at: r.created_at, company: r.status === "accepted" ? (names[r.from_member] || "") : "" })) })),
        sent: sent.map(r => ({ id: r.id, post_id: r.post_id, title: r.p_status === "deleted" ? "" : (r.p_title || ""), kind: r.p_kind || "", status: r.status, message: r.message, created_at: r.created_at, post_open: !!r.p_title && liveNow({ status: r.p_status, expires_at: r.p_exp }) })) });
    }
    if (path === "/" && M === "POST") {
      if (allow === 0) throw err(403, "plan", "«شراكات صناعية» متاحة في باقات العضوية المدفوعة / industrial partnerships come with the paid membership plans", { plan: planOf(m) });
      const used = await usedThisMonth(env, m.id);
      if (allow > 0 && used >= allow) throw err(429, "partners_limit", `استخدمت إعلانات هذا الشهر (${allow}) — يتجدد الرصيد أول الشهر / you used this month's posts (${allow}) — they renew on the 1st`, { allowance: allow, used });
      const p = checkPost(await readJson(request, 16384));   // a refused text costs nothing: the hourly limit counts valid posts only
      if (!(await rateOk(env, "partners|post|" + m.id, POSTS_PER_HOUR, 3600))) throw err(429, "rate_limited", "انتظر قليلاً ثم حاول مرة أخرى / wait a little and try again");
      const id = "pp-" + hex(5), t = now(), exp = p.closing ? dayEnd(p.closing) : iso(Date.now() + POST_DAYS * 864e5);
      await DB.prepare("INSERT INTO partner_posts (id, member_id, kind, title, body, needs, offers, sector, region, tender_ref, closing, status, created_at, updated_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)")
        .bind(id, m.id, p.kind, p.title, p.body, p.needs, p.offers, p.sector, p.region, p.tender_ref, p.closing, t, t, exp).run();
      await later(ctx, mailTeam(env, id, `إعلان شراكة جديد ${id}`, `new partnership post ${id}`,
        `إعلان «${KIND_NAME[p.kind][0]}» جديد ينتظر المراجعة: «${p.title}».\n\nافتح «شراكات صناعية» في لوحة الإدارة، ثم انشره أو ارفضه مع ذكر السبب.`,
        `A new «${KIND_NAME[p.kind][1]}» post is waiting for review: «${p.title}».\n\nOpen «Industrial partnerships» in the admin panel and publish it, or reject it with a reason.`));
      return json(201, { ok: true, post: mineOut(await DB.prepare("SELECT * FROM partner_posts WHERE id = ?").bind(id).first()), state: await state() });
    }
    let mm = /^\/(pp-[0-9a-f]{10})$/.exec(path);
    if (mm && (M === "POST" || M === "DELETE")) {
      const p = await DB.prepare("SELECT * FROM partner_posts WHERE id = ? AND member_id = ?").bind(mm[1], m.id).first();
      if (!p || p.status === "deleted") throw err(404, "not_found", "الإعلان غير موجود / post not found");
      if (M === "POST") { const b = await readJson(request, 1024); if (b.action !== "close") throw err(400, "validation", "action: close"); }
      const to = M === "DELETE" ? "deleted" : "closed";
      await DB.prepare("UPDATE partner_posts SET status = ?, updated_at = ? WHERE id = ?").bind(to, now(), p.id).run();
      return json(200, { ok: true, id: p.id, status: to });
    }
    mm = /^\/(pp-[0-9a-f]{10})\/request$/.exec(path);
    if (mm && M === "POST") {
      if (!paid || allow === 0) throw err(403, "plan", "طلبات الانضمام متاحة في باقات العضوية المدفوعة / join requests come with the paid membership plans", { plan: planOf(m) });
      const p = await DB.prepare("SELECT * FROM partner_posts WHERE id = ?").bind(mm[1]).first();
      if (!p || !liveNow(p)) throw err(404, "not_found", "هذا الإعلان غير متاح / this post is not available");
      if (p.member_id === m.id) throw err(409, "own_post", "هذا إعلانك / this is your own post");
      const b = await readJson(request, 4096), msg = lines(b.message, LIM.message[1]);
      if (msg.length < LIM.message[0]) throw err(400, "validation", "اكتب رسالة قصيرة: ماذا تقدّم شركتك لهذه الشراكة / write a short message: what your company brings to this partnership", { errors: [{ field: "message", code: "short", min: LIM.message[0] }] });
      textOk("message", msg);
      if (await DB.prepare("SELECT id FROM partner_requests WHERE post_id = ? AND from_member = ?").bind(p.id, m.id).first()) throw err(409, "already_asked", "أرسلت طلباً لهذا الإعلان من قبل / you already asked to join this post");
      if (!(await rateOk(env, "partners|req|" + m.id, REQ_PER_DAY, 86400))) throw err(429, "rate_limited", `الحد ${REQ_PER_DAY} طلبات في اليوم / ${REQ_PER_DAY} requests a day`);
      const id = "pr-" + hex(5), t = now();
      await DB.prepare("INSERT INTO partner_requests (id, post_id, from_member, message, status, created_at) VALUES (?, ?, ?, ?, 'sent', ?) ON CONFLICT DO NOTHING").bind(id, p.id, m.id, msg, t).run();
      await later(ctx, mailMember(env, p.member_id, "req-" + id, "طلب انضمام جديد لإعلان الشراكة", "A new join request for your partnership post",
        `وصل طلب انضمام جديد لإعلانكم «${p.title}».\n\nافتحه من «شراكات صناعية ← إعلاناتي» واقبله أو اعتذر عنه. اسم الشركة يظهر لكم بعد القبول، ثم يعرّفكم فريق المنصة ببعض.`,
        `A new join request reached your post «${p.title}».\n\nOpen it in «Industrial partnerships → My posts» and accept or decline it. The company's name shows once you accept; then the platform team introduces you.`));
      return json(201, { ok: true, request: { id, post_id: p.id, status: "sent", created_at: t } });
    }
    mm = /^\/requests\/(pr-[0-9a-f]{10})$/.exec(path);
    if (mm && M === "POST") {
      const b = await readJson(request, 1024), act = line(b.action, 20);
      const r = await DB.prepare("SELECT r.*, p.member_id AS owner, p.title AS p_title, p.id AS p_id FROM partner_requests r JOIN partner_posts p ON p.id = r.post_id WHERE r.id = ?").bind(mm[1]).first();
      if (!r) throw err(404, "not_found", "الطلب غير موجود / request not found");
      const closed = () => err(409, "state", "هذا الطلب أُغلق / this request is already closed", { status: r.status });
      if (act === "withdraw") {
        if (r.from_member !== m.id) throw err(404, "not_found", "الطلب غير موجود / request not found");
        if (r.status !== "sent") throw closed();
        await DB.prepare("UPDATE partner_requests SET status = 'withdrawn', decided_at = ? WHERE id = ? AND status = 'sent'").bind(now(), r.id).run();
        return json(200, { ok: true, id: r.id, status: "withdrawn" });
      }
      if (act !== "accept" && act !== "decline") throw err(400, "validation", "action: accept | decline | withdraw");
      if (r.owner !== m.id) throw err(404, "not_found", "الطلب غير موجود / request not found");
      if (r.status !== "sent") throw closed();
      const to = act === "accept" ? "accepted" : "declined";
      const u = await DB.prepare("UPDATE partner_requests SET status = ?, decided_at = ? WHERE id = ? AND status = 'sent'").bind(to, now(), r.id).run();
      if (!u.meta || u.meta.changes !== 1) throw closed();
      if (to === "accepted") {
        const [own, asker] = [await memberRow(env, r.owner), await memberRow(env, r.from_member)];
        const nm = x => `${(x && (x.company || x.name)) || "—"} <${(x && x.email) || "—"}>`;
        await later(ctx, Promise.all([
          mailMember(env, r.from_member, "acc-" + r.id, "صاحب إعلان الشراكة وافق على طلبك", "The partnership poster accepted your request",
            `وافق صاحب الإعلان «${r.p_title}» على طلب انضمامكم.\n\nسيتواصل فريق المنصة معكم ومعه ليعرّفكم ببعض.`, `The poster of «${r.p_title}» accepted your join request.\n\nThe platform team will contact you both to introduce you.`),
          mailTeam(env, "intro-" + r.id, `عرّف شريكين ببعض ${r.id}`, `introduce two partners ${r.id}`,
            `وافق صاحب الإعلان «${r.p_title}» (${r.p_id}) على طلب انضمام. عرّف الطرفين ببعض:\n\nصاحب الإعلان: ${nm(own)}\nصاحب الطلب: ${nm(asker)}\nرسالة الطلب: ${r.message}`,
            `The poster of «${r.p_title}» (${r.p_id}) accepted a join request. Introduce them:\n\nPoster: ${nm(own)}\nRequester: ${nm(asker)}\nRequest message: ${r.message}`),
        ]));
      } else await later(ctx, mailMember(env, r.from_member, "dec-" + r.id, "صاحب إعلان الشراكة اعتذر عن طلبك", "The partnership poster declined your request",
        `اعتذر صاحب الإعلان «${r.p_title}» عن طلب انضمامكم.\n\nفي «شراكات صناعية» إعلانات أخرى قد تناسبكم.`, `The poster of «${r.p_title}» declined your join request.\n\n«Industrial partnerships» has other posts that may suit you.`));
      return json(200, { ok: true, id: r.id, status: to });
    }
    throw err(404, "not_found", "غير موجود / not found");
  } catch (e) { return errOut(e, "partners"); }
}

/* ---------- the owner's /admin (functions/_lib/admin.js: the admin session is already checked there) ---------- */
const STATUSES = ["pending", "live", "rejected", "closed"];
/* GET /partners?status= → {available, on, items} (the team sees the poster's company and e-mail; the board never does) */
export async function listPartners(env, url) {
  if (!(await storeOn(env))) return { ok: true, available: false, on: false, items: [] };
  const st = line(url.searchParams.get("status"), 20), args = [];
  let where = "p.status != 'deleted'";
  if (STATUSES.includes(st)) { where += " AND p.status = ?"; args.push(st); }
  const rows = (await env.DB.prepare(`SELECT p.*, m.company AS m_company, m.email AS m_email, m.plan AS m_plan,
      (SELECT COUNT(*) FROM partner_requests r WHERE r.post_id = p.id) AS n_req, (SELECT COUNT(*) FROM partner_requests r WHERE r.post_id = p.id AND r.status = 'accepted') AS n_acc
      FROM partner_posts p LEFT JOIN members m ON m.id = p.member_id WHERE ${where} ORDER BY CASE p.status WHEN 'pending' THEN 0 ELSE 1 END, p.created_at DESC LIMIT 200`).bind(...args).all()).results || [];
  const t = now(), counts = {};
  for (const r of ((await env.DB.prepare("SELECT status, COUNT(*) AS n FROM partner_posts WHERE status != 'deleted' GROUP BY status").all()).results || [])) counts[r.status] = Number(r.n) || 0;
  return { ok: true, available: true, on: await switchOn(env), counts, kinds: KIND_NAME, sectors: COUNTRY.sectors, regions: COUNTRY.regions,
    items: rows.map(r => ({ ...boardOut(r), status: r.status, expired: r.status === "live" && String(r.expires_at) <= t, review_note: r.review_note, reviewed_by: r.reviewed_by, reviewed_at: r.reviewed_at || "",
      member: { id: r.member_id, company: r.m_company || "", email: r.m_email || "", plan: r.m_plan || "" }, requests: Number(r.n_req) || 0, accepted: Number(r.n_acc) || 0 })) };
}
/* POST /partners/<id> {status: live | rejected | closed, note} — a rejection states its reason (the member sees it) */
export async function reviewPartner(env, adm, id, b, ctx) {
  const status = line(b.status, 20), note = line(b.note, LIM.note);
  if (!["live", "rejected", "closed"].includes(status)) throw err(400, "validation", "status: live | rejected | closed", { errors: [{ field: "status", code: "invalid" }] });
  if (status === "rejected" && note.length < 5) throw err(400, "validation", "اكتب سبب الرفض (يراه العضو) / write why it is rejected (the member sees it)", { errors: [{ field: "note", code: "required", min: 5 }] });
  if (!(await storeOn(env))) throw err(503, "partners_off", "schema/partners.sql is not applied yet");
  if (!ID_RX.test(String(id))) throw err(404, "not_found", "الإعلان غير موجود / post not found");
  const p = await env.DB.prepare("SELECT * FROM partner_posts WHERE id = ?").bind(id).first();
  if (!p || p.status === "deleted") throw err(404, "not_found", "الإعلان غير موجود / post not found");
  if (p.status === status) return { ok: true, unchanged: true, id, status };
  if (status === "live" && String(p.expires_at) <= now()) throw err(409, "expired", "انتهى موعد هذا الإعلان / this post has expired");
  const t = now();
  await env.DB.prepare("UPDATE partner_posts SET status = ?, review_note = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?").bind(status, note, adm.actor, t, t, id).run();
  await adm.audit(env, adm.actor, "partner_review", id, { status: p.status }, { status, ...(note ? { note } : {}) }, adm.ih);
  if (status === "live") await later(ctx, mailMember(env, p.member_id, "live-" + id, "نُشر إعلان الشراكة الخاص بكم", "Your partnership post is live",
    `نُشر إعلانكم «${p.title}» في «شراكات صناعية». تصلكم رسالة عند كل طلب انضمام.`, `Your post «${p.title}» is live in «Industrial partnerships». You get an e-mail with every join request.`));
  if (status === "rejected") await later(ctx, mailMember(env, p.member_id, "rej-" + id, "لم يُنشر إعلان الشراكة الخاص بكم", "Your partnership post was not published",
    `لم يُنشر إعلانكم «${p.title}».\n\nالسبب: ${note}`, `Your post «${p.title}» was not published.\n\nReason: ${note}`));
  return { ok: true, id, status };
}
/* POST /partners/switch {on: true|false} — the owner's switch, audited */
export async function setSwitch(env, adm, b) {
  if (!(await storeOn(env))) throw err(503, "partners_off", "schema/partners.sql is not applied yet");
  const on = b.on === true || b.on === "1" || b.on === 1, before = await switchOn(env);
  await env.DB.prepare("INSERT INTO partner_settings (k, v, updated_at, updated_by) VALUES ('on', ?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at, updated_by = excluded.updated_by").bind(on ? "1" : "0", now(), adm.actor).run();
  if (before !== on) await adm.audit(env, adm.actor, on ? "partners_on" : "partners_off", "partners", { on: before }, { on }, adm.ih);
  return { ok: true, on };
}
/* the router of the admin side (functions/_lib/admin.js): p = the path after /api/me/admin, b = the JSON body of a POST; null when the path
   is not ours. adm = {actor (the admin's e-mail), ih (his network's keyed hash), audit (admin.js audit)} */
export async function partnersAdmin(env, adm, method, p, url, b) {
  if (method === "GET" && p === "/partners") return listPartners(env, url);
  if (method !== "POST") return null;
  if (p === "/partners/switch") return setSwitch(env, adm, b || {});
  const m = /^\/partners\/(pp-[0-9a-f]{10})$/.exec(p);
  if (m) return reviewPartner(env, adm, m[1], b || {});
  return null;
}
