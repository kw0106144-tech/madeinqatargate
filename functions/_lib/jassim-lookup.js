/* POST /api/jassim/lookup — Jassim's search over the platform's data with the FULL records (buyer, official link, RFQ details,
   project owner and materials), the same search and answer as Maryam's /api/maryam/lookup (functions/_lib/lookup.js), which gives a
   visitor the teaser only (owner decision 2026-11-28). Jassim talks only to signed-in partner / strategic members (functions/_lib/jassim.js
   mints his calls), so his Anam tool «jassim_lookup» carries its own secret:
     header X-Jassim-Tool = HMAC-SHA256(ANAM_API_KEY, "jassim-lookup-v1") — set in the tool by /api/maryam/web/connect, server to Anam;
     different from Maryam's tool secret, so her tools never open the details.
   A member's own Bearer whose plan includes the opportunities is accepted too (the browser). Anything else: 401 unauthorized (a JSON a
   tool can say: «التفاصيل للأعضاء»). Rate limit: 600 calls an hour in all (the tool) / the member's share of /api/opps. */
import { hmacHex, safeEq } from "./websearch.js";
import { lookup } from "./lookup.js";
import { oppsMember } from "./opps.js";
import { NAMES as N } from "./names.js";

export const JASSIM_HEADER = "X-Jassim-Tool", JASSIM_LABEL = "jassim-lookup-v1";
let MEMO = { k: "", v: "" };
export async function jassimToolSecret(env) {
  const k = String((env && env.ANAM_API_KEY) || "").trim();
  if (!k) return "";
  if (MEMO.k !== k) MEMO = { k, v: await hmacHex(k, JASSIM_LABEL) };
  return MEMO.v;
}
export async function jassimToolOk(request, env) {
  const s = await jassimToolSecret(env), got = request.headers.get(JASSIM_HEADER) || "";
  return !!(s && got && safeEq(got, s));
}
let win = 0, n = 0;
const H = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const out = (status, body) => new Response(JSON.stringify(body), { status, headers: H });
async function readBody(request) {
  const raw = await request.text();
  if (raw.length > 20000) return null;
  if (!raw) return {};
  try { let v = JSON.parse(raw); if (typeof v === "string") v = JSON.parse(v); if (v && typeof v === "object") return v.arguments && typeof v.arguments === "object" ? v.arguments : v; } catch (e) { /* not JSON */ }
  try { return Object.fromEntries(new URLSearchParams(raw)); } catch (e) { return {}; }
}
export async function jassimLookup(request, env) {
  if (request.method !== "POST") return out(405, { error: "POST only", code: "method" });
  const tool = await jassimToolOk(request, env);
  if (!tool && !(await oppsMember(request, env))) return out(401, { ok: false, code: "unauthorized", error: "التفاصيل للأعضاء / members only", text: "هذي الأداة لأعضاء المنصة فقط.", results: [] });
  const h = Math.floor(Date.now() / 3600e3); if (h !== win) { win = h; n = 0; }
  if (++n > 600) return out(429, { ok: false, code: "rate_limited", text: "طلبات كثيرة، خلني أجرّب بعد شوي.", results: [] });
  const body = await readBody(request);
  if (!body) return out(413, { ok: false, code: "too_large", results: [] });
  try { return out(200, await lookup(env, new URL(request.url).origin, body, { full: true, persona: "advisor" })); }
  catch (e) { console.error("jassim lookup", e && e.message); return out(200, { ok: false, text: "صار خلل بسيط، خلني أجرّب مرة ثانية بعد شوي.", results: [] }); }
}
