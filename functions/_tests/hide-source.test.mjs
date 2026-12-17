// owner 2026-12-17: a tender's or an RFQ's source never reaches customers (functions/_lib/hide-source.js)
import test from "node:test";
import assert from "node:assert/strict";
import { isSourceKey, scrubOpps, scrubWeb } from "../_lib/hide-source.js";

test("source keys of tenders and RFQs are dropped, the rest stays", () => {
  assert.equal(isSourceKey("tend", "11"), true);
  assert.equal(isSourceKey("rfq", "8"), true);
  assert.equal(isSourceKey("tend", "4"), false);
  for (const k of ["source_url", "source_name", "detail_url", "via", "official"]) assert.equal(isSourceKey("rt", k), true, k);
  for (const k of ["entity_ar", "title_ar", "closing_date", "_t", "_m"]) assert.equal(isSourceKey("rt", k), false, k);
  const d = scrubOpps({
    tend: { A: { 4: "entity", 11: "https://portal.example/notice", _t: 1 } },
    rfq: { B: { 3: "x", 8: "https://x.example" } },
    rt: { C: { entity_ar: "جهة", source_url: "https://s.example", detail_url: "https://d.example", via: "z" } },
    pr: { D: { source_url: "https://p.example" } },
  });
  assert.deepEqual(d.tend.A, { 4: "entity", _t: 1 });
  assert.deepEqual(d.rfq.B, { 3: "x" });
  assert.deepEqual(d.rt.C, { entity_ar: "جهة" });
  assert.equal(d.pr.D.source_url, "https://p.example");
});

test("web tenders and RFQs lose their url and source site; news keeps them", () => {
  assert.deepEqual(scrubWeb("tenders", { entity: "site.example", url: "https://site.example/t", about: "a", published: "2026-12-01" }), { about: "a", published: "2026-12-01" });
  assert.deepEqual(scrubWeb("rfqs", { entity: "e", url: "https://e" }), {});
  assert.equal(scrubWeb("news", { entity: "e", url: "https://e" }).url, "https://e");
});
