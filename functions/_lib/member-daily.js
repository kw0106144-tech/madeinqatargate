/* «التقرير اليومي للأعضاء» — the 10:00 (Qatar) e-mail to every REGISTERED member whose plan is in force (owner decision 2026-11-28):
   the NEW opportunities that match his products / sector / municipality — government tenders and semi-government tenders (state-owned
   companies, each in its own section; in the markets his plan includes), RFQs, projects, procurement news, contract awards — the matching
   industry news, the upcoming events and exhibitions, the new videos, the current retail offers (owner's review 2026-12-05: «the new items
   of all six sections that match them»), and his own activity on the platform (buyer requests routed to him in
   the last day, requests still waiting for his answer). Members-only details go only to a plan that includes them (functions/_lib/opps.js:
   the Basic plan or above; an international tender only in a market of his plan); the «company data only» plan gets the teaser of each
   opportunity (title, municipality, deadline) with the upgrade link. Nothing to report → no e-mail. A one-click stop link («daily») in each.
   A partner member (Core / Strategic Partner in force) gets this report INSIDE Jassim's 06:15 morning e-mail with its PDF (jassim-daily.js,
   owner decision 2026-11-28: one daily e-mail), not at 10:00 — unless he stopped Jassim's report: then here, as before.
     POST /api/mail/daily-run[?limit=N] — public on purpose (.github/workflows/member-daily.yml calls it at 10:00 Qatar and again until it
       answers more:false): it never sends before 10:00 Qatar, never twice to a member on one Qatar day (the day row is claimed in D1 BEFORE the
       e-mail goes out), only NEW items, and never to an address that pressed «إيقاف». A call handles at most N members (default 25).
   Only the platform's own data; links go to the platform's pages, never to a source. No address, subject or body is ever logged. */
import { lookup } from "./lookup.js";
import { sendMail, bilingual, mailOn } from "./mail.js";
import { now, line } from "./db.js";
import { grade, daysLeft, itemKey, leftText } from "./jassim-daily.js";
import { openOrUndated } from "./open.js";
import { PLAN_LV, PLAN_MARKETS, oppsData, NEED } from "./opps.js";
import { registeredMembers, closingDate } from "./rfq-route.js";
import { SITE, qaDay, qaHour, isStopped, stopParts } from "./mail-center.js";
import { firstName, JASSIM_PLANS } from "./jassim.js";

export const MDAILY = Object.freeze({ hourQa: 10, batch: 25, maxBatch: 60, perSection: { tenders: 5, semigov: 3, rfqs: 3, projects: 3, procurement: 3, awards: 3, news: 3, events: 3, videos: 3, offers: 3 }, maxKeywords: 8, videoDays: 14 });
export const SECTIONS = { tenders: ["مناقصات حكومية جديدة تطابق نشاطك", "New government tenders that match your activity"],
  semigov: ["مناقصات شبه حكومية (الشركات المملوكة للدولة)", "Semi-government tenders (state-owned companies)"], rfqs: ["طلبات عروض أسعار", "Requests for quotation"],
  projects: ["مشاريع تحتاج منتجاتك", "Projects that need your products"], procurement: ["أخبار المشتريات", "Procurement news"], awards: ["ترسيات العقود", "Contract awards"],
  news: ["أخبار القطاع والمشتريات", "Industry and procurement news"], events: ["فعاليات ومعارض قادمة", "Upcoming events and exhibitions"],
  videos: ["فيديوهات صناعية جديدة", "New industry videos"], offers: ["عروض المتاجر الحالية", "Current retail offers"] };
/* the plan's markets (data/plan.js) as the search's market codes (functions/_lib/lookup.js MARKETS) */
const MK = { local: "qa", gulf: "gcc", africa: "africa", asia: "asia", europe: "europe" };
const EM = { DOH: "الدوحة", RAY: "الريان", WAK: "الوكرة", KHO: "الخور والذخيرة", SHA: "الشمال", USL: "أم صلال", DAA: "الضعاين", SHH: "الشحانية" };
const abs = u => { const s = String(u || ""); if (/^https?:\/\/([a-z0-9-]+\.)*(madeinqatar\.qa|madeinqatargate\.pages\.dev)\//i.test(s)) return s; if (/^https?:/i.test(s) || !s) return SITE + "/"; return SITE + "/" + s.replace(/^\/+/, ""); };
/* the key this report stored before 2026-11-29 (an item without an id: its title): still read, so an item sent under it is not sent
   again; new rows are stored under itemKey (jassim-daily.js) */
const oldKey = (s, it) => s + ":" + (it.id || it.open_url && it.open_url.includes("#") && it.open_url || it.title || it.name || "");

/* the contract awards: their public teaser (the site's /data/real.js) and, for a plan that includes them, the details (functions/_gen/opps.js) */
let AW = null, AW_AT = 0;
export function setAwards(list) { AW = list; AW_AT = list ? Date.now() + 1e12 : 0; }
export async function awards(env, origin) {
  if (AW && Date.now() - AW_AT < 30 * 60e3) return AW;
  let list = [];
  try {
    const r = env && env.ASSETS ? await env.ASSETS.fetch(new Request(origin + "/data/real.js")) : null;
    const t = r && r.ok ? await r.text() : "", i = t.indexOf("window.REAL="), j = i < 0 ? -1 : t.indexOf("};\n", i);
    const real = i >= 0 && j > i ? JSON.parse(t.slice(i + 12, j + 1)) : {};
    list = (real.awards || []).map(a => ({ key: String(a.date || "") + "|" + String(a.title_ar || "").trim().slice(0, 40), title: a.title_ar || "", place: EM[a.region_code] || a.city || "", date: a.date || "" })).filter(a => a.title);
  } catch (e) { list = []; }
  AW = list; AW_AT = Date.now();
  return list;
}

/* the events, videos and retail offers of the site's own data files (/data/real.js REAL.events, /data/videos.js MIGVIDS, /data/offers.js
   MIGOFFERS), read through ASSETS like the awards; a file that does not load gives an empty list */
let SD = null, SD_AT = 0;
export function setSiteData(d) { SD = d; SD_AT = d ? Date.now() + 1e12 : 0; }
const jsVar = (t, v) => { const i = t.indexOf("window." + v + "="); if (i < 0) return null; const a = i + v.length + 8, j = t.indexOf("\n", a); try { return JSON.parse(t.slice(a, j < 0 ? undefined : j).trim().replace(/;$/, "")); } catch (e) { return null; } };
export async function siteData(env, origin) {
  if (SD && Date.now() - SD_AT < 30 * 60e3) return SD;
  const get = async f => { try { const r = env && env.ASSETS ? await env.ASSETS.fetch(new Request(origin + f)) : null; return r && r.ok ? await r.text() : ""; } catch (e) { return ""; } };
  const real = jsVar(await get("/data/real.js"), "REAL") || {}, vids = jsVar(await get("/data/videos.js"), "MIGVIDS"), offs = jsVar(await get("/data/offers.js"), "MIGOFFERS");
  SD = { events: Array.isArray(real.events) ? real.events : [], videos: Array.isArray(vids) ? vids : [], offers: Array.isArray(offs) ? offs : [] }; SD_AT = Date.now();
  return SD;
}
/* the pages' own rule for a current offer (site.py MIGOFFOK, functions/_tests/offers.test.mjs): started, and valid through valid_to, or —
   without an end date — re-checked in the last 7 days */
const ISO = /^\d{4}-\d\d-\d\d$/;
export function offerCurrent(o, day) {
  if (!o) return false;
  const f = String(o.valid_from || ""), e = String(o.valid_to || ""), c = String(o.source_checked || "");
  if (ISO.test(f) && f > day) return false;
  if (e) return ISO.test(e) && e >= day;
  return ISO.test(c) && (Date.parse(day + "T00:00:00Z") - Date.parse(c + "T00:00:00Z")) / 864e5 <= 7;
}
/* the site's events (not ended: the end date, or the start date, today or later), videos (published in the last MDAILY.videoDays days)
   and current offers, as report items; matched to the member's words like every other section */
export function siteItems(sd, day) {
  const back = new Date(Date.parse(day + "T00:00:00Z") - MDAILY.videoDays * 864e5).toISOString().slice(0, 10);
  const events = (sd.events || []).filter(e => e && ISO.test(String(e.start_date || "")) && String(e.end_date || e.start_date) >= day)
    .map(e => ({ id: "ev:" + (e.id || e.name_ar), title: e.name_ar || e.name_en || "", place: e.city || EM[e.region_code] || "", sector: e.sector_ar || "", about: e.about_ar || "", date: e.start_date, open_url: "/event.html#" + encodeURIComponent(e.id || "") }))
    .filter(e => e.title && e.id !== "ev:");
  const videos = (sd.videos || []).filter(v => v && v.id && ISO.test(String(v.date || "")) && v.date >= back && v.date <= day)
    .map(v => ({ id: "vid:" + v.id, title: v.title_ar || v.title_original || "", about: v.category_ar || "", channel: v.channel || "", date: v.date, open_url: "/videos.html" }))
    .filter(v => v.title);
  const offers = (sd.offers || []).filter(o => o && o.id && offerCurrent(o, day))
    .map(o => ({ id: "off:" + o.id, title: (o.product_ar || "") + (o.price_aed ? " — " + o.price_aed + " ر.ق" + (o.old_price_aed ? " بدلاً من " + o.old_price_aed : "") : ""), brand: o.brand || "", about: o.category_ar || "", store: o.store_ar || "", place: o.store_ar || "", ...(o.valid_to ? { date: "حتى " + o.valid_to } : {}), open_url: "/offer.html#" + encodeURIComponent(o.id) }))
    .filter(o => o.title);
  return { events, videos, offers };
}

/* the member's new matches, section by section ({section: [{s, it, g, k, d}]}) */
export async function memberPicks(env, origin, m, nowMs, seen) {
  const lv = PLAN_LV[m.plan] || 0, full = lv >= PLAN_LV[NEED], words = m.words.slice(0, MDAILY.maxKeywords), q = words.join(" "), picked = {};
  const take = (s, rows, n) => { picked[s] = rows.map(it => ({ s, it, g: grade(it, words), k: itemKey(s, it), k0: oldKey(s, it), d: daysLeft(it.deadline, nowMs) }))
    .filter(x => x.g && !seen.has(x.k) && !seen.has(x.k0) && openOrUndated(x.it.deadline, nowMs)).sort((a, b) => b.g.rank - a.g.rank).slice(0, n); };
  const place = EM[m.municipality] || "";
  /* tenders: only the markets of his plan; a «company data only» member: Qatar teaser */
  const mks = full ? (PLAN_MARKETS[m.plan] || []).map(x => MK[x]).filter(Boolean) : ["qa"];
  let tenders = [];
  for (const mk of [...new Set(mks)]) tenders = tenders.concat((await lookup(env, origin, { section: "tenders", query: q, market: mk, limit: 10 }, { full, nowMs })).results || []);
  /* government tenders and semi-government tenders (state-owned / government-linked companies: tools/daily_media/merge.py «kind») apart */
  take("tenders", tenders.filter(t => t.kind !== "semi-gov"), MDAILY.perSection.tenders);
  take("semigov", tenders.filter(t => t.kind === "semi-gov"), MDAILY.perSection.semigov);
  take("rfqs", (await lookup(env, origin, { section: "rfqs", query: q, municipality: place, limit: 10 }, { full, nowMs })).results || [], MDAILY.perSection.rfqs);
  take("projects", (await lookup(env, origin, { section: "projects", query: q, municipality: place, limit: 10 }, { full, nowMs })).results || [], MDAILY.perSection.projects);
  /* news: a plan without the details gets the procurement news as locked teasers; a plan with them gets every matching news with its text */
  const news = (await lookup(env, origin, { section: "news", query: q, limit: 10 }, { full, nowMs })).results || [];
  take("procurement", news.filter(n => n.members_only), MDAILY.perSection.procurement);
  take("news", news.filter(n => !n.members_only), MDAILY.perSection.news);
  /* contract awards */
  const aws = await awards(env, origin), det = full ? ((await oppsData()) || { d: {} }).d.aw || {} : {};
  take("awards", aws.map(a => ({ id: a.key, title: a.title, place: a.place, date: a.date, ...(full && det[a.key] ? { winner: det[a.key].winner_ar || "", entity: det[a.key].awarding_entity_ar || "" } : { members_only: !full }), open_url: "/winners.html" })),
    MDAILY.perSection.awards);
  /* the upcoming events and exhibitions, the new videos and the current retail offers (public items: the same for every plan) */
  const si = siteItems(await siteData(env, origin), qaDay(nowMs));
  take("events", si.events, MDAILY.perSection.events);
  take("videos", si.videos, MDAILY.perSection.videos);
  take("offers", si.offers, MDAILY.perSection.offers);
  return picked;
}

/* his activity: requests routed to him in the last day, and requests still waiting for his answer (last 14 days, still open: the closing date after today) */
export async function memberActivity(env, m, nowMs) {
  try {
    const dayAgo = new Date(nowMs - 864e5).toISOString(), since = new Date(nowMs - 14 * 864e5).toISOString();
    const rs = (await env.DB.prepare("SELECT r.inquiry_ref, r.tier, r.replies, r.created_at, i.subject, i.payload_json FROM rfq_routes r JOIN inquiries i ON i.ref = r.inquiry_ref WHERE (r.member_id = ? OR r.to_email = ?) AND r.status = 'sent' AND r.created_at > ? ORDER BY r.created_at DESC LIMIT 50")
      .bind(m.id, m.email, since).all()).results || [];
    const fresh = rs.filter(r => r.created_at > dayAgo), pending = rs.filter(r => r.tier === "full" && !(r.replies > 0)).filter(r => {
      let f = {}; try { f = JSON.parse(r.payload_json || "{}"); } catch (e) { f = {}; }
      return openOrUndated(closingDate(f.deadline, r.created_at) || f.deadline, nowMs);   // a request that closes today is closed (functions/_lib/open.js)
    });
    return { fresh: fresh.length, pending: pending.map(r => ({ ref: r.inquiry_ref, title: line(r.subject, 90) })).slice(0, 10) };
  } catch (e) { return { fresh: 0, pending: [] }; }
}

/* the report's sections and the member's activity, as lines ({n, ar, en, groups}: groups = the rows listed, per section); `hide` = titles already listed in the same e-mail (Jassim's
   part of a partner's one morning e-mail, jassim-daily.js), so an item is never shown twice */
export function memberDailyLines(m, picked, act, hide) {
  const lv = PLAN_LV[m.plan] || 0, full = lv >= PLAN_LV[NEED], A = [], E = [], groups = [];
  let n = 0;
  for (const s of Object.keys(SECTIONS)) {
    const rows = (picked[s] || []).filter(x => !(hide && hide.has(x.it.title || x.it.name))); if (!rows.length) continue;
    groups.push({ label: SECTIONS[s], rows });
    A.push("\n" + SECTIONS[s][0] + ":"); E.push("\n" + SECTIONS[s][1] + ":");
    for (const { it, g, d } of rows) {
      n++;
      const t = it.title || it.name, url = abs(it.open_url), lock = it.members_only;
      const who = it.buyer || it.owner || (it.winner ? "الفائز: " + it.winner + (it.entity ? "، الجهة: " + it.entity : "") : ""), whoEn = it.buyer || it.owner || (it.winner ? "winner: " + it.winner + (it.entity ? ", entity: " + it.entity : "") : "");
      const left = leftText(d, false), leftEn = leftText(d, true);
      const where = it.place ? " · " + it.place : "";
      A.push(`• ${t}${who ? " — " + who : ""}${where}${it.deadline ? " · آخر موعد " + it.deadline : it.date ? " · " + it.date : ""}${left} · ${g.ar}${lock ? " · 🔒 التفاصيل للأعضاء" : ""}\n  ${url}`);
      E.push(`• ${t}${whoEn ? " — " + whoEn : ""}${where}${it.deadline ? " · deadline " + it.deadline : it.date ? " · " + it.date : ""}${leftEn} · ${g.en}${lock ? " · 🔒 details for members" : ""}\n  ${url}`);
    }
  }
  if (act.fresh || act.pending.length) {
    A.push("\nنشاطكم على المنصة:"); E.push("\nYour activity on the platform:");
    if (act.fresh) { A.push(`• طلبات مشترين وصلتكم خلال آخر يوم: ${act.fresh}`); E.push(`• Buyer requests you received in the last day: ${act.fresh}`); }
    if (act.pending.length) {
      A.push(`• طلبات تنتظر ردّكم: ${act.pending.length}`); E.push(`• Requests waiting for your answer: ${act.pending.length}`);
      for (const p of act.pending) { A.push(`  - ${p.ref}: ${p.title}`); E.push(`  - ${p.ref}: ${p.title}`); }
      A.push(`  ردّوا من لوحة المصنع: ${SITE}/dashboard.html#myrfq`); E.push(`  Answer from your dashboard: ${SITE}/dashboard.html#myrfq`);
    }
  }
  if (!full && n) { A.push("\nتفاصيل الفرص (الجهة الطارحة والمستندات والقيمة) لمشتركي الباقة الأساسية فأعلى: " + SITE + "/register.html#basic"); E.push("\nThe details of the opportunities (issuing entity, documents, value) are for the Basic plan or above: " + SITE + "/register.html#basic"); }
  return { n, ar: A, en: E, groups };
}

export function composeMemberDaily(m, picked, act, stop, day) {
  const fn = firstName(m.name), A = [], E = [];
  A.push(`صباح الخير${fn ? " " + fn : ""}، هذا تقريركم اليومي من منصة صنع في قطر لشركة ${line(m.company, 160) || "شركتكم"} (${day}).`);
  E.push(`Good morning${fn ? " " + fn : ""}, here is your daily report from Made in Qatar Gate for ${line(m.company, 160) || "your company"} (${day}).`);
  const b = memberDailyLines(m, picked, act), n = b.n;
  A.push(...b.ar); E.push(...b.en);
  const subject = n ? `تقريركم اليومي: ${n} جديد يطابق نشاطكم · ${day}` : `تقريركم اليومي: نشاطكم على المنصة · ${day}`;
  return { n, subject, ...bilingual({ lang: "ar", ar: A.join("\n"), en: E.join("\n"), stop,
    footAr: "منصة صنع في قطر — التقرير اليومي لأعضاء المنصة المسجّلين.", footEn: "Made in Qatar Gate — the daily report of the platform's registered members.",
    button: { url: SITE + "/dashboard.html", ar: "افتح لوحة المصنع", en: "Open your dashboard" } }) };
}

/* the members the morning report serves (jassim-daily.js dailyRun: a partner plan in force, his «إيقاف» of Jassim's report not pressed) */
const morningSql = () => " AND NOT (m.plan IN (" + JASSIM_PLANS.map(() => "?").join(",") + ") AND m.plan_until > ? AND m.id NOT IN (SELECT member_id FROM jassim_daily_prefs WHERE stopped = 1))";

/* this report's part of a partner member's one morning e-mail (jassim-daily.js), under this report's own rules: his address has not
   stopped it (kind "daily"), once a day (the member_daily row is claimed here, before the e-mail goes out), only items not sent before
   (member_daily_items), the details of his plan. → null (stopped / not registered / already today) | {m, picked, all, act, stop, fin} */
export async function memberDailyPart(env, origin, id, nowMs, day, stamp) {
  const rows = await registeredMembers(env, nowMs, " AND m.id = ?", [id], 1), m = rows[0];
  if (!m || !m.email || (await isStopped(env, m.email, "daily"))) return null;
  const claim = await env.DB.prepare("INSERT OR IGNORE INTO member_daily (member_id, day, status, items, created_at) VALUES (?, ?, 'claimed', 0, ?)").bind(m.id, day, stamp).run();
  if (!claim.meta || !claim.meta.changes) return null;
  const fin = (status, items, mid) => env.DB.prepare("UPDATE member_daily SET status = ?, items = ?, mail_id = ? WHERE member_id = ? AND day = ?").bind(status, items, mid || "", m.id, day).run();
  try {
    const seen = new Set();
    try { for (const r of (await env.DB.prepare("SELECT item_key FROM member_daily_items WHERE member_id = ?").bind(m.id).all()).results || []) seen.add(r.item_key); } catch (e) { /* first run */ }
    const picked = m.words.length ? await memberPicks(env, origin, m, nowMs, seen) : {};
    return { m, picked, all: Object.values(picked).flat(), act: await memberActivity(env, m, nowMs), stop: await stopParts(env, "daily", m.email), fin };
  } catch (e) { await fin("failed", 0).catch(() => null); throw e; }
}
/* after the morning e-mail went out (or not): the items are never sent again, the day row says what happened */
export async function memberDailyDone(env, part, sent, mailId, stamp) {
  if (!sent) return part.fin("failed", 0);
  for (const x of part.all) await env.DB.prepare("INSERT OR IGNORE INTO member_daily_items (member_id, item_key, sent_at) VALUES (?, ?, ?)").bind(part.m.id, x.k, stamp).run();
  return part.fin(part.all.length || part.act.fresh || part.act.pending.length ? "sent" : "nothing_new", part.all.length, mailId);
}

export async function memberDailyRun(env, origin, nowMs = Date.now(), opts = {}) {
  if (!env.DB) return { status: 503, body: { error: "db_off", code: "db_off" } };
  if (qaHour(nowMs) < MDAILY.hourQa) return { status: 200, body: { ok: true, skipped: "before_10am_qa", more: false } };
  if (!mailOn(env)) return { status: 200, body: { ok: true, skipped: "mail_off", more: false } };
  const day = qaDay(nowMs), stamp = now(), lim = Math.min(MDAILY.maxBatch, Math.max(1, opts.limit | 0 || MDAILY.batch));
  let ms;
  /* a partner member whose morning report is on gets this report inside it (one e-mail a day: jassim-daily.js), never a second one here */
  try { ms = await registeredMembers(env, nowMs, " AND m.id NOT IN (SELECT member_id FROM member_daily WHERE day = ?)" + morningSql(), [day, ...JASSIM_PLANS, new Date(nowMs).toISOString()], lim); }
  catch (e) { if (/no such table/i.test(String(e && e.message))) return { status: 503, body: { error: "store_off", code: "store_off" } }; throw e; }
  const out = { ok: true, day, members: 0, sent: 0, nothing_new: 0, stopped: 0, already: 0, failed: 0, more: ms.length >= lim };
  for (const m of ms) {
    out.members++;
    const claim = await env.DB.prepare("INSERT OR IGNORE INTO member_daily (member_id, day, status, items, created_at) VALUES (?, ?, 'claimed', 0, ?)").bind(m.id, day, stamp).run();
    if (!claim.meta || !claim.meta.changes) { out.already++; continue; }
    const fin = (status, items, id) => env.DB.prepare("UPDATE member_daily SET status = ?, items = ?, mail_id = ? WHERE member_id = ? AND day = ?").bind(status, items, id || "", m.id, day).run();
    try {
      if (!m.email || (await isStopped(env, m.email, "daily"))) { out.stopped++; await fin("stopped", 0); continue; }
      const seen = new Set();
      try { for (const r of (await env.DB.prepare("SELECT item_key FROM member_daily_items WHERE member_id = ?").bind(m.id).all()).results || []) seen.add(r.item_key); } catch (e) { /* first run */ }
      const picked = m.words.length ? await memberPicks(env, origin, m, nowMs, seen) : {};
      const all = Object.values(picked).flat(), act = await memberActivity(env, m, nowMs);
      if (!all.length && !act.fresh && !act.pending.length) { out.nothing_new++; await fin("nothing_new", 0); continue; }
      const sp = await stopParts(env, "daily", m.email);
      const c = composeMemberDaily(m, picked, act, sp.stop, day);
      const r = await sendMail(env, { to: m.email, id: "mdaily-" + m.id + "-" + day, subject: c.subject, text: c.text, html: c.html, headers: sp.headers,
        log: { kind: "member_daily", company: m.company, what: c.subject } });
      if (!r.sent) { out.failed++; await fin("failed", 0); continue; }
      for (const x of all) await env.DB.prepare("INSERT OR IGNORE INTO member_daily_items (member_id, item_key, sent_at) VALUES (?, ?, ?)").bind(m.id, x.k, stamp).run();
      out.sent++; await fin("sent", all.length, r.id);
    } catch (e) { out.failed++; try { await fin("failed", 0); } catch (e2) { /* ignore */ } console.warn("member daily: member failed", String(e && e.name)); }
  }
  return { status: 200, body: out };
}
