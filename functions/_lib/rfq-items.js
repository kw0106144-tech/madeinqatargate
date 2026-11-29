/* The RFQ form's line items (owner 2026-11-29: «فورم طلب عرض اسعار: م · اسم المنتج · الكمية · المواصفات · وقت التوريد …»).
   A request {kind: "rfq"} may carry fields.items = [{name, qty, unit, specs, delivery}] (1..ITEMS_MAX rows); it is stored with the other
   fields in inquiries.payload_json, and the first item is also the request's «product» / «quantity», so every reader of a single-product
   request keeps working. Old requests have no items. Matching reads every item's name; the e-mails list every item; titles read
   «<first item> و N أصناف أخرى». Pure functions: no storage, no network. */
import { ApiError, line } from "./db.js";

export const ITEMS_MAX = 20;
export const ITEM_LIM = Object.freeze({ name: 200, qty: 40, unit: 30, specs: 500, delivery: 40 });
const DLV_EN = { "خلال أسبوع": "within a week", "خلال أسبوعين": "within two weeks", "خلال شهر": "within a month" };
const txt = (v, max) => (typeof v === "string" || (typeof v === "number" && Number.isFinite(v)) ? line(v, max + 1) : "");
const bad = (why, ar, en, extra = {}) => new ApiError(400, "invalid_field", `${ar} / ${en}`, { field: "items", why, ...extra });

/* the request's items → [{name, qty, unit?, specs?, delivery?}]; empty rows are dropped; throws ApiError(400, field "items") */
export function cleanItems(raw) {
  if (raw == null || raw === "") return [];
  if (!Array.isArray(raw)) throw bad("invalid", "الأصناف غير صحيحة", "The items are not valid");
  const out = [];
  for (const x of raw.slice(0, 60)) {
    if (!x || typeof x !== "object" || Array.isArray(x)) throw bad("invalid", "الأصناف غير صحيحة", "The items are not valid");
    const it = {};
    for (const k of Object.keys(ITEM_LIM)) {
      const v = txt(x[k], ITEM_LIM[k]);
      if (v.length > ITEM_LIM[k]) throw bad("long", "أحد الأصناف أطول من المسموح", "An item is too long", { item: out.length + 1, key: k });
      if (v) it[k] = v;
    }
    if (!Object.keys(it).length) continue;                                   // an empty row
    if (!it.name) throw bad("missing", "اكتب اسم المنتج لكل صنف", "Every item needs a product name", { item: out.length + 1 });
    if (typeof x.qty === "number" && Number.isFinite(x.qty)) it.qty = x.qty;
    out.push(it);
  }
  if (out.length > ITEMS_MAX) throw bad("too_many", `الحد الأقصى ${ITEMS_MAX} صنفاً في الطلب الواحد`, `At most ${ITEMS_MAX} items in one request`, { max: ITEMS_MAX });
  return out;
}
/* an item's quantity as one text: «1200 م²» */
export const qtyText = it => (it && it.qty != null && it.qty !== "" ? line(`${it.qty}${it.unit ? " " + it.unit : ""}`, 100) : "");
/* the words of every item (matching): names first, then the specifications */
export const itemNames = items => (Array.isArray(items) ? items : []).map(it => line(it && it.name, ITEM_LIM.name)).filter(Boolean).join(" ، ");
export const itemSpecs = items => (Array.isArray(items) ? items : []).map(it => line(it && it.specs, ITEM_LIM.specs)).filter(Boolean).join(" ، ");
/* «و N أصناف أخرى» (Arabic) / « and N more items» (English) after the first item's name */
export function moreItems(n, en = false) {
  n = Math.max(0, Math.floor(+n || 0)); if (!n) return "";
  if (en) return ` and ${n} more item${n === 1 ? "" : "s"}`;
  return n === 1 ? " وصنف آخر" : n === 2 ? " وصنفين آخرين" : n <= 10 ? ` و${n} أصناف أخرى` : ` و${n} صنفاً آخر`;
}
export const moreOf = (items, en = false) => moreItems((Array.isArray(items) ? items.length : 0) - 1, en);
/* one line per item, in one language: «1. زجاج شفاف 6 مم — الكمية: 1200 م² — المواصفات: … — وقت التوريد: خلال أسبوع»;
   fix(text) masks what a member may not see (contacts typed into the specs) */
export function itemLines(items, lang = "ar", fix = s => s) {
  const en = lang === "en";
  return (Array.isArray(items) ? items : []).slice(0, ITEMS_MAX).map((it, i) => {
    const q = qtyText(it), d = line(it.delivery, ITEM_LIM.delivery), sp = it.specs ? line(fix(String(it.specs)), ITEM_LIM.specs) : "";
    return `${i + 1}. ${[line(it.name, ITEM_LIM.name),
      q ? (en ? "Quantity: " : "الكمية: ") + q : "",
      sp ? (en ? "Specifications: " : "المواصفات: ") + sp : "",
      d ? (en ? "Delivery: " + (DLV_EN[d] || d) : "وقت التوريد: " + d) : ""].filter(Boolean).join(" — ")}`;
  });
}
/* the items block of an e-mail: a heading and the lines ("" without items) */
export function itemsBlock(items, lang = "ar", fix) {
  const L = itemLines(items, lang, fix); if (!L.length) return "";
  return (lang === "en" ? `Requested items (${L.length}):` : `الأصناف المطلوبة (${L.length}):`) + "\n" + L.join("\n");
}
