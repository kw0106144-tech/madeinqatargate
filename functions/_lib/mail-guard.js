/* mail-guard.js — a suspicious e-mail at the platform's mailbox (owner 2026-12-03: «… او يتبعت ليهم ايميل بنفس الموضوع»; the same rules
   as Made in Egypt Gate's worker/src/mail-guard.js). The rules are the shared modules ./file-guard.js (attachmentRisk: the name and the
   declared type here; the BYTES are judged by the e-mail Worker worker-inbox/, which sees them, and reach this module as the queued
   message's entry «x-mig-guard») and ./link-guard.js (emailRisk: a link whose text shows another domain, a sender domain that imitates a
   platform, a platform's name from an outside address, an «invoice» with an outside link, urgency + payment words, risky links, spam).
   Used by functions/_lib/inbox-auto.js for both kinds of queued message:
     - the automatic answer: a suspicious message gets none;
     - a reply to a buyer ↔ supplier thread (relay.js): it is not relayed (relay.js passes text only, never an attachment or HTML).
   Each time the team's mailbox gets «⚠️ رسالة مشبوهة» with the REASON only — the place, the time and the sender's domain; never the
   attachment, the text, a link or the address. One alert per sender domain, place and reasons a day; SUSP_LIM.perDay a day for the platform.
   Switch: the Pages variable SUSPICIOUS_ALERTS = "0" stops the alerts (the messages are still not answered or relayed). Logs nothing personal. */
import { sendMail, bilingual } from "./mail.js";
import { line, sha256, rateOk } from "./db.js";
import { attachmentRisk } from "./file-guard.js";
import { emailRisk } from "./link-guard.js";

export const SUSP_LIM = Object.freeze({ perDay: 30 });
export const SUSP_WHY = Object.freeze({
  dangerous_attachment: ["مرفق خطر (برنامج أو سكربت أو صفحة ويب أو ملف بماكرو أو اسم مزدوج الامتداد)", "a dangerous attachment (a program, script, web page, macro file or double extension)"],
  encrypted_archive: ["ملف مضغوط محمي بكلمة سر (لا يمكن فحصه)", "a password-protected archive (it cannot be checked)"],
  pdf_active: ["ملف PDF فيه سكربت أو إجراء تلقائي أو ملف مضمَّن", "a PDF with a script, an automatic action or an embedded file"],
  archive: ["ملف مضغوط من غير عضو مسجّل", "an archive from someone who is not a registered member"],
  href_mismatch: ["رابط يُظهر عنوان موقع ويقود إلى موقع آخر", "a link whose text shows one site and leads to another"],
  lookalike_sender: ["عنوان المرسل يقلّد اسم المنصة", "the sender's domain imitates the platform's"],
  name_spoof: ["اسم المنصة ظاهر كاسم المرسل من عنوان خارجي", "the platform's name shown as the sender from an outside address"],
  invoice_link: ["«فاتورة» مع رابط خارجي", "an «invoice» with an outside link"],
  urgent_payment: ["عبارات استعجال مع طلب دفع أو تحويل", "urgency together with a payment or transfer request"],
  risky_link: ["رابط خطر (اختصار روابط أو عنوان IP أو اسم مقلَّد أو تنزيل برنامج)", "a risky link (a link shortener, an IP address, a lookalike name or a program download)"],
  spam: ["روابط مع عبارات احتيال أو رسائل مزعجة", "links together with phishing or spam wording"],
  phishing: ["عبارات احتيال (كلمة المرور، إيقاف الحساب، تأكيد الدفع …)", "phishing wording (password, suspended account, payment confirmation …)"],
});
/* what the e-mail Worker may hand over (worker-inbox/src/index.js guardOf) */
const WORKER_SIGNS = new Set(["dangerous_attachment", "encrypted_archive", "pdf_active", "archive", "href_mismatch", "risky_link"]);
export const ATTACHMENT_SIGNS = Object.freeze(["dangerous_attachment", "encrypted_archive", "pdf_active", "archive"]);
const PLACE = { inbox: ["بريد المنصة", "the platform's mailbox"], relay: ["ردّ على محادثة طلب بين مشترٍ ومورّد", "a reply to a request thread between a buyer and a supplier"] };
export const alertsOn = env => !/^(0|off|false|no)$/i.test(String((env && env.SUSPICIOUS_ALERTS) == null ? "" : env.SUSPICIOUS_ALERTS).trim());
const domainOf = a => { const s = String(a || "").toLowerCase(), i = s.lastIndexOf("@"); return i > 0 ? s.slice(i + 1).replace(/[^a-z0-9.-].*$/, "") : ""; };

/* the worker's entry of a queued message's headers ([{key, value}]) → its signs */
export const workerSigns = headers => (Array.isArray(headers) ? headers : []).filter(h => h && h.key === "x-mig-guard")
  .flatMap(h => String(h.value || "").split(/[\s,]+/)).filter(s => WORKER_SIGNS.has(s));
/* a queued message (inbox-auto.js messageOf) → [sign …]; an archive counts only for a writer who is not a registered member */
export function mailSigns(m, { sender = "", displayName = "", member = false, own = [] } = {}) {
  const out = [...workerSigns(m && m.headers)];
  const a = attachmentRisk((m && m.attachments) || [], { deep: false }); if (a) out.push(a);
  const e = emailRisk({ from: sender, fromName: displayName, subject: (m && m.subject) || "", text: (m && m.text) || "" }, { own });
  return [...new Set([...out, ...e.reasons])].filter(s => s !== "archive" || !member);
}

/* «⚠️ رسالة مشبوهة» to the team — the reason only. platform = {ar, en}. Never throws. */
export async function suspiciousAlert(env, { to = "", platform = {}, where = "inbox", reasons = [], from = "", nowMs = Date.now() } = {}) {
  try {
    if (!to || !env || !env.DB) return { sent: false, skipped: "no_mailbox" };
    if (!alertsOn(env)) return { sent: false, skipped: "feature_off" };
    const list = [...new Set(Array.isArray(reasons) ? reasons : [reasons])].filter(r => SUSP_WHY[r]).slice(0, 6);
    if (!list.length) return { sent: false, skipped: "no_reason" };
    const dom = line(domainOf(from), 120) || "-", day = new Date(nowMs).toISOString().slice(0, 10), place = PLACE[where] || PLACE.inbox;
    const h = (await sha256(["susp", where, dom, list.join(",")].join("|"))).slice(0, 12);
    if (!(await rateOk(env, `susp|${h}`, 1, 86400, nowMs))) return { sent: false, skipped: "dup" };
    if (!(await rateOk(env, "susp|all", SUSP_LIM.perDay, 86400, nowMs))) return { sent: false, skipped: "day_cap" };
    const t = new Date(nowMs).toISOString().replace("T", " ").slice(0, 16) + " UTC";
    const ar = `وصلت رسالة مشبوهة إلى ${place[0]}، ولم يُرسَل لها رد تلقائي ولم تُنقل إلى أحد.\n\nالسبب:\n${list.map(r => "• " + SUSP_WHY[r][0]).join("\n")}\n\nنطاق المرسل: ${dom}\nالوقت: ${t}\n\nالمرفق غير مرسَل مع هذا التنبيه. إذا كانت الرسالة في صندوق البريد: لا تفتح مرفقها ولا تضغط على أي رابط فيها، واحذفها أو بلّغ عنها كرسالة مزعجة.`;
    const en = `A suspicious message reached ${place[1]}; it got no automatic answer and was not passed on.\n\nReason:\n${list.map(r => "• " + SUSP_WHY[r][1]).join("\n")}\n\nSender's domain: ${dom}\nTime: ${t}\n\nThe attachment is not included. If the message is in the mailbox, do not open its attachment or click its links; delete it or report it as spam.`;
    const b = bilingual({ lang: "ar", ar, en, footAr: `${platform.ar || ""} — تنبيه داخلي لفريق المنصة.`, footEn: `${platform.en || ""} — an internal alert to the platform team.` });
    return await sendMail(env, { to, id: `guard-susp-${h}-${day}`, subject: `⚠️ رسالة مشبوهة — ${SUSP_WHY[list[0]][0]} / Suspicious message`, text: b.text, html: b.html,
      log: { kind: "guard_alert", company: "", what: `⚠️ رسالة مشبوهة / Suspicious message (${list.join(", ")})` } });
  } catch (e) { return { sent: false, error: "alert_failed" }; }
}
