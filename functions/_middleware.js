/* The gate in front of every page of Made in Qatar Gate (owner 2026-11-26: «الأمان والـ FIREWALL», like Made in Egypt Gate).
   Runs on the paths of _routes.json (pages and functions; the pictures, media and data files are served directly with _headers):
   - exploit scanners and secret-file probes (wp-login, xmlrpc, .env, .git, phpmyadmin, server-status, backups …) → 403, counted;
   - site-copying programs (HTTrack, WebCopier, SiteSucker, Wget, WebZIP, Offline Explorer, Teleport, scrapy, python-requests …)
     asking for a page → 403, counted (functions/_lib/guard.js e-mails the owner a digest at most every 6 hours, within the hour during an attack spike);
   - methods other than GET / HEAD on a page → 405 (the APIs under /api/ answer for themselves);
   - every answer gets the security headers (Pages does not apply _headers to Function responses), and the page rules of _headers
     (noindex on *.pages.dev and on the private pages, no-store on the payment pages).
   Search engines, AI search crawlers, browsers, Anam's tool calls (/api/…) and the deploy's smoke test (curl with Accept-Language) are
   never refused here.
   - Pages has no cron, and GitHub's schedule (.github/workflows/rfq-followup.yml) fires late or not at all: a page answered here (GET,
     never /api/) starts, in the background and at most once every 4 minutes per isolate, the follow-up of the buyer requests that are
     due (functions/_lib/rfq-followup.js followupTick, itself at most once every 4 minutes in all and never throwing); only with D1
     and the mail key, and never in the visitor's way (context.waitUntil, after the page was answered). */
import { blocked } from "./_lib/guard.js";
import { followupTick } from "./_lib/rfq-followup.js";
import { COPIER, PROBE, WP_OLD, screen, apiScreen, stopPage } from "./_lib/shield.js";
export { COPIER };
let NEXT_TICK = 0;   // this isolate's next follow-up tick (ms)

const SEC = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), midi=(), browsing-topics=()",
  "Strict-Transport-Security": "max-age=15552000",
  "Content-Security-Policy": "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "X-Permitted-Cross-Domain-Policies": "none",
};
const plain = (status, text, extra) => new Response(text, { status, headers: { ...SEC, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", ...(extra || {}) } });

/* The old site's URLs (deploy/old_urls.py → /data/legacy-urls.json, {map: {decoded path: target}, prefix: [[prefix, target]]}):
   a path the build does not have gets ONE 301 to its page or section here (Pages does not apply _redirects to Function paths).
   The visitor's query (?lang=en) is kept; the target's #fragment opens the item. Memo per isolate, 10 minutes. */
let LEG = null, LEG_T = 0;
async function legacyMap(env, url) {
  if (LEG && Date.now() - LEG_T < 6e5) return LEG;
  LEG = { map: {}, prefix: [] };
  try { const r = env && env.ASSETS ? await env.ASSETS.fetch(new URL("/data/legacy-urls.json", url.origin)) : null; if (r && r.ok) { const j = await r.json(); if (j && typeof j.map === "object") LEG = { map: j.map, prefix: Array.isArray(j.prefix) ? j.prefix : [] }; } } catch (e) { /* no map: plain 404 */ }
  LEG_T = Date.now();
  return LEG;
}
export function legacyTarget(L, url) {
  let p = url.pathname;
  try { p = decodeURIComponent(p); } catch (e) { /* keep it encoded */ }
  if (!p.endsWith("/")) p += "/";
  let to = Object.prototype.hasOwnProperty.call(L.map, p) ? L.map[p] : "";
  if (!to) for (const x of L.prefix) if (Array.isArray(x) && p.startsWith(x[0]) && p.length > x[0].length) { to = x[1]; break; }
  if (typeof to !== "string" || !/^\/[^/\\]/.test(to)) return "";
  const h = to.indexOf("#"), base = h < 0 ? to : to.slice(0, h), frag = h < 0 ? "" : to.slice(h);
  return base + url.search + frag;
}
const APEX = "madeinqatar.qa";

/* English pages (owner 2026-11-28: «تظهر في جوجل»): the English version of a page is the same page with ?lang=en (data/i18n.js translates
   it in the browser). So that a search engine sees it as its own page — the pair of the Arabic one in hreflang — its head is given here:
   <html lang="en" dir="ltr">, its own canonical and og:url (the clean address + ?lang=en), og:locale en_US, and the English <title> and
   description of /seo-en.json (seo.part.py seo_en, from the site's dictionary; a page without an English text keeps its Arabic one, which
   the browser then translates). Memo per isolate, 10 minutes. */
let SEOEN = null, SEOEN_T = 0;
async function seoEn(env, url) {
  if (SEOEN && Date.now() - SEOEN_T < 6e5) return SEOEN;
  SEOEN = {};
  try { const r = env && env.ASSETS ? await env.ASSETS.fetch(new URL("/seo-en.json", url.origin)) : null; if (r && r.ok) { const j = await r.json(); if (j && typeof j === "object") SEOEN = j; } } catch (e) { /* no map: the Arabic texts stay */ }
  SEOEN_T = Date.now();
  return SEOEN;
}
export function pageKey(path) {
  let p = path.replace(/\.html$/, "").replace(/\/+$/, "") || "/";
  if (p === "/index" || p === "/home") p = "/";
  return p;
}
/* no page address shows a file extension (khaled 2026-12-22): /tenders.html, /tenders.htm → /tenders, /index.html, /home.html, /home, /index → /
   in one 301; the browser keeps the #fragment itself (payment, tracking and record links). deploy/clean_urls.py cleans the links. */
export function cleanPath(path) {
  let p = path.replace(/\/(?:index|home)(?:\.html?)?\/?$/i, "/").replace(/\.html?$/i, "");
  return /^\/\//.test(p) ? "/" + p.replace(/^\/+/, "") : p || "/";
}
const escAttr = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function enHead(html, path, m) {
  const i = html.indexOf("</head>");
  if (i < 0) return html;
  let h = html.slice(0, i);
  const key = pageKey(path), canon = "https://" + APEX + (key === "/" ? "/" : key) + "?lang=en";
  h = h.replace(/<html lang="ar" dir="rtl">/, '<html lang="en" dir="ltr">')
    .replace(/(<link rel="canonical" href=")[^"]*(")/, "$1" + canon + "$2")
    .replace(/(<meta property="og:url" content=")[^"]*(")/, "$1" + canon + "$2")
    .replace(/<meta property="og:locale" content="ar_QA">/, '<meta property="og:locale" content="en_US">')
    .replace(/<meta property="og:locale:alternate" content="en_US">/, '<meta property="og:locale:alternate" content="ar_QA">');
  if (m && typeof m.t === "string" && m.t) {
    const t = escAttr(m.t);
    h = h.replace(/<title>[^<]*<\/title>/, "<title>" + t + "</title>")
      .replace(/(<meta property="og:title" content=")[^"]*(")/, "$1" + t + "$2").replace(/(<meta name="twitter:title" content=")[^"]*(")/, "$1" + t + "$2");
  }
  if (m && typeof m.d === "string" && m.d) {
    const d = escAttr(m.d);
    h = h.replace(/(<meta name="description" content=")[^"]*(")/, "$1" + d + "$2")
      .replace(/(<meta property="og:description" content=")[^"]*(")/, "$1" + d + "$2").replace(/(<meta name="twitter:description" content=")[^"]*(")/, "$1" + d + "$2");
  }
  return h + html.slice(i);
}

/* «وزود الحماية» (owner 2026-11-29) — functions/_lib/shield.js, the same on the five Gulf platforms:
   - secret-file and exploit probes (.env, .git, *.php, wp-login, backups …) → 403, counted as "probe" (functions/_lib/guard.js);
   - pages: site copiers, scraping libraries, headless browsers, curl without Accept-Language, a "Chrome" without browser headers → 403;
     more than shield LIMITS a minute from one network → 429 + Retry-After ("burst"); the search engines and AI search crawlers of the
     robots.txt, link previews and the owner's app (MIGApp) are never refused (a claimed crawler only slowed past a high limit);
   - /api/: flood control only (shield apiScreen; never the payment webhooks / returns or the health checks); an API answer without its
     own Cache-Control gets no-store;
   - an old WordPress address (feeds, tags, wp-json, uploads …) that this build has no page for → 410 Gone (not counted). */
const stop = (status, retry) => { const p = stopPage(status, retry); return new Response(p.body, { status, headers: { ...SEC, ...p.headers } }); };
const apiBusy = retry => new Response(JSON.stringify({ error: "طلبات كتير ورا بعض، استنّى دقيقة / Too many requests, please wait a minute", code: "rate_limited" }),
  { status: 429, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Retry-After": String(retry || 60) } });
function apiOut(res) {
  if (res.headers.has("Cache-Control") && res.headers.has("X-Content-Type-Options")) return res;
  const out = new Headers(res.headers);
  if (!out.has("Cache-Control")) out.set("Cache-Control", "no-store");
  if (!out.has("X-Content-Type-Options")) out.set("X-Content-Type-Options", "nosniff");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out });
}

export async function onRequest(context) {
  const { request, env } = context, url = new URL(request.url), path = url.pathname, m = request.method;
  const wait = context.waitUntil ? x => context.waitUntil(x) : null;
  const api = path === "/api" || path.startsWith("/api/");
  // www → the apex in one 301 (path and query kept); only GET / HEAD, so no form or API call is re-sent
  if (url.hostname.toLowerCase() === "www." + APEX && (m === "GET" || m === "HEAD"))
    return new Response(null, { status: 301, headers: { Location: "https://" + APEX + (api ? path : cleanPath(path)) + url.search, "Cache-Control": "public, max-age=86400" } });
  if (PROBE.test(path) && !path.startsWith("/media/")) { await blocked(env, request, "probe", wait); return plain(403, "Forbidden"); }
  if (api) {
    const s = apiScreen(request, { path });
    if (s) { if (s.first) await blocked(env, request, "burst", wait); return apiBusy(s.retry); }
  } else {
    if (m !== "GET" && m !== "HEAD") return plain(405, "Method not allowed", { Allow: "GET, HEAD" });
    const s = screen(request, { path });
    if (s) { if (s.status !== 429 || s.first) await blocked(env, request, s.kind, wait); return stop(s.status, s.retry); }
  }
  if (!api) {
    const to = cleanPath(path);
    if (to !== path) return new Response(null, { status: 301, headers: { ...SEC, Location: to + url.search, "Cache-Control": "public, max-age=3600" } });
  }
  const res = await context.next();
  if (api) return apiOut(res);
  if (wait && m === "GET" && env && env.DB && env.RESEND_API_KEY && Date.now() >= NEXT_TICK) { NEXT_TICK = Date.now() + 240e3; wait(followupTick(env, url.origin).catch(() => null)); }
  if (res.status === 404 && (m === "GET" || m === "HEAD")) {
    const to = legacyTarget(await legacyMap(env, url), url);
    if (to) { try { await res.body?.cancel(); } catch (e) { /* ignore */ } return new Response(null, { status: 301, headers: { ...SEC, Location: to, "Cache-Control": "public, max-age=3600" } }); }
  }
  if (res.status === 404 && (m === "GET" || m === "HEAD") && WP_OLD.test(path)) { try { await res.body?.cancel(); } catch (e) { /* ignore */ } return stop(410); }
  const h = new Headers(res.headers);
  for (const k in SEC) if (!h.has(k)) h.set(k, SEC[k]);
  let body = res.body;
  if (m === "GET" && res.status === 200 && url.searchParams.get("lang") === "en" && /^text\/html/i.test(h.get("Content-Type") || "") && !/^\/(pay|pay-admin|advisor|dashboard)(\.html)?$/.test(path)) {
    body = enHead(await res.text(), path, (await seoEn(env, url))[pageKey(path)]);
    h.delete("Content-Length"); h.set("Content-Language", "en");
    const et = h.get("ETag"); if (et) h.set("ETag", 'W/"en-' + et.replace(/^W\//, "").replace(/"/g, "") + '"');
  }
  if (/\.pages\.dev$/i.test(url.hostname) || /^\/(pay|pay-admin|advisor|dashboard|admin)(\.html)?$/.test(path)) h.set("X-Robots-Tag", "noindex, nofollow");
  if (/^\/(pay|pay-admin|advisor|dashboard|admin)(\.html)?$/.test(path)) h.set("Cache-Control", "no-store");   // the private pages are never cached
  if (/^\/(pay(-admin)?|admin)(\.html)?$/.test(path)) h.set("Referrer-Policy", "no-referrer");
  return new Response(body, { status: res.status, statusText: res.statusText, headers: h });
}
