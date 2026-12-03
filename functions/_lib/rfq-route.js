/* Buyer requests routed to the matching companies (owner decision 2026-11-28). After POST /api/inquiries {kind: "rfq"} answered 201
   (functions/api/inquiries/[[path]].js, in the background):
   - REGISTERED members whose plan in force includes receiving buyer requests (the Basic plan or above, config/plans.json: «استقبال طلبات
     المشترين المطابقة لنشاطك») and whose products / activity / sector match get the FULL request by e-mail: product, quantity, sector,
     municipality / city, closing date, the details and who is asking (company or name). The buyer's e-mail and phone stay with the platform
     (an address or number typed into the details is masked): the member answers through the platform — his dashboard «طلبات واردة لي»
     (GET /api/me/requests, POST /api/me/requests/reply) — and the e-mail asks him to answer within one business day. Higher plans first
     (the Premium plan's «أولوية في توزيع طلبات المشترين»).
     His answer / quote reaches the buyer with the product, the quote and his company's name ONLY (owner 2026-11-29): an answer that
     carries a phone number, an e-mail address, a link, a social handle or «واتساب / اتصل / call + digits» is refused (400
     contact_in_text, functions/_lib/contacts.js) and nothing is sent; the buyer's e-mail never carries the supplier's address: its
     Reply-To is the platform's relay address of the thread (owner 2026-12-03, functions/_lib/relay.js: «[ref:<token>]» in the subject,
     inbox[+<token>]@reply.<site domain>), so the buyer's reply reaches the supplier through the platform automatically (the team's
     mailbox until schema/relay.sql is applied), and it ends with the line that invites the buyer to register (REGISTER_LINE).
   - a member on the «company data only» plan whose activity matches gets the TEASER with the upgrade link;
   - directory companies that are NOT registered and have an OFFICIAL company e-mail (functions/_lib/dir-contacts.js) get the TEASER only
     (the invitation; owner 2026-11-29: «هو بيشوف ان في عرض سعر بالكميه والمواصفات، وللاطلاع علي طلب عرض السعر وارسال عرضه للمشتري يرجي
     التسجيل»): the title of the request, sector, municipality, closing date and the requested ITEMS — each with its quantity + unit, its
     specifications and its delivery time when given, at most 10 lines then «و N أصناف أخرى» — and nothing else: never the buyer's name,
     company, e-mail, phone or exact address, never a budget or a price, never the request's free notes; the buyer's words are scrubbed
     of contacts and money amounts (teaserItems below). Then the line «للاطلاع على طلب عرض السعر كاملاً وإرسال عرضكم للمشتري يرجى التسجيل
     في المنصة» with the registration link (register.html#basic).
     Switch: the Pages variable RFQ_TEASER=off stops them; at most TEASER_DAILY_CAP (default 100) a Qatar day, ROUTE.maxDirectory a request,
     one a day per address. Since 2026-11-29 the members get the request at once and the directory's teasers follow ~10 minutes later from
     functions/_lib/rfq-followup.js (the request's closest directory profiles first, the maker of a named product first), with the buyer's
     closest companies, the team's list and one reminder at 48 h.
   One e-mail per request per recipient (rfq_routes is claimed BEFORE the e-mail goes out), a one-click stop link in every e-mail
   (mail-center.js: «requests» for members, «teaser» for directory companies), and a stopped address never gets that kind again.
   Without D1 / RESEND_API_KEY nothing is sent (fail soft). Never logs an address, a subject or a body. */
import { sendMail, bilingual, mailOn } from "./mail.js";
import { line, lines, rid, rateOk, keyHash, ApiError } from "./db.js";
import { tokens, norm } from "./text.js";
import { maskPII } from "./websearch.js";
import { itemNames, itemSpecs, itemsBlock, moreOf, moreItems } from "./rfq-items.js";
import { PLAN_LV } from "./opps.js";
import { SITE, qaDay, isStopped, stopParts, teamTo } from "./mail-center.js";
import { directoryContacts, domainOf } from "./dir-contacts.js";
import { quoteFields, saveQuote, quoteLines, trackLink, ordersOn, poForSupplier, noContactInQuote } from "./orders.js";
import { contactIn, scrubContacts, nameNoContact } from "./contacts.js";
import { relayHeaders, memberThread } from "./relay.js";

export const ROUTE = Object.freeze({ maxMembers: 40, maxDirectory: 10, teaserDailyCap: 100, minScore: 2, replyMax: 3000, repliesPerRoute: 5, repliesPerDay: 30 });
export const FULL_FROM = "basic";
export const EM = { DOH: ["الدوحة", "Doha"], RAY: ["الريان", "Al Rayyan"], WAK: ["الوكرة", "Al Wakrah"], KHO: ["الخور والذخيرة", "Al Khor and Al Thakhira"], SHA: ["الشمال", "Al Shamal"], USL: ["أم صلال", "Umm Salal"], DAA: ["الضعاين", "Al Daayen"], SHH: ["الشحانية", "Al Shahaniya"] };
/* the registration form's sectors (functions/_lib/inquiries.js CATEGORIES) as words a request uses */
const CAT_WORDS = { steel: ["حديد", "صلب", "معادن", "ألمنيوم", "steel", "metal", "aluminium"], wood: ["خشب", "أخشاب", "أثاث", "wood", "furniture"], plastic: ["بلاستيك", "بلاستيكية", "plastic", "pvc"],
  food: ["غذائية", "أغذية", "مواد غذائية", "food"], paper: ["ورق", "كرتون", "تغليف", "paper", "carton", "packaging"], chem: ["كيماويات", "كيميائية", "دهانات", "chemical", "paint"], oil: ["زيوت", "نفط", "بترول", "oil", "petroleum"] };
const jp = (s, d) => { try { return JSON.parse(s || "") || d; } catch (e) { return d; } };
const nowIso = () => new Date().toISOString();
const noTable = e => /no such table|no such column/i.test(String((e && e.message) || e || ""));

/* every registered member whose plan is in force, with the words of his activity (his saved company profile, else his registration) */
export async function registeredMembers(env, nowMs = Date.now(), extraSql = "", extraArgs = [], limit = 2000) {
  const t = new Date(nowMs).toISOString();
  const base = "SELECT m.id, m.email, m.name, m.company, m.plan, m.plan_until, (SELECT payload_json FROM inquiries i WHERE i.kind = 'signup' AND i.email_key = m.email ORDER BY i.created_at DESC LIMIT 1) AS reg";
  const where = " FROM members m WHERE m.plan IN ('profile', 'basic', 'premium', 'partner', 'strategic') AND (m.plan_until = '' OR m.plan_until > ?)" + extraSql + " ORDER BY m.id LIMIT " + (limit | 0);
  let rows;
  try { rows = (await env.DB.prepare(base + ", (SELECT profile_json FROM member_profiles p WHERE p.member_id = m.id) AS prof" + where).bind(t, ...extraArgs).all()).results || []; }
  catch (e) { if (!noTable(e)) throw e; rows = (await env.DB.prepare(base + where).bind(t, ...extraArgs).all()).results || []; }
  /* the owner's /admin (member_admin): a paused member gets nothing; a member he added has his sector, region and products there */
  let adm = new Map(); try { adm = new Map(((await env.DB.prepare("SELECT member_id, sector, region, products, paused FROM member_admin").all()).results || []).map(a => [a.member_id, a])); } catch (e) { adm = new Map(); }
  return rows.filter(r => !(adm.get(r.id) || {}).paused).map(r => {
    const reg = jp(r.reg, {}), prof = jp(r.prof, {}), words = [], a = adm.get(r.id) || {};
    const add = v => { for (const x of [].concat(v || [])) for (const p of String(x).split(/[،,;\n]+/)) { const s = line(p, 60); if (s && !words.includes(s)) words.push(s); } };
    add(prof.products); add(prof.activity || prof.sector);
    if (!words.length) { add(reg.products); add(reg.activity); }
    if (!words.length) { add(a.products); add(a.sector); }
    for (const c of reg.categories || []) add(CAT_WORDS[c] && CAT_WORDS[c][0]);
    return { id: r.id, email: String(r.email || "").toLowerCase(), name: r.name || "", company: r.company || reg.company || "", plan: r.plan, plan_until: r.plan_until,
      municipality: EM[reg.municipality] ? reg.municipality : EM[a.region] ? a.region : "", cats: reg.categories || [], words: words.slice(0, 24) };
  });
}

/* ---------- matching ---------- */
const toks = s => [...new Set(tokens(s))].filter(t => t.length >= 3);
/* every item of a multi-item request counts as the product (functions/_lib/rfq-items.js) */
export function rfqText(q) { return { main: norm((q.product || "") + " " + itemNames(q.items) + " " + (q.sector || "")), more: norm((q.message || "") + " " + itemSpecs(q.items)), city: norm(q.city || "") }; }
/* how strongly a company's words match a request: 2 per word in the product / sector, 1 per word only in the details, +1 for its municipality */
export function matchScore(words, cats, municipality, rt) {
  const ws = toks([].concat(words || [], ...(cats || []).map(c => CAT_WORDS[c] || [])).join(" "));
  let sc = 0;
  for (const t of ws) { if (rt.main.includes(t)) sc += 2; else if (rt.more.includes(t)) sc += 1; }
  if (sc >= ROUTE.minScore && municipality && EM[municipality] && (rt.city.includes(norm(EM[municipality][0])) || rt.city.includes(norm(EM[municipality][1])))) sc += 1;
  return sc;
}

/* ---------- the two messages ---------- */
const dateOnly = d => { const m = /(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m ? m[0] : ""; };
/* the closing date of a request: a date it names, else the form's «خلال أسبوع / أسبوعين / شهر» (Within a week / two weeks / a month) or
   «خلال N يوم» counted from the day it was sent; "" when it names none */
export function closingDate(deadline, createdIso) {
  const d = dateOnly(deadline); if (d) return d;
  const t = String(deadline || "").toLowerCase(), at = Date.parse(String(createdIso || ""));
  if (!t || !Number.isFinite(at)) return "";
  const n = /(\d{1,3})\s*(?:يوم|أيام|ايام|days?)/.exec(t);
  const days = n ? Math.min(365, +n[1]) : /أسبوعين|اسبوعين|two weeks|2 weeks/.test(t) ? 14 : /أسبوع|اسبوع|week/.test(t) ? 7 : /شهرين|two months/.test(t) ? 60 : /شهر|month/.test(t) ? 30 : 0;
  return days ? new Date(at + days * 864e5).toISOString().slice(0, 10) : "";
}
/* the teaser's title: the product asked for, without numbers (no quantity, no value), contacts or links */
export function teaserTitle(product) {
  let s = maskPII(String(product || "")).replace(/إيميل محجوب|رقم محجوب/g, " ").replace(/https?:\/\/\S+|www\.\S+/gi, " ");
  s = s.replace(/[0-9٠-٩۰-۹]+(?:[.,٫][0-9٠-٩۰-۹]+)?\s*(?:%|٪|طن|أطنان|كجم|كغ|كيلو(?:غرام)?|kg|tons?|mt|mm|cm|inch(?:es)?|ملم|مم|سم|بوصة|انش|إنش|متر|م2|م٢|m2|m|قطع[ةه]?|حبة|pcs?|pieces?|units?|وحد[ةه]|لتر|liters?|litres?|ريال قطري|aed|dhs?|usd|\$)?/gi, " ");
  s = line(s.replace(/\(\s*\)|\[\s*\]/g, " ").replace(/\s+[-–—:،,]\s*$/, ""), 90);
  return s || "طلب عرض سعر";
}
/* ---------- what an invitation may show of the request (owner 2026-11-29: «هو بيشوف ان في عرض سعر بالكميه والمواصفات، وللاطلاع علي طلب
   عرض السعر وارسال عرضه للمشتري يرجي التسجيل») ----------
   The requested ITEMS, each with its quantity + unit, its specifications and its delivery time when given — every item, at most
   TEASER.items lines, then «و N أصناف أخرى». A request without an items table: its product and quantity as one item.
   NEVER the buyer's name, company, e-mail, phone or exact address (the municipality only), never a budget or a price, never the free notes
   of the request (its «message»). An item's name and specifications are the buyer's own words, so they are scrubbed: phones, e-mails,
   links, social handles (functions/_lib/contacts.js scrubContacts) and money amounts are cut out, and each is cut to a sane length. */
export const TEASER = Object.freeze({ items: 10, name: 120, specs: 200, qty: 60, delivery: 40 });
const CUR = "درهم|دراهم|ريال|دينار|دولار|يورو|جنيه|aed|dhs?|sar|qar|omr|kwd|bhd|egp|usd|eur|gbp|\\$|€|£|د\\.إ|ر\\.س|ر\\.ق|ر\\.ع|د\\.ك";
const NUM = "[0-9٠-٩۰-۹][0-9٠-٩۰-۹.,٫٬]*(?:\\s?(?:ألف|الف|مليون|k|m))?";
const PRICE_WORD = "الميزانية|ميزانية|الميزانيه|السعر المستهدف|السعر المطلوب|السعر|سعر|بسعر|القيمة|بقيمة|التكلفة|budget|target price|unit price|price|cost|value";
const MONEY_RX = new RegExp(`(?:(?:${PRICE_WORD})[^\\n،,;.]{0,24}?)?(?:${NUM}\\s?(?:${CUR})(?![\\p{L}])|(?:${CUR})\\s?${NUM})|(?:${PRICE_WORD})\\s*[:：=]?\\s*${NUM}`, "giu");
/* a buyer's words as an invitation may show them: no contact, no money amount, one line of at most `max` characters */
export const teaserText = (s, max) => scrubContacts(String(s == null ? "" : s).replace(MONEY_RX, " "), max);
/* [{name, qty, specs, delivery}] of a request, as an invitation shows them (all of them: the caller cuts the list) */
export function teaserItems(q) {
  const items = Array.isArray(q && q.items) ? q.items : [];
  const rows = items.length ? items : [{ name: q && q.product, qty: q && q.quantity }];
  return rows.map(it => {
    const qty = it && it.qty != null && it.qty !== "" ? teaserText(`${it.qty}${it.unit ? " " + it.unit : ""}`, TEASER.qty) : "";
    return { name: teaserText(it && it.name, TEASER.name), qty, specs: teaserText(it && it.specs, TEASER.specs), delivery: teaserText(it && it.delivery, TEASER.delivery) };
  }).filter(it => it.name);
}
const DLV_EN = { "خلال أسبوع": "within a week", "خلال أسبوعين": "within two weeks", "خلال شهر": "within a month" };
/* the items block of an invitation in one language ("" when the request names no product) */
export function teaserItemsBlock(q, en = false) {
  const all = teaserItems(q), rows = all.slice(0, TEASER.items), more = all.length - rows.length;
  if (!rows.length) return "";
  const L = rows.map((it, i) => `${i + 1}. ${[it.name, it.qty ? (en ? "Quantity: " : "الكمية: ") + it.qty : "", it.specs ? (en ? "Specifications: " : "المواصفات: ") + it.specs : "",
    it.delivery ? (en ? "Delivery: " + (DLV_EN[it.delivery] || it.delivery) : "وقت التوريد: " + it.delivery) : ""].filter(Boolean).join(" — ")}`);
  if (more > 0) L.push(en ? `and ${more} more item${more === 1 ? "" : "s"}` : moreItems(more).trim());
  return (en ? `Requested items (${all.length}):` : `الأصناف المطلوبة (${all.length}):`) + "\n" + L.join("\n");
}
/* the invitation's last line and its registration link (the plan that receives buyer requests) */
export const TEASER_CTA = Object.freeze({
  ar: "للاطلاع على طلب عرض السعر كاملاً وإرسال عرضكم للمشتري يرجى التسجيل في المنصة:",
  en: "To see the full request for quotation and send your quote to the buyer, please register on the platform:",
  arUp: "للاطلاع على طلب عرض السعر كاملاً وإرسال عرضكم للمشتري يرجى ترقية باقتكم إلى الباقة الأساسية فأعلى:",
  enUp: "To see the full request for quotation and send your quote to the buyer, please upgrade to the Basic plan or above:" });
/* the municipality a free delivery place names («المنطقة الصناعية، الدوحة» → Doha), or null: an invitation never shows the place itself */
export function municipalityIn(city) {
  const c = norm(String(city || "")); if (!c) return null;
  for (const k of Object.keys(EM)) if (c.includes(norm(EM[k][0])) || new RegExp("(^|[^a-z])" + norm(EM[k][1]) + "([^a-z]|$)").test(c)) return EM[k];
  return null;
}
const ASK = q => line(q.company, 160); // the asking company; a private buyer's own name is not passed on
export function fullMessage(q, member, stop) {
  const em = EM[q.municipality] || null, city = line(q.city, 100), dl0 = dateOnly(q.deadline), dl = dl0 || (q.closes ? `${line(q.deadline, 60)} (${q.closes})` : line(q.deadline, 60));
  const det = lines(maskPII(q.message || ""), 2500), dash = SITE + "/dashboard.html#myrfq";
  const ar = [`طلب عرض سعر جديد يطابق نشاط ${line(member.company, 160) || "شركتكم"} — رقم الطلب ${q.ref}`, "",
    ...(q.items && q.items.length ? [itemsBlock(q.items, "ar", maskPII)] : [`المنتج المطلوب: ${line(q.product, 200)}`, `الكمية: ${line(q.quantity, 100) || "غير محددة"}`]), `القطاع: ${line(q.sector, 100) || "غير محدد"}`,
    `المدينة / البلدية: ${city || (em ? em[0] : "غير محددة")}`, `آخر موعد: ${dl || "غير محدد"}`, `الجهة الطالبة: ${ASK(q) || "مشترٍ عبر المنصة"}`,
    ...(det ? ["", "تفاصيل الطلب:", det] : []), "",
    `ردّوا على الطلب من لوحة المصنع في المنصة («طلبات واردة لي») خلال يوم عمل واحد؛ يصل ردّكم إلى المشتري مباشرة عبر المنصة:\n${dash}`].join("\n");
  const en = [`A new request for quotation matches the activity of ${line(member.company, 160) || "your company"} — reference ${q.ref}`, "",
    ...(q.items && q.items.length ? [itemsBlock(q.items, "en", maskPII)] : [`Product: ${line(q.product, 200)}`, `Quantity: ${line(q.quantity, 100) || "not given"}`]), `Sector: ${line(q.sector, 100) || "not given"}`,
    `City / municipality: ${city || (em ? em[1] : "not given")}`, `Closing date: ${dl || "not given"}`, `Requested by: ${ASK(q) || "a buyer through the platform"}`,
    ...(det ? ["", "Details:", det] : []), "",
    `Answer from your factory dashboard on the platform («Requests for me») within one business day; your answer reaches the buyer directly through the platform:\n${dash}`].join("\n");
  return { subject: `طلب عرض سعر يطابق نشاطكم: ${line(q.product, 80)}${moreOf(q.items)} · ${q.ref}`, ...bilingual({ lang: "ar", ar, en, stop,
    footAr: "منصة صنع في قطر — وصلتكم هذه الرسالة لأن نشاط شركتكم المسجّل في المنصة يطابق الطلب.",
    footEn: "Made in Qatar Gate — you received this because your company's registered activity matches the request.",
    button: { url: dash, ar: "الرد على الطلب", en: "Answer the request" } }) };
}
/* reminder = true: the one reminder 48 h later (functions/_lib/rfq-followup.js), same facts */
export function teaserMessage(q, rec, stop, upgrade, reminder) {
  const title = teaserTitle(q.product) + moreOf(q.items), titleEn = teaserTitle(q.product) + moreOf(q.items, true), em = EM[q.municipality] || null, dl = q.closes || dateOnly(q.deadline);
  /* the municipality only, never the buyer's address: the form's municipality, else an municipality named in the delivery place, else the country */
  const region = em || municipalityIn(q.city) || ["قطر", "Qatar"];
  const sector = line(q.sector, 80) || line(rec.sector, 80);
  const reg = SITE + "/register.html#basic";
  const ia = teaserItemsBlock(q, false), ie = teaserItemsBlock(q, true);
  const ar = [...(reminder ? ["تذكير: هذا الطلب ما زال مفتوحاً ولم يصله رد بعد.", ""] : []), `طلب عرض سعر جديد على منصة صنع في قطر قد يهم ${line(rec.company || rec.name, 160) || "شركتكم"}`, "",
    `الطلب: ${title}`, `القطاع: ${sector || "غير محدد"}`, `البلدية: ${region[0]}`, `آخر موعد: ${dl || "غير محدد"}`, ...(ia ? ["", ia] : []), "",
    (upgrade ? TEASER_CTA.arUp : TEASER_CTA.ar) + "\n" + reg, "",
    upgrade ? "بعد الترقية تصلكم طلبات المشترين كاملة (الجهة الطالبة والتفاصيل)، وتردّون على هذا الطلب بعرض سعركم من لوحة المصنع («طلبات واردة لي») خلال يوم عمل واحد."
      : "بعد إنشاء الحساب يصلكم هذا الطلب كاملاً في لوحة المصنع («طلبات واردة لي») وتردّون عليه بعرض سعركم خلال يوم عمل واحد، وتصلكم الطلبات المطابقة لنشاطكم أولاً بأول."].join("\n");
  const en = [...(reminder ? ["Reminder: this request is still open and has no answer yet.", ""] : []), `A new request for quotation on Made in Qatar Gate that may interest ${line(rec.company || rec.name, 160) || "your company"}`, "",
    `Request: ${titleEn}`, `Sector: ${sector || "not given"}`, `Municipality: ${region[1]}`, `Closing date: ${dl || "not given"}`, ...(ie ? ["", ie] : []), "",
    (upgrade ? TEASER_CTA.enUp : TEASER_CTA.en) + "\n" + reg, "",
    upgrade ? "After the upgrade, buyer requests reach you in full (who is asking and the details), and you answer this one with your quote from your factory dashboard («Requests for me») within one business day."
      : "Once your account is created this request reaches you in full in your factory dashboard («Requests for me»), you answer it with your quote within one business day, and the requests that match your activity reach you as they come."].join("\n");
  return { subject: `${reminder ? "تذكير: " : ""}طلب عرض سعر جديد في قطاعكم: ${title}`, ...bilingual({ lang: "ar", ar, en, stop,
    footAr: upgrade ? "منصة صنع في قطر — إشعار لعضو مسجّل بطلب يطابق نشاطه." : reminder ? "منصة صنع في قطر — تذكير واحد بهذا الطلب إلى البريد الرسمي المنشور لشركتكم، ولا يتكرر." : "منصة صنع في قطر — أُرسل هذا الإشعار إلى البريد الرسمي المنشور لشركتكم، مرة واحدة لهذا الطلب.",
    footEn: upgrade ? "Made in Qatar Gate — a notice to a registered member about a request that matches his activity." : reminder ? "Made in Qatar Gate — one reminder of this request to your company's published official e-mail; it is not repeated." : "Made in Qatar Gate — this notice went to your company's published official e-mail, once for this request.",
    button: { url: reg, ar: upgrade ? "رقّوا باقتكم" : "سجّلوا شركتكم", en: upgrade ? "Upgrade your plan" : "Register your company" } }) };
}

/* ---------- the routing ---------- */
async function claim(env, ref, rec, tier, day) {
  const r = await env.DB.prepare("INSERT OR IGNORE INTO rfq_routes (inquiry_ref, to_email, member_id, company, tier, day, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'claimed', ?)")
    .bind(ref, rec.email, rec.member_id || "", line(rec.company || rec.name, 160), tier, day, nowIso()).run();
  return !!(r && r.meta && r.meta.changes);
}
const done = (env, ref, email, status, id) => env.DB.prepare("UPDATE rfq_routes SET status = ?, mail_id = ? WHERE inquiry_ref = ? AND to_email = ?").bind(status, id || "", ref, email).run();
export const teaserCap = env => { const n = parseInt(String((env && env.TEASER_DAILY_CAP) || ""), 10); return n >= 0 && n <= 2000 ? n : ROUTE.teaserDailyCap; };
export const teasersOn = env => String((env && env.RFQ_TEASER) || "on").trim().toLowerCase() !== "off";

/* the directory teasers sent on one Qatar day (the first teasers and the 48 h reminders of functions/_lib/rfq-followup.js share the cap) */
export async function directorySentToday(env, day) {
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM rfq_routes WHERE day = ? AND member_id = '' AND tier = 'teaser' AND status != 'failed'").bind(day).first("n");
  let r = 0; try { r = await env.DB.prepare("SELECT COUNT(*) AS n FROM rfq_followups WHERE day = ? AND kind = 'reminder' AND status IN ('claimed', 'sent')").bind(day).first("n"); } catch (e) { r = 0; }
  return (n || 0) + (r || 0);
}
/* one directory address already got a teaser or a reminder on this Qatar day */
export async function sentToAddressOn(env, email, day) {
  if (await env.DB.prepare("SELECT 1 AS x FROM rfq_routes WHERE to_email = ? AND day = ? AND member_id = '' AND status != 'failed'").bind(email, day).first("x")) return true;
  try { return !!(await env.DB.prepare("SELECT 1 AS x FROM rfq_followups WHERE to_email = ? AND day = ? AND kind = 'reminder' AND status IN ('claimed', 'sent')").bind(email, day).first("x")); } catch (e) { return false; }
}
/* one request's row → the fields the messages use (closes = its closing date, given or counted from «خلال أسبوع …») */
export function requestFromRow(row) {
  if (!row || row.kind !== "rfq") return null;
  const f = jp(row.payload_json, {});
  return { ref: row.ref, product: f.product || row.subject, items: Array.isArray(f.items) ? f.items : [], quantity: f.quantity, city: f.city, sector: f.sector, deadline: f.deadline, message: f.message || row.message,
    name: f.name || row.name, company: f.company || row.company, municipality: row.municipality || "", buyer: String(row.email || "").toLowerCase(), lang: row.lang === "en" ? "en" : "ar",
    status: row.status || "", created_at: row.created_at || "", closes: closingDate(f.deadline, row.created_at) };
}
export const REQUEST_COLS = "ref, kind, status, name, company, email, municipality, subject, message, payload_json, lang, created_at";
export async function requestOf(env, ref) {
  return requestFromRow(await env.DB.prepare(`SELECT ${REQUEST_COLS} FROM inquiries WHERE ref = ?`).bind(ref).first());
}

/* routes one request (its row in inquiries) → {members, full, teaser, directory, skipped…}. Never throws on a missing table.
   opts: directory (default true; false = the registered members only: the directory's teasers wait ~10 minutes, rfq-followup.js),
   first (directory entries to invite before the word matches: the request's closest directory profiles, the maker of a named product
   first), members (the registered members, read once by a caller that routes many requests), contacts (tests: their own list). */
export async function routeRequest(env, ref, opts = {}) {
  const out = { ok: true, ref, full: 0, teaser_members: 0, directory: 0, stopped: 0, already: 0, failed: 0, capped: 0, busy: 0 };
  if (!env || !env.DB) return { ...out, ok: false, skipped: "db_off" };
  if (!mailOn(env)) return { ...out, ok: false, skipped: "mail_off" };
  const nowMs = opts.nowMs || Date.now(), day = qaDay(nowMs);
  try {
    const q = await requestOf(env, ref);
    if (!q) return { ...out, ok: false, skipped: "not_rfq" };
    const rt = rfqText(q);
    const all = opts.members || await registeredMembers(env, nowMs);
    const members = all.filter(m => m.email && m.email !== q.buyer)
      .map(m => ({ ...m, score: matchScore(m.words, m.cats, m.municipality, rt) })).filter(m => m.score >= ROUTE.minScore)
      .sort((a, b) => (PLAN_LV[b.plan] || 0) - (PLAN_LV[a.plan] || 0) || b.score - a.score).slice(0, ROUTE.maxMembers);
    for (const m of members) {
      const full = (PLAN_LV[m.plan] || 0) >= PLAN_LV[FULL_FROM];
      if (opts.routed && opts.routed.has(m.email)) { out.already++; continue; }
      if (await isStopped(env, m.email, "requests")) { out.stopped++; continue; }
      if (!(await claim(env, q.ref, { email: m.email, member_id: m.id, company: m.company, name: m.name }, full ? "full" : "teaser", day))) { out.already++; continue; }
      const sp = await stopParts(env, "requests", m.email);
      const msg = full ? fullMessage(q, m, sp.stop) : teaserMessage(q, m, sp.stop, true);
      const r = await sendMail(env, { to: m.email, id: "rfq-" + q.ref + "-" + m.id, subject: msg.subject, text: msg.text, html: msg.html, headers: sp.headers,
        log: { kind: full ? "rfq_full" : "rfq_teaser", company: m.company, what: (full ? "طلب عرض سعر كامل / Full RFQ " : "إشعار طلب (ترقية) / RFQ notice (upgrade) ") + q.ref } });
      await done(env, q.ref, m.email, r.sent ? "sent" : "failed", r.id);
      if (r.sent) { if (full) out.full++; else out.teaser_members++; } else out.failed++;
    }
    if (opts.directory !== false) await teaseDirectory(env, q, all, opts, out, day);
    return out;
  } catch (e) { if (noTable(e)) return { ...out, ok: false, skipped: "store_off" }; throw e; }
}

/* directory companies that are not registered: the teaser only, at their official address, under the switch and the daily cap; one per
   request per address, one a day per address (another request's teaser the same day waits: that request is not sent to it) */
async function teaseDirectory(env, q, all, opts, out, day) {
  if (!teasersOn(env)) return;
  const rt = rfqText(q);
  const memberDomains = new Set(all.map(m => m.email.split("@")[1]).filter(Boolean));
  const memberNames = new Set(all.map(m => norm(m.company)).filter(Boolean));
  const usable = c => !memberDomains.has(c.email.split("@")[1]) && !memberDomains.has(domainOf(c.website)) && !memberNames.has(norm(c.name)) && !memberNames.has(norm(c.name_ar)) && c.email !== q.buyer;
  const first = directoryContacts(opts.first || []).filter(usable);
  const scored = directoryContacts(opts.contacts).filter(usable)
    .map(c => ({ ...c, score: matchScore([c.products, c.sector].filter(Boolean), [], c.municipality, rt) })).filter(c => c.score >= ROUTE.minScore)
    .sort((a, b) => b.score - a.score);
  const seen = new Set(), list = [];
  for (const c of [...first, ...scored]) if (!seen.has(c.email) && list.length < ROUTE.maxDirectory) { seen.add(c.email); list.push(c); }
  const cap = teaserCap(env);
  for (const c of list) {
    if ((await directorySentToday(env, day)) >= cap) { out.capped++; continue; }
    if (await isStopped(env, c.email, "teaser")) { out.stopped++; continue; }
    if (await env.DB.prepare("SELECT 1 AS x FROM rfq_routes WHERE inquiry_ref = ? AND to_email = ?").bind(q.ref, c.email).first("x")) { out.already++; continue; }
    if (await sentToAddressOn(env, c.email, day)) { out.busy++; continue; }
    if (!(await claim(env, q.ref, { email: c.email, member_id: "", company: c.name }, "teaser", day))) { out.already++; continue; }
    const sp = await stopParts(env, "teaser", c.email);
    const msg = teaserMessage(q, { company: c.name, sector: c.sector }, sp.stop, false);
    const r = await sendMail(env, { to: c.email, id: "rfqt-" + q.ref + "-" + (await keyHash(env, c.email)).slice(0, 12), subject: msg.subject, text: msg.text, html: msg.html, headers: sp.headers,
      log: { kind: "rfq_teaser", company: c.name, what: "دعوة لطلب عرض سعر (الأصناف والكميات والمواصفات + رابط التسجيل) / RFQ invitation (items, quantities, specifications + registration link) " + q.ref } });
    await done(env, q.ref, c.email, r.sent ? "sent" : "failed", r.id);
    if (r.sent) out.directory++; else out.failed++;
  }
}

/* ---------- the member's side: GET /api/me/requests, POST /api/me/requests/reply ---------- */
/* the requests routed to the member (by his account, or to his address before he registered), the newest first */
export async function memberRequests(env, m, plan, nowMs = Date.now()) {
  const since = new Date(nowMs - 90 * 864e5).toISOString(), full = (PLAN_LV[plan] || 0) >= PLAN_LV[FULL_FROM];
  const rs = (await env.DB.prepare("SELECT r.inquiry_ref, r.tier, r.replies, r.replied_at, r.created_at, i.subject, i.payload_json, i.municipality, i.name, i.company FROM rfq_routes r JOIN inquiries i ON i.ref = r.inquiry_ref WHERE (r.member_id = ? OR r.to_email = ?) AND r.status = 'sent' AND r.created_at > ? ORDER BY r.created_at DESC LIMIT 100")
    .bind(m.id, String(m.email || "").toLowerCase(), since).all()).results || [];
  const seen = new Set(), on = full && (await ordersOn(env)), extra = new Map();
  if (on) for (const r of rs) if (!extra.has(r.inquiry_ref)) {
    const q = await env.DB.prepare("SELECT price, currency, created_at FROM rfq_quotes WHERE inquiry_ref = ? AND member_id = ? ORDER BY created_at DESC LIMIT 1").bind(r.inquiry_ref, m.id).first();
    extra.set(r.inquiry_ref, { quote: q || null, po: await poForSupplier(env, r.inquiry_ref, m.id) });
  }
  /* «رسالة للمشتري» (owner 2026-12-03, functions/_lib/relay.js): the thread with the buyer once the member answered the request */
  if (full) for (const r of rs) if (!(extra.get(r.inquiry_ref) || {}).thread && ((r.replies || 0) > 0 || (extra.get(r.inquiry_ref) || {}).quote || (extra.get(r.inquiry_ref) || {}).po)) {
    const th = await memberThread(env, m, plan, r.inquiry_ref);
    if (th) extra.set(r.inquiry_ref, { ...(extra.get(r.inquiry_ref) || {}), thread: th });
  }
  return rs.filter(r => !seen.has(r.inquiry_ref) && seen.add(r.inquiry_ref)).map(r => {
    const f = jp(r.payload_json, {}), base = { ref: r.inquiry_ref, at: r.created_at, replies: r.replies || 0, replied_at: r.replied_at || "", title: teaserTitle(f.product || r.subject) + moreOf(f.items),
      sector: line(f.sector, 100), municipality: r.municipality || "", deadline: dateOnly(f.deadline) };
    /* a plan without the full request: what the invitation shows (the items with quantity, specifications and delivery time — never the
       buyer, a contact, a price or the free notes) and the upgrade link */
    if (!full) { const its = teaserItems({ items: f.items, product: f.product || r.subject, quantity: f.quantity }); return { ...base, locked: true, register: "register.html#basic", items: its.slice(0, TEASER.items), items_more: Math.max(0, its.length - TEASER.items) }; }
    return { ...base, product: line(f.product || r.subject, 200), quantity: line(f.quantity, 100), city: line(f.city, 100), deadline_text: line(f.deadline, 60),
      details: lines(maskPII(f.message || ""), 2500), items: (Array.isArray(f.items) ? f.items : []).map(it => ({ ...it, ...(it.specs ? { specs: line(maskPII(String(it.specs)), 500) } : {}) })), from: line(f.company || r.company, 160),
      quotes_on: !!on, ...(extra.get(r.inquiry_ref) || {}) };
  });
}

/* the two lines every quote / answer e-mail to a buyer ends with (and the tracking page shows the second: data/orders.js). RELAY_REPLY is
   the first one once the automatic relay works (owner 2026-12-03, functions/_lib/relay.js); BUYER_REPLY stays for a platform where
   schema/relay.sql is not applied yet (the reply then reaches the team's mailbox) */
export const RELAY_REPLY = Object.freeze({
  ar: "ردّك على هذا البريد يصل للمورّد عبر المنصة، وتستطيع أيضاً مراسلته من صفحة متابعة طلبك. لا تكتب بيانات تواصل: الرسالة التي فيها رقم هاتف أو بريد أو رابط لا تُنقل.",
  en: "Your reply to this e-mail reaches the supplier through the platform; you can also write to him on your request's tracking page. Do not write contact details: a message with a phone number, an e-mail address or a link is not passed on." });
export const BUYER_REPLY = Object.freeze({
  ar: "للاستفسار عن هذا العرض أو الرد على المورّد ردّوا على هذه الرسالة: يصل ردّكم إلى فريق المنصة ويُنقل إلى المورّد عبرها.",
  en: "To ask about this quote or answer the supplier, reply to this e-mail: your reply reaches the platform's team and is passed on to the supplier through the platform." });
export const REGISTER_LINE = Object.freeze({
  ar: "للتعامل المباشر مع المورّدين، واستلام عروض أسعار أكثر، ومتابعة المناقصات، يرجى التسجيل في المنصة:",
  en: "For direct dealing with suppliers, more quotes and following tenders, please register on the platform:" });
export const REGISTER_URL = SITE + "/register.html";
export async function replyRequest(env, m, plan, body, nowMs = Date.now()) {
  if ((PLAN_LV[plan] || 0) < PLAN_LV[FULL_FROM]) throw new ApiError(403, "plan", "الرد على طلبات المشترين لمشتركي الباقة الأساسية فأعلى / Answering buyer requests is for the Basic plan or above", { register: "register.html#basic" });
  const ref = line(body && body.ref, 40), msg = lines(body && body.message, ROUTE.replyMax + 1);
  if (!/^MQA-\d{4}-\d{6,}$/.test(ref)) throw new ApiError(400, "bad_ref", "رقم الطلب غير صحيح / Invalid request reference");
  if (msg.length < 10) throw new ApiError(400, "message_required", "اكتب ردّك (10 أحرف على الأقل) / Write your answer (at least 10 characters)");
  if (msg.length > ROUTE.replyMax) throw new ApiError(413, "too_long", "الرد طويل جداً / The answer is too long", { max: ROUTE.replyMax });
  /* no contact details in a quote or a written answer (owner 2026-11-29): a phone number, an e-mail address, a link, a social handle or
     «واتساب / اتصل / call + digits» → refused whole, before anything is stored or sent (functions/_lib/contacts.js) */
  if (contactIn(msg)) throw noContactInQuote("message");
  const route = await env.DB.prepare("SELECT inquiry_ref, to_email, replies FROM rfq_routes WHERE inquiry_ref = ? AND (member_id = ? OR to_email = ?) AND status = 'sent' LIMIT 1").bind(ref, m.id, String(m.email || "").toLowerCase()).first();
  if (!route) throw new ApiError(404, "not_found", "هذا الطلب لم يصلك / This request was not sent to you");
  if ((route.replies || 0) >= ROUTE.repliesPerRoute) throw new ApiError(429, "reply_limit", "وصلت لحد الردود على هذا الطلب / You reached the limit of answers to this request", { limit: ROUTE.repliesPerRoute });
  if (!(await rateOk(env, "rfqreply|" + (await keyHash(env, m.id)), ROUTE.repliesPerDay, 86400, nowMs))) throw new ApiError(429, "rate_limited", "ردود كثيرة اليوم، حاول غداً / Too many answers today, try tomorrow");
  const q = await env.DB.prepare("SELECT ref, email, name, lang, payload_json, subject FROM inquiries WHERE ref = ? AND kind = 'rfq'").bind(ref).first();
  if (!q || !q.email) throw new ApiError(404, "not_found", "الطلب غير موجود / Request not found");
  /* a quote (owner 2026-11-29): with a price the answer is a quote the buyer can accept on his tracking page (functions/_lib/orders.js) */
  const qf = quoteFields(body || {}), quoting = !!qf && (await ordersOn(env));
  if (!mailOn(env)) throw new ApiError(503, "mail_off", "إرسال الرسائل غير مفعّل بعد، وما انرسل شي / Sending e-mail is not switched on yet — nothing was sent");
  const f = jp(q.payload_json, {}), who = line(nameNoContact(m.company), 160) || line(nameNoContact(m.name), 120) || "عضو في المنصة";
  /* the thread's relay address in Reply-To and its token in the subject (owner 2026-12-03); null = the team's mailbox, as before */
  const rel = await relayHeaders(env, ref, m.id, "buyer", nowMs);
  const track = quoting || rel ? await trackLink(env, ref) : "";
  /* the buyer gets ONLY the product, the quote (price, minimum order, lead time, validity, the supplier's notes) and the supplier's
     company name — never the supplier's mailbox or phone: the reply goes to the platform's relay address of the thread (Reply-To), not to the supplier,
     and the last line invites the buyer to register (owner 2026-11-29) */
  const items = Array.isArray(f.items) ? f.items : [], ib = l => { const b = itemsBlock(items, l, s => scrubContacts(s, 500)); return b ? "\n" + b : ""; };
  const qa = quoting ? `\n\nعرض السعر:\n${quoteLines(qf, false)}` : "", qe = quoting ? `\n\nThe quote:\n${quoteLines(qf, true)}` : "";
  const ta = quoting ? `\n\nللموافقة على العرض (يصدر أمر شراء) أو رفضه، أو لمراسلة المورّد، افتح صفحة متابعة طلبك:\n${track}` : rel ? `\n\nلمراسلة المورّد افتح صفحة متابعة طلبك:\n${track}` : "";
  const te = quoting ? `\n\nTo accept the quote (a purchase order is issued) or decline it, or to write to the supplier, open your request's tracking page:\n${track}` : rel ? `\n\nTo write to the supplier, open your request's tracking page:\n${track}` : "";
  const RL = rel ? RELAY_REPLY : BUYER_REPLY;
  const ar = `${quoting ? "عرض سعر من" : "ردّ من"} ${who} على طلبكم ${ref}\n\nالطلب: ${line(f.product || q.subject, 200)}${moreOf(f.items)}${ib("ar")}${qa}\n\n${quoting ? "ملاحظات المورّد" : "ردّ المورّد"}:\n${msg}${ta}\n\n${RL.ar}\n\n${REGISTER_LINE.ar}\n${REGISTER_URL}`;
  const en = `${quoting ? "A quote from" : "An answer from"} ${who} on your request ${ref}\n\nRequest: ${line(f.product || q.subject, 200)}${moreOf(f.items, true)}${ib("en")}${qe}\n\n${quoting ? "The supplier's notes" : "The supplier's answer"}:\n${msg}${te}\n\n${RL.en}\n\n${REGISTER_LINE.en}\n${REGISTER_URL}`;
  const mail = bilingual({ lang: q.lang === "en" ? "en" : "ar", ar, en, footAr: "منصة صنع في قطر — وصل هذا الرد عبر المنصة من عضو مسجّل يطابق نشاطه طلبكم.", footEn: "Made in Qatar Gate — this answer came through the platform from a registered member whose activity matches your request." });
  const id = rid(16);
  const subj = (q.lang === "en" ? `Answer to your request ${ref} from ${who}` : `رد على طلبكم ${ref} من ${who}`).slice(0, rel ? 150 : 200) + (rel ? " " + rel.tag : "");
  const r = await sendMail(env, { to: q.email, id: "rfqr-" + id, replyTo: rel ? rel.replyTo : teamTo(env), subject: subj, text: mail.text, html: mail.html,
    log: { kind: "rfq_reply", company: who, what: "رد عضو على طلب مشترٍ / A member's answer to a buyer " + ref } });
  await env.DB.prepare("INSERT INTO rfq_replies (id, inquiry_ref, member_id, message, status, mail_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, ref, m.id, msg, r.sent ? "sent" : "failed", r.sent ? r.id : "", new Date(nowMs).toISOString()).run();
  if (!r.sent) throw new ApiError(502, "send_failed", "ما انرسل الرد: مزوّد البريد رفض الرسالة أو ما ردّ / Not sent: the mail provider refused it or did not answer");
  await env.DB.prepare("UPDATE rfq_routes SET replies = replies + 1, replied_at = ? WHERE inquiry_ref = ? AND to_email = ?").bind(new Date(nowMs).toISOString(), ref, route.to_email).run();
  const quoteId = quoting ? await saveQuote(env, { ref, member: m, q: qf, note: msg, replyId: id, nowMs }) : null;
  return { ok: true, sent: true, ref, replies: (route.replies || 0) + 1, ...(quoteId ? { quote_id: quoteId } : {}) };
}
export { teamTo };
