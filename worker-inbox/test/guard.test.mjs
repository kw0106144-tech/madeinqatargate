// cd worker-inbox && npm ci && npm test — owner 2026-12-03 («فحص لل spam او ال hack»): what only the e-mail Worker sees (the attachments'
// BYTES, the HTML's links) is judged here and handed to the site as the entry «x-mig-guard»; the site then gives no automatic answer and
// tells the team. fetch is mocked: no real e-mail and no real request leaves.
import { test } from "node:test";
import assert from "node:assert/strict";
import { store, guardOf } from "../src/index.js";
import { D1 } from "../../functions/_tests/pay-helpers.mjs";
import { inboxRun, P } from "../../functions/_lib/inbox-auto.js";

/* an empty directory index where the platform has one (lookup.js); the others read their directory elsewhere */
try { const L = await import("../../functions/_lib/lookup.js"); if (typeof L.setIndex === "function") L.setIndex({ factories: [], products: [], tenders: [], rfqs: [], projects: [], news: [], zones: [] }); } catch (e) { /* no index module */ }
const OWN = P.own[0], INBOX = "inbox@reply." + OWN;
const b64 = s => Buffer.from(s, "latin1").toString("base64");
function raw({ from, subject, text = "", html = "", attach = null, id }) {
  const head = [`From: ${from}`, `To: info@${OWN}`, `Subject: ${subject}`, `Message-ID: <${id}@sender.example>`, "MIME-Version: 1.0", 'Content-Type: multipart/mixed; boundary="BND"', ""];
  const parts = ["--BND", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", Buffer.from(text, "utf8").toString("base64")];
  if (html) parts.push("--BND", "Content-Type: text/html; charset=utf-8", "Content-Transfer-Encoding: base64", "", Buffer.from(html, "utf8").toString("base64"));
  if (attach) parts.push("--BND", `Content-Type: ${attach.type}; name="${attach.name}"`, `Content-Disposition: attachment; filename="${attach.name}"`, "Content-Transfer-Encoding: base64", "", b64(attach.bytes));
  return [...head, ...parts, "--BND--", ""].join("\r\n");
}
function fakeEmail(o) {
  const bytes = new TextEncoder().encode(raw(o));
  return { from: "fwd@mailserver.example", to: INBOX, rawSize: bytes.length, headers: new Headers(), raw: new ReadableStream({ start(c) { c.enqueue(bytes); c.close(); } }), setReject() {} };
}
const EXE = "MZ" + "\0".repeat(58) + "\x80\0\0\0" + "\0".repeat(64) + "PE\0\0" + "\0".repeat(64);

test("a program behind «receipt.pdf» → «x-mig-guard: dangerous_attachment» in the row → no answer, the team's alert only", async () => {
  const env = { DB: new D1(), RESEND_API_KEY: "re_test_dummy" }, mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => { if (String(u) === "https://api.resend.com/emails") { mail.push(JSON.parse(init.body)); return new Response('{"id":"re_1"}', { status: 200 }); } throw new Error("unexpected fetch " + u); };
  try {
    const s = await store(fakeEmail({ from: "Ali <ali@factory.example>", subject: "Payment", text: "Please see the receipt.", attach: { name: "receipt.pdf", type: "application/pdf", bytes: EXE }, id: "g1" }), env);
    assert.equal(s.stored, true);
    const row = env.DB.rows("SELECT * FROM inbox_queue")[0];
    assert.ok(JSON.parse(row.headers).some(h => h[0] === "x-mig-guard" && h[1] === "dangerous_attachment"), row.headers);
    assert.ok(!row.body.includes("MZ") && !row.attachments.includes("MZ"), "never the bytes");
    await inboxRun(env, Date.now());
    const done = env.DB.rows("SELECT status, reason FROM inbox_queue")[0];
    assert.deepEqual([done.status, done.reason], ["skipped", "suspicious_attachment"]);
    assert.equal(mail.length, 1); assert.match(mail[0].subject, /^⚠️ رسالة مشبوهة/); assert.match(mail[0].to[0], /^info@/); assert.ok(!mail[0].attachments);
  } finally { globalThis.fetch = real; }
});

test("guardOf: a link whose text shows the platform and goes elsewhere, a shortener behind «click here», an encrypted archive; a clean message → nothing", () => {
  assert.equal(guardOf({ html: `<p>Sign in at <a href="https://login.evil.example/">https://${OWN}/login</a></p>` }), "href_mismatch");
  assert.equal(guardOf({ html: '<a href="https://bit.ly/x1">click here</a>' }), "risky_link");
  assert.equal(guardOf({ attachments: [{ filename: "docs.zip", mimeType: "application/zip", content: new Uint8Array(Buffer.from("PK\x03\x04\x14\x00\x01\x00\x08\x00" + "\0".repeat(30), "latin1")) }] }), "encrypted_archive");
  assert.equal(guardOf({ html: `<p>See <a href="https://${OWN}/factories.html">our directory</a></p>`, attachments: [{ filename: "catalog.pdf", mimeType: "application/pdf", content: new Uint8Array(Buffer.from("%PDF-1.4\n%%EOF", "latin1")) }] }), "");
  assert.equal(guardOf(null), "");
});
