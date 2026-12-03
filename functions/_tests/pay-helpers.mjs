// Test helpers of the inquiries / payment tests: a D1-compatible adapter over node:sqlite running every schema/*.sql (twice: the
// files must be idempotent), requests, and a mocked N-Genius (the network is never used).
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

const DIR = new URL("../../schema/", import.meta.url);
const SCHEMA = readdirSync(DIR).filter(f => f.endsWith(".sql")).sort().map(f => readFileSync(new URL(f, DIR), "utf8")).join("\n");
const plain = r => (r ? { ...r } : null);
class Stmt {
  constructor(db, sql, args = []) { this.db = db; this.sql = sql; this.args = args; }
  bind(...args) { return new Stmt(this.db, this.sql, args); }
  async first(col) { const r = plain(this.db.prepare(this.sql).get(...this.args)); return r && col ? r[col] : r; }
  async all() { return { success: true, results: this.db.prepare(this.sql).all(...this.args).map(plain), meta: {} }; }
  async run() { const r = this.db.prepare(this.sql).run(...this.args); return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; }
  _runSync() { return this.db.prepare(this.sql).run(...this.args); }
}
export class D1 {
  constructor({ schema = true } = {}) { this.db = new DatabaseSync(":memory:"); if (schema) { this.db.exec(SCHEMA); this.db.exec(SCHEMA); } }
  prepare(sql) { return new Stmt(this.db, sql); }
  async batch(stmts) { this.db.exec("BEGIN"); try { const out = stmts.map(s => s._runSync()); this.db.exec("COMMIT"); return out.map(() => ({ success: true })); } catch (e) { this.db.exec("ROLLBACK"); throw e; } }
  rows(sql, ...a) { return this.db.prepare(sql).all(...a).map(plain); }
}
export const ORIGIN = "https://madeinqatargate.pages.dev";
export const OUTLET = "11111111-2222-4333-8444-555555555555";
export const envOf = (over = {}) => ({ DB: new D1(), AUTH_SECRET: "test-secret-not-real-0123456789", RELAY_EMAIL: "1", ...over });
export const payEnv = (over = {}) => envOf({ NGENIUS_API_KEY: "dGVzdC1rZXktbm90LXJlYWwtMDAwMA==", NGENIUS_OUTLET_REF: OUTLET, ...over });
export function req(path, { method = "GET", body, headers = {}, ip = "203.0.113.7" } = {}) {
  const h = { "CF-Connecting-IP": ip, ...headers };
  if (body !== undefined) h["Content-Type"] = "application/json";
  return new Request(ORIGIN + path, { method, headers: h, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
}
export async function call(onRequest, env, path, opts) {
  const res = await onRequest({ request: req(path, opts), env });
  let data = null; try { data = await res.clone().json(); } catch (e) { /* not JSON */ }
  return { status: res.status, data, headers: res.headers, res };
}
export function signupBody(over = {}, fields = {}) {
  return { kind: "signup", plan: "basic", lang: "ar", idem: "idem-" + Math.random().toString(36).slice(2, 14) + "xxxxxxxx",
    fields: { company: "مصنع الاختبار للصناعات", manager: "أحمد علي", tel: "+974 4412 3456", pob: "12345", municipality: "DOH", address: "شارع 24، المنطقة الصناعية",
      licence_no: "CN-1234567", industrial_licence: "", trn: "100123456700003", website: "www.example.qa", email: "Info@Example.qa", activity: "تصنيع أنابيب PVC",
      products: "أنابيب\nوصلات", categories: ["plastic"], officer_name: "سارة", officer_mobile: "+974 5512 3456", officer_email: "sara@example.qa", terms: true, signed: true, docs: ["cr", "vat", "logo"], ...fields }, ...over };
}

/* fetch → a fake N-Genius: token, order create, order get. orders[ref] = {state, amount, currency, merchant} */
export function mockNgenius({ state = "STARTED", tokenFail = false, orderStatus = 201, href } = {}) {
  const calls = [], orders = {}, real = globalThis.fetch;
  let n = 0;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url)); calls.push({ url: String(url), method: init.method || "GET", headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : null });
    if (!/ngenius-payments\.com$/.test(u.hostname)) throw new Error("unexpected fetch " + url);
    const J = (s, o) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
    if (u.pathname === "/identity/auth/access-token") return tokenFail ? J(401, { errors: [{ errorCode: "invalidCredentials" }] }) : J(200, { access_token: "tok-" + (++n), expires_in: 300 });
    const m = /^\/transactions\/outlets\/([^/]+)\/orders(?:\/([^/]+))?$/.exec(u.pathname);
    if (!m) return J(404, {});
    if (init.method === "POST") {
      if (orderStatus !== 201) return J(orderStatus, { errors: [{ errorCode: "processingError" }] });
      const b = JSON.parse(init.body), ref = "ord-" + String(Object.keys(orders).length + 1).padStart(4, "0") + "-aaaa-bbbb";
      orders[ref] = { state, amount: b.amount.value, currency: b.amount.currencyCode, merchant: b.merchantOrderReference, body: b };
      return J(201, { reference: ref, _links: { payment: { href: href || `https://paypage.sandbox.ngenius-payments.com/?code=${ref}` } }, _embedded: { payment: [{ state: "STARTED" }] } });
    }
    const o = orders[m[2]]; if (!o) return J(404, {});
    return J(200, { reference: m[2], merchantOrderReference: o.merchant, amount: { currencyCode: o.currency, value: o.amount }, _embedded: { payment: [{ _id: "urn:payment:" + m[2], state: o.state }] } });
  };
  return { calls, orders, restore() { globalThis.fetch = real; } };
}
