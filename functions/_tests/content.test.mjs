// node --test functions/_tests/*.test.mjs — «تعديل الموقع» (owner 2026-11-29): the owner's site edits from /admin: a draft, «نشر», «تراجع»,
// validation of public text (no personal contacts; a company's official mailbox only on its own domain), the compiled /api/overlay, the
// browser applier (data/mig-overlay.js, ES5, run here in a vm), the build's bake (tools/overlay_bake.py), the admin's sliding sign-in.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync, mkdtempSync, writeFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth } from "../_lib/auth.js";
import { handleAdmin } from "../_lib/admin.js";
import { onRequest as overlay } from "../api/overlay.js";
import { SETTINGS } from "../_lib/content.js";

function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => { if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); } throw new Error("unexpected fetch " + u); };
  return { mail, restore() { globalThis.fetch = real; } };
}
const rq = (path, { method = "GET", token, body } = {}) => new Request(ORIGIN + path, { method, headers: { "CF-Connecting-IP": "203.0.113.7", ...(token ? { Authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
const A = async (env, path, opts) => { const r = await handleAdmin(rq(path, opts), env); return { status: r.status, j: await r.json() }; };
const ADMIN = SETTINGS.find(s => s[0] === "email")[4];
async function signIn(env, n, email) {
  await handleAuth(rq("/api/auth/request", { method: "POST", body: { email, lang: "ar" } }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  return (await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email, code } }), env)).json()).token;
}
const OVL = async env => { const r = await overlay({ request: rq("/api/overlay"), env }); const t = await r.text(); assert.match(t, /^window\.MIGOVL_DATA=\{/); return JSON.parse(t.slice("window.MIGOVL_DATA=".length).trim().replace(/;$/, "")); };

test("site edits: draft → publish → revert, validated, audited, compiled into /api/overlay; the applier and the bake give the same data", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    const t = await signIn(env, n, ADMIN);
    const phone = SETTINGS.find(s => s[0] === "phone")[4];
    /* refusals */
    assert.equal((await A(env, "/api/me/admin/content", { method: "POST", token: t, body: { coll: "setting", key: "phone", data: { value: "abc" } } })).status, 400);
    assert.equal((await A(env, "/api/me/admin/content", { method: "POST", token: t, body: { coll: "company", op: "add", data: { name_ar: "شركة", sector_ar: "اتصل 0501234567", region: SETTINGS && "" } } })).status, 400);
    const badMail = await A(env, "/api/me/admin/content", { method: "POST", token: t, body: { coll: "company", op: "set", key: "x:some-co", data: { official_email: "ahmed@gmail.com", website: "some-co.com" } } });
    assert.equal(badMail.j.code, "invalid_official_email");
    assert.equal((await A(env, "/api/me/admin/content", { method: "POST", token: t, body: { coll: "news", op: "add", data: { title_ar: "خبر", summary_ar: "ملخص", date: "2026-11-29", source_name: "وام", url: "http://x.com/a" } } })).status, 400);
    /* drafts are not live until published */
    const s1 = await A(env, "/api/me/admin/content", { method: "POST", token: t, body: { coll: "setting", key: "phone", data: { value: "+000 4 111 2222" } } });
    assert.equal(s1.status, 201); assert.equal(s1.j.edit.status, "draft");
    assert.equal((await OVL(env)).settings.phone, undefined);
    await A(env, `/api/me/admin/content/${s1.j.edit.id}/publish`, { method: "POST", token: t, body: {} });
    const regions = (await A(env, "/api/me/admin/content/schema", { token: t })).j.regions.map(r => r.code);
    const e1 = await A(env, "/api/me/admin/content", { method: "POST", token: t, body: { coll: "company", op: "set", key: "x:co-one", data: { name_ar: "الشركة الأولى المعدلة", name_en: "First Co Edited", official_email: "info@co-one.com", website: "co-one.com" } } });
    const e2 = await A(env, "/api/me/admin/content", { method: "POST", token: t, body: { coll: "company", op: "hide", key: "x:co-two" } });
    const e3 = await A(env, "/api/me/admin/content", { method: "POST", token: t, body: { coll: "company", op: "add", data: { name_ar: "شركة جديدة", sector_ar: "البلاستيك", region: regions[0], products: "أنابيب، وصلات" } } });
    const e4 = await A(env, "/api/me/admin/content", { method: "POST", token: t, body: { coll: "product", op: "hide", key: "https://p.example/prod-2/" } });
    for (const e of [e1, e2, e3, e4]) { assert.equal(e.status, 201, JSON.stringify(e.j)); assert.equal((await A(env, `/api/me/admin/content/${e.j.edit.id}/publish`, { method: "POST", token: t, body: {} })).status, 200); }
    assert.equal((await A(env, `/api/me/admin/content/${e1.j.edit.id}/publish`, { method: "POST", token: t, body: {} })).status, 409);
    let o = await OVL(env);
    assert.equal(o.settings.phone.value, "+000 4 111 2222"); assert.equal(o.seeds.phone, phone);
    assert.deepEqual(o.t.MIGFAC.hide, ["co-two"]); assert.equal(o.t.MIGFAC.set["co-one"].name_ar, "الشركة الأولى المعدلة"); assert.equal(o.t.MIGFAC.add.length, 1);
    assert.equal(o.tr["الشركة الأولى المعدلة"], "First Co Edited");
    /* the browser applier (ES5) in a vm: the data files' assignments are patched as they run */
    const box = { console };
    box.window = box; vm.createContext(box);
    vm.runInContext(readFileSync(new URL("../../data/mig-overlay.js", import.meta.url), "utf8"), box);
    vm.runInContext("window.MIGOVL_DATA=" + JSON.stringify(o) + ";", box);
    vm.runInContext('window.MIGFAC=[{"slug":"co-one","name_ar":"الأولى"},{"slug":"co-two","name_ar":"الثانية"}]; window.MIGOLDP=[["p1","",""," ",0,"https://p.example/prod-1/"],["p2","","",0,0,"https://p.example/prod-2/"]];', box);
    const fac = vm.runInContext("JSON.stringify(window.MIGFAC)", box), prod = vm.runInContext("window.MIGOLDP.length + ':' + (1 in window.MIGOLDP)", box);
    assert.match(fac, /الشركة الأولى المعدلة/); assert.doesNotMatch(fac, /الثانية/); assert.match(fac, /شركة جديدة/); assert.equal(prod, "2:false");
    /* the bake (python) on copies of the same data */
    const d = mkdtempSync(join(tmpdir(), "ovl-"));
    writeFileSync(join(d, "factories.js"), '/* c */\nwindow.MIGFAC=[{"slug":"co-one","name_ar":"الأولى"},{"slug":"co-two","name_ar":"الثانية"}];\n');
    writeFileSync(join(d, "oldprod.js"), '/* c */\nwindow.MIGOLDP=[["p1","","",0,0,"https://p.example/prod-1/"],["p2","","",0,0,"https://p.example/prod-2/"]];\nwindow.MIGOLDP_TO={};\n');
    writeFileSync(join(d, "i18n-en.js"), '/* dict */\nwindow.I18N_EN={"قائم":"Existing"};\n');
    writeFileSync(join(d, "o.json"), JSON.stringify(o));
    const tool = new URL("../../tools/overlay_bake.py", import.meta.url).pathname;
    execFileSync("python3", ["-I", tool, "data", join(d, "o.json"), d]);
    const bf = readFileSync(join(d, "factories.js"), "utf8"), bp = readFileSync(join(d, "oldprod.js"), "utf8"), bi = readFileSync(join(d, "i18n-en.js"), "utf8");
    assert.match(bf, /الشركة الأولى المعدلة/); assert.doesNotMatch(bf, /الثانية/); assert.match(bf, /شركة جديدة/);
    assert.match(bp, /prod-2/, "a row addressed by its index stays in the file (the browser hides it)"); assert.match(bp, /MIGOLDP_TO/);
    assert.match(bi, /First Co Edited/); assert.match(bi, /"قائم":"Existing"/);
    writeFileSync(join(d, "p.html"), `<a href="tel:+${phone.replace(/\D/g, "").replace(/^00/, "")}">${phone}</a>`);
    execFileSync("python3", ["-I", tool, "html", join(d, "o.json"), d]);
    assert.match(readFileSync(join(d, "p.html"), "utf8"), /\+000 4 111 2222/);
    /* revert: the company is back as built */
    await A(env, `/api/me/admin/content/${e2.j.edit.id}/revert`, { method: "POST", token: t, body: {} });
    o = await OVL(env);
    assert.deepEqual(o.t.MIGFAC.hide, []);
    const au = (await A(env, "/api/me/admin/audit", { token: t })).j.rows.map(r => r.action);
    assert.ok(au.includes("content_draft") && au.includes("content_publish") && au.includes("content_revert"));
    const ls = (await A(env, "/api/me/admin/content", { token: t })).j;
    assert.equal(ls.edits.length, 5); assert.equal(ls.live.settings.phone.value, "+000 4 111 2222");
  } finally { n.restore(); }
});

test("the overlay without the table is an empty, valid script; the admin's sign-in slides (a fresh 30-day key under 20 days)", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    env.DB.db.exec("DROP TABLE site_edits");
    const o = await OVL(env); assert.deepEqual(o.t, {}); assert.equal(o.v, 0);
    const t = await signIn(env, n, ADMIN);
    assert.equal((await A(env, "/api/me/admin/whoami", { token: t })).j.token, undefined);
    env.DB.db.exec(`UPDATE auth_sessions SET expires_at = '${new Date(Date.now() + 10 * 864e5).toISOString()}'`);
    const w = (await A(env, "/api/me/admin/whoami", { token: t })).j;
    assert.ok(w.token && w.token !== t); assert.ok(Date.parse(w.expires_at) > Date.now() + 29 * 864e5);
    assert.equal((await A(env, "/api/me/admin/whoami", { token: w.token })).j.admin, true);
    assert.equal((await A(env, "/api/me/admin/content", { method: "POST", token: w.token, body: { coll: "setting", key: "phone", data: { value: "+000 1 222 3333" } } })).j.code, "content_off");
  } finally { n.restore(); }
});
