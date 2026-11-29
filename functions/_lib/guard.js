/* «حماية الموقع» on the server (owner 2026-11-26, like Made in Egypt Gate):
   - record(): POST /api/ev/guard {t, p} from data/guard.js — the kind of attempt and the page path, counted in D1 guard_hits per day,
     browser family and keyed daily visitor hash (no IP stored); 30 reports / network / hour.
   - blocked(): what functions/_middleware.js turns away (site-copying programs, exploit scanners) is counted the same way.
   - the owner (TEAM_EMAIL, default info@madeinqatar.qa) gets ONE digest e-mail at most every 6 hours while attempts come in, within the hour when
     there is an attack spike (SPIKE: ≥ 300 attempts in about an hour, or ≥ 100 by programs, or ≥ 25 secret-file probes; owner 2026-11-29). */
import { now, line, ipHash, rateOk } from "./db.js";
import { sendMail, bilingual, mailOn } from "./mail.js";
import { botName } from "./shield.js";
import { NAMES as N } from "./names.js";

export const KINDS = Object.freeze(["save", "source", "devtools_key", "devtools_open", "save_image", "copier", "probe", "headless", "burst"]);
/* what only the server sees and stops (functions/_middleware.js + functions/_lib/shield.js): never accepted from a browser report */
export const SERVER_KINDS = Object.freeze(["copier", "probe", "headless", "burst"]);
const KIND_AR = { save: "حفظ الصفحة (Ctrl+S)", source: "عرض كود الصفحة (Ctrl+U)", devtools_key: "اختصار أدوات المطوّر (F12)", devtools_open: "فتح أدوات المطوّر",
  save_image: ("حفظ صورة أو كليك يمين على " + N.assistant.ar + " / " + N.advisor.ar), copier: "برنامج نسخ مواقع (اتمنع)", probe: "محاولة اختراق / بحث عن ملفات سرية (اتمنعت)",
  headless: "متصفح آلي (Headless) أو برنامج بيقلّد المتصفح (اتمنع)", burst: "طلبات كتير جداً من نفس الشبكة في دقايق (اتبطّأت)" };
const KIND_EN = { save: "Save page (Ctrl+S)", source: "View source (Ctrl+U)", devtools_key: "Developer-tools shortcut (F12)", devtools_open: "Developer tools opened",
  save_image: ("Save image / right-click on " + N.assistant.en + " or " + N.advisor.en), copier: "Site-copying program (blocked)", probe: "Exploit scan / secret-file probe (blocked)",
  headless: "Headless / automated browser or a fake browser (blocked)", burst: "Very many requests from one network in minutes (slowed down)" };
/* a digest at most every 6 hours; an attack spike (in about the last hour) is told within the hour */
export const MAIL_EVERY_MS = 6 * 3600000, SPIKE_EVERY_MS = 3600000;
export const SPIKE = Object.freeze({ all: 300, programs: 100, probes: 25 });
const dayUae = (ms = Date.now()) => new Date(ms + 3 * 3600000).toISOString().slice(0, 13);   // the local hour, YYYY-MM-DDTHH

export function uaFamily(ua) {
  ua = String(ua || "");
  const tool = botName(ua);   // the program's or crawler's own name (functions/_lib/shield.js)
  if (tool) return tool;
  const b = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Other";
  const o = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return b + (o ? " · " + o : "");
}
const cleanPath = p => line(String(p || "/").split(/[?#]/)[0], 120) || "/";

async function store(env, request, kind, page) {
  if (!env || !env.DB) return false;
  const t = now(), vis = (await ipHash(request, env)).slice(0, 16);
  try {
    await env.DB.prepare("INSERT INTO guard_hits (day, kind, page, ua, vis, n, first_at, last_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?) ON CONFLICT(day, kind, page, ua, vis) DO UPDATE SET n = n + 1, last_at = excluded.last_at")
      .bind(dayUae(), kind, cleanPath(page), uaFamily(request.headers.get("User-Agent")), vis, t, t).run();
    return true;
  } catch (e) { return false; } /* no table yet: the next deploy creates it */
}

/* one digest e-mail at most every 6 hours (within the hour during a spike), of what came in since the last one */
export async function maybeMail(env, nowMs = Date.now()) {
  if (!env || !env.DB || !mailOn(env)) return { sent: false, why: "off" };
  let last = 0; try { const r = await env.DB.prepare("SELECT v FROM mqa_meta WHERE k = 'guard_mail_at'").first("v"); last = Date.parse(r || "") || 0; } catch (e) { return { sent: false, why: "db" }; }
  if (nowMs - last < SPIKE_EVERY_MS) return { sent: false, why: "wait" };
  const spike = await spikeNow(env, nowMs);
  if (nowMs - last < MAIL_EVERY_MS && !spike) return { sent: false, why: "wait" };
  const since = new Date(last || nowMs - 23 * 3600000).toISOString();
  const rows = (await env.DB.prepare("SELECT kind, page, ua, vis, n FROM guard_hits WHERE last_at > ? ORDER BY last_at DESC LIMIT 500").bind(since).all()).results || [];
  if (!rows.length) return { sent: false, why: "none" };
  /* claim the hour first, so two requests at once do not both send */
  const claim = await env.DB.prepare("INSERT INTO mqa_meta (k, v) VALUES ('guard_mail_at', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v WHERE mqa_meta.v = ?")
    .bind(new Date(nowMs).toISOString(), last ? new Date(last).toISOString() : "").run().catch(() => null);
  if (!(claim && claim.meta && claim.meta.changes === 1)) return { sent: false, why: "raced" };
  const byKind = {}, pages = {}, visitors = new Set(), tools = {};
  for (const r of rows) { byKind[r.kind] = (byKind[r.kind] || 0) + r.n; pages[r.page] = (pages[r.page] || 0) + r.n; visitors.add(r.vis); if (SERVER_KINDS.includes(r.kind)) tools[r.ua] = (tools[r.ua] || 0) + r.n; }
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const ar = (spike ? "⚠️ هجمة على الموقع" : "ملخص حماية الموقع") + " — منصة صنع في قطر\n\nمن آخر تنبيه حصلت المحاولات دي (" + visitors.size + " زائر مختلف تقريباً):\n"
    + top(byKind).map(([k, n]) => "• " + (KIND_AR[k] || k) + ": " + n).join("\n")
    + "\n\nأكتر الصفحات:\n" + top(pages).map(([p, n]) => "• " + p + ": " + n).join("\n")
    + (Object.keys(tools).length ? "\n\nالبرامج اللي اتمنعت:\n" + top(tools).map(([u, n]) => "• " + u + ": " + n).join("\n") : "")
    + "\n\nالحفظ وعرض الكود وأدوات المطوّر اتقفلوا في الصفحة، وبرامج النسخ وأدوات الاختراق اترفضت قبل ما توصل للموقع. ما بنسجلش عناوين IP."
    + "\n\n" + RULE_AR;
  const en = (spike ? "Attack spike" : "Site protection digest") + " — Made in Qatar Gate\n\nSince the last alert (about " + visitors.size + " different visitors):\n"
    + top(byKind).map(([k, n]) => "• " + (KIND_EN[k] || k) + ": " + n).join("\n")
    + "\n\nTop pages:\n" + top(pages).map(([p, n]) => "• " + p + ": " + n).join("\n")
    + (Object.keys(tools).length ? "\n\nBlocked programs:\n" + top(tools).map(([u, n]) => "• " + u + ": " + n).join("\n") : "")
    + "\n\nSaving, view-source and developer tools were stopped on the page; copying programs and exploit scanners were refused before reaching the site. No IP addresses are stored."
    + "\n\n" + RULE_EN;
  const to = String(env.TEAM_EMAIL || "info@madeinqatar.qa").trim();
  const r = await sendMail(env, { to, id: "guard-" + new Date(nowMs).toISOString().slice(0, 13), subject: (spike ? "⚠️ هجمة على الموقع / Attack spike — " : "ملخص حماية الموقع / Site protection digest — ") + "Made in Qatar Gate",
    ...bilingual({ lang: "ar", ar, en, footAr: "منصة صنع في قطر · حماية الموقع", footEn: "Made in Qatar Gate · site protection" }) });
  return { sent: !!r.sent, spike, why: r.sent ? "" : r.error };
}

/* an attack spike: in about the last hour, SPIKE.all attempts in all, or SPIKE.programs by programs (copiers, scanners, headless
   browsers, floods), or SPIKE.probes secret-file probes (what is stored: at most 20 blocked requests a network an hour) */
export async function spikeNow(env, nowMs = Date.now()) {
  let rows = [];
  try { rows = (await env.DB.prepare("SELECT kind, SUM(n) AS n FROM guard_hits WHERE last_at > ? GROUP BY kind").bind(new Date(nowMs - 3600000).toISOString()).all()).results || []; } catch (e) { return false; }
  let all = 0, programs = 0, probes = 0;
  for (const r of rows) { const n = Number(r.n) || 0; all += n; if (SERVER_KINDS.includes(r.kind)) programs += n; if (r.kind === "probe") probes += n; }
  return all >= SPIKE.all || programs >= SPIKE.programs || probes >= SPIKE.probes;
}
const RULE_AR = "الملخص ده بيوصل كل 6 ساعات بالكتير، وبيوصل خلال ساعة لو في هجمة: " + SPIKE.all + " محاولة أو أكتر في حوالي ساعة، أو " + SPIKE.programs + " من برامج النسخ والفحص، أو " + SPIKE.probes + " محاولة بحث عن ملفات سرية.";
const RULE_EN = "This digest comes at most every 6 hours, and within the hour during an attack: " + SPIKE.all + " attempts or more in about an hour, or " + SPIKE.programs + " by copying / scanning programs, or " + SPIKE.probes + " secret-file probes.";

export async function record(env, request, body, wait) {
  const kind = String((body && body.t) || "");
  if (KINDS.indexOf(kind) < 0 || SERVER_KINDS.indexOf(kind) >= 0) return { status: 400, json: { error: "bad kind", code: "bad_kind" } };
  if (!(await rateOk(env, "guard|" + await ipHash(request, env), 30, 3600).catch(() => true))) return { status: 429, json: { ok: false, code: "rate_limited" } };
  const ok = await store(env, request, kind, body && body.p);
  if (ok && wait) wait(maybeMail(env).catch(() => null));
  return { status: 200, json: { ok } };
}

export async function blocked(env, request, kind, wait) {
  if (!env || !env.DB) return;
  const run = async () => {
    if (!(await rateOk(env, "gblk|" + await ipHash(request, env), 20, 3600).catch(() => false))) return;
    if (await store(env, request, kind, new URL(request.url).pathname)) await maybeMail(env).catch(() => null);
  };
  if (wait) wait(run().catch(() => null)); else await run().catch(() => null);
}
