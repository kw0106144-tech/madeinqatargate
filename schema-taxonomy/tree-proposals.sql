-- STAGING ONLY, additive (deploy/check_schema.py). The redesigned sector tree (owner 2026-12-12 22:45, point 5): an admin's change to
-- the taxonomy is a REQUEST waiting for approval. Nothing here changes tax_nodes, tax_names or tax_assignments, and no request is
-- applied automatically: approving one is a separate, owner-approved step (no automatic deletion, merge or reassignment).
CREATE TABLE IF NOT EXISTS tax_change_requests (id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK(kind IN ('ADD_CHILD','EDIT_NAMES','MOVE_NODE')), node_id TEXT NOT NULL, payload TEXT NOT NULL DEFAULT '{}', reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK(status IN ('PENDING_APPROVAL','APPROVED','REJECTED','WITHDRAWN')),
  requested_by TEXT NOT NULL, requested_at TEXT NOT NULL, decided_by TEXT, decided_at TEXT, decision_note TEXT);
CREATE INDEX IF NOT EXISTS ix_tax_change_requests_node ON tax_change_requests(node_id, status);
