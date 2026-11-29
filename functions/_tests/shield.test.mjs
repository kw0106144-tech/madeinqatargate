// node --test functions/_tests/*.test.mjs — «وزود الحماية في كل المنصات» (owner 2026-11-29): functions/_lib/shield.js through
// functions/_middleware.js (the same file on the five Gulf platforms). Who must pass: browsers, the owner's app (MIGApp), the search
// engines and AI search crawlers of the robots.txt, link previews, Anam's tool calls and the payment webhooks (Paymob / N-Genius) under
// /api/. Who is stopped: site copiers, scraping libraries, headless browsers, curl without Accept-Language, a fake Chrome, floods of
// pages or API calls from one network, secret-file probes. Old WordPress addresses answer 410. The owner's digest: every 6 hours at
// most, within the hour during an attack spike. Resend is mocked; no IP address is stored.
import test from "node:test";
import assert from "node:assert/strict";
import { onRequest as gate } from "../_middleware.js";
import { _resetShield, botName, welcome, LIMITS, PROBE, WP_OLD } from "../_lib/shield.js";
import { maybeMail, uaFamily, SPIKE } from "../_lib/guard.js";
import { envOf, ORIGIN } from "./pay-helpers.mjs";

const AL = "ar,en;q=0.8", T = Date.UTC(2026, 10, 29, 10, 0, 5);   // a fixed clock for the speed counters
const BROWSERS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.6; rv:133.0) Gecko/20100101 Firefox/133.0",
  "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 MIGApp/1.0 (android)",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MIGApp/1.0 (ios)",
];
const CRAWLERS = [
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.204 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)",
  "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)",
  "DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)",
  "Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +searchbot@anthropic.com)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)",
  "CCBot/2.0 (https://commoncrawl.org/faq/)",
  "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  "WhatsApp/2.24.25.78 A",
  "Twitterbot/1.0",
  "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)",
  "TelegramBot (like TwitterBot)",
  "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse",
];
const COPIERS = [
  "Mozilla/4.5 (compatible; HTTrack 3.0x; Windows 98)", "Wget/1.21.4", "Wget2/2.1.0", "python-requests/2.32.3", "Python-urllib/3.12", "Scrapy/2.11 (+https://scrapy.org)",
  "Go-http-client/2.0", "node-fetch/1.0 (+https://github.com/bitinn/node-fetch)", "axios/1.7.7", "okhttp/4.12.0", "Java/17.0.2", "libwww-perl/6.72",
  "SiteSucker/4.0", "Teleport Pro/1.72", "Mozilla/5.0 (compatible; Cyotek WebCopy/1.9)", "Offline Explorer/8.5", "WebCopier v5.4", "aiohttp/3.9 Python/3.12",
  "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)", "Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)",
  "Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)",
];
const HEADLESS = [
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Puppeteer",
  "Mozilla/5.0 (X11; Linux x86_64) Playwright/1.48 Chrome/131.0.0.0",
  "Mozilla/5.0 (Unknown; Linux x86_64) AppleWebKit/538.1 (KHTML, like Gecko) PhantomJS/2.1.1 Safari/538.1",
];
const html = () => new Response("<!doctype html><title>ok</title>", { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
const json = () => new Response('{"ok":true}', { status: 200, headers: { "Content-Type": "application/json" } });
const notFound = () => new Response("<!doctype html><title>404</title>", { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
async function hit(env, path, { ua = BROWSERS[0], lang = AL, method = "GET", ip = "198.51.100.10", asn, next = html, headers = {}, nowMs } = {}) {
  const h = { "CF-Connecting-IP": ip, ...(ua ? { "User-Agent": ua } : {}), ...(lang ? { "Accept-Language": lang } : {}), ...headers };
  const r = new Request(ORIGIN + path, { method, headers: h, body: method === "GET" || method === "HEAD" ? undefined : "{}" });
  if (asn) Object.defineProperty(r, "cf", { value: { asn } });
  const waits = [], res = await gate({ request: r, env, next: async () => next(), waitUntil: p => waits.push(p) });
  await Promise.all(waits);
  return res;
}
function mockResend() {
  const sent = [], real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => { if (String(url) !== "https://api.resend.com/emails") throw new Error("unexpected fetch " + url); sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "m" + sent.length }), { status: 200 }); };
  return { sent, restore() { globalThis.fetch = real; } };
}

test("browsers, the owner's app, search engines, AI search crawlers and link previews are served (crawlers even without Accept-Language)", async () => {
  _resetShield(() => T); const env = envOf();
  for (const ua of BROWSERS) assert.equal((await hit(env, "/factories.html", { ua, headers: { "Sec-Fetch-Mode": "navigate" } })).status, 200, ua);
  for (const ua of CRAWLERS) {
    assert.equal((await hit(env, "/factories.html", { ua, lang: "" })).status, 200, ua);
    assert.ok(welcome(ua), "welcome: " + ua);
  }
  assert.equal(env.DB.rows("SELECT * FROM guard_hits").length, 0, "nothing counted");
});

test("site copiers, scraping libraries, headless browsers, curl without Accept-Language and a fake Chrome get 403 on pages, counted by name", async () => {
  _resetShield(() => T); const env = envOf();
  let i = 0;   // one network each: what is stored is at most 20 blocked requests of a network an hour
  for (const ua of COPIERS) assert.equal((await hit(env, "/company.html", { ua, ip: "198.51.100." + (100 + i++) })).status, 403, ua);
  for (const ua of HEADLESS) assert.equal((await hit(env, "/company.html", { ua, ip: "198.51.100." + (100 + i++) })).status, 403, ua);
  assert.equal((await hit(env, "/", { ua: "curl/8.5.0", lang: "", ip: "198.51.100.99" })).status, 403, "curl without Accept-Language");
  assert.equal((await hit(env, "/", { ua: "curl/8.5.0" })).status, 200, "the deploy's smoke test sends Accept-Language");
  const fake = await hit(env, "/tenders.html", { ua: BROWSERS[0], lang: "" });
  assert.equal(fake.status, 403, "a Chrome without Accept-Language and Sec-Fetch-Mode is not a browser");
  assert.equal(fake.headers.get("X-Robots-Tag"), "noindex, nofollow"); assert.equal(fake.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal((await hit(env, "/tenders.html", { ua: BROWSERS[0], lang: "", headers: { "Sec-Fetch-Mode": "navigate" } })).status, 200, "Sec-Fetch-Mode alone is enough");
  const rows = env.DB.rows("SELECT kind, ua FROM guard_hits");
  for (const n of ["HTTrack", "python-requests", "AhrefsBot", "Bytespider", "curl"]) assert.ok(rows.some(r => r.kind === "copier" && r.ua === n), n + " named in the digest, not an Android / Safari family");
  assert.ok(rows.some(r => r.kind === "headless" && r.ua === "HeadlessChrome"));
});

test("/api/: Anam's tool calls, the GitHub daily runs and the payment webhooks pass whatever their User-Agent; only floods are slowed", async () => {
  _resetShield(() => T); const env = envOf();
  for (const [path, ua] of [["/api/x/lookup", "python-requests/2.32.3"], ["/api/assist/register-problem", "node"], ["/api/mail/daily-run", "curl/8.5.0"],
    ["/api/pay/webhook/paymob", "python-requests/2.31"], ["/api/pay/webhook/ngenius", "Java/17"], ["/api/pay/return/ngenius", BROWSERS[0]]])
    assert.equal((await hit(env, path, { ua, lang: "", method: path.includes("return") ? "GET" : "POST", next: json })).status, 200, path);
  // the webhooks and the health checks: never limited, even from one address
  for (let i = 0; i < LIMITS.api + 50; i++) assert.equal((await hit(env, "/api/pay/webhook/ngenius", { ua: "Java/17", method: "POST", ip: "198.51.100.20", next: json })).status, 200);
  for (let i = 0; i < LIMITS.api + 5; i++) await hit(env, "/api/inquiries/health", { ip: "198.51.100.21", next: json });
  assert.equal((await hit(env, "/api/inquiries/health", { ip: "198.51.100.21", next: json })).status, 200);
  // a tool endpoint: LIMITS.api a minute from one network (Anam's servers call for every visitor at once), then 429
  let last; for (let i = 0; i <= LIMITS.api; i++) last = await hit(env, "/api/x/lookup", { ua: "node", method: "POST", ip: "198.51.100.22", next: json });
  assert.equal(last.status, 429); assert.ok(+last.headers.get("Retry-After") > 0); assert.equal((await last.json()).code, "rate_limited");
  // the forms (sign-in, inquiries, payments, opportunities): LIMITS.form a minute
  for (let i = 0; i < LIMITS.form; i++) assert.equal((await hit(env, "/api/auth/start", { method: "POST", ip: "198.51.100.23", next: json })).status, 200);
  assert.equal((await hit(env, "/api/auth/start", { method: "POST", ip: "198.51.100.23", next: json })).status, 429);
  assert.equal((await hit(env, "/api/auth/start", { method: "POST", ip: "198.51.100.24", next: json })).status, 200, "another network is not affected");
  assert.equal(env.DB.rows("SELECT * FROM guard_hits WHERE kind = 'burst'").length, 2, "each flood counted once, not per request");
  const own = await hit(env, "/api/x/lookup", { method: "POST", ip: "198.51.100.25", next: () => new Response("{}", { headers: { "Cache-Control": "private, max-age=60" } }) });
  assert.equal(own.headers.get("Cache-Control"), "private, max-age=60", "an API answer's own Cache-Control is kept");
  const bare = await hit(env, "/api/x/lookup", { method: "POST", ip: "198.51.100.25", next: () => new Response("{}") });
  assert.equal(bare.headers.get("Cache-Control"), "no-store", "an API answer without one is never stored");
  assert.equal(bare.headers.get("X-Frame-Options"), null, "no page headers on the API");
});

test("bulk page crawling: a browser network gets 429 past LIMITS.page a minute; a claimed crawler past LIMITS.bot; a verified one never", async () => {
  _resetShield(() => T); const env = envOf();
  let r; for (let i = 0; i <= LIMITS.page; i++) r = await hit(env, "/company.html?i=" + i, { ip: "198.51.100.30" });
  assert.equal(r.status, 429); assert.ok(+r.headers.get("Retry-After") > 0); assert.equal(r.headers.get("Cache-Control"), "no-store");
  assert.match(await r.text(), /استنّى دقيقة[\s\S]*Please wait a minute/);
  assert.equal((await hit(env, "/company.html", { ip: "198.51.100.31" })).status, 200, "another network");
  const gb = CRAWLERS[0];
  for (let i = 0; i < LIMITS.page + 10; i++) r = await hit(env, "/company.html", { ua: gb, lang: "", ip: "66.249.66.1" });
  assert.equal(r.status, 200, "Googlebot (by name) is not held to the browsers' limit");
  for (let i = 0; i < LIMITS.bot + 10; i++) r = await hit(env, "/company.html", { ua: gb, lang: "", ip: "66.249.66.2", asn: 15169 });
  assert.equal(r.status, 200, "Googlebot from Google's own network: no limit at all");
  for (let i = 0; i <= LIMITS.bot; i++) r = await hit(env, "/company.html", { ua: gb, lang: "", ip: "203.0.113.99", asn: 16509 });
  assert.equal(r.status, 429, "a «Googlebot» from a cloud network is slowed past the crawler limit");
  assert.equal(welcome(gb, 16509), "claimed"); assert.equal(welcome(gb, 15169), "verified"); assert.equal(welcome(BROWSERS[0]), "");
  assert.equal(welcome(CRAWLERS[3], 8075), "verified", "Bingbot from Microsoft's network");
});

test("probes for secret files and exploits → 403 counted; old WordPress addresses without a page → 410 not counted; real pages untouched", async () => {
  _resetShield(() => T); const env = envOf();
  for (const p of ["/.env", "/.env.local", "/.git/config", "/wp-login.php", "/xmlrpc.php", "/index.php", "/wp-config.php.bak", "/backup.sql", "/db.sqlite",
    "/phpmyadmin/", "/vendor/phpunit/phpunit/src/Util/PHP/eval-stdin.php", "/.aws/credentials", "/server-status", "/admin/config.php", "/.DS_Store", "/composer.json", "/shell.aspx"]) {
    assert.equal((await hit(env, p)).status, 403, p);
    assert.ok(PROBE.test(p), p);
  }
  for (const p of ["/factories.html", "/company.html", "/media/catalogue.zip", "/.well-known/assetlinks.json", "/llms.txt", "/vendors.html"]) assert.ok(!PROBE.test(p) || p.startsWith("/media/"), p);
  assert.equal((await hit(env, "/media/catalogue.zip", { next: () => new Response("zip") })).status, 200);
  assert.ok(env.DB.rows("SELECT * FROM guard_hits WHERE kind = 'probe'").length > 0);
  const n0 = env.DB.rows("SELECT * FROM guard_hits").length;
  for (const p of ["/wp-json/oembed/1.0/embed", "/wp-content/uploads/2021/05/logo.png", "/feed/", "/news/feed/", "/tag/steel/", "/category/news/", "/author/admin/", "/2019/05/old-post/", "/page/3/"]) {
    const r = await hit(env, p, { ua: CRAWLERS[0], lang: "", next: notFound });
    assert.equal(r.status, 410, p); assert.equal(r.headers.get("X-Robots-Tag"), "noindex, nofollow");
    assert.ok(WP_OLD.test(p), p);
  }
  assert.equal(env.DB.rows("SELECT * FROM guard_hits").length, n0, "Googlebot asking for the old WordPress addresses is not an attack");
  assert.equal((await hit(env, "/tag/steel/", { next: html })).status, 200, "a page the build has is served");
  assert.equal((await hit(env, "/nothing-here/", { next: notFound })).status, 404, "any other unknown path stays a 404");
});

test("private pages are never cached and never indexed; pages keep the security headers", async () => {
  _resetShield(() => T); const env = envOf();
  for (const p of ["/dashboard.html", "/advisor.html", "/pay.html", "/pay-admin.html"]) {
    const r = await hit(env, p);
    assert.equal(r.headers.get("Cache-Control"), "no-store", p); assert.equal(r.headers.get("X-Robots-Tag"), "noindex, nofollow", p);
  }
  assert.equal((await hit(env, "/pay.html")).headers.get("Referrer-Policy"), "no-referrer");
  const r = await hit(env, "/factories.html");
  assert.match(r.headers.get("Content-Security-Policy"), /frame-ancestors 'self'/);
  assert.equal(r.headers.get("Cross-Origin-Opener-Policy"), "same-origin-allow-popups");
  assert.match(r.headers.get("Permissions-Policy"), /camera=\(\).*browsing-topics=\(\)/);
  assert.ok(!/microphone/.test(r.headers.get("Permissions-Policy")), "the live calls need the microphone");
});

test("the owner's digest: at most every 6 hours; within the hour only during an attack spike; programs named", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_not_real", TEAM_EMAIL: "owner@example.com" }), rs = mockResend();
  try {
    const t0 = Date.now();
    const add = (kind, ua, n, at) => env.DB.prepare("INSERT INTO guard_hits (day, kind, page, ua, vis, n, first_at, last_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind("h" + Math.random(), kind, "/p", ua, "v" + Math.random(), n, new Date(at).toISOString(), new Date(at).toISOString()).run();
    await add("copier", "AhrefsBot", 40, t0); await add("probe", "Other", 4, t0);
    const a = await maybeMail(env, t0);
    assert.equal(a.sent, true); assert.equal(a.spike, false);
    assert.match(rs.sent[0].subject, /ملخص حماية الموقع \/ Site protection digest/);
    assert.match(rs.sent[0].text, /AhrefsBot: 40/); assert.match(rs.sent[0].text, /كل 6 ساعات/); assert.match(rs.sent[0].text, /every 6 hours/);
    // two hours later, the same background noise (Saudi's 40 copiers + 4 probes an hour): no e-mail
    await add("copier", "PetalBot", 40, t0 + 2 * 3600000); await add("probe", "Other", 4, t0 + 2 * 3600000);
    assert.equal((await maybeMail(env, t0 + 2 * 3600000)).why, "wait");
    // a spike: SPIKE.probes secret-file probes in the last hour → within the hour
    await add("probe", "Go-http-client", SPIKE.probes, t0 + 3 * 3600000);
    const b = await maybeMail(env, t0 + 3 * 3600000);
    assert.equal(b.sent, true); assert.equal(b.spike, true); assert.match(rs.sent[1].subject, /هجمة على الموقع \/ Attack spike/);
    assert.equal((await maybeMail(env, t0 + 3 * 3600000 + 30 * 60000)).why, "wait", "even during a spike: one e-mail an hour at most");
    // the spike is over: the next digest 6 hours after the last e-mail
    await add("save", "Chrome · Windows", 1, t0 + 5 * 3600000);
    assert.equal((await maybeMail(env, t0 + 5 * 3600000)).why, "wait");
    assert.equal((await maybeMail(env, t0 + 9 * 3600000 + 60000)).sent, true);
    assert.equal(rs.sent.length, 3);
  } finally { rs.restore(); }
});

test("the program's own name (never the full User-Agent) for the digest", () => {
  assert.equal(botName("Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)"), "AhrefsBot");
  assert.equal(uaFamily("Mozilla/5.0 (Linux; Android 7.0;) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; PetalBot;+https://webmaster.petalsearch.com/site/petalbot)"), "PetalBot");
  assert.equal(uaFamily("curl/8.5.0"), "curl");
  assert.equal(uaFamily("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"), "Chrome · Windows");
});
