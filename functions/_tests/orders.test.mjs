// node --test functions/_tests/*.test.mjs — «الطلبيات» and the owner's /admin (owner 2026-11-29): a registered member quotes from his
// dashboard only, the buyer accepts on his signed tracking link, the purchase order reaches both, shipped → delivered → received → rated,
// one reminder, the owner's report block; refusals (wrong token, another member, contacts in a comment, twice); /admin refuses a
// non-admin and lets the owner add / edit / activate / pause members, every write in the audit. D1 = node:sqlite with every schema/*.sql.
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth, activatePlan } from "../_lib/auth.js";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { handleMail, handleMeRequests } from "../_lib/mail-api.js";
import { handleMeOrders, ordersRemind, ordersDayBlock, trackSig, _resetOrdersOn } from "../_lib/orders.js";
import { handleAdmin } from "../_lib/admin.js";
import { ownerReport, setOwnerIndex } from "../_lib/owner-report.js";
import { setIndex } from "../_lib/lookup.js";

setIndex({ factories: [], products: [], tenders: [], rfqs: [], projects: [], news: [], zones: [] });
setOwnerIndex({ factories: [], products: [], tenders: [], rfqs: [], projects: [], news: [] });
const YEAR = new Date(Date.now() + 365 * 864e5).toISOString();
function net() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_" + mail.length }), { status: 200 }); }
    throw new Error("unexpected fetch " + u);
  };
  return { mail, restore() { globalThis.fetch = real; }, to(a) { return mail.filter(m => m.to[0] === a); } };
}
const rq = (path, { method = "GET", token, ip = "203.0.113.7", body, headers = {} } = {}) => new Request(ORIGIN + path, { method,
  headers: { "CF-Connecting-IP": ip, ...(token ? { Authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
  body: body === undefined ? undefined : JSON.stringify(body) });
const J = async r => ({ status: r.status, j: await r.clone().json().catch(() => null), r });
async function member(env, email, plan, products, company) {
  await env.DB.prepare("INSERT INTO inquiries (id, ref, kind, name, company, email, email_key, municipality, plan, payload_json, created_at, updated_at) VALUES (?, ?, 'signup', 'أحمد', ?, ?, ?, 'DOH', ?, ?, ?, ?)")
    .bind("s" + Math.random().toString(36).slice(2, 10), "MQA-2026-9" + String(Math.floor(Math.random() * 1e5)).padStart(5, "0"), company, email, email, plan,
      JSON.stringify({ products, activity: products, municipality: "DOH", categories: ["steel"], company }), "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z").run();
  assert.equal((await activatePlan(env, email, plan, YEAR)).ok, true);
  await env.DB.prepare("UPDATE members SET company = ?, name = ? WHERE email = ?").bind(company, "أحمد علي", email).run();
}
async function signIn(env, n, email) {
  await handleAuth(rq("/api/auth/request", { method: "POST", body: { email, lang: "ar" } }), env);
  const code = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
  const v = await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email, code } }), env)).json();
  return v.token;
}
async function rfq(env, fields) {
  const bg = [];
  const r = await inquiries({ request: rq("/api/inquiries", { method: "POST", body: { kind: "rfq", lang: "ar", fields, idem: "idem-" + Math.random().toString(36).slice(2, 12) + "xxxxxxxx" } }), env, waitUntil: p => bg.push(p) });
  const j = await r.json(); await Promise.all(bg); return j;
}
const buyerCall = (env, path, opts) => inquiries({ request: rq(path, opts), env, waitUntil() {} }).then(J);
const BUYER = { name: "سالم المشتري", email: "buyer@buyer-co.ae", phone: "+974 50 123 4567", company: "شركة المشتري للتجارة", product: "مقاطع ألمنيوم للنوافذ", quantity: "500 قطعة", city: "دبي", sector: "المعادن", deadline: "خلال أسبوعين" };

test("the full order path: dashboard quote → buyer accepts → PO to both → shipped → delivered → received → rated → owner block", async () => {
  _resetOrdersOn();
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await member(env, "basic@alu-member.ae", "basic", "مقاطع ألمنيوم، نوافذ ألمنيوم", "مصنع الألمنيوم الأول");
    await member(env, "premium@alu-two.ae", "premium", "ألمنيوم", "شركة الألمنيوم الثانية");
    const { ref } = await rfq(env, BUYER);
    /* the buyer's receipt carries his signed tracking link */
    const t = await trackSig(env, ref);
    const receipt = n.to("buyer@buyer-co.ae")[0];
    assert.ok(receipt.text.includes(`track.html#${ref}&t=${t}`), "signed tracking link in the receipt");
    /* the factories' e-mails carry the dashboard link only (no buyer contact) */
    for (const m of n.to("basic@alu-member.ae")) { assert.match(m.text, /dashboard\.html#myrfq/); assert.doesNotMatch(m.text, /buyer@buyer-co|123 4567/); }
    /* two quotes from the dashboards */
    const ta = await signIn(env, n, "basic@alu-member.ae"), tb = await signIn(env, n, "premium@alu-two.ae");
    const list = await (await handleMeRequests(rq("/api/me/requests", { token: ta }), env)).json();
    assert.equal(list.requests[0].quotes_on, true);
    const bad = await handleMeRequests(rq("/api/me/requests/reply", { method: "POST", token: ta, body: { ref, message: "عرضنا كما يلي للتوريد", price: "سعر جيد" } }), env);
    assert.equal(bad.status, 400);
    const qa = await (await handleMeRequests(rq("/api/me/requests/reply", { method: "POST", token: ta, body: { ref, message: "عرضنا: توريد خلال أسبوعين شامل التوصيل", price: "45,000", currency: "QAR", lead_time: "14 يوماً" } }), env)).json();
    assert.ok(qa.quote_id);
    const qb = await (await handleMeRequests(rq("/api/me/requests/reply", { method: "POST", token: tb, body: { ref, message: "عرضنا الثاني للتوريد السريع", price: "47000", currency: "QAR" } }), env)).json();
    const toBuyer = n.to("buyer@buyer-co.ae").pop();
    assert.match(toBuyer.text, /47000 QAR/); assert.ok(toBuyer.text.includes(`&t=${t}`));
    /* the buyer's view needs the token */
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/orders`)).status, 404);
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/orders?t=${"x".repeat(32)}`)).status, 404);
    const v = await buyerCall(env, `/api/inquiries/${ref}/orders?t=${t}`);
    assert.equal(v.status, 200); assert.equal(v.j.quotes.length, 2); assert.equal(v.j.can_accept, true);
    assert.doesNotMatch(JSON.stringify(v.j), /basic@alu-member|premium@alu-two/);
    /* decline one (contacts refused), accept the other */
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/quotes/${qb.quote_id}/decline`, { method: "POST", body: { t, reason: "اتصل بي 0501234567" } })).status, 400);
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/quotes/${qb.quote_id}/decline`, { method: "POST", body: { t, reason: "السعر أعلى" } })).status, 200);
    assert.match(n.to("premium@alu-two.ae").pop().subject, /لم يقبل المشتري/);
    const acc = await buyerCall(env, `/api/inquiries/${ref}/quotes/${qa.quote_id}/accept`, { method: "POST", body: { t } });
    assert.equal(acc.status, 201); assert.equal(acc.j.order.po_no, "PO-" + ref); assert.equal(acc.j.buyer_notified, true); assert.equal(acc.j.supplier_notified, true);
    const poSup = n.to("basic@alu-member.ae").pop();
    assert.match(poSup.subject, /أمر شراء جديد/); assert.ok(poSup.attachments && /\.pdf$/.test(poSup.attachments[0].filename)); assert.doesNotMatch(poSup.text, /buyer@buyer-co|123 4567/);
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/quotes/${qa.quote_id}/accept`, { method: "POST", body: { t } })).j.already, true);
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/quotes/${qb.quote_id}/accept`, { method: "POST", body: { t } })).status, 409);
    /* the printable page and the PDF */
    const page = await inquiries({ request: rq("/api/inquiries/po?t=" + new URL(acc.j.order.url).searchParams.get("t")), env });
    assert.equal(page.status, 200); assert.match(await page.text(), /أمر شراء/);
    const pdf = await inquiries({ request: rq("/api/inquiries/po?format=pdf&t=" + new URL(acc.j.order.url).searchParams.get("t")), env });
    assert.equal(pdf.headers.get("Content-Type"), "application/pdf");
    assert.equal((await inquiries({ request: rq("/api/inquiries/po?t=aaaaaaaaaaaaaaaa.bbbbbbbbbbbbbbbbbbbbbbbb"), env })).status, 404);
    /* rating before receipt is refused; the other member cannot move this order */
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/rate`, { method: "POST", body: { t, supplier_stars: 5, platform_stars: 5 } })).status, 409);
    const po = acc.j.order.po_no;
    assert.equal((await J(await handleMeOrders(rq(`/api/me/orders/${po}/shipped`, { method: "POST", token: tb, body: {} }), env))).status, 404);
    assert.equal((await J(await handleMeOrders(rq(`/api/me/orders/${po}/shipped`, { method: "POST", body: {} }), env))).status, 401);
    assert.equal((await J(await handleMeOrders(rq(`/api/me/orders/${po}/shipped`, { method: "POST", token: ta, body: { note: "واتساب 0501234567" } }), env))).status, 400);
    assert.equal((await J(await handleMeOrders(rq(`/api/me/orders/${po}/shipped`, { method: "POST", token: ta, body: { note: "مع شركة الشحن غداً" } }), env))).j.ok, true);
    assert.match(n.to("buyer@buyer-co.ae").pop().subject, /في الطريق/);
    const mine = (await J(await handleMeOrders(rq("/api/me/orders", { token: ta }), env))).j;
    assert.equal(mine.as_supplier.length, 1); assert.equal(mine.as_supplier[0].status, "shipped");
    await handleMeOrders(rq(`/api/me/orders/${po}/delivered`, { method: "POST", token: ta, body: {} }), env);
    /* one reminder 3 days after «delivered», never twice */
    assert.equal((await ordersRemind(env, Date.now() + 2 * 864e5)).reminded, 0);
    assert.equal((await ordersRemind(env, Date.now() + 4 * 864e5)).reminded, 1);
    assert.equal((await ordersRemind(env, Date.now() + 5 * 864e5)).reminded, 0);
    /* received + rating (contacts in a comment refused), once */
    const rc = await buyerCall(env, `/api/inquiries/${ref}/received`, { method: "POST", body: { t } });
    assert.equal(rc.j.order.status, "received");
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/rate`, { method: "POST", body: { t, supplier_stars: 5, platform_stars: 4, platform_comment: "راسلني a@b.ae" } })).status, 400);
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/rate`, { method: "POST", body: { t, supplier_stars: 5, platform_stars: 4, supplier_comment: "ممتاز وفي الموعد" } })).status, 200);
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/rate`, { method: "POST", body: { t, supplier_stars: 1, platform_stars: 1 } })).j.already, true);
    const last = await buyerCall(env, `/api/inquiries/${ref}/orders?t=${t}`);
    assert.equal(last.j.order.rated, true); assert.equal(last.j.order.rating.platform_stars, 4);
    /* the owner's report block */
    const from = new Date(Date.now() - 864e5).toISOString(), to = new Date(Date.now() + 864e5).toISOString();
    const blk = await ordersDayBlock(env, from, to);
    assert.equal(blk.counts.issued, 1); assert.equal(blk.counts.received, 1); assert.equal(blk.counts.platform_avg, 4); assert.match(blk.text, /PO-MQA/);
    const rep = await ownerReport(env, ORIGIN, Date.now());
    assert.match(rep.text, /الطلبيات \/ Orders/);
    /* the /admin pipeline */
    const ta2 = await signIn(env, n, "info@madeinqatar.qa");
    const ord = (await J(await handleAdmin(rq("/api/me/admin/orders", { token: ta2 }), env))).j;
    assert.equal(ord.counts.rated, 1); assert.equal(ord.completed.length, 1); assert.equal(ord.ratings.platform.avg, 4);
    const ov = (await J(await handleAdmin(rq("/api/me/admin/overview", { token: ta2 }), env))).j;
    assert.equal(ov.orders.counts.rated, 1); assert.ok(ov.members.by_plan.basic >= 1);
    const csv = await handleAdmin(rq("/api/me/admin/orders.csv", { token: ta2 }), env);
    assert.match(await csv.text(), /PO-MQA/);
    const rqs = (await J(await handleAdmin(rq("/api/me/admin/requests", { token: ta2 }), env))).j;
    assert.equal(rqs.requests[0].ref, ref); assert.equal(rqs.requests[0].quotes, 2); assert.equal(rqs.requests[0].po.po_no, po);
  } finally { n.restore(); }
});

test("without the order tables: the buyer's endpoints answer 503 orders_off and a dashboard answer still reaches the buyer", async () => {
  _resetOrdersOn();
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    for (const t of ["rfq_quotes", "quote_decisions", "purchase_orders", "order_ratings"]) env.DB.db.exec(`DROP TABLE ${t}`);
    await member(env, "basic@alu-member.ae", "basic", "مقاطع ألمنيوم", "مصنع الألمنيوم الأول");
    const { ref } = await rfq(env, BUYER);
    const t = await trackSig(env, ref);
    assert.equal((await buyerCall(env, `/api/inquiries/${ref}/orders?t=${t}`)).j.code, "orders_off");
    const ta = await signIn(env, n, "basic@alu-member.ae");
    const r = await (await handleMeRequests(rq("/api/me/requests/reply", { method: "POST", token: ta, body: { ref, message: "عرضنا للتوريد خلال أسبوع", price: "1000" } }), env)).json();
    assert.equal(r.sent, true); assert.equal(r.quote_id, undefined);
  } finally { n.restore(); _resetOrdersOn(); }
});

test("/admin: refused without a session and for a non-admin; the owner adds, edits, activates and pauses a member, all audited", async () => {
  _resetOrdersOn();
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await member(env, "basic@alu-member.ae", "basic", "ألمنيوم", "مصنع الألمنيوم الأول");
    assert.equal((await J(await handleAdmin(rq("/api/me/admin/overview"), env))).status, 401);
    const tm = await signIn(env, n, "basic@alu-member.ae");
    const no = await J(await handleAdmin(rq("/api/me/admin/overview", { token: tm }), env));
    assert.equal(no.status, 403); assert.equal(no.j.code, "not_admin");
    assert.equal((await J(await handleAdmin(rq("/api/me/admin/members", { method: "POST", token: tm, body: { email: "x@y.ae", company: "x" } }), env))).status, 403);
    /* ADMIN_EMAILS replaces the default mailbox */
    const env2 = { ...env, ADMIN_EMAILS: "owner@platform.ae" };
    const ti = await signIn(env, n, "info@madeinqatar.qa");
    assert.ok([401, 403].includes((await J(await handleAdmin(rq("/api/me/admin/whoami", { token: ti }), env2))).status));
    assert.equal((await J(await handleAdmin(rq("/api/me/admin/whoami", { token: ti }), env))).j.admin, true);
    /* add: validation, then the member, then he signs in with the code */
    assert.equal((await J(await handleAdmin(rq("/api/me/admin/members", { method: "POST", token: ti, body: { email: "bad", company: "x" } }), env))).status, 400);
    assert.equal((await J(await handleAdmin(rq("/api/me/admin/members", { method: "POST", token: ti, body: { email: "basic@alu-member.ae", company: "x" } }), env))).status, 409);
    assert.equal((await J(await handleAdmin(rq("/api/me/admin/members", { method: "POST", token: ti, headers: { Origin: "https://evil.example" }, body: { email: "new@factory.ae", company: "x" } }), env))).status, 403);
    const until = new Date(Date.now() + 200 * 864e5).toISOString().slice(0, 10);
    /* a plan by hand needs its reason (the receipt / invoice number or the management's decision) */
    const nr = await J(await handleAdmin(rq("/api/me/admin/members", { method: "POST", token: ti, body: { email: "New@Factory.ae", company: "مصنع جديد", plan: "premium", until } }), env));
    assert.equal(nr.status, 400); assert.equal(nr.j.code, "reason_required");
    const add = await J(await handleAdmin(rq("/api/me/admin/members", { method: "POST", token: ti, body: { email: "New@Factory.ae", company: "مصنع جديد", phone: "+974 4 222 3333", sector: "البلاستيك", region: "RAY", products: "أنابيب PVC", profile_url: "/company.html#12", plan: "premium", until, reason: "إيصال تحويل TR-778" } }), env));
    assert.equal(add.status, 201); assert.equal(add.j.member.plan, "premium"); assert.equal(add.j.member.region, "RAY"); assert.equal(add.j.member.added_by, "info@madeinqatar.qa");
    const tn = await signIn(env, n, "new@factory.ae"); assert.ok(tn, "the added member signs in with the code");
    const id = add.j.member.id;
    /* edit + plan by hand + pause */
    assert.equal((await J(await handleAdmin(rq(`/api/me/admin/members/${id}`, { method: "POST", token: ti, body: { phone: "abc" } }), env))).status, 400);
    const ed = await J(await handleAdmin(rq(`/api/me/admin/members/${id}`, { method: "POST", token: ti, body: { company: "مصنع جديد للبلاستيك", region: "WAK" } }), env));
    assert.equal(ed.j.member.company, "مصنع جديد للبلاستيك");
    assert.equal((await J(await handleAdmin(rq(`/api/me/admin/members/${id}/plan`, { method: "POST", token: ti, body: { plan: "strategic", until: "2020-01-01" } }), env))).status, 400);
    assert.equal((await J(await handleAdmin(rq(`/api/me/admin/members/${id}/plan`, { method: "POST", token: ti, body: { plan: "strategic", until } }), env))).j.code, "reason_required");
    const pl = await J(await handleAdmin(rq(`/api/me/admin/members/${id}/plan`, { method: "POST", token: ti, body: { plan: "strategic", until, reason: "قرار الإدارة: ترقية" } }), env));
    assert.equal(pl.j.member.plan, "strategic");
    const pa = env.DB.rows("SELECT * FROM pay_audit WHERE action = 'manual_activate'");
    assert.ok(pa.length >= 2); assert.ok(pa.some(r => /TR-778/.test(r.detail))); assert.ok(pa.some(r => /ترقية/.test(r.detail)));
    const pz = await J(await handleAdmin(rq(`/api/me/admin/members/${id}/pause`, { method: "POST", token: ti, body: { paused: true } }), env));
    assert.equal(pz.j.member.state, "paused");
    /* his open session ends at once, and no new code */
    const { handleMe } = await import("../_lib/auth.js");
    assert.equal((await handleMe(rq("/api/me", { token: tn }), env)).status, 401);
    /* /request answers the same for every address (no oracle); /verify refuses the paused member after a correct code */
    assert.equal((await handleAuth(rq("/api/auth/request", { method: "POST", body: { email: "new@factory.ae", lang: "ar" } }), env)).status, 200);
    const pc = (/\b(\d{6})\b/.exec(n.mail[n.mail.length - 1].text) || [])[1];
    const pv = await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email: "new@factory.ae", code: pc } }), env);
    assert.equal(pv.status, 403); assert.equal((await pv.json()).code, "paused");
    await handleAdmin(rq(`/api/me/admin/members/${id}/pause`, { method: "POST", token: ti, body: { paused: false } }), env);
    const au = (await J(await handleAdmin(rq("/api/me/admin/audit", { token: ti }), env))).j;
    assert.deepEqual(au.rows.map(r => r.action).reverse(), ["member_add", "member_edit", "member_plan", "member_pause", "member_resume"]);
    assert.match(au.rows.find(r => r.action === "member_edit").before_json, /مصنع جديد/);
    const ms = (await J(await handleAdmin(rq("/api/me/admin/members?q=factory", { token: ti }), env))).j;
    assert.equal(ms.members.length, 1); assert.equal(ms.members[0].state, "active");
    assert.equal((await J(await handleAdmin(rq("/api/me/admin/invoices", { token: ti }), env))).j.ok, true);
    assert.equal((await J(await handleAdmin(rq("/api/me/admin/directory", { token: ti }), env))).j.ok, true);
  } finally { n.restore(); }
});

test("a member who has not filled his account yet quotes under the company he registered with, never as «عضو مسجّل»", async () => {
  _resetOrdersOn();
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), n = net();
  try {
    await member(env, "new@alu-new.ae", "basic", "مقاطع ألمنيوم، نوافذ ألمنيوم", "مصنع الألمنيوم الجديد");
    /* as a paid registration leaves the account (activatePlan sets the plan only) */
    await env.DB.prepare("UPDATE members SET company = '', name = '' WHERE email = ?").bind("new@alu-new.ae").run();
    const { ref } = await rfq(env, BUYER);
    const tok = await signIn(env, n, "new@alu-new.ae");
    const q = await (await handleMeRequests(rq("/api/me/requests/reply", { method: "POST", token: tok, body: { ref, message: "عرضنا: توريد خلال أسبوعين شامل التوصيل", price: "45,000", currency: "QAR" } }), env)).json();
    assert.ok(q.quote_id);
    assert.equal(await env.DB.prepare("SELECT supplier_name FROM rfq_quotes WHERE id = ?").bind(q.quote_id).first("supplier_name"), "مصنع الألمنيوم الجديد");
    const t = await trackSig(env, ref), v = await buyerCall(env, `/api/inquiries/${ref}/orders?t=${t}`);
    assert.equal(v.j.quotes[0].from, "مصنع الألمنيوم الجديد");
    /* an account with its own company keeps it */
    await env.DB.prepare("UPDATE members SET company = 'اسم الحساب' WHERE email = ?").bind("new@alu-new.ae").run();
    const tok2 = await signIn(env, n, "new@alu-new.ae");
    const q2 = await (await handleMeRequests(rq("/api/me/requests/reply", { method: "POST", token: tok2, body: { ref, message: "عرض معدّل: توريد خلال عشرة أيام", price: "44,000", currency: "QAR" } }), env)).json();
    assert.equal(await env.DB.prepare("SELECT supplier_name FROM rfq_quotes WHERE id = ?").bind(q2.quote_id).first("supplier_name"), "اسم الحساب");
  } finally { n.restore(); }
});
