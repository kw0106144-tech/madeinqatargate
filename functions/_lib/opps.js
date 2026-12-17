/* «للأعضاء فقط» — the members-only details of the opportunities (owner decision 2026-11-28): tenders, RFQs, project news, procurement
   news and contract awards. The public data files hold only each item's teaser (tools/opps_split.mjs); the locked fields are in
   functions/_gen/opps.js, an ES module written by the build and bundled into the Functions (never served as a file), read only here.

   GET /api/opps[?k=tend,rfq,rt,ri,aw,pr,nw][&v=<build version>]   (Authorization: Bearer <member session token>)
     200 {ok, v, built, plan, d: {<kind>: {<key>: {<field>: value, _t}}}}   only the kinds and markets the member's plan includes
         Cache-Control: private, max-age=900; Vary: Authorization (the page asks with ?v=<build version>, so a deploy is a new URL)
     401 unauthorized {register}            no session / a bad, expired or revoked token
     403 plan {need, register}              signed in, but the plan in force does not include the opportunities
     403 plan_expired {register, plan_until}
     429 rate_limited                       more than 60 reads an hour by one member, or 300 by one network
     503 db_off / auth_off / opps_off       no D1, no AUTH_SECRET, no build data
     405 method                             anything but GET / HEAD
   Kinds: tend = data/oldtend.js MIGTEND, rfq = data/oldrfq.js MIGRFQ, rt / ri = REAL.tenders / REAL.tenders_intl, aw = REAL.awards,
   pr = MIG.PROJECTS_REAL (and their updates = the project news), nw = REAL.news of the procurement category.
   The plan rules are those of data/plan.js (FEAT + markets): every kind needs the Basic plan or above; an international tender
   needs a plan that includes its market. No member data is in the answer; nothing here logs an address or a token. */
import { authMember, effPlan, bearer, json, err } from "./auth.js";
import { rateOk, ipHash, keyHash } from "./db.js";
import { webOpps, details, marketGroup } from "./webopps.js";
import { scrubOpps, scrubWeb } from "./hide-source.js";

export const PLAN_LV = Object.freeze({ visitor: 0, profile: 1, basic: 2, premium: 3, partner: 4, strategic: 5 });
const ALL = ["local", "gulf", "arab", "africa", "asia", "europe", "world"];
export const PLAN_MARKETS = Object.freeze({ visitor: [], profile: [], basic: ["local", "gulf", "arab"], premium: ALL.slice(0, 6), partner: ALL, strategic: ALL });
export const KINDS = Object.freeze(["tend", "rfq", "rt", "ri", "aw", "pr", "nw", "web"]);
export const NEED = "basic", REGISTER = "register.html#basic";
export const MEMBERS_ONLY_HINT = Object.freeze({
  ar: "تفاصيل هذي الفرص (الجهة الطارحة، المستندات، القيمة، بيانات التواصل) لأعضاء المنصة المشتركين فقط، من الباقة الأساسية فأعلى. قولي العنوان والبلدية والموعد فقط، وادعي العميل يسجّل عشان يشوف التفاصيل (maryam_navigate page=register plan=basic).",
  en: "The details of these opportunities (issuing entity, documents, value, contacts) are for the platform's paying members only, Basic plan or above. Say only the title, municipality and deadline, and invite the customer to register to see the details (maryam_navigate page=register plan=basic).",
});

/* the build's data (functions/_gen/opps.js); tests set their own with setOppsData */
let DATA, LOADED = false;
export function setOppsData(d) { DATA = d || null; LOADED = true; }
export async function oppsData() {
  if (!LOADED) {
    LOADED = true;
    try { DATA = (await import("../_gen/opps.js")).default || null; } catch (e) { DATA = null; }
  }
  return DATA;
}

/* the plan's share of the details */
export function forPlan(data, plan, kinds) {
  const lv = PLAN_LV[plan] || 0, mk = PLAN_MARKETS[plan] || [], d = {};
  if (lv < PLAN_LV[NEED] || !data || !data.d) return d;
  for (const k of kinds && kinds.length ? kinds : KINDS) {
    const src = data.d[k]; if (!src) continue;
    if (k !== "ri") { d[k] = src; continue; }
    const o = {}; for (const key of Object.keys(src)) if (mk.includes(src[key]._m || "")) o[key] = src[key];
    d[k] = o;
  }
  return d;
}
/* the member of a request when his plan in force includes the opportunities, else null (never throws) */
export async function oppsMember(request, env) {
  try {
    if (!bearer(request)) return null;
    const m = await authMember(request, env);
    if (!m) return null;
    const plan = effPlan(m);
    return (PLAN_LV[plan] || 0) >= PLAN_LV[NEED] ? { m, plan } : null;
  } catch (e) { return null; }
}

export async function handleOpps(request, env) {
  env = env || {};
  const M = request.method;
  if (M !== "GET" && M !== "HEAD") return err(405, "method", "GET فقط / GET only");
  if (!env.DB) return err(503, "db_off", "الخدمة غير متاحة مؤقتاً / service temporarily unavailable");
  if (!String(env.AUTH_SECRET || "").trim()) return err(503, "auth_off", "الدخول غير مفعّل بعد / sign-in is not switched on yet");
  const reg = { register: REGISTER, need: NEED };
  if (!bearer(request)) return err(401, "unauthorized", "التفاصيل للأعضاء — سجّل الدخول / Details are for members — sign in", reg);
  try {
    if (!(await rateOk(env, "opps|ip|" + (await ipHash(request, env)), 300, 3600))) return err(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل / too many requests, try again later");
  } catch (e) { /* the limiter needs the schema; the session check below still applies */ }
  const m = await authMember(request, env);
  if (!m) return err(401, "unauthorized", "انتهت الجلسة — سجّل الدخول مرة أخرى / Your session ended — sign in again", reg);
  try {
    if (!(await rateOk(env, "opps|m|" + (await keyHash(env, m.id)), 60, 3600))) return err(429, "rate_limited", "طلبات كثيرة، حاول بعد قليل / too many requests, try again later");
  } catch (e) { /* as above */ }
  const plan = effPlan(m);
  if ((PLAN_LV[plan] || 0) < PLAN_LV[NEED]) {
    if (m.plan && m.plan !== "visitor" && plan === "visitor") return err(403, "plan_expired", "انتهى اشتراكك — جدّد لتفتح التفاصيل / Your plan has ended — renew to open the details", { register: "register.html#plans", plan_until: m.plan_until || "" });
    return err(403, "plan", "التفاصيل لمشتركي الباقة الأساسية فأعلى / Details are for the Basic plan or above", reg);
  }
  const url = new URL(request.url);
  const kinds = String(url.searchParams.get("k") || "").split(",").map(x => x.trim()).filter(x => KINDS.includes(x));
  const onlyWeb = kinds.length === 1 && kinds[0] === "web";
  const data = await oppsData();
  if (!data && !onlyWeb) return err(503, "opps_off", "التفاصيل غير متاحة مؤقتاً / details temporarily unavailable");
  const d = scrubOpps(data ? forPlan(data, plan, kinds) : {});
  /* the opportunities found outside and published (webopps.js): the details of the markets his plan includes */
  if (!kinds.length || kinds.includes("web")) {
    const mk = PLAN_MARKETS[plan] || [], w = {};
    for (const r of await webOpps(env)) if (mk.includes(marketGroup(r.market))) w[r.id] = { ...scrubWeb(r.kind, details(r)), _t: String(r.title || "").slice(0, 24) };
    d.web = w;
  }
  const body = { ok: true, v: data ? data.v : "", built: data ? data.built : "", plan, d };
  return new Response(M === "HEAD" ? null : JSON.stringify(body), { status: 200, headers: {
    "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, max-age=900", Vary: "Authorization",
    "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" } });
}
