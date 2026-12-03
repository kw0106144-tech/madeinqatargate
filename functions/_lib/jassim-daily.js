/* «تقرير جاسم اليومي» — Jassim's morning e-mail to every Core Partner / Strategic Partner member whose plan is in force
   (owner request 2026-11-27: «ايوه يبعت»): the platform's open tenders, open RFQs and projects that match the member's products,
   each with an honest match grade and the days left, and a one-click stop link.
     POST /api/jassim/daily-run   — the morning run. Public on purpose (GitHub Actions calls it daily at 06:15 Qatar): it cannot be
                                     abused, because it never sends before 06:00 Qatar, never twice to a member on one Qatar day (the day row is
                                     claimed in D1 BEFORE the mail goes out), only to members of the two partner plans in force, only when
                                     there is something NEW for them, and never to a member who pressed «إيقاف».
     GET  /api/jassim/daily-stop?m=ID&k=SIG — the member's own stop link (SIG = keyHash of the member id; nothing else is accepted).
   ONE e-mail a day for a partner member (owner decision 2026-11-28, «ادمج الإيميلين»): his members' daily report (member-daily.js) goes
   inside this e-mail, under its own rules (its own «إيقاف» link, once a day, only items not sent before, the details of his plan); an
   item already listed by Jassim is not listed twice, and the PDF holds both. Nothing new from Jassim but something in the members'
   report → the members' report alone at this time, as it always was. The 10:00 run leaves out every member this run serves (a partner
   plan in force who has not stopped Jassim's report); one who stopped it still gets the members' report at 10:00.
   Keywords: the products in the member's company profile (what he told Jassim), else the products / activity of his registration.
   Only the platform's own data (functions/_lib/lookup.js); links go to the platform's pages, never to a source. No e-mail address,
   subject or body is ever logged. */
import { lookup } from "./lookup.js";
import { sendMail, bilingual, mailOn } from "./mail.js";
import { keyHash, now, line } from "./db.js";
import { tokens, norm } from "./text.js";
import { JASSIM_PLANS, firstName } from "./jassim.js";
import { reportPdf, toBase64 } from "./report-pdf.js";
import { alertOwner, qaTime } from "./mail-center.js";
import { memberDailyPart, memberDailyDone, memberDailyLines, composeMemberDaily } from "./member-daily.js";
import { NAMES as N } from "./names.js";
import { daysLeft, openOrUndated } from "./open.js";

export const SITE = "https://madeinqatargate.pages.dev"; /* back to https://madeinqatar.qa once the domain moves (mail-center.js) */
export const DAILY = Object.freeze({ hourQa: 6, maxMembers: 200, perSection: { tenders: 5, rfqs: 3, projects: 3, news: 3 }, maxKeywords: 6 });
const LBL = { tenders: ["مناقصات مفتوحة", "Open tenders"], rfqs: ["طلبات عروض أسعار مفتوحة", "Open RFQs"], projects: ["مشاريع تحتاج منتجاتك", "Projects that need your products"],
  news: ["أخبار تخص قطاعك", "News about your sector"] };

export const qaDay = ms => new Date(ms + 3 * 3600e3).toISOString().slice(0, 10);
export const qaHour = ms => new Date(ms + 3 * 3600e3).getUTCHours();
const jp = (s, d) => { try { return JSON.parse(s || ""); } catch (e) { return d; } };

/* the member's product words: his profile first, else his registration */
export async function memberKeywords(env, m) {
  const out = [];
  const add = v => { for (const x of [].concat(v || [])) for (const p of String(x).split(/[،,;\n]+/)) { const t = line(p, 60); if (t && !out.includes(t)) out.push(t); } };
  try { const r = await env.DB.prepare("SELECT profile_json FROM member_profiles WHERE member_id = ?").bind(m.id).first(); if (r) add(jp(r.profile_json, {}).products); } catch (e) { /* no table yet */ }
  if (!out.length) {
    try {
      const r = await env.DB.prepare("SELECT payload_json FROM inquiries WHERE kind = 'signup' AND email_key = ? ORDER BY created_at DESC LIMIT 1").bind(String(m.email).toLowerCase()).first();
      if (r) { const p = jp(r.payload_json, {}); add(p.products); if (!out.length) add(p.activity); }
    } catch (e) { /* no table yet */ }
  }
  return out.slice(0, DAILY.maxKeywords);
}

/* an honest grade: how strongly the item's own title / name matches his product words */
export function grade(item, words) {
  const title = norm(item.title || item.name || ""), all = norm(Object.values(item).join(" "));
  const toks = [...new Set(words.flatMap(w => tokens(w)))];
  const inTitle = toks.filter(t => title.includes(t)).length, inAll = toks.filter(t => all.includes(t)).length;
  return inTitle ? { ar: "مطابقة قوية لمنتجاتك", en: "Strong match", rank: 2 } : inAll ? { ar: "مطابقة جزئية", en: "Partial match", rank: 1 } : null;
}
/* calendar days to the closing date in local time (functions/_lib/open.js: 0 = it closes today, and that is CLOSED) */
export { daysLeft };
/* the «already sent» key of an item (jassim_daily_items, member_daily_items): what names THIS item, never a link or a position that other
   items share. The news rows of the index have no id and all open /news.html (tools/build_index.mjs), so the key "news:/news.html" was
   the same for every news item and, once one was sent, no news ever reached the member again (a tender without a reference: the same
   with /tenders.html); a position-numbered id ("n<i>", "rt<i>", "it<i>", as on the Saudi platform) would name another item after the
   next update. Rows with an id of their own (a tender's reference, an RFQ, a project, an award, a found opportunity) keep it; the
   others are keyed by their source link when the row carries one, else their normalised title + date. The ids and links themselves
   are unchanged. */
/* « · باقي N يوم» / " · N days left" of an OPEN notice (d ≥ 1); nothing without a date */
export const leftText = (d, en) => (d === null || d <= 0 ? "" : en ? ` · ${d} days left` : ` · باقي ${d} يوم`);
export const POSITIONAL_ID = /^(?:n|rt|it)\d+$/;
export function itemKey(s, it) {
  const id = String((it && it.id) || "");
  if (id && !POSITIONAL_ID.test(id)) return s + ":" + id;
  const src = String((it && (it.source_url || it.official)) || "");
  if (/^https?:\/\//i.test(src)) return s + ":u:" + src.trim().slice(0, 300);
  const t = norm((it && (it.title || it.name)) || "").slice(0, 200), d = String((it && (it.date || it.published || it.deadline)) || "").slice(0, 10);
  return t ? s + ":t:" + t + "|" + d : s + ":" + (id || String((it && it.open_url) || ""));
}
const abs = u => { const s = String(u || ""); if (/^https?:\/\/([a-z0-9-]+\.)*(madeinqatar\.qa|madeinqatargate\.pages\.dev)\//i.test(s)) return s; if (/^https?:/i.test(s) || !s) return SITE + "/"; return SITE + "/" + s.replace(/^\/+/, ""); };

/* the matches of one member that he has not been sent before */
export async function memberMatches(env, origin, m, words, nowMs) {
  const q = words.join(" "), seen = new Set(), picked = {};
  try { const rs = await env.DB.prepare("SELECT item_key FROM jassim_daily_items WHERE member_id = ?").bind(m.id).all(); for (const r of rs.results || []) seen.add(r.item_key); } catch (e) { /* first run */ }
  for (const [s, n] of Object.entries(DAILY.perSection)) {
    const r = await lookup(env, origin, { section: s, query: q, limit: 10 }, { full: true, nowMs });
    const rows = (r.results || []).map(it => ({ s, it, g: grade(it, words), k: itemKey(s, it), d: daysLeft(it.deadline, nowMs) }))
      .filter(x => x.g && !seen.has(x.k) && (s === "projects" || openOrUndated(x.it.deadline, nowMs)))
      .sort((a, b) => b.g.rank - a.g.rank);
    picked[s] = rows.slice(0, n);
  }
  return picked;
}

export async function stopSig(env, id) { return (await keyHash(env, "jassim-daily-stop|" + id)).slice(0, 24); }

/* more = the members' daily report inside the same e-mail ({n, ar, en, stop}: member-daily.js memberDailyLines + its own stop link) */
export function composeDaily(m, picked, stopUrl, day, more) {
  const fn = firstName(m.name), A = [], E = [];
  A.push(`صباح الخير${fn ? " يا " + fn : ""}، معك ${N.advisor.ar}، مستشارك لتطوير الأعمال في منصة صنع في قطر.`);
  E.push(`Good morning${fn ? " " + fn : ""}, this is ${N.advisor.en}, your business advisor at Made in Qatar Gate.`);
  A.push("هذي الفرص الجديدة اللي لقيتها لك اليوم على المنصة حسب منتجات شركتك:"); E.push("Here are today's new opportunities on the platform that match your company's products:");
  let n = 0;
  for (const s of Object.keys(DAILY.perSection)) {
    const rows = picked[s] || []; if (!rows.length) continue;
    A.push("\n" + LBL[s][0] + ":"); E.push("\n" + LBL[s][1] + ":");
    for (const { it, g, d } of rows) {
      n++;
      const t = it.title || it.name, who = it.buyer || it.owner || "", url = abs(it.open_url);
      const left = leftText(d, false), leftEn = leftText(d, true);
      A.push(`• ${t}${who ? " — " + who : ""}${it.deadline ? " · آخر موعد " + it.deadline : ""}${left} · ${g.ar}\n  ${url}`);
      E.push(`• ${t}${who ? " — " + who : ""}${it.deadline ? " · deadline " + it.deadline : ""}${leftEn} · ${g.en}\n  ${url}`);
    }
  }
  if (more) {
    A.push("\nومن التقرير اليومي للأعضاء، فرص وأخبار أخرى تطابق نشاط شركتك:"); E.push("\nAnd from the members' daily report, other opportunities and news that match your company's activity:");
    A.push(...more.ar); E.push(...more.en);
  }
  A.push("\n📎 التقرير الكامل بكل التفاصيل مرفق بهذا الإيميل (PDF).");
  E.push("\n📎 The full report with every detail is attached to this e-mail (PDF).");
  A.push(("\nتبي أحلل لك أي وحدة منها أو أكتب لك إيميل للجهة؟ افتح «مستشارك " + N.advisor.ar + "» من حسابك وكلمني."));
  E.push(("\nWant me to analyse one of them or draft an e-mail to the buyer? Open «" + N.advisor.en + "» from your account and talk to me."));
  A.push(`لإيقاف تقرير ${N.advisor.ar} اليومي: ${stopUrl}`); E.push(`To stop ${N.advisor.en}'s daily report: ${stopUrl}`);
  const mail = bilingual({ lang: "ar", ar: A.join("\n"), en: E.join("\n"), footAr: ("منصة صنع في قطر — تقرير " + N.advisor.ar + " اليومي لأعضاء باقتي الشريك") + (more ? "، ومعه التقرير اليومي للأعضاء" : ""),
    footEn: ("Made in Qatar Gate — " + N.advisor.en + "'s daily report for partner members") + (more ? ", with the members' daily report" : ""), button: { url: SITE + "/advisor.html", ar: ("كلّم " + N.advisor.ar), en: ("Talk to " + N.advisor.en) }, stop: more && more.stop });
  return { n: n + (more ? more.n : 0), subject: `${N.advisor.ar}: ${n} فرصة جديدة لك اليوم${more ? " + تقريرك اليومي" : ""} · ${day}`, ...mail };
}

/* the morning run */
export async function dailyRun(env, origin, nowMs = Date.now()) {
  if (!env.DB) return { status: 503, body: { error: "db_off", code: "db_off" } };
  if (qaHour(nowMs) < DAILY.hourQa) return { status: 200, body: { ok: true, skipped: "before_6am_qa" } };
  if (!mailOn(env)) return { status: 200, body: { ok: true, skipped: "mail_off" } };
  const day = qaDay(nowMs), stamp = now();
  const ms = await env.DB.prepare("SELECT id, email, name, company, plan, plan_until FROM members WHERE plan IN (" + JASSIM_PLANS.map(() => "?").join(",") + ") AND plan_until > ? LIMIT " + DAILY.maxMembers).bind(...JASSIM_PLANS, stamp).all();
  const out = { ok: true, day, members: 0, sent: 0, with_daily: 0, daily_only: 0, nothing_new: 0, no_products: 0, stopped: 0, already: 0, failed: 0 };
  for (const m of ms.results || []) {
    out.members++;
    const st = await env.DB.prepare("SELECT stopped FROM jassim_daily_prefs WHERE member_id = ?").bind(m.id).first();
    if (st && st.stopped) { out.stopped++; continue; }
    const claim = await env.DB.prepare("INSERT OR IGNORE INTO jassim_daily (member_id, day, status, items, created_at) VALUES (?, ?, 'claimed', 0, ?)").bind(m.id, day, stamp).run();
    if (!claim.meta || !claim.meta.changes) { out.already++; continue; }
    const fin = (status, items, mailId) => env.DB.prepare("UPDATE jassim_daily SET status = ?, items = ?, mail_id = ? WHERE member_id = ? AND day = ?").bind(status, items, mailId || "", m.id, day).run();
    let part = null;
    try {
      const words = await memberKeywords(env, m);
      const picked = words.length ? await memberMatches(env, origin, m, words, nowMs) : {};
      const all = Object.values(picked).flat();
      /* his members' daily report goes INSIDE this e-mail (owner decision 2026-11-28: one e-mail a day for a partner member); the 10:00 run
         leaves him out (member-daily.js). Its own rules stay: its «إيقاف», once a day, only new items, the details of his plan. */
      part = await memberDailyPart(env, origin, m.id, nowMs, day, stamp);
      const more = part ? memberDailyLines(part.m, part.picked, part.act, new Set(all.map(x => x.it.title || x.it.name))) : null;
      const hasMore = !!(more && (more.n || part.act.fresh || part.act.pending.length));
      if (!all.length && !hasMore) {
        if (words.length) out.nothing_new++; else out.no_products++;
        await fin(words.length ? "nothing_new" : "no_products", 0); if (part) await memberDailyDone(env, part, true, "", stamp); continue;
      }
      if (!all.length) {
        /* nothing new from Jassim today: the members' daily report alone, as it always was (its own stop link, no PDF) */
        const c = composeMemberDaily(part.m, part.picked, part.act, part.stop.stop, day);
        const r = await sendMail(env, { to: part.m.email, id: "mdaily-" + m.id + "-" + day, subject: c.subject, text: c.text, html: c.html, headers: part.stop.headers,
          log: { kind: "member_daily", company: m.company, what: c.subject } });
        await memberDailyDone(env, part, r.sent, r.id, stamp);
        if (!r.sent) { out.failed++; await fin("failed", 0); continue; }
        out.daily_only++; await fin("nothing_new", 0, r.id); continue;
      }
      const stopUrl = `${SITE}/api/jassim/daily-stop?m=${encodeURIComponent(m.id)}&k=${await stopSig(env, m.id)}`;
      const c = composeDaily(m, picked, stopUrl, day, hasMore ? { ...more, stop: part.stop.stop } : null);
      let att = [];
      try { att = [{ filename: `${N.advisor.en}-daily-report-${day}.pdf`, content: toBase64(reportPdf(await pdfContent(env, origin, m, picked, day, nowMs, hasMore ? more.groups : []))) }]; }
      catch (e) { console.warn("jassim daily: pdf failed", String(e && e.name)); }
      const r = await sendMail(env, { to: m.email, subject: c.subject, text: c.text, html: c.html, id: "jassim-daily-" + m.id + "-" + day, attachments: att,
        headers: { "List-Unsubscribe": `<${stopUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        log: { kind: "jassim_daily", company: m.company, what: c.subject + (att.length ? " + PDF" : "") } });
      if (part) await memberDailyDone(env, part, r.sent, r.id, stamp);
      if (!r.sent) { out.failed++; await fin("failed", 0); continue; }
      for (const x of all) await env.DB.prepare("INSERT OR IGNORE INTO jassim_daily_items (member_id, item_key, sent_at) VALUES (?, ?, ?)").bind(m.id, x.k, stamp).run();
      out.sent++; if (hasMore) out.with_daily++; await fin("sent", all.length, r.id);
    } catch (e) { out.failed++; try { await fin("failed", 0); if (part) await part.fin("failed", 0); } catch (e2) { /* ignore */ } console.warn("jassim daily: member failed", String(e && e.name)); }
  }
  return { status: 200, body: out };
}

export async function dailyStop(env, url) {
  const id = String(url.searchParams.get("m") || "").slice(0, 64), k = String(url.searchParams.get("k") || "");
  const page = (code, ar, en) => new Response(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>تقرير ${N.advisor.ar} اليومي</title></head><body style="font-family:Tahoma,Arial,sans-serif;max-width:560px;margin:40px auto;padding:0 16px;line-height:1.8;color:#1F2937"><h2 style="color:#5E0F27">${ar}</h2><p dir="ltr" style="text-align:left">${en}</p><p><a href="${SITE}/">madeinqatar.qa</a></p></body></html>`, { status: code, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  if (!id || !k || k !== (await stopSig(env, id))) return page(400, "الرابط غير صحيح", "This link is not valid.");
  const was = await env.DB.prepare("SELECT stopped FROM jassim_daily_prefs WHERE member_id = ?").bind(id).first();
  await env.DB.prepare("INSERT INTO jassim_daily_prefs (member_id, stopped, updated_at) VALUES (?, 1, ?) ON CONFLICT(member_id) DO UPDATE SET stopped = 1, updated_at = excluded.updated_at").bind(id, now()).run();
  /* instant alert to info@: a member stopped his daily e-mails (company, e-mail, time); nothing else changes on his account */
  if (!(was && was.stopped)) {
    try {
      const m = await env.DB.prepare("SELECT email, company, name FROM members WHERE id = ?").bind(id).first();
      if (m) await alertOwner(env, { kind: "stop", dedupe: "stop|jassim_daily|" + id + "|" + now().slice(0, 10),
        subject: `تنبيه: عضو أوقف تقرير ${N.advisor.ar} اليومي / A member stopped ${N.advisor.en}'s daily report — ${line(m.company || m.name, 160) || m.email}`,
        lines: [`الشركة / Company: ${line(m.company || m.name, 160) || "-"}`, `البريد / E-mail: ${m.email}`, ("ما أوقفه / Stopped: تقرير " + N.advisor.ar + " اليومي / " + N.advisor.en + "'s daily report"), `الوقت / Time: ${qaTime()}`,
          "لم يُغلق أي حساب ولم يُحذف أي بيان. / No account was closed and nothing was erased."] });
    } catch (e) { /* the stop itself is saved */ }
  }
  return page(200, ("تم إيقاف تقرير " + N.advisor.ar + " اليومي ✓"), (N.advisor.en + "'s daily report is stopped. You can still talk to " + N.advisor.en + " from your account any time."));
}

/* the PDF of the partner's daily report: every new match with its full details, the buyer requests routed to him in the last 7 days,
   and the open opportunities per market today (counted from the platform's data). Only the platform's own data. */
const MKT = [["qa", "قطر", "Qatar"], ["gcc", "الخليج", "GCC"], ["africa", "أفريقيا", "Africa"], ["asia", "آسيا", "Asia"], ["europe", "أوروبا", "Europe"]];
/* extra = the members' daily report rows of the same e-mail ([{label: [ar, en], rows}]), so the PDF holds everything the e-mail lists */
export async function pdfContent(env, origin, m, picked, day, nowMs = Date.now(), extra = []) {
  const blocks = [], co = line(m.company, 160) || line(m.name, 120);
  blocks.push({ p: `هذا تقريرك اليومي من ${N.advisor.ar}، مستشار تطوير الأعمال في منصة صنع في قطر، بكل الفرص الجديدة اللي تطابق منتجات ${co || "شركتك"}.` });
  blocks.push({ p: ("Your daily report from " + N.advisor.en + ", the business advisor of Made in Qatar Gate: every new opportunity that matches your company's products.") });
  const groups = Object.keys(DAILY.perSection).map(s => ({ label: LBL[s], rows: picked[s] || [] })).concat(extra || []);
  for (const { label, rows } of groups) {
    if (!rows.length) continue;
    blocks.push({ h: `${label[0]} (${rows.length})` }, { small: label[1] });
    for (const { it, g, d } of rows) {
      blocks.push({ li: it.title || it.name || "" });
      /* one language per line (the PDF orders a line right to left or left to right as a whole) */
      const det = [it.buyer && "الجهة: " + it.buyer, it.owner && "المالك: " + it.owner, it.winner && "الفائز: " + it.winner, it.entity && "الجهة المرسية: " + it.entity, it.place && "الموقع: " + it.place, it.sector && "القطاع: " + it.sector,
        it.type && "النوع: " + it.type, it.quantity && "الكمية: " + it.quantity, it.deadline && "آخر موعد: " + it.deadline + (d === null || d <= 0 ? "" : "، باقي " + d + " يوم"),
        it.status && "الحالة: " + it.status, it.materials && "المواد: " + it.materials, it.date && "التاريخ: " + it.date, g && "المطابقة: " + g.ar].filter(Boolean);
      for (const x of det) blocks.push({ small: x });
      blocks.push({ small: abs(it.open_url) });
      if (it.about || it.summary) blocks.push({ small: String(it.about || it.summary).slice(0, 600) });
    }
  }
  try {
    const since = new Date(nowMs - 7 * 864e5).toISOString();
    const rs = (await env.DB.prepare("SELECT r.inquiry_ref, r.replies, i.subject FROM rfq_routes r JOIN inquiries i ON i.ref = r.inquiry_ref WHERE (r.member_id = ? OR r.to_email = ?) AND r.status = 'sent' AND r.created_at > ? ORDER BY r.created_at DESC LIMIT 20").bind(m.id, String(m.email || "").toLowerCase(), since).all()).results || [];
    if (rs.length) {
      blocks.push({ h: `طلبات المشترين اللي وصلتك في آخر 7 أيام (${rs.length})` }, { small: "Buyer requests routed to you in the last 7 days" });
      for (const r of rs) blocks.push({ li: `${line(r.subject, 120)}، ${r.replies ? "تم الرد" : "بانتظار ردك"}` }, { small: r.inquiry_ref });
      blocks.push({ small: SITE + "/dashboard.html#myrfq" });
    }
  } catch (e) { /* the routing tables come with the deploy */ }
  const mk = [];
  for (const [code, ar] of MKT) { try { const r = await lookup(env, origin, { section: "tenders", query: "", market: code, limit: 1 }, { full: true, nowMs }); mk.push(`${ar}: ${r.total || 0}`); } catch (e) { /* skip */ } }
  if (mk.length) { blocks.push({ h: "السوق اليوم: المناقصات المفتوحة على المنصة" }, { small: "The market today: open tenders on the platform (Qatar, GCC, Africa, Asia, Europe)" }); for (const x of mk) blocks.push({ li: x }); }
  blocks.push({ gap: true }, { small: ("منصة صنع في قطر — تقرير " + N.advisor.ar + " اليومي لأعضاء باقتي الشريك. البيانات من المنصة نفسها؛ حالة كل فرصة محسوبة من موعدها.") },
    { small: ("Made in Qatar Gate — " + N.advisor.en + "'s daily report for partner members. Data from the platform itself; each status is computed from its deadline.") });
  return { title: ("تقرير " + N.advisor.ar + " اليومي · " + N.advisor.en + "'s daily report"), subtitle: `${co ? co + " · " : ""}${day}`, blocks };
}
