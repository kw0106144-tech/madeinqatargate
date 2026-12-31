/* «تقرير المالك اليومي» — the owner's daily report to the platform's own inbox (TEAM_EMAIL, default info@madeinqatar.qa; owner decision
   2026-11-28), at the end of Qatar day:
   1. what was published that day: the count and the titles per section (tenders, RFQs, projects, news, contract awards, companies,
      products). "Published that day" = in today's data and not in the snapshot the previous report kept (owner_reports.snap: hashed keys
      only); the first report has no snapshot yet, so it lists the items whose own date is today and says so;
   2. every e-mail the platform sent that day (mail_log: the company, the address, what was sent, sent / failed), also as a CSV attachment;
   3. the day's instant alerts (stops, «could not register») and the stops of the day;
   4. the automatic answers to the platform's mailbox that day (inbox-auto.js): how many were answered and why the others were not.
   Internal: recipient addresses appear ONLY here (the owner's own inbox). The report is sent once a Qatar day (claimed in D1 first).
     POST /api/mail/owner-run — public on purpose (.github/workflows/owner-report.yml at 23:40 Qatar); from 23:00 Qatar (a late start until 04:00
     reports the day before), never twice for one day.
   Counts are counted here from the data and the log; nothing is typed in. Never logs an address, a subject or a body. */
import { sendMail, mailOn } from "./mail.js";
import { line } from "./db.js";
import { SITE, qaDay, qaHour, teamTo } from "./mail-center.js";
import { awards } from "./member-daily.js";
import { ordersDayBlock } from "./orders.js";
import { inboxDayBlock } from "./inbox-auto.js";
import { NAMES as N } from "./names.js";
import { closingDay } from "./open.js";

export const OWNER = Object.freeze({ hourQa: 23, titlesPerSection: 60, mailLines: 1500, keepDays: 400 });
const SEC = { tenders: ["المناقصات", "Tenders"], rfqs: ["طلبات عروض الأسعار", "RFQs"], projects: ["المشاريع", "Projects"], news: ["الأخبار", "News"],
  awards: ["ترسيات العقود", "Contract awards"], factories: ["الشركات في الدليل", "Directory companies"], products: ["المنتجات", "Products"] };
const KIND_AR = { rfq_full: "طلب مشترٍ كامل لعضو", rfq_teaser: "دعوة لطلب (الأصناف والكميات + رابط التسجيل)", rfq_reminder: "تذكير بطلب مفتوح (الأصناف والكميات + رابط التسجيل)", rfq_buyer_list: "أقرب الشركات لمشترٍ + رابط المتابعة", rfq_team_list: "متابعة طلب للفريق (من وصله الإشعار)", rfq_reply: "رد عضو على مشترٍ", order_mail: "الطلبيات وأوامر الشراء", member_daily: "التقرير اليومي لعضو",
  jassim_daily: ("تقرير " + N.advisor.ar + " اليومي + PDF"), jassim_mail: ("إيميل " + N.advisor.ar + " نيابة عن عضو"), inquiry: "تأكيد طلب / فاتورة", signin_code: "رمز الدخول", bank_proof: "إيصال تحويل للفريق",
  activation: "تفعيل حساب", transfer_rejected: "تحويل لم يتأكد", guard_alert: "تنبيه حماية الموقع", inbox_reply: "رد تلقائي على بريد المنصة", alert: "تنبيه فوري للمالك", partners: "شراكات صناعية (إشعارات الإعلانات وطلبات الانضمام)", owner_report: "تقرير المالك", other: "أخرى" };

/* the platform's data (the build's index, functions/_gen/maryam-index.js; tests set their own) */
let IDX;
export function setOwnerIndex(idx) { IDX = idx || null; }
async function index(env, origin) {
  if (IDX === undefined) { try { IDX = (await import("../_gen/maryam-index.js")).default || null; } catch (e) { IDX = null; } }
  if (IDX) return IDX;
  if (!env || !env.ASSETS) return {};
  try { const r = await env.ASSETS.fetch(new Request(origin + "/data/maryam-index.json")); return r.ok ? await r.json() : {}; } catch (e) { return {}; }
}
/* FNV-1a: a short hash per item key (the snapshot holds no titles) */
const h32 = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
const dateOf = (s, x) => String((s === "tenders" ? x.published : s === "rfqs" ? x.posted : x.date) || "").slice(0, 10);
export async function published(env, origin) {
  const idx = await index(env, origin), out = {};
  for (const s of ["tenders", "rfqs", "projects", "news", "factories", "products"]) out[s] = (idx[s] || []).map(x => ({ k: h32(s + "|" + (x.id || "") + "|" + (x.title || x.name || "")), t: x.title || x.name || "", d: dateOf(s, x), place: x.place || x.municipality || x.country || "" }));
  out.awards = (await awards(env, origin)).map(a => ({ k: h32("awards|" + a.key), t: a.title, d: a.date, place: a.place }));
  return out;
}

/* what is OPEN on the report's day, by the one rule of functions/_lib/open.js (the closing date strictly after that day: a notice that
   closes that day is closed) — the same count the pages show; a row without a closing date is not counted as open */
export async function openCounts(env, origin, day) {
  const idx = await index(env, origin), n = s => (idx[s] || []).filter(x => { const c = closingDay(x.deadline); return !!c && c > day; }).length;
  return { tenders: n("tenders"), rfqs: n("rfqs") };
}

const csvCell = v => { const s = String(v == null ? "" : v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const b64 = s => { const b = new TextEncoder().encode(s); let x = ""; for (let i = 0; i < b.length; i += 0x8000) x += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(x); };

export async function ownerReport(env, origin, nowMs = Date.now(), forDay) {
  const day = forDay || qaDay(nowMs), DB = env.DB;
  /* 1. published today */
  const pub = await published(env, origin);
  let prev = null; try { prev = await DB.prepare("SELECT day, snap FROM owner_reports WHERE day < ? AND snap != '' ORDER BY day DESC LIMIT 1").bind(day).first(); } catch (e) { prev = null; }
  const old = prev ? new Set(String(prev.snap).split(",")) : null, fresh = {};
  for (const s of Object.keys(SEC)) fresh[s] = (pub[s] || []).filter(x => (old ? !old.has(x.k) : x.d === day));
  const snap = Object.values(pub).flat().map(x => x.k).join(",");
  /* 2. the e-mails of the day (the company from the log, else the member's or the routed company's name) */
  const mails = ((await DB.prepare("SELECT l.created_at, l.kind, l.to_email, l.company, l.what, l.status, COALESCE(NULLIF(l.company, ''), (SELECT company FROM members WHERE email = l.to_email), (SELECT company FROM rfq_routes WHERE to_email = l.to_email AND company != '' LIMIT 1), '') AS co FROM mail_log l WHERE l.day = ? ORDER BY l.id").bind(day).all()).results) || [];
  /* 3. alerts and stops */
  const alerts = ((await DB.prepare("SELECT created_at, kind, summary, status FROM mail_alerts WHERE day = ? ORDER BY id").bind(day).all()).results) || [];
  const dayStart = new Date(Date.parse(day + "T00:00:00Z") - 3 * 3600e3).toISOString(), dayEnd = new Date(Date.parse(day + "T00:00:00Z") + 20 * 3600e3).toISOString();
  const stops = ((await DB.prepare("SELECT to_email, kind, company, stopped_at FROM mail_stops WHERE stopped_at >= ? AND stopped_at < ? ORDER BY stopped_at").bind(dayStart, dayEnd).all()).results) || [];
  let jassimStops = []; try { jassimStops = ((await DB.prepare("SELECT p.member_id, m.email, m.company, p.updated_at FROM jassim_daily_prefs p LEFT JOIN members m ON m.id = p.member_id WHERE p.stopped = 1 AND p.updated_at >= ? AND p.updated_at < ?").bind(dayStart, dayEnd).all()).results) || []; } catch (e) { jassimStops = []; }

  const L = [], totalNew = Object.values(fresh).reduce((a, x) => a + x.length, 0), sent = mails.filter(m => m.status === "sent").length;
  L.push(`تقرير المنصة اليومي — ${day} / The platform's daily report — ${day}`, `${SITE}`, "");
  L.push(`المنشور اليوم / Published today: ${totalNew}${old ? "" : " (أول تقرير: بلا لقطة سابقة، فالمعدود هو ما تاريخه اليوم / first report: no earlier snapshot, so only the items dated today)"}`);
  for (const s of Object.keys(SEC)) {
    const xs = fresh[s]; L.push(`\n${SEC[s][0]} / ${SEC[s][1]}: ${xs.length}`);
    for (const x of xs.slice(0, OWNER.titlesPerSection)) L.push(`  - ${line(x.t, 160)}${x.place ? " · " + line(x.place, 60) : ""}`);
    if (xs.length > OWNER.titlesPerSection) L.push(`  … +${xs.length - OWNER.titlesPerSection}`);
  }
  const open = await openCounts(env, origin, day);
  L.push("", `المفتوح الآن (موعد الإغلاق بعد ${day}؛ ما يُغلق اليوم مغلق) / Open now (closing after ${day}; a notice closing today is closed): مناقصات / tenders ${open.tenders} · طلبات عروض أسعار / RFQs ${open.rfqs}`);
  const byKind = {}; for (const m of mails) byKind[m.kind] = (byKind[m.kind] || 0) + 1;
  L.push("", `الرسائل المرسلة اليوم / E-mails today: ${mails.length} (${sent} أُرسلت / sent, ${mails.length - sent} لم تُرسل / failed)`);
  for (const [k, n] of Object.entries(byKind).sort((a, b) => b[1] - a[1])) L.push(`  ${KIND_AR[k] || k} / ${k}: ${n}`);
  L.push("");
  for (const m of mails.slice(0, OWNER.mailLines)) L.push(`  ${String(m.created_at).slice(11, 16)}Z · ${line(m.co, 80) || "-"} · ${m.to_email} · ${line(m.what, 160)} · ${m.status === "sent" ? "✓" : "✗ " + m.status}`);
  if (mails.length > OWNER.mailLines) L.push(`  … +${mails.length - OWNER.mailLines} (كلها في الملف المرفق / all of them in the attached file)`);
  /* the orders of the day (functions/_lib/orders.js): quotes, purchase orders, shipped / delivered / received, ratings, satisfaction */
  let ord = { text: "", counts: null }; try { ord = await ordersDayBlock(env, dayStart, dayEnd); } catch (e) { ord = { text: "", counts: null }; }
  if (ord.text) L.push("", ord.text);
  /* the automatic answers to the platform's mailbox (functions/_lib/inbox-auto.js): answered / not answered by reason (counts only) */
  let box = { text: "", counts: null }; try { box = await inboxDayBlock(env, day); } catch (e) { box = { text: "", counts: null }; }
  if (box.text) L.push("", box.text);
  L.push("", `التنبيهات اليوم / Alerts today: ${alerts.length}`);
  for (const a of alerts) L.push(`  ${String(a.created_at).slice(11, 16)}Z · ${a.kind} · ${line(a.summary, 200)} · ${a.status}`);
  L.push("", `إيقاف الرسائل اليوم / E-mails stopped today: ${stops.length + jassimStops.length}`);
  for (const s of stops) L.push(`  ${String(s.stopped_at).slice(11, 16)}Z · ${line(s.company, 80) || "-"} · ${s.to_email} · ${s.kind}`);
  for (const s of jassimStops) L.push(`  ${String(s.updated_at).slice(11, 16)}Z · ${line(s.company, 80) || "-"} · ${s.email || s.member_id} · jassim_daily`);
  const csv = "time_utc,kind,company,email,what,status\n" + mails.map(m => [m.created_at, m.kind, m.co, m.to_email, m.what, m.status].map(csvCell).join(",")).join("\n") + "\n";
  return { day, snap, text: L.join("\n"), csv, counts: { published: totalNew, open, ...Object.fromEntries(Object.keys(SEC).map(s => [s, fresh[s].length])), mails: mails.length, sent, alerts: alerts.length, stops: stops.length + jassimStops.length, ...(ord.counts ? { orders: ord.counts } : {}), ...(box.counts ? { inbox: box.counts } : {}) }, baseline: !old };
}

export async function ownerRun(env, origin, nowMs = Date.now()) {
  if (!env.DB) return { status: 503, body: { error: "db_off", code: "db_off" } };
  /* from 23:00 Qatar for the day; a scheduled run that GitHub started late (after midnight, before 04:00) still reports the day before */
  const hr = qaHour(nowMs);
  if (hr < OWNER.hourQa && hr >= 4) return { status: 200, body: { ok: true, skipped: "before_11pm_qa" } };
  if (!mailOn(env)) return { status: 200, body: { ok: true, skipped: "mail_off" } };
  const day = hr < 4 ? qaDay(nowMs - 5 * 3600e3) : qaDay(nowMs);
  try {
    const c = await env.DB.prepare("INSERT INTO owner_reports (day, status, created_at) VALUES (?, 'claimed', ?) ON CONFLICT(day) DO UPDATE SET status = 'claimed' WHERE owner_reports.status = 'failed'").bind(day, new Date(nowMs).toISOString()).run();
    if (!c.meta || !c.meta.changes) return { status: 200, body: { ok: true, day, skipped: "already_sent" } };
  } catch (e) { if (/no such table/i.test(String(e && e.message))) return { status: 503, body: { error: "store_off", code: "store_off" } }; throw e; }
  let rep;
  try { rep = await ownerReport(env, origin, nowMs, day); }
  catch (e) { await env.DB.prepare("UPDATE owner_reports SET status = 'failed' WHERE day = ?").bind(day).run(); throw e; }
  const r = await sendMail(env, { to: teamTo(env), id: "owner-report-" + day, subject: `تقرير المنصة اليومي ${day}: ${rep.counts.published} منشور · ${rep.counts.mails} رسالة / Daily report`, text: rep.text,
    html: `<pre dir="auto" style="font-family:Tahoma,Arial,sans-serif;font-size:13px;line-height:1.7;white-space:pre-wrap">${rep.text.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])}</pre>`,
    attachments: [{ filename: `emails-${day}.csv`, content: b64("﻿" + rep.csv) }], log: { kind: "owner_report", what: "تقرير المالك اليومي / Owner's daily report " + day } });
  await env.DB.prepare("UPDATE owner_reports SET status = ?, snap = ?, mail_id = ? WHERE day = ?").bind(r.sent ? "sent" : "failed", rep.snap, r.sent ? r.id : "", day).run();
  /* housekeeping: the log is kept OWNER.keepDays days */
  try { await env.DB.prepare("DELETE FROM mail_log WHERE day < ?").bind(qaDay(nowMs - OWNER.keepDays * 864e5)).run(); } catch (e) { /* best effort */ }
  return { status: 200, body: { ok: true, day, sent: !!r.sent, baseline: rep.baseline, counts: rep.counts } };
}
