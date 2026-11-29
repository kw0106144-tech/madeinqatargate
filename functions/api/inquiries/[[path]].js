// /api/inquiries — requests sent to the platform (signup registration with its invoice, rfq, contact). Logic: functions/_lib/inquiries.js.
//   POST /api/inquiries {kind, fields, plan?, lang, idem} → 201 {ref, invoice?} · GET /api/inquiries/health
//   /api/inquiries/<ref>/orders | quotes/<id>/accept|decline | received | rate, /api/inquiries/po → functions/_lib/orders.js
// Pages sends /api/inquiries* here before the catch-all functions/api/[[path]].js.
import { json, errOut, readJson, sameOrigin, needDb } from "../../_lib/db.js";
import { createInquiry } from "../../_lib/inquiries.js";
import { mailInquiry } from "../../_lib/inquiry-mail.js";
import { routeRequest } from "../../_lib/rfq-route.js";
import { followUpRun } from "../../_lib/rfq-followup.js";
import { registerTrouble, registerHelpAlert } from "../../_lib/mail-center.js";
import { isBuyerOrdersPath, handleBuyerOrders } from "../../_lib/orders.js";

export async function onRequest(context) {
  const { request, env } = context, url = new URL(request.url), p = url.pathname.replace(/\/+$/, "");
  try {
    if (p === "/api/inquiries/health") return json(200, { ok: true, db: !!(env && env.DB) });
    /* the buyer's quotes, purchase order, receipt and rating (functions/_lib/orders.js) */
    if (isBuyerOrdersPath(p)) return await handleBuyerOrders(request, env);
    if (p !== "/api/inquiries") return json(404, { error: "not found", code: "not_found" });
    if (request.method !== "POST") return json(405, { error: "POST only", code: "method" }, { Allow: "POST" });
    sameOrigin(request, url);
    needDb(env);
    const body = await readJson(request, 32768);
    const r = await createInquiry(env, request, body);
    /* the sender's e-mail (signup: the invoice and its payment link) and the team's copy, after the answer */
    if (r.status === 201 && context.waitUntil) context.waitUntil(afterInquiry(env, url.origin, body, r.body));
    return json(r.status, r.body);
  } catch (e) { return errOut(e, "inquiries"); }
}

/* after the answer, in the background: the sender's and the team's e-mails; a buyer request (rfq) routed to the matching REGISTERED
   members at once (functions/_lib/rfq-route.js; the directory's teasers, the buyer's closest companies and the team's list follow ~10
   minutes later, functions/_lib/rfq-followup.js, whose small run here also moves the older requests on); and an instant alert to info@
   when the message says its sender wanted to register but could not */
async function afterInquiry(env, origin, body, answer) {
  try { await mailInquiry(env, origin, body, answer); } catch (e) { /* never changes the request */ }
  const f = (body && body.fields && typeof body.fields === "object" ? body.fields : body) || {};
  if (body && body.kind === "rfq") { try { await routeRequest(env, answer.ref, { directory: false }); } catch (e) { console.warn("rfq routing failed", e && e.name); } }
  try { await followUpRun(env, Date.now(), { limit: 2, light: true }); } catch (e) { console.warn("rfq follow-up failed", e && e.name); }
  const said = [f.subject, f.message].filter(x => typeof x === "string").join("\n");
  if (body && body.kind !== "signup" && registerTrouble(said)) {
    try { await registerHelpAlert(env, { what: said, name: f.name, company: f.company, email: f.email, phone: f.phone, persona: body.source === "maryam" ? "maryam" : "form", page: body.page, verified: true, ref: answer.ref }); } catch (e) { /* the team's copy went anyway */ }
  }
}
