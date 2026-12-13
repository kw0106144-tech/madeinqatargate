// The sector panel's records (khaled 2026-12-12 22:20): /tax-records.js is built from the public data files (records-index.part.py) and
// read by data/master-taxonomy.js. Links only: the builder writes no database row and carries no contact field.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const part = readFileSync(new URL("../../records-index.part.py", import.meta.url), "utf8");
const page = readFileSync(new URL("../../data/master-taxonomy.js", import.meta.url), "utf8");
const site = readFileSync(new URL("../../site.py", import.meta.url), "utf8");

test("the records index only reads: no SQL write, no D1, no contact field", () => {
  const code = part.split("\n").filter(l => !/^\s*#/.test(l)).join("\n");
  assert.doesNotMatch(code, /\b(UPDATE|DELETE|INSERT|REPLACE INTO|DROP)\b/);
  assert.doesNotMatch(code, /wrangler|d1 execute|migate-db/i);
  assert.doesNotMatch(code, /phone|email|mobile|whatsapp|contact_/i);
  assert.match(code, /match NOT IN \('none', 'excluded'\)/);
  assert.match(site, /build_profiles\(OUT\)\nbuild_tax_records\(OUT\)/);
});

test("the sector panel loads the index once and links every record to its own page", () => {
  assert.match(page, /s\.src = "\/tax-records\.js"/);
  assert.match(page, /function recShow\(id\)/);
  assert.match(page, /recShow\(id\);\n/);
  assert.match(page, /href="\/' \+ esc\(r\[6\]\)/);
});

// khaled 2026-12-13 «اربطها تقديري» / «حاول انجز»: RFQs and tenders whose own category is only the generic «المواد والمنتجات
// الصناعية» (tied to no sector by the legacy map) are filed under a level-1 sector from their own title (UAE RFQs: the reviewed
// per-record proposal), marked estimated, and shown as «تقديري».
const est = JSON.parse(readFileSync(new URL("../../tools/qa_data/rfq-sector-est.json", import.meta.url), "utf8"));
const tool = readFileSync(new URL("../../tools/rfq_sector_estimate.py", import.meta.url), "utf8");

test("estimated RFQ and tender links: level-1 sectors only, marked estimated, never over a row's own category", () => {
  assert.equal(est.basis, "estimated");
  assert.equal(est.label_ar, "تقديري");
  assert.equal(est.decided.by, "khaled (owner)");
  for (const f of ["rows", "tend"]) for (const [ref, [s, word, basis]] of Object.entries(est[f])) {
    assert.match(s, /^S\d{3}$/, ref);
    assert.ok(word && word.length > 1, ref);
    assert.ok(["title", "body", "reviewed"].includes(basis), ref);
  }
  assert.ok(Object.keys(est.rows).length > 20 && Object.keys(est.tend).length > 20);
  assert.match(part, /n0 or ne/);
  assert.match(part, /g = est\.get\(str\(x\[0\]\)\) if not n0 else None/);
  assert.match(part, /g = test\.get\(str\(x\[0\]\)\) if not n0 else None/);
  assert.match(part, /\['e'\] if e else \[\]/);
  const code = tool.split("\n").filter(l => !/^\s*#/.test(l)).join("\n");
  assert.doesNotMatch(code, /\b(UPDATE|DELETE|INSERT|REPLACE INTO|DROP)\b|wrangler|d1 execute/);
});

test("the sector panel shows an estimated link as «تقديري» with its reason", () => {
  assert.match(page, /r\[7\] === "e"/);
  assert.match(page, /by\.t\[i\]\[7\] === "e"/);
  assert.match(page, /T\("تقديري", "Estimated"\)/);
  assert.match(page, /ليس لها قطاع محدد في مصدرها، ورُبطت بهذا القطاع من عنوانها أو نصها المنشور فقط/);
});
