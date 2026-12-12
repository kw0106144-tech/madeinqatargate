-- Made in master taxonomy (owner 2026-12-12, Command 4), schema v0.3. deploy/ci-deploy.sh applies schema-taxonomy/*.sql on the staging copy
-- and, since khaled's approval of 2026-12-12 23:39 (Cairo) «كده نفذ وارفع كل حاجه علي المواقع حية», on the live database too, after
-- the full backup it takes before any schema step. v0.3 was approved for staging at 21:18 (Cairo) the same day.
-- Additive only: CREATE ... IF NOT EXISTS and INSERT OR IGNORE (deploy/check_schema.py). Nothing here changes an existing table.
CREATE TABLE IF NOT EXISTS tax_groups (id TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'proposed', sort_order INTEGER);
CREATE TABLE IF NOT EXISTS tax_nodes (
  id TEXT PRIMARY KEY, parent_id TEXT, level INTEGER NOT NULL CHECK(level BETWEEN 1 AND 5),
  group_id TEXT NOT NULL, primary_sector_id TEXT, status TEXT NOT NULL DEFAULT 'proposed' CHECK(status IN('proposed','approved','deprecated')),
  source TEXT NOT NULL, version TEXT NOT NULL, replaced_by TEXT, deprecated_in TEXT, approval_note TEXT, hs TEXT, isic TEXT, sort_order INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT);
CREATE INDEX IF NOT EXISTS ix_tax_nodes_parent ON tax_nodes(parent_id);
CREATE TABLE IF NOT EXISTS tax_names (node_id TEXT NOT NULL, lang TEXT NOT NULL, name TEXT NOT NULL, description TEXT, name_original TEXT, PRIMARY KEY(node_id, lang));
CREATE TABLE IF NOT EXISTS tax_related (node_id TEXT NOT NULL, related_id TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'related', PRIMARY KEY(node_id, related_id, kind));
CREATE TABLE IF NOT EXISTS tax_assignments (
  entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, node_id TEXT NOT NULL, is_primary INTEGER NOT NULL DEFAULT 0,
  assigned_by TEXT, assigned_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(entity_type, entity_id, node_id));
CREATE INDEX IF NOT EXISTS ix_tax_assign_node ON tax_assignments(node_id, entity_type);
CREATE TABLE IF NOT EXISTS tax_legacy_map (platform TEXT NOT NULL, list TEXT NOT NULL, legacy_key TEXT NOT NULL, legacy_ref TEXT, legacy_label_en TEXT NOT NULL DEFAULT '',
  source_repo TEXT, source_file TEXT, source_line INTEGER, record_count INTEGER, node_id TEXT, other_node_ids TEXT, group_hint TEXT,
  match TEXT NOT NULL CHECK(match IN('exact','broader','narrower','partial','none','excluded')), awarding_authority_code TEXT, note TEXT, version TEXT,
  PRIMARY KEY(platform, list, legacy_key, legacy_label_en));
-- Awarding Authority Classification: separate dimension (from Egypt AG_SECTOR), NOT part of the sector taxonomy
CREATE TABLE IF NOT EXISTS tax_awarding_authority (code TEXT PRIMARY KEY, name_ar TEXT NOT NULL, name_en TEXT NOT NULL,
  legacy_platform TEXT, legacy_list TEXT, legacy_key TEXT, status TEXT NOT NULL DEFAULT 'proposed' CHECK(status IN('proposed','approved','deprecated')));
CREATE TABLE IF NOT EXISTS tax_awarding_links (entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, aa_code TEXT NOT NULL REFERENCES tax_awarding_authority(code),
  assigned_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(entity_type, entity_id, aa_code));
CREATE TABLE IF NOT EXISTS tax_changelog (id INTEGER PRIMARY KEY AUTOINCREMENT, node_id TEXT, action TEXT NOT NULL, old_value TEXT, new_value TEXT, by_email TEXT, at TEXT NOT NULL DEFAULT (datetime('now')), version TEXT);
-- Procurement source categories (khaled 12-12 18:00): keep all records, separate by buyer ownership and source. Nothing deleted for being outside private scope.
CREATE TABLE IF NOT EXISTS buyer_ownership (buyer_id TEXT PRIMARY KEY,
  ownership TEXT NOT NULL DEFAULT 'UNVERIFIED' CHECK(ownership IN('GOVERNMENT','SEMI_GOVERNMENT','STATE_OWNED','PRIVATE_INDEPENDENT','UNVERIFIED')),
  evidence TEXT, source_url TEXT, verified_by TEXT, verified_at TEXT);
CREATE TABLE IF NOT EXISTS procurement_classification (entity_type TEXT NOT NULL, entity_id TEXT NOT NULL,
  source_category TEXT NOT NULL DEFAULT 'UNVERIFIED' CHECK(source_category IN('GOVERNMENT_PROCUREMENT','SEMI_GOVERNMENT_PROCUREMENT','STATE_OWNED_CORPORATE_PROCUREMENT','PRIVATE_SECTOR_PROCUREMENT','UNVERIFIED')),
  procurement_channel TEXT, buyer_id TEXT, buyer_ownership TEXT, evidence TEXT, status TEXT NOT NULL DEFAULT 'proposed', verified_by TEXT, verified_at TEXT,
  PRIMARY KEY(entity_type, entity_id));
CREATE INDEX IF NOT EXISTS ix_proc_class_cat ON procurement_classification(source_category);
-- which version is loaded and what the owner approved it for (approved_for = 'staging' until he approves production)
CREATE TABLE IF NOT EXISTS tax_versions (version TEXT PRIMARY KEY, status TEXT NOT NULL, approved_for TEXT, approved_by TEXT, approved_at TEXT,
  note TEXT, loaded_at TEXT NOT NULL DEFAULT (datetime('now')));
-- per-record classification proposals waiting for the team (never shown as a confirmed classification)
CREATE TABLE IF NOT EXISTS tax_assignment_review (entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, proposed_node_id TEXT, related_ids TEXT,
  status TEXT NOT NULL CHECK(status IN('PROPOSED_PENDING_REVIEW','PENDING_CLASSIFICATION','APPROVED','REJECTED')),
  confidence TEXT, basis TEXT, evidence TEXT, reasoning TEXT, flag TEXT, title TEXT, posted TEXT, deadline TEXT, source_url TEXT,
  original_category TEXT, version TEXT, reviewed_by TEXT, reviewed_at TEXT, PRIMARY KEY(entity_type, entity_id));
CREATE INDEX IF NOT EXISTS ix_tax_review_status ON tax_assignment_review(status);
-- the four procurement source categories (+ UNVERIFIED) and the buyer ownership classes, as reference rows
CREATE TABLE IF NOT EXISTS proc_source_categories (code TEXT PRIMARY KEY, name_ar TEXT NOT NULL, name_en TEXT NOT NULL, ownership TEXT, note TEXT);
CREATE TABLE IF NOT EXISTS buyer_ownership_classes (code TEXT PRIMARY KEY, name_ar TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ix_tax_nodes_group ON tax_nodes(group_id, level);
CREATE INDEX IF NOT EXISTS ix_tax_legacy_node ON tax_legacy_map(node_id);
CREATE INDEX IF NOT EXISTS ix_tax_related_rel ON tax_related(related_id);
-- owner review 2026-12-12 21:37 (A-F): readable source names (file paths stay in the admin technical view), one primary sector per request
-- with optional related sectors and their evidence, buyer verification kept apart from the request's own status
CREATE TABLE IF NOT EXISTS tax_source_names (platform TEXT NOT NULL, list TEXT NOT NULL, country_ar TEXT NOT NULL, country_en TEXT NOT NULL,
  name_ar TEXT NOT NULL, name_en TEXT NOT NULL, PRIMARY KEY(platform, list));
CREATE TABLE IF NOT EXISTS rfq_classification (entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, country TEXT NOT NULL,
  source_name_ar TEXT NOT NULL, source_name_en TEXT NOT NULL, source_file TEXT, source_url TEXT, source_record_id TEXT NOT NULL,
  title TEXT, description TEXT, posted TEXT, deadline TEXT, qty TEXT,
  buyer_name TEXT, named_entity TEXT, named_role TEXT,
  buyer_verification TEXT NOT NULL DEFAULT 'UNVERIFIED_BUYER' CHECK(buyer_verification IN('VERIFIED_BUYER','UNVERIFIED_BUYER','OWNERSHIP_UNVERIFIED','GOVERNMENT_ENTITY','STATE_OWNED','SEMI_GOVERNMENT','PRIVATE_INDEPENDENT')),
  buyer_basis TEXT, procurement_source_category TEXT NOT NULL DEFAULT 'UNVERIFIED',
  primary_sector_id TEXT, classification_status TEXT NOT NULL CHECK(classification_status IN('PROPOSED_PENDING_REVIEW','PENDING_CLASSIFICATION','APPROVED','REJECTED')),
  rationale TEXT, confidence_level TEXT, confidence_score INTEGER CHECK(confidence_score IS NULL OR confidence_score BETWEEN 0 AND 100), evidence TEXT,
  rfq_verified INTEGER NOT NULL DEFAULT 0, source_verified_at TEXT, record_read_at TEXT, data_issue TEXT, version TEXT,
  PRIMARY KEY(entity_type, entity_id));
CREATE TABLE IF NOT EXISTS rfq_related_sectors (entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, sector_id TEXT NOT NULL, basis TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'related' CHECK(status IN('related','dropped')), PRIMARY KEY(entity_type, entity_id, sector_id));
