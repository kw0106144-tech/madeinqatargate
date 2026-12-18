// The public sector tree (master-taxonomy) pictured on this runner only, for a design review:
//   node tools/tax_design_screens.mjs <built site dir> <outdir> [serve]
// It serves the built site from 127.0.0.1 and answers /api/taxonomy/* with the real handler over an in-memory copy of the taxonomy
// schema (schema-taxonomy/*.sql, the files the tests use), as the LIVE public page sees it (no STAGING, no sign-in). Every other host
// is blocked. Nothing touches the staging or live database. With "serve" it only serves (for a local look) and prints the address.
import { createServer } from "node:http";
import { readFileSync, readdirSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, normalize, extname } from "node:path";
import { D1, ORIGIN } from "../functions/_tests/pay-helpers.mjs";
import { handleMasterTaxonomy } from "../functions/_lib/master-taxonomy.js";

const [site, out = "screens", mode] = process.argv.slice(2);
if (!site || !existsSync(join(site, "master-taxonomy.html"))) { console.error("built site directory needed"); process.exit(1); }
const SD = new URL("../schema-taxonomy/", import.meta.url);
const db = new D1(); db.db.exec(readdirSync(SD).filter(f => f.endsWith(".sql")).sort().map(f => readFileSync(new URL(f, SD), "utf8")).join("\n"));
const env = { DB: db };
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json" };
const srv = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, "http://127.0.0.1");
    if (u.pathname.startsWith("/api/taxonomy")) {
      const r = await handleMasterTaxonomy(new Request(ORIGIN + u.pathname + u.search, { method: "GET", headers: { host: new URL(ORIGIN).host } }), env);
      res.writeHead(r.status, { "Content-Type": "application/json" }); res.end(await r.text()); return;
    }
    if (u.pathname.startsWith("/api/")) { res.writeHead(404); res.end("{}"); return; }
    let p = decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname);
    let f = normalize(join(site, p));
    if (!extname(f) && existsSync(f + ".html")) f += ".html";
    if (!f.startsWith(normalize(site)) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f));
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise(r => srv.listen(mode === "serve" ? 8787 : 0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + srv.address().port;
if (mode === "serve") { console.log(base); } else {
  mkdirSync(out, { recursive: true });
  const { chromium, devices } = await import("playwright");
  const browser = await chromium.launch();
  const shots = [["desktop", { viewport: { width: 1440, height: 900 } }], ["phone", { ...devices["iPhone 13"] }]];
  for (const lang of ["ar", "en"]) for (const [name, opts] of shots) {
    const ctx = await browser.newContext({ ...opts, locale: lang });
    await ctx.addInitScript(l => { try { localStorage.setItem("lang", l); localStorage.setItem("mig-lang", l); } catch (e) { /* no storage */ } }, lang);
    const page = await ctx.newPage();
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await page.goto(base + "/master-taxonomy.html" + (lang === "en" ? "?lang=en" : ""), { waitUntil: "load" });
    await page.waitForSelector('#ttTree [role="treeitem"]', { timeout: 20000 });
    // the site-wide assistant's greeting covers part of any page; close it as a visitor would, so the page itself shows
    await page.waitForSelector(".shk-bx", { timeout: 8000 }).then(() => page.click(".shk-bx")).catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}/${lang}-${name}-1-top.png` });
    for (const id of ["G01", "S023"]) { await page.locator(`[data-ttt="${id}"]`).click(); await page.waitForSelector(`#ttTree [data-tt="${id}"][aria-expanded="true"]`); }
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${lang}-${name}-2-open.png` });
    await page.locator('#ttTree [data-tt="S023"] .tt-nm').click();
    await page.waitForSelector(".tt-dh", { timeout: 15000 }); await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${lang}-${name}-3-details.png` });
    if (name === "phone") { await page.locator("#ttDet").evaluate(e => e.scrollTo(0, 700)); await page.waitForTimeout(300); await page.screenshot({ path: `${out}/${lang}-${name}-4-details-more.png` }); }
    await ctx.close();
  }
  await browser.close(); srv.close();
}
