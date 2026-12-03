/* «الرد التلقائي على بريد المنصة» — the automatic answer to people who write to the platform's mailbox (owner 2026-11-29; the same
   behaviour as Made in Egypt Gate's worker/src/inbox-auto.js).
   - The mailbox (info@) stays on the owner's mail server. The server forwards a COPY of every message (and keeps the original) to
     inbox@reply.<site domain>; Cloudflare Email Routing hands the copy to the small Worker worker-inbox/, which writes one row into
     inbox_queue (schema/inbox.sql) and pings POST /api/mail/inbox-run. This module reads the waiting rows: claim → decide → at most ONE
     bilingual answer through functions/_lib/mail.js → the row is settled with its reason and emptied of everything personal. The team
     still reads and answers the mailbox as before. docs/inbox-auto-reply.md has the owner's steps.
   - Who is answered (the ORIGINAL writer):
       · the From header of the forwarded copy (a forwarder re-sends the message as it is; the envelope sender is the forwarder's and is
         never used);
       · X-Original-From only when From is one of OUR addresses (a forwarder that rewrites From keeps the writer there);
       · Reply-To only when it is on the same registrable domain as the sender and that domain is the company's own (a colleague's
         mailbox of the same company); a Reply-To on another domain, or on a free-mail domain, is ignored (it could make us mail a
         third party);
       · a RELAYED COPY (owner 2026-11-29; the same rule as Made in Egypt Gate): the owner's mail server does not forward, it SENDS a
         copy of every message through Resend, From = a relay address (janna@madeinegyptgate.com, an address of the Pages variable
         INBOX_RELAY_FROM, or any address on our own mail domains), the customer's address and name in Reply-To. When the relay is
         authenticated (relayAuthentic: DKIM / DMARC pass for the From's domain) the customer is the Reply-To and the answer goes
         there; the original's sender authentication is not read (the copy has none) and Feedback-ID (stamped by Resend / Amazon SES on
         every message) is not a bulk sign for it; every other rule stays. Not authenticated → relay_unverified; no usable Reply-To
         (none, one of our own addresses or domains, the relay itself) → relay_no_reply_to; no answer in both cases.
   - Never answered: our own addresses and domains (loops), robots (no-reply, mailer-daemon, postmaster, bounces, notifications …), bulk
     and list mail (List-Unsubscribe, List-Id, List-Post, Feedback-ID, Precedence bulk / list / junk), automatic mail (Auto-Submitted other
     than "no", X-Auto-Response-Suppress), bounces, mail flagged as spam upstream, failed sender authentication (inboxAuth: DMARC fail of
     the sender's domain; SPF fail below the topmost hop), suspicious attachments (an executable / script / web page / macro file, a double
     extension «x.pdf.exe», a space before the extension «payment-receipt .pdf», a bidi control in the name; archives too unless the
     sender is a registered member), obvious phishing words (mailbox suspended, verify your account, password, payment successful /
     receipt …), a message that waited more than LIM.maxAgeDays.
   - Limits: one answer per address per LIM.perSenderDays (7) days and a platform cap per local day (INBOX_REPLY_DAILY_CAP, default 100),
     both taken in ONE statement on inbox_queue BEFORE the e-mail goes. Without the table, D1 or RESEND_API_KEY nothing is sent (fail
     soft). Switch: INBOX_AUTO_REPLY = "0" (a Pages variable) turns the answers off; the default is on.
   - The answer (kind inbox_reply, ids "inbox-…", Reply-To = the team's mailbox so a human answer continues the thread, In-Reply-To /
     References = the original Message-ID, Auto-Submitted: auto-replied). Owner 2026-11-29: EVERY sender who is not a member learns that
     registering is required (answers and quotations go only through the dashboard), with the registration link, what registering gives
     and the assistant's live-call link for any question; a data-update sender also gets its current profile link when it is found with
     confidence (findProfile); a buyer also gets the RFQ form and the directory; a registered member gets the sign-in link instead.
     No price and no number is typed in it (the plans are on the registration page); it promises only what the platform does.
   - A REPLY TO A BUYER ↔ SUPPLIER THREAD (owner 2026-12-03, functions/_lib/relay.js): a queued message that carries a thread's signed
     token (delivered to inbox+<token>@reply.<site domain>, or «[ref:<token>]» in its subject) is a RELAY, handled BEFORE the rules of the
     automatic answer and never answered by it: the writer (From; X-Original-From; the customer in Reply-To of an authenticated relayed
     copy — the same rules as below) must be the thread's buyer or supplier mailbox, robots / lists / automatic mail / failed DMARC /
     phishing are dropped, only the new text is taken (quoted history and signature cut), and relay.js stores it and tells the other side.
     A forged token or another writer → nothing (relay_bad_token / relay_wrong_sender). It works even while INBOX_AUTO_REPLY = 0.
   Never logs an address, a subject or a text. */
import { sendMail, bilingual, mailOn, SENDER } from "./mail.js";
import { line, keyHash } from "./db.js";
import { norm } from "./text.js";
import { isEmail } from "./inquiries.js";
import { SITE, MAIL_DOMAIN, qaDay as localDay, teamTo } from "./mail-center.js";
import { effPlan } from "./auth.js";
import { dirIndex } from "./lookup.js";
import { directoryContacts } from "./dir-contacts.js";
import { tokensIn, relayInbound } from "./relay.js";
import { mailSigns, suspiciousAlert, ATTACHMENT_SIGNS } from "./mail-guard.js";
import { NAMES as N } from "./names.js";

/* ---------- this platform ---------- */
export const P = Object.freeze({
  ar: "منصة صنع في قطر", en: "Made in Qatar Gate", helperAr: N.assistant.ar, helperEn: N.assistant.en,   // config/assistants.mjs, THE one place of the assistants' names
  register: SITE + "/register.html", rfq: SITE + "/contact.html#rfq-form", directory: SITE + "/factories.html", signin: SITE + "/dashboard.html",
  live: SITE + "/?live=1",                                   // the home page opens the assistant's call screen (data/maryam-call.js «?live=1»)
  own: ["madeinqatar.qa", "madeinqatargate.pages.dev"],      // our own domains (and their subdomains): never answered
  profile: /^\/company\.html#./,                             // a public profile page of the directory index
});
export const KIND = "inbox_reply";
export const LIM = Object.freeze({ scan: 6000, subject: 200, perSenderDays: 7, dailyCap: 100, perCall: 10, maxPerCall: 25, staleMin: 15, maxAgeDays: 3, keepDays: 60 });
export const inboxOn = env => !/^(0|off|false|no)$/i.test(String((env && env.INBOX_AUTO_REPLY) == null ? "" : env.INBOX_AUTO_REPLY).trim());
export const capOf = env => { const n = parseInt(env && env.INBOX_REPLY_DAILY_CAP, 10); return Number.isFinite(n) && n >= 0 ? Math.min(n, 1000) : LIM.dailyCap; };
const noTable = e => /no such table|no such column/i.test(String((e && e.message) || e || ""));
const DAY = 864e5, MIN = 60e3;

/* ---------- addresses ---------- */
const domainOf = a => { const s = String(a || "").toLowerCase().trim(), i = s.lastIndexOf("@"); return i > 0 ? s.slice(i + 1).replace(/[>\s].*$/, "") : ""; };
/* the registrable part of a host (example.com, example.com.sa, example.co.uk) */
const baseDomain = h => { const p = String(h || "").toLowerCase().replace(/^www\./, "").split(".").filter(Boolean); if (p.length <= 2) return p.join("."); const two = p.slice(-2).join("."); return /^(com|net|org|gov|edu|co|ac|sch|med|sci)\.[a-z]{2}$/.test(two) ? p.slice(-3).join(".") : two; };
const hostOf = u => { try { return new URL(/^https?:\/\//i.test(u) ? u : "https://" + u).hostname.toLowerCase().replace(/^www\./, ""); } catch (e) { return ""; } };
const FREE = /^(gmail|googlemail|yahoo|ymail|rocketmail|hotmail|outlook|live|msn|icloud|me|mac|aol|yandex|mail|gmx|proton|protonmail|pm|zoho|tutanota|inbox|qq|163|126|sina|rediffmail|lycos|web)\.|(^|\.)(emirates\.net\.ae|eim\.ae|windowslive\.com|omantel\.net\.om|qatar\.net\.qa|batelco\.com\.bh)$/;
const addrIn = v => { const s = String(v || ""), m = s.match(/<\s*([^<>\s]+@[^<>\s]+)\s*>/) || s.match(/([^\s<>"',;:]+@[^\s<>"',;:]+)/); return m ? line(m[1], 254).toLowerCase() : ""; };
/* one key per mailbox: «a.b+x@gmail.com» = «ab@gmail.com» */
export function emailKey(e) {
  const s = line(e, 254).toLowerCase(), at = s.lastIndexOf("@"); if (at < 1) return s;
  let local = s.slice(0, at).split("+")[0], dom = s.slice(at + 1);
  if (dom === "googlemail.com") dom = "gmail.com";
  if (dom === "gmail.com") local = local.replace(/\./g, "");
  return local + "@" + dom;
}
export function isOwnAddress(env, a) {
  const e = String(a || "").toLowerCase().trim(), d = domainOf(e);
  if (!e) return false;
  const own = [...P.own, MAIL_DOMAIN, hostOf(SITE), domainOf(SENDER.email), domainOf(teamTo(env))].filter(Boolean);
  if (own.some(o => d === o || d.endsWith("." + o))) return true;
  return [teamTo(env), SENDER.email, env && env.MAIL_REPLY_TO].map(x => addrIn(x)).filter(Boolean).includes(e);
}
const ROBOT = /^(?:no[-_.]?reply|do[-_.]?not[-_.]?reply|mailer[-_.]?daemon|postmaster|bounces?|notifications?|notify|newsletters?|news|alerts?|automailer|auto[-_.]?reply|auto[-_.]?responder|daemon|listserv|majordomo)(?:[-_.+].*)?$/;
export const isRobot = a => { const s = String(a || "").toLowerCase(), i = s.lastIndexOf("@"); return i > 0 && ROBOT.test(s.slice(0, i)); };

/* ---------- a relayed copy (owner 2026-11-29) ----------
   The relay addresses: janna@madeinegyptgate.com (the relay of all the platforms), every address of the Pages variable INBOX_RELAY_FROM
   (comma-separated), and any address on our own mail domains (the site's and the mailbox's, their subdomains too; never a free-mail
   domain, never *.pages.dev). */
export const RELAY_FROM = "janna@madeinegyptgate.com";
export const relayList = env => [...new Set([RELAY_FROM, ...String((env && env.INBOX_RELAY_FROM) || "").split(/[\s,;]+/)].map(x => addrIn(x)).filter(isEmail))];
const relayDomains = env => [...new Set([...P.own.filter(o => !/\.pages\.dev$/.test(o)), MAIL_DOMAIN, domainOf(SENDER.email), domainOf(teamTo(env))].filter(d => d && !FREE.test(d)))];
export function isRelayFrom(env, a) {
  const e = String(a || "").toLowerCase().trim(), d = domainOf(e);
  if (!isEmail(e)) return false;
  return relayList(env).includes(e) || relayDomains(env).some(o => d === o || d.endsWith("." + o));
}

/* ---------- headers ([{key: lower case, value}], topmost first — as the Worker stored them) ---------- */
const hAll = (headers, k) => (Array.isArray(headers) ? headers : []).filter(h => h && h.key === k).map(h => String(h.value || ""));
const hGet = (headers, k) => hAll(headers, k)[0] || "";
/* → "" when the message may be answered, else the reason. relayed: a relayed copy went through Resend (Amazon SES), which stamps
   Feedback-ID on every message, so that header alone says nothing about the customer's message; the list headers still count */
export function bulkReason(headers, subject, { relayed = false } = {}) {
  for (const k of ["list-unsubscribe", "list-id", "list-post", "list-help", ...(relayed ? [] : ["feedback-id"])]) if (hGet(headers, k)) return "bulk";
  if (/\b(bulk|list|junk)\b/i.test(hGet(headers, "precedence"))) return "bulk";
  const as = hGet(headers, "auto-submitted").trim().toLowerCase(); if (as && as !== "no") return "auto_submitted";
  if (/\b(all|oof|autoreply)\b/i.test(hGet(headers, "x-auto-response-suppress"))) return "auto_submitted";
  if (hGet(headers, "x-autoreply") || hGet(headers, "x-autorespond")) return "auto_submitted";
  if (/multipart\/report|message\/delivery-status/i.test(hGet(headers, "content-type"))) return "bounce";
  if (/^\s*(undeliver|delivery status notification|mail delivery (failed|failure|subsystem)|returned mail|failure notice|delivery failure|auto(matic)?[- ]?reply|out of (the )?office)/i.test(String(subject || ""))) return "bounce";
  if (/^\s*yes\b/i.test(hGet(headers, "x-spam-flag")) || /^\s*yes\b/i.test(hGet(headers, "x-spam-status"))) return "spam_flag";
  return "";
}

/* ---------- sender authentication ----------
   Fail-closed in one direction only: a result that says FAIL stops the answer, a missing PASS does not (most small company domains
   publish no DMARC). A header that says fail can only hurt whoever forged it, so every Authentication-Results /
   ARC-Authentication-Results header counts for dmarc=fail of the sender's domain. SPF of the TOPMOST result (and the topmost Received-SPF)
   is not read: that is the last hop, the mail server → Cloudflare, where SPF checks the forwarder's server, not the writer's; an spf=fail
   further down (the mail server's own check of the original delivery) of the sender's own domain counts.
   «verified» is true only when the topmost result was written by a receiver named in INBOUND_AUTHSERV_ID (optional) and says dmarc=pass. */
const arParts = h => { let v = String(h.value || "").replace(/\([^()]*\)/g, " "); if (h.key === "arc-authentication-results") v = v.replace(/^\s*i\s*=\s*\d+\s*;/i, ""); return v.split(";").map(x => x.trim()); };
export function inboxAuth(headers, from, env) {
  const list = Array.isArray(headers) ? headers : [], dom = domainOf(from);
  const ar = list.filter(h => h && (h.key === "authentication-results" || h.key === "arc-authentication-results"));
  let verified = false;
  const trusted = String((env && env.INBOUND_AUTHSERV_ID) || "").toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (trusted.length && ar.length) {
    const parts = arParts(ar[0]), by = (parts[0] || "").split(/\s+/)[0].toLowerCase();
    if (trusted.includes(by)) {
      const dm = parts.slice(1).find(p => /^dmarc\s*=/i.test(p)) || "", hf = dm.match(/header\.from\s*=\s*([^\s;]+)/i);
      if (/^dmarc\s*=\s*fail\b/i.test(dm)) return { ok: false, why: "dmarc_fail", verified: false };
      verified = /^dmarc\s*=\s*pass\b/i.test(dm) && !!hf && hf[1].toLowerCase() === dom;
    }
  }
  for (let i = 0; i < ar.length; i++) {
    for (const p of arParts(ar[i])) {
      const dm = p.match(/^dmarc\s*=\s*([a-z]+)/i);
      if (dm && dm[1].toLowerCase() === "fail") { const hf = p.match(/header\.from\s*=\s*([^\s;]+)/i); if (!hf || hf[1].toLowerCase() === dom) return { ok: false, why: "dmarc_fail", verified: false }; }
      const sp = p.match(/^spf\s*=\s*([a-z]+)/i);
      if (sp && sp[1].toLowerCase() === "fail" && i > 0) { const mf = p.match(/smtp\.mailfrom\s*=\s*([^\s;]+)/i); if (mf && (domainOf(mf[1]) || mf[1].toLowerCase()) === dom) return { ok: false, why: "spf_fail", verified: false }; }
    }
  }
  const rs = hAll(list, "received-spf");
  for (let i = 1; i < rs.length; i++) if (/^\s*fail\b/i.test(rs[i])) { const ef = rs[i].match(/envelope-from\s*=\s*"?([^\s;"]+)/i); if (ef && domainOf(ef[1]) === dom) return { ok: false, why: "spf_fail", verified: false }; }
  return { ok: true, why: "", verified };
}
/* a relayed copy really comes from the relay's domain: an Authentication-Results / ARC-Authentication-Results header (ALL of them are
   read) says dkim=pass with header.d (or header.i) on the From's domain or a subdomain of it, or dmarc=pass header.from=<that domain>
   — and none says dmarc=fail for it. A forged relay From gets dmarc=fail from the receiver, so it cannot make us mail a third party. */
export function relayAuthentic(headers, from) {
  const dom = domainOf(from); if (!dom) return false;
  const on = v => { const d = String(v || "").toLowerCase().replace(/^.*@/, "").replace(/\.+$/, ""); return d === dom || d.endsWith("." + dom); };
  let pass = false;
  for (const h of (Array.isArray(headers) ? headers : []).filter(x => x && (x.key === "authentication-results" || x.key === "arc-authentication-results"))) {
    for (const p of arParts(h)) {
      const hf = p.match(/header\.from\s*=\s*([^\s;]+)/i), f = hf ? hf[1].toLowerCase().replace(/\.+$/, "") : "";
      if (/^dmarc\s*=\s*fail\b/i.test(p)) { if (!f || f === dom) return false; }
      else if (/^dmarc\s*=\s*pass\b/i.test(p)) { if (f === dom) pass = true; }
      else if (/^dkim\s*=\s*pass\b/i.test(p)) { if ([...p.matchAll(/header\.[di]\s*=\s*([^\s;]+)/gi)].some(m => on(m[1]))) pass = true; }
    }
  }
  return pass;
}

/* ---------- attachments and phishing ---------- */
const DANGER = /\.(exe|scr|com|pif|bat|cmd|vbs|vbe|js|jse|mjs|wsf|wsh|hta|html?|shtml|xhtml|svg|msi|msp|jar|ps1|psm1|lnk|url|iso|img|vhdx?|reg|cpl|dll|apk|appx|docm|dotm|xlsm|xltm|pptm|xlam|chm|gadget)$/i;
const ARCHIVE = /\.(zip|rar|7z|gz|tgz|tar|cab|ace|arj|xz|bz2|z|lzh)$/i;
const DOUBLE = /\.(pdf|docx?|xlsx?|pptx?|rtf|txt|csv|jpe?g|png|gif|bmp|tiff?|mp3|mp4|wav)\.[a-z0-9]{1,5}$/i;
const BAD_MIME = /^(text\/html|application\/(x-msdownload|x-dosexec|x-msdos-program|javascript|x-javascript|hta|x-sh|x-bat|vnd\.ms-htmlhelp))/i;
const BIDI = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
/* atts = [{filename, mimeType, disposition}] → "" or the reason; archives are let through for a registered member only */
export function attachmentReason(atts, { member = false } = {}) {
  for (const a of Array.isArray(atts) ? atts : []) {
    if (!a) continue;
    const name = String(a.filename || "").normalize("NFKC").trim().toLowerCase();
    if (BIDI.test(String(a.filename || ""))) return "suspicious_attachment";
    if (name && (DANGER.test(name) || DOUBLE.test(name) || /\s\.[a-z0-9]{1,5}$/.test(name) || /\.{2,}[a-z0-9]{1,5}$/.test(name))) return "suspicious_attachment";
    if (name && ARCHIVE.test(name) && !member) return "suspicious_attachment";
    if (a.disposition === "attachment" && BAD_MIME.test(String(a.mimeType || ""))) return "suspicious_attachment";
  }
  return "";
}
/* obvious phishing (matched on text.js norm() of the subject + the text: lower case, ة → ه, أ → ا, ئ → ي, punctuation → space) */
const PHISH = [
  /\bmail ?box\b.{0,40}\b(suspend|deactivat|disabl|full|quota|upgrade|expir|clos|block|verif)/, /\b(storage|quota)\b.{0,20}\b(full|exceed|limit reached)/,
  /\b(verify|confirm|validate|re ?activate|update|unlock|restore)\b.{0,15}\b(your )?(e ?mail )?(account|mailbox|identity|login|credentials|email address)\b/,
  /\baccount\b.{0,25}\b(suspend|deactivat|locked|disabled|terminat|will be (closed|deleted|deactivated)|verification)/,
  /\bpass ?words?\b/, /\b(sign ?in|login|log ?in)\b.{0,20}\b(attempt|unusual|suspicious|blocked|expired)/, /\bunusual (sign ?in|activity|login)\b/,
  /\bpayment\b.{0,20}\b(successful|succeeded|receipt|confirmation|advice|copy|slip|notification|proof)\b/, /\b(remittance|swift copy|wire transfer|proof of payment|payment receipt)\b/,
  /\b(e ?mail|mailbox) (will be|has been) (deleted|closed|suspended|deactivated)\b/, /\bclick (here|below|the link)\b.{0,30}\b(verify|confirm|login|log in|sign in|restore|unlock|avoid)\b/,
  /\b(lottery|jackpot|inheritance|bitcoin|crypto ?currency|beneficiary of)\b/,
  /كلمه (المرور|السر)/, /الباسورد|باسورد|الرقم السري/, /(تحقق|تاكيد|تفعيل|تحديث) (من )?(حسابك|بريدك|ايميلك)/, /(ايقاف|تعليق|اغلاق|حذف) (حسابك|بريدك|صندوق بريدك)/,
  /صندوق (البريد|بريدك) (ممتلي|سيتم)/, /(ايصال|اثبات|تاكيد) (الدفع|التحويل|السداد)/, /تم (الدفع|السداد|التحويل) بنجاح/,
];
export const phishingHit = text => { const t = norm(text); return PHISH.some(rx => rx.test(t)); };

/* ---------- classification ---------- */
const kwRx = k => (/^[a-z0-9 ]+$/.test(k) ? new RegExp("(^|[^a-z0-9])" + k.replace(/ /g, "\\s+") + "($|[^a-z0-9])") : null);
const KW = (list, w) => list.map(s => { const k = norm(s); return [k, w, kwRx(k)]; });
const CLASS_KW = {
  update: [...KW(["تحديث", "تعديل", "تصحيح", "تغيير العنوان", "العنوان الجديد", "عنوان جديد", "العنوان القديم", "تغيير البيانات", "بيانات الشركه", "تحديث البيانات", "update", "updating", "updated", "correct", "correction", "modify", "edit our", "edit the", "change of address", "new address", "old address", "change our", "change the address", "wrong", "outdated"], 2),
    ...KW(["عنوان", "العنوان", "بيانات", "الهاتف", "التليفون", "رقم الهاتف", "رقم التليفون", "الجوال", "الموبايل", "صفحه الشركه", "صفحتنا", "address", "details", "phone number", "profile", "listing", "information"], 1)],
  supplier: [...KW(["نحن مصنع", "احنا مصنع", "نحن شركه", "احنا شركه", "مصنعنا", "منتجاتنا", "نصنع", "نورد", "موردين", "مورد", "نرغب في الانضمام", "نود الانضمام", "توصلنا الطلبات", "المناقصات", "مناقصات", "مناقصه", "we are a manufacturer", "we are manufacturer", "we manufacture", "our factory", "our products", "our company is", "supplier", "suppliers", "exporter", "we supply", "tenders", "tender", "receive requests", "receive rfqs", "join the platform"], 2)],
  register: [...KW(["تسجيل", "اسجل", "نسجل", "سجلت", "اشتراك", "الاشتراك", "عضويه", "باقه", "الباقات", "سعر الاشتراك", "رسوم الاشتراك", "تكلفه الاشتراك", "انضمام", "حساب", "register", "registration", "sign up", "signup", "subscribe", "subscription", "membership", "member", "plans", "pricing", "join", "account"], 2)],
  rfq: [...KW(["عرض سعر", "عروض اسعار", "طلب شراء", "نطلب", "نريد شراء", "نبي نشتري", "نبغي", "نحتاج", "محتاجين", "مطلوب", "كميه", "كميات", "توريد", "سعر", "اسعار", "quotation", "quote", "rfq", "purchase", "buy", "buying", "looking for", "we need", "price", "prices", "order", "supply of", "suppliers of", "manufacturers of"], 1),
    ...KW(["طلب عرض سعر", "ارسال عرض سعر", "request for quotation", "please quote", "send us your quotation", "send your best price", "purchase order"], 2)],
};
/* → {cls: update | join | rfq | other, scores}; join = registration / membership / a supplier wanting requests and tenders */
export function classify(subject, body) {
  const t = " " + norm(String(subject || "") + " \n " + String(body || "").slice(0, LIM.scan)) + " ";
  const sc = {};
  for (const [c, list] of Object.entries(CLASS_KW)) sc[c] = list.reduce((n, [k, w, rx]) => n + (k && (rx ? rx.test(t) : t.includes(k)) ? w : 0), 0);
  const join = Math.max(sc.supplier, sc.register) + (sc.supplier && sc.register ? 1 : 0);
  if (sc.update >= 3 || (sc.update >= 2 && sc.update >= join && sc.update >= sc.rfq)) return { cls: "update", scores: sc };
  if (join >= 2 && join >= sc.rfq) return { cls: "join", scores: sc };
  if (sc.rfq >= 2) return { cls: "rfq", scores: sc };
  return { cls: "other", scores: sc };
}

/* ---------- the sender's own directory profile (only when found with confidence) ---------- */
const GENERIC_AR = new Set(["مصنع", "مصانع", "شركه", "مؤسسه", "مجموعه", "مكتب", "معرض", "ورشه", "للصناعات", "الصناعات", "لصناعه", "للصناعه", "صناعه", "للتجاره", "التجاره", "تجاره", "العامه", "للاستيراد",
  "والاستيراد", "والتصدير", "للتصدير", "للمقاولات", "والمقاولات", "الهندسيه", "ش", "م", "ذ", "ذم", "ذمم", "و", "ال", "جروب", "انترناشونال", "القابضه", "المحدوده"].map(norm));
const GENERIC_LAT = new Set(["el", "al", "the", "and", "for", "of", "co", "company", "factory", "factories", "est", "establishment", "group", "ltd", "limited", "llc", "fzc", "fze", "fzco", "wll", "spc", "saoc", "saog",
  "kscc", "ksc", "plc", "sae", "s", "a", "e", "l", "c", "w", "inc", "corp", "corporation", "industries", "industry", "industrial", "manufacturing", "mfg", "trading", "trade", "import", "export", "international",
  "intl", "holding", "dear", "regards", "best", "thanks", "thank", "you", "sir", "sirs", "mr", "mrs", "eng"]);
const AR_SK = { "ب": "b", "ت": "t", "ث": "t", "ج": "g", "خ": "k", "د": "d", "ذ": "z", "ر": "r", "ز": "z", "س": "s", "ش": "s", "ص": "s", "ض": "d", "ط": "t", "ظ": "z", "غ": "g", "ف": "f", "ق": "k", "ك": "k", "ل": "l", "م": "m", "ن": "n", "پ": "b", "ڤ": "f", "گ": "g" };
const collapse = s => s.replace(/(.)\1+/g, "$1");
/* consonant skeletons that let a Latin spelling meet the Arabic name: «الراضي بلاست» = "Rady Plast" = "rd" "blst" */
export const skelAr = w => { let x = norm(w); if (x.length > 3 && x.startsWith("ال")) x = x.slice(2); return collapse([...x].map(c => AR_SK[c] || "").join("")); };
export const skelLat = w => collapse(String(w || "").toLowerCase().replace(/[^a-z]/g, "").replace(/kh/g, "k").replace(/sh|ch/g, "s").replace(/th/g, "t").replace(/dh/g, "d").replace(/gh/g, "g").replace(/ph/g, "f").replace(/ck/g, "k").replace(/x/g, "ks")
  .replace(/[aeiouywh]/g, "").replace(/p/g, "b").replace(/v/g, "f").replace(/[qc]/g, "k").replace(/j/g, "g"));
const hasAr = s => /[؀-ۿ]/.test(String(s || ""));
const latWords = s => (String(s || "").match(/[A-Za-z][A-Za-z'.-]*/g) || []).map(x => x.toLowerCase().replace(/[^a-z]/g, "")).filter(x => x && !GENERIC_LAT.has(x));
const noParens = s => String(s || "").replace(/\([^()]*\)/g, " ");
let NIX = null, NIX_OF = null;
/* the names of the directory's public profiles: Arabic phrases, Latin phrases, and consonant skeletons of the Arabic names */
function nameIndex(idx) {
  if (NIX && NIX_OF === idx) return NIX;
  const ar = new Map(), lat = new Map(), sk = new Map(), exact = new Map();
  const put = (m, k, ref) => m.set(k, m.has(k) && m.get(k) !== ref ? "" : ref);                 // a name two profiles share is ambiguous ("")
  for (const f of (idx && idx.factories) || []) {
    const url = String((f && f.url) || ""); if (!P.profile.test(url)) continue;
    for (const n of [f.name, f.en]) { const k = norm(n || ""); if (k) put(exact, k, url); }
    for (const n of [f.name, f.en]) {
      const nm = noParens(n);
      if (hasAr(nm)) {
        const toks = norm(nm).split(" ").filter(t => t && hasAr(t)), core = toks.filter(t => !GENERIC_AR.has(t));
        let ph = toks.slice(); while (ph.length && GENERIC_AR.has(ph[0])) ph = ph.slice(1);
        const distinct = core.length >= 2 ? core.join("").length >= 6 : core.length === 1 && core[0].length >= 7;
        if (distinct && ph.length) put(ar, ph.join(" "), url);
        const s = core.map(skelAr).filter(Boolean);
        if (s.length >= 2 && s.length === core.length && s.join("").length >= 5) put(sk, s.join(" "), url);
      }
      const w = latWords(nm);
      if (w.length >= 2 ? w.join("").length >= 6 : w.length === 1 && w[0].length >= 7) put(lat, w.slice(0, 4).join(" "), url);
    }
  }
  NIX = { ar, lat, sk, exact }; NIX_OF = idx;
  return NIX;
}
/* the last lines of the message (a signature names the company) */
const sigLines = body => String(body || "").split(/\r?\n/).map(l => l.trim()).filter(l => l && l.length <= 80).slice(-10);
function nameHits(idx, texts) {
  const { ar, lat, sk } = nameIndex(idx), out = new Map();
  for (const [src, t] of texts) {
    if (!t) continue;
    const hay = " " + norm(t).slice(0, LIM.scan) + " ";
    if (hasAr(hay)) for (const [p, ref] of ar) if (hay.includes(" " + p + " ")) { if (!ref) return null; out.set(p, { ref, src }); }   // an ambiguous name → nothing
    for (const ln of String(t).slice(0, LIM.scan).split(/\r?\n/)) {
      const w = latWords(ln), s = w.map(skelLat);
      for (let n = 1; n <= 4; n++) for (let i = 0; i + n <= w.length; i++) {
        const k = w.slice(i, i + n).join(" "), ref = lat.get(k); if (ref === "") return null; if (ref) out.set(k, { ref, src });
        if (n >= 2 && s.slice(i, i + n).every(Boolean)) { const k2 = s.slice(i, i + n).join(" "), r2 = sk.get(k2); if (r2 === "") return null; if (r2) out.set("~" + k2, { ref: r2, src }); }
      }
    }
  }
  // a name inside a longer one found too: the longer wins; several different profiles → not confident
  const keys = [...out.keys()], keep = keys.filter(k => !keys.some(o => o !== k && o.includes(k) && out.get(o).ref !== out.get(k).ref));
  const refs = [...new Set(keep.map(k => out.get(k).ref))];
  return refs.length === 1 ? refs[0] : null;
}
const profileOf = (idx, url, via) => { const f = ((idx && idx.factories) || []).find(x => x && x.url === url); return f ? { name: line(f.name || f.en, 160), en: line(f.en || "", 160), url: SITE + url, via } : null; };
/* → {name, en, url, via} | null: the member's own company in the directory, the directory's official company addresses (the exact
   address, then the company's own domain: functions/_lib/dir-contacts.js), then the company name (Arabic or Latin) in the sender's name,
   the subject, the signature (and the whole message for a data update) — one profile only, else nothing */
export async function findProfile(env, { sender, displayName = "", subject = "", body = "", cls = "", member = null, contacts } = {}) {
  let idx = null; try { idx = await dirIndex(env, SITE); } catch (e) { idx = null; }
  if (!idx || !Array.isArray(idx.factories)) return null;
  const nix = nameIndex(idx);
  if (member && member.company) { const u = nix.exact.get(norm(member.company)); if (u) return profileOf(idx, u, "member"); }
  const key = emailKey(sender), dom = domainOf(sender), free = !dom || FREE.test(dom);
  let list = []; try { list = directoryContacts(contacts); } catch (e) { list = []; }
  const urlOfContact = c => nix.exact.get(norm(c.name || "")) || nix.exact.get(norm(c.name_ar || "")) || "";
  const one = xs => { const s = [...new Set(xs.map(urlOfContact).filter(Boolean))]; return s.length === 1 ? s[0] : ""; };
  let u = one(list.filter(c => emailKey(c.email) === key));
  if (u) return profileOf(idx, u, "email");
  if (!free) {
    const b = baseDomain(dom);
    u = one(list.filter(c => baseDomain(domainOf(c.email)) === b || baseDomain(hostOf(c.website || "")) === b));
    if (u) return profileOf(idx, u, "domain");
  }
  const texts = [["name", displayName], ["subject", subject], ["signature", sigLines(body).join("\n")]];
  if (cls === "update") texts.push(["body", body]);
  u = nameHits(idx, texts);
  return u ? profileOf(idx, u, "name") : null;
}

/* ---------- the answer ---------- */
const reSubject = s => { let x = line(s, LIM.subject); for (let i = 0; i < 4; i++) x = x.replace(/^\s*(re|aw|fw|fwd|tr|رد|إعادة توجيه|تحويل)\s*[:：]\s*/i, ""); return x; };
/* member = a members row (or null); paid = his plan is active today. → {subject, ar, en} */
export function inboxReply(env, { cls, member = null, paid = !!member, profile = null, subject = "", lang = "ar" }) {
  const who = line((member && member.company) || (profile && profile.name) || "", 80), whoEn = line((member && member.company) || (profile && (profile.en || profile.name)) || "", 80);
  const ar = [`السلام عليكم${who ? " " + who : ""}،\nشكراً لتواصلكم مع ${P.ar}. وصلتنا رسالتكم.`], en = [`Hello${whoEn ? " " + whoEn : ""},\nThank you for writing to ${P.en}. We have received your message.`];
  const add = (a, e) => { if (a) ar.push(a); if (e) en.push(e); };
  const page = profile ? [`صفحة شركتكم الحالية في المنصة: ${profile.url}`, `Your company's current page on the platform: ${profile.url}`] : null;
  const routeAr = "يُرسل الطلب تلقائياً إلى الشركات المسجّلة التي يطابق نشاطها المنتج المطلوب، وتصلكم ردودها على بريدكم.";
  const routeEn = "The request goes automatically to the registered companies whose activity matches the product, and their answers reach you by e-mail.";
  const ba = ["• طلبات المشترين المطابقة لمنتجاتكم تصلكم تلقائياً", "• تعديل صفحة شركتكم بأنفسكم (العنوان والهاتف والمنتجات والصور) من لوحة التحكم", "• متابعة المناقصات وطلبات عروض الأسعار المنشورة في قطاعكم",
    "• إرسال عروض أسعاركم إلى المشترين من لوحة التحكم، وعند موافقة المشتري يصلكم أمر الشراء عبر المنصة", "• تقرير يومي على بريدكم بالفرص الجديدة المطابقة لمنتجاتكم وقطاعكم"];
  const be = ["• buyers' requests that match your products reach you automatically", "• you edit your company's page yourselves (address, phone, products and photos) from your dashboard", "• you follow the tenders and the requests for quotation published in your sector",
    "• you send your quotations to buyers from your dashboard; when a buyer accepts, the purchase order reaches you on the platform", "• a daily e-mail report of the new opportunities matching your products and sector"];
  const benefitsAr = `مزايا التسجيل، بحسب الباقة التي تختارونها:\n${ba.join("\n")}\nالباقات وما تشمله كل باقة في صفحة التسجيل.`;
  const benefitsEn = `What registration gives you, depending on the plan you choose:\n${be.join("\n")}\nThe plans and what each one includes are on the registration page.`;
  if (member) {
    add(`حساب شركتكم مسجّل في المنصة بهذا البريد. لتحديث بيانات الشركة (العنوان والهاتف والمنتجات والصور) ومتابعة الطلبات التي وصلتكم، ادخلوا لوحة التحكم برمز يصلكم على هذا البريد من هنا:\n${P.signin}`,
      `Your company's account on the platform uses this e-mail address. To update your company's details (address, phone, products and photos) and follow the requests you received, sign in to your dashboard with a code sent to this e-mail here:\n${P.signin}`);
    if (!paid) add(`لا توجد باقة مفعّلة على حسابكم حالياً. لاستقبال طلبات المشترين والرد عليها اختاروا باقتكم من صفحة التسجيل:\n${P.register}\n${benefitsAr}`,
      `Your account has no active plan at the moment. To receive buyers' requests and answer them, choose your plan on the registration page:\n${P.register}\n${benefitsEn}`);
    if (page) add(page[0], page[1]);
    if (cls === "update") add("استلم فريق المنصة رسالتكم وسيراجع التعديل المطلوب.", "The platform team has received your message and will review the change.");
    if (cls === "rfq") add(`وإذا كان لديكم طلب شراء، أرسلوه من نموذج طلب عرض السعر:\n${P.rfq}\n${routeAr}`, `If you have a purchase request, send it with the request-for-quotation form:\n${P.rfq}\n${routeEn}`);
  } else {
    /* owner 2026-11-29: EVERY sender who is not a member learns that registering is required, with the benefits, the link, and the
       assistant's live link for any question */
    const regAr = `${cls === "rfq" ? "وإذا كانت شركتكم مصنعاً أو مورّداً: " : ""}التسجيل في المنصة شرط لاستقبال طلبات المشترين والرد عليها، فالردود وعروض الأسعار تُرسل من لوحة التحكم في المنصة فقط. سجّلوا شركتكم من هنا:\n${P.register}\n${benefitsAr}`;
    const regEn = `${cls === "rfq" ? "If your company is a factory or a supplier: you" : "You"} need to register your company on the platform to receive buyers' requests and answer them: answers and quotations are sent only from the dashboard on the platform. Register here:\n${P.register}\n${benefitsEn}`;
    if (cls === "update") add("لتحديث بيانات شركتكم بأنفسكم (العنوان والهاتف والمنتجات والصور) ومتابعة طلبات عروض الأسعار والمناقصات في مجالكم، سجّلوا شركتكم في المنصة؛ وبعد التسجيل تعدّلون صفحة الشركة من لوحة التحكم.",
      "To update your company's details yourselves (address, phone, products and photos) and follow the requests for quotation and the tenders in your field, register your company on the platform; once registered you can edit your company's page from your dashboard.");
    if (cls === "other") add(`• إذا كنتم تبحثون عن منتج أو مورّد، أرسلوا طلب عرض سعر من هنا:\n${P.rfq}\n• دليل المصانع في المنصة:\n${P.directory}`,
      `• If you are looking for a product or a supplier, send a request for quotation here:\n${P.rfq}\n• The platform's factory directory:\n${P.directory}`);
    if (cls === "rfq") add(`ليصل طلبكم إلى المصانع، أرسلوه من نموذج طلب عرض السعر في المنصة:\n${P.rfq}\n${routeAr}\nويمكنكم أيضاً البحث في دليل المصانع: ${P.directory}`,
      `To get your request to the factories, send it with the platform's request-for-quotation form:\n${P.rfq}\n${routeEn}\nYou can also search the factory directory: ${P.directory}`);
    add(regAr, regEn);
    if (page) add(page[0], page[1]);
    if (cls === "update") add("استلم فريق المنصة رسالتكم وسيراجع التعديل المطلوب.", "The platform team has received your message and will review the change.");
    else if (cls !== "rfq" && cls !== "join") add("وصلت رسالتكم إلى فريق المنصة.", "Your message has reached the platform team.");
  }
  add(`لأي سؤال عن المنصة أو التسجيل أو الطلبات، تحدّثوا مع ${P.helperAr}، مساعدة المنصة، بالصوت والصورة من هنا:\n${P.live}`,
    `For any question about the platform, registration or requests, talk to ${P.helperEn}, the platform's assistant, by live video here:\n${P.live}`);
  add("هذا رد تلقائي. للمتابعة مع فريق المنصة ردّوا على هذه الرسالة وستصلنا.", "This is an automatic answer. To continue with the platform team, simply reply to this e-mail.");
  const orig = reSubject(subject);
  return { subject: line(orig ? (lang === "en" ? "Re: " : "رد: ") + orig : `رد: رسالتكم إلى ${P.ar} / Your message to ${P.en}`, LIM.subject), ar: ar.join("\n\n"), en: en.join("\n\n") };
}

/* ---------- one queued message: decide ---------- */
export function stripQuoted(t) {
  const out = [];
  for (const l of String(t || "").split(/\r?\n/)) {
    if (/^\s*>/.test(l)) continue;
    if (/^\s*(On .+ wrote:|في .+ كتب:|-{2,}\s*(Original Message|Forwarded message)|_{5,}|From: .+@|من: .+@)/i.test(l)) break;
    out.push(l);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
const msgId = v => { const m = String(v || "").match(/<[\x21-\x3b\x3d\x3f-\x7e]{3,250}>/); return m ? m[0] : ""; };
const jsonList = s => { try { const v = JSON.parse(String(s || "[]")); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
/* a row of inbox_queue as the Worker wrote it → the message the rules read */
export function messageOf(row) {
  return {
    headers: jsonList(row && row.headers).filter(h => Array.isArray(h) && h[0]).map(h => ({ key: String(h[0]).toLowerCase(), value: String(h[1] == null ? "" : h[1]) })),
    attachments: jsonList(row && row.attachments).filter(Array.isArray).map(a => ({ filename: String(a[0] || ""), mimeType: String(a[1] || ""), disposition: String(a[2] || "") })),
    from: line(row && row.from_addr, 254).toLowerCase(), name: line(row && row.from_name, 120).replace(/[<>"]/g, ""), replyTo: addrIn(row && row.reply_to),
    /* the Reply-To's display name: the Worker adds it to the headers as the entry «reply-to-name» (no real header has that name) */
    replyName: line((jsonList(row && row.headers).find(h => Array.isArray(h) && h[0] === "reply-to-name") || [])[1] || "", 120).replace(/[<>"]/g, ""),
    subject: line(row && row.subject, LIM.subject), text: String((row && row.body) || ""),
  };
}
const no = (why, extra) => ({ send: false, reason: why, ...(extra || {}) });
/* the ORIGINAL writer of a queued message (the rules at the top) → {sender, displayName, relayed} | {why} */
function originOf(env, m) {
  const H = m.headers;
  let sender = m.from, displayName = m.name, xof = false, relayed = false;
  if ((!sender || isOwnAddress(env, sender)) && hGet(H, "x-original-from")) { const x = addrIn(hGet(H, "x-original-from")); if (x) { sender = x; xof = true; displayName = line(hGet(H, "x-original-from").replace(/<[^>]*>/g, "").replace(/"/g, ""), 120); } }
  const rt = m.replyTo;
  /* a relayed copy (owner 2026-11-29): From = a relay address, the customer in Reply-To. Taken only when the relay itself is
     authenticated, so a forged relay From cannot make us mail a third party; the customer is never one of our own addresses. */
  if (!xof && isRelayFrom(env, sender)) {
    if (!rt || !isEmail(rt) || isOwnAddress(env, rt) || isRelayFrom(env, rt)) return { why: "relay_no_reply_to" };
    if (!relayAuthentic(H, sender)) return { why: "relay_unverified" };
    sender = rt; displayName = m.replyName; relayed = true;
  }
  if (!isEmail(sender)) return { why: "no_sender" };
  return { sender, displayName, relayed, rt };
}
/* → {send: false, reason} | {send: true, to, sender, displayName, subject, body, member, H, verified, relayed}; reads D1 only for the member */
export async function decide(env, row, nowMs = Date.now()) {
  const m = messageOf(row), H = m.headers;
  const at = Date.parse(row && row.received_at);
  if (Number.isFinite(at) && nowMs - at > LIM.maxAgeDays * DAY) return no("stale");
  const o = originOf(env, m); if (o.why) return no(o.why);
  const { sender, displayName, relayed, rt } = o;
  /* a colleague's mailbox of the same company: the same registrable domain, and never a free-mail domain (there it is another person) */
  const to = relayed ? sender : rt && isEmail(rt) && !FREE.test(domainOf(sender)) && baseDomain(domainOf(rt)) === baseDomain(domainOf(sender)) ? rt : sender;
  if (isOwnAddress(env, sender) || isOwnAddress(env, to)) return no("own_address");          // loops: our own mail, the mailbox itself
  if (isRobot(sender) || isRobot(to)) return no("robot_sender");
  const b0 = bulkReason(H, m.subject, { relayed }); if (b0) return no(b0);
  /* the headers of a relayed copy are the relay's (already checked: relayAuthentic), not the customer's */
  const auth = relayed ? { ok: true, why: "", verified: false } : inboxAuth(H, sender, env); if (!auth.ok) return no(auth.why);
  let member = null;
  try { member = await env.DB.prepare("SELECT id, email, name, company, plan, plan_until FROM members WHERE email IN (?, ?) ORDER BY created_at LIMIT 1").bind(sender, to).first(); } catch (e) { member = null; }
  const att = attachmentReason(m.attachments, { member: !!member });
  const body = stripQuoted(m.text);
  /* owner 2026-12-03: the shared rules (functions/_lib/mail-guard.js) — the attachments' bytes as the e-mail Worker judged them, phishing signs */
  const signs = mailSigns({ ...m, text: body }, { sender, displayName, member: !!member, own: P.own });
  if (att && !signs.some(s => ATTACHMENT_SIGNS.includes(s))) signs.unshift("dangerous_attachment");
  if (att || signs.some(s => ATTACHMENT_SIGNS.includes(s))) return no("suspicious_attachment", { sender, signs });
  if (phishingHit(m.subject + "\n" + body)) return no("phishing", { sender, signs: [...signs, "phishing"] });
  if (signs.length) return no("phishing_signs", { sender, signs });
  return { send: true, to, sender, displayName, subject: m.subject, body, member, H, verified: auth.verified, relayed };
}

/* ---------- a reply to a buyer ↔ supplier thread (owner 2026-12-03) ---------- */
/* the new text of a reply: the quoted history (stripQuoted) and the signature cut — «-- », «__», «Sent from my …», «Get Outlook for …»,
   and what follows a closing line («Best regards», «مع التحية» …) when it is short (a name, a title, a phone) */
const SIG_RX = /^\s*(--\s*|—\s*|_{2,}\s*|sent from my .*|get outlook for .*|\u0623\u064f?\u0631\u0633\u0644\u062a? من .*|مرسل من .*)$/i;
const CLOSE_RX = /^\s*(best regards|kind regards|warm regards|regards|best wishes|yours sincerely|sincerely|thanks (?:and|&) regards|مع (?:خالص )?(?:التحية|التحيات)|مع تحياتي|تحياتي|وتفضلوا بقبول (?:فائق )?الاحترام)[\s,.!،]*$/i;
export function relayText(t) {
  const L = stripQuoted(t).split(/\r?\n/), out = [];
  for (let i = 0; i < L.length; i++) {
    if (SIG_RX.test(L[i])) break;
    if (CLOSE_RX.test(L[i]) && out.some(x => x.trim()) && L.slice(i + 1).filter(x => x.trim()).length <= 8) { out.push(L[i]); break; }
    out.push(L[i]);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
/* → null when the row carries no thread token (an ordinary message: the automatic answer), else {status, reason} once settled */
async function relayRow(env, row, nowMs) {
  const m = messageOf(row), tokens = tokensIn({ env_to: row && row.env_to, headers: m.headers, subject: row && row.subject });
  if (!tokens.length) return null;
  const done = async why => { await settle(env, row.id, "skipped", why, nowMs, { cls: "relay" }); return { status: "skipped", reason: why }; };
  const at = Date.parse(row && row.received_at);
  if (Number.isFinite(at) && nowMs - at > LIM.maxAgeDays * DAY) return done("stale");
  const o = originOf(env, m); if (o.why) return done(o.why);
  if (isOwnAddress(env, o.sender)) return done("own_address");
  if (isRobot(o.sender)) return done("robot_sender");
  const b0 = bulkReason(m.headers, m.subject, { relayed: o.relayed }); if (b0) return done(b0);
  if (!o.relayed) { const auth = inboxAuth(m.headers, o.sender, env); if (!auth.ok) return done(auth.why); }
  const text = relayText(m.text);
  /* owner 2026-12-03: a dangerous attachment or phishing signs → not relayed (relay.js passes text only anyway), the team gets the reason */
  const signs = mailSigns({ ...m, text }, { sender: o.sender, displayName: o.displayName, member: true, own: P.own });
  if (attachmentReason(m.attachments, { member: true })) signs.push("dangerous_attachment");
  const hit = phishingHit(m.subject + "\n" + text);
  if (hit || signs.length) {
    const why = signs.some(s => ATTACHMENT_SIGNS.includes(s)) ? "suspicious_attachment" : hit ? "phishing" : "phishing_signs";
    await alertTeam(env, "relay", hit ? [...signs, "phishing"] : signs, o.sender, nowMs);
    return done(why);
  }
  const r = await relayInbound(env, { tokens, sender: o.sender, text, subject: m.subject, srcKey: "inbox:" + row.id, inReplyTo: msgId(hGet(m.headers, "message-id")) }, nowMs);
  return done(r.reason);
}

/* «⚠️ رسالة مشبوهة» to the team (functions/_lib/mail-guard.js): the reason, the place, the time and the sender's domain only; never throws */
const alertTeam = (env, where, reasons, from, nowMs) => suspiciousAlert(env, { to: teamTo(env), platform: P, where, reasons, from, nowMs });

/* ---------- the run: POST /api/mail/inbox-run[?limit=N] (public and idempotent; also inside followup-run) ---------- */
const WIPE = "env_from = '', from_addr = '', from_name = '', reply_to = '', subject = '', headers = '', body = '', attachments = ''";
async function settle(env, id, status, reason, nowMs, extra = {}) {
  await env.DB.prepare(`UPDATE inbox_queue SET status = ?, reason = ?, cls = CASE WHEN ? != '' THEN ? ELSE cls END, mail_id = ?, day = CASE WHEN day = '' THEN ? ELSE day END,
      done_at = CASE WHEN done_at = '' THEN ? ELSE done_at END, ${WIPE} WHERE id = ?`)
    .bind(status, line(reason, 40), extra.cls || "", extra.cls || "", line(extra.mailId || "", 100), localDay(nowMs), new Date(nowMs).toISOString(), id).run();
}
/* one row → {status: sent | skipped | failed, reason} */
export async function processRow(env, row, nowMs = Date.now(), { contacts } = {}) {
  const d = await decide(env, row, nowMs);
  if (!d.send) {
    if (d.signs && d.signs.length) await alertTeam(env, "inbox", d.signs, d.sender, nowMs);
    await settle(env, row.id, "skipped", d.reason, nowMs); return { status: "skipped", reason: d.reason, ...(d.signs ? { signs: d.signs } : {}) };
  }
  // one automatic answer per address per 7 days, a platform cap per local day — checked for the reason, then TAKEN in one statement
  const day = localDay(nowMs), t = new Date(nowMs).toISOString(), since = new Date(nowMs - LIM.perSenderDays * DAY).toISOString(), cap = capOf(env);
  const k1 = await keyHash(env, "inbox|" + emailKey(d.to)), k2 = await keyHash(env, "inbox|" + emailKey(d.sender));
  const recent = await env.DB.prepare("SELECT 1 AS x FROM inbox_queue WHERE id != ? AND reply_key IN (?, ?) AND status IN ('sending', 'sent') AND done_at >= ? LIMIT 1").bind(row.id, k1, k2, since).first("x");
  if (recent) { await settle(env, row.id, "skipped", "recent_reply", nowMs); return { status: "skipped", reason: "recent_reply" }; }
  const today = await env.DB.prepare("SELECT COUNT(*) AS n FROM inbox_queue WHERE day = ? AND status IN ('sending', 'sent')").bind(day).first("n");
  if ((today || 0) >= cap) { await settle(env, row.id, "skipped", "daily_cap", nowMs); return { status: "skipped", reason: "daily_cap" }; }
  const { cls } = classify(d.subject, d.body);
  const took = await env.DB.prepare(`UPDATE inbox_queue SET status = 'sending', reply_key = ?, day = ?, cls = ?, done_at = ? WHERE id = ? AND status = 'claimed'
      AND NOT EXISTS (SELECT 1 FROM inbox_queue q WHERE q.id != ? AND q.reply_key IN (?, ?) AND q.status IN ('sending', 'sent') AND q.done_at >= ?)
      AND (SELECT COUNT(*) FROM inbox_queue q WHERE q.day = ? AND q.status IN ('sending', 'sent')) < ?`)
    .bind(k1, day, cls, t, row.id, row.id, k1, k2, since, day, cap).run();
  if (!took.meta || !took.meta.changes) { await settle(env, row.id, "skipped", "claimed", nowMs); return { status: "skipped", reason: "claimed" }; }
  let profile = null;
  if (!(cls === "rfq" && !d.member)) { try { profile = await findProfile(env, { sender: d.sender, displayName: d.displayName, subject: d.subject, body: d.body, cls, member: d.member, contacts }); } catch (e) { profile = null; } }
  const paid = !!d.member && effPlan(d.member, t) !== "visitor";
  const lang = hasAr(d.subject + " " + d.body.slice(0, 2000)) ? "ar" : "en";
  const r = inboxReply(env, { cls, member: d.member, paid, profile, subject: d.subject, lang });
  const orig = msgId(hGet(d.H, "message-id")), refs = line([msgId(hGet(d.H, "references")), orig].filter(Boolean).join(" "), 900);
  const company = line((d.member && d.member.company) || (profile && profile.name) || "", 160);
  const b = bilingual({ lang, ar: r.ar, en: r.en, footAr: `${P.ar} — رد تلقائي على رسالتكم إلى بريد المنصة.`, footEn: `${P.en} — an automatic answer to your message to the platform's mailbox.` });
  const s = await sendMail(env, { to: d.to, id: `inbox-${day}-${k1.slice(0, 12)}-${row.id}`, replyTo: teamTo(env), subject: r.subject, text: b.text, html: b.html,
    headers: { "Auto-Submitted": "auto-replied", "X-Auto-Response-Suppress": "All", ...(orig ? { "In-Reply-To": orig, References: refs || orig } : {}) },
    log: { kind: KIND, company, what: `رد تلقائي على بريد المنصة / Automatic answer to the mailbox (${cls}${d.member ? ", member" : ""}${profile ? ", profile" : ""}${d.relayed ? ", relayed" : ""})` } });
  await settle(env, row.id, s.sent ? "sent" : "failed", s.sent ? "sent" : line(s.error || "send_failed", 40).replace(/\s+/g, "_"), nowMs, { cls, mailId: s.sent ? s.id : "" });
  return { status: s.sent ? "sent" : "failed", reason: s.sent ? "sent" : "send_failed", cls, member: !!d.member, profile: profile ? profile.via : "" };
}
export async function inboxRun(env, nowMs = Date.now(), { limit = 0, contacts } = {}) {
  if (!env || !env.DB || typeof env.DB.prepare !== "function") return { status: 503, body: { ok: false, code: "db_off" } };
  const n = Math.max(1, Math.min(LIM.maxPerCall, limit | 0 || LIM.perCall));
  const out = { ok: true, processed: 0, answered: 0, skipped: 0, failed: 0, more: false };
  const stale = new Date(nowMs - LIM.staleMin * MIN).toISOString(), t = new Date(nowMs).toISOString();
  try {
    /* an answer that was being sent when its run stopped: closed (its sender may be answered at his next message) */
    await env.DB.prepare(`UPDATE inbox_queue SET status = 'failed', reason = 'interrupted', ${WIPE} WHERE status = 'sending' AND done_at < ?`).bind(stale).run();
    const off = !inboxOn(env) ? "feature_off" : !mailOn(env) ? "mail_off" : "";
    const rows = (await env.DB.prepare("SELECT * FROM inbox_queue WHERE status = 'pending' OR (status = 'claimed' AND claimed_at < ?) ORDER BY id LIMIT ?").bind(stale, n + 1).all()).results || [];
    out.more = rows.length > n;
    for (const row of rows.slice(0, n)) {
      const c = await env.DB.prepare("UPDATE inbox_queue SET status = 'claimed', claimed_at = ? WHERE id = ? AND (status = 'pending' OR (status = 'claimed' AND claimed_at < ?))").bind(t, row.id, stale).run();
      if (!c.meta || !c.meta.changes) continue;                                              // another run has it
      let r;
      /* a reply to a buyer ↔ supplier thread first: relayed (never the automatic answer), even while the answers are switched off */
      try { r = await relayRow(env, row, nowMs); }
      catch (e) { if (noTable(e)) throw e; console.error("inbox relay", (e && e.name) || "error"); await settle(env, row.id, "failed", "relay_error", nowMs); r = { status: "failed", reason: "relay_error" }; }
      if (r) { /* settled */ }
      else if (off) { await settle(env, row.id, "skipped", off, nowMs); r = { status: "skipped", reason: off }; }
      else {
        try { r = await processRow(env, row, nowMs, { contacts }); }
        catch (e) { if (noTable(e)) throw e; console.error("inbox auto-reply", (e && e.name) || "error"); await settle(env, row.id, "failed", "error", nowMs); r = { status: "failed", reason: "error" }; }
      }
      out.processed++; if (r.status === "sent") out.answered++; else if (r.status === "failed") out.failed++; else out.skipped++;
    }
    /* housekeeping: finished rows (already emptied) are kept LIM.keepDays days for the 7-day rule and the owner's report */
    if (Math.random() < 0.05) { try { await env.DB.prepare("DELETE FROM inbox_queue WHERE status IN ('sent', 'skipped', 'failed') AND done_at != '' AND done_at < ?").bind(new Date(nowMs - LIM.keepDays * DAY).toISOString()).run(); } catch (e) { /* best effort */ } }
    return { status: 200, body: out };
  } catch (e) {
    if (noTable(e)) return { status: 200, body: { ok: false, skipped: "store_off" } };
    throw e;
  }
}

/* ---------- the owner's daily report: one block (answered / skipped by reason) ---------- */
const WHY = { sent: "أُرسل الرد / answered", recent_reply: "رُدّ عليه خلال 7 أيام / answered within 7 days", daily_cap: "حد اليوم / daily cap", own_address: "عنوان للمنصة / our own address", robot_sender: "مرسل آلي / robot sender",
  bulk: "قائمة بريدية / list or bulk", auto_submitted: "رسالة آلية / automatic mail", bounce: "إشعار تعذّر تسليم / bounce", spam_flag: "معلَّمة كمزعجة / flagged as spam", dmarc_fail: "فشل DMARC / DMARC fail", spf_fail: "فشل SPF / SPF fail",
  relay_unverified: "نسخة مُرحَّلة غير موثَّقة / relayed copy not authenticated", relay_no_reply_to: "نسخة مُرحَّلة بلا عنوان العميل / relayed copy without the customer's Reply-To",
  suspicious_attachment: "مرفق مشبوه / suspicious attachment", phishing: "عبارات احتيال / phishing words", phishing_signs: "علامات احتيال (رابط مضلِّل أو مرسل مقلِّد) / phishing signs (misleading link or lookalike sender)", no_sender: "بلا مرسل صالح / no valid sender", stale: "انتظرت طويلاً / waited too long", feature_off: "الرد موقوف / switched off",
  mail_off: "الإرسال غير مفعّل / mail is off", claimed: "عولجت في تشغيل آخر / taken by another run", interrupted: "انقطع الإرسال / interrupted", error: "خطأ / error",
  /* replies to a buyer ↔ supplier thread (relay.js) */
  relayed: "رد نُقل بين المشتري والمورّد / reply relayed between a buyer and a supplier", relay_duplicate: "رد نُقل من قبل / reply already relayed", relay_contact: "رد فيه بيانات تواصل: لم يُنقل / reply with contact details: not relayed",
  relay_wrong_sender: "رد من عنوان غير طرفي المحادثة / reply from an address outside the thread", relay_bad_token: "رمز محادثة غير صالح / invalid thread token", relay_empty: "رد بلا نص جديد / reply without new text",
  relay_rate: "حد ردود المحادثة / thread's reply limit", relay_closed: "الطلب مغلق / request closed", relay_off: "النقل غير مفعّل بعد / relay not enabled yet", relay_error: "خطأ في النقل / relay error" };
export async function inboxDayBlock(env, day) {
  let rows = [];
  try { rows = ((await env.DB.prepare("SELECT status, reason, COUNT(*) AS n FROM inbox_queue WHERE day = ? AND status IN ('sent', 'skipped', 'failed') GROUP BY status, reason ORDER BY n DESC").bind(day).all()).results) || []; } catch (e) { return { text: "", counts: null }; }
  let waiting = 0; try { waiting = (await env.DB.prepare("SELECT COUNT(*) AS n FROM inbox_queue WHERE status IN ('pending', 'claimed')").first("n")) || 0; } catch (e) { waiting = 0; }
  const answered = rows.filter(r => r.status === "sent").reduce((a, r) => a + r.n, 0), failed = rows.filter(r => r.status === "failed").reduce((a, r) => a + r.n, 0), skipped = rows.filter(r => r.status === "skipped").reduce((a, r) => a + r.n, 0);
  const L = [`الرد التلقائي على بريد المنصة اليوم / Mailbox auto-answer today: ${answered} رد / answered · ${skipped} بلا رد / not answered · ${failed} لم يُرسل / failed${waiting ? ` · ${waiting} في الانتظار / waiting` : ""}`];
  for (const r of rows.filter(x => x.status !== "sent")) L.push(`  ${WHY[r.reason] || r.reason || "-"}: ${r.n}`);
  return { text: L.join("\n"), counts: { answered, skipped, failed, waiting } };
}

/* ---------- GET /api/mail/health: why a message was (not) answered — reason words, counts and a time, nothing personal ----------
   inbox_today = {answered: n, <reason>: n, …} of the messages settled on the current local day (relay_unverified, relay_no_reply_to, bulk,
   robot_sender, recent_reply, phishing … as in WHY above; a failed send = its error word); inbox_last = {reason, at} of the most recent
   settled message (at = ISO time); inbox_waiting = the rows not handled yet. Fail soft: {} / null / 0 without the table. */
const reasonKey = r => (r.status === "sent" ? "answered" : /^[a-z0-9_]{1,40}$/.test(String(r.reason || "")) ? r.reason : r.status === "failed" ? "failed" : "other");
export async function inboxHealth(env, nowMs = Date.now()) {
  const out = { inbox_today: {}, inbox_last: null, inbox_waiting: 0 };
  if (!env || !env.DB || typeof env.DB.prepare !== "function") return out;
  try {
    const rows = ((await env.DB.prepare("SELECT status, reason, COUNT(*) AS n FROM inbox_queue WHERE day = ? AND status IN ('sent', 'skipped', 'failed') GROUP BY status, reason ORDER BY n DESC, reason").bind(localDay(nowMs)).all()).results) || [];
    for (const r of rows) { const k = reasonKey(r); out.inbox_today[k] = (out.inbox_today[k] || 0) + r.n; }
    const last = await env.DB.prepare("SELECT status, reason, done_at FROM inbox_queue WHERE status IN ('sent', 'skipped', 'failed') ORDER BY id DESC LIMIT 1").first();
    if (last) out.inbox_last = { reason: reasonKey(last), at: String(last.done_at || "") };
    out.inbox_waiting = (await env.DB.prepare("SELECT COUNT(*) AS n FROM inbox_queue WHERE status IN ('pending', 'claimed')").first("n")) || 0;
  } catch (e) { /* the table comes with the deploy: the health answer never fails for it */ }
  return out;
}
