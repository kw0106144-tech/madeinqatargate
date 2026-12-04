/* «مكتب المناقصات» (Tender Desk, tenders.elhousenigroup.com) — owner 2026-12-04: «داش بورد … لرفع المناقصات او التعديل علي المناقصات الي
   موجوده علي المنصات … زر … طلب مناقصه محدده … كلهم مع «صنع في» الست». Called only by functions/api/rfqhub.js after its X-Hub-Key check.
   The tenders of this site are the teasers of data/oldtend.js (window.MIGTEND); the Desk changes them through the SAME site edits as /admin
   «تعديلات الموقع» (functions/_lib/content.js: saveDraft → setStatus published, live at once through /api/overlay, in the generated pages
   from the next deploy), every write in admin_audit with the actor «desk:<mailbox>». Nothing is deleted from the data files.
   The «طلب مناقصة محددة» requests are the contact requests whose subject starts with REQ_PREFIX (tender-request.html, treq.part.py).
     tmeta · tlist {q, f, region, sector, page, per} · tget {ref} · tsave {ref, f} · thide {refs, hide} · trevert {ref} · treqs */
import { saveDraft, setStatus, compileOverlay, contentOn, TSTATUS } from "./content.js";
import { EMIRATES } from "./inquiries.js";
import { EM } from "./rfq-route.js";
import { audit } from "./admin.js";

export const REQ_PREFIX = "طلب مناقصة محددة";
const s = (v, max) => String(v == null ? "" : v).slice(0, max || 500).trim();
const jp = (x, d) => { try { return JSON.parse(x || "") || d; } catch (e) { return d; } };
const today = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);

let CACHE = null;
async function tenders(env, origin) {
  if (CACHE && Date.now() - CACHE.at < 300e3) return CACHE.rows;
  const req = new Request(new URL("/data/oldtend.js", origin).toString());
  const r = env.ASSETS && typeof env.ASSETS.fetch === "function" ? await env.ASSETS.fetch(req) : await fetch(req);
  const t = await r.text(), i = t.indexOf("window.MIGTEND=");
  let rows = [];
  if (i >= 0) {   /* the array literal: brackets counted outside strings (more statements may follow it) */
    let d = 0, q = false, k = i + 15;
    for (; k < t.length; k++) { const c = t[k]; if (q) { if (c === "\\") k++; else if (c === '"') q = false; continue; } if (c === '"') q = true; else if (c === "[") d++; else if (c === "]" && --d === 0) break; }
    rows = JSON.parse(t.slice(i + 15, k + 1));
  }
  CACHE = { at: Date.now(), rows };
  return rows;
}
async function liveEdits(env) {
  if (!(await contentOn(env))) return [];
  return (await env.DB.prepare("SELECT * FROM site_edits WHERE coll = 'tender' AND status = 'published' ORDER BY id").all()).results || [];
}
/* the data as the visitors see it: the file + the published edits (the same compile as /api/overlay) */
async function view(env, origin) {
  const base = await tenders(env, origin), ov = (await compileOverlay(env)).t.MIGTEND || { set: {}, hide: [], add: [] };
  const edits = await liveEdits(env), edited = new Set(edits.filter(e => e.op === "set").map(e => e.item_key));
  const hidden = new Set(ov.hide || []), out = [];
  for (const r of base) {
    if (!Array.isArray(r)) continue;
    const row = r.slice(), set = ov.set[String(r[0])];
    if (set) for (const [k, v] of Object.entries(set)) row[+k] = v;
    out.push({ row, manual: false, edited: edited.has(String(r[0])), hidden: hidden.has(String(r[0])) });
  }
  for (const a of ov.add || []) out.push({ row: a, manual: true, edited: false, hidden: false });
  return out;
}
const isOpen = row => !!row[9] && row[9] >= today() && row[2] !== "ملغاة" && row[2] !== "مغلقة";
const regions = () => EMIRATES.filter(c => EM[c]).map(c => ({ id: c, ar: EM[c][0], en: EM[c][1] }));
const regionOf = row => row[10] || (regions().find(x => x.ar === row[5]) || {}).id || "";

export async function tenderAction(action, b, env, origin, user) {
  const actor = "desk:" + s(user, 80).replace(/[^\w.@-]/g, "");
  if (action === "treqs") {
    const r = await env.DB.prepare("SELECT ref, status, name, company, email, phone, subject, message, lang, created_at FROM inquiries WHERE kind = 'contact' AND subject LIKE ? ORDER BY created_at DESC LIMIT 300").bind(REQ_PREFIX + "%").all();
    return { ok: true, reqs: (r.results || []).map(x => ({ id: x.ref, at: x.created_at, lang: x.lang, status: x.status, name: x.name, company: x.company, email: x.email, phone: x.phone, subject: x.subject, message: x.message })) };
  }
  if (!(await contentOn(env))) return { ok: false, error: "content_off" };
  if (action === "tmeta") {
    const secs = [...new Set((await tenders(env, origin)).map(r => Array.isArray(r) ? r[6] : "").filter(Boolean))].sort();
    return { ok: true, regions: regions(), sectors: secs.map(x => ({ id: x, ar: x })), statuses: TSTATUS.map(x => ({ id: x, ar: x })), types: [{ id: "مناقصة", ar: "مناقصة" }], today: today() };
  }
  if (action === "tlist") {
    const all = await view(env, origin), q = s(b.q, 120).toLowerCase(), f = s(b.f, 10) || "open", reg = s(b.region, 5), sec = s(b.sector, 120);
    const per = Math.min(100, Math.max(10, +b.per || 50)), page = Math.max(1, +b.page || 1);
    const counts = { open: 0, closed: 0, manual: 0, edited: 0, hidden: 0, all: all.length };
    for (const x of all) { if (x.hidden) counts.hidden++; else if (isOpen(x.row)) counts.open++; else counts.closed++; if (x.manual) counts.manual++; if (x.edited) counts.edited++; }
    let rows = all.filter(x => f === "all" ? true : f === "hidden" ? x.hidden : f === "manual" ? x.manual : f === "edited" ? x.edited : !x.hidden && (f === "open" ? isOpen(x.row) : !isOpen(x.row)));
    if (reg) rows = rows.filter(x => regionOf(x.row) === reg);
    if (sec) rows = rows.filter(x => x.row[6] === sec);
    if (q) rows = rows.filter(x => [x.row[0], x.row[3], x.row[4]].join(" ").toLowerCase().includes(q));
    rows.sort((a, c) => String(c.row[9] || "").localeCompare(String(a.row[9] || "")));
    return { ok: true, total: rows.length, page, per, counts, rows: rows.slice((page - 1) * per, page * per).map(x => ({ ref: String(x.row[0]), region: regionOf(x.row), sector: x.row[6] || "", type: x.row[1] || "", title: x.row[3] || "", entity: x.row[4] || "",
      published: "", closing: x.row[9] || "", where: x.hidden ? "hidden" : "live", open: isOpen(x.row), manual: x.manual, edited: x.edited, st: x.row[2] || "", docs: 0 })) };
  }
  const ref = s(b.ref, 80);
  if (action === "tget") {
    const x = (await view(env, origin)).find(v => String(v.row[0]) === ref);
    if (!x) return { ok: false, error: "not_found" };
    const last = (await liveEdits(env)).filter(e => e.item_key === ref || "ADM:" + e.id === ref).pop();
    return { ok: true, tender: { ref, where: x.hidden ? "hidden" : "live", manual: x.manual, edited: x.edited ? ["edit"] : [], edit_info: last ? { at: last.published_at, by: last.published_by } : null,
      f: { country: regionOf(x.row), sector: x.row[6] || "", type: "مناقصة", title: x.row[3] || "", title_en: "", body: "", body_en: "", entity: x.row[4] || "", entity_en: "", published: "", closing: x.row[9] || "", value: "" },
      d: { no: ref, comp: "", usd: "", email: "", orig: x.row[11] || "", fund: ["", ""], work: ["", ""], ct: [], docs: [], st: x.row[2] || "" } } };
  }
  const publish = async (b2, note) => { const e = await saveDraft(env, actor, Object.assign({ note: note || "tender desk" }, b2)); const r = await setStatus(env, actor, e.id, "published"); await audit(env, actor, "content_publish", "tender " + r.after.key, null, r.after, ""); return r.after; };
  const revert = async e => { const r = await setStatus(env, actor, e.id, "reverted"); await audit(env, actor, "content_revert", "tender " + e.item_key, r.before, r.after, ""); };
  if (action === "tsave") {
    const f = b.f || {}, st = s(f.status || (b.d || {}).st, 20);
    const data = { title_ar: s(f.title, 220), sector_ar: s(f.sector, 220), region: s(f.country, 3).toUpperCase(), deadline: s(f.closing, 10), status: TSTATUS.includes(st) ? st : TSTATUS[0] };
    const m = /^ADM:(\d+)$/.exec(ref);
    if (!ref || m) {
      if (m) { const old = (await liveEdits(env)).find(e => e.id === +m[1] && e.op === "add"); if (old) await revert(old); }
      const e = await publish({ coll: "tender", op: "add", data });
      return { ok: true, ref: "ADM:" + e.id, new: !ref };
    }
    if (!(await tenders(env, origin)).some(r => Array.isArray(r) && String(r[0]) === ref)) return { ok: false, error: "not_found" };
    await publish({ coll: "tender", op: "set", key: ref, data });
    return { ok: true, ref, new: false };
  }
  if (action === "thide") {
    const refs = (Array.isArray(b.refs) ? b.refs : [ref]).map(x => s(x, 80)).filter(Boolean).slice(0, 50), live = await liveEdits(env);
    for (const k of refs) {
      const m = /^ADM:(\d+)$/.exec(k);
      if (b.hide) { if (m) { const a = live.find(e => e.id === +m[1] && e.op === "add"); if (a) await revert(a); } else await publish({ coll: "tender", op: "hide", key: k, data: {} }); }
      else for (const e of live.filter(e => e.item_key === k && e.op === "hide")) await revert(e);
    }
    return { ok: true };
  }
  if (action === "trevert") {
    for (const e of (await liveEdits(env)).filter(e => e.item_key === ref && e.op === "set")) await revert(e);
    return { ok: true };
  }
  return { ok: false, error: "not_supported" };
}
