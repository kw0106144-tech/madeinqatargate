// owner 2026-12-17: a tender's source never reaches customers; an RFQ keeps its own (functions/_lib/hide-source.js)
import test from "node:test";
import assert from "node:assert/strict";
import { isSourceKey, scrubOpps, scrubWeb, keepsSource } from "../_lib/hide-source.js";

test("source keys of tenders are dropped, the rest stays; RFQs keep their source", () => {
  assert.equal(isSourceKey("tend", "11"), true);
  assert.equal(isSourceKey("rfq", "8"), false);
  assert.equal(isSourceKey("tend", "4"), false);
  for (const k of ["source_url", "source_name", "detail_url", "via", "official"]) assert.equal(isSourceKey("rt", k), true, k);
  for (const k of ["entity_ar", "title_ar", "closing_date", "_t", "_m", "_r"]) assert.equal(isSourceKey("rt", k), false, k);
  assert.equal(keepsSource({ category: "rfq" }), true); assert.equal(keepsSource({ category: "tender" }), false); assert.equal(keepsSource(["x"]), false);
  const d = scrubOpps({
    tend: { A: { 4: "entity", 11: "https://portal.example/notice", _t: 1 } },
    rfq: { B: { 3: "x", 8: "https://x.example" } },
    rt: { C: { entity_ar: "جهة", source_url: "https://s.example", detail_url: "https://d.example", via: "z" }, E: { entity_ar: "مشتر", source_url: "https://r.example", _r: 1 } },
    pr: { D: { 7: "owner", 15: "https://p.example/news", 17: "contacts" } },
  });
  assert.deepEqual(d.tend.A, { 4: "entity", _t: 1 });
  assert.deepEqual(d.rfq.B, { 3: "x", 8: "https://x.example" }, "an RFQ keeps its link (khaled 2026-12-17)");
  assert.deepEqual(d.rt.C, { entity_ar: "جهة" });
  assert.equal(d.rt.E.source_url, "https://r.example", "a radar row filed as an RFQ keeps its link");
  assert.deepEqual(d.pr.D, { 7: "owner", 17: "contacts" }, "a project's source (column 15) is hidden from everyone");
});

test("web tenders lose their url and source site; RFQs and news keep them", () => {
  assert.deepEqual(scrubWeb("tenders", { entity: "site.example", url: "https://site.example/t", about: "a", published: "2026-12-01" }), { about: "a", published: "2026-12-01" });
  assert.deepEqual(scrubWeb("rfqs", { entity: "e", url: "https://e" }), { entity: "e", url: "https://e" });
  assert.equal(scrubWeb("news", { entity: "e", url: "https://e" }).url, "https://e");
});
