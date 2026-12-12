// Builds schema-taxonomy/tree-decisions-r5.sql: khaled's decisions of 2026-12-12 (Cairo) on the 167 product names that sit under more
// than one sector, written as a decision layer next to the review (tools/dup_review.mjs). Nothing in tax_nodes is deleted, merged or moved:
//   23:39 «كده نفذ وارفع كل حاجه علي المواقع حية»: the recommendations are applied (R rows), the names covering different products stay
//         separate (S rows); the R rows that wait on a general rule he has not answered (packaging by material or in S097, raw material or
//         product family) stay pending that rule;
//   23:42 on the 31 left for a person: «عادي الاسم العام» (a generic name stays as it is in each sector), «الكاميرات في القطاع المدني الامن
//         والحراسه» (S084, not defence S046), «مش منتج مصنع اعمل قطاع باسم منتجات غير مصنعه» (new sector S120), «القطاع الطبيعي اعمل قطاع
//         اغديه واعمل للتبريد قطاع الغازات» (the food sector S004 and the industrial gases branch S014.03 already exist and are used).
//   node tools/owner_decisions_r5.mjs            writes the file
//   node tools/owner_decisions_r5.mjs --check    fails when the committed file is not what this script makes
import { readFileSync, writeFileSync } from "node:fs";
const ROOT = new URL("..", import.meta.url).pathname, OUT = ROOT + "schema-taxonomy/tree-decisions-r5.sql";
const BY = "khaled (owner)", AT_ALL = "2026-12-12T21:39:16Z", AT_31 = "2026-12-12T21:42:18Z", V = "0.3-r5";
const rows = readFileSync(ROOT + "tools/dup_review_decisions.tsv", "utf8").split("\n").filter(l => l && !l.startsWith("#")).map(l => {
  const [n, st, node, sector, policy, why] = l.split("\t"); return { n: +n, st, node, sector, policy, why };
});
const RULE_AR = { MATERIAL_VS_PACKAGING: "بانتظار القاعدة العامة: هل تُصنف العبوة بخامتها أم في قطاع التعبئة S097؟",
  MATERIAL_VS_PRODUCT: "بانتظار القاعدة العامة: هل يُصنف المنتج بخامته أم بعائلة المنتج؟" };
// the 31 «يحتاج مراجعة بشرية», each with the category of khaled's answer it falls under
const GENERIC = "قرار خالد «عادي الاسم العام»: الاسم العام يبقى كما هو في كل قطاع بمعناه هناك، بلا قطاع أساسي واحد ولا دمج.";
const SECURITY = "قرار خالد: الكاميرات وما يتبع قاعدتها في القطاع المدني للأمن والحراسة S084، وليس صناعات الدفاع S046.";
const ESTATE = "قرار خالد: ليس منتجاً مصنّعاً، فقطاعه الأساسي هو القطاع الجديد S120 «منتجات غير مصنّعة». البنود الأصلية تبقى كما هي كعلاقات.";
const NATURAL = "قرار خالد: القطاع الطبيعي للمنتج. القطاع موجود أصلاً في الشجرة فاستُخدم بدل إنشاء قطاع مكرر.";
const P31 = {
  9: ["G"], 11: ["G"], 15: ["G"], 22: ["G"], 61: ["G"], 64: ["G"], 65: ["G"], 66: ["G"], 72: ["G"], 78: ["G"], 103: ["G"], 110: ["G"], 143: ["G"],
  30: ["A", "S084", "S084.04.01.01.01", SECURITY], 95: ["A", "S084", "S084.04.01.01", SECURITY + " البند الأقرب: المراقبة والتحكم في الدخول."],
  156: ["A", "S084", "S084.04.01.01.04", SECURITY],
  97: ["A", "S120", "S120.01", ESTATE], 107: ["A", "S120", "S120.01", ESTATE], 128: ["A", "S120", "S120.01", ESTATE], 133: ["A", "S120", "S120.01", ESTATE],
  163: ["A", "S120", "S120.01", ESTATE], 164: ["A", "S120", "S120.01", ESTATE],
  32: ["A", "S027", "S027.04.01.01.01", NATURAL + " الحجر الجيري مادة محاجر (S027)، مثل قرار الرمل 013777."],
  62: ["A", "S027", "S027.05.01.01.05", NATURAL + " الفلسبار مسحوق معدني من مواد المحاجر (S027)، مثل قرار الرمل 013777."],
  69: ["A", "S004", "S004.05.01.01", NATURAL + " صناعة الأغذية S004، بند اللحوم والدواجن المجهزة."],
  73: ["A", "S101", "S101.03.01.01.01", NATURAL + " الأبواب والنوافذ والواجهات S101، بند الواجهات الزجاجية."],
  96: ["A", "S033", "S033.04.01.01.03", NATURAL + " المنتجات المعدنية المشكّلة S033، بند أعمدة الإنارة."],
  130: ["A", "S014", "S014.03", NATURAL + " الغازات الصناعية S014.03 داخل الكيماويات الأساسية."],
  47: ["P", "بانتظار القاعدة العامة: ملابس العمل ملابس جاهزة (S008) أم معدات وقاية (S100)؟"],
  122: ["P", "لم يشمله القرار: لا يوجد قطاع تصنيع طبيعي واضح لألعاب الأطفال الخارجية."],
  126: ["P", "بانتظار قاعدة التعبئة العامة: هل تُصنف العلب الكرتون بخامتها (S012) أم في التعبئة (S097)؟"],
};
const q = v => v == null ? "NULL" : "'" + String(v).replace(/'/g, "''") + "'";
const dec = [];
for (const r of rows) {
  if (r.st === "R") {
    if (RULE_AR[r.policy]) dec.push([r.n, "PENDING_RULE", r.sector, r.node, RULE_AR[r.policy], BY, AT_ALL]);
    else dec.push([r.n, "APPROVED", r.sector, r.node, "قرار خالد «كده نفذ»: التوصية معتمدة. " + r.why, BY, AT_ALL]);
  } else if (r.st === "S") dec.push([r.n, "KEPT_SEPARATE", null, null, "قرار خالد «كده نفذ»: الاسم يغطي منتجات مختلفة، فيبقى كل بند في قطاعه بلا دمج. " + r.why, BY, AT_ALL]);
  else {
    const p = P31[r.n]; if (!p) throw new Error("no decision for " + r.n);
    if (p[0] === "G") dec.push([r.n, "KEPT_SEPARATE", null, null, GENERIC, BY, AT_31]);
    else if (p[0] === "A") dec.push([r.n, "APPROVED", p[1], p[2], p[3], BY, AT_31]);
    else dec.push([r.n, "PENDING_HUMAN_REVIEW", null, null, p[1], null, null]);
  }
}
if (dec.length !== 167 || Object.keys(P31).length !== 31) throw new Error("expected 167 decisions and 31 answers");
const count = s => dec.filter(d => d[1] === s).length;
const sql = `-- GENERATED by tools/owner_decisions_r5.mjs: do not edit by hand.
-- khaled's decisions of 2026-12-12 (Cairo) on the 167 product names in several sectors, and the new sector S120. Additive only: a new
-- decision table read next to tax_duplicate_review (functions/_lib/product-rules.js), two new tree nodes, a version and change-log rows.
-- Nothing is deleted, merged or moved; every original node keeps its id, parent, names and place.
CREATE TABLE IF NOT EXISTS tax_duplicate_review_decisions (n INTEGER PRIMARY KEY,
  status TEXT NOT NULL CHECK(status IN ('APPROVED','KEPT_SEPARATE','PENDING_RULE','PENDING_HUMAN_REVIEW')),
  primary_sector_id TEXT, primary_node_id TEXT, basis_ar TEXT NOT NULL, decided_by TEXT, decided_at TEXT, version TEXT NOT NULL);
INSERT OR IGNORE INTO tax_nodes (id, parent_id, level, group_id, primary_sector_id, status, source, version, approval_note, sort_order, created_at) VALUES
  ('S120', 'G19', 1, 'G19', 'S120', 'proposed', 'khaled', '${V}', 'أنشأه خالد 2026-12-12 23:42 (القاهرة): «مش منتج مصنع اعمل قطاع باسم منتجات غير مصنعه»', 6851, '2026-12-12 23:45:00'),
  ('S120.01', 'S120', 2, 'G19', 'S120', 'proposed', 'khaled', '${V}', 'الأصول العقارية التي ظهرت كمنتجات في أكثر من قطاع (مراجعة 167 اسماً)', 6852, '2026-12-12 23:45:00');
INSERT OR IGNORE INTO tax_names (node_id, lang, name, description) VALUES
  ('S120', 'ar', 'منتجات غير مصنّعة', 'ما يُطلب أو يُعرض ولا يُصنّع في مصنع، مثل الأصول العقارية والمباني والمنشآت الجاهزة. البنود الأصلية في المقاولات والتطوير العقاري والمناطق الصناعية والمخازن تبقى كما هي وترتبط به.'),
  ('S120', 'en', 'Non-Manufactured Products', 'Items that are requested or offered but not made in a factory, such as real estate assets, buildings and ready facilities. The original items under contracting, real estate development, industrial zones and warehousing stay where they are and link to it.'),
  ('S120.01', 'ar', 'أصول عقارية ومنشآت', 'مجمعات لوجستية، مبانٍ إدارية، مصانع جاهزة، أبراج سكنية، مستودعات، ومستودعات للإيجار.'),
  ('S120.01', 'en', 'Real Estate Assets & Facilities', 'Logistics parks, office buildings, ready-built factories, residential towers, warehouses and warehouses for lease.');
INSERT OR IGNORE INTO tax_duplicate_review_decisions (n, status, primary_sector_id, primary_node_id, basis_ar, decided_by, decided_at, version) VALUES
${dec.map(d => "  (" + d[0] + ", " + q(d[1]) + ", " + q(d[2]) + ", " + q(d[3]) + ", " + q(d[4]) + ", " + q(d[5]) + ", " + q(d[6]) + ", '" + V + "')").join(",\n")};
INSERT OR IGNORE INTO tax_versions (version, status, approved_for, approved_by, approved_at, note) VALUES ('${V}', 'live_owner_decisions', 'live', '${BY}', '${AT_ALL}',
  'خالد 12-12 23:39: «كده نفذ وارفع كل حاجه علي المواقع حية»، و23:42 قراراته على الـ31 اسماً. ${count("APPROVED")} اسماً بقطاع أساسي واحد، ${count("KEPT_SEPARATE")} تبقى منفصلة، ${count("PENDING_RULE")} بانتظار قاعدة عامة، ${count("PENDING_HUMAN_REVIEW")} بانتظار مراجعة. قطاع جديد S120. لا حذف ولا دمج ولا نقل.');
INSERT OR IGNORE INTO tax_changelog (id, node_id, action, old_value, new_value, by_email, at, version) VALUES
  (46, 'S120', 'قطاع جديد (قرار خالد)', NULL, 'منتجات غير مصنّعة، وتحته S120.01 أصول عقارية ومنشآت', NULL, '2026-12-12 23:42:00', '${V}'),
  (47, '167 اسم منتج', 'قرار خالد', 'توصيات بانتظار الاعتماد', '${count("APPROVED")} بقطاع أساسي واحد، ${count("KEPT_SEPARATE")} منفصلة، ${count("PENDING_RULE")} بانتظار قاعدة عامة، ${count("PENDING_HUMAN_REVIEW")} بانتظار مراجعة', NULL, '2026-12-12 23:42:00', '${V}'),
  (48, 'كاميرات وقراءة لوحات وبوابات دوارة', 'قاعدة الأمن', 'S046 الدفاع أو القطاع المدني؟', 'S084 الأمن والسلامة (القطاع المدني للأمن والحراسة)', NULL, '2026-12-12 23:42:00', '${V}'),
  (49, 'لحوم مجمدة، غازات تبريد، حجر جيري، فلسبار', 'القطاع الطبيعي', 'غير موجود بين الاختيارات', 'S004 الأغذية، S014.03 الغازات الصناعية، S027 مواد المحاجر (قطاعات موجودة استُخدمت بلا تكرار)', NULL, '2026-12-12 23:42:00', '${V}'),
  (50, 'التصنيف 0.3', 'النشر', 'بيئة التجربة فقط', 'المواقع الحية بموافقة خالد 23:39، بعد نسخة احتياطية كاملة لقاعدة البيانات، وبدون بيانات الاختبار التجريبية', NULL, '2026-12-12 23:45:00', '${V}');
`;
if (process.argv.includes("--check")) {
  let cur = ""; try { cur = readFileSync(OUT, "utf8"); } catch (e) { /* missing */ }
  if (cur !== sql) { console.error("tree-decisions-r5.sql is not current: run node tools/owner_decisions_r5.mjs"); process.exit(1); }
  console.log("tree-decisions-r5.sql: current");
} else { writeFileSync(OUT, sql); console.log("wrote", OUT, dec.length, "decisions:", ["APPROVED", "KEPT_SEPARATE", "PENDING_RULE", "PENDING_HUMAN_REVIEW"].map(s => s + " " + count(s)).join(", ")); }
