// The mail centre's endpoints (functions/api/mail/[[path]].js, functions/api/assist/[[path]].js, functions/api/me/requests/[[path]].js):
//   GET  /api/mail/health                     → {ok, db, mail, teaser, teaser_cap, inbox, inbox_today, inbox_last, inbox_waiting, relay, relay_email,
//                                               relay_subaddress}
//                                               (booleans, the cap where there is one, reason words and counts: nothing personal)
//                                               inbox_today = {answered: n, <reason>: n, …} of the mailbox's messages settled today, inbox_last = {reason, at} of the
//                                               latest one, inbox_waiting = the rows not handled yet (inbox-auto.js inboxHealth: reason words and counts, nothing personal)
//   GET | POST /api/mail/stop?t=&e=&k=        → the stop page (mail-center.js); POST = a mail app's one-click (RFC 8058)
//   POST /api/mail/daily-run[?limit=N]        → the 10:00 member report (member-daily.js), public and idempotent
//   POST /api/mail/owner-run                  → the owner's daily report (owner-report.js), public and idempotent
//   POST /api/mail/followup-run[?limit=N]     → the follow-up of buyer requests (rfq-followup.js: directory teasers ~10 minutes after a
//                                               request, the buyer's closest companies, the team's list, the 48 h reminder, members who
//                                               registered since), public and idempotent; .github/workflows/rfq-followup.yml every 15 minutes
//                                               + the one order reminder of functions/_lib/orders.js (3 days after «تم التسليم»)
//                                               + the mailbox's waiting messages (the next line)
//   POST /api/mail/inbox-run[?limit=N]        → the automatic answer to the platform's mailbox (inbox-auto.js): the rows the e-mail Worker
//                                               worker-inbox/ queued; public, idempotent, rate-limited; the Worker pings it after each message
//   POST /api/assist/register-help {what, …}  → the assistants' «could not register» tool (mail-center.js) → 200 {ok, text}
//   GET  /api/me/requests                     → the buyer requests routed to the signed-in member (rfq-route.js)
//   POST /api/me/requests/reply {ref, message}→ his answer to the buyer, through the platform
//   POST /api/me/requests/message {ref, text} → «رسالة للمشتري»: a message to the buyer of a request he answered (relay.js, owner 2026-12-03)
import { json, errOut, readJson, sameOrigin, needDb, ipHash, rateOk } from "./db.js";
import { mailOn } from "./mail.js";
import { mailStop, registerHelpTool } from "./mail-center.js";
import { memberDailyRun } from "./member-daily.js";
import { ownerRun } from "./owner-report.js";
import { followUpRun } from "./rfq-followup.js";
import { ordersRemind } from "./orders.js";
import { inboxRun, inboxOn, inboxHealth } from "./inbox-auto.js";
import { teasersOn, teaserCap, memberRequests, replyRequest } from "./rfq-route.js";
import { memberMessage, relayOn, relayMailOn } from "./relay.js";
import { authMember, effPlan, bearer, secretOf } from "./auth.js";
import { checkTool, readBody } from "./websearch.js";
import { jassimToolOk } from "./jassim-lookup.js";

const POST_ONLY = () => json(405, { error: "POST only", code: "method" }, { Allow: "POST" });
export async function handleMail(request, env) {
  env = env || {};
  const url = new URL(request.url), p = url.pathname.replace(/\/+$/, ""), M = request.method;
  try {
    if (p === "/api/mail/health") return json(200, { ok: true, db: !!env.DB, mail: mailOn(env), teaser: teasersOn(env), teaser_cap: teaserCap(env), inbox: inboxOn(env), ...(await inboxHealth(env)),
      /* the buyer ↔ supplier relay (relay.js): its tables, the relay Reply-To on (RELAY_EMAIL), replies to inbox+<token>@ (RELAY_SUBADDRESS) */
      relay: await relayOn(env), relay_email: relayMailOn(env), relay_subaddress: /^(1|on|true|yes)$/i.test(String(env.RELAY_SUBADDRESS || "").trim()) });
    if (p === "/api/mail/stop") { if (M !== "GET" && M !== "POST") return json(405, { error: "GET / POST only", code: "method" }, { Allow: "GET, POST" }); return await mailStop(env, url); }
    if (p === "/api/mail/daily-run") { if (M !== "POST") return POST_ONLY(); const r = await memberDailyRun(env, url.origin, Date.now(), { limit: parseInt(url.searchParams.get("limit"), 10) || 0 }); return json(r.status, r.body); }
    if (p === "/api/mail/followup-run") {
      if (M !== "POST") return POST_ONLY();
      const r = await followUpRun(env, Date.now(), { limit: parseInt(url.searchParams.get("limit"), 10) || 0 });
      /* the one reminder to buyers to confirm receipt / rate a purchase order (functions/_lib/orders.js) rides on the same 15-minute run */
      let orders = null; try { orders = await ordersRemind(env, Date.now()); } catch (e) { console.warn("orders reminder failed", e && e.name); }
      /* and the mailbox's waiting messages (functions/_lib/inbox-auto.js), so a lost ping of the e-mail Worker leaves nothing behind */
      let inbox = null; try { inbox = (await inboxRun(env, Date.now())).body; } catch (e) { console.warn("inbox run failed", e && e.name); }
      return json(r.status, r.body && typeof r.body === "object" ? { ...r.body, orders, inbox } : r.body);
    }
    if (p === "/api/mail/inbox-run") {
      if (M !== "POST") return POST_ONLY();
      /* public on purpose (the e-mail Worker worker-inbox/ has no secret): idempotent — every row is claimed in D1 before anything is
         sent — and rate-limited per network; it answers counts only */
      if (env.DB) { const net = await ipHash(request, env).catch(() => ""); if (!(await rateOk(env, "inboxrun|" + net, 30, 60).catch(() => true))) return json(429, { error: "طلبات كثيرة، حاول بعد قليل / Too many requests, try again shortly", code: "rate_limited" }, { "Retry-After": "60" }); }
      const r = await inboxRun(env, Date.now(), { limit: parseInt(url.searchParams.get("limit"), 10) || 0 });
      return json(r.status, r.body);
    }
    if (p === "/api/mail/owner-run") { if (M !== "POST") return POST_ONLY(); const r = await ownerRun(env, url.origin); return json(r.status, r.body); }
    return json(404, { error: "غير موجود / not found", code: "not_found" });
  } catch (e) { return errOut(e, "mail"); }
}

export async function handleAssist(request, env) {
  env = env || {};
  const url = new URL(request.url), p = url.pathname.replace(/\/+$/, "");
  try {
    if (p !== "/api/assist/register-help") return json(404, { error: "غير موجود / not found", code: "not_found" });
    if (request.method !== "POST") return POST_ONLY();
    if (+(request.headers.get("Content-Length") || 0) > 20000) return json(413, { error: "too large", code: "too_large" });
    const o = request.headers.get("Origin"); if (o && o !== url.origin) return json(403, { error: "forbidden", code: "origin" });
    const verified = (await checkTool(request, env)) === "" || (await jassimToolOk(request, env));
    const rb = (await readBody(request)) || {};
    if (rb.error === "too_large") return json(413, { error: "too large", code: "too_large" });
    let b = rb.b && typeof rb.b === "object" ? rb.b : {};
    if (b.arguments && typeof b.arguments === "object") b = b.arguments; // Anam may wrap a tool's arguments
    const r = await registerHelpTool(env, request, b, verified);
    return json(r.status, r.body);
  } catch (e) { console.error("assist error", e && e.name); return json(200, { ok: false, text: "صار خلل بسيط؛ خذ بريده أو رقمه وقل له إن الفريق يتواصل معه." }); }
}

export async function handleMeRequests(request, env) {
  env = env || {};
  const url = new URL(request.url), p = url.pathname.replace(/\/+$/, ""), M = request.method;
  try {
    if (p !== "/api/me/requests" && p !== "/api/me/requests/reply" && p !== "/api/me/requests/message") return json(404, { error: "غير موجود / not found", code: "not_found" });
    if (p === "/api/me/requests" && M !== "GET") return json(405, { error: "GET only", code: "method" }, { Allow: "GET" });
    if (p !== "/api/me/requests" && M !== "POST") return POST_ONLY();
    if (M === "POST") sameOrigin(request, url);
    needDb(env);
    if (!secretOf(env)) return json(503, { error: "الحسابات غير متاحة بعد / accounts are not available yet", code: "auth_off" });
    const m = bearer(request) ? await authMember(request, env) : null;
    if (!m) return json(401, { error: "سجّل الدخول أولاً / sign in first", code: "unauthorized" });
    const plan = effPlan(m);
    if (p === "/api/me/requests") return json(200, { ok: true, plan, requests: await memberRequests(env, m, plan) });
    /* «رسالة للمشتري» (owner 2026-12-03, functions/_lib/relay.js): a message to the buyer of a request the member answered */
    if (p === "/api/me/requests/message") return json(201, await memberMessage(env, m, plan, await readJson(request, 16384)));
    return json(200, await replyRequest(env, m, plan, await readJson(request, 16384)));
  } catch (e) { return errOut(e, "me-requests"); }
}
