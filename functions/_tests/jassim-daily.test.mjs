// «تقرير جاسم اليومي» (functions/_lib/jassim-daily.js): only partner / strategic members in force, after 06:00 Qatar, once a day,
// only new matching open items, a working stop link. D1 = node:sqlite with every schema/*.sql; Resend is mocked (never real mail).
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleJassim } from "../_lib/jassim-api.js";
import { dailyRun, grade, daysLeft, stopSig } from "../_lib/jassim-daily.js";
import { setIndex } from "../_lib/lookup.js";

const INDEX = {
  tenders: [
    { id: "t1", title: "توريد مقاطع ألمنيوم للواجهات", buyer: "بلدية الدوحة", market: "qa", deadline: "2026-12-20", status: "open", url: "/tenders.html#t1" },
    { id: "t2", title: "توريد ألمنيوم قديم", buyer: "جهة", market: "qa", deadline: "2026-11-01", status: "closed", url: "/tenders.html#t2" },
    { id: "t3", title: "صيانة مكيفات", buyer: "جهة", market: "qa", deadline: "2026-12-20", status: "open", url: "/tenders.html#t3" },
  ],
  rfqs: [{ id: "q1", title: "طلب سعر نوافذ ألمنيوم", about: "", place: "الريان", deadline: "2026-12-10", status: "open", url: "/rfqs.html#q1" }],
  projects: [{ id: "r1", name: "مجمع سكني", place: "الوكرة", type: "سكني", owner: "مطور", materials: "ألمنيوم وزجاج", url: "/project.html#r1" }],
  factories: [], products: [], news: [], zones: [],
};
const NOW = Date.UTC(2026, 10, 27, 4, 0); // 07:00 Qatar
const assets = { fetch: async () => new Response(JSON.stringify(INDEX), { status: 200, headers: { "Content-Type": "application/json" } }) };
setIndex(INDEX); // the test index, also after a local build wrote functions/_gen/maryam-index.js

function mockResend() {
  const log = [], real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    if (String(url) === "https://api.resend.com/emails") { log.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + log.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + url);
  };
  log.restore = () => { globalThis.fetch = real; };
  return log;
}
async function seed(env, id, plan, until, products) {
  await env.DB.prepare("INSERT INTO members (id, email, name, company, plan, plan_until, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, id + "@factory.qa", "محمد أحمد", "شركة", plan, until, "2026-01-01T00:00:00Z").run();
  if (products) await env.DB.prepare("INSERT INTO member_profiles (member_id, profile_json, source, created_at, updated_at) VALUES (?, ?, 'member', ?, ?)").bind(id, JSON.stringify({ products }), "x", "x").run();
}

test("grade and days left are honest", () => {
  assert.equal(grade({ title: "توريد مقاطع ألمنيوم" }, ["ألمنيوم"]).rank, 2);
  assert.equal(grade({ title: "مجمع", materials: "ألمنيوم" }, ["ألمنيوم"]).rank, 1);
  assert.equal(grade({ title: "صيانة مكيفات" }, ["ألمنيوم"]), null);
  assert.equal(daysLeft("2026-11-28", NOW), 1);
  assert.equal(daysLeft("", NOW), null);
});

test("sends once a day to partner members in force, only new open matches, never before 06:00 Qatar", async () => {
  const env = envOf({ ASSETS: assets, RESEND_API_KEY: "re_test_dummy" }), mail = mockResend();
  try {
    await seed(env, "m1", "partner", "2027-11-27T00:00:00Z", ["ألمنيوم"]);
    await seed(env, "m2", "basic", "2027-11-27T00:00:00Z", ["ألمنيوم"]);       // Jassim is for the partner plans only
    await seed(env, "m3", "strategic", "2026-01-01T00:00:00Z", ["ألمنيوم"]);   // expired
    await seed(env, "m4", "strategic", "2027-11-27T00:00:00Z", null);          // no products → nothing
    const early = await dailyRun(env, ORIGIN, Date.UTC(2026, 10, 27, 1, 0));
    assert.equal(early.body.skipped, "before_6am_qa"); assert.equal(mail.length, 0);
    const r = await dailyRun(env, ORIGIN, NOW);
    assert.equal(r.body.sent, 1); assert.equal(r.body.no_products, 1); assert.equal(mail.length, 1);
    const m = mail[0];
    assert.deepEqual(m.to, ["m1@factory.qa"]);
    assert.match(m.text, /توريد مقاطع ألمنيوم للواجهات/); assert.match(m.text, /طلب سعر نوافذ ألمنيوم/); assert.match(m.text, /مجمع سكني/);
    assert.doesNotMatch(m.text, /ألمنيوم قديم|صيانة مكيفات/);           // closed or not matching: never
    assert.match(m.text, /مطابقة قوية لمنتجاتك/); assert.match(m.text, /باقي \d+ يوم/);
    assert.match(m.text, /https:\/\/madeinqatargate\.pages\.dev\/tenders\.html#t1/);
    assert.match(m.text, /daily-stop\?m=m1&k=/);
    /* the partner's PDF report is attached, and a mail app's own «unsubscribe» works (RFC 8058) */
    assert.equal(m.attachments.length, 1); assert.match(m.attachments[0].filename, /^Jassim-daily-report-\d{4}-\d{2}-\d{2}\.pdf$/);
    assert.match(Buffer.from(m.attachments[0].content, "base64").toString("latin1"), /^%PDF-1\.7[\s\S]*%%EOF\n$/);
    assert.match(m.headers["List-Unsubscribe"], /^<https:\/\/madeinqatargate\.pages\.dev\/api\/jassim\/daily-stop\?m=m1&k=\w+>$/);
    assert.equal(m.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
    const again = await dailyRun(env, ORIGIN, NOW + 3600e3);
    assert.equal(again.body.sent, 0); assert.equal(mail.length, 1);          // never twice a day
    const next = await dailyRun(env, ORIGIN, NOW + 86400e3);
    assert.equal(next.body.sent, 0); assert.equal(next.body.nothing_new, 1); // the same items are never sent again
  } finally { mail.restore(); }
});

test("the stop link stops the report and a wrong signature does nothing", async () => {
  const env = envOf({ ASSETS: assets, RESEND_API_KEY: "re_test_dummy" }), mail = mockResend();
  try {
    await seed(env, "m9", "partner", "2027-11-27T00:00:00Z", ["ألمنيوم"]);
    const bad = await handleJassim(new Request(ORIGIN + "/api/jassim/daily-stop?m=m9&k=nope"), env);
    assert.equal(bad.status, 400);
    const ok = await handleJassim(new Request(ORIGIN + "/api/jassim/daily-stop?m=m9&k=" + (await stopSig(env, "m9"))), env);
    assert.equal(ok.status, 200);
    const r = await dailyRun(env, ORIGIN, NOW);
    assert.equal(r.body.stopped, 1);
    /* the only e-mail: the instant alert to the platform's own inbox (owner 2026-11-28), with the company, the address and the time */
    assert.equal(mail.length, 1); assert.deepEqual(mail[0].to, ["info@madeinqatar.qa"]);
    assert.match(mail[0].subject, /أوقف تقرير جاسم اليومي/); assert.match(mail[0].text, /m9@factory\.qa/); assert.match(mail[0].text, /\(Qatar\)/);
    const again = await handleJassim(new Request(ORIGIN + "/api/jassim/daily-stop?m=m9&k=" + (await stopSig(env, "m9")), { method: "POST" }), env);
    assert.equal(again.status, 200); assert.equal(mail.length, 1);          // a mail app's one-click POST works; no second alert
    const get = await handleJassim(new Request(ORIGIN + "/api/jassim/daily-run"), env);
    assert.equal(get.status, 405);
  } finally { mail.restore(); }
});
