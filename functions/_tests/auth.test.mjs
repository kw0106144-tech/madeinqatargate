// node --test functions/_tests/auth*.test.mjs — e-mail code sign-in, sessions, /api/me, activatePlan. Resend is mocked: no real e-mail.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { handleAuth, handleMe, activatePlan, authMember, memberOut, emailKey, ipNet, safeEq, ADMIN_DEFAULT } from "../_lib/auth.js";
import { onRequest as authRoute } from "../api/auth/[[path]].js";
import { onRequest as meRoute } from "../api/me/[[path]].js";
import { call, req, env0, mockResend, D1 } from "./auth-helpers.mjs";

let rs;
beforeEach(() => { rs = mockResend(); });
afterEach(() => { rs.restore(); });
const A = (env, path, o) => call(handleAuth, env, "/api/auth" + path, o);
const ME = (env, o) => call(handleMe, env, "/api/me", o);
async function signIn(env, email = "owner@factory.qa", o = {}) {
  const r1 = await A(env, "/request", { method: "POST", body: { email, lang: "ar" }, ...o });
  assert.equal(r1.status, 200, JSON.stringify(r1.data));
  const r2 = await A(env, "/verify", { method: "POST", body: { email, code: rs.code() }, ...o });
  assert.equal(r2.status, 200, JSON.stringify(r2.data));
  return r2.data;
}

test("health tells which pieces are configured (booleans only)", async () => {
  const r = await A(env0(), "/health");
  assert.deepEqual(r.data, { ok: true, db: true, auth: true, mail: true });
  const r2 = await A({}, "/health");
  assert.deepEqual(r2.data, { ok: false, db: false, auth: false, mail: false });
  assert.equal(r.headers.get("Cache-Control"), "no-store");
});

test("fails soft: db_off, auth_off, mail_off", async () => {
  const body = { email: "a@b.qa" };
  assert.equal((await A({ AUTH_SECRET: "x", RESEND_API_KEY: "re_x" }, "/request", { method: "POST", body })).data.code, "db_off");
  const r = await A({ DB: new D1(), RESEND_API_KEY: "re_x" }, "/request", { method: "POST", body });
  assert.equal(r.status, 503); assert.equal(r.data.code, "auth_off");
  const r2 = await A(env0({ RESEND_API_KEY: "" }), "/request", { method: "POST", body });
  assert.equal(r2.status, 503); assert.equal(r2.data.code, "mail_off");
  assert.equal(rs.sent.length, 0);
  assert.equal((await ME({}, {})).data.code, "db_off");
  assert.equal((await ME({ DB: new D1() }, {})).data.code, "auth_off");
});

test("request → e-mail with a 6-digit code from Qatar sender; verify → token + member; /api/me", async () => {
  const env = env0();
  const r = await A(env, "/request", { method: "POST", body: { email: "  Owner@Factory.QA ", lang: "en" } });
  assert.deepEqual(r.data, { ok: true });
  assert.equal(rs.sent.length, 1);
  const m = rs.sent[0];
  assert.equal(m.body.from, "منصة صنع في قطر <no-reply@madeinqatar.qa>");
  assert.deepEqual(m.body.to, ["owner@factory.qa"]);
  assert.match(m.body.subject, /^Your sign-in code: \d{6}$/);
  assert.match(m.body.text, /Made in Qatar Gate/); assert.match(m.body.text, /منصة صنع في قطر/);
  assert.ok(m.headers["Idempotency-Key"]); assert.equal(m.headers.Authorization, "Bearer re_test_dummy_key");
  assert.ok(!/مصر|Egypt/.test(m.body.text + m.body.html));
  // the code is never stored in clear
  const row = await env.DB.prepare("SELECT * FROM auth_codes").first();
  assert.ok(!JSON.stringify(row).includes(rs.code()));
  // /request creates no account (no enumeration through /request)
  const before = await env.DB.prepare("SELECT COUNT(*) AS n FROM members").first("n"), code1 = rs.code();
  await A(env, "/request", { method: "POST", body: { email: "nobody.new@factory.example" } });
  assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM members").first("n"), before);
  const v = await A(env, "/verify", { method: "POST", body: { email: "owner@factory.qa", code: code1 } });
  assert.equal(v.status, 200);
  assert.match(v.data.token, /^v2\.[A-Za-z0-9_-]+\.[a-f0-9]{32}\.\d+\.[A-Za-z0-9_-]+$/);
  assert.equal(v.data.member.email, "owner@factory.qa");
  assert.equal(v.data.member.plan, "visitor"); assert.equal(v.data.member.role, "visitor");
  assert.ok(v.data.member.last_login);
  const me = await ME(env, { token: v.data.token });
  assert.equal(me.status, 200); assert.equal(me.data.member.id, v.data.member.id);
  // sessions store only a hash of the session id
  const s = await env.DB.prepare("SELECT * FROM auth_sessions").first();
  assert.ok(!v.data.token.includes(s.sid_hash));
});

test("the Arabic e-mail is neutral Gulf / MSA and names Qatar platform", async () => {
  const env = env0();
  await A(env, "/request", { method: "POST", body: { email: "a@b.qa", lang: "ar" } });
  const b = rs.sent[0].body;
  assert.match(b.subject, /^رمز الدخول: \d{6}$/);
  assert.ok(b.text.indexOf("رمز الدخول إلى منصة صنع في قطر") === 0);
  assert.ok(b.html.includes('dir="rtl"'));
});

test("same answer for any address; invalid addresses refused", async () => {
  const env = env0();
  const a = await A(env, "/request", { method: "POST", body: { email: "new@x.qa" } });
  await signIn(env, "old@x.qa");
  const b = await A(env, "/request", { method: "POST", body: { email: "old@x.qa" } });
  assert.deepEqual(a.data, b.data); assert.equal(a.status, b.status);
  for (const e of ["", "x", "a@b", "a b@c.qa", "<a@b.qa>"]) assert.equal((await A(env, "/request", { method: "POST", body: { email: e } })).data.code, "invalid_email");
  assert.equal((await A(env, "/request", { method: "POST", body: "{bad" })).data.code, "bad_json");
  assert.equal((await A(env, "/request", { method: "POST", body: { email: "a@b.qa", pad: "x".repeat(9000) } })).status, 413);
});

test("only POST; a foreign Origin is refused", async () => {
  const env = env0();
  assert.equal((await A(env, "/request")).status, 405);
  const r = await A(env, "/request", { method: "POST", body: { email: "a@b.qa" }, headers: { Origin: "https://evil.example" } });
  assert.equal(r.status, 403); assert.equal(rs.sent.length, 0);
  assert.equal((await A(env, "/request", { method: "POST", body: { email: "a@b.qa" }, headers: { Origin: "https://madeinqatargate.pages.dev" } })).status, 200);
});

test("wrong codes: attempts_left, burnt after 5, the right code no longer works", async () => {
  const env = env0();
  await A(env, "/request", { method: "POST", body: { email: "a@b.qa" } });
  const good = rs.code(), bad = good === "000000" ? "111111" : "000000";
  for (let i = 1; i <= 4; i++) {
    const r = await A(env, "/verify", { method: "POST", body: { email: "a@b.qa", code: bad } });
    assert.equal(r.status, 401); assert.equal(r.data.attempts_left, 5 - i);
  }
  const r5 = await A(env, "/verify", { method: "POST", body: { email: "a@b.qa", code: bad } });
  assert.equal(r5.data.attempts_left, 0);
  const r6 = await A(env, "/verify", { method: "POST", body: { email: "a@b.qa", code: good } });
  assert.equal(r6.status, 401); assert.equal(r6.data.code, "invalid_code");
});

test("a code works once, only for its exact address, only the newest one, and not after 10 minutes", async () => {
  const env = env0();
  await A(env, "/request", { method: "POST", body: { email: "a+x@b.qa" } });
  const c1 = rs.code();
  assert.equal((await A(env, "/verify", { method: "POST", body: { email: "a@b.qa", code: c1 } })).status, 401);
  await A(env, "/request", { method: "POST", body: { email: "a+x@b.qa" } });
  const c2 = rs.code();
  if (c1 !== c2) assert.equal((await A(env, "/verify", { method: "POST", body: { email: "a+x@b.qa", code: c1 } })).status, 401);
  const ok = await A(env, "/verify", { method: "POST", body: { email: "a+x@b.qa", code: c2 } });
  assert.equal(ok.status, 200);
  assert.equal((await A(env, "/verify", { method: "POST", body: { email: "a+x@b.qa", code: c2 } })).status, 401);
  // expiry
  await A(env, "/request", { method: "POST", body: { email: "late@b.qa" } });
  await env.DB.prepare("UPDATE auth_codes SET expires_at = ? WHERE email = 'late@b.qa'").bind(new Date(Date.now() - 1000).toISOString()).run();
  assert.equal((await A(env, "/verify", { method: "POST", body: { email: "late@b.qa", code: rs.code() } })).data.code, "invalid_code");
});

test("Arabic-Indic digits and spaces in the code are accepted", async () => {
  const env = env0();
  await A(env, "/request", { method: "POST", body: { email: "a@b.qa" } });
  const ar = rs.code().replace(/\d/g, d => String.fromCharCode(1632 + +d));
  const r = await A(env, "/verify", { method: "POST", body: { email: "a@b.qa", code: ar.slice(0, 3) + " " + ar.slice(3) } });
  assert.equal(r.status, 200);
});

test("rate limits: 5 codes per address per hour (+tag and Gmail dots count as one), 20 per network", async () => {
  const env = env0();
  for (let i = 0; i < 5; i++) assert.equal((await A(env, "/request", { method: "POST", body: { email: i % 2 ? "j.o.e+" + i + "@gmail.com" : "joe@gmail.com" } })).status, 200);
  const r = await A(env, "/request", { method: "POST", body: { email: "jo.e@googlemail.com" } });
  assert.equal(r.status, 429); assert.equal(r.data.code, "rate_limited");
  const env2 = env0();
  for (let i = 0; i < 20; i++) assert.equal((await A(env2, "/request", { method: "POST", body: { email: "u" + i + "@b.qa" }, ip: "2001:db8:1:2::" + i })).status, 200);
  assert.equal((await A(env2, "/request", { method: "POST", body: { email: "z@b.qa" }, ip: "2001:db8:1:2:ffff::9" })).status, 429); // same /64
  assert.equal((await A(env2, "/request", { method: "POST", body: { email: "z@b.qa" }, ip: "198.51.100.1" })).status, 200);
  // the counters hold no address and no IP
  const keys = (await env2.DB.prepare("SELECT k FROM auth_rl").all()).results.map(x => x.k).join(" ");
  assert.ok(!/@|2001|198\.51/.test(keys));
});

test("verify: 30 attempts per network per 10 minutes; 15 per address per day lock it", async () => {
  const env = env0();
  for (let i = 0; i < 30; i++) await A(env, "/verify", { method: "POST", body: { email: "n" + i + "@b.qa", code: "123456" } });
  assert.equal((await A(env, "/verify", { method: "POST", body: { email: "x@b.qa", code: "123456" } })).status, 429);
  const env2 = env0();
  let locked = false;
  for (let k = 0; k < 4 && !locked; k++) {
    await A(env2, "/request", { method: "POST", body: { email: "v@b.qa" }, ip: "198.51.100." + k });
    const bad = rs.code() === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) { const r = await A(env2, "/verify", { method: "POST", body: { email: "v@b.qa", code: bad }, ip: "192.0.2." + (k * 10 + i) }); if (r.data.code === "locked") { locked = true; break; } }
  }
  assert.ok(locked);
});

test("a failed send burns the code and says send_failed (no 'sent' without the provider's id)", async () => {
  rs.restore(); rs = mockResend({ status: 403 });
  const env = env0();
  const r = await A(env, "/request", { method: "POST", body: { email: "a@b.qa" } });
  assert.equal(r.status, 502); assert.equal(r.data.code, "send_failed");
  assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_codes WHERE used_at = ''").first("n"), 0);
  rs.restore(); rs = mockResend({ fail: true });
  assert.equal((await A(env, "/request", { method: "POST", body: { email: "c@b.qa" } })).data.code, "send_failed");
});

test("tokens: tampered, expired, revoked (logout) and wrong-secret tokens are refused", async () => {
  const env = env0();
  const { token } = await signIn(env);
  assert.equal((await ME(env, { token: token.slice(0, -2) + "xx" })).status, 401);
  const p = token.split("."); p[1] = Buffer.from("u0000000000000000").toString("base64url");
  assert.equal((await ME(env, { token: p.join(".") })).status, 401);
  assert.equal((await ME({ ...env, AUTH_SECRET: "another-secret" }, { token })).status, 401);
  assert.equal((await ME(env, {})).data.code, "unauthorized");
  await env.DB.prepare("UPDATE auth_sessions SET expires_at = ?").bind(new Date(Date.now() - 1).toISOString()).run();
  assert.equal((await ME(env, { token })).status, 401);
  const s2 = await signIn(env);
  assert.equal((await A(env, "/logout", { method: "POST", body: {}, token: s2.token })).data.ok, true);
  assert.equal((await ME(env, { token: s2.token })).status, 401);
  assert.equal((await A(env, "/logout", { method: "POST", body: {} })).data.ok, true); // idempotent
});

test("POST /api/me updates the member's own name, company and phone", async () => {
  const env = env0();
  const { token } = await signIn(env);
  const r = await ME(env, { method: "POST", token, body: { name: " Aisha\nAl Mansoori ", company: "Gulf Glass LLC", phone: "+974 5512 3456", plan: "strategic", email: "x@y.qa" } });
  assert.equal(r.status, 200);
  assert.equal(r.data.member.name, "Aisha Al Mansoori"); assert.equal(r.data.member.company, "Gulf Glass LLC"); assert.equal(r.data.member.phone, "+974 5512 3456");
  assert.equal(r.data.member.plan, "visitor"); assert.equal(r.data.member.email, "owner@factory.qa"); // plan and e-mail are not the member's to set
  assert.equal((await ME(env, { method: "POST", token, body: { phone: "call me" } })).data.code, "invalid_phone");
  assert.equal((await ME(env, { method: "POST", token, body: {}, headers: { Origin: "https://evil.example" } })).status, 403);
  assert.equal((await ME(env, { method: "DELETE", token })).status, 405);
});

test("activatePlan: creates the member when needed, the next sign-in finds the plan; validation; expiry → visitor", async () => {
  const env = env0();
  const until = new Date(Date.now() + 365 * 86400000).toISOString();
  const a = await activatePlan(env, "Buyer.Paid@Factory.QA", "premium", until);
  assert.equal(a.ok, true); assert.equal(a.created, true); assert.equal(a.member.plan, "premium"); assert.equal(a.member.email, "buyer.paid@factory.qa");
  const s = await signIn(env, "buyer.paid@factory.qa");
  assert.equal(s.member.plan, "premium"); assert.equal(s.member.role, "member"); assert.equal(s.member.id, a.member.id);
  const b = await activatePlan(env, "buyer.paid@factory.qa", "strategic", until);
  assert.equal(b.created, false); assert.equal(b.member.plan, "strategic");
  assert.equal((await ME(env, { token: s.token })).data.member.plan, "strategic");
  assert.deepEqual(await activatePlan({}, "a@b.qa", "basic", until), { ok: false, code: "db_off" });
  assert.equal((await activatePlan(env, "nope", "basic", until)).code, "invalid_email");
  assert.equal((await activatePlan(env, "a@b.qa", "gold", until)).code, "invalid_plan");
  assert.equal((await activatePlan(env, "a@b.qa", "basic", "2020-01-01")).code, "invalid_until");
  assert.equal((await activatePlan(env, "a@b.qa", "basic", "soon")).code, "invalid_until");
  assert.equal((await activatePlan(env, "buyer.paid@factory.qa", "visitor")).member.plan, "visitor");
  // a plan whose period ended reads as visitor
  await env.DB.prepare("UPDATE members SET plan = 'basic', plan_until = ? WHERE email = 'buyer.paid@factory.qa'").bind(new Date(Date.now() - 1000).toISOString()).run();
  assert.equal((await ME(env, { token: s.token })).data.member.plan, "visitor");
});

test("authMember is importable for other modules (Bearer from the request)", async () => {
  const env = env0();
  const { token, member } = await signIn(env);
  const m = await authMember(req("/api/x", { token }), env);
  assert.equal(m.id, member.id); assert.equal(memberOut(m).email, member.email);
  assert.equal(await authMember(req("/api/x"), env), null);
  assert.equal(await authMember(req("/api/x", { token }), {}), null);
});

test("Pages routes call the handlers", async () => {
  const env = env0();
  const r = await authRoute({ request: req("/api/auth/health"), env });
  assert.equal((await r.json()).ok, true);
  const r2 = await meRoute({ request: req("/api/me"), env });
  assert.equal(r2.status, 401);
  assert.equal((await meRoute({ request: req("/api/me/other"), env })).status, 404);
});

test("helpers: emailKey, ipNet, safeEq", () => {
  assert.equal(emailKey("J.O.E+x@GoogleMail.com"), "joe@gmail.com");
  assert.equal(emailKey("a.b+c@x.qa"), "a.b@x.qa");
  assert.equal(ipNet("2001:db8:1:2:3:4:5:6"), "2001:db8:1:2::/64");
  assert.equal(ipNet("::ffff:198.51.100.4"), "198.51.100.4");
  assert.equal(safeEq("abc", "abc"), true); assert.equal(safeEq("abc", "abd"), false); assert.equal(safeEq("abc", "ab"), false);
});

test("no address, code or token in the logs", async () => {
  const lines = [], o = { log: console.log, warn: console.warn, error: console.error };
  console.log = console.warn = console.error = (...a) => lines.push(a.join(" "));
  try {
    const env = env0();
    const s = await signIn(env, "secret.person@factory.qa");
    rs.restore(); rs = mockResend({ status: 403 });
    await A(env, "/request", { method: "POST", body: { email: "secret.person@factory.qa" } });
    await A({ ...env, DB: { prepare() { throw new Error("boom secret.person@factory.qa"); } } }, "/verify", { method: "POST", body: { email: "secret.person@factory.qa", code: "123456" } });
    const all = lines.join("\n");
    assert.ok(/auth error Error boom <email>/.test(all), all);
    assert.ok(!all.includes("secret.person"));
    assert.ok(!all.includes(s.token));
  } finally { Object.assign(console, o); }
});

/* owner 2026-12-04 «مفيش حساب من غير دفع»: the directory's companies are data, not clients; an account opens only after payment */
const codeFor = () => rs.code();
async function tryVerify(env, email) {
  const r1 = await A(env, "/request", { method: "POST", body: { email, lang: "ar" } });
  assert.equal(r1.status, 200); assert.deepEqual(r1.data, { ok: true }); // the same answer for every address: no membership oracle
  return A(env, "/verify", { method: "POST", body: { email, code: codeFor() } });
}
test("no account without payment: an address that only sent a registration request cannot verify; the refusal comes after a correct code", async () => {
  const env = env0();
  await env.DB.prepare("INSERT INTO inquiries (email, kind) VALUES (?, 'signup')").bind("unpaid@factory.ae").run();
  const r = await tryVerify(env, "unpaid@factory.ae");
  assert.equal(r.status, 403); assert.equal(r.data.code, "not_registered"); assert.equal(r.data.register_url, "/register.html");
  assert.match(r.data.error, /ادفع/); assert.match(r.data.error, /after payment/);
  assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM members WHERE email = 'unpaid@factory.ae'").first("n"), 0); // no row, no session
  assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_sessions").first("n"), 0);
  // a stranger: the same /request answer, the same refusal at /verify
  const r2 = await tryVerify(env, "stranger@nowhere.ae");
  assert.equal(r2.status, 403); assert.equal(r2.data.code, "not_registered");
  // a wrong code still says only «wrong code» (membership is never revealed before a correct code)
  await A(env, "/request", { method: "POST", body: { email: "unpaid@factory.ae" } });
  const w = await A(env, "/verify", { method: "POST", body: { email: "unpaid@factory.ae", code: codeFor() === "000000" ? "111111" : "000000" } });
  assert.equal(w.status, 401); assert.equal(w.data.code, "invalid_code");
});
test("a paid member signs in with his plan; an expired paid member still signs in (to renew) with no plan rights", async () => {
  const env = env0();
  const until = new Date(Date.now() + 200 * 86400000).toISOString();
  assert.equal((await activatePlan(env, "paid@factory.ae", "premium", until)).ok, true);
  const a = await tryVerify(env, "paid@factory.ae");
  assert.equal(a.status, 200); assert.equal(a.data.member.plan, "premium"); assert.equal(a.data.member.role, "member");
  await env.DB.prepare("UPDATE members SET plan_until = ? WHERE email = 'paid@factory.ae'").bind(new Date(Date.now() - 86400000).toISOString()).run();
  const b = await tryVerify(env, "paid@factory.ae");
  assert.equal(b.status, 200); assert.equal(b.data.member.plan, "visitor"); assert.equal(b.data.member.plan_saved, "premium"); assert.ok(b.data.member.plan_until);
  assert.equal((await ME(env, { token: b.data.token })).status, 200);
});
test("staff (the admin mailboxes) sign in without a plan; an owner-added row without a plan does not; a paid session of somebody who loses the right ends", async () => {
  const env = env0({ ADMIN_EMAILS: "boss@platform.ae, team@platform.ae" });
  const s = await tryVerify(env, "team@platform.ae");
  assert.equal(s.status, 200);
  const d = await tryVerify(env0(), ADMIN_DEFAULT); // the default team mailbox
  assert.equal(d.status, 200);
  // a row the owner added from /admin with plan «visitor» (no payment): no sign-in
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS member_admin (member_id TEXT PRIMARY KEY, paused INTEGER NOT NULL DEFAULT 0, added_by TEXT NOT NULL DEFAULT '')").run();
  await env.DB.prepare("INSERT INTO members (id, email, created_at) VALUES ('uadd', 'added@factory.ae', '2026-01-01')").run();
  await env.DB.prepare("INSERT INTO member_admin (member_id, added_by) VALUES ('uadd', 'boss@platform.ae')").run();
  const n = await tryVerify(env, "added@factory.ae");
  assert.equal(n.status, 403); assert.equal(n.data.code, "not_registered");
  // the same row with a plan the owner set (audited in admin.js): signs in
  await activatePlan(env, "added@factory.ae", "basic", new Date(Date.now() + 86400000).toISOString());
  const y = await tryVerify(env, "added@factory.ae");
  assert.equal(y.status, 200); assert.equal(y.data.member.plan, "basic");
  // the plan ended by the owner («visitor»): the open session ends at the next request
  await activatePlan(env, "added@factory.ae", "visitor");
  assert.equal((await ME(env, { token: y.data.token })).status, 401);
});
