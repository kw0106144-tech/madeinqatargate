/* «تعديلات الموقع» — the owner's site edits without a deploy (owner 2026-11-29: «عاوزه متاح فيها التعديل … او اعدل عالموقع»; the
   reference design is Made in Egypt Gate's content overlay). schema/content.sql (site_edits).
     /admin → POST /api/me/admin/content {coll, key?, op: set|hide|add, data} saves a DRAFT (validated: no personal contact in public text;
     a company's official e-mail only as the generic mailbox on its own domain, functions/_lib/dir-contacts.js) → the panel previews it →
     POST …/content/<id>/publish puts it live → POST …/content/<id>/revert takes it back (the item returns to the previous published edit,
     or to the data as built). Every step is in admin_audit.
     GET /api/overlay (functions/api/overlay.js, public, max-age=60) → `window.MIGOVL_DATA={…};` the published edits, compiled into operations
     on the data globals; data/mig-overlay.js (ES5, loaded before every data file) applies them in the browser the moment each data file runs,
     and the site settings (phones, e-mail, WhatsApp, address, hours, social links) on every page.
     deploy/build.sh pulls the same public file (GET, read-only) and tools/overlay_bake.py writes it into the data the generator reads, so the
     generated pages (company profiles, sitemap, counts) carry the edits from the next deploy on.
   Collections: setting · company (MIGFAC public-source rows by slug "x:<slug>", MIGOLDFAC member listings by their address "m:<url>") ·
   product (MIGOLDP by address) · news (REAL.news by source URL) · tender (MIGTEND by reference: the public teaser fields only — the
   members-only details stay with the data pipeline) · rfq (MIGRFQ by number, teaser fields only). Nothing is deleted from the data files:
   a hidden row stays in the file and the overlay hides it. */
import { ApiError, line, lines, now } from "./db.js";
import { isEmail } from "./auth.js";
import { officialEmail } from "./dir-contacts.js";
import { hasContact, BRAND } from "./orders.js";
import { EMIRATES } from "./inquiries.js";
import { EM } from "./rfq-route.js";

const err = (s, c, m, x) => new ApiError(s, c, m, x);
const AR = /[؀-ۿ]/;
const jp = (s, d) => { try { return JSON.parse(s || "") || d; } catch (e) { return d; } };

/* the site settings: [key, Arabic label, English label, type, the value in the build (seed; the applier replaces it on every page)] */
export const SETTINGS = Object.freeze([
  ["phone", "الهاتف", "Phone", "phone", "+974 4402 3000"],
  ["email", "البريد الإلكتروني", "E-mail", "email", "info@madeinqatar.qa"],
  ["address", "العنوان", "Address", "bi", {"ar": "جلوبل بيزنس سنتر، قرية الهتمي، مبنى 36، الدور الرابع، شارع 230، منطقة 27، طريق الكورنيش، الدوحة، قطر", "en": "Global Business Centre, Al Hitmi Village, Building 36, 4th Floor, Street 230, Zone 27, Corniche Road, Doha, Qatar"}],
  ["hours", "ساعات العمل", "Working hours", "bi", {"ar": "من الأحد للخميس، من 8 صباحاً حتى 4 عصراً؛ الجمعة والسبت إجازة", "en": "Sunday to Thursday, 8 am to 4 pm; Friday and Saturday closed"}],
]);
const SOCIAL_HOST = { social_x: /^(?:www\.)?(?:x|twitter)\.com$/, social_facebook: /^(?:[a-z]+\.)?facebook\.com$/, social_youtube: /^(?:www\.)?youtube\.com$/, social_instagram: /^(?:www\.)?instagram\.com$/, social_linkedin: /^(?:[a-z]+\.)?linkedin\.com$/ };

/* an added item is changed or removed by taking its «add» back (تراجع) and adding it again */
/* the editable fields of each collection: [field, Arabic label, English label, type, required on add] */
export const COLLS = Object.freeze({
  company: { ar: "شركات الدليل", en: "Directory companies", add: true, fields: [["name_ar", "الاسم بالعربية", "Name (Arabic)", "text", 1], ["name_en", "الاسم بالإنجليزية", "Name (English)", "en", 0], ["sector_ar", "القطاع", "Sector", "text", 1],
    ["region", "المنطقة", "Region", "region", 1], ["city", "المدينة / الموقع", "City / location", "text", 0], ["products", "المنتجات (مفصولة بفواصل)", "Products (comma separated)", "list", 0],
    ["description_ar", "الوصف بالعربية", "Description (Arabic)", "area", 0], ["description_en", "الوصف بالإنجليزية", "Description (English)", "area_en", 0], ["website", "الموقع الإلكتروني الرسمي", "Official website", "site", 0],
    ["official_email", "البريد الرسمي للشركة (info@ / sales@ … على نطاق موقعها)", "The company's official mailbox (info@ / sales@ … on its own domain)", "official_email", 0]] },
  product: { ar: "المنتجات", en: "Products", add: true, fields: [["name_ar", "اسم المنتج", "Product name", "text", 1], ["description_ar", "الوصف", "Description", "area", 0], ["category", "القسم", "Category", "cat", 1], ["name_en", "الاسم بالإنجليزية", "Name (English)", "en", 0]] },
  news: { ar: "الأخبار", en: "News", add: true, fields: [["title_ar", "العنوان", "Title", "text", 1], ["summary_ar", "الملخص", "Summary", "area", 1], ["date", "التاريخ", "Date", "date", 1], ["source_name", "المصدر", "Source", "text", 1],
    ["url", "رابط الخبر في مصدره (https)", "The item's link at its source (https)", "url", 1], ["category_ar", "التصنيف", "Category", "text", 0], ["region", "المنطقة", "Region", "region", 0], ["title_en", "العنوان بالإنجليزية", "Title (English)", "en", 0], ["summary_en", "الملخص بالإنجليزية", "Summary (English)", "area_en", 0]] },
  tender: { ar: "المناقصات", en: "Tenders", add: true, fields: [["title_ar", "عنوان المناقصة", "Tender title", "text", 1], ["sector_ar", "القطاع", "Sector", "text", 1], ["region", "المنطقة", "Region", "region", 1], ["deadline", "آخر موعد", "Closing date", "date", 0], ["status", "الحالة", "Status", "tstatus", 1]] },
  rfq: { ar: "طلبات عروض الأسعار", en: "RFQs", add: true, fields: [["title_ar", "عنوان الطلب", "Request title", "text", 1], ["sector_ar", "القطاع", "Sector", "text", 1], ["region", "المنطقة", "Region", "region", 1], ["deadline", "آخر موعد", "Closing date", "date", 0]] },
});
export const CATS = ["food", "steel", "wood", "plastic", "paper", "chem", "oil", "build", "elec", "med", "other"];
export const TSTATUS = ["سارية", "مغلقة", "ملغاة"];

/* ---------- validation ---------- */
const noContact = (v, k) => { if (hasContact(v)) throw err(400, "invalid_contact", "النص العام لا يحتوي أرقام هواتف أو بريداً أو روابط / public text holds no phone numbers, e-mail addresses or links", { field: k }); return v; };
function httpsUrl(v, k) {
  const u = line(v, 400);
  if (!/^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:[/?#][^\s<>"'`\\]*)?$/.test(u)) throw err(400, "invalid_url", "الرابط يجب أن يبدأ بـ https:// / the link must start with https://", { field: k });
  return u;
}
export function checkSetting(key, b) {
  const s = SETTINGS.find(x => x[0] === key); if (!s) throw err(400, "invalid_key", "إعداد غير معروف / unknown setting", { field: "key" });
  const t = s[3];
  if (t === "bi") {
    const ar = line(b.ar, 200), en = line(b.en, 200);
    if (!ar || !en) throw err(400, "invalid_field", "اكتب النص بالعربية والإنجليزية / write the Arabic and the English", { field: key });
    if (AR.test(en)) throw err(400, "invalid_field", "النص الإنجليزي فيه حروف عربية / the English text has Arabic letters", { field: key });
    noContact(ar, key); noContact(en, key); return { ar, en };
  }
  const v = line(b.value, 300);
  if (t === "phone" && !/^\+?[0-9][0-9 ()-]{5,22}$/.test(v)) throw err(400, "invalid_phone", "رقم الهاتف غير صحيح / invalid phone number", { field: key });
  if (t === "digits" && !/^[0-9]{8,15}$/.test(v)) throw err(400, "invalid_phone", "اكتب الرقم بالأرقام فقط مع رمز الدولة / digits only, with the country code", { field: key });
  if (t === "email" && !isEmail(v)) throw err(400, "invalid_email", "البريد غير صحيح / invalid e-mail", { field: key });
  if (t === "social" && v !== "-") { const u = httpsUrl(v, key), h = u.replace(/^https:\/\//, "").split(/[/?#]/)[0].toLowerCase(); if (!SOCIAL_HOST[key].test(h)) throw err(400, "invalid_url", "الرابط ليس لهذه المنصة الاجتماعية / the link is not on that social network", { field: key }); }
  return { value: v };
}
export function checkItem(coll, op, d) {
  const C = COLLS[coll]; if (!C) throw err(400, "invalid_coll", "نوع غير معروف / unknown kind", { field: "coll" });
  if (op === "hide") return {};
  const out = {};
  for (const [k, , , t, req] of C.fields) {
    let v = d[k];
    if (v == null || v === "") { if (op === "add" && req) throw err(400, "invalid_field", "حقل مطلوب / a required field is missing", { field: k }); continue; }
    if (t === "text") v = noContact(line(v, 220), k);
    else if (t === "area") v = noContact(lines(v, 3000), k);
    else if (t === "en" || t === "area_en") { v = t === "en" ? line(v, 220) : lines(v, 3000); if (AR.test(v)) throw err(400, "invalid_field", "النص الإنجليزي فيه حروف عربية / the English text has Arabic letters", { field: k }); noContact(v, k); }
    else if (t === "list") { v = (Array.isArray(v) ? v : String(v).split(/[،,\n]+/)).map(x => noContact(line(x, 120), k)).filter(Boolean).slice(0, 40); }
    else if (t === "region") { v = line(v, 3).toUpperCase(); if (!EMIRATES.includes(v)) throw err(400, "invalid_region", "المنطقة غير صحيحة / invalid region", { field: k }); }
    else if (t === "date") { v = line(v, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw err(400, "invalid_date", "التاريخ YYYY-MM-DD / date as YYYY-MM-DD", { field: k }); }
    else if (t === "url") v = httpsUrl(v, k);
    else if (t === "site") { v = line(v, 200).replace(/^https?:\/\//i, "").replace(/\/+$/, ""); if (!/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:\/[^\s<>"'`\\]*)?$/.test(v)) throw err(400, "invalid_url", "الموقع غير صحيح / invalid website", { field: k }); }
    else if (t === "cat") { v = line(v, 20); if (!CATS.includes(v)) throw err(400, "invalid_field", "القسم غير صحيح / invalid category", { field: k }); }
    else if (t === "tstatus") { v = line(v, 20); if (!TSTATUS.includes(v)) throw err(400, "invalid_field", "الحالة غير صحيحة / invalid status", { field: k }); }
    else if (t === "official_email") {
      const site = line(d.website, 200);
      const ok = officialEmail({ email: line(v, 254), website: site, source_url: site ? "https://" + site.replace(/^https?:\/\//i, "") : "" });
      if (!ok) throw err(400, "invalid_official_email", "البريد الرسمي يُقبل فقط كصندوق عام (info@ / sales@ …) على نطاق موقع الشركة نفسه، مع كتابة الموقع / only a generic mailbox (info@, sales@ …) on the company's own website domain, with the website filled in", { field: k });
      v = ok;
    }
    out[k] = v;
  }
  if (op === "set" && !Object.keys(out).length) throw err(400, "invalid_field", "لا يوجد تعديل / nothing to change", { field: "data" });
  return out;
}
export function checkKey(coll, key, op) {
  if (op === "add") return "";
  const k = line(key, 400);
  const ok = coll === "setting" ? SETTINGS.some(s => s[0] === k)
    : coll === "company" ? /^(x:[A-Za-z0-9-]{1,120}|m:https?:\/\/\S{1,300})$/.test(k)
    : coll === "product" ? /^https?:\/\/\S{1,300}$/.test(k)
    : coll === "news" ? /^https:\/\/\S{1,400}$/.test(k)
    : /^[A-Za-z0-9:._\/-]{1,80}$/.test(k);   // a tender / RFQ reference (official references hold slashes)
  if (!ok) throw err(400, "invalid_key", "العنصر غير صحيح / invalid item", { field: "key" });
  return k;
}

/* ---------- the edits table ---------- */
export async function contentOn(env) { try { return !!(await env.DB.prepare("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'site_edits'").first("x")); } catch (e) { return false; } }
const OFF = () => err(503, "content_off", "جدول تعديلات الموقع لم يُطبّق بعد (يُطبّق مع النشر التالي) / the site edits table is not applied yet (the next deploy applies it)");
export async function saveDraft(env, actor, b) {
  if (!(await contentOn(env))) throw OFF();
  const coll = line(b.coll, 20), op = coll === "setting" ? "set" : line(b.op, 10);
  if (coll !== "setting" && !COLLS[coll]) throw err(400, "invalid_coll", "نوع غير معروف / unknown kind", { field: "coll" });
  if (!["set", "hide", "add"].includes(op) || (coll === "setting" && op !== "set")) throw err(400, "invalid_op", "عملية غير معروفة / unknown operation", { field: "op" });
  const key = checkKey(coll, b.key, op), d = b.data && typeof b.data === "object" ? b.data : {};
  const data = coll === "setting" ? checkSetting(key, d) : checkItem(coll, op, d);
  const t = now();
  const r = await env.DB.prepare("INSERT INTO site_edits (coll, item_key, op, data_json, status, note, created_by, created_at) VALUES (?, ?, ?, ?, 'draft', ?, ?, ?)").bind(coll, key, op, JSON.stringify(data), line(b.note, 200), actor, t).run();
  const id = r.meta.last_row_id;
  if (op === "add") await env.DB.prepare("UPDATE site_edits SET item_key = ? WHERE id = ?").bind("adm:" + id, id).run();
  return editOut(await env.DB.prepare("SELECT * FROM site_edits WHERE id = ?").bind(id).first());
}
export async function setStatus(env, actor, id, to) {
  if (!(await contentOn(env))) throw OFF();
  const e = await env.DB.prepare("SELECT * FROM site_edits WHERE id = ?").bind(id).first();
  if (!e) throw err(404, "not_found", "التعديل غير موجود / edit not found");
  const t = now();
  if (to === "published") {
    if (e.status !== "draft") throw err(409, "not_draft", "هذا التعديل ليس مسودة / this edit is not a draft");
    await env.DB.prepare("UPDATE site_edits SET status = 'published', published_by = ?, published_at = ? WHERE id = ? AND status = 'draft'").bind(actor, t, id).run();
  } else {
    if (e.status !== "published" && e.status !== "draft") throw err(409, "not_live", "هذا التعديل غير منشور / this edit is not live");
    await env.DB.prepare("UPDATE site_edits SET status = ?, reverted_by = ?, reverted_at = ? WHERE id = ?").bind(e.status === "draft" ? "discarded" : "reverted", actor, t, id).run();
  }
  return { before: editOut(e), after: editOut(await env.DB.prepare("SELECT * FROM site_edits WHERE id = ?").bind(id).first()) };
}
const editOut = e => (e ? { id: e.id, coll: e.coll, key: e.item_key, op: e.op, data: jp(e.data_json, {}), status: e.status, note: e.note, created_by: e.created_by, created_at: e.created_at, published_by: e.published_by, published_at: e.published_at, reverted_at: e.reverted_at } : null);
export async function listEdits(env, coll) {
  if (!(await contentOn(env))) return { ok: true, available: false, edits: [] };
  const rows = (await env.DB.prepare(`SELECT * FROM site_edits ${coll ? "WHERE coll = ?" : ""} ORDER BY id DESC LIMIT 500`).bind(...(coll ? [coll] : [])).all()).results || [];
  return { ok: true, available: true, edits: rows.map(editOut) };
}
export function schema() {
  return { ok: true, settings: SETTINGS.map(([k, ar, en, t, seed]) => ({ key: k, ar, en, type: t, seed })), colls: Object.entries(COLLS).map(([k, c]) => ({ coll: k, ar: c.ar, en: c.en, add: c.add, fields: c.fields.map(([f, ar, en, t, req]) => ({ k: f, ar, en, type: t, req: !!req })) })),
    regions: EMIRATES.map(c => ({ code: c, ar: (EM[c] || [c])[0], en: (EM[c] || [c, c])[1] })), cats: CATS, tstatus: TSTATUS };
}

/* ---------- the compiled overlay: operations on the data globals ---------- */
/* target: g = the global (REAL.news = the news list of REAL), by = the key field (a name or an array index), hole = hide by a hole (rows addressed
   by their index elsewhere) instead of removing */
const TARGET = { x: { g: "MIGFAC", by: "slug" }, m: { g: "MIGOLDFAC", by: 7, hole: true }, product: { g: "MIGOLDP", by: 5, hole: true }, news: { g: "REAL.news", by: "url" }, tender: { g: "MIGTEND", by: 0, hole: true }, rfq: { g: "MIGRFQ", by: 0, hole: true } };
const MAP = {
  x: { name_ar: "name_ar", name_en: "name_en", sector_ar: "sector_ar", region: "region_code", city: "city", products: "main_products_ar", description_ar: "description_ar", description_en: "description_en", website: "website", official_email: "official_email" },
  m: { name_ar: 0, sector_ar: 1, city: 2, description_ar: 8, products: 9, region: 10 },
  product: { name_ar: 0, description_ar: 1, category: 2 },
  news: { title_ar: "title_ar", summary_ar: "summary_ar", date: "date", source_name: "source_name", url: "url", category_ar: "category_ar", region: "region_code" },
  tender: { title_ar: 3, status: 2, sector_ar: 6, deadline: 9, region: 10 },
  rfq: { title_ar: 2, deadline: 6, region: 7, sector_ar: 9 },
};
/* the English of the Arabic texts (the browser's dictionary, data/i18n-en.js, gets them) */
const TR = { name_en: "name_ar", description_en: "description_ar", title_en: "title_ar", summary_en: "summary_ar" };
function tgtOf(coll, key) { if (coll === "company") return key.startsWith("m:") ? "m" : "x"; return coll; }
function rowOf(t, d, id) {
  const M = MAP[t];
  if (t === "x") return { slug: "adm-" + id, name_ar: d.name_ar, name_en: d.name_en || "", city: d.city || "", region_code: d.region, sector_ar: d.sector_ar, main_products_ar: d.products || [], website: d.website || "", source_url: d.website ? "https://" + d.website : "", notes: "", description_ar: d.description_ar || "", description_en: d.description_en || "", ...(d.official_email ? { official_email: d.official_email, official_email_src: "https://" + d.website } : {}), added_by_admin: 1 };
  if (t === "product") return [d.name_ar, d.description_ar || "", d.category, -1, -1, ""];
  if (t === "news") return { title_ar: d.title_ar, summary_ar: d.summary_ar, source_name: d.source_name, date: d.date, category_ar: d.category_ar || "", region_code: d.region || "", url: d.url, image_file: "", image_source_url: "" };
  if (t === "tender") return ["ADM:" + id, "مناقصة", d.status, d.title_ar, "", (EM[d.region] || [""])[0], d.sector_ar, "", "", d.deadline || "", d.region, ""];
  if (t === "rfq") return ["ADM" + id, now().slice(0, 10), d.title_ar, "", "", "", d.deadline || "", d.region, "", d.sector_ar];
  return M;
}
export async function compileOverlay(env) {
  const out = { v: 0, at: now(), settings: {}, seeds: {}, tr: {}, t: {} };
  for (const s of SETTINGS) out.seeds[s[0]] = s[4];
  if (!env || !env.DB || !(await contentOn(env))) return out;
  const rows = (await env.DB.prepare("SELECT * FROM site_edits WHERE status = 'published' ORDER BY id").all()).results || [];
  const last = new Map(); for (const r of rows) last.set(r.coll + "|" + r.item_key + "|" + (r.op === "add" ? "add" : r.op), r); // the latest published per item and operation
  for (const r of last.values()) {
    out.v = Math.max(out.v, r.id);
    const d = jp(r.data_json, {});
    if (r.coll === "setting") { out.settings[r.item_key] = d; continue; }
    const t = tgtOf(r.coll, r.item_key), T = TARGET[t], M = MAP[t];
    const o = out.t[T.g] || (out.t[T.g] = { by: T.by, hole: !!T.hole, set: {}, hide: [], add: [] });
    const key = r.coll === "company" ? r.item_key.replace(/^[xm]:/, "") : r.item_key;
    if (r.op === "hide") { o.hide.push(key); continue; }
    if (r.op === "add") o.add.push(rowOf(t, d, r.id));
    else { const s = {}; for (const [f, v] of Object.entries(d)) if (M[f] !== undefined) s[M[f]] = v; if (t === "tender" && d.region) s[5] = (EM[d.region] || [""])[0]; o.set[key] = s; }
    for (const [en, ar] of Object.entries(TR)) if (d[en] && d[ar]) out.tr[d[ar]] = d[en];
  }
  for (const [k, v] of Object.entries(out.settings)) if (v && v.ar && v.en) out.tr[v.ar] = v.en;
  return out;
}
export async function overlayResponse(env) {
  let o; try { o = await compileOverlay(env); } catch (e) { o = { v: 0, at: now(), settings: {}, seeds: {}, tr: {}, t: {} }; }
  /* JSON inside a script: no "</" can close it, no U+2028/9 can break it */
  const js = "window.MIGOVL_DATA=" + JSON.stringify(o).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029") + ";\n";
  return new Response(js, { status: 200, headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=60", "X-Overlay-V": String(o.v), "X-Content-Type-Options": "nosniff", "Access-Control-Allow-Origin": "*" } });
}
export { BRAND };
