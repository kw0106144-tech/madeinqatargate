// /api/* on madeinqatargate.pages.dev (and www.madeinqatar.qa once it points here).
import { lookup } from "../_lib/lookup.js";
import { session } from "../_lib/session.js";
import { record } from "../_lib/guard.js";
import { oppsMember } from "../_lib/opps.js";

const H = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: H });

async function readBody(request) {
  // tolerant: Anam may send the tool arguments as JSON, as a JSON string, or as form fields
  const raw = await request.text();
  if (!raw) return {};
  try { let v = JSON.parse(raw); if (typeof v === "string") v = JSON.parse(v); if (v && typeof v === "object") return v.arguments && typeof v.arguments === "object" ? v.arguments : v; } catch (e) { /* not JSON */ }
  try { return Object.fromEntries(new URLSearchParams(raw)); } catch (e) { return {}; }
}

export async function onRequest(context) {
  const { request, env } = context, url = new URL(request.url), p = url.pathname.replace(/\/+$/, "");
  try {
    if (p === "/api/health") return json(200, { ok: true, maryam: !!String(env.ANAM_API_KEY || "").trim() });
    if (request.method !== "POST") return json(405, { error: "POST only", code: "method" });
    if (request.headers.get("Content-Length") > 20000) return json(413, { error: "too large", code: "too_large" });
    const body = await readBody(request);
    if (p === "/api/maryam/session") {
      const o = request.headers.get("Origin");
      if (o && o !== url.origin) return json(403, { error: "forbidden", code: "origin" });
      const r = await session(env, request, body); return json(r.status, r.json);
    }
    if (p === "/api/ev/guard") {
      const o = request.headers.get("Origin");
      if (o && o !== url.origin) return json(403, { error: "forbidden", code: "origin" });
      const r = await record(env, request, body, context.waitUntil ? x => context.waitUntil(x) : null); return json(r.status, r.json);
    }
    /* a tool answers 200 even when nothing matched. Members only (owner 2026-11-28): the full records only with a member's own Bearer
       whose plan includes them; Anam's server call (Maryam talks to visitors) gets the teaser + the members_only hint */
    if (p === "/api/maryam/lookup") return json(200, await lookup(env, url.origin, body, { full: !!(await oppsMember(request, env)), persona: "assistant" }));
    return json(404, { error: "not found", code: "not_found" });
  } catch (e) {
    console.error("api error", p, e && e.message);
    return json(200, { ok: false, text: "صار خلل بسيط، خلّني أجرّب مرة ثانية بعد شوي.", results: [] });
  }
}
