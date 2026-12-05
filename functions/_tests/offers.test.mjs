// node --test functions/_tests/*.test.mjs — the retail offers in the daily update (owner decision 2026-11-29): the offers of the template were
// removed on 2026-11-26 because nobody re-checked them. tools/daily_media/merge.py now takes new-offers.json (each offer read today on the retailer's
// OWN page), re-checks, de-duplicates and — on every run — removes what has ended; the pages hide an ended offer by today's date on their
// own (site.py MIGOFFOK), so a stale offer never shows even when a day's update is missed. merge.py runs here on a throw-away copy with
// fixture data (example stores are never added: the fixtures use the stores of OFFER_STORES and made-up products) — never on the
// repository's files, never on the network.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const MERGE = read("tools/daily_media/merge.py");
const HOURS = +/^TODAY = .*timedelta\(hours=(\d+)\)/m.exec(MERGE)[1];
const FRESH = +/^OFFER_FRESH_DAYS = (\d+)/m.exec(MERGE)[1];
/* the real clock (merge.py runs in its own process and reads it; a test run with a shifted Date must still agree with it) */
const realNow = () => performance.timeOrigin + performance.now();
const dayAt = (ms, n = 0) => new Date(ms + HOURS * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const D = n => dayAt(realNow(), n);

/* the browser's helpers as site.py writes them into every page (EARLY_JS), on a fixed clock */
function early(nowMs) {
  const src = read("site.py"), a = src.indexOf("EARLY_JS = ("), b = src.indexOf("</script>')", a);
  const js = [...src.slice(a, b).matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\\\/g, "\\")).join("").replace(/^<script>/, "");
  class FakeDate extends Date { constructor(...x) { if (x.length) super(...x); else super(nowMs); } static now() { return nowMs; } }
  const box = { Date: FakeDate, Math, String, RegExp, decodeURIComponent };
  box.window = box; vm.createContext(box); vm.runInContext(js, box);
  return box;
}

test("the pages hide an ended offer by today's date on their own: MIGOFFOK", () => {
  const NOW = Date.UTC(2026, 10, 30, 12 - HOURS), b = early(NOW), d = n => dayAt(NOW, n);
  assert.equal(b.MIGOFFDAYS, FRESH, "site.py MIGOFFDAYS = merge.py OFFER_FRESH_DAYS");
  /* an offer with an end date is valid through its last day */
  assert.equal(b.MIGOFFOK({ valid_to: d(0), source_checked: d(-14) }), true);
  assert.equal(b.MIGOFFOK({ valid_to: d(5) }), true);
  assert.equal(b.MIGOFFOK({ valid_to: d(-1), source_checked: d(0) }), false, "ended yesterday: never shown, however recently it was checked");
  /* no end date (a standing online price): current only while it was re-checked in the last FRESH days */
  assert.equal(b.MIGOFFOK({ valid_to: null, source_checked: d(0) }), true);
  assert.equal(b.MIGOFFOK({ valid_to: null, source_checked: d(-FRESH) }), true);
  assert.equal(b.MIGOFFOK({ valid_to: null, source_checked: d(-FRESH - 1) }), false);
  assert.equal(b.MIGOFFOK({ valid_to: "", source_checked: "2026-11-16" }), false, "the prices last checked on 2026-11-16 are not shown on 2026-11-30");
  assert.equal(b.MIGOFFOK({ valid_to: null }), false, "no end date and no check date: not shown");
  assert.equal(b.MIGOFFOK({ valid_from: d(1), valid_to: d(9) }), false, "not started yet");
  assert.equal(b.MIGOFFOK({ valid_to: "soon" }), false); assert.equal(b.MIGOFFOK(null), false);
  /* the next day, with the same data and no update, yesterday's last-day offer is gone */
  assert.equal(early(NOW + 864e5).MIGOFFOK({ valid_to: d(0) }), false);
  /* every page that lists offers filters with it */
  for (const f of ["offers.part.py", "sellers.part.py", "home2.part.html"]) assert.match(read(f), /MIGOFFOK\(o\)/, f);
  assert.match(read("sellers.part.py"), /MIGOUTLETS/, "the outlets page keeps the stores when their offers have ended");
});

/* ---------- merge.py on a throw-away copy ---------- */
const STORE = "Danube Home Qatar", SITE = "https://www.danubehome.com/qa/en/p/";
const row = (id, over = {}) => ({ id, product_ar: "منتج " + id, product_en: "Product " + id, brand: "Brand", made_in_qatar: true, category_ar: "ألبان وأجبان", size_unit: "1 لتر", price_aed: 5, old_price_aed: 8,
  discount_pct: 38, store_ar: "دانوب هوم قطر", store_en: STORE, cities_ar: ["الدوحة"], region_codes: ["DOH"], branch_example: "", lat: null, lon: null, approx: true, valid_from: null, valid_to: null,
  source_url: SITE + id + "/p/1", source_checked: D(-3), note: "", image_file: "img/offers/" + id + ".jpg", img: "img/offers/" + id + ".jpg", ...over });
const input = (id, over = {}) => ({ id, product_ar: "منتج " + id, product_en: "Product " + id, brand: "Brand", made_in_qatar: false, category_ar: "عصائر", category_en: "Juices", size_unit: "1 لتر", size_unit_en: "1 L",
  price_aed: 6, old_price_aed: 8, store_en: STORE, cities_ar: ["الدوحة"], cities_en: ["Doha"], region_codes: ["DOH"], branch_example: "", valid_from: D(-1), valid_to: D(6),
  source_url: SITE + id + "/p/2", source_checked: D(0), note: "Weekly leaflet", ...over });
function run(offers, files = {}, outlets) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "offers-test-")), repo = path.join(tmp, "repo"), inp = path.join(tmp, "in");
  fs.mkdirSync(path.join(repo, "data"), { recursive: true }); fs.mkdirSync(path.join(repo, "img/offers"), { recursive: true }); fs.mkdirSync(inp);
  const w = (n, t) => fs.writeFileSync(path.join(repo, "data", n), t);
  w("real.js", '/* test */\nwindow.REAL={"news":[],"events":[],"market":[],"awards":[],"tenders":[],"tenders_intl":[]};\n');
  w("videos.js", "/* test */\nwindow.MIGVIDS=[];\n");
  w("projects.js", '/* test */\nwindow.MIG = window.MIG || {};\nMIG.SECTORS = ["صناعي"];\nMIG.PROJECTS_REAL = ' + JSON.stringify([["r001", "مشروع", "الدوحة", "الدوحة", "صناعي", 1, null, "", "", "", "", "", 0, [], [], "https://example.org/p", "img/x.jpg"]]) + ";\n");
  w("i18n-en.js", "/* test */\nwindow.I18N_EN={};\n");
  w("offers.js", "/* test offers */\nwindow.MIGOFFERS=" + JSON.stringify(offers) + ";\n" + (outlets ? "window.MIGOUTLETS=" + JSON.stringify(outlets) + ";\n" : ""));
  for (const o of offers) if (o.img) fs.writeFileSync(path.join(repo, o.img), "jpg");
  for (const [n, v] of Object.entries(files)) fs.writeFileSync(path.join(inp, n), JSON.stringify(v));
  const before = Object.fromEntries(["real.js", "videos.js", "projects.js"].map(n => [n, fs.readFileSync(path.join(repo, "data", n), "utf8")]));
  const p = spawnSync("python3", ["-I", path.join(ROOT, "tools/daily_media/merge.py"), repo, inp], { encoding: "utf8" });
  const src = fs.readFileSync(path.join(repo, "data/offers.js"), "utf8"), box = {}; box.window = box; vm.createContext(box); vm.runInContext(src, box);
  const out = { rc: p.status, out: p.stdout + p.stderr, src, offers: JSON.parse(JSON.stringify(box.MIGOFFERS)), outlets: JSON.parse(JSON.stringify(box.MIGOUTLETS || null)), pics: fs.readdirSync(path.join(repo, "img/offers")).sort(),
    dict: JSON.parse(fs.readFileSync(path.join(repo, "data/i18n-en.js"), "utf8").split("\n")[1].slice("window.I18N_EN=".length).replace(/;$/, "")),
    same: ["real.js", "videos.js", "projects.js"].every(n => fs.readFileSync(path.join(repo, "data", n), "utf8") === before[n]) };
  out.summary = Function("return (" + (/^\{'news'.*\}$/m.exec(p.stdout) || ["null"])[0].replace(/'/g, '"') + ")")();
  out.drops = p.stdout.split("\n").filter(l => l.startsWith("DROP ")).map(l => l.slice(5));
  fs.rmSync(tmp, { recursive: true, force: true });
  return out;
}
const reason = (r, id) => (r.drops.find(d => d.split(" ")[1] === id) || "");

test("merge.py prunes by date on every run, with no input: ended offers and prices nobody re-checked go, with their pictures; the stores stay", () => {
  const data = [row("live-dated", { valid_to: D(0), source_checked: D(-10) }), row("ends-later", { valid_to: D(4) }), row("ended", { valid_to: D(-1), source_checked: D(0) }),
    row("undated-fresh", { source_checked: D(-FRESH) }), row("undated-stale", { source_checked: D(-FRESH - 1) }),
    row("other-ended", { store_ar: "متجر قديم", store_en: "Old Store (not a source)", cities_ar: ["الريان", "الوكرة"], region_codes: ["RAY", "WAK"], valid_to: D(-9), source_url: "https://d4donline.com/en/qatar/x" })];
  const r = run(data);
  assert.equal(r.rc, 0, r.out);
  assert.deepEqual(r.offers.map(o => o.id), ["live-dated", "ends-later", "undated-fresh"], "valid through its last day; a no-end-date price for " + FRESH + " days after its check");
  assert.deepEqual(r.pics, ["ends-later.jpg", "live-dated.jpg", "undated-fresh.jpg"]);
  assert.equal(r.summary.offers_pruned, 3); assert.equal(r.summary.offers, 0); assert.equal(r.summary.offers_refreshed, 0);
  assert.match(reason(r, "ended"), /offer-ended ended valid_to \d{4}-\d\d-\d\d/); assert.match(reason(r, "undated-stale"), /no end date, last checked/);
  /* the stores stay listed, each with the retailer's own site (never the page an offer was read on) */
  assert.deepEqual(r.outlets.map(x => [x.store_en, x.site]), [[STORE, "https://www.danubehome.com/qa/en"], ["Old Store (not a source)", ""]]);
  assert.deepEqual(r.outlets[1].cities_ar, ["الريان", "الوكرة"]); assert.doesNotMatch(JSON.stringify(r.outlets), /d4donline/);
  assert.equal(r.src.split("\n")[0], "/* test offers */", "the header stays"); assert.equal(r.same, true, "the other data files are written back unchanged");
  /* nothing to prune → the file is not touched */
  const again = run(r.offers, {}, r.outlets);
  assert.equal(again.summary.offers_pruned, 0); assert.deepEqual(again.offers.map(o => o.id), ["live-dated", "ends-later", "undated-fresh"]);
});

test("new-offers.json: only the retailer's own page, real dates and prices; a re-check updates the row; the counts are in the summary line", () => {
  const data = [row("keep", { valid_to: D(3) }), row("stale-recheck", { source_checked: D(-FRESH - 4), price_aed: 5, old_price_aed: 8 }), row("ended-store", { valid_to: D(2) })];
  const files = { "new-offers.json": [
    input("new-one"),
    input("new-undated", { valid_from: null, valid_to: null, old_price_aed: null }),
    input("stale-recheck", { price_aed: 4.5, old_price_aed: 9, valid_from: null, valid_to: null, product_ar: data[1].product_ar }),          // the same id: re-checked today
    input("same-product-other-id", { product_ar: data[0].product_ar, size_unit: data[0].size_unit, valid_to: D(8) }),                           // the same store + product + size: the row «keep»
    input("aggregator", { source_url: "https://d4donline.com/en/qatar/doha/offers/danube/1" }),
    input("other-retailer-page", { source_url: "https://www.carrefourqatar.com/offers" }),
    input("fake-subdomain", { source_url: "https://danubehome.com.offers-site.com/p/1" }),
    input("not-https", { source_url: "http://www.danubehome.com/qa/en/p/x-1" }),
    input("unknown-store", { store_en: "Some Other Market" }),
    input("ended", { valid_to: D(-1) }), input("not-started", { valid_from: D(2), valid_to: D(9) }), input("backwards", { valid_from: D(0), valid_to: D(3), source_checked: D(-5) }),
    input("checked-tomorrow", { source_checked: D(1) }), input("bad-date", { valid_to: "30/11/2026" }),
    input("no-price", { price_aed: 0 }), input("price-text", { price_aed: "6.00" }), input("was-below", { old_price_aed: 5 }), input("typed-discount", { discount_pct: 50 }),
    input("phone-in-note", { note: "للطلب +974 4412 3456" }), input("no-english", { product_en: "" }), input("no-origin-flag", { made_in_qatar: "yes" }), input("bad-region", { region_codes: ["XXX"] }),
    input("Bad_ID"), input("new-one", { product_ar: "منتج آخر" }), "not an object",
  ], "ended-offers.json": ["ended-store", "no-such-id", "new-one"] };
  const r = run(data, files);
  assert.equal(r.rc, 0, r.out);
  assert.deepEqual(r.offers.map(o => o.id), ["keep", "stale-recheck", "new-one", "new-undated"]);
  assert.deepEqual([r.summary.offers, r.summary.offers_refreshed, r.summary.offers_pruned], [2, 2, 1], r.out);
  /* a new offer: the store's Arabic name from the table, the discount computed, the dates and the source as read */
  const n = r.offers.find(o => o.id === "new-one");
  assert.equal(n.store_ar, "دانوب هوم قطر"); assert.equal(n.discount_pct, 25); assert.equal(n.valid_to, D(6)); assert.equal(n.source_checked, D(0)); assert.equal(n.source_url, SITE + "new-one/p/2");
  assert.equal(n.img, "", "no picture file → no picture link"); assert.equal(r.offers.find(o => o.id === "new-undated").discount_pct, null);
  assert.equal(r.dict["عصائر"], "Juices"); assert.equal(r.dict["دانوب هوم قطر"], STORE);
  /* re-checks: the same row with today's facts, its id and picture kept; never a second row */
  const s = r.offers.find(o => o.id === "stale-recheck");
  assert.equal(s.price_aed, 4.5); assert.equal(s.discount_pct, 50); assert.equal(s.source_checked, D(0)); assert.equal(s.img, "img/offers/stale-recheck.jpg");
  const k = r.offers.find(o => o.id === "keep");
  assert.equal(k.valid_to, D(8)); assert.equal(k.source_checked, D(0)); assert.equal(k.img, "img/offers/keep.jpg");
  /* every refusal with its reason */
  for (const [id, rx] of [["aggregator", /not on the retailer's own domain \(danubehome\.com\)/], ["other-retailer-page", /not on the retailer's own domain/], ["fake-subdomain", /not on the retailer's own domain/], ["not-https", /not https/],
    ["unknown-store", /not in OFFER_STORES/], ["ended", /the offer has ended/], ["not-started", /has not started/], ["backwards", /is not today/], ["checked-tomorrow", /in the future/], ["bad-date", /valid_to not YYYY-MM-DD/],
    ["no-price", /not a positive number/], ["price-text", /not a positive number/], ["was-below", /greater than the price/], ["typed-discount", /discount_pct is computed/], ["phone-in-note", /phone number in text/],
    ["no-english", /product_ar \/ product_en/], ["no-origin-flag", /must be true or false/], ["bad-region", /region_codes/], ["?", /not an object|id \(lower-case/]]) assert.match(reason(r, id), rx, id + ": " + reason(r, id));
  assert.ok(r.drops.some(d => /^offer new-one the same offer twice/.test(d)));
  /* ended-offers.json: the offer the store ended early goes at once; an unknown id or one re-checked in the same run does not */
  assert.match(reason(r, "ended-store"), /ended at the store/); assert.ok(r.drops.some(d => /^offer-ended no-such-id not removed: no such id/.test(d))); assert.ok(r.drops.some(d => /^offer-ended new-one not removed/.test(d)));
  assert.equal(r.same, true);
});

test("the repository's offers: every row has its dated source, every store is a retailer of OFFER_STORES with its own site; the PLAYBOOK has the step", () => {
  const box = {}; box.window = box; vm.createContext(box); vm.runInContext(read("data/offers.js"), box);
  const stores = Object.fromEntries([...MERGE.matchAll(/^    '([^']+)': \('([^']+)', \(('[^)]*),?\), '(https:\/\/[^']+)'\),$/gm)].map(m => [m[1], { ar: m[2], domains: [...m[3].matchAll(/'([^']+)'/g)].map(x => x[1]), site: m[4] }]));
  assert.ok(Object.keys(stores).length >= 1, "OFFER_STORES parsed");
  for (const s of Object.values(stores)) assert.ok(s.domains.some(d => new URL(s.site).hostname === d || new URL(s.site).hostname.endsWith("." + d)), s.site + " is on the retailer's own domain");
  assert.ok(Array.isArray(box.MIGOFFERS) && Array.isArray(box.MIGOUTLETS));
  for (const o of box.MIGOFFERS) {
    assert.match(o.source_url, /^https:\/\//, o.id); assert.match(o.source_checked, /^\d{4}-\d\d-\d\d$/, o.id); assert.ok(o.valid_to === null || /^\d{4}-\d\d-\d\d$/.test(o.valid_to), o.id);
    assert.ok(typeof o.price_aed === "number" && o.price_aed > 0, o.id); assert.ok(box.MIGOUTLETS.some(x => x.store_en === o.store_en), o.id + ": its store is listed");
    if (o.img) assert.ok(fs.existsSync(path.join(ROOT, o.img)), o.img);
  }
  for (const x of box.MIGOUTLETS) { assert.ok(stores[x.store_en], x.store_en); assert.equal(x.site, stores[x.store_en].site); assert.equal(x.store_ar, stores[x.store_en].ar); }
  const pb = read("tools/daily_media/PLAYBOOK.md");
  for (const rx of [/## العروض \/ Offers/, /new-offers\.json/, /ended-offers\.json/, /retailers' OWN pages only/, /danubehome\.com/, /Never invent or\s+estimate a price/, /offers_pruned/]) assert.match(pb, rx);
});
