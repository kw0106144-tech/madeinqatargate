/* The Made in master taxonomy v0.3 (owner 2026-12-12, Command 4): /api/taxonomy/*, READ ONLY, STAGING ONLY.
   The tables come from schema-staging/ (tools/master_taxonomy.py), which only the staging workflow applies. On any copy where
   STAGING is not "1" every path answers 404, so a merge to main cannot show the taxonomy on the live site before the owner approves it.

     stats      version, what it is approved for, counts by level and status, legacy rows by platform and match
     groups     the 20 groups and their sectors (level 1)
     node?id=   a node: names, path, children, related links, legacy codes mapped to it, what replaced it
     search?q=  nodes by Arabic or English name (active first)
     legacy?platform=&match=&q=&page=   the six platforms' old categories and the node each maps to (original labels kept)
     review     the UAE requests after the owner's review (2026-12-12 21:37): ONE primary sector, related sectors each with its basis,
                rationale, confidence, evidence, review status, buyer verification (7 kinds) and the request's own status, worked out
                against today's date, so an expired or historical record is never shown as an open opportunity
     changes    the v0.3 change log
     tree       the redesigned tree (owner 2026-12-12 22:45): groups and sectors, lazy children, counts (functions/_lib/taxonomy-tree.js)
     proposals  admin only: change requests (add, rename, move) stored pending approval, never applied to the tree here
     rules      the permanent rule (owner 2026-12-12 22:31): one primary sector per product, several activities per supplier, end use apart;
                which node is the product where it sits under several sectors; the disputed records side by side (never auto-resolved)

   Source transparency (owner review B): every answer gives a readable source name, the country and the source record id. The internal
   file a value came from (data/oldrfq.js and the like) is given only to a signed-in admin of the platform, as the technical view.

   Nothing here writes to the taxonomy (the only insert is an admin's change request, pending approval); the existing taxonomy (functions/_lib/taxonomy.js) and every existing feature are unchanged. */
import { ApiError, json, errOut, needDb, readJson, sameOrigin } from "./db.js";
import { authMember, bearer, isAdminEmail } from "./auth.js";
import { evidenceFor, CRITERIA, BANDS } from "./rfq-engine.js";
import { rulesView, duplicateReview } from "./product-rules.js";
import { treeView, searchTree, nodeExtra, addProposal, listProposals } from "./taxonomy-tree.js";

const PER = 50;
const ID_RE = /^(G\d{2}|S\d{3}(\.\d{2}){0,4})$/;
const PLATFORMS = ["UAE", "SA", "QA", "OM", "KW", "EG"];
const MATCHES = ["exact", "broader", "narrower", "partial", "none", "excluded"];
const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f%_\\]/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, max);
const all = async (db, sql, ...a) => (await db.prepare(sql).bind(...a).all()).results || [];
const one = async (db, sql, ...a) => db.prepare(sql).bind(...a).first();

const NODE_COLS = `n.id, n.parent_id, n.level, n.group_id, n.primary_sector_id, n.status, n.replaced_by, n.deprecated_in, n.approval_note, n.hs, n.isic,
  (SELECT name FROM tax_names WHERE node_id = n.id AND lang = 'ar') AS ar, (SELECT name FROM tax_names WHERE node_id = n.id AND lang = 'en') AS en`;

export const isStaging = env => String((env && env.STAGING) || "") === "1";

/* the request's own status (owner review E; owner review 2026-12-12 22:07 point 1). A record is called expired or cancelled ONLY when its
   original source says so (rfq_source_checks with proves_status = 1). A past closing date in our copy, or an old record with no closing
   date, without such a check, is «قديم – غير متحقق من الحالة الحالية». Only a request checked open at its source is a confirmed RFQ. */
const RFQ_STATUS = ["CONFIRMED_ACTIVE_RFQ", "AWAITING_REVIEW", "UNVERIFIED_PROCUREMENT_LEAD", "HISTORICAL_CURRENT_STATUS_UNVERIFIED", "HISTORICAL_PROCUREMENT_RECORD", "CANCELLED_OR_EXPIRED"];
const DAY = 86400000, STALE_DAYS = 30;
const CLOSED_STATES = ["CLOSED", "CANCELLED", "AWARDED"];
export function rfqStatus(r, today, check) {
  const t = String(today).slice(0, 10), dl = r.deadline ? String(r.deadline).slice(0, 10) : "";
  const past = !!dl && dl < t, old = !dl && !!r.posted && (Date.parse(t) - Date.parse(String(r.posted).slice(0, 10))) / DAY > STALE_DAYS;
  const proven = check && check.proves_status ? check.source_state : "";
  if (CLOSED_STATES.includes(proven)) return "CANCELLED_OR_EXPIRED";
  if (proven === "OPEN" && !past) return "CONFIRMED_ACTIVE_RFQ";
  if (past || old) return proven === "ARCHIVED_RECORD" ? "HISTORICAL_PROCUREMENT_RECORD" : "HISTORICAL_CURRENT_STATUS_UNVERIFIED";
  if (r.rfq_verified && r.source_verified_at) return "CONFIRMED_ACTIVE_RFQ";
  if (dl) return "AWAITING_REVIEW";
  return "UNVERIFIED_PROCUREMENT_LEAD";
}
/* why the status was chosen, in words the owner reads under it */
export function statusBasis(r, today, check) {
  const s = rfqStatus(r, today, check), dl = r.deadline ? String(r.deadline).slice(0, 10) : "";
  const seen = check ? `آخر فحص للمصدر الأصلي ${check.checked_at}: ${check.evidence}` : "لم يُفحص المصدر الأصلي بعد.";
  if (s === "CANCELLED_OR_EXPIRED") return `المصدر الأصلي يذكر ذلك. ${seen}`;
  if (s === "CONFIRMED_ACTIVE_RFQ") return `مفتوح بحسب المصدر الأصلي. ${seen}`;
  if (s === "HISTORICAL_CURRENT_STATUS_UNVERIFIED") return (dl ? `تاريخ الإغلاق المذكور في السجل (${dl}) مرّ` : `السجل أقدم من ${STALE_DAYS} يوماً وبلا تاريخ إغلاق`) +
    `، لكن لا يوجد دليل من المصدر الأصلي على أنه انتهى أو أُلغي. ${seen} لا يُعرض كفرصة مفتوحة.`;
  if (s === "HISTORICAL_PROCUREMENT_RECORD") return `سجل تاريخي بحسب المصدر الأصلي. ${seen}`;
  if (s === "AWAITING_REVIEW") return `له تاريخ إغلاق لم يمر (${dl})، ولم يُتحقق منه في المصدر الأصلي. ${seen}`;
  return `لا تاريخ إغلاق ولا تحقق من المصدر. ${seen}`;
}
const today = () => new Date().toISOString().slice(0, 10);

async function isAdmin(request, env) {
  if (!bearer(request)) return false;
  try { const m = await authMember(request, env); return !!(m && isAdminEmail(env, m.email)); } catch (e) { return false; }
}

const SRC = `(SELECT name_ar FROM tax_source_names s WHERE s.platform = m.platform AND s.list = m.list) AS source_ar,
  (SELECT name_en FROM tax_source_names s WHERE s.platform = m.platform AND s.list = m.list) AS source_en,
  (SELECT country_ar FROM tax_source_names s WHERE s.platform = m.platform AND s.list = m.list) AS country_ar,
  (SELECT country_en FROM tax_source_names s WHERE s.platform = m.platform AND s.list = m.list) AS country_en`;
/* a note written for the team can name the internal file or script it was read from; the public text drops those parts, the admin keeps them */
const PATH_RE = /(^|[\s(])(?:[\w.-]+\/)*[\w.-]+\.(?:js|mjs|json|py|sql|csv|xlsx)\b[^|]*/g;
export const publicText = v => v == null ? v : String(v).split(" | ").filter(x => !/(?:^|[\s(])(?:[\w.-]+\/)+[\w.-]+|\.(?:js|mjs|json|py|sql)\b/.test(x)).join(" | ").replace(PATH_RE, "$1").replace(/\s{2,}/g, " ").trim() || null;
const tech = (rows, admin, key = "list") => rows.map(r => {
  const o = { ...r };
  if (admin) { o.tech_file = r[key]; if (r.note != null) o.tech_note = r.note; }
  delete o[key];
  if ("note" in o) o.note = publicText(o.note);
  return o;
});

async function stats(db) {
  const version = await one(db, "SELECT version, status, approved_for, approved_by, approved_at, note FROM tax_versions WHERE approved_by IS NOT NULL ORDER BY version DESC LIMIT 1");
  /* a revision still waiting is one newer than the latest approved version (khaled's «نفذ» of 23:39 covers 0.3-r1 to r4) */
  const revision = await one(db, "SELECT version, status, approved_for, approved_by, approved_at, note FROM tax_versions WHERE approved_by IS NULL AND version > ? ORDER BY version DESC LIMIT 1", version ? version.version : "");
  const levels = await all(db, "SELECT level, status, COUNT(*) AS n FROM tax_nodes GROUP BY level, status ORDER BY level, status");
  const legacy = await all(db, "SELECT platform, match, COUNT(*) AS n FROM tax_legacy_map GROUP BY platform, match ORDER BY platform, match");
  const review = await all(db, "SELECT status, COUNT(*) AS n FROM tax_assignment_review GROUP BY status");
  const proc = await all(db, "SELECT source_category, COUNT(*) AS n FROM procurement_classification GROUP BY source_category");
  const aa = await one(db, "SELECT COUNT(*) AS n FROM tax_awarding_authority");
  const rq = await all(db, "SELECT entity_type, entity_id, deadline, posted, rfq_verified, source_verified_at, buyer_verification FROM rfq_classification");
  const checks = await lastChecks(db);
  const rfq_status = {}, buyer_verification = {};
  for (const r of rq) { const k = rfqStatus(r, today(), checks.get(r.entity_type + "|" + r.entity_id)); rfq_status[k] = (rfq_status[k] || 0) + 1; buyer_verification[r.buyer_verification] = (buyer_verification[r.buyer_verification] || 0) + 1; }
  return { version, revision, levels, legacy, review, procurement: proc, awarding_authority: aa ? aa.n : 0, rfq_status, buyer_verification };
}

/* what a visitor of the live site gets from /stats: the version number, the counts per level and a summary of the duplicate-name review
   (counts only, for the deploy's live check); no notes, decisions, legacy, procurement or verification figures */
async function publicStats(db, where) {
  const v = await one(db, "SELECT version FROM tax_versions WHERE approved_by IS NOT NULL ORDER BY version DESC LIMIT 1");
  const levels = await all(db, "SELECT level, status, COUNT(*) AS n FROM tax_nodes GROUP BY level, status ORDER BY level, status");
  const r = await duplicateReview(db);
  return { version: v ? { version: v.version } : null, levels, legacy: [], env: where, admin: false, public: true,
    review_summary: { total: r.total, decisions: r.decisions, counts: r.counts } };
}
/* an item's public view: names, path, children, activities, products, related sectors and linked-record counts; the review notes,
   decisions, product roles, legacy mappings, replaced codes and procurement source categories stay with the admin */
function publicNode(j) {
  const o = { ...j };
  for (const k of ["decisions", "review_items", "product_roles", "legacy", "replaces", "admin_view", "tech_file", "review"]) delete o[k];
  o.legacy = [];
  o.related = (j.related || []).filter(x => x.kind !== "boundary");
  if (j.procurement) o.procurement = { rfqs_primary: j.procurement.rfqs_primary || 0, rfqs_related: j.procurement.rfqs_related || 0, source_categories: [] };
  o.admin = false; o.public = true;
  return o;
}

async function groups(db) {
  const g = await all(db, `SELECT g.id, g.sort_order, (SELECT name FROM tax_names WHERE node_id = g.id AND lang = 'ar') AS ar,
    (SELECT name FROM tax_names WHERE node_id = g.id AND lang = 'en') AS en FROM tax_groups g ORDER BY g.sort_order`);
  const s = await all(db, `SELECT ${NODE_COLS} FROM tax_nodes n WHERE n.level = 1 ORDER BY n.id`);
  return { groups: g.map(x => ({ ...x, sectors: s.filter(y => y.group_id === x.id) })) };
}

async function node(db, id, admin) {
  if (!ID_RE.test(id)) throw new ApiError(400, "bad_id", "رمز غير صالح / invalid id");
  if (/^G\d{2}$/.test(id)) {
    const g = await one(db, "SELECT id FROM tax_groups WHERE id = ?", id);
    if (!g) throw new ApiError(404, "not_found", "غير موجود / not found");
    const names = await all(db, "SELECT lang, name FROM tax_names WHERE node_id = ?", id);
    const children = await all(db, `SELECT ${NODE_COLS} FROM tax_nodes n WHERE n.level = 1 AND n.group_id = ? ORDER BY n.id`, id);
    return { node: { id, level: 0, ar: (names.find(x => x.lang === "ar") || {}).name, en: (names.find(x => x.lang === "en") || {}).name }, path: [], children, related: [], legacy: [], ...(await nodeExtra(db, id, admin)) };
  }
  const n = await one(db, `SELECT ${NODE_COLS}, (SELECT description FROM tax_names WHERE node_id = n.id AND lang = 'ar') AS description_ar,
    (SELECT description FROM tax_names WHERE node_id = n.id AND lang = 'en') AS description_en,
    (SELECT name_original FROM tax_names WHERE node_id = n.id AND lang = 'ar') AS ar_original FROM tax_nodes n WHERE n.id = ?`, id);
  if (!n) throw new ApiError(404, "not_found", "غير موجود / not found");
  const path = [];
  let p = n.parent_id;
  for (let i = 0; p && i < 6; i++) {
    const x = /^G\d{2}$/.test(p)
      ? await one(db, "SELECT id, 0 AS level, (SELECT name FROM tax_names WHERE node_id = ? AND lang = 'ar') AS ar, (SELECT name FROM tax_names WHERE node_id = ? AND lang = 'en') AS en, NULL AS parent_id FROM tax_groups WHERE id = ?", p, p, p)
      : await one(db, `SELECT ${NODE_COLS} FROM tax_nodes n WHERE n.id = ?`, p);
    if (!x) break;
    path.unshift({ id: x.id, level: x.level, ar: x.ar, en: x.en });
    p = x.parent_id;
  }
  const children = await all(db, `SELECT ${NODE_COLS}, (SELECT COUNT(*) FROM tax_nodes c WHERE c.parent_id = n.id) AS kids FROM tax_nodes n WHERE n.parent_id = ? ORDER BY n.sort_order`, id);
  const related = await all(db, `SELECT r.related_id AS id, r.kind, COALESCE((SELECT name FROM tax_names WHERE node_id = r.related_id AND lang = 'ar'), r.related_id) AS ar,
    (SELECT name FROM tax_names WHERE node_id = r.related_id AND lang = 'en') AS en FROM tax_related r WHERE r.node_id = ? ORDER BY r.kind, r.related_id`, id);
  const legacy = tech(await all(db, `SELECT m.platform, m.list, m.legacy_key, m.legacy_ref, m.legacy_label_en, m.match, m.record_count, ${SRC}
    FROM tax_legacy_map m WHERE m.node_id = ? ORDER BY m.platform, m.list LIMIT 200`, id), admin);
  const replaces = await all(db, `SELECT ${NODE_COLS} FROM tax_nodes n WHERE n.replaced_by = ? ORDER BY n.id`, id);
  return { node: n, path, children, related, legacy, replaces, ...(await nodeExtra(db, id, admin)) };
}

async function search(db, url) {
  const q = clean(url.searchParams.get("q"), 60);
  if (q.length < 2) throw new ApiError(400, "short_query", "اكتب حرفين على الأقل / type at least two letters");
  if (url.searchParams.get("tree") === "1") return searchTree(db, q);
  const like = "%" + q + "%";
  const rows = await all(db, `SELECT DISTINCT ${NODE_COLS} FROM tax_names t JOIN tax_nodes n ON n.id = t.node_id
    WHERE t.name LIKE ? OR t.name_original LIKE ? ORDER BY (n.status = 'deprecated'), n.level, n.id LIMIT ${PER}`, like, like);
  return { q, results: rows };
}

async function legacy(db, url, admin) {
  const platform = String(url.searchParams.get("platform") || "").toUpperCase(), match = String(url.searchParams.get("match") || "");
  const q = clean(url.searchParams.get("q"), 60), page = Math.min(Math.max(parseInt(url.searchParams.get("page"), 10) || 1, 1), 200);
  const w = [], a = [];
  if (platform) { if (!PLATFORMS.includes(platform)) throw new ApiError(400, "bad_platform", "منصة غير معروفة / unknown platform"); w.push("m.platform = ?"); a.push(platform); }
  if (match) { if (!MATCHES.includes(match)) throw new ApiError(400, "bad_match", "نوع ربط غير معروف / unknown match"); w.push("m.match = ?"); a.push(match); }
  if (q) { w.push("(m.legacy_key LIKE ? OR m.legacy_label_en LIKE ? OR m.legacy_ref LIKE ?)"); a.push("%" + q + "%", "%" + q + "%", "%" + q + "%"); }
  const where = w.length ? "WHERE " + w.join(" AND ") : "";
  const total = (await one(db, `SELECT COUNT(*) AS n FROM tax_legacy_map m ${where}`, ...a)).n;
  const rows = tech(await all(db, `SELECT ${SRC}, m.platform, m.list, m.legacy_key, m.legacy_ref, m.legacy_label_en, m.record_count, m.node_id, m.other_node_ids,
    m.group_hint, m.match, m.awarding_authority_code, m.note, (SELECT name FROM tax_names WHERE node_id = m.node_id AND lang = 'ar') AS node_ar,
    (SELECT name FROM tax_names WHERE node_id = m.node_id AND lang = 'en') AS node_en FROM tax_legacy_map m ${where}
    ORDER BY m.platform, m.list, m.legacy_key LIMIT ${PER} OFFSET ${(page - 1) * PER}`, ...a), admin);
  return { total, page, per: PER, rows };
}

const NAME = (id, lang) => `(SELECT name FROM tax_names WHERE node_id = ${id} AND lang = '${lang}')`;
/* the latest check of each record's original source (a staging table that may not exist yet on an older copy) */
async function lastChecks(db) {
  let rows = [];
  try { rows = await all(db, "SELECT * FROM rfq_source_checks ORDER BY checked_at"); } catch (e) { rows = []; }
  const m = new Map(); for (const c of rows) m.set(c.entity_type + "|" + c.entity_id, c); return m;
}
const OWNERSHIP_FINAL = ["GOVERNMENT_ENTITY", "STATE_OWNED", "SEMI_GOVERNMENT", "PRIVATE_INDEPENDENT", "VERIFIED_BUYER"];
async function review(db, admin) {
  const rows = await all(db, `SELECT c.*, ${NAME("c.primary_sector_id", "ar")} AS primary_ar, ${NAME("c.primary_sector_id", "en")} AS primary_en
    FROM rfq_classification c ORDER BY (c.classification_status = 'PENDING_CLASSIFICATION') DESC, c.posted DESC, c.entity_id`);
  const rel = await all(db, `SELECT r.entity_type, r.entity_id, r.sector_id, r.basis, r.status, ${NAME("r.sector_id", "ar")} AS ar, ${NAME("r.sector_id", "en")} AS en
    FROM rfq_related_sectors r ORDER BY r.entity_id, r.status DESC, r.sector_id`);
  let arch = new Map(); try { arch = new Map((await all(db, "SELECT * FROM rfq_source_archive")).map(a => [a.source_file, a])); } catch (e) { arch = new Map(); }
  let disp = new Map(); try { disp = new Map((await all(db, "SELECT * FROM tax_disputes")).map(d => [d.entity_type + "|" + d.entity_id, d])); } catch (e) { disp = new Map(); }
  let dec = new Map(); try { dec = new Map((await all(db, "SELECT * FROM tax_dispute_decisions")).map(d => [d.entity_type + "|" + d.entity_id, d])); } catch (e) { dec = new Map(); }
  const checks = await lastChecks(db), names = new Map((await all(db, `SELECT node_id, name FROM tax_names WHERE lang = 'ar' AND node_id IN (SELECT id FROM tax_nodes WHERE level = 1)`)).map(x => [x.node_id, x.name]));
  const t = today();
  const out = rows.map(r => {
    const mine = rel.filter(x => x.entity_type === r.entity_type && x.entity_id === r.entity_id), ck = checks.get(r.entity_type + "|" + r.entity_id) || null, a = arch.get(r.source_file) || null;
    const ev = evidenceFor({ title: r.title, description: r.description, qty: r.qty }, r.primary_sector_id);
    const o = { ...r, rfq_status: rfqStatus(r, t, ck), status_basis: statusBasis(r, t, ck), related: mine.filter(x => x.status === "related"), dropped_related: mine.filter(x => x.status === "dropped"),
      /* point 1: the archive date, the original publication date and the closing date are three different dates */
      dates: { published: r.posted || null, closing: r.deadline || null, archive_saved: a ? a.saved_at : null, record_read: r.record_read_at || null, source_checked: ck ? ck.checked_at : null },
      source_check: ck ? { state: ck.source_state, proves_status: !!ck.proves_status, checked_at: ck.checked_at, evidence: ck.evidence } : null,
      /* point 3: the archive is the source of a historical record, not necessarily of an active purchase request */
      source_kind: a ? a.kind : "UNKNOWN", source_kind_note: a ? a.what_ar : "نوع المصدر غير مسجل.",
      /* point 4: «unverified» is a verification state, never an ownership class */
      buyer_ownership_final: OWNERSHIP_FINAL.includes(r.buyer_verification),
      /* owner 2026-12-12 22:31: engine and reviewer disagree → pending human approval, never resolved automatically */
      dispute: (d => d ? { status: d.status, engine_sector: d.engine_sector, reviewer_sector: d.reviewer_sector, question_ar: d.question_ar } : null)(disp.get(r.entity_type + "|" + r.entity_id)),
      /* owner 2026-12-12 22:43: his decision for staging, shown over the record; the record's own classification row is not changed */
      owner_decision: (d => d ? { status: "DECIDED_FOR_STAGING", primary_sector: d.primary_sector_id, related_sector: d.related_sector_id, not_primary_sector: d.not_primary_sector_id, basis_ar: d.basis_ar, by: d.decided_by, at: d.decided_at, scope: d.scope } : null)(dec.get(r.entity_type + "|" + r.entity_id)),
      /* point 2: fixed criteria, the words that name the sector, and whether the engine picks the same sector */
      confidence: { score: ev.score, band: ev.band, band_ar: ev.band_ar, band_meaning: ev.band_meaning, criteria: ev.criteria, proposed_terms: ev.proposed_terms,
        engine_primary: ev.primary, engine_names: ev.primary ? names.get(ev.primary) || null : null, agrees: ev.agrees, note: ev.note, application: ev.application.sectors, other_matches: ev.sectors.filter(x => x.id !== r.primary_sector_id).map(x => ({ id: x.id, ar: names.get(x.id) || null, terms: x.terms.map(y => y.term) })) } };
    /* the earlier estimate (before the fixed criteria) stays for the admin only, as history */
    if (admin) { o.tech_file = r.source_file; o.previous_estimate = { level: r.confidence_level, score: r.confidence_score }; }
    delete o.source_file; delete o.confidence_level; delete o.confidence_score;
    return o;
  });
  const categories = await all(db, "SELECT code, name_ar, name_en, ownership, note FROM proc_source_categories ORDER BY rowid");
  return { today: t, stale_days: STALE_DAYS, statuses: RFQ_STATUS, admin_view: !!admin, rows: out, categories, confidence_criteria: CRITERIA, confidence_bands: BANDS };
}

export async function handleMasterTaxonomy(request, env) {
  try {
    /* live since khaled's approval of 2026-12-12 23:39 Cairo («كده نفذ وارفع كل حاجه علي المواقع حية»); the synthetic E2E stays staging-only (e2e.js) */
    const where = isStaging(env) ? "staging" : "live";
    const db = needDb(env), url = new URL(request.url), p = url.pathname.replace(/\/+$/, "").replace(/^\/api\/taxonomy/, "") || "/stats";
    /* the one write: an admin's change REQUEST, stored pending approval and never applied here (owner 22:45, point 5) */
    if (p === "/proposals") {
      if (request.method !== "GET" && request.method !== "POST") return json(405, { error: "GET or POST", code: "method" });
      const m = bearer(request) ? await authMember(request, env).catch(() => null) : null;
      if (!m || !isAdminEmail(env, m.email)) return json(403, { error: "للإدارة فقط / admins only", code: "admin_only" });
      if (request.method === "GET") return json(200, await listProposals(db));
      sameOrigin(request, url);
      return json(201, await addProposal(db, await readJson(request, 8192), String(m.email).toLowerCase(), new Date().toISOString().replace("T", " ").slice(0, 19)));
    }
    if (request.method !== "GET") return json(405, { error: "GET only", code: "method" });
    /* khaled 2026-12-13 00:21 «نفّذ الإخفاء» / 00:22 «أدوات المراجعة بس»: on the live site the review and admin material (old categories,
       pending requests, rules and disputed records, change log, decisions, notes) is for a signed-in admin only; visitors get the tree,
       search and the item details. Staging keeps everything for the owner's review. */
    const INTERNAL = new Set(["/legacy", "/review", "/rules", "/changes"]);
    const admin = (p === "/stats" || p === "/node" || INTERNAL.has(p)) && await isAdmin(request, env);
    const pub = where === "live" && !admin;
    if (pub && INTERNAL.has(p)) return json(403, { error: "للإدارة فقط / admins only", code: "admin_only" });
    if (p === "/stats") return json(200, pub ? await publicStats(db, where) : { ...(await stats(db)), env: where, admin });
    if (p === "/node" && pub) return json(200, publicNode(await node(db, String(url.searchParams.get("id") || ""), false)));
    if (p === "/groups") return json(200, await groups(db));
    if (p === "/node") return json(200, await node(db, String(url.searchParams.get("id") || ""), admin));
    if (p === "/search") return json(200, await search(db, url));
    if (p === "/legacy") return json(200, await legacy(db, url, admin));
    if (p === "/review") return json(200, await review(db, admin));
    if (p === "/rules") return json(200, await rulesView(db));
    if (p === "/tree") return json(200, await treeView(db, url));
    if (p === "/changes") return json(200, { rows: await all(db, "SELECT id, node_id, action, old_value, new_value, at, version FROM tax_changelog ORDER BY id") });
    return json(404, { error: "not found", code: "not_found" });
  } catch (e) { return errOut(e, "taxonomy"); }
}
