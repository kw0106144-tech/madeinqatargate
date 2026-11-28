// Mints a short-lived Anam session token for Maryam. The Anam key stays on the server (Pages secret ANAM_API_KEY).
import { NAMES as N } from "./names.js";
/* The Anam personas come from config/assistants.mjs (anam_persona_id; created 2026-11-28 from the public pictures img/maryam.jpg and
   img/jassim.jpg, docs/OWNER-TODO.md item 12). Empty → 503 maryam_off / jassim_off. */
export const PERSONAS = Object.freeze({ maryam: N.assistant.anam_persona_id, jassim: N.advisor.anam_persona_id });
/* the persona of a call: a Pages variable ANAM_PERSONA_MARYAM / ANAM_PERSONA_JASSIM (not a secret) wins over the config, so the owner
   can switch a persona on without a code change */
export const personaOf = (env, who) => { const v = String((env && env["ANAM_PERSONA_" + String(who).toUpperCase()]) || PERSONAS[who] || "").trim(); return /^[0-9a-f-]{36}$/i.test(v) ? v : ""; };
const TOKEN_URL = "https://api.anam.ai/v1/auth/session-token", PERSONA_URL = "https://api.anam.ai/v1/personas/";
/* The website's call shows Maryam standing on the page: the same persona (prompt, voice, LLM, tools, settings — read from Anam at
   each call, so the Lab stays the one place to change her) with her chroma-green avatar, keyed out in the browser (data/maryam-live.js).
   Anything that cannot be copied faithfully → the saved persona as it is (her normal background; the page then fades its edges). */
export const MARYAM_STAND = false;
export const LIVE_AVATAR = Object.freeze({ maryam: "" }); // the standing chroma-key avatar: none for Maryam yet
const isId = v => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const isObj = v => v && typeof v === "object" && !Array.isArray(v);
const DIRECTOR = ["presetStyle", "expressivity", "customStylePrompt", "customIdlingStylePrompt"];
export function liveConfig(p, avatarId, out) {
  const no = w => { if (out) out.why = w; return null; };
  if (!isObj(p) || !isId(avatarId)) return no("shape");
  const voiceId = isObj(p.voice) ? p.voice.id : "", prompt = isObj(p.brain) ? p.brain.systemPrompt : "";
  if (!isId(voiceId)) return no("voice"); if (!isId(p.llmId)) return no("llm"); if (typeof prompt !== "string" || !prompt.trim()) return no("prompt");
  if (p.enableAudioPassthrough === true) return no("passthrough"); if (Array.isArray(p.knowledge) && p.knowledge.length) return no("knowledge");
  if (p.voiceSpeed != null && Number(p.voiceSpeed) !== 0) return no("voice_speed"); // no ephemeral field for a speed set in the Lab
  const tools = Array.isArray(p.tools) ? p.tools : [];
  const ids = Array.isArray(p.toolIds) ? p.toolIds.filter(isId) : tools.map(t => isObj(t) && (t._toolId || t.id || t.toolId)).filter(isId);
  if (tools.length > ids.length || (Array.isArray(p.toolIds) && ids.length !== p.toolIds.length)) return no("tools"); // a tool would be lost
  const c = { name: String(p.name || N.assistant.en).slice(0, 120), avatarId, voiceId, llmId: p.llmId, systemPrompt: prompt };
  if (typeof p.avatarModel === "string" && p.avatarModel) c.avatarModel = p.avatarModel;
  if (typeof p.languageCode === "string" && p.languageCode && p.languageCode !== "inherit") c.languageCode = p.languageCode;
  if (isObj(p.voiceDetectionOptions) && Object.keys(p.voiceDetectionOptions).length) c.voiceDetectionOptions = p.voiceDetectionOptions;
  if (isObj(p.voiceGenerationOptions) && Object.keys(p.voiceGenerationOptions).length) c.voiceGenerationOptions = p.voiceGenerationOptions;
  if (isObj(p.directorNotes)) { const d = {}; for (const k of DIRECTOR) if (p.directorNotes[k] != null) d[k] = p.directorNotes[k]; if (Object.keys(d).length) c.directorNotes = d; }
  if (typeof p.initialMessage === "string" && p.initialMessage.trim()) c.initialMessage = p.initialMessage;
  if (typeof p.skipGreeting === "boolean") c.skipGreeting = p.skipGreeting;
  if (typeof p.uninterruptibleGreeting === "boolean") c.uninterruptibleGreeting = p.uninterruptibleGreeting;
  if (typeof p.dynamicDirectorNotes === "boolean") c.dynamicDirectorNotes = p.dynamicDirectorNotes;
  if (ids.length) c.toolIds = ids;
  if (Number(p.maxSessionLengthSeconds) > 0) c.maxSessionLengthSeconds = Number(p.maxSessionLengthSeconds);
  return c;
}
async function readPersona(key, id) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 4000);
  try { const r = await fetch(PERSONA_URL + id, { signal: ctl.signal, headers: { Authorization: "Bearer " + key, Accept: "application/json" } }); return r.ok ? await r.json() : null; }
  catch (e) { return null; } finally { clearTimeout(tm); }
}
const HOUR_PER_IP = 6, DAY_ALL = 150; // per isolate (no shared store yet); Anam's own concurrency limit still applies
const hits = new Map(); let day = "", dayN = 0;

function limited(ip) {
  const now = Date.now(), d = new Date(now + 3 * 3600e3).toISOString().slice(0, 10);
  if (d !== day) { day = d; dayN = 0; hits.clear(); }
  if (dayN >= DAY_ALL) return "daily_cap";
  const a = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  if (a.length >= HOUR_PER_IP) return "rate_limited";
  a.push(now); hits.set(ip, a); dayN++;
  return "";
}

export async function session(env, request, body) {
  const who = String(body.persona || "maryam");
  if (who !== "maryam") return { status: 403, json: { error: "هذه المكالمة غير متاحة / not available", code: "persona_off" } }; // Jassim needs member sign-in (next phase)
  const key = String(env.ANAM_API_KEY || "").trim();
  const PID = personaOf(env, "maryam");
  if (!key || !PID) return { status: 503, json: { error: "المكالمة غير مفعّلة بعد / calls are not switched on yet", code: "maryam_off" } };
  const lim = limited(request.headers.get("CF-Connecting-IP") || "0");
  if (lim) return { status: 429, json: { error: "حاول بعد شوي / please try again later", code: lim } };
  /* owner decision 2026-11-26 (Lab): Maryam seated at her desk in her own office, the persona exactly as saved (avatar, voice, LLM,
     prompt, knowledge, tools). The standing chroma-green copy (liveConfig + LIVE_AVATAR) is kept for MARYAM_STAND = true. */
  const pRead = !MARYAM_STAND || body.stand === false ? null : await readPersona(key, PID);
  const lc = {}, live = pRead ? liveConfig(pRead, LIVE_AVATAR.maryam, lc) : null;
  let why = !MARYAM_STAND ? "desk" : body.stand === false ? "asked" : !pRead ? "persona_read" : !live ? "config_" + (lc.why || "") : "";
  const send = cfg => {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 10000);
    return fetch(TOKEN_URL, { method: "POST", signal: ctl.signal,
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ personaConfig: cfg, expiresInSeconds: 600, maxSessions: 1, clientLabel: "madeinqatargate-maryam" + (cfg.personaId ? "" : "-stand") }) })
      .finally(() => clearTimeout(tm));
  };
  try {
    let stand = !!live, r = await send(live || { personaId: PID });
    if (live && r.status >= 400 && r.status < 500) {
      let t = ""; try { t = (await r.text()).replace(/[^\x20-\x7E]+/g, " ").slice(0, 300); } catch (e) { /* none */ }
      console.error("maryam session: standing config refused", r.status, t); why = "refused_" + r.status + (t ? ": " + t : ""); stand = false; r = await send({ personaId: PID });
    }
    let j = null; try { j = await r.json(); } catch (e) { /* not JSON */ }
    if (!r.ok || !j || typeof j.sessionToken !== "string") { console.error("maryam session: anam", r.status); return { status: 502, json: { error: "تعذّر بدء المكالمة / could not start the call", code: "anam_error" } }; }
    return { status: 200, json: { sessionToken: j.sessionToken, persona: "maryam", stand, ...(why ? { stand_why: why } : {}) } };
  } catch (e) {
    return { status: 504, json: { error: "تعذّر بدء المكالمة / could not start the call", code: "anam_timeout" } };
  }
}
