/* The follow-up of a buyer request (owner 2026-11-29: «مفيش ولا طلب اترد عليه في اي منصة من اسبوع»). Before this, a request that no
   registered member matched got the buyer's «وصلنا طلبكم» and nothing else: the directory teaser went only to the few directory rows with
   a published official address whose words happened to match, nobody told the buyer anything more, nobody followed up, and a company that
   registered the next day never saw the request. Now (POST /api/mail/followup-run, .github/workflows/rfq-followup.yml every 15 minutes;
   also a small run after each new request):
   1. the request's closest profiles in the platform's directory (the build's index, functions/_gen/maryam-index.js), the MAKER of a
      product it names first (a market product → its company, data/oldprod.js MIGP2F; a «company.html#N» the market basket wrote);
   2. ~10 minutes after it arrived (so a spam request can be seen first) and only while it is open (its closing date after today — a
      request that closes today is closed: functions/_lib/open.js — at most 30 days, no member's answer yet), the directory teaser
      (rfq-route.js teaserMessage: title, sector, municipality, closing date, the requested items with quantity, specifications and delivery
      time, then «للاطلاع على طلب عرض السعر كاملاً وإرسال عرضكم للمشتري يرجى التسجيل» and the registration link; never the buyer's name,
      company, contact or exact address, never a price or the request's free notes — owner 2026-11-29) goes to
      those profiles that have an OFFICIAL company address (functions/_lib/dir-contacts.js: a role mailbox on the company's own domain,
      read on its own page; never a person, never free mail), then to the other matching directory addresses as before: one per request
      per address, one a day per address, the daily cap TEASER_DAILY_CAP, the stop link «teaser», the switch RFQ_TEASER;
   3. the buyer of a request that reached NO registered member gets ONE e-mail (his language first, then the other) with the 5 closest
      directory profiles (their public page links only, no contact), how many companies were notified, and the tracking link; a company
      that registers before the request closes (at most 30 days) gets it in full automatically (rerouteMembers below);
   4. the team's inbox (TEAM_EMAIL) gets who was notified and which close profiles have no usable address;
   5. ONE reminder teaser 48 hours after an address's first teaser while the request is still open and unanswered — never to a registered
      member, never to a stopped address, inside the same daily cap;
   6. the catch-up: the requests of the LAST 7 DAYS (sent before this existed) that are open and unanswered get steps 2–4 once.
   Every step is claimed in D1 (rfq_followups, schema/mail-center.sql, applied by the deploy workflow) BEFORE its e-mail goes out. Without
   the table, D1 or RESEND_API_KEY nothing is sent (fail soft). Never logs an address, a subject or a body.
   What starts a run: (a) .github/workflows/rfq-followup.yml POSTs /api/mail/followup-run every 15 minutes — but GitHub fires a schedule
   late or not at all (2026-11-29: not one scheduled run in 5+ hours), so (b) the page gate (functions/_middleware.js) starts followupTick
   (below) in the background when a page is answered, at most once every 4 minutes per isolate, and the tick itself runs at most once
   every FOLLOW.tickSec seconds in all (the rate table in D1), and (c) every new request starts a small run too (api/inquiries). The
   steps are claimed in D1, so the three never double a send. */
import { sendMail, bilingual, mailOn } from "./mail.js";
import { itemNames, moreOf } from "./rfq-items.js";
import { line, keyHash, rateOk } from "./db.js";
import { tokens, norm } from "./text.js";
import { isEmail } from "./inquiries.js";
import { SITE, qaDay, isStopped, stopParts, teamTo } from "./mail-center.js";
import { isClosed, lastOpenDay } from "./open.js";
import { EM, ROUTE, teaserTitle, teaserMessage, teaserCap, teasersOn, registeredMembers, routeRequest, requestOf, requestFromRow, REQUEST_COLS,
  directorySentToday, sentToAddressOn, matchScore, rfqText } from "./rfq-route.js";
import { directoryContacts } from "./dir-contacts.js";
import { dirIndex } from "./lookup.js";
import { ordersRemind } from "./orders.js";

export const FOLLOW = Object.freeze({ waitMin: 10, catchupDays: 7, openDays: 30, perCall: 5, maxPerCall: 20, buyerList: 5, candidates: 12, noAddress: 10,
  reminderHours: 48, reminderMaxDays: 5, remindersPerCall: 25, rerouteScan: 300, tickSec: 240, tickRequests: 2, tickReminders: 10 });
const CLOSED = /^(closed|blocked|spam|done|cancell?ed|answered|archived|ordered|completed)$/i;  // ordered / completed: a purchase order was issued (orders.js)
const noTable = e => /no such table|no such column/i.test(String((e && e.message) || e || ""));
const nowIso = () => new Date().toISOString();
const ago = (nowMs, ms) => new Date(nowMs - ms).toISOString();
const MIN = 60e3, HOUR = 3600e3, DAY = 864e5;
export const trackUrl = ref => `${SITE}/track.html#${ref}`;

/* ---------- 1) the directory: the closest public profiles, the maker of a named product first ---------- */
let TOK = null, TOK_OF = null;
function facRows(idx) {
  if (TOK_OF !== idx || !TOK) {
    TOK = (idx.factories || []).map(f => ({ f, toks: [...new Set(tokens([f.name, f.en, f.sector, f.products, f.about].filter(Boolean).join(" ")))], sector: norm(f.sector || "") }));
    TOK_OF = idx;
  }
  return TOK;
}
/* the profiles of the companies that make what the request names (best first) */
export function makerUrls(idx, q) {
  const out = [], add = u => { if (u && !out.includes(u)) out.push(u); };
  const text = String(q.product || "") + "\n" + itemNames(q.items) + "\n" + String(q.message || "");
  for (const m of text.matchAll(/company\.html#(x-[A-Za-z0-9%_.~-]+|\d+)/g)) add("/company.html#" + m[1]);
  const pn = norm(q.product || ""), all = norm(text);
  if (pn) for (const p of idx.products || []) {
    if (!p || !p.maker) continue;
    const k = norm(p.name || "");
    if (k && (k === pn || (k.length >= 8 && all.includes(k)))) add(p.maker);
  }
  return out.slice(0, 5);
}
/* → [{name, en, place, sector, url, path, maker, score}] — public profile pages only (never a contact) */
export function closestFactories(idx, q, max = FOLLOW.candidates) {
  if (!idx) return [];
  const makers = makerUrls(idx, q);
  const main = [...new Set(tokens((q.product || "") + " " + itemNames(q.items) + " " + (q.sector || "")))].filter(t => t.length >= 3);
  const more = [...new Set(tokens(q.message || ""))].filter(t => t.length >= 3 && !main.includes(t)).slice(0, 60);
  const sec = norm(q.sector || ""), place = EM[q.municipality] ? norm(EM[q.municipality][0]) : "";
  const out = [];
  for (const r of facRows(idx)) {
    const path = String(r.f.url || "");
    if (!/^\/company\.html#./.test(path)) continue;
    const hit = t => { if (r.toks.includes(t)) return 1; if (t.length >= 4) for (const x of r.toks) if (x.length >= 4 && (x.startsWith(t) || t.startsWith(x))) return 0.75; return 0; };
    let sc = 0;
    for (const t of main) sc += 2 * hit(t);
    for (const t of more) sc += hit(t);
    if (sec && r.sector && sec === r.sector) sc += 4;
    const mk = makers.indexOf(path);
    if (mk >= 0) sc += 100 - mk;
    else if (sc < 3) continue;                                     // at least one real word of the product / sector
    if (place && norm(r.f.place || "").includes(place)) sc += 1;
    out.push({ name: line(r.f.name, 160), en: line(r.f.en, 160), place: line(r.f.place, 100), sector: line(r.f.sector, 100), path, url: SITE + path,
      kind: r.f.kind || "", maker: mk >= 0, score: Math.round(sc * 10) / 10 });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, Math.max(0, max));
}
/* a profile's official address (dir-contacts.js), matched by its exact name (English or Arabic) */
export function contactsByName(list) {
  const m = new Map();
  for (const c of directoryContacts(list)) for (const n of [c.name, c.name_ar]) { const k = norm(n || ""); if (k && !m.has(k)) m.set(k, c); }
  return m;
}
export const contactOf = (c, by) => by.get(norm(c.en || "")) || by.get(norm(c.name || "")) || null;

/* ---------- the request's state ---------- */
export function isOpen(q, nowMs = Date.now()) {
  if (!q || CLOSED.test(String(q.status || ""))) return false;
  const at = Date.parse(q.created_at);
  if (!Number.isFinite(at) || nowMs - at > FOLLOW.openDays * DAY) return false;
  return !isClosed(q.closes, nowMs);                       // the one rule (functions/_lib/open.js): a request that closes today is closed
}
/* the last day a company that registers still gets the request: the day BEFORE its closing date (it is closed on that date), at most 30
   days after it was sent */
export function openUntil(q) {
  const at = Date.parse(q.created_at), cap = Number.isFinite(at) ? new Date(at + FOLLOW.openDays * DAY + 3 * HOUR).toISOString().slice(0, 10) : "";
  const last = lastOpenDay(q.closes);
  return last && (!cap || last < cap) ? last : cap;
}
async function answered(env, ref) {
  try { return !!(await env.DB.prepare("SELECT 1 AS x FROM rfq_replies WHERE inquiry_ref = ? AND status = 'sent' LIMIT 1").bind(ref).first("x")); } catch (e) { return false; }
}
async function reachedMember(env, ref) {
  return !!(await env.DB.prepare("SELECT 1 AS x FROM rfq_routes WHERE inquiry_ref = ? AND member_id != '' AND tier = 'full' AND status = 'sent' LIMIT 1").bind(ref).first("x"));
}
/* rfq_followups: one row per step, claimed before its e-mail */
async function claimStep(env, ref, kind, email, day) {
  const r = await env.DB.prepare("INSERT OR IGNORE INTO rfq_followups (inquiry_ref, kind, to_email, day, status, created_at) VALUES (?, ?, ?, ?, 'claimed', ?)").bind(ref, kind, email || "", day, nowIso()).run();
  return !!(r && r.meta && r.meta.changes);
}
const settleStep = (env, ref, kind, email, status, id) =>
  env.DB.prepare("UPDATE rfq_followups SET status = ?, mail_id = ? WHERE inquiry_ref = ? AND kind = ? AND to_email = ?").bind(status, id || "", ref, kind, email || "").run();

/* ---------- 3) the buyer: the closest profiles and the tracking link (once) ---------- */
const nCoAr = n => n === 1 ? "شركة واحدة" : n === 2 ? "شركتين" : n <= 10 ? `${n} شركات` : `${n} شركة`;
const hasAr = s => /[؀-ۿ]/.test(String(s || ""));
export function buyerMessage(q, list, invited) {
  const title = teaserTitle(q.product) + moreOf(q.items), titleEn = teaserTitle(q.product) + moreOf(q.items, true), until = openUntil(q), track = trackUrl(q.ref), name = line(q.name, 60);
  const rowsAr = list.map(c => `• ${c.name}${c.place ? " — " + c.place : ""}: ${c.url}`).join("\n");
  const rowsEn = list.map(c => `• ${c.en || c.name}${c.place && !hasAr(c.place) ? " — " + c.place : ""}: ${c.url}`).join("\n");
  const ar = [`مرحباً${name ? " " + name : ""}،\nطلبكم ${q.ref} (${title}) لم تطابقه بعد شركة مسجّلة في منصة صنع في قطر تستقبل طلبات المشترين، فبحثنا لكم في دليل المنصة. هذه أقرب الشركات إلى طلبكم:`, "",
    rowsAr, "",
    (invited > 0 ? `أرسلنا إشعاراً بطلبكم (دون بياناتكم) إلى ${nCoAr(invited)} يطابق نشاطها طلبكم، ودعوناها إلى التسجيل في المنصة للرد عليكم. ` : "")
      + `وإذا سجّلت في المنصة أي شركة يطابق نشاطها طلبكم حتى ${until}، يصلها طلبكم كاملاً تلقائياً، ويصلكم ردّها على هذا البريد.`, "",
    `لمتابعة طلبكم أو الاستفسار عنه:\n${track}`, "",
    "الروابط أعلاه صفحات الشركات العامة في دليل المنصة. بيانات تواصلكم تبقى لدى المنصة ولا تُرسل إلى أي شركة. لإضافة تفاصيل إلى الطلب ردّوا على هذه الرسالة."].join("\n");
  const en = [`Hello${name ? " " + name : ""},\nNo company registered on Made in Qatar Gate to receive buyer requests matches your request ${q.ref} (${titleEn}) yet, so we searched the platform's directory. These are the companies closest to your request:`, "",
    rowsEn, "",
    (invited > 0 ? `We sent a notice of your request (without your details) to ${invited === 1 ? "one company" : invited + " companies"} whose activity matches it and invited ${invited === 1 ? "it" : "them"} to register on the platform to answer you. ` : "")
      + `If a company whose activity matches your request registers on the platform by ${until}, your full request reaches it automatically and its answer comes to this e-mail.`, "",
    `To follow up on your request or ask about it:\n${track}`, "",
    "The links above are the companies' public pages in the platform's directory. Your contact details stay with the platform and are not sent to any company. To add details to the request, reply to this e-mail."].join("\n");
  return { subject: q.lang === "en" ? `Companies close to your request ${q.ref} — Made in Qatar Gate` : `شركات قريبة من طلبكم ${q.ref} — منصة صنع في قطر`,
    ...bilingual({ lang: q.lang, ar, en, footAr: "منصة صنع في قطر — وصلتكم هذه الرسالة مرة واحدة لأنكم أرسلتم طلب عرض سعر عبر المنصة.",
      footEn: "Made in Qatar Gate — you received this once because you sent a request for quotation through the platform." }) };
}

/* ---------- 4) the team: who was notified, who has no usable address ---------- */
export function teamListMessage(q, { invited, noAddress, matched, buyer }) {
  const title = teaserTitle(q.product) + moreOf(q.items);
  const inv = invited.map(x => `• ${x.company || "-"} — ${x.email}${x.url ? " — " + x.url : ""}${x.maker ? " (صاحب المنتج المطلوب / maker of the product)" : ""}${x.reminder ? " — تذكير / reminder" : ""}`).join("\n") || "—";
  const none = noAddress.map(x => `• ${x.name}${x.en && x.en !== x.name ? " (" + x.en + ")" : ""} — ${x.url}${x.maker ? " (صاحب المنتج المطلوب / maker of the product)" : ""}`).join("\n") || "—";
  const text = [`طلب عرض السعر ${q.ref}: ${title}`, `القطاع / Sector: ${line(q.sector, 100) || "-"} · آخر موعد / Closing: ${q.closes || "-"} · المتابعة / Track: ${trackUrl(q.ref)}`,
    matched ? "وصل الطلب كاملاً إلى شركات مسجّلة يطابق نشاطها. / The full request reached matching registered members." : "لا توجد شركة مسجّلة يطابق نشاطها هذا الطلب. / No registered member matches this request.", "",
    `وصلتها دعوة الطلب (الأصناف بالكمية والمواصفات + رابط التسجيل، دون بيانات المشتري) — ${invited.length} / Invited (items with quantity and specifications + registration link, no buyer data):`, inv, "",
    `أقرب الشركات في الدليل وليس لها بريد رسمي منشور يمكن مراسلته — ${noAddress.length} / Close directory profiles with no usable official address:`, none,
    "يمكن للفريق التواصل معها بنفسه، أو إضافة بريدها الرسمي المنشور على موقعها إلى الدليل (official_email في data/factories.js، ثم tools/dir_contacts.py). / The team may contact them itself, or add the official address their own site publishes.", "",
    buyer ? "المشتري وصله بريد بأقرب الشركات ورابط متابعة الطلب. / The buyer received the closest companies and the tracking link."
      : matched ? "" : "المشتري لم يصله بريد الشركات القريبة (لا توجد شركات قريبة في الدليل، أو بريده غير صالح). / The buyer did not get the list (no close profiles, or no valid address).",
    "بعد 48 ساعة يصل تذكير واحد للشركات التي وصلها الإشعار إن بقي الطلب مفتوحاً دون رد. / One reminder follows after 48 hours while the request stays open and unanswered."].join("\n");
  return { subject: `[متابعة طلب] ${q.ref}: إشعار ${invited.length} شركة من الدليل${buyer ? " + أقرب الشركات للمشتري" : ""} / Follow-up of ${q.ref}`,
    text, html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:14px;line-height:1.8;white-space:pre-wrap">${text.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])}</div>` };
}

/* ---------- one request's follow-up: steps 2–4 ---------- */
export async function followUpRequest(env, q, { nowMs = Date.now(), members, contacts } = {}) {
  const out = { ref: q.ref, invited: 0, buyer: false, team: false, capped: false };
  const day = qaDay(nowMs);
  let idx = null; try { idx = await dirIndex(env, SITE); } catch (e) { idx = null; }
  const cands = closestFactories(idx, q);
  const by = contactsByName(contacts);
  const first = [], urlOf = new Map();
  for (const c of cands) { const k = contactOf(c, by); if (k) { first.push(k); urlOf.set(k.email, c); } }
  const r = await routeRequest(env, q.ref, { nowMs, members, first, contacts });
  if (r.capped) { out.capped = true; return out; }                                        // the rest waits for tomorrow's cap
  const rows = (await env.DB.prepare("SELECT to_email, company FROM rfq_routes WHERE inquiry_ref = ? AND member_id = '' AND tier = 'teaser' AND status = 'sent' ORDER BY created_at").bind(q.ref).all()).results || [];
  const invited = rows.map(x => { const c = urlOf.get(x.to_email); return { email: x.to_email, company: x.company, url: c ? c.url : "", maker: !!(c && c.maker) }; });
  out.invited = invited.length;
  const noAddress = cands.filter(c => !contactOf(c, by)).slice(0, FOLLOW.noAddress);
  const matched = await reachedMember(env, q.ref);
  const list = cands.slice(0, FOLLOW.buyerList);
  if (!matched && list.length && isEmail(q.buyer) && await claimStep(env, q.ref, "buyer", "", day)) {
    const m = buyerMessage(q, list, invited.length);
    const s = await sendMail(env, { to: q.buyer, id: "rfqb-" + q.ref, replyTo: teamTo(env), subject: m.subject, text: m.text, html: m.html,
      log: { kind: "rfq_buyer_list", company: line(q.company, 160), what: `أقرب ${list.length} شركات من الدليل + رابط المتابعة / The ${list.length} closest directory companies + tracking link ${q.ref}` } });
    await settleStep(env, q.ref, "buyer", "", s.sent ? "sent" : "failed", s.id);
    out.buyer = !!s.sent;
  }
  const box = teamTo(env);
  if (box && (invited.length || noAddress.length) && await claimStep(env, q.ref, "team", "", day)) {
    const m = teamListMessage(q, { invited, noAddress, matched, buyer: out.buyer });
    const s = await sendMail(env, { to: box, id: "rfqteam-" + q.ref, subject: m.subject, text: m.text, html: m.html, log: { kind: "rfq_team_list", what: `متابعة طلب / Follow-up ${q.ref}: ${invited.length} / ${noAddress.length}` } });
    await settleStep(env, q.ref, "team", "", s.sent ? "sent" : "failed", s.id);
    out.team = !!s.sent;
  }
  return out;
}

/* ---------- 3b) a company that registers while a request is open gets it in full (the buyer's e-mail says so) ---------- */
export async function rerouteMembers(env, nowMs = Date.now(), members) {
  const out = { requests: 0, sent: 0 };
  const ms = (members || []).filter(m => m.email);
  if (!ms.length) return out;
  const reqs = ((await env.DB.prepare(`SELECT ${REQUEST_COLS} FROM inquiries i WHERE i.kind = 'rfq' AND i.created_at > ? AND i.created_at < ?
      AND NOT EXISTS (SELECT 1 FROM rfq_replies p WHERE p.inquiry_ref = i.ref AND p.status = 'sent') ORDER BY i.created_at DESC LIMIT ?`)
    .bind(ago(nowMs, FOLLOW.openDays * DAY), ago(nowMs, FOLLOW.waitMin * MIN), FOLLOW.rerouteScan).all()).results || []).map(requestFromRow).filter(q => q && isOpen(q, nowMs));
  if (!reqs.length) return out;
  const routed = new Map();
  for (const x of (await env.DB.prepare("SELECT inquiry_ref, to_email FROM rfq_routes WHERE created_at > ?").bind(ago(nowMs, (FOLLOW.openDays + 1) * DAY)).all()).results || []) {
    if (!routed.has(x.inquiry_ref)) routed.set(x.inquiry_ref, new Set()); routed.get(x.inquiry_ref).add(x.to_email);
  }
  for (const q of reqs) {
    const seen = routed.get(q.ref) || new Set(), rt = rfqText(q);
    if (!ms.some(m => m.email !== q.buyer && !seen.has(m.email) && matchScore(m.words, m.cats, m.municipality, rt) >= ROUTE.minScore)) continue;
    const r = await routeRequest(env, q.ref, { nowMs, members, routed: seen, directory: false });
    out.requests++; out.sent += (r.full || 0) + (r.teaser_members || 0);
  }
  return out;
}

/* ---------- 5) one reminder teaser 48 h after an address's first one ---------- */
export async function teaserReminders(env, nowMs = Date.now(), members = [], max = FOLLOW.remindersPerCall) {
  const out = { sent: 0, skipped: 0, capped: false };
  if (!teasersOn(env)) return out;
  const day = qaDay(nowMs), cap = teaserCap(env);
  const rows = (await env.DB.prepare(`SELECT r.inquiry_ref, r.to_email, r.company FROM rfq_routes r WHERE r.member_id = '' AND r.tier = 'teaser' AND r.status = 'sent' AND r.created_at < ? AND r.created_at > ?
      AND NOT EXISTS (SELECT 1 FROM rfq_followups f WHERE f.inquiry_ref = r.inquiry_ref AND f.kind = 'reminder' AND f.to_email = r.to_email) ORDER BY r.created_at LIMIT ?`)
    .bind(ago(nowMs, FOLLOW.reminderHours * HOUR), ago(nowMs, FOLLOW.reminderMaxDays * DAY), Math.max(1, Math.min(FOLLOW.remindersPerCall, max | 0 || FOLLOW.remindersPerCall))).all()).results || [];
  if (!rows.length) return out;
  const memberDomains = new Set(members.map(m => String(m.email || "").split("@")[1]).filter(Boolean)), memberNames = new Set(members.map(m => norm(m.company)).filter(Boolean));
  const qs = new Map();
  for (const x of rows) {
    const em = String(x.to_email || "").toLowerCase();
    if (!qs.has(x.inquiry_ref)) { const q = await requestOf(env, x.inquiry_ref); qs.set(x.inquiry_ref, q && isOpen(q, nowMs) && !(await answered(env, q.ref)) ? q : null); }
    const q = qs.get(x.inquiry_ref);
    let member = memberDomains.has(em.split("@")[1]) || memberNames.has(norm(x.company));
    if (!member) { try { member = !!(await env.DB.prepare("SELECT 1 AS x FROM members WHERE email = ?").bind(em).first("x")); } catch (e) { member = false; } }
    if (!q || member || !isEmail(em) || await isStopped(env, em, "teaser")) {               // closed, answered, a member by now, or stopped: never
      if (await claimStep(env, x.inquiry_ref, "reminder", em, day)) await settleStep(env, x.inquiry_ref, "reminder", em, "none");
      out.skipped++; continue;
    }
    if (await sentToAddressOn(env, em, day)) { out.skipped++; continue; }                     // one a day per address: tomorrow
    if ((await directorySentToday(env, day)) >= cap) { out.capped = true; break; }
    if (!(await claimStep(env, x.inquiry_ref, "reminder", em, day))) continue;
    const sp = await stopParts(env, "teaser", em);
    const m = teaserMessage(q, { company: x.company }, sp.stop, false, true);
    const s = await sendMail(env, { to: em, id: "rfqr2-" + q.ref + "-" + (await keyHash(env, em)).slice(0, 12), subject: m.subject, text: m.text, html: m.html, headers: sp.headers,
      log: { kind: "rfq_reminder", company: x.company, what: "تذكير بطلب عرض سعر مفتوح (الأصناف والكميات والمواصفات + رابط التسجيل) / Reminder of an open RFQ (items, quantities, specifications + registration link) " + q.ref } });
    await settleStep(env, q.ref, "reminder", em, s.sent ? "sent" : "failed", s.id);
    if (s.sent) out.sent++; else out.skipped++;
  }
  return out;
}

/* ---------- the run: POST /api/mail/followup-run[?limit=N] (public and idempotent, like daily-run) ---------- */
export async function followUpRun(env, nowMs = Date.now(), { limit = FOLLOW.perCall, light = false, contacts, reminders } = {}) {
  if (!env || !env.DB) return { status: 503, body: { ok: false, code: "db_off" } };
  if (!mailOn(env)) return { status: 200, body: { ok: false, skipped: "mail_off" } };
  const n = Math.max(1, Math.min(FOLLOW.maxPerCall, limit | 0 || FOLLOW.perCall));
  const out = { ok: true, requests: 0, invited: 0, buyers: 0, teams: 0, closed: 0, capped: false, more: false };
  try {
    const members = await registeredMembers(env, nowMs);
    /* 2–4 and 6: the requests of the last 7 days (≥ 10 minutes old) whose follow-up was not done yet, the newest first */
    const pend = (await env.DB.prepare(`SELECT ${REQUEST_COLS} FROM inquiries i WHERE i.kind = 'rfq' AND i.created_at > ? AND i.created_at < ?
        AND NOT EXISTS (SELECT 1 FROM rfq_followups f WHERE f.inquiry_ref = i.ref AND f.kind = 'run') ORDER BY i.created_at DESC LIMIT ?`)
      .bind(ago(nowMs, FOLLOW.catchupDays * DAY), ago(nowMs, FOLLOW.waitMin * MIN), n + 1).all()).results || [];
    out.more = pend.length > n;
    for (const row of pend.slice(0, n)) {
      const q = requestFromRow(row); if (!q) continue;
      const day = qaDay(nowMs);
      if (!isOpen(q, nowMs) || await answered(env, q.ref)) {
        if (await claimStep(env, q.ref, "run", "", day)) await settleStep(env, q.ref, "run", "", "none");
        out.closed++; continue;
      }
      const r = await followUpRequest(env, q, { nowMs, members, contacts });
      out.requests++; out.invited += r.invited; if (r.buyer) out.buyers++; if (r.team) out.teams++;
      if (r.capped) { out.capped = true; out.more = false; break; }                            // today's cap is used: the rest tomorrow
      if (await claimStep(env, q.ref, "run", "", day)) await settleStep(env, q.ref, "run", "", "done");
    }
    if (!light) {
      out.rerouted = await rerouteMembers(env, nowMs, members);
      out.reminders = await teaserReminders(env, nowMs, members, reminders);
    }
    return { status: 200, body: out };
  } catch (e) {
    if (noTable(e)) return { status: 200, body: { ok: false, skipped: "store_off" } };
    throw e;
  }
}

/* ---------- the page gate's tick (functions/_middleware.js): a small run that needs no cron ---------- */
/* At most once every FOLLOW.tickSec seconds in all (one counter in the rate table in D1, whichever isolate asks): 2 requests, the companies
   that registered since, 10 reminders, and the purchase orders' one reminder (functions/_lib/orders.js) — what the 15-minute run does,
   smaller. `origin` is the site's own origin (the caller's url.origin; the directory is the build's index, so it is not fetched here).
   Returns the run's body, or null when it did not run (no D1, no mail key, inside the window, or an error). Never throws. */
export async function followupTick(env, origin, nowMs = Date.now()) {
  try {
    if (!env || !env.DB || typeof env.DB.prepare !== "function" || !mailOn(env)) return null;
    if (!(await rateOk(env, "fup|tick", 1, FOLLOW.tickSec, nowMs))) return null;
    const r = await followUpRun(env, nowMs, { limit: FOLLOW.tickRequests, reminders: FOLLOW.tickReminders });
    const body = r && r.body && typeof r.body === "object" ? r.body : null;
    if (!body || !body.ok) return body;
    let orders = null; try { orders = await ordersRemind(env, nowMs); } catch (e) { console.warn("orders reminder failed", e && e.name); }
    return { ...body, orders };
  } catch (e) { console.warn("rfq follow-up tick failed", e && e.name); return null; }
}
