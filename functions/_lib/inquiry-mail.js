// E-mails after a request reaches the platform (POST /api/inquiries → 201):
//   - to the sender: signup → the invoice, the amounts and the invoice page's link (how to pay, the bank account, the receipt upload: bank.js bankLines); rfq / contact → the reference and what happens next;
//   - to the platform's team (TEAM_EMAIL, default info@madeinqatar.qa): the request itself, so it is followed up.
// Sent in the background (waitUntil) after the answer; a send that fails never changes the request. Without RESEND_API_KEY nothing is
// sent (mail.js answers mail_off). Only what the request already holds is used: never card data, never other members' data.
import { sendMail, bilingual, mailOn } from "./mail.js";
import { validate, fromMinor, PLANS } from "./inquiries.js";
import { itemsBlock } from "./rfq-items.js";
import { bankLines } from "./bank.js";
import { trackLink } from "./orders.js";
import { SITE } from "./mail-center.js";
const pname = (inv, l) => (PLANS[inv.plan] || {})[l] || "";
export const CLAIM_SITE = SITE;

const FOOT_AR = "منصة صنع في قطر · info@madeinqatar.qa", FOOT_EN = "Made in Qatar Gate · info@madeinqatar.qa";
const money = m => fromMinor(Math.round(m)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " QAR";
const KIND = { signup: ["طلب تسجيل", "Registration request"], rfq: ["طلب عرض سعر", "Request for quotation"], contact: ["رسالة", "Message"] };

export function messagesFor(origin, v, answer) {
  const out = [], ref = answer.ref, inv = answer.invoice, lang = v.lang === "en" ? "en" : "ar";
  if (v.email) {
    if (v.kind === "signup" && inv) {
      const link = origin + inv.pay_url;
      const vatAr = inv.vat ? `\nضريبة القيمة المضافة: ${money(inv.vat * 100)}` : "", vatEn = inv.vat ? `\nVAT: ${money(inv.vat * 100)}` : "";
      /* Qatar (owner 2026-11-28): no VAT; the bank details are shown only on the invoice page and the invoice itself, so the e-mail links there (bank.js bankLines) */
      const ar = `مرحباً ${v.name || ""}،\n\nاستلمنا طلب تسجيل ${v.company || "شركتكم"} في منصة صنع في قطر (رقم الطلب ${ref}).\n\nالفاتورة ${inv.no} — ${pname(inv, "ar")}\nالرسوم: ${money(inv.net * 100)}${vatAr}\nالإجمالي: ${money(inv.total * 100)}\n\n${bankLines("ar")}\nاكتبوا رقم الفاتورة ${inv.no} مرجعاً للدفع. يتفعّل حسابكم بعد تأكيد الدفع.\n\nصفحة الفاتورة:\n${link}`;
      const en = `Hello ${v.name || ""},\n\nWe received the registration request of ${v.company || "your company"} on Made in Qatar Gate (reference ${ref}).\n\nInvoice ${inv.no} — ${pname(inv, "en")}\nFee: ${money(inv.net * 100)}${vatEn}\nTotal: ${money(inv.total * 100)}\n\n${bankLines("en")}\nPlease quote the invoice number ${inv.no} as the payment reference. Your account is activated once the payment is confirmed.\n\nInvoice page:\n${link}`;
      out.push({ to: v.email, id: "inq-" + ref + "-payer", subject: lang === "en" ? `Your invoice ${inv.no} — Made in Qatar Gate` : `فاتورتكم ${inv.no} — منصة صنع في قطر`, ...bilingual({ lang, ar, en, footAr: FOOT_AR, footEn: FOOT_EN, button: { url: link, ar: "صفحة الفاتورة", en: "The invoice page" } }) });
    } else if (v.kind !== "signup") {
      const mine = l => { const b = itemsBlock(v.fields && v.fields.items, l); return b ? "\n\n" + b : ""; };
      const k = KIND[v.kind] || KIND.contact;
      /* a request for quotation: the signed tracking link (functions/_lib/orders.js), where the quotes of registered members arrive to be accepted */
      const tk = v.kind === "rfq" && answer.track ? answer.track : "";
      const ar = `مرحباً ${v.name || ""}،\n\nوصلنا ${k[0]} منكم، ورقمه ${ref}. فريق المنصة يتابعه ويرد عليكم على هذا البريد.${tk ? `\n\nعروض الأسعار من الشركات المسجّلة في المنصة تصلكم على هذا البريد وتظهر في صفحة متابعة طلبكم، ومنها توافقون على العرض المناسب فيصدر أمر الشراء:\n${tk}` : ""}`;
      const en = `Hello ${v.name || ""},\n\nWe received your ${k[1].toLowerCase()}, reference ${ref}. The platform's team follows it up and replies to this e-mail.${tk ? `\n\nQuotes from companies registered on the platform reach this e-mail and appear on your request's tracking page, where you accept the one that suits you and a purchase order is issued:\n${tk}` : ""}`;
      out.push({ to: v.email, id: "inq-" + ref + "-sender", subject: lang === "en" ? `${k[1]} ${ref} received — Made in Qatar Gate` : `وصلنا ${k[0]} ${ref} — منصة صنع في قطر`, ...bilingual({ lang, ar: ar + mine("ar"), en: en + mine("en"), footAr: FOOT_AR, footEn: FOOT_EN }) });
    }
  }
  return out;
}

export function teamMessage(env, v, answer) {
  const to = String((env && env.TEAM_EMAIL) || "info@madeinqatar.qa").trim();
  const k = KIND[v.kind] || KIND.contact, inv = answer.invoice;
  const lines = [`${k[0]} / ${k[1]}: ${answer.ref}`, `الاسم / Name: ${v.name || "-"}`, `الشركة / Company: ${v.company || "-"}`, `البريد / E-mail: ${v.email || "-"}`, `الهاتف / Phone: ${v.phone || "-"}`, `البلدية / Municipality: ${v.municipality || "-"}`];
  if (inv) lines.push(`الباقة / Plan: ${pname(inv, "ar")} / ${pname(inv, "en")}`, `الفاتورة / Invoice: ${inv.no} — ${money(inv.total * 100)}`);
  if (v.fields && v.fields.claim) lines.push(`مطالبة بملف في الدليل / Claims directory profile: ${CLAIM_SITE}${v.fields.claim}${v.fields.claim_name ? " — " + v.fields.claim_name : ""}`,
    "تحقّقوا من أن الشركة صاحبة هذا الملف قبل ربطه بحسابها؛ الحساب يُفتح بعد الدفع فقط. / Check that the company owns this profile before linking it to the account; the account opens only after payment.");
  if (v.subject) lines.push(`الموضوع / Subject: ${v.subject}`);
  const items = itemsBlock(v.fields && v.fields.items, "ar"); if (items) lines.push("", items);
  if (v.message) lines.push("", v.message);
  const text = lines.join("\n");
  return { to, id: "inq-" + answer.ref + "-team", replyTo: v.email || undefined, subject: `[${answer.ref}] ${k[0]} / ${k[1]}${v.company ? " — " + v.company : ""}`, text, html: `<pre style="font-family:Arial,Tahoma,sans-serif;white-space:pre-wrap">${text.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])}</pre>` };
}

export async function mailInquiry(env, origin, body, answer) {
  if (!mailOn(env) || !answer || !answer.ref || answer.repeated) return { sent: 0 };
  let v; try { v = validate(body); v.lang = body.lang === "en" ? "en" : "ar"; } catch (e) { return { sent: 0 }; }
  const a2 = v.kind === "rfq" ? { ...answer, track: await trackLink(env, answer.ref) } : answer;
  const msgs = [...messagesFor(origin, v, a2), teamMessage(env, v, answer)];
  let sent = 0;
  for (const m of msgs) { const r = await sendMail(env, m); if (r.sent) sent++; }
  return { sent };
}
