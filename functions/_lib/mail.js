/* E-mail delivery for Made in Qatar Gate (Resend, https://resend.com). Reused from Made in Egypt Gate's worker/src/email-center.js
   (viaResend): one POST https://api.resend.com/emails with an Idempotency-Key, a text AND an HTML body.
   Key: the Pages secret RESEND_API_KEY (copied from the repository's GitHub secrets by the deploy workflow). Without it mailOn() is
   false and nothing is sent (functions/_lib/auth.js answers 503 mail_off).
   Sender: «منصة صنع في قطر» <no-reply@madeinqatar.qa> — the owner must verify madeinqatar.qa in his Resend account
   (Resend → Domains: the SPF / DKIM records it shows go into the domain's DNS), else Resend refuses every message (403).
   Never logs an address, a subject or a body: only the provider's status. */
export const SENDER = Object.freeze({ name: "منصة صنع في قطر", email: "no-reply@madeinqatar.qa" });
const RESEND_URL = "https://api.resend.com/emails";

export const mailOn = env => !!String((env && env.RESEND_API_KEY) || "").trim();
const clip = (s, n) => String(s == null ? "" : s).slice(0, n);
export const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/* RFC 5322 display name: quoted when it holds a special character */
export const fmtFrom = f => { const n = String((f && f.name) || "").replace(/["\\\r\n]/g, "").trim(); return n ? `${/[()<>\[\]:;@\\,."]/.test(n) ? `"${n}"` : n} <${f.email}>` : f.email; };

/* what the owner's daily report says about a message (functions/_lib/owner-report.js): its kind from the id, one line of what it was.
   A sign-in code is never written down (the subject holds it). */
const KIND_OF = [[/^code-/, "signin_code"], [/^inq-/, "inquiry"], [/^jassim-daily-/, "jassim_daily"], [/^jassim-/, "jassim_mail"], [/^proof-/, "bank_proof"],
  [/^act-/, "activation"], [/^rej-/, "transfer_rejected"], [/^guard-/, "guard_alert"], [/^inbox-/, "inbox_reply"]];
export function logLine(m) {
  const id = String((m && m.id) || ""), k = (m && m.log && m.log.kind) || (KIND_OF.find(x => x[0].test(id)) || [0, "other"])[1];
  const what = k === "signin_code" ? "رمز الدخول / Sign-in code" : line1((m && m.log && m.log.what) || (m && m.subject) || "", 300);
  return { kind: line1(k, 40), company: line1((m && m.log && m.log.company) || "", 160), what };
}
const line1 = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
/* one row of mail_log (schema/mail-center.sql) per message: internal, read only by the owner's daily report. Never throws. */
async function logMail(env, m, r) {
  try {
    if (!env || !env.DB || typeof env.DB.prepare !== "function" || (m && m.log === false)) return;
    const l = logLine(m), t = new Date().toISOString(), day = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
    await env.DB.prepare("INSERT INTO mail_log (day, kind, to_email, company, what, status, provider_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(day, l.kind, line1(m.to, 254).toLowerCase(), l.company, l.what, r.sent ? "sent" : "failed", r.sent ? r.id : line1(r.error, 60), t).run();
  } catch (e) { /* the table comes with the deploy; a message is never held back by its log */ }
}

/* m = {to, subject, text, html, id?, replyTo?, attachments?: [{filename, content: base64}], headers?: {List-Unsubscribe…},
        log?: {kind, company, what} | false} → {sent:true, id} | {sent:false, error} (never throws) */
export async function sendMail(env, m) {
  const r = await deliver(env, m);
  if (r.error !== "mail_off" && r.error !== "bad_message") await logMail(env, m, r);
  return r;
}
/* the automatic answer to the mailbox (inbox-auto.js) also sets the thread and «this is an automatic answer» headers */
const HEADER_OK = /^(List-Unsubscribe|List-Unsubscribe-Post|List-Id|X-Entity-Ref-ID|Auto-Submitted|X-Auto-Response-Suppress|In-Reply-To|References)$/;
async function deliver(env, m) {
  if (!mailOn(env)) return { sent: false, error: "mail_off" };
  if (!m || !m.to || !m.subject) return { sent: false, error: "bad_message" };
  const hdr = {};
  if (m.headers && typeof m.headers === "object") for (const [k, v] of Object.entries(m.headers)) if (HEADER_OK.test(k) && v) hdr[k] = line1(v, 900);
  const att = Array.isArray(m.attachments) && m.attachments.length ? m.attachments.map(a => ({ filename: clip(a.filename, 120), content: String(a.content || "") })) : null;
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), att ? 30000 : 10000);
  try {
    const r = await fetch(RESEND_URL, {
      method: "POST", signal: ctl.signal,
      headers: { Authorization: "Bearer " + String(env.RESEND_API_KEY).trim(), "Content-Type": "application/json", ...(m.id ? { "Idempotency-Key": clip(m.id, 200) } : {}) },
      body: JSON.stringify({ from: fmtFrom(SENDER), to: [m.to], reply_to: m.replyTo || String((env && env.MAIL_REPLY_TO) || "info@madeinqatar.qa"), subject: clip(m.subject, 200), text: m.text, html: m.html, ...(att ? { attachments: att } : {}), ...(Object.keys(hdr).length ? { headers: hdr } : {}) }),
    });
    let j = {}; try { j = (await r.json()) || {}; } catch (e) { /* empty body */ }
    if (!r.ok || !j.id) { console.warn("mail: resend refused", r.status, clip(j.name || "", 60)); return { sent: false, error: "resend " + r.status }; }
    return { sent: true, id: clip(j.id, 100) };
  } catch (e) {
    console.warn("mail: resend unreachable", clip(e && e.name, 40));
    return { sent: false, error: "resend unreachable" };
  } finally { clearTimeout(tm); }
}

/* a bilingual message: the visitor's language first, the other one under it (text and branded HTML).
   Optional: code (a sign-in code shown big), button {url, ar, en} (one call to action). The HTML is table-based with inline styles,
   so it renders the same in Gmail, Outlook and phone mail apps; the logo is the site's own image. */
const LOGO = "https://madeinqatargate.pages.dev/img/logo-site.png";
const C = { green: "#5E0F27", red: "#9C6F24", ink: "#1F2937", muted: "#6B7280", line: "#E5E7EB", bg: "#F3F6F4" };
const para = s => esc(s).replace(/\r?\n\r?\n/g, "</p><p style=\"margin:0 0 14px\">").replace(/\r?\n/g, "<br>");
export function bilingual({ lang, ar, en, footAr, footEn, code, button, stop }) {
  const first = lang === "en" ? "en" : "ar", second = first === "en" ? "ar" : "en", TXT = { ar, en };
  /* stop = {url, ar, en}: the one-click stop link of this kind of e-mail, in the text and at the foot of the HTML */
  const foot = "—\n" + footAr + "\n" + footEn + (stop && stop.url ? "\n" + stop.ar + " / " + stop.en + ": " + stop.url : "");
  const text = `${TXT[first]}\n\n—\n\n${TXT[second]}${button ? "\n\n" + button.url : ""}\n\n${foot}`;
  const font = "font-family:Tahoma,'Segoe UI',Arial,sans-serif";
  const codeBox = code ? `<div style="margin:6px 0 18px;text-align:center"><span style="display:inline-block;${font};font-size:32px;font-weight:700;letter-spacing:8px;color:${C.green};background:#EAF4EE;border:1px dashed ${C.green};border-radius:12px;padding:12px 22px" dir="ltr">${esc(code)}</span></div>` : "";
  const btn = l => (button && button.url ? `<div style="margin:8px 0 18px;text-align:center"><a href="${esc(button.url)}" style="display:inline-block;${font};font-size:16px;font-weight:700;color:#fff;background:${C.red};text-decoration:none;border-radius:10px;padding:13px 28px">${esc(l === "en" ? button.en : button.ar)}</a></div>` : "");
  const block = l => {
    const dir = l === "ar" ? "rtl" : "ltr", al = l === "ar" ? "right" : "left";
    // the code / button sit after the block's first paragraph (where the text names them)
    const parts = String(TXT[l] || "").split(/\r?\n\r?\n/);
    const head = parts.shift() || "";
    const body = parts.filter(x => !(code && x.trim() === String(code))).join("\n\n");
    return `<td dir="${dir}" lang="${l}" style="${font};font-size:15px;line-height:1.8;color:${C.ink};text-align:${al};padding:24px 28px">`
      + `<p style="margin:0 0 14px;font-size:16px;font-weight:700">${para(head)}</p>${codeBox}${btn(l)}<p style="margin:0 0 14px">${para(body)}</p></td>`;
  };
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>`
    + `<body style="margin:0;padding:0;background:${C.bg}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};padding:24px 12px"><tr><td align="center">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid ${C.line}">`
    + `<tr><td style="background:#fff;padding:18px 28px;border-bottom:4px solid ${C.green};text-align:center"><img src="${LOGO}" width="150" height="73" alt="منصة صنع في قطر · Made in Qatar Gate" style="display:inline-block;border:0;max-width:150px;height:auto"></td></tr>`
    + `<tr>${block(first)}</tr>`
    + `<tr><td style="padding:0 28px"><div style="border-top:1px solid ${C.line}"></div></td></tr>`
    + `<tr>${block(second)}</tr>`
    + `<tr><td style="background:#F9FAFB;border-top:1px solid ${C.line};padding:16px 28px;${font};font-size:12px;line-height:1.7;color:${C.muted}">`
    + `<div dir="rtl" style="text-align:right">${esc(footAr)}</div><div dir="ltr" style="text-align:left">${esc(footEn)}</div>`
    + (stop && stop.url ? `<div style="text-align:center;margin-top:8px"><a href="${esc(stop.url)}" style="color:${C.muted};text-decoration:underline">${esc(stop.ar)}</a> · <a href="${esc(stop.url)}" style="color:${C.muted};text-decoration:underline" dir="ltr">${esc(stop.en)}</a></div>` : "")
    + `<div style="text-align:center;margin-top:8px"><a href="tel:+97444023000" style="color:${C.green};text-decoration:none" dir="ltr">+974 4402 3000</a> · <a href="mailto:info@madeinqatar.qa" style="color:${C.green};text-decoration:none">info@madeinqatar.qa</a></div></td></tr>`
    + `</table></td></tr></table></body></html>`;
  return { text, html };
}
