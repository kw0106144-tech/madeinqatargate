// The 10:00 member report covers the six sections of the owner's review (2026-12-05): government tenders, semi-government tenders
// (state-owned companies, in their own section), RFQs, projects, the news / events / videos, and the current retail offers — each item
// matched to the member's activity, sent once, and an ended event or offer or an old video never sent. The same lines go into a
// partner's one morning e-mail (jassim-daily.js uses memberDailyLines). D1 = node:sqlite with every schema/*.sql; fetch is mocked
// (never a real e-mail, never a provider).
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { activatePlan } from "../_lib/auth.js";
import { setIndex } from "../_lib/lookup.js";
import { setOppsData } from "../_lib/opps.js";
import { memberDailyRun, setAwards, setSiteData, siteItems, offerCurrent, SECTIONS } from "../_lib/member-daily.js";

setIndex({
  tenders: [
    { id: "G1", title: "توريد مقاطع ألمنيوم للمدارس", buyer: "هيئة الأشغال العامة", market: "qa", place: "الدوحة", sector: "المعادن", kind: "gov", deadline: "2099-12-20", status: "open", url: "/tenders.html#g1" },
    { id: "S1", title: "توريد ألواح ألمنيوم لمصنع الأسمدة", buyer: "شركة قطر للأسمدة الكيماوية (قافكو)", market: "qa", place: "مسيعيد", sector: "المعادن", kind: "semi-gov", deadline: "2099-12-20", status: "open", url: "/tenders.html#s1" },
  ],
  rfqs: [], projects: [], news: [], factories: [], products: [], zones: [],
});
setOppsData({ v: "t", built: "2026-12-05", d: {} });
setAwards([]);

const DAY = "2026-12-05", D10 = Date.UTC(2026, 11, 5, 7, 30); // 10:30 Qatar on 5 Dec 2026
setSiteData({
  events: [
    { id: "alu-expo-2027", name_ar: "معرض الألمنيوم والواجهات 2027", name_en: "Aluminium Expo 2027", start_date: "2027-02-01", end_date: "2027-02-03", city: "الدوحة", sector_ar: "المعادن" },
    { id: "alu-expo-2024", name_ar: "معرض الألمنيوم 2024", start_date: "2024-02-01", end_date: "2024-02-03", city: "الدوحة", sector_ar: "المعادن" },
    { id: "food-fair-2027", name_ar: "معرض الأغذية 2027", start_date: "2027-03-01", end_date: "2027-03-02", city: "الدوحة", sector_ar: "الأغذية" },
  ],
  videos: [
    { id: "vidAlu00001", title_ar: "جولة في مصنع ألمنيوم قطري", channel: "قناة", date: "2026-12-03", category_ar: "مصانع وجولات" },
    { id: "vidAlu00002", title_ar: "ألمنيوم قديم", channel: "قناة", date: "2026-10-01", category_ar: "مصانع وجولات" },
  ],
  offers: [
    { id: "store-alu-ladder", product_ar: "سلم ألمنيوم منزلي", price_aed: 99, old_price_aed: 149, store_ar: "متجر", category_ar: "عدد وأدوات", valid_from: "2026-12-01", valid_to: "2026-12-30", source_checked: DAY },
    { id: "store-alu-ended", product_ar: "طاولة ألمنيوم", price_aed: 50, store_ar: "متجر", category_ar: "أثاث", valid_to: "2026-12-04", source_checked: DAY },
    { id: "store-alu-stale", product_ar: "كرسي ألمنيوم", price_aed: 40, store_ar: "متجر", category_ar: "أثاث", valid_to: null, source_checked: "2026-11-20" },
  ],
});

const YEAR = "2099-01-01T00:00:00.000Z";
function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; }, to(a) { return mail.filter(m => m.to[0] === a); } };
}
async function member(env, email, plan, products) {
  await env.DB.prepare("INSERT INTO inquiries (id, ref, kind, name, company, email, email_key, municipality, plan, payload_json, created_at, updated_at) VALUES (?, ?, 'signup', 'أحمد', ?, ?, ?, 'DOH', ?, ?, ?, ?)")
    .bind("s" + Math.random().toString(36).slice(2, 10), "MQA-2026-8" + String(Math.floor(Math.random() * 1e5)).padStart(5, "0"), "شركة " + email, email, email, plan,
      JSON.stringify({ products, activity: products, municipality: "DOH", categories: ["steel"], company: "شركة " + email }), "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z").run();
  assert.equal((await activatePlan(env, email, plan, YEAR)).ok, true);
  await env.DB.prepare("UPDATE members SET company = ?, name = ? WHERE email = ?").bind("شركة " + email, "أحمد علي", email).run();
}

test("the site items: an ended event or offer, a price nobody re-checked and an old video are never report items", () => {
  const si = siteItems({ events: [{ id: "a", name_ar: "حدث", start_date: "2026-12-04", end_date: "2026-12-06" }, { id: "b", name_ar: "منتهٍ", start_date: "2026-12-01", end_date: "2026-12-04" }],
    videos: [{ id: "v1", title_ar: "فيديو", date: "2026-11-22" }, { id: "v2", title_ar: "قديم", date: "2026-11-20" }, { id: "v3", title_ar: "غداً", date: "2026-12-06" }],
    offers: [{ id: "o1", product_ar: "منتج", valid_to: DAY }, { id: "o2", product_ar: "بدون تاريخ", source_checked: "2026-11-28" }, { id: "o3", product_ar: "لم يبدأ", valid_from: "2026-12-06", valid_to: "2026-12-30" }] }, DAY);
  assert.deepEqual(si.events.map(e => e.id), ["ev:a"], "an event still running today is upcoming; one that ended yesterday is not");
  assert.deepEqual(si.videos.map(v => v.id), ["vid:v1"], "published in the last 14 days, never a future date");
  assert.deepEqual(si.offers.map(o => o.id), ["off:o1", "off:o2"], "valid through its last day; no end date: re-checked in the last 7 days; not started: not current");
  assert.equal(offerCurrent({ valid_to: null, source_checked: "2026-11-27" }, DAY), false);
  for (const k of ["tenders", "semigov", "rfqs", "projects", "procurement", "awards", "news", "events", "videos", "offers"]) assert.ok(SECTIONS[k] && SECTIONS[k][0] && SECTIONS[k][1], k);
});

test("the report: government and semi-government tenders in their own sections, the upcoming event, the new video and the current offer that match; once only", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy", ASSETS: { fetch: async () => new Response("", { status: 404 }) } }), n = net();
  try {
    await member(env, "basic@alu-member.qa", "basic", "ألمنيوم");
    const r = await memberDailyRun(env, ORIGIN, D10);
    assert.equal(r.body.sent, 1, JSON.stringify(r.body));
    const m = n.to("basic@alu-member.qa").pop(), t = m.text;
    const at = s => t.indexOf(s);
    assert.ok(at("مناقصات حكومية جديدة تطابق نشاطك:") >= 0 && at("مناقصات شبه حكومية (الشركات المملوكة للدولة):") > at("مناقصات حكومية جديدة تطابق نشاطك:"));
    assert.ok(at("توريد مقاطع ألمنيوم للمدارس") > at("مناقصات حكومية جديدة تطابق نشاطك:") && at("توريد مقاطع ألمنيوم للمدارس") < at("مناقصات شبه حكومية"), "the government tender in its section");
    assert.ok(at("توريد ألواح ألمنيوم لمصنع الأسمدة — شركة قطر للأسمدة الكيماوية (قافكو)") > at("مناقصات شبه حكومية"), "the semi-government tender in its own section, with its issuer");
    assert.match(t, /فعاليات ومعارض قادمة:\n• معرض الألمنيوم والواجهات 2027/); assert.match(t, /\/event\.html#alu-expo-2027/);
    assert.match(t, /فيديوهات صناعية جديدة:\n• جولة في مصنع ألمنيوم قطري/);
    assert.match(t, /عروض المتاجر الحالية:\n• سلم ألمنيوم منزلي — 99 ر\.ق بدلاً من 149 · متجر · حتى 2026-12-30/); assert.match(t, /\/offer\.html#store-alu-ladder/);
    assert.match(t, /Semi-government tenders \(state-owned companies\):/); assert.match(t, /Upcoming events and exhibitions:/); assert.match(t, /Current retail offers:/);
    for (const x of [/معرض الألمنيوم 2024/, /ألمنيوم قديم/, /طاولة ألمنيوم/, /كرسي ألمنيوم/, /معرض الأغذية/]) assert.doesNotMatch(t, x, "ended, old, stale or not matching: " + x);
    /* the next day: the same items are never sent again */
    const next = await memberDailyRun(env, ORIGIN, D10 + 864e5);
    assert.equal(next.body.sent, 0); assert.equal(next.body.nothing_new, 1);
  } finally { n.restore(); }
});
