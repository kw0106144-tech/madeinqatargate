/* No contact details between a buyer and a supplier before a purchase order (owner decision 2026-11-29: «اه امنع … [يوصل للمشتري] عرض السعر
   والمنتج فقط … يرجى التسجيل»). Every free text the platform carries from one side to the other — a supplier's quote (its notes, lead
   time, minimum order, price), his written answer, a shipping note, the buyer's reason for declining a quote, a rating comment — is
   REFUSED when it holds a way to reach its writer outside the platform:
     - a phone number or an e-mail address (also spelled out: «name at domain dot com»; Arabic-Indic digits; digits broken by spaces,
       dots or dashes), a link or a bare web address (example.com, wa.me/…, t.me/…),
     - a social handle (@name; «insta: name», «telegram name» …),
     - a contact word («واتساب», «اتصل», «جوال», "call", "whatsapp", "mobile" …) followed by digits, however few.
   contactIn(text) → "" when the text is clean, else the kind found ("email" | "phone" | "link" | "handle" | "contact_digits"); the caller
   answers 400 contact_in_text with CONTACT_MSG and stores / sends NOTHING. scrubContacts(text) is for a text the platform shows to
   somebody who must not get a contact and cannot be asked to rewrite it (the buyer's specifications in the invitation of an unregistered
   factory, rfq-route.js teaserMessage): the contacts are cut out, the rest stays.
   Dates (2026-12-01), quantities, sizes, standards (ISO 9001:2015) and prices are not contacts. Pure functions. */
import { maskPII, MASK_EMAIL, MASK_PHONE } from "./websearch.js";

export const CONTACT_MSG = Object.freeze({
  ar: "غير مسموح ببيانات التواصل في عرض السعر (رقم هاتف أو واتساب، بريد إلكتروني، رابط أو حساب تواصل اجتماعي): المنصة توصل عرضكم إلى المشتري ويرد عليكم عبرها. احذفوا بيانات التواصل وأعيدوا الإرسال.",
  en: "Contact details are not allowed in a quote (a phone or WhatsApp number, an e-mail address, a link or a social handle): the platform delivers your quote and the buyer answers through it. Remove the contact details and send again.",
});
/* the same refusal for a text that is not a quote (a shipping note, a reason, a comment) */
export const CONTACT_MSG_TEXT = Object.freeze({
  ar: "غير مسموح ببيانات التواصل هنا (رقم هاتف أو واتساب، بريد إلكتروني، رابط أو حساب تواصل اجتماعي): التواصل بين المشتري والمورّد يتم عبر المنصة.",
  en: "Contact details are not allowed here (a phone or WhatsApp number, an e-mail address, a link or a social handle): the buyer and the supplier deal through the platform.",
});

const asciiDigits = s => String(s).replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x6f0));
/* a bare web address: only endings that are not also everyday words («days.in stock», «done.it» are not addresses) */
const TLD = "com|net|org|info|biz|app|shop|store|online|site|link|xyz|io|ae|sa|qa|om|kw|bh|eg|jo|iq|lb|tn|dz|tr|pk|cn|uk|de|fr";
const LINK_SRC = `https?:\\/\\/\\S*|www\\.\\S+|(?<![\\p{L}\\p{N}@._-])(?:wa|t)\\.me(?:\\/\\S*)?|(?<![\\p{L}\\p{N}@._-])[a-z0-9][a-z0-9-]{0,62}(?:\\.[a-z0-9-]{1,63}){0,3}\\.(?:${TLD})(?![\\p{L}\\p{N}-])(?:\\/\\S*)?`;
const LINK_RX = new RegExp(LINK_SRC, "iu");
const EMAIL_SRC = `[^\\s@<>()"'«»,;:]{1,64}\\s?@\\s?[^\\s@<>()"'«»,;:]{1,253}\\s?\\.\\s?[a-z]{2,24}`;
const EMAIL_RX = new RegExp(EMAIL_SRC, "i");
/* the messaging and social apps (names that are also everyday words — snap, signal, line — are left out) */
const APPS = "whats\\s*app|wa\\.me|واتس\\s*[اأآ]ب|واتساب|وتساب|telegram|t\\.me|تي?لي?[جغق]رام|instagram|insta|[اإ]نستا?[جغق]رام|[اإ]نستا|snap\\s*chat|سناب(?:\\s*شات)?|facebook|فيس\\s*بوك|tiktok|تيك\\s*توك|twitter|تويتر|linkedin|لينكد\\s*[اإ]ن|botim|بوتيم|viber|فايبر|skype|سكايب|wechat|وي\\s*تشات|messenger|ماسنجر";
/* a contact word, then (within a few characters) digits — any count from 5 up: «واتساب 55 123 45», "call 050-1234" */
const STRONG = `${APPS}|call(?:\\s+(?:me|us))?|(?:contact|reach|text|ring)\\s+(?:me|us)|اتصل(?:وا)?|[إا]تصل(?:وا)?|اتصال|كلم(?:ني|نا|وني|ونا)|راسل(?:ني|نا|وني|ونا)|تواصل(?:وا)?|للتواصل|رقمنا`;
const WORD_DIGITS_SRC = `(?<![\\p{L}\\p{N}])(?:${STRONG})(?![\\p{L}])[^\\p{N}\\n]{0,16}\\+?\\d(?:[\\s.\\-()]{0,2}\\d){4,}`;
/* a word that is also a product («mobile crane 25000 kg», «هاتف»): only with a number long enough to be a local phone number (7+ digits) */
const WEAK = "phone|mobile|tel|telephone|هاتف|تلفون|تليفون|جوال|موبايل";
const WEAK_DIGITS_SRC = `(?<![\\p{L}\\p{N}])(?:${WEAK})(?![\\p{L}])[^\\p{N}\\n]{0,12}\\+?\\d(?:[\\s.\\-()]{0,2}\\d){6,}`;
const WORD_DIGITS_RX = new RegExp(`${WORD_DIGITS_SRC}|${WEAK_DIGITS_SRC}`, "iu");
/* a social handle: @name, or an app's name followed by a Latin handle («insta: my_shop», "telegram my.shop") */
const AT_HANDLE_SRC = `(?<![\\p{L}\\p{N}._-])@[a-z_][a-z0-9_.]{2,29}`;
const AT_HANDLE_RX = new RegExp(AT_HANDLE_SRC, "iu");
const APP_HANDLE_SRC = `(?<![\\p{L}\\p{N}])(?:${APPS})(?![\\p{L}])\\s*[:：/\\-–—=]?\\s*@?([a-z][a-z0-9_.]{2,29})(?![\\p{L}])`;
const APP_HANDLE_RX = new RegExp(APP_HANDLE_SRC, "iu");
/* words that follow an app's name without being a handle ("WhatsApp Business", "Telegram channel") */
const HANDLE_WORDS = /^(?:id|account|page|profile|channel|group|username|user|handle|on|at|or|and|is|the|for|via|only|number|app|web|business|message|messages|chat|please|available|also|not|are|was|with|from|this|that|will|can)$/i;

/* a reference of the platform (a request «XXXX-2026-000123», its purchase order «PO-…», an invoice «INV-…») is not a phone number */
const REF_RX = /(?<![\p{L}\p{N}])(?:[A-Za-z]{2,6}-){1,2}\d{4}-\d{5,}(?![\p{L}\p{N}])/gu;
/* → "" (clean) | "email" | "phone" | "link" | "handle" | "contact_digits" */
export function contactIn(text) {
  const raw = String(text == null ? "" : text); if (!raw.trim()) return "";
  const t0 = asciiDigits(raw.normalize("NFKC")).replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "");
  const t = t0.replace(REF_RX, " ");
  if (EMAIL_RX.test(t)) return "email";
  const m = maskPII(t);
  if (m.includes(MASK_EMAIL)) return "email";
  if (m.includes(MASK_PHONE)) return "phone";
  if (LINK_RX.test(t)) return "link";
  if (WORD_DIGITS_RX.test(t)) return "contact_digits";
  if (AT_HANDLE_RX.test(t)) return "handle";
  const h = APP_HANDLE_RX.exec(t);
  if (h && !HANDLE_WORDS.test(h[1])) return "handle";
  return "";
}
export const hasContactStrict = s => contactIn(s) !== "";

/* a text shown to somebody who must not get a contact: phones, e-mails, links, handles and «contact word + digits» are cut out (the
   words around them stay), then the text is cut to `max` characters on one line */
export function scrubContacts(text, max = 300) {
  const once = scrubOnce(String(text == null ? "" : text));
  /* written as it was (m² stays m²); only a text that still hides a contact behind look-alike characters is normalised first */
  const t = contactIn(once) ? scrubOnce(String(text).normalize("NFKC")) : once;
  const cp = Array.from(t);
  return cp.length > max ? cp.slice(0, max).join("").trim() + "…" : t;
}
function scrubOnce(text) {
  let t = asciiDigits(text).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, " ");
  const refs = [];                                             // the platform's own references stay (they are not phone numbers)
  t = t.replace(REF_RX, m => "\u0002" + (refs.push(m) - 1) + "\u0002");
  t = t.replace(new RegExp(EMAIL_SRC, "gi"), " ");
  t = maskPII(t).split(MASK_EMAIL).join(" ").split(MASK_PHONE).join(" ");
  t = t.replace(new RegExp(LINK_SRC, "giu"), " ");
  t = t.replace(new RegExp(`${WORD_DIGITS_SRC}|${WEAK_DIGITS_SRC}`, "giu"), " ").replace(new RegExp(AT_HANDLE_SRC, "giu"), " ");
  t = t.replace(new RegExp(APP_HANDLE_SRC, "giu"), (x, name) => (HANDLE_WORDS.test(name) ? x : " "));
  t = t.replace(/\u0002(\d+)\u0002/g, (m, i) => refs[+i] || "");
  return t.replace(/\s+/g, " ").replace(/\s+([،,.;:])/g, "$1").replace(/^[\s،,.;:\-–—]+|[\s،,;:\-–—]+$/g, "").trim();
}
/* the same for a text of several lines (a quote's notes as they were stored before this rule): each line scrubbed, the line breaks kept */
export const scrubLines = (text, max = 3000) => String(text == null ? "" : text).split(/\r?\n/).map(l => scrubContacts(l, max)).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
/* a price written in figures only («12500000.00», «١٢٬٥٠٠») is a price, not a phone number — unless it is written like one (+…, 00…, 05…) */
const CUR_RX = /(?<![\p{L}])(?:aed|usd|eur|gbp|sar|qar|omr|kwd|bhd|egp|cny|dhs?|درهم|دراهم|ريال|دينار|دولار|يورو|جنيه)(?![\p{L}])|د\.إ|ر\.س|ر\.ق|ر\.ع|د\.ك|[$€£]/giu;
export function contactInPrice(price) {
  const t = asciiDigits(String(price == null ? "" : price)).trim(), n = t.replace(CUR_RX, " ").trim();
  if (/^\d[\d.,٫٬\s]*$/.test(n) && !/^(?:00|0\d{8,})/.test(n.replace(/\D/g, ""))) return "";
  return contactIn(t);
}
/* a company's name as the other side sees it: an e-mail address or a phone number written into the name is cut out (a name that is
   itself a web address, «Noon.com», stays as the platform shows it everywhere) */
export const nameNoContact = name => maskPII(String(name == null ? "" : name).replace(new RegExp(EMAIL_SRC, "gi"), " ")).split(MASK_EMAIL).join(" ").split(MASK_PHONE).join(" ").replace(/\s+/g, " ").trim();
