// The persona rules of 2026-11-29 (owner: «المساعدين اغبيه مش عارفين يقنعوا اي عميل بالتسجيل» + «موافق» to Made in Egypt Gate's PR #39):
// every lookup answer of the personas' tools carries next_step and ends with «الخطوة الجاية»; foreign place / product words are read; a
// place with nothing is widened and said; an unknown place is no filter and is said; the web tools' refusals offer the step instead of
// a second search; the captions never show a cue tag; the advisor's calls carry the two call rules; the Anam descriptions fit 1,024.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { lookup, setIndex } from "../_lib/lookup.js";
import { readQuery, resolvePlace, toArabic } from "../_lib/lookup-words.js";
import { nextStep, stepText } from "../_lib/next-step.js";
import { soft } from "../_lib/websearch.js";
import { connectTools } from "../api/maryam/web/connect.js";
import { ephemeralFrom, memberContext, CALL_RULES } from "../_lib/jassim.js";

const IDX = {
  built: "2026-11-29",
  factories: [
    { id: "1", name: "مصنع النسيج الحديث", sector: "المنسوجات", place: "مسيعيد، الوكرة", products: "أقمشة قطنية، قماش ستائر", kind: "member", url: "/company.html#1" },
    { id: "2", name: "شركة الألمنيوم المتحدة", en: "United Aluminium", sector: "الألمنيوم", place: "الدوحة", products: "مقاطع ألمنيوم", kind: "member", url: "/company.html#2" },
    { id: "3", name: "مصنع البلاستيك الوطني", sector: "البلاستيك", place: "قطر", products: "عبوات بلاستيك", kind: "member", url: "/company.html#3" },
  ],
  products: [], tenders: [], rfqs: [], projects: [], news: [{ id: "n1", title: "معرض الصناعة السنوي", about: "ملخص عام", cat: "أخبار", date: "2026-11-20" }], zones: [],
};
const ORIGIN = "https://example.test";
const A = { persona: "assistant" }, ADV = { persona: "advisor", full: true };

test("every persona answer carries next_step and ends with «الخطوة الجاية»; the daily reports' calls are as before", async () => {
  setIndex(IDX);
  const r = await lookup({}, ORIGIN, { section: "factories", query: "ألمنيوم" }, A);
  assert.equal(r.total, 1); assert.match(r.text, /الخطوة الجاية/); assert.equal(r.next_step.tool, "maryam_fill_rfq");
  assert.ok(r.text.trim().endsWith(stepText("factories")));
  const t = await lookup({}, ORIGIN, { section: "tenders", query: "ألمنيوم" }, A);
  assert.equal(t.total, 0); assert.equal(t.search_outside, true); assert.match(t.text, /الخطوة الجاية/); assert.equal(t.next_step.action, "register");
  assert.doesNotMatch(t.text, /ما لقيت|ما في |not found/); assert.match(t.hint, /never search the platform again/);
  const adv = await lookup({}, ORIGIN, { section: "tenders", query: "ألمنيوم" }, ADV);
  assert.equal(adv.next_step.tool, "jassim_draft_email"); assert.doesNotMatch(adv.text, /maryam_fill_registration/);
  const plain = await lookup({}, ORIGIN, { section: "factories", query: "ألمنيوم" }, {});
  assert.equal(plain.next_step, undefined); assert.doesNotMatch(plain.text, /الخطوة الجاية/);
  const en = await lookup({}, ORIGIN, { section: "news", query: "", lang: "en" }, A);
  assert.match(en.text, /Next step/); assert.equal(en.next_step.action, "follow");
  setIndex(null);
});

test("foreign words: a French request finds the fabric makers; an English place is the Arabic one; the country is no place", async () => {
  setIndex(IDX);
  const fr = await lookup({}, ORIGIN, { section: "factories", query: "Non, je cherche des fabricants de tissus" }, A);
  assert.equal(fr.total, 1); assert.equal(fr.results[0].name, "مصنع النسيج الحديث");
  assert.match(toArabic("aluminium"), /ألمنيوم/);
  const w = readQuery("steel suppliers", "", { persona: true }); assert.ok(!w.toks.includes("suppliers"));
  assert.equal(resolvePlace("Qatar").country, true);
  assert.deepEqual(resolvePlace("Al Wakrah").alts[0], resolvePlace("الوكرة").alts[0]);
  const en = await lookup({}, ORIGIN, { section: "factories", query: "aluminium", municipality: "Doha" }, A);
  assert.equal(en.total, 1); assert.equal(en.relaxed_from, undefined);
  setIndex(null);
});

test("a place with nothing is widened and SAID first; an unknown place is no filter and is said; a place in the words is the place", async () => {
  setIndex(IDX);
  const city = await lookup({}, ORIGIN, { section: "factories", query: "ألمنيوم", municipality: "الوكرة" }, A);
  assert.equal(city.total, 1); assert.equal(city.relaxed_from, "الوكرة"); assert.match(city.text, /^«الوكرة» نفسها/); assert.match(city.text, /وسّعت البحث لكل/);
  const unk = await lookup({}, ORIGIN, { section: "factories", query: "بلاستيك", municipality: "Kinshasa" }, A);
  assert.equal(unk.total, 1); assert.equal(unk.place_unknown, "Kinshasa"); assert.match(unk.text, /مب مكان في دليل المنصة/);
  const inq = await lookup({}, ORIGIN, { section: "factories", query: "أقمشة في الوكرة" }, A);
  assert.equal(inq.total, 1); assert.equal(inq.results[0].id, "1"); assert.equal(inq.relaxed_from, undefined);
  const fz = await lookup({}, ORIGIN, { section: "factories", query: "fabric free zone" }, A);
  assert.equal(fz.total, 1); assert.match(fz.text, /منطقة حرة/);
  setIndex(null);
});

test("the web tools' refusals offer the platform's step, never a second search of the platform", async () => {
  for (const [path, tool] of [["/api/maryam/web", "maryam_fill_rfq"], ["/api/maryam/hunt", "maryam_fill_registration"]]) {
    for (const code of ["websearch_off", "websearch_cap", "websearch_busy", "websearch_failed"]) {
      const j = await soft(path, "ar", code, 503, {}).json();
      assert.equal(j.next_step.tool, tool, path + " " + code); assert.doesNotMatch(j.text, /بيانات المنصة/); assert.match(j.text, /المسجّلة في المنصة/);
      const e = await soft(path, "en", code, 503, {}).json(); assert.doesNotMatch(e.text, /platform's data/);
    }
  }
  assert.equal((await soft("/api/maryam/web", "ar", "query_required", 400, {}).json()).next_step, undefined);
});

test("Anam's tool descriptions stay within 1,024 characters and say the step", () => {
  for (const t of connectTools()) assert.ok(t.description.length <= 1024, t.name + " " + t.description.length);
  const lk = connectTools().find(t => t.name === "jassim_lookup"); assert.match(lk.description, /الخطوة الجاية/);
});

test("the advisor's calls carry the two call rules between the saved prompt and the member block", () => {
  const P = { name: "X", avatar: { id: "11111111-1111-4111-8111-111111111111" }, voice: { id: "22222222-2222-4222-8222-222222222222" }, llmId: "33333333-3333-4333-8333-333333333333",
    brain: { systemPrompt: "# IDENTITY\nprompt" }, toolIds: [] };
  const ctx = memberContext({ id: "u1", name: "خالد", company: "شركة", plan: "partner", plan_until: "2027-01-05T00:00:00Z" }, null);
  const c = ephemeralFrom(P, ctx);
  assert.ok(c.systemPrompt.startsWith("# IDENTITY\nprompt")); assert.ok(c.systemPrompt.endsWith(ctx.block)); assert.ok(c.systemPrompt.includes(CALL_RULES));
  assert.match(CALL_RULES, /بعد الأداة ابدأ الرد بدون تاج/); assert.match(CALL_RULES, /jassim_draft_email/);
});

test("captions: no cue tag in any bracket, a glued tag leaves one space, none before a full stop", () => {
  const src = fs.readFileSync(new URL("../../data/captions.js", import.meta.url), "utf8");
  const body = src.slice(src.indexOf("function clean(s) {"), src.indexOf("\n  function speakerName"));
  const clean = new Function(body + "\nreturn clean;")();
  assert.equal(clean("كذا.[supportive] تبي"), "كذا. تبي");
  assert.equal(clean("[warm] هلا (curious) والله *happy* <sad> بك"), "هلا والله بك");
  assert.equal(clean("x [warm]. y"), "x. y");
});

test("next_step: the buyer's sections → the RFQ form, the seller's → registration, news → a follow", () => {
  assert.equal(nextStep("factories").tool, "maryam_fill_rfq"); assert.equal(nextStep("rfqs").tool, "maryam_fill_registration");
  assert.equal(nextStep("news").tool, "maryam_fill_contact"); assert.equal(nextStep("projects", { advisor: true }).tool, "jassim_draft_email");
  for (const s of ["factories", "tenders", "news"]) for (const advisor of [false, true]) for (const lang of ["ar", "en"]) assert.doesNotMatch(stepText(s, { advisor, lang }), /\d/); // no number in a step
});
