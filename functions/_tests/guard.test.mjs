// node --test functions/_tests/*.test.mjs — «حماية الموقع» (owner 2026-11-26): the gate (functions/_middleware.js: exploit probes,
// site-copying programs, methods, security headers, noindex) and the reports of data/guard.js (POST /api/ev/guard, D1 guard_hits,
// one owner e-mail an hour at most). Resend is mocked; no IP address is stored.
import test from "node:test";
import assert from "node:assert/strict";
import { onRequest as gate } from "../_middleware.js";
import { onRequest as api } from "../api/[[path]].js";
import { uaFamily, maybeMail } from "../_lib/guard.js";
import { envOf, req } from "./pay-helpers.mjs";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const AL = "ar,en;q=0.8";   // every real browser sends Accept-Language (functions/_lib/shield.js)
const page = () => new Response("<!doctype html><title>ok</title>", { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
async function through(env, path, { ua = CHROME, method = "GET", lang = AL } = {}) {
  const waits = [], r = req(path, { method, headers: { "User-Agent": ua, ...(lang ? { "Accept-Language": lang } : {}) } });
  const res = await gate({ request: r, env, next: async () => page(), waitUntil: p => waits.push(p) });
  await Promise.all(waits);
  return res;
}
function mockResend() {
  const sent = [], real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => { if (String(url) !== "https://api.resend.com/emails") throw new Error("unexpected fetch " + url); sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "m" + sent.length }), { status: 200 }); };
  return { sent, restore() { globalThis.fetch = real; } };
}

test("the gate: a browser gets the page with the security headers; exploit probes 403; copiers 403; odd methods 405", async () => {
  const env = envOf();
  const ok = await through(env, "/home.html");
  assert.equal(ok.status, 200);
  for (const [k, v] of [["X-Frame-Options", "SAMEORIGIN"], ["X-Content-Type-Options", "nosniff"], ["Strict-Transport-Security", "max-age=15552000"]]) assert.equal(ok.headers.get(k), v);
  assert.match(ok.headers.get("Content-Security-Policy"), /frame-ancestors 'self'.*object-src 'none'/);
  assert.equal(ok.headers.get("X-Robots-Tag"), "noindex, nofollow", "the temporary pages.dev address stays out of search engines");
  for (const p of ["/wp-login.php", "/.env", "/.git/config", "/phpmyadmin/", "/backup.sql", "/site.zip", "/xmlrpc.php", "/server-status"]) assert.equal((await through(env, p)).status, 403, p);
  for (const ua of ["Mozilla/4.5 (compatible; HTTrack 3.0x; Windows 98)", "Wget/1.21.4", "python-requests/2.31", "SiteSucker/4.0", "Scrapy/2.11 (+https://scrapy.org)"]) assert.equal((await through(env, "/factories.html", { ua })).status, 403, ua);
  assert.equal((await through(env, "/home.html", { ua: "curl/8.5.0" })).status, 200, "the deploy's smoke test (curl with Accept-Language) is not refused");
  assert.equal((await through(env, "/home.html", { ua: "curl/8.5.0", lang: "" })).status, 403, "curl without Accept-Language on a page: a copier");
  assert.equal((await through(env, "/home.html", { ua: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" })).status, 200, "search engines are welcome");
  assert.equal((await through(env, "/home.html", { method: "POST" })).status, 405);
  const pay = await through(env, "/pay.html");
  assert.equal(pay.headers.get("Cache-Control"), "no-store"); assert.equal(pay.headers.get("Referrer-Policy"), "no-referrer");
  const hits = env.DB.rows("SELECT kind, ua, vis FROM guard_hits");
  assert.ok(hits.some(h => h.kind === "probe") && hits.some(h => h.kind === "copier" && h.ua === "HTTrack"));
  assert.ok(hits.every(h => h.vis && !h.vis.includes("203.0.113")), "no IP address is stored");
});

test("the gate never touches /api/ (Anam's tool calls, the forms): no copier rule, no method rule", async () => {
  const env = envOf(), r = req("/api/maryam/lookup", { method: "POST", headers: { "User-Agent": "python-requests/2.31" }, body: {} });
  const res = await gate({ request: r, env, next: async () => new Response("{}", { status: 200 }) });
  assert.equal(res.status, 200); assert.equal(res.headers.get("X-Frame-Options"), null);
});

test("reports: POST /api/ev/guard counts the kind and the page (no query, no IP); unknown kinds refused; one owner digest every 6 hours", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_not_real", TEAM_EMAIL: "owner@example.com" }), rs = mockResend();
  try {
    const post = async (body, extra = {}) => { const waits = [], r = req("/api/ev/guard", { method: "POST", body, headers: { "User-Agent": CHROME, Origin: "https://madeinqatargate.pages.dev", ...extra } });
      const res = await api({ request: r, env, waitUntil: p => waits.push(p) }); await Promise.all(waits); return { status: res.status, data: await res.json() }; };
    assert.equal((await post({ t: "bogus", p: "/" })).status, 400);
    assert.equal((await post({ t: "copier", p: "/" })).status, 400, "only the server records copiers and probes");
    for (const t of ["headless", "burst"]) assert.equal((await post({ t, p: "/" })).status, 400, "only the server records " + t);
    assert.equal((await post({ t: "save", p: "/" }, { Origin: "https://evil.example" })).status, 403);
    assert.deepEqual((await post({ t: "save", p: "/tenders.html?x=1#y" })).data, { ok: true });
    await post({ t: "save", p: "/tenders.html" }); await post({ t: "source", p: "/home.html" });
    const rows = env.DB.rows("SELECT kind, page, ua, n FROM guard_hits ORDER BY kind");
    assert.deepEqual(rows.map(r => [r.kind, r.page, r.n]), [["save", "/tenders.html", 2], ["source", "/home.html", 1]]);
    assert.equal(rows[0].ua, "Chrome · Windows");
    assert.equal(rs.sent.length, 1, "one digest, not one per attempt");
    assert.deepEqual(rs.sent[0].to, ["owner@example.com"]); assert.match(rs.sent[0].text, /حفظ الصفحة/); assert.match(rs.sent[0].text, /\/tenders\.html/);
    assert.equal((await maybeMail(env, Date.now() + 30 * 60000)).why, "wait");
    assert.equal((await maybeMail(env, Date.now() + 61 * 60000)).why, "wait", "no attack spike: the next digest waits for 6 hours, not one");
    await post({ t: "devtools_open", p: "/rfqs.html" });
    const r2 = await maybeMail(env, Date.now() + 361 * 60000);
    assert.equal(r2.sent, true); assert.equal(rs.sent.length, 2);
  } finally { rs.restore(); }
});

test("browser families and tools are named without any identifier", () => {
  assert.equal(uaFamily(CHROME), "Chrome · Windows");
  assert.equal(uaFamily("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"), "Safari · iOS");
  assert.equal(uaFamily("Mozilla/4.5 (compatible; HTTrack 3.0x)"), "HTTrack");
});
