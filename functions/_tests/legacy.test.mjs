// node --test functions/_tests/*.test.mjs — the old site's URLs (deploy/old_urls.py → /data/legacy-urls.json) and www → apex in
// functions/_middleware.js: a path the build does not have gets ONE 301 to its page or section, the visitor's query kept.
import test from "node:test";
import assert from "node:assert/strict";
import { onRequest as gate, legacyTarget } from "../_middleware.js";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const AL = "ar,en;q=0.8";   // every real browser sends Accept-Language (functions/_lib/shield.js)
const MAP = { map: { "/factories/acme-llc/": "/company#7", "/products/سافو-2/": "/market#p1003", "/old-news-post/": "/news" }, prefix: [["/factories/", "/factories"], ["/products/", "/market"]] };
const env = { ASSETS: { fetch: async u => (String(u).endsWith("/data/legacy-urls.json") ? new Response(JSON.stringify(MAP), { headers: { "Content-Type": "application/json" } }) : new Response("no", { status: 404 })) } };
const notFound = async () => new Response("<!doctype html><title>404</title>", { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
const ok = async () => new Response("<!doctype html><title>ok</title>", { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
const go = (url, next = notFound, method = "GET") => gate({ request: new Request(url, { method, headers: { "User-Agent": CHROME, "Accept-Language": AL } }), env, next, waitUntil: () => {} });

test("legacyTarget: exact old pages, encoded Arabic slugs, missing slash, prefixes; the query goes before the fragment", () => {
  const t = u => legacyTarget(MAP, new URL(u));
  assert.equal(t("https://madeinqatar.qa/factories/acme-llc/"), "/company#7");
  assert.equal(t("https://madeinqatar.qa/factories/acme-llc"), "/company#7");
  assert.equal(t("https://madeinqatar.qa/factories/acme-llc/?lang=en"), "/company?lang=en#7");
  assert.equal(t("https://madeinqatar.qa/products/" + encodeURIComponent("سافو-2") + "/"), "/market#p1003");
  assert.equal(t("https://madeinqatar.qa/factories/unknown/"), "/factories");
  assert.equal(t("https://madeinqatar.qa/old-news-post/"), "/news");
  assert.equal(t("https://madeinqatar.qa/factories/"), "");
  assert.equal(t("https://madeinqatar.qa/nothing-here/"), "");
});

test("middleware: a 404 on an old URL becomes one 301; a page that exists and an unknown path are left alone", async () => {
  let r = await go("https://madeinqatar.qa/factories/acme-llc/");
  assert.equal(r.status, 301); assert.equal(r.headers.get("Location"), "/company#7");
  r = await go("https://madeinqatar.qa/factories/acme-llc/", ok);
  assert.equal(r.status, 200);
  r = await go("https://madeinqatar.qa/nothing-here/");
  assert.equal(r.status, 404);
});

test("middleware: www → the apex in one 301 with path and query; POST is not redirected", async () => {
  let r = await go("https://www.madeinqatar.qa/market?lang=en", ok);
  assert.equal(r.status, 301); assert.equal(r.headers.get("Location"), "https://madeinqatar.qa/market?lang=en");
  r = await go("https://www.madeinqatar.qa/api/inquiries", async () => new Response("{}", { status: 200 }), "POST");
  assert.notEqual(r.status, 301);
});

test("security headers: no bluetooth in Permissions-Policy (Chrome warns about the unknown feature)", async () => {
  const r = await go("https://madeinqatar.qa/", ok);
  assert.ok(!/bluetooth/.test(r.headers.get("Permissions-Policy") || ""));
});
