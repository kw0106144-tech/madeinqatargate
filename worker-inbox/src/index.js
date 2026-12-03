/* worker-inbox — the e-mail Worker of «الرد التلقائي على بريد المنصة» (owner 2026-11-29).
   The platform's mailbox stays on the owner's mail server; the server sends a COPY of every message to inbox@reply.<site domain> (a
   plain forward, or — the owner's way since 2026-11-29 — a new message through Resend: From = a relay address, the customer's address
   and name in Reply-To); Cloudflare Email Routing («Send to a Worker») hands the copy to email() below. Pages has no e-mail handler, so
   this Worker does ONE thing: it parses the message (postal-mime, its only dependency) and writes one row into inbox_queue of the SAME D1 database as the
   site (binding DB, schema/inbox.sql), then pings POST <SITE_ORIGIN>/api/mail/inbox-run (best effort; the site's follow-up run takes
   whatever a lost ping left). The decision and the answer are the site's (functions/_lib/inbox-auto.js).
   - No secrets at all: nothing is sent from here, nothing is read but the count of the day's rows.
   - Never setReject and never an exception out of email(): a reject would bounce the forwarded copy back to the mail server / the writer.
     A message over 10 MiB, a flood (more than LIM.perDay rows in 24 hours), a copy delivered twice or a database that is not ready are
     dropped quietly; the original is in the mailbox either way.
   - Never logs an address, a subject or a text: only a reason word. */
import PostalMime from "postal-mime";
import { attachmentRisk } from "./file-guard.js";
import { hrefMismatch, htmlLinks, linkRisk } from "./link-guard.js";

export const LIM = Object.freeze({ raw: 10 * 1024 * 1024, body: 20000, subject: 300, name: 120, header: 2000, headers: 60, atts: 40, perDay: 3000 });
/* the headers the decision reads (functions/_lib/inbox-auto.js), kept in the order of the message (topmost first). EVERY
   Authentication-Results / ARC-Authentication-Results header is kept, not only the first: a relayed copy is taken only when one of them
   says the relay's domain passed DKIM / DMARC. The Reply-To's display name (the customer's, on a relayed copy) is added as the entry
   «reply-to-name»: no real header has that name, and the table needs no new column. To / Cc / Delivered-To / X-Original-To are kept for
   the buyer ↔ supplier relay (owner 2026-12-03, functions/_lib/relay.js): a reply to inbox+<token>@reply.<site domain> names its thread
   there (and in env_to); the row is emptied once it is settled, like every other header. */
export const KEEP = Object.freeze(["authentication-results", "arc-authentication-results", "received-spf", "list-unsubscribe", "list-id", "list-post", "list-help",
  "feedback-id", "precedence", "auto-submitted", "x-auto-response-suppress", "x-autoreply", "x-autorespond", "x-spam-flag", "x-spam-status", "x-original-from",
  "content-type", "message-id", "references", "in-reply-to", "to", "cc", "delivered-to", "x-original-to"]);

const line = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const text = (v, max) => String(v == null ? "" : v).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
const addr = v => { const s = String(v || ""), m = s.match(/<\s*([^<>\s]+@[^<>\s]+)\s*>/) || s.match(/([^\s<>"',;:]+@[^\s<>"',;:]+)/); return m ? line(m[1], 254).toLowerCase() : ""; };
export const htmlToText = h => String(h || "").replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|li|h\d)>/gi, "\n").replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim();
async function sha256(s) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s))))].map(b => b.toString(16).padStart(2, "0")).join(""); }
/* owner 2026-12-03 («فحص لل spam او ال hack»): the row keeps the text only, so what needs the attachments' BYTES (a program behind «.pdf»,
   a script inside an image, an encrypted archive, a macro document, a PDF with a script: ./file-guard.js) and the HTML's LINKS (a link whose
   text shows one site and goes to another, a risky link behind «click here»: ./link-guard.js) is judged HERE and handed to the site as the
   entry «x-mig-guard» of the headers (no real header of that name is kept: KEEP). The site decides (functions/_lib/mail-guard.js). */
export function guardOf(p) {
  const out = [];
  try { const a = attachmentRisk(Array.isArray(p && p.attachments) ? p.attachments.slice(0, LIM.atts) : []); if (a) out.push(a); } catch (e) { /* the site still reads the names */ }
  try { const h = String((p && p.html) || ""); if (h) { if (hrefMismatch(h)) out.push("href_mismatch"); if (htmlLinks(h).some(l => linkRisk(l.href).length)) out.push("risky_link"); } } catch (e) { /* best effort */ }
  return out.join(",");
}
const noTable = e => /no such table|no such column/i.test(String((e && e.message) || e || ""));

/* → {stored: true, id} | {stored: false, reason}; never throws */
export async function store(message, env, nowMs = Date.now()) {
  try {
    if (!env || !env.DB || typeof env.DB.prepare !== "function") return { stored: false, reason: "db_off" };
    if (!message || !message.raw) return { stored: false, reason: "no_message" };
    if (message.rawSize && message.rawSize > LIM.raw) return { stored: false, reason: "too_large" };
    const buf = await new Response(message.raw).arrayBuffer();
    if (buf.byteLength > LIM.raw) return { stored: false, reason: "too_large" };
    let p;
    try { p = await PostalMime.parse(buf); } catch (e) { return { stored: false, reason: "parse" }; }
    const H = (Array.isArray(p.headers) ? p.headers : []).filter(h => h && KEEP.includes(h.key)).slice(0, LIM.headers).map(h => [h.key, line(h.value, LIM.header)]);
    const rn = line((Array.isArray(p.replyTo) && p.replyTo[0] && p.replyTo[0].name) || "", LIM.name).replace(/[<>"]/g, "");
    if (rn) H.push(["reply-to-name", rn]);
    const gd = guardOf(p);
    if (gd) H.push(["x-mig-guard", gd]);
    const mid = line(p.messageId || (H.find(h => h[0] === "message-id") || [])[1] || "", 400).toLowerCase();
    const atts = (Array.isArray(p.attachments) ? p.attachments : []).slice(0, LIM.atts).map(a => [String((a && a.filename) || "").slice(0, 200), line(a && a.mimeType, 100).toLowerCase(), line(a && a.disposition, 20).toLowerCase()]);
    const t = new Date(nowMs).toISOString();
    /* a flood never fills the database: the rows of the last 24 hours are counted first */
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM inbox_queue WHERE received_at > ?").bind(new Date(nowMs - 864e5).toISOString()).first("n");
    if ((n || 0) >= LIM.perDay) return { stored: false, reason: "flood" };
    const r = await env.DB.prepare(`INSERT OR IGNORE INTO inbox_queue (msg_key, env_from, env_to, from_addr, from_name, reply_to, subject, headers, body, attachments, raw_size, received_at, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`)
      .bind(mid ? (await sha256(mid)).slice(0, 40) : "", line(message.from, 254).toLowerCase(), line(message.to, 254).toLowerCase(), addr(p.from && p.from.address),
        line(p.from && p.from.name, LIM.name).replace(/[<>"]/g, ""), addr(Array.isArray(p.replyTo) && p.replyTo[0] && p.replyTo[0].address), line(p.subject, LIM.subject),
        JSON.stringify(H), text(p.text || htmlToText(p.html), LIM.body), JSON.stringify(atts), buf.byteLength, t).run();
    if (!r || !r.meta || !r.meta.changes) return { stored: false, reason: "duplicate" };
    return { stored: true, id: Number(r.meta.last_row_id) || 0 };
  } catch (e) {
    return { stored: false, reason: noTable(e) ? "store_off" : "error" };
  }
}

/* tells the site that a row is waiting (public, idempotent endpoint; no secret). Never throws. */
export async function ping(env) {
  for (const base of [env && env.SITE_ORIGIN, env && env.SITE_FALLBACK]) {
    const o = String(base || "").trim().replace(/\/+$/, "");
    if (!/^https:\/\/[a-z0-9.-]+$/i.test(o)) continue;
    try {
      const r = await fetch(o + "/api/mail/inbox-run", { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": "mig-inbox-worker" }, body: "{}", signal: AbortSignal.timeout(20000) });
      if (r && r.ok) return true;
    } catch (e) { /* the next address, then the site's own follow-up run */ }
  }
  return false;
}

export default {
  async email(message, env, ctx) {
    let r = { stored: false, reason: "error" };
    try { r = await store(message, env); } catch (e) { /* store() does not throw; nothing may leave email() */ }
    if (!r.stored) console.log("inbox:", r.reason);
    else { const p = ping(env); if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(p); else await p; }
    return r;
  },
  /* no HTTP surface: the Worker has no route (workers_dev = false) */
  async fetch() { return new Response("not found", { status: 404, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }); },
};
