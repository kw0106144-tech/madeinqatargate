// node --test functions/_tests/intl-label.test.mjs — records from other countries are labelled «دولية» (owner 2026-12-13 «بدل محلية اكتب
// دولية»): data/regions.js MIGREG.intl / intlLabel decide it from a record's own fields only (no Qatar municipality + a country that is not
// Qatar, or a market of its own other than the local one), MIGREG.abroad reads the delivery place of an old RFQ with no municipality,
// data/registry.js puts the label where the municipality of a local award is (and in the award's column 9), and the opportunities found
// outside the platform carry intl: true (functions/_lib/webopps.js isIntl).
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { isIntl, teaser } from "../_lib/webopps.js";

const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
function box(lang, files) {
  const b = { MIGLANG: lang }; b.window = b; vm.createContext(b);
  for (const f of files) vm.runInContext(read(f), b);
  return b;
}

test("the rule: a record's own fields, never its title", () => {
  const R = box("ar", ["data/regions.js"]).MIGREG;
  const eg = { title_ar: "طرق في القاهرة", region_code: null, country_ar: "مصر", country_en: "Egypt", market: "africa" };
  assert.equal(JSON.stringify(R.intl(eg)), JSON.stringify({ ar: "مصر", en: "Egypt" }));
  assert.equal(R.intlLabel(eg), "دولية · مصر");
  assert.equal(R.intlLabel(eg, "en"), "International · Egypt");
  assert.equal(R.intl({ region_code: "DOH", title_ar: "مشروع في دبي", country_ar: "" }), null, "a Qatar municipality is local");
  assert.equal(R.intl({ region_code: "WAK", country_ar: "مصر" }), null, "a Qatar municipality wins over a stray country");
  assert.equal(R.intl({ region_code: null, market: "local" }), null);
  assert.equal(R.intl({ region_code: null, market: "qa" }), null);
  assert.equal(R.intl({ region_code: null, title_ar: "توريد معدات إلى ألمانيا" }), null, "nothing in its fields: left as it is");
  assert.equal(R.intl({ country_ar: "قطر" }), null);
  assert.equal(R.intl({ country_ar: "دولة قطر" }), null);
  assert.equal(R.intl({ country_en: "Qatar" }), null);
  assert.equal(R.intl({ country_ar: "قطر", market: "gulf" }), null);
  assert.ok(R.intl({ country_ar: "السعودية", country_en: "Saudi Arabia", market: "gulf" }), "another Gulf country is international");
  assert.equal(JSON.stringify(R.intl({ market: "africa" })), JSON.stringify({ ar: "", en: "" }), "a market abroad without a country");
  assert.equal(R.intlLabel({ market: "africa" }), "دولية");
  assert.equal(R.intlLabel({ market: "africa" }, "en"), "International");
  assert.equal(R.intlLabel({ region_code: "KHO" }), "");
  assert.equal(R.intl(null), null); assert.equal(R.intlLabel(undefined), "");
  assert.equal(box("en", ["data/regions.js"]).MIGREG.intlLabel(eg), "International · Egypt", "the page's language by default");
  // a place text of its own: only its last part, and only the name of another country
  assert.equal(JSON.stringify(R.abroad("ميناء العقبة، الأردن", "Delivery to Aqaba Port, Jordan")), JSON.stringify({ ar: "الأردن", en: "Jordan" }));
  assert.equal(JSON.stringify(R.abroad("مصر", "")), JSON.stringify({ ar: "مصر", en: "" }));
  assert.equal(R.abroad("السد، الدوحة، قطر", "Al Sadd, Doha, Qatar"), null);
  assert.equal(R.abroad("التكلفة والتأمين والشحن حتى ميناء العميل المحدد", ""), null);
  assert.equal(R.abroad("", ""), null); assert.equal(R.abroad(null), null);
});

test("the data: every award / notice / news item abroad is labelled, no local one", () => {
  const b = box("ar", ["data/regions.js", "data/real.js"]), R = b.MIGREG, D = b.REAL;
  const aw = D.awards.filter(a => R.intl(a));
  assert.ok(aw.length > 0);
  for (const a of D.awards) {
    if (R.by[a.region_code]) assert.equal(R.intl(a), null, a.title_ar);
    else if (a.country_ar && a.country_ar !== "قطر") assert.ok(R.intl(a), a.title_ar);
    else if (!a.market || a.market === "local") assert.equal(R.intl(a), null, a.title_ar);
  }
  for (const t of D.tenders_intl) assert.ok(R.intlLabel(t).startsWith("دولية"), t.title_ar);
  for (const t of D.tenders) assert.equal(R.intl(t), null, "REAL.tenders is this country's list: " + t.title_ar);
  for (const n of D.news) if (R.by[n.region_code] || !n.country_ar) assert.equal(R.intl(n), null);
});

test("old RFQs: only one with no municipality whose delivery place names another country", () => {
  const b = box("ar", ["data/regions.js", "data/oldrfq.js"]), R = b.MIGREG;
  for (const x of b.MIGRFQ) {
    const ab = !x[7] ? R.abroad(x[4], Array.isArray(x[10]) ? x[10][1] : "") : null;
    if (x[7]) continue;
    if (/قطر|الدوحة/.test(x[4] || "")) assert.equal(ab, null, x[0] + " " + x[4]);
    if (ab) assert.notEqual(ab.ar, "قطر");
  }
  const by = n => b.MIGRFQ.find(x => x[0] === n);
  for (const [n, c] of [["013696", "الأردن"], ["0849", "مصر"], ["0620", "المملكة العربية السعودية"]]) {
    const x = by(n); if (!x) continue;
    assert.equal(R.abroad(x[4], Array.isArray(x[10]) ? x[10][1] : "").ar, c, n);
  }
});

test("winners: data/registry.js shows «دولية · <country>» where the municipality of a local award is, and keeps it in column 9", () => {
  const b = box("ar", ["data/regions.js", "data/real.js", "data/registry.js"]), REG = b.REG, A = b.REAL.awards;
  assert.equal(REG.awards.length, A.length);
  A.forEach((a, k) => {
    const w = REG.awards[k], c = REG.c(w[3]), g = REG.a(w[2]);
    assert.equal(w[1], a.title_ar);
    if (b.MIGREG.intl(a)) { assert.equal(w[9], "دولية · " + a.country_ar); assert.equal(c[3], w[9]); assert.equal(g[3], w[9]); }
    else { assert.equal(w[9], ""); assert.equal(c[3], a.region_code ? b.MIGREG.name(a.region_code) : b.MIGREG.country); }
  });
  const en = box("en", ["data/regions.js", "data/real.js", "data/registry.js"]);
  const k = A.findIndex(a => a.country_en === "Egypt");
  if (k > -1) assert.equal(en.REG.awards[k][9], "International · Egypt");
});

test("the opportunities found outside: a country abroad (or Africa / Asia / Europe) is marked intl, Qatar and the Gulf / Arab groups are not", () => {
  assert.equal(isIntl({ market: "ae" }), true); assert.equal(isIntl({ market: "sa" }), true); assert.equal(isIntl({ market: "europe" }), true);
  for (const m of ["qa", "", null, "gulf", "gcc", "arab", "local"]) assert.equal(isIntl({ market: m }), false, String(m));
  const row = { id: "w1", kind: "tenders", title: "t", place: "الإمارات", market: "ae", sector: "s", deadline: "2026-12-30", created_day: "2026-12-13" };
  assert.equal(teaser(row).intl, true);
  assert.equal("intl" in teaser({ ...row, market: "qa", place: "الدوحة" }), false, "a Qatar row's teaser is unchanged");
  assert.equal(teaser({ ...row, kind: "buyers", market: "de" }).intl, true);
});
