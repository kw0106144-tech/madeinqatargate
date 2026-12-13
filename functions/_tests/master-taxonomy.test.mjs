// The unified Made in taxonomy v0.3 on this platform (ported from madeinuaegate, khaled 2026-12-12 23:39 Cairo «كده نفذ وارفع كل حاجه
// علي المواقع حية»): the read-only API over schema-taxonomy/*.sql, khaled's decisions on the 167 names and the new sector S120.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { D1, ORIGIN } from "./pay-helpers.mjs";
import { handleMasterTaxonomy } from "../_lib/master-taxonomy.js";

const ROOT = new URL("../..", import.meta.url).pathname;
const SD = new URL("../../schema-taxonomy/", import.meta.url);
const SQL = readdirSync(SD).filter(f => f.endsWith(".sql")).sort().map(f => readFileSync(new URL(f, SD), "utf8")).join("\n");
let DB = null;
const env = (x) => Object.assign({ DB: DB || (DB = (() => { const d = new D1(); d.db.exec(SQL); d.db.exec(SQL); return d; })()) }, x || {});
const G = async (p, e) => { const r = await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy" + p), e || env()); return { status: r.status, j: await r.json() }; };
const STG = () => env({ STAGING: "1" });
const one = sql => env().DB.rows(sql)[0];

test("the schema-taxonomy files pass this platform's schema check and load twice without change", () => {
  execFileSync("python3", ["deploy/check_schema.py", "schema-taxonomy"], { cwd: ROOT });
  execFileSync(process.execPath, ["tools/owner_decisions_r5.mjs", "--check"], { cwd: ROOT });
  execFileSync(process.execPath, ["tools/owner_decisions_r6.mjs", "--check"], { cwd: ROOT });
  execFileSync(process.execPath, ["tools/owner_decisions_r7.mjs", "--check"], { cwd: ROOT });
  execFileSync(process.execPath, ["tools/owner_decisions_r8.mjs", "--check"], { cwd: ROOT });
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes").n, 6852);
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_nodes WHERE version = '0.3'").n, 6850, "every original node kept");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_legacy_map").n, 3108, "every legacy value of the six platforms kept");
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_assignments").n, 0);
});

test("the API answers live, reads only, and shows khaled's decisions", async () => {
  const s = await G("/stats");
  assert.equal(s.status, 200); assert.equal(s.j.env, "live"); assert.equal(s.j.version.version, "0.3-r8"); assert.equal(s.j.public, true); assert.equal(s.j.revision, undefined);
  const t = (await G("/tree")).j;
  assert.equal(t.groups.reduce((a, g) => a + g.sectors.length, 0), 120);
  assert.ok(t.groups.find(g => g.id === "G19").sectors.some(x => x.id === "S120"));
  assert.equal((await G("/rules")).status, 403, "review tools: admins only on the live site");
  const V = (await G("/rules", STG())).j.review;
  assert.equal(V.total, 167); assert.equal(V.decisions, 167);
  /* khaled 2026-12-13 00:08 «عائلة المنتج» (r6), 00:14 «في التغليف S097» (r7) and 09:11 «S008 - S095» (r8) */
  assert.deepEqual(V.counts, { APPROVED: 138, KEPT_SEPARATE: 29 });
  for (const [n, node] of [[75, "S102.01.01.01.02"], [80, "S101.04.01.01.04"], [138, "S105.01.01.02.03"], [166, "S042.04.01.02.03"]]) {
    const r = V.rows.find(x => x.n === n); assert.equal(r.status, "APPROVED"); assert.equal(r.recommended_node_id, node); assert.equal(r.decision.version, "0.3-r6");
  }
  assert.equal(one("SELECT COUNT(*) AS n FROM tax_duplicate_review_decisions WHERE status = 'PENDING_RULE'").n, 19, "the r5 rows stay as written");
  for (const [n, node] of [[47, "S008.04.01.02.02"], [122, "S095.04.01.01.04"]]) {
    const r = V.rows.find(x => x.n === n); assert.equal(r.status, "APPROVED"); assert.equal(r.recommended_node_id, node); assert.equal(r.decision.version, "0.3-r8");
    assert.equal(r.nodes.filter(x => x.recommended_role === "PRIMARY_PRODUCT").length, 1, "the other item stays, as a relation");
  }
  assert.equal(V.rows.filter(r => r.status === "PENDING_RULE").length, 0, "with the packaging rule (r7) no rule still waits");
  for (const [n, node] of [[28, "S097.01.01.02.01"], [126, "S097.04.02.01.01"], [148, "S097.05.01.01.02"]]) {
    const r = V.rows.find(x => x.n === n); assert.equal(r.status, "APPROVED"); assert.equal(r.recommended_node_id, node); assert.equal(r.decision.version, "0.3-r7");
  }
  for (const p of ["/legacy", "/review", "/changes"]) assert.equal((await G(p)).status, 403, p + " is admin only on the live site");
  const pn = JSON.stringify((await G("/node?id=S097")).j);
  assert.ok(!/khaled|خالد|decisions|review_items/.test(pn), "the public node carries no review data");
  assert.equal((await G("/node?id=S120")).j.children[0].id, "S120.01");
  assert.equal((await G("/node?id=S999")).status, 404);
  const post = await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/stats", { method: "POST", body: "{}" }), env());
  assert.equal(post.status, 405);
  assert.equal((await handleMasterTaxonomy(new Request(ORIGIN + "/api/taxonomy/proposals", { method: "POST", body: "{}" }), env())).status, 403, "change requests: admins only");
});
