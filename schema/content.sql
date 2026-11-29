-- «تعديلات الموقع» — the owner's site edits without a deploy (owner 2026-11-29; functions/_lib/content.js). One row per edit: a draft from
-- /admin, then published (live at once through GET /api/overlay and data/mig-overlay.js, and in the generated pages from the next deploy:
-- deploy/build.sh → tools/overlay_bake.py), then possibly reverted. Nothing here deletes a row of the data files: a hidden item stays in
-- its file and the overlay hides it. Applied by the deploy workflow on every deploy: CREATE … IF NOT EXISTS only (additive, idempotent).
CREATE TABLE IF NOT EXISTS site_edits (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  coll          TEXT NOT NULL,                          -- setting | company | product | news | tender | rfq
  item_key      TEXT NOT NULL,                          -- the setting's key, the item's key (x:<slug>, m:<url>, <url>, <reference>), adm:<id> for an added item
  op            TEXT NOT NULL CHECK (op IN ('set', 'hide', 'add')),
  data_json     TEXT NOT NULL DEFAULT '{}',             -- the validated fields (public text only)
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'reverted', 'discarded')),
  note          TEXT NOT NULL DEFAULT '',
  created_by    TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL,
  published_by  TEXT NOT NULL DEFAULT '',
  published_at  TEXT NOT NULL DEFAULT '',
  reverted_by   TEXT NOT NULL DEFAULT '',
  reverted_at   TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS site_edits_live ON site_edits(status, coll, item_key);
