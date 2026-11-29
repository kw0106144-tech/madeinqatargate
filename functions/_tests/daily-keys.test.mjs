// «Never the same item twice» of the two daily reports (functions/_lib/member-daily.js member_daily_items, functions/_lib/jassim-daily.js
// jassim_daily_items) must never swallow a NEW item: the news rows of the index have no id and all open /news.html, so a key made of the
// link was the same for every news item. D1 = node:sqlite with every schema/*.sql; Resend is mocked (never real mail).
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { setIndex } from "../_lib/lookup.js";
import { memberDailyRun, setAwards } from "../_lib/member-daily.js";
import { dailyRun, itemKey } from "../_lib/jassim-daily.js";
import { stopUrl } from "../_lib/mail-center.js";
import { handleMail } from "../_lib/mail-api.js";

const OLD_NEWS = { title: "توسعة مصنع مقاطع ألمنيوم جديد", about: "خبر", cat: "صناعة", date: "2026-11-28", url: "/news.html" };
const NEW_NEWS = { title: "افتتاح خط إنتاج ألمنيوم للواجهات", about: "خبر", cat: "صناعة", date: "2026-11-29", url: "/news.html" };
const TITLE_KEYED = { title: "ترسية توريد ألمنيوم للمدارس", about: "خبر", cat: "مشتريات", date: "2026-11-27", url: "/news.html" };
const base = { built: "2026-11-28", tenders: [], rfqs: [], projects: [], factories: [], products: [], zones: [] };
setAwards([]);

function mockResend() {
  const log = [], real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    if (String(url) === "https://api.resend.com/emails") { log.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + log.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + url);
  };
  log.restore = () => { globalThis.fetch = real; };
  log.to = a => log.filter(m => m.to[0] === a);
  return log;
}
async function member(env, id, plan) {
  const email = id + "@alu-factory.example";
  await env.DB.prepare("INSERT INTO members (id, email, name, company, plan, plan_until, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, email, "محمد أحمد", "مصنع " + id, plan, "2099-01-01T00:00:00Z", "2026-01-01T00:00:00Z").run();
  await env.DB.prepare("INSERT INTO member_profiles (member_id, profile_json, source, created_at, updated_at) VALUES (?, ?, 'member', 'x', 'x')").bind(id, JSON.stringify({ products: ["ألمنيوم"] })).run();
  await env.DB.prepare("INSERT INTO inquiries (id, ref, kind, email, email_key, payload_json, created_at, updated_at) VALUES (?, ?, 'signup', ?, ?, ?, ?, ?)")
    .bind("s" + id, "REF-2026-8" + id.replace(/\D/g, "").padStart(5, "0"), email, email, JSON.stringify({ products: "ألمنيوم", activity: "ألمنيوم", categories: ["steel"] }), "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z").run();
  return email;
}
const MORNING = d => Date.UTC(2026, 10, d, 4, 0), TEN = d => Date.UTC(2026, 10, d, 7, 30); // after 06:00 and after 10:00 local time

test("the «already sent» key: an item's own id, else its title + date; never a link many items share", () => {
  assert.equal(itemKey("tenders", { id: "PWA/1/2026", title: "x", open_url: "/tenders.html" }), "tenders:PWA/1/2026");
  assert.equal(itemKey("projects", { id: "r001", name: "مشروع", open_url: "/project.html#r001" }), "projects:r001");
  assert.notEqual(itemKey("news", { id: "", ...OLD_NEWS, open_url: "/news.html" }), itemKey("news", { id: "", ...NEW_NEWS, open_url: "/news.html" }));
  assert.equal(itemKey("news", { id: "", ...OLD_NEWS, title: "توسعة  مصنع مقاطع ألمنيوم جديد!" }), itemKey("news", { id: "", ...OLD_NEWS }), "normalised title");
  assert.notEqual(itemKey("tenders", { id: "", title: "أ", open_url: "/tenders.html" }), itemKey("tenders", { id: "", title: "ب", open_url: "/tenders.html" }));
  assert.equal(itemKey("news", { id: "n3", title: "x", source_url: "https://example.org/a" }), "news:u:https://example.org/a");
});

test("the next day's new news item is reported (the partner report's own part and the members' report); a sent one never again, under the old title key too", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", ASSETS: { fetch: async () => new Response("", { status: 404 }) } }), mail = mockResend();
  try {
    const partner = await member(env, "m1", "partner"), basic = await member(env, "m2", "basic");
    /* the partner stopped the members' report that rides in his morning e-mail: what he gets is the partner report's own part only */
    const su = new URL(await stopUrl(env, "daily", partner)); await handleMail(new Request(ORIGIN + su.pathname + su.search), env);
    /* a members' report row stored before the change, under the old key of an item without an id (its title) */
    await env.DB.prepare("INSERT INTO member_daily_items (member_id, item_key, sent_at) VALUES ('m2', ?, '2026-11-27T07:00:00Z')").bind("news:" + TITLE_KEYED.title).run();
    setIndex({ ...base, news: [OLD_NEWS, TITLE_KEYED] });
    await dailyRun(env, ORIGIN, MORNING(28)); await memberDailyRun(env, ORIGIN, TEN(28));
    const p1 = mail.to(partner), b1 = mail.to(basic);
    assert.equal(p1.length, 1); assert.match(p1[0].text, /توسعة مصنع مقاطع ألمنيوم جديد/);
    assert.equal(b1.length, 1); assert.match(b1[0].text, /توسعة مصنع مقاطع ألمنيوم جديد/);
    assert.doesNotMatch(b1[0].text, /ترسية توريد ألمنيوم للمدارس/, "sent before under the old key: not again");
    /* the next update: a new news item on top */
    setIndex({ ...base, built: "2026-11-29", news: [NEW_NEWS, OLD_NEWS, TITLE_KEYED] });
    const n = mail.length;
    await dailyRun(env, ORIGIN, MORNING(29)); await memberDailyRun(env, ORIGIN, TEN(29));
    const day2 = mail.slice(n), p2 = day2.filter(m => m.to[0] === partner), b2 = day2.filter(m => m.to[0] === basic);
    assert.equal(p2.length, 1, "the partner: the new news item"); assert.match(p2[0].text, /افتتاح خط إنتاج ألمنيوم للواجهات/);
    assert.doesNotMatch(p2[0].text, /توسعة مصنع مقاطع ألمنيوم جديد/);
    assert.equal(b2.length, 1, "the members' report: the new news item"); assert.match(b2[0].text, /افتتاح خط إنتاج ألمنيوم للواجهات/);
    assert.doesNotMatch(b2[0].text, /توسعة مصنع مقاطع ألمنيوم جديد|ترسية توريد ألمنيوم للمدارس/);
  } finally { setIndex(null); mail.restore(); }
});
