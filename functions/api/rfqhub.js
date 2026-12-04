// POST /api/rfqhub?action=<list|health> — read-only feed of this platform's buyer requests (inquiries, kind "rfq") for the central
// RFQ Desk of the operator (rfq.elhousenigroup.com). Owner decision 2026-12-04: «اعملي داش بورد خاصه ب rfqs … مربوطه بي كل المنصات …
// وضيف عليها كمان made in كلها». The Desk calls it every few minutes with the header X-Hub-Key; only the SHA-256 of that key lives here
// (the key itself is on the Desk's server, never in this repository). Nothing is written: the platform's own flow (routing to members,
// quotes, orders, follow-ups) is untouched. Without D1 it answers 503 db_off like the other APIs.
import { tenderAction } from "../_lib/tenderhub.js";
const KEY_SHA256 = "8296e714f96bcc8f10dda07b6dcf8b0bc6df07942266e640667c78b8b22a21eb";
const H = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: H });
const enc = new TextEncoder();
async function sha256(s) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(String(s))))].map(b => b.toString(16).padStart(2, "0")).join(""); }
function safeEq(a, b) { a = String(a || ""); b = String(b || ""); if (!a || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
const s = (v, max) => String(v == null ? "" : v).slice(0, max || 5000);

export async function onRequest(context) {
  const { request, env } = context, url = new URL(request.url);
  if (request.method !== "POST") return json(405, { ok: false, error: "method" });
  const key = request.headers.get("X-Hub-Key") || "";
  if (!key || !safeEq(await sha256(key), KEY_SHA256)) return json(403, { ok: false, error: "key" });
  const action = url.searchParams.get("action") || "";
  if (action === "health") return json(200, { ok: true });
  /* the Tender Desk (functions/_lib/tenderhub.js): tenders and «طلب مناقصة محددة» requests */
  if (/^t(meta|list|get|save|hide|revert|reqs)$/.test(action)) {
    if (!env.DB || typeof env.DB.prepare !== "function") return json(503, { ok: false, error: "db_off" });
    try { let b = {}; try { b = await request.json(); } catch (e) { b = {}; } return json(200, await tenderAction(action, b || {}, env, url.origin, request.headers.get("X-Hub-User") || "desk")); }
    catch (e) { if (e && e.status) return json(200, { ok: false, error: e.code || "invalid", field: e.extra && e.extra.field, msg: String(e.message || "").slice(0, 200) }); console.error("tenderhub", action, e && e.message); return json(500, { ok: false, error: "error" }); }
  }
  if (action !== "list") return json(200, { ok: false, error: "not_supported" });
  if (!env.DB || typeof env.DB.prepare !== "function") return json(503, { ok: false, error: "db_off" });
  try {
    const r = await env.DB.prepare("SELECT ref, status, name, company, email, phone, subject, message, payload_json, lang, created_at FROM inquiries WHERE kind = 'rfq' ORDER BY created_at DESC LIMIT 500").all();
    const subs = (r.results || []).map(x => {
      let p = {}; try { p = JSON.parse(x.payload_json || "{}") || {}; } catch (e) { p = {}; }
      const items = Array.isArray(p.items) ? p.items : [];
      let details = s(x.message || p.message);
      if (items.length > 1 || (items[0] && items[0].specs)) details += (details ? "\n\n" : "") + items.map((it, i) => (i + 1) + ". " + s(it.name, 200) + (it.qty != null && it.qty !== "" ? " — " + s(it.qty, 40) + (it.unit ? " " + s(it.unit, 30) : "") : "") + (it.specs ? " — " + s(it.specs, 500) : "") + (it.delivery ? " (" + s(it.delivery, 40) + ")" : "")).join("\n");
      const dl = s(p.deadline, 60), region = s(p.municipality || p.governorate || p.emirate || p.region, 20);
      return { id: x.ref, at: x.created_at, lang: x.lang, status: x.status,
        f: { name: s(x.name, 120), company: s(x.company, 160), email: s(x.email, 254), phone: s(x.phone, 24), rtitle: s(p.product || x.subject, 200), product: s(p.product || x.subject, 200),
          details, qty: s(p.quantity, 100), location: [s(p.city, 100), region].filter(Boolean).join(" · "), sector: s(p.sector, 100), deadline: dl },
        files: [] };
    });
    return json(200, { ok: true, subs, desk: [], quotes: [], hold: true });
  } catch (e) {
    if (/no such table/i.test(String(e && e.message))) return json(503, { ok: false, error: "db_off" });
    console.error("rfqhub list", e && e.message);
    return json(500, { ok: false, error: "error" });
  }
}
