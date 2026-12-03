/* The platform's mail centre (owner decisions 2026-11-28), shared by the buyer-request routing (rfq-route.js), the 10:00 member report
   (member-daily.js), the owner's daily report (owner-report.js) and the instant alerts:
   - stop links: every e-mail of these kinds carries a one-click stop link (in the text, at the foot of the HTML, and the List-Unsubscribe +
     List-Unsubscribe-Post headers of RFC 8058, so a mail app's own «إلغاء الاشتراك» works too). The link names the kind and the address and
     carries keyHash("mail-stop|kind|address"): nothing else is accepted. An address that stopped a kind never gets that kind again.
       daily    = the 10:00 daily report of a member
       requests = the buyer requests sent to a member
       teaser   = the short notice of a buyer request sent to a directory company that is not registered
     «Withdraw» means only this: no account is closed and nothing is erased.
   - instant alerts to the platform's own inbox (TEAM_EMAIL, default info@madeinqatar.qa): a member stopped the daily e-mails (company,
     e-mail, time), and somebody told an assistant (Maryam, Jassim) that he wanted to register but could not (what he said, the contact he
     gave, time). Recipient addresses are written ONLY into these internal messages and the owner's report, never into a page or a file.
   Nothing here logs an address, a subject or a body. */
import { sendMail, mailOn, esc } from "./mail.js";
import { keyHash, line, lines, ipHash, rateOk } from "./db.js";
import { isEmail, isPhone } from "./inquiries.js";
import { NAMES as N } from "./names.js";

/* the links in every e-mail and report. madeinqatar.qa still answers with a hosting company's default page and a certificate for another
   name (2026-12-03), so the links point at the platform's working address until the owner moves the domain (docs/OWNER-TODO.md);
   then set this back to "https://madeinqatar.qa" (and in jassim-daily.js). The mail domain itself (info@ / reply.) stays madeinqatar.qa. */
export const SITE = "https://madeinqatargate.pages.dev";
export const MAIL_DOMAIN = "madeinqatar.qa";
export const STOP_KINDS = Object.freeze({
  daily: ["التقرير اليومي للأعضاء", "the members' daily report"],
  requests: ["طلبات المشترين المطابقة لنشاطكم", "the buyer requests that match your activity"],
  teaser: ["إشعارات طلبات المشترين من منصة صنع في قطر", "notices of buyer requests from Made in Qatar Gate"],
});
export const teamTo = env => String((env && env.TEAM_EMAIL) || "info@madeinqatar.qa").trim();
export const qaDay = (ms = Date.now()) => new Date(ms + 3 * 3600e3).toISOString().slice(0, 10);
export const qaHour = (ms = Date.now()) => new Date(ms + 3 * 3600e3).getUTCHours();
export const qaTime = (ms = Date.now()) => new Date(ms + 3 * 3600e3).toISOString().slice(0, 16).replace("T", " ") + " (Qatar)";
const nowIso = () => new Date().toISOString();
const noTable = e => /no such table|no such column/i.test(String((e && e.message) || e || ""));

/* ---------- stop links ---------- */
const b64u = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => { try { const b = atob(String(s).replace(/-/g, "+").replace(/_/g, "/")); return new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))); } catch (e) { return ""; } };
export async function stopSig(env, kind, email) { return (await keyHash(env, "mail-stop|" + kind + "|" + String(email).toLowerCase())).slice(0, 24); }
export async function stopUrl(env, kind, email) {
  const e = String(email || "").toLowerCase();
  return `${SITE}/api/mail/stop?t=${kind}&e=${b64u(e)}&k=${await stopSig(env, kind, e)}`;
}
/* the stop link of a message: in its text / HTML foot (mail.js bilingual {stop}) and in the headers a mail app uses for «unsubscribe» */
export async function stopParts(env, kind, email) {
  const url = await stopUrl(env, kind, email), L = STOP_KINDS[kind] || STOP_KINDS.daily;
  return { url, stop: { url, ar: "إيقاف " + L[0], en: "Stop " + L[1] }, headers: { "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } };
}
export async function isStopped(env, email, kind) {
  const r = await env.DB.prepare("SELECT 1 AS x FROM mail_stops WHERE to_email = ? AND kind = ?").bind(String(email).toLowerCase(), kind).first();
  return !!r;
}

function page(status, ar, en) {
  return new Response(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>منصة صنع في قطر · Made in Qatar Gate</title></head><body style="font-family:Tahoma,Arial,sans-serif;max-width:560px;margin:40px auto;padding:0 16px;line-height:1.8;color:#1F2937"><h2 style="color:#5E0F27">${esc(ar)}</h2><p dir="ltr" style="text-align:left">${esc(en)}</p><p><a href="${SITE}/" style="color:#5E0F27">madeinqatar.qa</a></p></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" } });
}

/* GET (the link in the e-mail) or POST (the mail app's one-click, RFC 8058) /api/mail/stop?t=&e=&k= */
export async function mailStop(env, url, nowMs = Date.now()) {
  const kind = String(url.searchParams.get("t") || ""), email = unb64u(url.searchParams.get("e") || "").toLowerCase(), k = String(url.searchParams.get("k") || "");
  if (!STOP_KINDS[kind] || !isEmail(email) || !k || k !== (await stopSig(env, kind, email))) return page(400, "الرابط غير صحيح", "This link is not valid.");
  if (!env.DB) return page(503, "الخدمة غير متاحة مؤقتاً، جرّب بعد قليل", "The service is temporarily unavailable, please try again shortly.");
  const L = STOP_KINDS[kind];
  try {
    const m = await env.DB.prepare("SELECT id, company, name, plan FROM members WHERE email = ?").bind(email).first().catch(() => null);
    const company = line((m && (m.company || m.name)) || (await routeCompany(env, email)), 160);
    const r = await env.DB.prepare("INSERT OR IGNORE INTO mail_stops (to_email, kind, company, stopped_at) VALUES (?, ?, ?, ?)").bind(email, kind, company, new Date(nowMs).toISOString()).run();
    const fresh = !!(r && r.meta && r.meta.changes);
    /* instant alert: a member stopped his e-mails (once per address and kind) */
    if (fresh && m && kind !== "teaser") await alertOwner(env, { kind: "stop", dedupe: "stop|" + kind + "|" + email, nowMs,
      subject: `تنبيه: عضو أوقف ${L[0]} / A member stopped ${L[1]} — ${company || email}`,
      lines: [`الشركة / Company: ${company || "-"}`, `البريد / E-mail: ${email}`, `ما أوقفه / Stopped: ${L[0]} / ${L[1]}`, `الوقت / Time: ${qaTime(nowMs)}`,
        "لم يُغلق أي حساب ولم يُحذف أي بيان؛ الإيقاف لهذا النوع من الرسائل فقط. / No account was closed and nothing was erased: only this kind of e-mail stops."] });
  } catch (e) { if (noTable(e)) return page(503, "الخدمة غير متاحة مؤقتاً، جرّب بعد قليل", "The service is temporarily unavailable, please try again shortly."); throw e; }
  return page(200, "تم الإيقاف ✓ لن تصلك رسائل " + L[0] + " بعد الآن.", "Done: you will not receive " + L[1] + " any more. Your account (if you have one) stays as it is.");
}
async function routeCompany(env, email) {
  try { const r = await env.DB.prepare("SELECT company FROM rfq_routes WHERE to_email = ? AND company != '' LIMIT 1").bind(email).first(); return (r && r.company) || ""; } catch (e) { return ""; }
}

/* ---------- instant alerts to the platform's own inbox ---------- */
export const ALERT_CAP = 60; // alerts of one kind in one Qatar day (a flood never fills the owner's inbox)
export async function alertOwner(env, { kind, dedupe, subject, lines: ls, nowMs = Date.now() }) {
  if (!env || !env.DB) return { sent: false, code: "db_off" };
  const day = qaDay(nowMs), t = new Date(nowMs).toISOString(), key = dedupe ? (await keyHash(env, "alert|" + dedupe)).slice(0, 32) : "";
  try {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM mail_alerts WHERE day = ? AND kind = ?").bind(day, kind).first("n");
    if ((n || 0) >= ALERT_CAP) return { sent: false, code: "alert_cap" };
    const ins = await env.DB.prepare("INSERT OR IGNORE INTO mail_alerts (day, kind, dedupe, summary, status, created_at) VALUES (?, ?, ?, ?, 'claimed', ?)").bind(day, kind, key, line(subject, 300), t).run();
    if (!ins.meta || !ins.meta.changes) return { sent: false, code: "duplicate" };
    const text = (ls || []).join("\n");
    const r = mailOn(env) ? await sendMail(env, { to: teamTo(env), id: "alert-" + kind + "-" + (key || t), subject: line(subject, 200), text,
      html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:14px;line-height:1.8;white-space:pre-wrap">${esc(text)}</div>`, log: { kind: "alert", what: line(subject, 200) } }) : { sent: false, error: "mail_off" };
    await env.DB.prepare("UPDATE mail_alerts SET status = ? WHERE dedupe = ? AND day = ? AND kind = ? AND created_at = ?").bind(r.sent ? "sent" : "failed", key, day, kind, t).run();
    return { sent: !!r.sent, code: r.sent ? "sent" : "send_failed" };
  } catch (e) { if (noTable(e)) return { sent: false, code: "store_off" }; throw e; }
}

/* «حاولت أسجّل وما قدرت»: the words of somebody who wanted to register but could not (Arabic, Gulf / Egyptian forms, English) */
const NEG_AR = "(?:ما|مو|مب|مش|لم|لا|ماني|ما\\s*عرفت|ما\\s*قدرت|مو\\s*قادر|مش\\s*قادر|ما\\s*اقدر|ما\\s*أقدر|عجزت|فشلت|تعذّر|تعذر)";
const REG_AR = "(?:أسجل|اسجل|أسجّل|اسجّل|نسجل|التسجيل|تسجيل|أشترك|اشترك|الاشتراك|أكمل\\s*التسجيل|اكمل\\s*التسجيل|أفتح\\s*حساب|افتح\\s*حساب|إنشاء\\s*حساب|انشاء\\s*حساب)";
export const REGISTER_TROUBLE = [
  new RegExp(NEG_AR + "[\\s\\S]{0,25}" + REG_AR),
  new RegExp("(?:التسجيل|تسجيل|الاشتراك|الفورم|الاستمارة|نموذج\\s*التسجيل|صفحة\\s*التسجيل)[\\s\\S]{0,20}(?:ما|مو|مش|لا|لم)\\s*(?:يشتغل|زبط|ضبط|اشتغل|نجح|اكتمل|يكتمل|يفتح|فتح|انرسل|وصل|يرسل)"),
  new RegExp("(?:مشكل[ةه]|خطأ|غلط|عطل)\\s*(?:في|ب|بال|مع)?\\s*(?:ال)?(?:تسجيل|اشتراك)"),
  /\b(?:can'?t|cannot|could\s*n[o']?t|couldn'?t|unable\s+to|failed\s+to|not\s+able\s+to|didn'?t\s+manage\s+to)\s+(?:\w+\s+){0,3}?(?:register|sign\s*up|subscribe|complete\s+(?:the\s+|my\s+)?registration|create\s+an?\s+account)/i,
  /\bregistration\s+(?:\w+\s+){0,2}?(?:failed|fails|error|problem|issue|not\s+working|doesn'?t\s+work|won'?t\s+(?:work|go\s+through))/i,
];
export const registerTrouble = s => { const t = String(s || "").slice(0, 4000); return REGISTER_TROUBLE.some(rx => rx.test(t)); };

const PERSONA = { maryam: (N.assistant.ar + " / " + N.assistant.en), jassim: (N.advisor.ar + " / " + N.advisor.en), form: "نموذج الموقع / the site's form" };
/* the alert itself: what he said, the contact he gave, the time (one alert per same words and contact in a day) */
export async function registerHelpAlert(env, { what, name, company, email, phone, persona, page: pg, verified, ref }, nowMs = Date.now()) {
  const said = lines(what, 1500), em = isEmail(String(email || "").trim().toLowerCase()) ? String(email).trim().toLowerCase() : "", ph = isPhone(String(phone || "").trim()) ? line(phone, 24) : "";
  const who = line(company, 160) || line(name, 120) || em || ph || "-";
  return alertOwner(env, { kind: "register_help", nowMs, dedupe: "reg|" + qaDay(nowMs) + "|" + (em || ph) + "|" + said.slice(0, 200),
    subject: `تنبيه: عميل أراد التسجيل ولم يستطع / Could not register — ${who}`,
    lines: [`الوقت / Time: ${qaTime(nowMs)}`, `عن طريق / Via: ${PERSONA[persona] || line(persona, 40) || "-"}${verified ? "" : " (غير موثّق / unverified call)"}`,
      `الاسم / Name: ${line(name, 120) || "-"}`, `الشركة / Company: ${line(company, 160) || "-"}`, `البريد / E-mail: ${em || "-"}`, `الهاتف / Phone: ${ph || "-"}`,
      ...(ref ? [`رقم الطلب / Reference: ${line(ref, 40)}`] : []), ...(pg ? [`الصفحة / Page: ${line(pg, 200)}`] : []), "", "ما قاله / What he said:", said || "-",
      "", "تواصلوا معه وساعدوه يكمل التسجيل. / Please contact him and help him finish the registration."] });
}

/* POST /api/assist/register-help — the assistants' tool (Anam SERVER_WEBHOOK «report_register_problem», docs/assist/REGISTER-HELP-TOOL.md):
   {what, name?, company?, email?, phone?, persona?, lang?} → 200 {ok, text} (a tool always gets a sentence it can say).
   Its tool secret (X-Maryam-Tool / X-Jassim-Tool, when the tool carries one) marks the alert verified; without it the call is still
   taken (it can only send the owner a capped, de-duplicated alert) under tighter limits. */
export async function registerHelpTool(env, request, body, toolOk, nowMs = Date.now()) {
  const en = String((body && body.lang) || "").toLowerCase() === "en";
  const say = (ok, ar, e2, extra) => ({ status: 200, body: { ok, text: en ? e2 : ar, ...(extra || {}) } });
  const what = lines((body && (body.what || body.message || body.problem || body.summary)) || "", 1500);
  if (what.length < 3) return say(false, "اكتب في الأداة ما قاله العميل عن المشكلة بالضبط.", "Put what the customer said about the problem in the tool.", { code: "what_required" });
  if (!env.DB) return say(false, "ما قدرت أوصل الرسالة الحين، خذ بريده أو رقمه وقل له إن الفريق يتواصل معه.", "I could not pass it on right now; take his e-mail or number and tell him the team will contact him.", { code: "db_off" });
  const net = await ipHash(request, env).catch(() => "");
  if (!(await rateOk(env, "reghelp|" + (toolOk ? "tool" : "open") + "|" + net, toolOk ? 60 : 8, 3600, nowMs).catch(() => true)))
    return say(false, "وصلت رسائل كثيرة الحين؛ خذ بريده أو رقمه وقل له إن الفريق يتواصل معه.", "Too many messages right now; take his e-mail or number and tell him the team will contact him.", { code: "rate_limited" });
  const persona = ["maryam", "jassim"].includes(String(body.persona || "").toLowerCase()) ? String(body.persona).toLowerCase() : "maryam";
  const r = await registerHelpAlert(env, { what, name: body.name, company: body.company, email: body.email, phone: body.phone, persona, page: body.page, verified: !!toolOk }, nowMs);
  if (r.sent || r.code === "duplicate") return say(true, "وصلت مشكلتك لفريق المنصة الحين، ويتواصلون معك على بياناتك عشان يكملون معك التسجيل.", "Your problem has reached the platform's team now; they will contact you to finish the registration with you.", { code: r.code });
  return say(false, "سجّلت كلامك، بس الإرسال للفريق ما اشتغل الحين؛ تقدر تراسلهم على info@madeinqatar.qa أو الهاتف +974 4402 3000.", "I noted it, but it could not reach the team right now; you can write to info@madeinqatar.qa or call +974 4402 3000.", { code: r.code });
}
