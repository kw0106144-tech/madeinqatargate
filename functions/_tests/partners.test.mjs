// node --test functions/_tests/partners.test.mjs — «شراكات صناعية» (functions/_lib/partners.js, schema/partners.sql; owner 2026-12-31).
// The owner's switch ships OFF (503 feature_off); without the tables 503 partners_off; the team reviews every post in /admin (audited);
// the board never shows the company, the member id or an e-mail; no contacts and no promised returns in any text; the plan's posts a month
// (config/plans.json "partners"); an accepted request tells the requester and gives the team both companies. D1 = node:sqlite with every
// schema/*.sql; Resend mocked (fetch throws on anything else), so no real e-mail is ever sent.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { envOf, ORIGIN, D1 } from "./pay-helpers.mjs";
import { handleAuth, activatePlan } from "../_lib/auth.js";
import { handleAdmin } from "../_lib/admin.js";
import { EMIRATES } from "../_lib/inquiries.js";
import { onRequest as route } from "../api/me/partners/[[path]].js";
import { RETURNS_RX, toAscii, tenderRef, PARTNER_POSTS, PLAN_LV, COUNTRY, KINDS, dayEnd } from "../_lib/partners.js";

const P = "/api/me/partners", YEAR = new Date(Date.now() + 365 * 864e5).toISOString(), OWNER = "owner@mqa.test";
const read = f => readFileSync(new URL("../../" + f, import.meta.url), "utf8");
function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; } };
}
const rq = (path, { method = "GET", token, body, ip = "203.0.113.9" } = {}) => new Request(ORIGIN + path, { method,
  headers: { "CF-Connecting-IP": ip, ...(token ? { Authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
  body: body === undefined ? undefined : JSON.stringify(body) });
const J = async r => ({ status: r.status, data: await r.clone().json().catch(() => null), headers: r.headers });
const api = (env, path, o) => route({ request: rq(path, o), env }).then(J);
const adm = (env, path, o) => handleAdmin(rq("/api/me/admin" + path, o), env).then(J);
async function signIn(env, n, email) {
  await handleAuth(rq("/api/auth/request", { method: "POST", body: { email, lang: "ar" } }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  const v = await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email, code } }), env)).json();
  assert.ok(v.token, "signed in " + email);
  return v.token;
}
async function member(env, n, email, plan, company) {
  assert.equal((await activatePlan(env, email, plan, YEAR)).ok, true);
  await env.DB.prepare("UPDATE members SET company = ?, name = ? WHERE email = ?").bind(company || "شركة " + email.split("@")[0], "أحمد", email).run();
  return signIn(env, n, email);
}
const env1 = () => envOf({ RESEND_API_KEY: "re_test_dummy", ADMIN_EMAILS: OWNER });
async function on(env, n) { const t = await signIn(env, n, OWNER); assert.equal((await adm(env, "/partners/switch", { method: "POST", token: t, body: { on: true } })).data.on, true); return t; }
const POST = { kind: "tender_alliance", title: "تحالف لمناقصة توريد كابلات ومحولات", body: "لدينا الكابلات ونبحث عن مصنع محولات يدخل معنا هذه المناقصة بالبنود التي لا ننتجها.", needs: "محولات توزيع 500 ك.ف.أ", offers: "كابلات جهد منخفض ومتوسط", sector: "electrical", region: "WAK", tender_ref: "/opportunity#et-cables-2027" };

describe("the schema and the switch", () => {
  test("schema/partners.sql is additive and idempotent; plans.json and the module agree", () => {
    const code = read("schema/partners.sql").split("\n").filter(l => !/^\s*--/.test(l)).join("\n");
    assert.doesNotMatch(code, /\b(DROP|DELETE|UPDATE|REPLACE|ALTER)\b/i);
    assert.equal((code.match(/CREATE (TABLE|INDEX) IF NOT EXISTS/g) || []).length, 7);
    const cfg = JSON.parse(read("config/plans.json"));
    for (const p of cfg.plans) { assert.equal(PARTNER_POSTS[p.key], p.partners, p.key + " partners"); assert.equal(PLAN_LV[p.key], p.lv, p.key + " lv"); }
    assert.deepEqual(PARTNER_POSTS, { visitor: 0, profile: 0, basic: 2, premium: 5, partner: 15, strategic: 50 });
    assert.deepEqual(COUNTRY.regions.map(r => r[0]), EMIRATES);
    assert.equal(COUNTRY.tz_hours, 3); assert.equal(dayEnd("2027-01-10"), "2027-01-10T20:59:59.999Z");   // the end of the day in Qatar
    /* the page's lists (partners.part.py PT_SECT / PT_REG) are the server's lists, word for word */
    const part = read("partners.part.py"), list = name => [...(new RegExp("^" + name + " = (\\[[\\s\\S]*?\\]\\])$", "m").exec(part) || [, "[]"])[1].matchAll(/\["([^"]+)", "([^"]+)", "([^"]+)"\]/g)].map(m => [m[1], m[2], m[3]]);
    assert.deepEqual(list("PT_SECT"), COUNTRY.sectors);
    assert.deepEqual(list("PT_REG"), COUNTRY.regions);
  });
  test("off by default: state {on:false} (cacheable), every member endpoint 503 feature_off; without the tables 503 partners_off", async () => {
    const env = env1(), n = net();
    try {
      const tk = await member(env, n, "a1@co.qa", "premium");
      const st = await api(env, P + "/state");
      assert.deepEqual(st.data, { on: false }); assert.match(st.headers.get("Cache-Control"), /public, max-age=300/);
      for (const [m, path, body] of [["GET", "/board"], ["GET", ""], ["POST", "", POST]]) assert.equal((await api(env, P + path, { method: m, token: tk, body })).data.code, "feature_off", m + path);
      const bare = envOf({ DB: new D1({ schema: false }) });
      assert.deepEqual((await api(bare, P + "/state")).data, { on: false });
      bare.DB.db.exec(read("schema/auth.sql"));
      assert.equal((await api(bare, P + "/board", { token: tk })).data.code, "partners_off");
      await on(env, n);
      assert.deepEqual((await api(env, P + "/state")).data, { on: true });
      assert.equal((await api(env, P + "/board")).status, 401);   // signed out
      const audit = await env.DB.prepare("SELECT * FROM admin_audit WHERE action = 'partners_on'").all();
      assert.equal(audit.results.length, 1);
      // a non-admin cannot turn it on
      assert.equal((await adm(env, "/partners/switch", { method: "POST", token: tk, body: { on: false } })).status, 403);
    } finally { n.restore(); }
  });
});

describe("posting, review, the board", () => {
  test("a post waits for the team; the board shows it only once live, without the company; the team is alerted", async () => {
    const env = env1(), n = net();
    try {
      const ot = await on(env, n);
      const a = await member(env, n, "p1@cables.qa", "premium", "Cable Works WLL"), b = await member(env, n, "p2@co.qa", "basic");
      n.mail.length = 0;
      const r = await api(env, P, { method: "POST", token: a, body: POST });
      assert.equal(r.status, 201); assert.equal(r.data.post.status, "pending"); assert.equal(r.data.state.used, 1); assert.equal(r.data.state.allowance, 5);
      assert.ok(n.mail.some(m => m.to[0] === OWNER && /إعلان شراكة جديد/.test(m.subject)));
      assert.equal((await api(env, P + "/board", { token: b })).data.items.length, 0);
      const q = await adm(env, "/partners?status=pending", { token: ot });
      assert.equal(q.status, 200); assert.equal(q.data.items.length, 1); assert.equal(q.data.items[0].member.company, "Cable Works WLL");
      const id = r.data.post.id;
      assert.equal((await adm(env, "/partners/" + id, { method: "POST", token: ot, body: { status: "rejected", note: "x" } })).status, 400);   // a rejection needs its reason
      assert.equal((await adm(env, "/partners/" + id, { method: "POST", token: ot, body: { status: "live" } })).status, 200);
      assert.ok(n.mail.some(m => m.to[0] === "p1@cables.qa" && /نُشر/.test(m.subject)));
      const board = await api(env, P + "/board", { token: b });
      assert.equal(board.data.items.length, 1);
      assert.doesNotMatch(JSON.stringify(board.data), /Cable Works|p1@cables|member_id|"member"/);   // never the company, the e-mail or the member id
      assert.equal(board.data.items[0].tender_ref, "/opportunity#et-cables-2027"); assert.equal(board.data.items[0].own, false);
      assert.equal((await api(env, P + "/board?kind=capacity_offer", { token: b })).data.items.length, 0);
      assert.equal((await api(env, P + "/board?region=WAK&sector=electrical", { token: b })).data.items.length, 1);
      assert.equal((await api(env, P + "/board?region=DOH", { token: b })).data.items.length, 0);
      assert.equal((await api(env, P + "/board?q=" + encodeURIComponent("محولات"), { token: b })).data.items.length, 1);
      assert.equal((await api(env, P + "/board", { token: a })).data.items[0].own, true);
      const audit = await env.DB.prepare("SELECT * FROM admin_audit WHERE action = 'partner_review'").all();
      assert.equal(audit.results.length, 1);
      // reject → the member sees the reason
      const id2 = (await api(env, P, { method: "POST", token: a, body: { ...POST, title: "تحالف ثانٍ لمناقصة محطات" } })).data.post.id;
      assert.equal((await adm(env, "/partners/" + id2, { method: "POST", token: ot, body: { status: "rejected", note: "العنوان غير واضح" } })).status, 200);
      const mine = await api(env, P, { token: a });
      assert.equal(mine.data.posts.find(p => p.id === id2).review_note, "العنوان غير واضح");
    } finally { n.restore(); }
  });
  test("contacts, links and promised returns are refused; another site's link is not a tender reference; no past closing day", async () => {
    const env = env1(), n = net();
    try {
      await on(env, n);
      const a = await member(env, n, "c1@co.qa", "strategic");
      for (const [field, v, code] of [["body", "اتصلوا بنا على 55123456 لنتفق على تفاصيل الشراكة بسرعة وكل التفاصيل", "contact_in_text"], ["offers", "sales@cables-co.qa", "contact_in_text"],
        ["body", "شراكة في مصنع ألبان بعائد سنوي 40% مضمون للشريك وأرباح شهرية ثابتة لكل المستثمرين", "no_returns"], ["needs", "أرباح مضمونة", "no_returns"], ["title", "تحالف www.example.com للمناقصة", "contact_in_text"]]) {
        const r = await api(env, P, { method: "POST", token: a, body: { ...POST, [field]: v } });
        assert.equal(r.status, 400, field + " " + v); assert.equal(r.data.code, code, field + " " + v);
      }
      const r = await api(env, P, { method: "POST", token: a, body: { ...POST, tender_ref: "https://other.example.com/opportunity#x" } });
      assert.equal(r.status, 400); assert.equal(r.data.errors[0].field, "tender_ref");
      assert.equal((await api(env, P, { method: "POST", token: a, body: { ...POST, closing: "2001-01-01" } })).data.errors[0].code, "past");
      assert.equal((await api(env, P, { method: "POST", token: a, body: { ...POST, region: "XXX" } })).data.errors[0].field, "region");
      assert.equal((await api(env, P, { method: "POST", token: a, body: { ...POST, title: "قصير" } })).data.errors[0].field, "title");
      // a valid closing day: the post runs to the end of that day in Qatar
      const d = new Date(Date.now() + 10 * 864e5 + 3 * 3600e3).toISOString().slice(0, 10);
      const ok = await api(env, P, { method: "POST", token: a, body: { ...POST, closing: d } });
      assert.equal(ok.status, 201); assert.equal(ok.data.post.expires_at, dayEnd(d));
    } finally { n.restore(); }
  });
  test("the plan: profile 0 → 403 plan and a locked board; basic 2 a month → the third is 429", async () => {
    const env = env1(), n = net();
    try {
      await on(env, n);
      const pr = await member(env, n, "l1@co.qa", "profile");
      assert.equal((await api(env, P, { method: "POST", token: pr, body: POST })).data.code, "plan");
      const locked = await api(env, P + "/board", { token: pr });
      assert.equal(locked.data.locked, true); assert.equal(locked.data.items, undefined);
      const bs = await member(env, n, "l2@co.qa", "basic");
      assert.equal((await api(env, P, { method: "POST", token: bs, body: POST })).status, 201);
      assert.equal((await api(env, P, { method: "POST", token: bs, body: { ...POST, title: "تحالف ثانٍ لمناقصة محطات" } })).status, 201);
      const third = await api(env, P, { method: "POST", token: bs, body: { ...POST, title: "تحالف ثالث لمناقصة مختلفة" } });
      assert.equal(third.status, 429); assert.equal(third.data.code, "partners_limit");
    } finally { n.restore(); }
  });
});

describe("join requests", () => {
  test("ask → the poster sees the message without the name → accept → the requester is told, the team gets both sides to introduce", async () => {
    const env = env1(), n = net();
    try {
      const ot = await on(env, n);
      const a = await member(env, n, "j1@poster.qa", "premium", "Poster Co"), b = await member(env, n, "j2@asker.qa", "premium", "Asker Co"), pr = await member(env, n, "j3@co.qa", "profile");
      const id = (await api(env, P, { method: "POST", token: a, body: POST })).data.post.id, MSG = "لدينا خط محولات جاهز ونستطيع تغطية هذه البنود";
      assert.equal((await api(env, `${P}/${id}/request`, { method: "POST", token: b, body: { message: MSG } })).status, 404);   // not live yet
      await adm(env, "/partners/" + id, { method: "POST", token: ot, body: { status: "live" } });
      assert.equal((await api(env, `${P}/${id}/request`, { method: "POST", token: pr, body: { message: MSG } })).data.code, "plan");
      assert.equal((await api(env, `${P}/${id}/request`, { method: "POST", token: a, body: { message: "هذا إعلاني ولا يصح أن أطلب" } })).data.code, "own_post");
      assert.equal((await api(env, `${P}/${id}/request`, { method: "POST", token: b, body: { message: "راسلني واتساب 55123456 ونتفق" } })).data.code, "contact_in_text");
      assert.equal((await api(env, `${P}/${id}/request`, { method: "POST", token: b, body: { message: "قصير" } })).status, 400);
      n.mail.length = 0;
      const r = await api(env, `${P}/${id}/request`, { method: "POST", token: b, body: { message: MSG } });
      assert.equal(r.status, 201);
      const toPoster = n.mail.find(m => m.to[0] === "j1@poster.qa");
      assert.ok(toPoster && /طلب انضمام/.test(toPoster.subject)); assert.doesNotMatch(toPoster.text, /Asker Co|j2@asker/);
      assert.equal((await api(env, `${P}/${id}/request`, { method: "POST", token: b, body: { message: "مرة ثانية لنفس هذا الإعلان" } })).data.code, "already_asked");
      assert.equal((await api(env, P + "/board", { token: b })).data.items[0].asked, true);
      let mine = await api(env, P, { token: a });
      assert.equal(mine.data.posts[0].requests.length, 1); assert.equal(mine.data.posts[0].requests[0].company, "");   // the name only after acceptance
      assert.equal(mine.data.posts[0].requests[0].message, MSG);
      const rid = r.data.request.id;
      assert.equal((await api(env, `${P}/requests/${rid}`, { method: "POST", token: b, body: { action: "accept" } })).status, 404);   // only the poster accepts
      n.mail.length = 0;
      assert.equal((await api(env, `${P}/requests/${rid}`, { method: "POST", token: a, body: { action: "accept" } })).data.status, "accepted");
      const intro = n.mail.find(m => m.to[0] === OWNER && /عرّف شريكين/.test(m.subject));
      assert.ok(intro); assert.match(intro.text, /Poster Co/); assert.match(intro.text, /Asker Co/); assert.match(intro.text, /j2@asker\.qa/);
      assert.ok(n.mail.some(m => m.to[0] === "j2@asker.qa" && /وافق/.test(m.subject)));
      mine = await api(env, P, { token: a });
      assert.equal(mine.data.posts[0].requests[0].company, "Asker Co");
      assert.equal((await api(env, P, { token: b })).data.sent[0].status, "accepted");
      assert.equal((await api(env, `${P}/requests/${rid}`, { method: "POST", token: a, body: { action: "decline" } })).status, 409);
      assert.equal((await api(env, `${P}/requests/${rid}`, { method: "POST", token: b, body: { action: "withdraw" } })).status, 409);
    } finally { n.restore(); }
  });
  test("decline tells the requester; withdraw while sent; close and delete my own post; another member's id is not found", async () => {
    const env = env1(), n = net();
    try {
      const ot = await on(env, n);
      const a = await member(env, n, "d1@co.qa", "partner"), b = await member(env, n, "d2@co.qa", "premium"), c = await member(env, n, "d3@co.qa", "basic");
      const id = (await api(env, P, { method: "POST", token: a, body: POST })).data.post.id;
      await adm(env, "/partners/" + id, { method: "POST", token: ot, body: { status: "live" } });
      const r1 = (await api(env, `${P}/${id}/request`, { method: "POST", token: b, body: { message: "نصنع المحولات ونستطيع الدخول معكم" } })).data.request.id;
      const r2 = (await api(env, `${P}/${id}/request`, { method: "POST", token: c, body: { message: "لدينا خبرة في توريد المحولات" } })).data.request.id;
      n.mail.length = 0;
      assert.equal((await api(env, `${P}/requests/${r1}`, { method: "POST", token: a, body: { action: "decline" } })).data.status, "declined");
      assert.ok(n.mail.some(m => m.to[0] === "d2@co.qa" && /اعتذر/.test(m.subject)));
      assert.equal((await api(env, `${P}/requests/${r2}`, { method: "POST", token: c, body: { action: "withdraw" } })).data.status, "withdrawn");
      assert.equal((await api(env, P, { token: a })).data.posts[0].requests.length, 1);   // a withdrawn request is not shown to the poster
      assert.equal((await api(env, `${P}/${id}`, { method: "DELETE", token: b })).status, 404);
      assert.equal((await api(env, `${P}/${id}`, { method: "POST", token: a, body: { action: "close" } })).data.status, "closed");
      assert.equal((await api(env, P + "/board", { token: b })).data.items.length, 0);
      assert.equal((await api(env, `${P}/${id}`, { method: "DELETE", token: a })).data.status, "deleted");
      assert.equal((await api(env, P, { token: a })).data.posts.length, 0);
      // the team can close a live post too (audited)
      const id2 = (await api(env, P, { method: "POST", token: a, body: { ...POST, kind: "export_agent", title: "وكيل للتصدير إلى أسواق شرق أفريقيا" } })).data.post.id;
      await adm(env, "/partners/" + id2, { method: "POST", token: ot, body: { status: "live" } });
      assert.equal((await adm(env, "/partners/" + id2, { method: "POST", token: ot, body: { status: "closed" } })).data.status, "closed");
      assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM admin_audit WHERE action = 'partner_review' AND target = ?").bind(id2).first()).n, 2);
    } finally { n.restore(); }
  });
});

describe("helpers", () => {
  test("RETURNS_RX catches promised returns, not ordinary numbers", () => {
    for (const s of ["عائد متوقع 30-50% سنوياً", "ROI 40%", "أرباح مضمونة", "20% أرباح شهرية", "guaranteed return", "ربح 25 في المية"]) assert.ok(RETURNS_RX.test(toAscii(s)), s);
    for (const s of ["محولات 500 ك.ف.أ", "خصم 10% على الكميات الكبيرة", "نسبة المكون المحلي 40%", "طاقة 70% متاحة"]) assert.ok(!RETURNS_RX.test(toAscii(s)), s);
  });
  test("tenderRef keeps this site's tender / RFQ pages only", () => {
    assert.equal(tenderRef("https://madeinqatargate.pages.dev/opportunity#ETabc-12"), "/opportunity#etabc-12");
    assert.equal(tenderRef("https://www.madeinqatar.qa/opportunity.html#md3"), "/opportunity#md3");
    assert.equal(tenderRef("/opportunity#et-x_1"), "/opportunity#et-x_1");
    assert.equal(tenderRef("https://evil.example/opportunity#x"), null);
    assert.equal(tenderRef("/admin"), null);
    assert.equal(tenderRef("/opportunity"), null);
    assert.equal(tenderRef("javascript:alert(1)//opportunity#x"), null);
    assert.equal(tenderRef(""), "");
    assert.deepEqual([...KINDS], ["tender_alliance", "capacity_offer", "capacity_need", "export_agent", "expansion"]);
  });
});
