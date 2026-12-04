// node --test functions/_tests/*.test.mjs — owner 2026-12-04 «مفيش حساب من غير دفع»: the directory's companies are data, not clients.
// A client claims his company (or adds it), chooses a package and pays; only then his account opens, with exactly his package's rights.
// Here: the claim reference flows from the registration to the activation; a renewal extends; a lower plan never lowers a higher one;
// an unpaid registration still cannot sign in. Resend is mocked: no real e-mail, no network.
import test from "node:test";
import assert from "node:assert/strict";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { onRequest as pay } from "../api/pay/[[path]].js";
import { handleAuth } from "../_lib/auth.js";
import { reviewKey } from "../_lib/pay-bank.js";
import { targetOf } from "../_lib/pay-activate.js";
import { teamMessage, CLAIM_SITE } from "../_lib/inquiry-mail.js";
import { validate } from "../_lib/inquiries.js";
import { envOf, call, signupBody } from "./pay-helpers.mjs";

function mockResend() {
  const sent = [], real = globalThis.fetch; let n = 0;
  globalThis.fetch = async (url, init = {}) => {
    if (String(url) !== "https://api.resend.com/emails") throw new Error("unexpected fetch " + url);
    sent.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ id: "mail-" + (++n) }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { sent, restore() { globalThis.fetch = real; }, code() { return (/\b(\d{6})\b/.exec(sent[sent.length - 1].text) || [])[1]; } };
}
const env1 = () => envOf({ RESEND_API_KEY: "re_test_not_real", TEAM_EMAIL: "team@example.com" });
const CLAIM = "/company-gulf-pipes-factory", PAYER = String(signupBody().fields.email).toLowerCase();
async function signup(env, plan, fields = {}) {
  const r = await call(inquiries, env, "/api/inquiries", { method: "POST", body: signupBody({ plan }, fields) });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const inv = env.DB.rows("SELECT * FROM invoices WHERE no = ?", r.data.invoice.no)[0];
  return { ref: r.data.ref, id: inv.id, k: await reviewKey(env, inv.id) };
}
const activate = (env, s) => call(pay, env, "/api/pay/activate", { method: "POST", body: { i: s.id, k: s.k } });
async function verify(env, rs, email) {
  assert.equal((await call(async ({ request, env: e }) => handleAuth(request, e), env, "/api/auth/request", { method: "POST", body: { email } })).status, 200);
  return call(async ({ request, env: e }) => handleAuth(request, e), env, "/api/auth/verify", { method: "POST", body: { email, code: rs.code() } });
}

test("the claim («هل هذه منشأتك؟») flows from the registration to the activation, for the team to verify; no sign-in before payment", async () => {
  const env = env1(), rs = mockResend();
  try {
    const s = await signup(env, "basic", { claim: CLAIM, claim_name: "مصنع الخليج للأنابيب" });
    const q = env.DB.rows("SELECT payload_json FROM inquiries WHERE ref = ?", s.ref)[0];
    const f = JSON.parse(q.payload_json);
    assert.equal(f.claim, CLAIM); assert.equal(f.claim_name, "مصنع الخليج للأنابيب");
    // the team e-mail names the claim (to be verified, never published by itself)
    const team = teamMessage(env, validate(signupBody({ plan: "basic" }, { claim: CLAIM, claim_name: "مصنع الخليج للأنابيب" })), { ref: s.ref });
    assert.equal(team.to, "team@example.com");
    assert.ok(team.text.includes(CLAIM_SITE + CLAIM), team.text);
    assert.match(team.text, /Claims directory profile/); assert.match(team.text, /تحقّقوا/);
    // unpaid: the registration alone opens nothing
    const no = await verify(env, rs, PAYER);
    assert.equal(no.status, 403); assert.equal(no.data.code, "not_registered");
    // paid (the owner confirms the transfer): the plan, and the claim on the member's admin row, once
    const a = await activate(env, s);
    assert.equal(a.status, 200); assert.equal(a.data.activation.status, "done");
    const m = env.DB.rows("SELECT * FROM members WHERE email = ?", PAYER)[0];
    assert.equal(m.plan, "basic");
    const ad = env.DB.rows("SELECT * FROM member_admin WHERE member_id = ?", m.id)[0];
    assert.ok(ad.note.includes(CLAIM) && ad.note.includes("مصنع الخليج للأنابيب"), ad.note);
    assert.match(ad.note, /يتحقق منها الفريق/);
    assert.equal(ad.profile_url, "", "the public profile link is the team's decision after its check");
    assert.equal(ad.added_by, "");
    await activate(env, s);
    assert.equal(env.DB.rows("SELECT note FROM member_admin WHERE member_id = ?", m.id)[0].note.split(CLAIM).length, 2, "recorded once");
    assert.ok(env.DB.rows("SELECT * FROM pay_audit WHERE action = 'claim'").length === 1);
    // now he signs in, with exactly his plan
    const ok = await verify(env, rs, PAYER);
    assert.equal(ok.status, 200); assert.equal(ok.data.member.plan, "basic");
  } finally { rs.restore(); }
});

test("a malformed claim is dropped, never an error; a registration without a claim has none", () => {
  for (const bad of ["javascript:alert(1)", "https://evil.example/x", "//evil.example", "/<script>", "company-x"]) {
    const v = validate(signupBody({}, { claim: bad }));
    assert.equal(v.fields.claim, undefined, bad);
  }
  assert.equal(validate(signupBody()).fields.claim, undefined);
  assert.equal(validate(signupBody({}, { claim: "/company.html#x-acme" })).fields.claim, "/company.html#x-acme");
  const tm = teamMessage({ TEAM_EMAIL: "t@example.com" }, validate(signupBody()), { ref: "REF-2026-000001" });
  assert.ok(!/Claims directory profile/.test(tm.text));
});

test("renewal: the same plan still in force is extended from its current end; an ended plan starts at the payment", async () => {
  const env = env1(), rs = mockResend();
  try {
    const s1 = await signup(env, "premium");
    await activate(env, s1);
    const end1 = Date.parse(env.DB.rows("SELECT plan_until FROM members")[0].plan_until);
    assert.ok(Math.abs((end1 - Date.now()) / 864e5 - 365) < 2);
    const s2 = await signup(env, "premium");
    const a2 = await activate(env, s2);
    assert.equal(a2.data.activation.status, "done");
    const end2 = Date.parse(env.DB.rows("SELECT plan_until FROM members")[0].plan_until);
    assert.ok(Math.abs((end2 - end1) / 864e5 - 365) < 0.01, "a renewal adds a year to the current end, it does not overwrite it");
    // idempotent: activating the same invoice again adds nothing
    await activate(env, s2);
    assert.equal(Date.parse(env.DB.rows("SELECT plan_until FROM members")[0].plan_until), end2);
    // an ended plan: the new period starts at the payment
    await env.DB.prepare("UPDATE members SET plan_until = ?").bind(new Date(Date.now() - 864e5).toISOString()).run();
    const s3 = await signup(env, "premium");
    await activate(env, s3);
    const end3 = Date.parse(env.DB.rows("SELECT plan_until FROM members")[0].plan_until);
    assert.ok(Math.abs((end3 - Date.now()) / 864e5 - 365) < 2);
  } finally { rs.restore(); }
});

test("a lower plan never lowers a higher plan in force; an upgrade starts a new period at the payment", async () => {
  const env = env1(), rs = mockResend();
  try {
    const s1 = await signup(env, "partner");
    await activate(env, s1);
    const before = env.DB.rows("SELECT plan, plan_until FROM members")[0];
    const s2 = await signup(env, "basic");
    const a2 = await activate(env, s2);
    assert.equal(a2.data.activation.status, "done");
    assert.deepEqual(env.DB.rows("SELECT plan, plan_until FROM members")[0], before, "partner stays, with its end date");
    assert.equal(env.DB.rows("SELECT * FROM pay_audit WHERE action = 'activation_held_higher'").length, 1);
    const s3 = await signup(env, "strategic");
    await activate(env, s3);
    const m = env.DB.rows("SELECT plan, plan_until FROM members")[0];
    assert.equal(m.plan, "strategic"); assert.ok(Math.abs((Date.parse(m.plan_until) - Date.now()) / 864e5 - 365) < 2);
  } finally { rs.restore(); }
});

test("targetOf: the rules on their own", () => {
  const now = Date.parse("2027-01-01T00:00:00Z"), inv = p => ({ plan: p, period_days: 365, paid_at: "2027-01-01T00:00:00Z" });
  const y = d => new Date(Date.parse(d)).toISOString();
  assert.equal(targetOf(null, inv("basic"), now).until, y("2028-01-01T00:00:00Z"));
  assert.equal(targetOf({ plan: "basic", plan_until: "2027-06-01T00:00:00.000Z" }, inv("basic"), now).until, y("2028-05-31T00:00:00Z"));
  assert.equal(targetOf({ plan: "basic", plan_until: "2026-06-01T00:00:00.000Z" }, inv("basic"), now).until, y("2028-01-01T00:00:00Z"));
  const h = targetOf({ plan: "strategic", plan_until: "2027-06-01T00:00:00.000Z" }, inv("basic"), now);
  assert.deepEqual(h, { plan: "strategic", until: "2027-06-01T00:00:00.000Z", held: true });
  assert.equal(targetOf({ plan: "basic", plan_until: "2027-06-01T00:00:00.000Z" }, inv("premium"), now).until, y("2028-01-01T00:00:00Z"));
});
