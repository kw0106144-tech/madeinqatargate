/* Member accounts of Made in Qatar Gate: sign-in with a one-time 6-digit code by e-mail (no passwords), sessions, the member.
   Ported from Made in Egypt Gate's worker/src/auth.js with the same security properties.

   Endpoints (functions/api/auth/[[path]].js, functions/api/me/[[path]].js; JSON, Cache-Control: no-store):
     POST /api/auth/request {email, lang}  → {ok:true}           the same answer whether or not the address has an account
     POST /api/auth/verify  {email, code}  → {token, member, expires_at}
     POST /api/auth/logout  (Bearer)       → {ok:true}           revokes this session
     GET  /api/auth/health                 → {ok, db, auth, mail} (booleans only)
     GET  /api/me           (Bearer)       → {member}
     POST /api/me           (Bearer) {name?, company?, phone?} → {member}   the member's own details
   Errors: {error: "عربي / English", code}. 503 db_off (no D1 binding DB), 503 auth_off (no AUTH_SECRET), 503 mail_off (no
   RESEND_API_KEY, /request only), 400 invalid_email / invalid_code / bad_json, 401 invalid_code {attempts_left} / unauthorized,
   403 origin, 413 too_large, 429 rate_limited / locked / too_many_attempts, 502 send_failed.

   Codes: HMAC-SHA-256 (AUTH_SECRET) of the code bound to the EXACT address it was mailed to; 10 minutes; only the newest code of an
   address works; every attempt is counted atomically BEFORE the compare; 5 wrong attempts burn the code; 15 attempts for one address
   in a day lock it until the next day. Requests: 5 codes / address / hour, 10 / day, 20 / network / hour, 300 / hour in all;
   verify: 30 attempts / network / 10 minutes. Rate-limit keys are keyed hashes (no address, no IP is stored in auth_rl; a network
   is an IPv4 address or an IPv6 /64). Compares of hashes and signatures are constant-time. Nothing here logs an address or a code.
   Accounts (owner 2026-12-04: «مفيش حساب من غير دفع»): only a paid member (activatePlan below, after a paid invoice or the owner's audited
   manual activation) or a staff mailbox gets a session; everyone else gets 403 not_registered at /verify, after a correct code (see mayEnter).
   /request sends the code to any address and answers the same, so it tells nobody whether an address is a member.
   Token: v2.<b64url(member id)>.<session id (32 hex)>.<exp (unix s)>.<HMAC(AUTH_SECRET, v2|id|sid|exp)>, 30 days; the session table
   holds only SHA-256 of the session id, so a database copy opens no session; logout revokes it.

   ---- activatePlan (for the payment module) ----
     import { activatePlan } from "../_lib/auth.js";
     const r = await activatePlan(env, email, plan, untilIso);
       email:    the payer's address (any case; stored lower-case)
       plan:     "profile" | "basic" | "premium" | "partner" | "strategic" ("visitor" ends a plan)
       untilIso: the end of the paid period, an ISO 8601 date / time in the future (e.g. "2027-11-26T00:00:00.000Z")
     → {ok:true, created, member}  (member = memberOut: id, email, name, company, phone, plan, plan_until, …)
     → {ok:false, code}            code = db_off | invalid_email | invalid_plan | invalid_until   (it never throws)
     It creates the member row when the address has none (the payer then signs in with an e-mail code to that address and finds the
     plan), else sets plan + plan_until on the existing row exactly as given: the caller computes renewals / upgrades. Idempotent. */
import { mailOn, sendMail, bilingual } from "./mail.js";

export const PLANS = Object.freeze(["visitor", "profile", "basic", "premium", "partner", "strategic"]);
const CODE_MIN = 10, MAX_ATTEMPTS = 5, TOKEN_DAYS = 30;
const CODES_PER_EMAIL_HOUR = 5, CODES_PER_EMAIL_DAY = 10, CODES_PER_IP_HOUR = 20, CODES_GLOBAL_HOUR = 300;
const VERIFY_PER_IP_10MIN = 30, ATTEMPTS_PER_EMAIL_DAY = 15;
const SITE_NAME_AR = "منصة صنع في قطر", SITE_NAME_EN = "Made in Qatar Gate";

/* ---------- small helpers ---------- */
const enc = new TextEncoder();
const H = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: H });
export const err = (status, code, error, extra) => json({ error: error || code, code, ...(extra || {}) }, status);
export const now = () => new Date().toISOString();
const iso = ms => new Date(ms).toISOString();
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");
const b64url = bytes => { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const unb64url = s => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s); return Uint8Array.from(b, c => c.charCodeAt(0)); };
export const sha256 = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
export async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data))));
}
/* constant-time for equal lengths (the length itself is no secret: hashes and signatures have a fixed length) */
export function safeEq(a, b) { a = String(a); b = String(b); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; }
const scalar = v => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
/* one line of plain text: no control characters, collapsed spaces, at most max characters */
export const line = (v, max) => scalar(v).replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, max);
const EMAIL_RE = /^[^\s@<>()",;:\\[\]]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,62}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,62}[A-Za-z0-9])?)+$/;
export const isEmail = e => typeof e === "string" && e.length <= 254 && EMAIL_RE.test(e);
export const secretOf = env => String((env && env.AUTH_SECRET) || "").trim();
/* rate-limit identity of an address: lower case, no +tag, Gmail without dots (never an identity for ownership: that is the exact address) */
export function emailKey(e) {
  const s = String(e || "").toLowerCase(), at = s.lastIndexOf("@"); if (at < 1) return s;
  let local = s.slice(0, at).split("+")[0], dom = s.slice(at + 1);
  if (dom === "googlemail.com") dom = "gmail.com";
  if (dom === "gmail.com") local = local.replace(/\./g, "");
  return local + "@" + dom;
}
/* the network a request comes from: an IPv4 address, or the /64 of an IPv6 address (one subscriber line gets a whole /64) */
export function ipNet(raw) {
  let ip = String(raw || "").split(",")[0].trim().toLowerCase().replace(/^\[|\](:\d+)?$/g, "").replace(/%.*$/, "");
  const v4 = ip.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4 && (!ip.includes(":") || /^(0{0,4}:){0,5}(::)?ffff:/.test(ip) || ip.startsWith("::"))) return v4[1];
  if (!ip.includes(":")) return ip;
  const [h, t] = ip.split("::"), hs = h ? h.split(":") : [], ts = t ? t.split(":") : [];
  const g = t !== undefined ? [...hs, ...Array(Math.max(0, 8 - hs.length - ts.length)).fill("0"), ...ts] : hs;
  return g.slice(0, 4).map(x => (x || "0").replace(/^0+(?=.)/, "")).join(":") + "::/64";
}
const ipHash = async (req, env) => (await sha256(secretOf(env) + "|ip|" + ipNet(req.headers.get("CF-Connecting-IP") || ""))).slice(0, 32);
const rlKey = async (env, kind, id) => kind + "|" + (await sha256(secretOf(env) + "|rl|" + kind + "|" + id)).slice(0, 32);

async function readJson(req, max = 8192) {
  const t = await req.text();
  if (t.length > max) return { tooLarge: true };
  if (!t) return {};
  try { const o = JSON.parse(t); return o && typeof o === "object" && !Array.isArray(o) ? o : { bad: true }; } catch (e) { return { bad: true }; }
}
const bodyErr = b => (b.tooLarge ? err(413, "too_large", "الطلب كبير جداً / request too large") : b.bad ? err(400, "bad_json", "صيغة الطلب غير صحيحة / bad json") : null);

/* fixed-window counter in D1 (one statement); true while this call is within the limit */
async function rateOk(env, key, limit, windowSec, nowMs = Date.now()) {
  const win = Math.floor(nowMs / 1000 / windowSec);
  const n = await env.DB.prepare("INSERT INTO auth_rl (k, n, exp) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n").bind(key + "|" + win, iso((win + 1) * windowSec * 1000)).first("n");
  return (n || 0) <= limit;
}
/* now and then: old counters and codes go (a day after they ended) */
async function sweep(env) {
  if (Math.random() > 0.02) return;
  const old = iso(Date.now() - 86400000);
  try { await env.DB.batch([env.DB.prepare("DELETE FROM auth_rl WHERE exp < ?").bind(old), env.DB.prepare("DELETE FROM auth_codes WHERE expires_at < ?").bind(old)]); } catch (e) { /* best effort */ }
}

/* ---------- members ---------- */
const PLAN_LV = { visitor: 0, profile: 1, basic: 2, premium: 3, partner: 4, strategic: 5 };
export function effPlan(m, nowIso = now()) {
  if (!m) return "visitor";
  const p = PLAN_LV[m.plan] !== undefined ? m.plan : "visitor";
  if (p !== "visitor" && m.plan_until && String(m.plan_until) < nowIso) return "visitor";
  return p;
}
/* what the member sees of his own row (never sent to anybody else) */
export function memberOut(m) {
  const plan = effPlan(m);
  return { id: m.id, email: m.email, name: m.name || "", company: m.company || "", phone: m.phone || "", plan, plan_saved: m.plan || "visitor",
    plan_until: m.plan_until || "", role: plan === "visitor" ? "visitor" : "member", created_at: m.created_at || "", last_login: m.last_login || "" };
}
const byEmail = (env, email) => env.DB.prepare("SELECT * FROM members WHERE email = ?").bind(email).first();
const byId = (env, id) => env.DB.prepare("SELECT * FROM members WHERE id = ?").bind(id).first();
async function ensureMember(env, email, t = now()) {
  await env.DB.prepare("INSERT INTO members (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING").bind("u" + hex(8), email, t).run();
  return byEmail(env, email);
}

/* the payment module's entry point: see the header */
export async function activatePlan(env, email, plan, untilIso) {
  if (!env || !env.DB) return { ok: false, code: "db_off" };
  const e = line(email, 254).toLowerCase();
  if (!isEmail(e)) return { ok: false, code: "invalid_email" };
  const p = String(plan || "").toLowerCase().trim();
  if (PLAN_LV[p] === undefined) return { ok: false, code: "invalid_plan" };
  let until = "";
  if (p !== "visitor") {
    const ms = Date.parse(String(untilIso || ""));
    if (!Number.isFinite(ms) || ms <= Date.now()) return { ok: false, code: "invalid_until" };
    until = iso(ms);
  }
  const before = await byEmail(env, e);
  const m = before || (await ensureMember(env, e));
  await env.DB.prepare("UPDATE members SET plan = ?, plan_until = ? WHERE id = ?").bind(p, until, m.id).run();
  return { ok: true, created: !before, member: memberOut(await byId(env, m.id)) };
}

/* ---------- sessions ---------- */
async function signSession(secret, memberId, sid, exp) {
  return ["v2", b64url(enc.encode(memberId)), sid, exp, await hmac(secret, `v2|${memberId}|${sid}|${exp}`)].join(".");
}
async function parseToken(env, token) {
  const p = String(token || "").split("."), secret = secretOf(env);
  if (p.length !== 5 || p[0] !== "v2" || !secret || !/^[a-f0-9]{32}$/.test(p[2]) || !/^\d{9,11}$/.test(p[3])) return null;
  let memberId; try { memberId = new TextDecoder().decode(unb64url(p[1])); } catch (e) { return null; }
  const exp = +p[3];
  if (!safeEq(await hmac(secret, `v2|${memberId}|${p[2]}|${exp}`), p[4])) return null;
  if (exp < Math.floor(Date.now() / 1000)) return null;
  return { memberId, sid: p[2], exp };
}
export const bearer = req => { const m = (req.headers.get("Authorization") || "").match(/^Bearer\s+(\S{1,600})$/i); return m ? m[1] : ""; };
/* → the signed-in member row (with _sid_hash) or null: a bad / expired / revoked token, or a removed member */
export async function authMember(req, env, token) {
  if (!env || !env.DB || !secretOf(env)) return null;
  const t = await parseToken(env, token || bearer(req));
  if (!t) return null;
  const sh = await sha256(t.sid);
  const s = await env.DB.prepare("SELECT * FROM auth_sessions WHERE sid_hash = ?").bind(sh).first();
  if (!s || s.member_id !== t.memberId || s.revoked_at || s.expires_at < now()) return null;
  const m = await byId(env, t.memberId);
  if (!m) return null;
  if (!(await mayEnter(env, m.email))) return null; // a session of somebody who is no longer allowed (unpaid, paused) ends here
  const hourAgo = iso(Date.now() - 3600000);
  if (!s.last_seen_at || s.last_seen_at < hourAgo) await env.DB.prepare("UPDATE auth_sessions SET last_seen_at = ? WHERE sid_hash = ?").bind(now(), sh).run();
  m._sid_hash = sh;
  return m;
}
async function issueSession(env, m) {
  const sid = hex(16), exp = Math.floor(Date.now() / 1000) + TOKEN_DAYS * 86400;
  await env.DB.prepare("INSERT INTO auth_sessions (sid_hash, member_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(await sha256(sid), m.id, now(), iso(exp * 1000)).run();
  return { token: await signSession(secretOf(env), m.id, sid, exp), expires_at: iso(exp * 1000), member: memberOut(m) };
}

/* a sliding session for the owner's /admin (functions/_lib/admin.js whoami): when the signed-in session has fewer than `minDays` left, a
   fresh 30-day session is issued (the page stores it in place of the old one); the old one runs out on its own date */
export async function renewSession(env, m, minDays = 20) {
  if (!m || !m._sid_hash) return null;
  const s = await env.DB.prepare("SELECT expires_at FROM auth_sessions WHERE sid_hash = ?").bind(m._sid_hash).first("expires_at");
  if (s && Date.parse(s) - Date.now() > minDays * 86400000) return null;
  const r = await issueSession(env, m);
  return { token: r.token, expires_at: r.expires_at };
}
/* ---------- the code ---------- */
const codeHash = (env, email, code) => hmac(secretOf(env), "code|" + email + "|" + code); // email = the exact address it was sent to
function sixDigits() {
  const lim = 4294000000; // 4,294,000,000 = 4294 × 10^6: no modulo bias
  let a; do { a = crypto.getRandomValues(new Uint32Array(1))[0]; } while (a >= lim);
  return String(a % 1000000).padStart(6, "0");
}
const asciiDigits = s => String(s).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776));

function codeMail(lang, code) {
  return {
    subject: lang === "en" ? `Your sign-in code: ${code}` : `رمز الدخول: ${code}`,
    ...bilingual({
      lang, code,
      ar: `رمز الدخول إلى ${SITE_NAME_AR}:\n\n${code}\n\nالرمز صالح لمدة ${CODE_MIN} دقائق ويُستخدم مرة واحدة فقط. إذا لم تطلب هذا الرمز فتجاهل الرسالة؛ لا يستطيع أحد الدخول إلى حسابك بدونه.`,
      en: `Your ${SITE_NAME_EN} sign-in code:\n\n${code}\n\nIt is valid for ${CODE_MIN} minutes and works once. If you did not ask for it, ignore this e-mail — nobody can sign in to your account without it.`,
      footAr: `${SITE_NAME_AR} · وصلتك هذه الرسالة لأن عنوان بريدك أُدخل في شاشة الدخول.`,
      footEn: `${SITE_NAME_EN} · You received this because your address was entered on the sign-in screen.`,
    }),
  };
}

/* an error for the log: its name and message with any address, long number or token taken out (no PII in logs) */
const logErr = e => [e && e.name, String((e && e.message) || "").replace(/[^\s@]+@[^\s@]+/g, "<email>").replace(/v2\.[\w.-]+/g, "<token>").replace(/\d{4,}/g, "<n>").slice(0, 160)].join(" ");

/* ---------- handlers ---------- */
function sameOrigin(req) {
  const o = req.headers.get("Origin");
  if (!o) return true;
  try { return o === new URL(req.url).origin; } catch (e) { return false; }
}
export async function handleAuth(req, env) {
  env = env || {};
  const path = new URL(req.url).pathname.replace(/^\/api\/auth/, "").replace(/\/+$/, "") || "/";
  try {
    if (path === "/health" || path === "/") return json({ ok: !!(env.DB && secretOf(env) && mailOn(env)), db: !!env.DB, auth: !!secretOf(env), mail: mailOn(env) });
    if (req.method !== "POST") return err(405, "method", "POST فقط / POST only");
    if (!sameOrigin(req)) return err(403, "origin", "غير مسموح / forbidden");
    if (!env.DB) return err(503, "db_off", "الدخول غير متاح بعد / sign-in is not available yet");
    if (!secretOf(env)) return err(503, "auth_off", "الدخول غير متاح بعد / sign-in is not available yet");
    if (path === "/request") return await requestCode(req, env);
    if (path === "/verify") return await verify(req, env);
    if (path === "/logout") return await logout(req, env);
    return err(404, "not_found", "غير موجود / not found");
  } catch (e) {
    console.error("auth error", logErr(e));
    return err(500, "server", "حدث خطأ، حاول مرة أخرى / server error");
  }
}

/* the owner's / team's mailboxes that open /admin (functions/_lib/admin.js): the Pages variable ADMIN_EMAILS (comma separated), else the
   platform's own inbox TEAM_EMAIL (default below). They sign in with the same e-mail code; nobody else is an admin. */
export const ADMIN_DEFAULT = "info@madeinqatar.qa";
export function adminEmails(env) {
  const raw = String((env && (env.ADMIN_EMAILS || env.TEAM_EMAIL)) || ADMIN_DEFAULT);
  return raw.split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(isEmail);
}
export const isAdminEmail = (env, email) => adminEmails(env).includes(String(email || "").toLowerCase());
/* a member the owner paused from /admin (member_admin.paused = 1): no sign-in until he is resumed */
export async function isPaused(env, memberId) {
  try { return !!(await env.DB.prepare("SELECT paused FROM member_admin WHERE member_id = ?").bind(memberId).first("paused")); } catch (e) { return false; }
}
/* Who may sign in (owner 2026-12-04: «مفيش حساب من غير دفع»). The directory's companies (imported profiles and products) are DATA, not
   clients: an account opens only after payment, with exactly the rights of the paid plan. Allowed:
     - the owner's / team's mailboxes (adminEmails above);
     - a member whose plan a paid invoice activated (functions/_lib/pay-activate.js), or the owner by hand from /admin (audited) — also
       once the plan has ended (plan_until past), so he can sign in and renew (his dashboard says «انتهى»; effPlan() gives him nothing);
   and nobody else: a registration request alone (inquiries kind 'signup', invoice not paid) opens nothing, and a row the owner added
   without a plan opens nothing. A paused member never. /request answers the same for every address (the code is sent to any address,
   so it tells nobody who is a member); the refusal comes only at /verify, after a correct code, so only the mailbox's owner learns it. */
/* → "ok" | "paused" | "none" */
export async function entryOf(env, email) {
  if (isAdminEmail(env, email)) return "ok";
  try {
    const p = await env.DB.prepare("SELECT a.paused FROM member_admin a JOIN members m ON m.id = a.member_id WHERE m.email = ?").bind(email).first();
    if (p && p.paused) return "paused";
  } catch (e) { /* no member_admin table yet */ }
  try {
    const m = await env.DB.prepare("SELECT plan FROM members WHERE email = ?").bind(email).first();
    if (m && m.plan && m.plan !== "visitor") return "ok";   // paid (in force or ended: he renews); the owner's manual plan included
  } catch (e) { /* no members table yet */ }
  return "none";
}
export const mayEnter = async (env, email) => (await entryOf(env, email)) === "ok";
export const NOT_MEMBER_MSG = "هذا البريد ليس عضواً في المنصة بعد. سجّل شركتك واختر باقتك وادفع الرسوم، ويُفتح حسابك بعد تأكيد الدفع (إن كنت دفعت بالفعل فسيُفتح فور تأكيد الفريق لوصول المبلغ، ويصلك بريد بذلك). / This e-mail is not a member yet: register your company, choose a package and pay; your account opens after payment (if you have already paid, it opens as soon as the team confirms the amount, and you receive an e-mail).";
const NOT_REG = () => err(403, "not_registered", NOT_MEMBER_MSG, { register_url: "/register.html" });
const PAUSED = () => err(403, "paused", "هذا الحساب موقوف مؤقتاً من إدارة المنصة. تواصل مع فريق المنصة. / This account is paused by the platform's management. Please contact the platform team.");

async function requestCode(req, env) {
  const b = await readJson(req); const be = bodyErr(b); if (be) return be;
  if (!mailOn(env)) return err(503, "mail_off", "الدخول يُفتح قريباً جداً / sign-in opens very soon");
  const email = line(b.email, 254).toLowerCase(), lang = String(b.lang || "").startsWith("en") ? "en" : "ar";
  if (!isEmail(email)) return err(400, "invalid_email", "اكتب بريداً إلكترونياً صحيحاً / valid e-mail required");
  await sweep(env);
  const key = emailKey(email), ih = await ipHash(req, env);

  if (!(await rateOk(env, await rlKey(env, "ip", ih), CODES_PER_IP_HOUR, 3600))
    || !(await rateOk(env, await rlKey(env, "em", key), CODES_PER_EMAIL_HOUR, 3600))
    || !(await rateOk(env, await rlKey(env, "emd", key), CODES_PER_EMAIL_DAY, 86400))) return err(429, "rate_limited", "محاولات كثيرة، حاول لاحقاً / too many codes, try again later");
  // one budget of code e-mails per hour for the whole site (protects the Resend quota and the sender's reputation)
  if (!(await rateOk(env, "global", Math.max(10, parseInt(env.AUTH_CODES_PER_HOUR, 10) || CODES_GLOBAL_HOUR), 3600))) return err(429, "rate_limited", "طلبات كثيرة الآن، حاول بعد دقائق / too many sign-in requests right now, try again in a few minutes");
  /* no membership check here (owner 2026-12-04): the same answer for every address; /verify refuses a non-member after a correct code */
  const code = sixDigits(), t = Date.now();
  await env.DB.prepare("UPDATE auth_codes SET used_at = ? WHERE email = ? AND used_at = ''").bind(iso(t), email).run(); // only the newest code works
  const ins = await env.DB.prepare("INSERT INTO auth_codes (email, code_hash, ip_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)").bind(email, await codeHash(env, email, code), ih, iso(t), iso(t + CODE_MIN * 60000)).run();
  const r = await sendMail(env, { id: "code-" + hex(12), to: email, ...codeMail(lang, code) });
  if (!r.sent) {
    const id = ins && ins.meta && ins.meta.last_row_id;
    if (id) await env.DB.prepare("UPDATE auth_codes SET used_at = ? WHERE id = ? AND used_at = ''").bind(now(), id).run(); // a code nobody received never works
    return err(502, "send_failed", "تعذّر إرسال الرمز، حاول مرة أخرى / could not send the code, try again");
  }
  return json({ ok: true });
}

async function verify(req, env) {
  const b = await readJson(req); const be = bodyErr(b); if (be) return be;
  const email = line(b.email, 254).toLowerCase(), code = asciiDigits(line(b.code, 20)).replace(/[\s-]/g, "");
  if (!isEmail(email)) return err(400, "invalid_email", "اكتب بريداً إلكترونياً صحيحاً / valid e-mail required");
  if (!/^\d{6}$/.test(code)) return err(400, "invalid_code", "الرمز 6 أرقام / 6-digit code required");
  if (!(await rateOk(env, await rlKey(env, "v", await ipHash(req, env)), VERIFY_PER_IP_10MIN, 600))) return err(429, "rate_limited", "محاولات كثيرة، حاول لاحقاً / too many attempts, try again later");
  const t = now();
  const row = await env.DB.prepare("SELECT * FROM auth_codes WHERE email = ? AND used_at = '' ORDER BY id DESC LIMIT 1").bind(email).first();
  if (!row || row.expires_at < t) return err(401, "invalid_code", "الرمز غير صحيح أو انتهت صلاحيته / invalid or expired code");
  // every attempt counts BEFORE the compare, atomically: parallel guesses can never all be checked against one code
  if (!(await rateOk(env, await rlKey(env, "vf", emailKey(email)), ATTEMPTS_PER_EMAIL_DAY, 86400))) return err(429, "locked", "محاولات خاطئة كثيرة لهذا البريد اليوم، حاول غداً / too many wrong codes for this address today, try again tomorrow");
  const claim = await env.DB.prepare("UPDATE auth_codes SET attempts = attempts + 1 WHERE id = ? AND used_at = '' AND attempts < ?").bind(row.id, MAX_ATTEMPTS).run();
  if (!claim.meta || claim.meta.changes !== 1) {
    await env.DB.prepare("UPDATE auth_codes SET used_at = ? WHERE id = ? AND used_at = ''").bind(t, row.id).run();
    return err(429, "too_many_attempts", "محاولات كثيرة، اطلب رمزاً جديداً / too many attempts, request a new code");
  }
  if (!safeEq(await codeHash(env, row.email, code), row.code_hash)) {
    const n = (await env.DB.prepare("SELECT attempts FROM auth_codes WHERE id = ?").bind(row.id).first("attempts")) || MAX_ATTEMPTS;
    if (n >= MAX_ATTEMPTS) await env.DB.prepare("UPDATE auth_codes SET used_at = ? WHERE id = ? AND used_at = ''").bind(t, row.id).run(); // burnt
    return err(401, "invalid_code", "الرمز غير صحيح أو انتهت صلاحيته / invalid or expired code", { attempts_left: Math.max(0, MAX_ATTEMPTS - n) });
  }
  const used = await env.DB.prepare("UPDATE auth_codes SET used_at = ? WHERE id = ? AND used_at = ''").bind(t, row.id).run();
  if (!used.meta || used.meta.changes !== 1) return err(401, "invalid_code", "الرمز غير صحيح أو انتهت صلاحيته / invalid or expired code");
  // only a paying member (or staff) gets a session: «مفيش حساب من غير دفع»; the row is reused (a plan the payment module activated)
  const may = await entryOf(env, row.email);
  if (may !== "ok") return may === "paused" ? PAUSED() : NOT_REG();
  const m = await ensureMember(env, row.email, t);
  await env.DB.prepare("UPDATE members SET last_login = ? WHERE id = ?").bind(t, m.id).run();
  return json(await issueSession(env, await byId(env, m.id)));
}

async function logout(req, env) {
  const m = await authMember(req, env);
  if (m) await env.DB.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE sid_hash = ? AND revoked_at = ''").bind(now(), m._sid_hash).run();
  return json({ ok: true });
}

/* ---------- /api/me ---------- */
const PHONE_RE = /^\+?[0-9][0-9 ()-]{5,22}$/;
export async function handleMe(req, env) {
  env = env || {};
  const path = new URL(req.url).pathname.replace(/^\/api\/me/, "").replace(/\/+$/, "") || "/";
  try {
    if (path !== "/") return err(404, "not_found", "غير موجود / not found");
    if (req.method !== "GET" && req.method !== "POST" && req.method !== "PATCH") return err(405, "method", "GET / POST only");
    if (req.method !== "GET" && !sameOrigin(req)) return err(403, "origin", "غير مسموح / forbidden");
    if (!env.DB) return err(503, "db_off", "الحسابات غير متاحة بعد / accounts are not available yet");
    if (!secretOf(env)) return err(503, "auth_off", "الحسابات غير متاحة بعد / accounts are not available yet");
    const m = await authMember(req, env);
    if (!m) return err(401, "unauthorized", "سجّل الدخول أولاً / sign in first");
    if (req.method === "GET") return json({ member: memberOut(m) });
    const b = await readJson(req, 4096); const be = bodyErr(b); if (be) return be;
    const set = {};
    if ("name" in b) set.name = line(b.name, 120);
    if ("company" in b) set.company = line(b.company, 160);
    if ("phone" in b) {
      const p = asciiDigits(line(b.phone, 30));
      if (p && !PHONE_RE.test(p)) return err(400, "invalid_phone", "رقم الهاتف غير صحيح / invalid phone number");
      set.phone = p;
    }
    const keys = Object.keys(set);
    if (keys.length) await env.DB.prepare(`UPDATE members SET ${keys.map(k => k + " = ?").join(", ")} WHERE id = ?`).bind(...keys.map(k => set[k]), m.id).run();
    return json({ member: memberOut(await byId(env, m.id)) });
  } catch (e) {
    console.error("me error", logErr(e));
    return err(500, "server", "حدث خطأ، حاول مرة أخرى / server error");
  }
}
