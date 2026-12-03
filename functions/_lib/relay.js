/* «رسائل عبر المنصة» — the automatic relay of messages between a buyer and a supplier (owner decision 2026-12-03: «اه» to «رد المشتري
   على عرض السعر بيوصل لإيميل المنصة والفريق بينقله بإيده. أبني نقل تلقائي؟»; schema/relay.sql).
   - One THREAD per request and supplier: a registered member who answered the request from his dashboard («طلبات واردة لي», a written
     answer or a quote: rfq-route.js replyRequest) — or who holds its purchase order.
   - WEB: the buyer writes under each quote on his tracking page (track.html#<ref>&t=<sig>, the signed link of his own e-mails:
     POST /api/inquiries/<ref>/messages {t, thread, text}, functions/_lib/orders.js); the supplier writes under the request on his
     dashboard («طلبات واردة لي» and «أوامر الشراء»: POST /api/me/requests/message {ref, text}, functions/_lib/mail-api.js). Both pages show
     the thread (GET …/orders and GET /api/me/requests | /api/me/orders carry it).
   - E-MAIL: the buyer's quote e-mail and every notification below carry the thread's signed token — in the subject «[ref:<token>]»
     always, and in the Reply-To address inbox+<token>@reply.<site domain> when the Pages variable RELAY_SUBADDRESS = 1 (the owner turned
     on «Subaddressing» in Cloudflare Email Routing; without it the Reply-To is plain inbox@reply.<site domain>). worker-inbox/ queues the
     reply and functions/_lib/inbox-auto.js hands it to relayInbound() BEFORE the automatic answer: only the new text (quoted history and
     signature cut), only from the thread's buyer or supplier mailbox, never the generic answer. RELAY_EMAIL = 0 keeps the team's mailbox in
     Reply-To (a reply that reaches the team with the token in its subject is still relayed when its copy reaches the Worker).
   - token = <thread id 16><b|s><HMAC-SHA256(AUTH_SECRET, "relay|<id>|<side>") 20 hex>: lower case only (it travels in an address), one per
     side (a reply with the buyer's token must come from the buyer's mailbox, the supplier's from the supplier's).
   - Privacy (owner 2026-11-29 «اه امنع»): a message that carries a phone number, an e-mail address, a link, a social handle or «واتساب /
     اتصل / call + digits» is REFUSED whole (400 contact_in_text, functions/_lib/contacts.js; by e-mail: not relayed, the writer is told
     once a day why). The other side gets an e-mail with the text and the link back to its own page — never the writer's address, which
     never leaves the platform (From = the platform's sender, Reply-To = the platform's relay address).
   - Every message is also copied to the platform's team mailbox (TEAM_EMAIL) for monitoring — the team already gets a copy of every
     request (functions/_lib/inquiry-mail.js); RELAY_TEAM_COPY = 0 stops the copies.
   - Limits: REL below (per thread a day, per supplier an hour / a day, per side by e-mail a day); the buyer's page calls are limited by
     orders.js as well. Without the tables everything answers 503 relay_off and the pages show no message box (fail soft).
   Never logs an address, a subject or a text. */
import { ApiError, line, lines, rid, iso, rateOk } from "./db.js";
import { sendMail, bilingual, mailOn } from "./mail.js";
import { secretOf, emailKey } from "./auth.js";
import { SITE, teamTo } from "./mail-center.js";
import { contactIn, scrubLines, nameNoContact, CONTACT_MSG_TEXT } from "./contacts.js";
import { BRAND, trackLink, ordersOn } from "./orders.js";
import { PLAN_LV } from "./opps.js";

export const REL = Object.freeze({ max: 2000, min: 2, view: 100, threadDay: 60, supplierHour: 30, supplierDay: 120, mailSideDay: 20 });
export const RELAY_KIND = "relay_mail";
const FULL_FROM = "basic";
const err = (status, code, error, extra) => new ApiError(status, code, error, extra);
const jp = (s, d) => { try { return JSON.parse(s || "") || d; } catch (e) { return d; } };
const flagOff = v => /^(0|off|false|no)$/i.test(String(v == null ? "" : v).trim());
const flagOn = v => /^(1|on|true|yes)$/i.test(String(v == null ? "" : v).trim());
const closedSt = s => /^(closed|blocked|spam|cancell?ed|archived)$/i.test(String(s || ""));
export const RELAY_OFF = () => err(503, "relay_off", "الرسائل عبر المنصة غير مفعّلة بعد / messages through the platform are not enabled yet");
const noContact = field => err(400, "contact_in_text", `${CONTACT_MSG_TEXT.ar} / ${CONTACT_MSG_TEXT.en}`, { field });

/* ---------- the tables (fail soft until schema/relay.sql is applied) ---------- */
let ON = false;
export async function relayOn(env) {
  if (ON) return true;
  if (!env || !env.DB || typeof env.DB.prepare !== "function") return false;
  try {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('relay_threads', 'relay_messages')").first("n");
    ON = n === 2; return ON;
  } catch (e) { return false; }
}
export const _resetRelayOn = () => { ON = false; };

/* ---------- the signed token of a thread side ---------- */
const enc = new TextEncoder();
async function hmacHex(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
const SIDE = { buyer: "b", supplier: "s" }, SIDE_OF = { b: "buyer", s: "supplier" };
export const TOKEN_RX = /^([a-z0-9]{16})([bs])([0-9a-f]{20})$/;
export async function threadToken(env, id, side) {
  const s = secretOf(env), k = SIDE[side]; if (!s || !k || !/^[a-z0-9]{16}$/.test(String(id || ""))) return "";
  return id + k + (await hmacHex(s, "relay|" + id + "|" + side)).slice(0, 20);
}
/* → {id, side} when the token is ours, else null (a forged or damaged token) */
export async function tokenCheck(env, tok) {
  const m = TOKEN_RX.exec(String(tok || "").toLowerCase()); if (!m || !secretOf(env)) return null;
  const want = await threadToken(env, m[1], SIDE_OF[m[2]]);
  let d = want.length ^ m[0].length; for (let i = 0; i < Math.max(want.length, m[0].length); i++) d |= (want.charCodeAt(i) || 0) ^ (m[0].charCodeAt(i) || 0);
  return d === 0 ? { id: m[1], side: SIDE_OF[m[2]] } : null;
}
export const subjectTag = tok => (tok ? `[ref:${tok}]` : "");
const SUBJ_RX = /\[\s*ref\s*:\s*([a-z0-9]{37})\s*\]/gi, ADDR_RX = /[a-z0-9._-]+\+([a-z0-9]{37})@/gi;
/* the tokens a queued message carries: the plus-address it was delivered to (envelope, To, Delivered-To, X-Original-To) and «[ref:…]» in
   its subject. msg = {env_to, headers: [{key, value}], subject} */
export function tokensIn(msg) {
  const out = [], add = v => { if (v && !out.includes(v.toLowerCase())) out.push(v.toLowerCase()); };
  const addrs = [String((msg && msg.env_to) || ""), ...((msg && Array.isArray(msg.headers)) ? msg.headers : []).filter(h => h && /^(to|delivered-to|x-original-to|cc)$/.test(h.key)).map(h => String(h.value || ""))];
  for (const a of addrs) for (const m of a.matchAll(ADDR_RX)) add(m[1]);
  for (const m of String((msg && msg.subject) || "").matchAll(SUBJ_RX)) add(m[1]);
  return out.slice(0, 5);
}
/* the platform's receiving address (worker-inbox/): RELAY_INBOX, default inbox@reply.<site domain> */
export function relayInbox(env) {
  const v = String((env && env.RELAY_INBOX) || "").trim().toLowerCase();
  return /^[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(v) ? v : "inbox@reply.madeinqatar.qa" /* the mail domain, not the temporary web address of SITE */;
}
/* the Reply-To of a thread side: inbox+<token>@… only once the owner turned on «Subaddressing» (RELAY_SUBADDRESS = 1) */
export function relayAddress(env, tok) {
  const box = relayInbox(env);
  if (!tok || !flagOn(env && env.RELAY_SUBADDRESS)) return box;
  const at = box.lastIndexOf("@"); return box.slice(0, at).split("+")[0] + "+" + tok + box.slice(at);
}
/* Qatar: OFF until the owner sets RELAY_EMAIL = 1. The site's mail domain madeinqatar.qa is not on Cloudflare yet (its Email Routing
   for reply.madeinqatar.qa cannot exist), so a relay Reply-To would bounce; until then the team's mailbox stays in Reply-To and the
   page messages (track page, dashboard) carry the relay. */
export const relayMailOn = env => flagOn(env && env.RELAY_EMAIL);

/* ---------- threads ---------- */
const threadById = (env, id) => env.DB.prepare("SELECT * FROM relay_threads WHERE id = ?").bind(id).first();
const threadOf = (env, ref, memberId) => env.DB.prepare("SELECT * FROM relay_threads WHERE inquiry_ref = ? AND member_id = ?").bind(ref, memberId).first();
export async function ensureThread(env, ref, memberId, nowMs = Date.now()) {
  if (!ref || !memberId || !(await relayOn(env))) return null;
  const have = await threadOf(env, ref, memberId); if (have) return have;
  await env.DB.prepare("INSERT INTO relay_threads (id, inquiry_ref, member_id, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").bind(rid(16), ref, memberId, iso(nowMs)).run();
  return threadOf(env, ref, memberId);
}
/* the Reply-To and the subject tag of an e-mail to one side of a thread (rfq-route.js: the buyer's quote e-mail). Never throws: without
   the tables or the secret → the team's mailbox, as before */
export async function relayHeaders(env, ref, memberId, side, nowMs = Date.now()) {
  try {
    if (!relayMailOn(env) || !secretOf(env)) return null;
    const th = await ensureThread(env, ref, memberId, nowMs); if (!th) return null;
    const tok = await threadToken(env, th.id, side); if (!tok) return null;
    return { thread: th.id, token: tok, replyTo: relayAddress(env, tok), tag: subjectTag(tok) };
  } catch (e) { return null; }
}
async function messagesOf(env, threadId) {
  const rows = (await env.DB.prepare("SELECT id, side, body, via, created_at FROM relay_messages WHERE thread_id = ? ORDER BY created_at DESC, id DESC LIMIT ?").bind(threadId, REL.view).all()).results || [];
  return rows.reverse().map(r => ({ id: r.id, side: r.side === "supplier" ? "supplier" : "buyer", text: scrubLines(r.body, REL.max), via: r.via === "email" ? "email" : "web", at: r.created_at }));
}
const supplierName = async (env, ref, memberId) => {
  const q = await env.DB.prepare("SELECT supplier_name FROM rfq_quotes WHERE inquiry_ref = ? AND member_id = ? ORDER BY created_at DESC LIMIT 1").bind(ref, memberId).first("supplier_name").catch(() => "");
  if (q) return line(nameNoContact(q), 160);
  const m = await env.DB.prepare("SELECT name, company FROM members WHERE id = ?").bind(memberId).first();
  return (m && (line(nameNoContact(m.company), 160) || line(nameNoContact(m.name), 120))) || "عضو مسجّل";
};
const buyerName = inq => { const f = jp(inq.payload_json, {}); return line(nameNoContact(f.company || inq.company), 160) || line(nameNoContact(String(f.name || inq.name || "").split(" ")[0]), 60); };
const aboutOf = inq => { const f = jp(inq.payload_json, {}); return line(f.product || inq.subject, 200); };

/* the members who answered a request (a written answer through the platform or a quote) or hold its purchase order */
async function answeredBy(env, ref) {
  const ids = new Set();
  for (const r of (await env.DB.prepare("SELECT DISTINCT member_id FROM rfq_replies WHERE inquiry_ref = ? AND status = 'sent' AND member_id != ''").bind(ref).all()).results || []) ids.add(r.member_id);
  if (await ordersOn(env)) {
    for (const r of (await env.DB.prepare("SELECT DISTINCT member_id FROM rfq_quotes WHERE inquiry_ref = ?").bind(ref).all()).results || []) ids.add(r.member_id);
    const po = await env.DB.prepare("SELECT supplier_id FROM purchase_orders WHERE inquiry_ref = ?").bind(ref).first("supplier_id"); if (po) ids.add(po);
  }
  return [...ids];
}
/* the buyer's tracking page (orders.js buyerView): one thread per supplier who answered → [{id, member, from, messages, can_write}] */
export async function buyerThreads(env, inq, nowMs = Date.now()) {
  if (!(await relayOn(env))) return null;
  const out = [];
  for (const mid of (await answeredBy(env, inq.ref)).slice(0, 40)) {
    const th = await ensureThread(env, inq.ref, mid, nowMs); if (!th) continue;
    const alive = await env.DB.prepare("SELECT 1 AS x FROM members WHERE id = ?").bind(mid).first("x");
    out.push({ id: th.id, member: mid, from: await supplierName(env, inq.ref, mid), messages: await messagesOf(env, th.id), can_write: !!alive && !closedSt(inq.status), last_at: th.last_at || "" });
  }
  return out;
}

/* may this member write to the buyer of this request? → {ok, inq} | {ok: false, code} */
async function memberMay(env, m, plan, ref) {
  const inq = await env.DB.prepare("SELECT ref, kind, status, name, company, email, payload_json, subject, lang FROM inquiries WHERE ref = ? AND kind = 'rfq'").bind(ref).first();
  if (!inq) return { ok: false, code: "not_found" };
  const route = await env.DB.prepare("SELECT 1 AS x FROM rfq_routes WHERE inquiry_ref = ? AND (member_id = ? OR to_email = ?) AND status = 'sent' LIMIT 1").bind(ref, m.id, String(m.email || "").toLowerCase()).first("x");
  const po = (await ordersOn(env)) ? await env.DB.prepare("SELECT supplier_id FROM purchase_orders WHERE inquiry_ref = ?").bind(ref).first("supplier_id") : null;
  const mine = po === m.id;
  if (!route && !mine) return { ok: false, code: "not_found" };
  if (!mine && !(await answeredBy(env, ref)).includes(m.id)) return { ok: false, code: "answer_first" };
  if (!mine && (PLAN_LV[plan] || 0) < PLAN_LV[FULL_FROM]) return { ok: false, code: "plan" };
  if (closedSt(inq.status)) return { ok: false, code: "closed" };
  return { ok: true, inq };
}
/* the dashboard (rfq-route.js memberRequests, orders.js /api/me/orders): this member's thread of a request → {id, messages, can_write} | null */
export async function memberThread(env, m, plan, ref) {
  if (!(await relayOn(env))) return null;
  const may = await memberMay(env, m, plan, ref);
  const th = await threadOf(env, ref, m.id);
  if (!may.ok && !th) return null;
  return { messages: th ? await messagesOf(env, th.id) : [], can_write: !!may.ok };
}

/* ---------- one message: stored, then the other side (and the team) told ---------- */
/* thread = a relay_threads row, inq = its inquiries row, side = who wrote. Throws ApiError on a refusal (contact_in_text, too_short,
   too_long, rate_limited, closed); → {ok, id, notified, duplicate?} */
export async function postMessage(env, { thread, inq, side, text, via = "web", srcKey = "", nowMs = Date.now() }) {
  if (!(await relayOn(env))) throw RELAY_OFF();
  const t = lines(text, REL.max + 1);
  if (t.length < REL.min) throw err(400, "message_required", "اكتب رسالتك / Write your message");
  if (t.length > REL.max) throw err(413, "too_long", "الرسالة طويلة جداً / The message is too long", { max: REL.max });
  /* no contact details between the parties (owner 2026-11-29): refused whole, nothing stored or sent */
  if (contactIn(t)) throw noContact("text");
  if (closedSt(inq.status)) throw err(409, "closed", "هذا الطلب مغلق / this request is closed");
  if (!(await rateOk(env, "relthr|" + thread.id, REL.threadDay, 86400, nowMs))) throw err(429, "rate_limited", "رسائل كثيرة اليوم على هذا الطلب، حاول غداً / Too many messages on this request today, try tomorrow");
  const id = rid(16), at = iso(nowMs);
  const ins = await env.DB.prepare("INSERT INTO relay_messages (id, thread_id, inquiry_ref, side, body, via, src_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
    .bind(id, thread.id, thread.inquiry_ref, side === "supplier" ? "supplier" : "buyer", t, via === "email" ? "email" : "web", srcKey, at).run();
  if (!ins.meta || !ins.meta.changes) return { ok: true, duplicate: true, notified: false };
  await env.DB.prepare("UPDATE relay_threads SET last_at = ? WHERE id = ?").bind(at, thread.id).run();
  const notified = await notifyOther(env, { thread, inq, side, text: t, id });
  if (notified) await env.DB.prepare("UPDATE relay_messages SET notified = 1 WHERE id = ?").bind(id).run();
  await teamCopy(env, { thread, inq, side, text: t, id, via });
  return { ok: true, id, notified };
}
const NOTE = Object.freeze({
  ar: "لا تكتب بيانات تواصل (رقم هاتف أو واتساب، بريد إلكتروني، رابط أو حساب تواصل اجتماعي): الرسالة التي فيها بيانات تواصل لا تُنقل.",
  en: "Do not write contact details (a phone or WhatsApp number, an e-mail address, a link or a social handle): a message that carries them is not passed on." });
const DASH_RQ = `${SITE}/dashboard.html#myrfq`;
async function notifyOther(env, { thread, inq, side, text, id }) {
  if (!mailOn(env)) return false;
  const ref = inq.ref, about = aboutOf(inq), sup = await supplierName(env, ref, thread.member_id);
  if (side === "supplier") {
    /* to the buyer: the supplier's company, the text, his tracking page; Reply-To = the buyer's side of the thread */
    if (!inq.email) return false;
    const tok = await threadToken(env, thread.id, "buyer"), track = await trackLink(env, ref), lang = inq.lang === "en" ? "en" : "ar";
    const m = bilingual({ lang, ar: `رسالة من ${sup} على طلبك ${ref}${about ? " — " + about : ""}\n\n${text}\n\nللرد: ردّ على هذا البريد — ردّك يصل للمورّد عبر المنصة — أو اكتب له من صفحة متابعة طلبك:\n${track}\n\n${NOTE.ar}`,
      en: `A message from ${sup} on your request ${ref}${about ? " — " + about : ""}\n\n${text}\n\nTo answer: reply to this e-mail — your reply reaches the supplier through the platform — or write to him on your request's tracking page:\n${track}\n\n${NOTE.en}`,
      footAr: `${BRAND.ar} — رسالة وصلتك عبر المنصة على طلبك.`, footEn: `${BRAND.en} — a message that reached you through the platform on your request.`, button: { url: track, ar: "صفحة متابعة طلبك", en: "Your request's page" } });
    const r = await sendMail(env, { to: inq.email, id: "relay-" + id, replyTo: relayMailOn(env) ? relayAddress(env, tok) : teamTo(env), subject: line(`${lang === "en" ? `Message from ${sup} on your request ${ref}` : `رسالة من ${sup} على طلبك ${ref}`} ${subjectTag(tok)}`, 200),
      text: m.text, html: m.html, log: { kind: RELAY_KIND, company: sup, what: "رسالة من المورّد إلى المشتري / Supplier → buyer " + ref } });
    return !!r.sent;
  }
  /* to the supplier: the buyer's company (or first name), the text, his dashboard; Reply-To = the supplier's side of the thread */
  const mem = await env.DB.prepare("SELECT email, company FROM members WHERE id = ?").bind(thread.member_id).first();
  if (!mem || !mem.email) return false;
  const tok = await threadToken(env, thread.id, "supplier"), who = buyerName(inq);
  const m = bilingual({ lang: "ar", ar: `رسالة من المشتري${who ? " (" + who + ")" : ""} على الطلب ${ref}${about ? " — " + about : ""}\n\n${text}\n\nللرد: ردّ على هذا البريد — ردّك يصل للمشتري عبر المنصة — أو من لوحة المصنع («طلبات واردة لي»):\n${DASH_RQ}\n\n${NOTE.ar}`,
    en: `A message from the buyer${who ? " (" + who + ")" : ""} on request ${ref}${about ? " — " + about : ""}\n\n${text}\n\nTo answer: reply to this e-mail — your reply reaches the buyer through the platform — or use your factory dashboard («Requests for me»):\n${DASH_RQ}\n\n${NOTE.en}`,
    footAr: `${BRAND.ar} — رسالة وصلتك عبر المنصة على طلب أرسلت له رداً.`, footEn: `${BRAND.en} — a message on a request you answered on the platform.`, button: { url: DASH_RQ, ar: "طلبات واردة لي", en: "Requests for me" } });
  const r = await sendMail(env, { to: mem.email, id: "relay-" + id, replyTo: relayMailOn(env) ? relayAddress(env, tok) : teamTo(env), subject: line(`رسالة من المشتري على الطلب ${ref} / A message from the buyer ${subjectTag(tok)}`, 200),
    text: m.text, html: m.html, log: { kind: RELAY_KIND, company: mem.company, what: "رسالة من المشتري إلى المورّد / Buyer → supplier " + ref } });
  return !!r.sent;
}
/* the team's monitoring copy: who wrote to whom (company names), the text, never a token (a reply to it is not relayed) */
async function teamCopy(env, { thread, inq, side, text, id, via }) {
  if (!mailOn(env) || flagOff(env && env.RELAY_TEAM_COPY)) return false;
  const sup = await supplierName(env, inq.ref, thread.member_id), buyer = buyerName(inq) || "المشتري";
  const from = side === "supplier" ? sup : buyer, to = side === "supplier" ? buyer : sup, how = via === "email" ? "رد على البريد / an e-mail reply" : "من صفحته / from his page";
  const m = bilingual({ lang: "ar", ar: `نسخة للمتابعة: رسالة نقلتها المنصة تلقائياً على الطلب ${inq.ref}.\nمن: ${side === "supplier" ? "المورّد" : "المشتري"} ${from}\nإلى: ${side === "supplier" ? "المشتري" : "المورّد"} ${to}\nالطريقة: ${how}\n\n${text}`,
    en: `Monitoring copy: a message the platform relayed automatically on request ${inq.ref}.\nFrom: the ${side === "supplier" ? "supplier" : "buyer"} ${from}\nTo: the ${side === "supplier" ? "buyer" : "supplier"} ${to}\nHow: ${how}\n\n${text}`,
    footAr: `${BRAND.ar} — نسخة لفريق المنصة (RELAY_TEAM_COPY = 0 يوقفها).`, footEn: `${BRAND.en} — a copy for the platform team (RELAY_TEAM_COPY = 0 stops them).` });
  const r = await sendMail(env, { to: teamTo(env), id: "relayteam-" + id, subject: line(`نسخة: رسالة عبر المنصة على الطلب ${inq.ref} / Relayed message`, 200), text: m.text, html: m.html,
    log: { kind: "relay_copy", company: sup, what: "نسخة رسالة عبر المنصة / Relayed message copy " + inq.ref } });
  return !!r.sent;
}

/* ---------- the web: the buyer (orders.js) and the supplier (mail-api.js) ---------- */
export async function buyerMessage(env, inq, b, nowMs = Date.now()) {
  if (!(await relayOn(env))) throw RELAY_OFF();
  const th = /^[a-z0-9]{16}$/.test(String((b && b.thread) || "")) ? await threadById(env, String(b.thread)) : null;
  if (!th || th.inquiry_ref !== inq.ref) throw err(404, "thread_not_found", "المحادثة غير موجودة على هذا الطلب / conversation not found on this request");
  const r = await postMessage(env, { thread: th, inq, side: "buyer", text: b && b.text, nowMs });
  return { status: 201, body: { ok: true, id: r.id, supplier_notified: !!r.notified, thread: { id: th.id, messages: await messagesOf(env, th.id) } } };
}
export async function memberMessage(env, m, plan, b, nowMs = Date.now()) {
  if (!(await relayOn(env))) throw RELAY_OFF();
  const ref = line(b && b.ref, 40).toUpperCase();
  if (!/^[A-Z]{2,6}-\d{4}-\d{6,}$/.test(ref)) throw err(400, "bad_ref", "رقم الطلب غير صحيح / Invalid request reference");
  const may = await memberMay(env, m, plan, ref);
  if (!may.ok) {
    if (may.code === "plan") throw err(403, "plan", "مراسلة المشترين لمشتركي الباقة الأساسية فأعلى / Writing to buyers is for the Basic plan or above", { register: "register.html#basic" });
    if (may.code === "answer_first") throw err(409, "answer_first", "أرسل ردّك أو عرض سعرك على الطلب أولاً، ثم تستطيع مراسلة المشتري / Send your answer or quote first, then you can write to the buyer");
    if (may.code === "closed") throw err(409, "closed", "هذا الطلب مغلق / this request is closed");
    throw err(404, "not_found", "هذا الطلب لم يصلك / This request was not sent to you");
  }
  if (!(await rateOk(env, "relsup|" + m.id, REL.supplierHour, 3600, nowMs)) || !(await rateOk(env, "relsupd|" + m.id, REL.supplierDay, 86400, nowMs))) throw err(429, "rate_limited", "رسائل كثيرة، حاول بعد قليل / Too many messages, try again later");
  const th = await ensureThread(env, ref, m.id, nowMs);
  const r = await postMessage(env, { thread: th, inq: may.inq, side: "supplier", text: b && b.text, nowMs });
  return { ok: true, id: r.id, buyer_notified: !!r.notified, thread: { messages: await messagesOf(env, th.id), can_write: true } };
}

/* ---------- an e-mail reply (functions/_lib/inbox-auto.js, BEFORE the automatic answer) ----------
   in = {tokens: [...], sender: the writer's address (From, or the customer of an authenticated relayed copy), text: the new text only,
         subject, srcKey, inReplyTo}. → {reason} — "relayed" | "relay_off" | "relay_bad_token" | "relay_wrong_sender" | "relay_empty" |
   "relay_contact" (the writer is told once a day) | "relay_rate" | "relay_closed" */
export async function relayInbound(env, inb, nowMs = Date.now()) {
  if (!(await relayOn(env))) return { reason: "relay_off" };
  let tk = null; for (const t of inb.tokens || []) { tk = await tokenCheck(env, t); if (tk) break; }
  const th = tk ? await threadById(env, tk.id) : null;
  if (!th) return { reason: "relay_bad_token" };
  const inq = await env.DB.prepare("SELECT ref, kind, status, name, company, email, payload_json, subject, lang FROM inquiries WHERE ref = ?").bind(th.inquiry_ref).first();
  if (!inq) return { reason: "relay_bad_token" };
  /* the writer must be the mailbox of the token's side: the buyer's address of the request, or the supplier's account (or the address the
     request was routed to before he registered) */
  const who = emailKey(inb.sender);
  let ok = false;
  if (tk.side === "buyer") ok = !!inq.email && emailKey(inq.email) === who;
  else {
    const mem = await env.DB.prepare("SELECT email FROM members WHERE id = ?").bind(th.member_id).first("email");
    const routed = ((await env.DB.prepare("SELECT to_email FROM rfq_routes WHERE inquiry_ref = ? AND member_id = ? LIMIT 5").bind(th.inquiry_ref, th.member_id).all()).results || []).map(r => r.to_email);
    ok = [mem, ...routed].filter(Boolean).some(a => emailKey(a) === who);
  }
  if (!ok) return { reason: "relay_wrong_sender" };
  const text = lines(inb.text, REL.max + 1);
  if (text.length < REL.min) return { reason: "relay_empty" };
  if (!(await rateOk(env, "relmail|" + th.id + "|" + tk.side, REL.mailSideDay, 86400, nowMs))) return { reason: "relay_rate" };
  try {
    const r = await postMessage(env, { thread: th, inq, side: tk.side, text: text.slice(0, REL.max), via: "email", srcKey: inb.srcKey || "", nowMs });
    return { reason: r.duplicate ? "relay_duplicate" : "relayed", notified: !!r.notified };
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.code === "contact_in_text") { await refuseOnce(env, { th, inq, side: tk.side, to: inb.sender, subject: inb.subject, inReplyTo: inb.inReplyTo, nowMs }); return { reason: "relay_contact" }; }
    if (e.code === "rate_limited") return { reason: "relay_rate" };
    if (e.code === "closed") return { reason: "relay_closed" };
    return { reason: "relay_error" };
  }
}
/* the writer of an e-mail reply that carried contact details learns why it was not passed on — once a day per thread side */
async function refuseOnce(env, { th, inq, side, to, subject, inReplyTo, nowMs }) {
  if (!mailOn(env) || !(await rateOk(env, "relno|" + th.id + "|" + side, 1, 86400, nowMs))) return false;
  const tok = await threadToken(env, th.id, side), page = side === "buyer" ? await trackLink(env, inq.ref) : DASH_RQ, other = side === "buyer" ? ["المورّد", "supplier"] : ["المشتري", "buyer"];
  const lang = side === "buyer" && inq.lang === "en" ? "en" : "ar";
  const m = bilingual({ lang, ar: `لم تُنقل رسالتك على الطلب ${inq.ref} إلى ${other[0]}.\n\n${CONTACT_MSG_TEXT.ar}\n\nاحذف بيانات التواصل (ومنها التوقيع الذي فيه هاتف أو بريد أو رابط) وأعد الإرسال بالرد على هذا البريد، أو اكتب رسالتك من صفحتك على المنصة:\n${page}`,
    en: `Your message on request ${inq.ref} was not passed on to the ${other[1]}.\n\n${CONTACT_MSG_TEXT.en}\n\nRemove the contact details (a signature with a phone, an e-mail address or a link counts too) and send again by replying to this e-mail, or write your message on your page of the platform:\n${page}`,
    footAr: `${BRAND.ar} — رد تلقائي على رسالة إلى بريد المنصة.`, footEn: `${BRAND.en} — an automatic answer to a message to the platform's mailbox.` });
  const re = line(String(subject || "").replace(SUBJ_RX, " "), 150);
  const r = await sendMail(env, { to, id: `relayno-${th.id}-${side}-${new Date(nowMs).toISOString().slice(0, 10)}`, replyTo: relayMailOn(env) ? relayAddress(env, tok) : teamTo(env),
    subject: line(`${lang === "en" ? "Not passed on: " : "لم تُنقل: "}${re || inq.ref} ${subjectTag(tok)}`, 200), text: m.text, html: m.html,
    headers: { "Auto-Submitted": "auto-replied", "X-Auto-Response-Suppress": "All", ...(inReplyTo ? { "In-Reply-To": inReplyTo, References: inReplyTo } : {}) },
    log: { kind: RELAY_KIND, company: "", what: "رسالة لم تُنقل: بيانات تواصل / Not relayed: contact details " + inq.ref } });
  return !!r.sent;
}
