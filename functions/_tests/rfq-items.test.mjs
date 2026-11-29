// node --test functions/_tests/*.test.mjs — the RFQ form's line items (owner 2026-11-29): fields.items [{name, qty, unit, specs, delivery}]
// are validated, the first item is the request's product, a registered member that matches ANY item gets the full request with every
// item listed, the buyer's and the team's e-mails list them, and titles read «<first item> و N أصناف أخرى». Old single-product requests
// keep working. D1 = node:sqlite with every schema/*.sql; fetch is mocked (never a real e-mail).
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { activatePlan } from "../_lib/auth.js";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { validate, EMIRATES } from "../_lib/inquiries.js";
import { cleanItems, moreItems, itemLines } from "../_lib/rfq-items.js";
import { teaserMessage, fullMessage, requestFromRow } from "../_lib/rfq-route.js";

const RF = "municipality", CODE = EMIRATES[0];
function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; }, to(a) { return mail.filter(m => m.to[0] === a); } };
}
const rq = body => new Request(ORIGIN + "/api/inquiries", { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.19", "Content-Type": "application/json" }, body: JSON.stringify(body) });
async function send(env, fields) {
  const bg = [];
  const r = await inquiries({ request: rq({ kind: "rfq", lang: "ar", fields, idem: "idem-" + Math.random().toString(36).slice(2, 12) + "xxxxxxxx" }), env, waitUntil: p => bg.push(p) });
  const j = await r.json(); await Promise.all(bg); return { status: r.status, ...j };
}
const ITEMS = [
  { name: "باب ألمنيوم حراري", qty: 300, unit: "قطعة", specs: "مقاس 90×210، للتواصل 0501234567", delivery: "خلال أسبوعين" },
  { name: "كابلات كهرباء نحاس", qty: 1200, unit: "متر", specs: "4 مم", delivery: "2099-01-15" },
  { name: "مواسير بلاستيك", qty: 50, unit: "طن" },
  { qty: "", specs: "" },                                                              // an empty row: dropped
];
const BUYER = { name: "سالم", email: "buyer@buyer-items.test", phone: "+000 50 123 4567", company: "شركة المشتري", city: "المنطقة الصناعية", deadline: "خلال شهر", message: "الدفع عند الاستلام" };

test("validate: the items are cleaned, the first one is the product / quantity, the delivery region is kept", () => {
  const v = validate({ kind: "rfq", fields: { ...BUYER, items: ITEMS, [RF]: CODE } });
  assert.deepEqual(v.fields.items.map(i => i.name), ["باب ألمنيوم حراري", "كابلات كهرباء نحاس", "مواسير بلاستيك"]);
  assert.equal(v.fields.product, "باب ألمنيوم حراري"); assert.equal(v.fields.quantity, "300 قطعة");
  assert.equal(v.fields[RF], CODE); assert.equal(v[RF], CODE);
  assert.throws(() => validate({ kind: "rfq", fields: { ...BUYER, items: [{ qty: 5 }] } }), e => e.field === "items" && e.status === 400 || /items/.test(JSON.stringify(e)));
  assert.throws(() => cleanItems(Array.from({ length: 21 }, (_, i) => ({ name: "صنف " + i, qty: 1 }))), /20/);
  assert.throws(() => validate({ kind: "rfq", fields: { ...BUYER, items: [{ name: "x", qty: 1 }], [RF]: "ZZZ" } }));
  /* an old single-product request */
  const o = validate({ kind: "rfq", fields: { ...BUYER, product: "رخام", quantity: "100 م2" } });
  assert.equal(o.fields.product, "رخام"); assert.equal(o.fields.items, undefined);
});

test("a member that matches the SECOND item gets the full request with every item; the buyer and the team see them too", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await env.DB.prepare(`INSERT INTO inquiries (id, ref, kind, name, company, email, email_key, ${RF}, plan, payload_json, created_at, updated_at) VALUES ('s1', ?, 'signup', 'أحمد', 'مصنع الكابلات', 'm@cables-member.test', 'm@cables-member.test', ?, 'basic', ?, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`)
      .bind("REF-SIGNUP-1", CODE, JSON.stringify({ products: "كابلات كهرباء، أسلاك نحاس", activity: "كابلات كهرباء", [RF]: CODE, categories: ["other"], company: "مصنع الكابلات" })).run();
    assert.equal((await activatePlan(env, "m@cables-member.test", "basic", "2099-01-01T00:00:00Z")).ok, true);
    const a = await send(env, { ...BUYER, items: ITEMS, [RF]: CODE });
    assert.equal(a.status, 201, JSON.stringify(a));
    const m = n.to("m@cables-member.test").filter(x => /يطابق نشاطكم/.test(x.subject));
    assert.equal(m.length, 1, "the member got it");
    assert.match(m[0].subject, /باب ألمنيوم حراري وصنفين آخرين/);
    assert.match(m[0].text, /الأصناف المطلوبة \(3\):\n1\. باب ألمنيوم حراري — الكمية: 300 قطعة — المواصفات: .* — وقت التوريد: خلال أسبوعين/);
    assert.match(m[0].text, /2\. كابلات كهرباء نحاس — الكمية: 1200 متر — المواصفات: 4 مم — وقت التوريد: 2099-01-15/);
    assert.match(m[0].text, /3\. مواسير بلاستيك — الكمية: 50 طن/);
    assert.match(m[0].text, /Requested items \(3\):\n1\. باب ألمنيوم حراري — Quantity: 300 قطعة/);
    assert.match(m[0].text, /Delivery: within two weeks/);
    assert.doesNotMatch(m[0].text, /0501234567/, "a number typed into the specifications is masked");
    assert.doesNotMatch(m[0].text, /buyer@buyer-items/);
    const b = n.to("buyer@buyer-items.test");
    assert.ok(b.some(x => /الأصناف المطلوبة \(3\)/.test(x.text) && /3\. مواسير بلاستيك/.test(x.text)), "the buyer's receipt lists the items");
    assert.ok(n.mail.some(x => x.to[0] !== "buyer@buyer-items.test" && x.to[0] !== "m@cables-member.test" && /2\. كابلات كهرباء نحاس/.test(x.text)), "the team's copy lists the items");
    const row = await env.DB.prepare("SELECT payload_json, subject FROM inquiries WHERE ref = ?").bind(a.ref).first();
    assert.equal(JSON.parse(row.payload_json).items.length, 3); assert.equal(row.subject, "باب ألمنيوم حراري");
  } finally { n.restore(); }
});

test("the teaser: the first item + «و N أصناف أخرى» in the title, every item with its quantity, specifications and delivery time (owner 2026-11-29); an old request reads as before", () => {
  const row = { ref: "R-1", kind: "rfq", subject: "باب ألمنيوم حراري", payload_json: JSON.stringify({ product: "باب ألمنيوم حراري", quantity: "300 قطعة", items: ITEMS.slice(0, 3), sector: "المعادن" }), created_at: "2026-11-29T08:00:00Z" };
  const q = requestFromRow(row), t = teaserMessage(q, { company: "شركة" }, "", false);
  assert.match(t.subject, /باب ألمنيوم حراري وصنفين آخرين/);
  assert.match(t.text, /باب ألمنيوم حراري and 2 more items/);
  assert.match(t.text, /الأصناف المطلوبة \(3\):\n1\. باب ألمنيوم حراري — الكمية: 300 قطعة — المواصفات: مقاس 90×210.* — وقت التوريد: خلال أسبوعين\n2\. كابلات كهرباء نحاس — الكمية: 1200 متر — المواصفات: 4 مم — وقت التوريد: 2099-01-15\n3\. مواسير بلاستيك — الكمية: 50 طن/);
  assert.match(t.text, /Requested items \(3\):\n1\. باب ألمنيوم حراري — Quantity: 300 قطعة — Specifications: .* — Delivery: within two weeks/);
  assert.doesNotMatch(t.text + t.html, /0501234567/, "a number typed into the specifications is cut out");
  const old = requestFromRow({ ...row, payload_json: JSON.stringify({ product: "رخام", quantity: "100 م2" }) });
  const f = fullMessage(old, { company: "عضو" }, "");
  assert.match(f.text, /المنتج المطلوب: رخام/); assert.match(f.text, /الكمية: 100 م2/); assert.doesNotMatch(f.text, /الأصناف المطلوبة/);
});

test("helpers", () => {
  assert.equal(moreItems(0), ""); assert.equal(moreItems(1), " وصنف آخر"); assert.equal(moreItems(4), " و4 أصناف أخرى"); assert.equal(moreItems(12), " و12 صنفاً آخر"); assert.equal(moreItems(3, true), " and 3 more items");
  assert.deepEqual(itemLines([{ name: "أ", qty: 2, unit: "طن", delivery: "خلال شهر" }], "en"), ["1. أ — Quantity: 2 طن — Delivery: within a month"]);
});
