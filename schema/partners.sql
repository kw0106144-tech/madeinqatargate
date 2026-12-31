-- «شراكات صناعية» (Industrial partnerships, functions/_lib/partners.js; owner 2026-12-31: «ضيفها في منصات المناقصات وميد إن»).
-- A member posts that he looks for a partner (an alliance to bid for a tender, idle or needed production capacity, an export agent, an
-- expansion partner); the platform team reviews every post in /admin before it goes live; other members ask to join with a short message
-- (never contact details); once the poster accepts, the team introduces the two sides.
-- Applied by the deploy workflow with every schema/*.sql: CREATE … IF NOT EXISTS only (deploy/check_schema.py), safe to re-run.
-- Until these tables exist the API answers 503 partners_off; the owner's switch (partner_settings k = 'on', v = '1') is OFF while the row
-- is missing, so nothing is shown before the owner turns it on from /admin «شراكات صناعية».
CREATE TABLE IF NOT EXISTS partner_posts (
  id           TEXT PRIMARY KEY,                -- pp-<10 hex>
  member_id    TEXT NOT NULL,                   -- members.id of the poster (never shown on the board)
  kind         TEXT NOT NULL,                   -- tender_alliance | capacity_offer | capacity_need | export_agent | expansion
  title        TEXT NOT NULL,
  body         TEXT NOT NULL,
  needs        TEXT NOT NULL DEFAULT '',
  offers       TEXT NOT NULL DEFAULT '',
  sector       TEXT NOT NULL DEFAULT '',        -- a sector slug of partners.js COUNTRY.sectors
  region       TEXT NOT NULL DEFAULT '',        -- a municipality code (DOH RAY WAK KHO SHA USL DAA SHH)
  tender_ref   TEXT NOT NULL DEFAULT '',        -- a tender / RFQ page of this site (/opportunity#<id>), optional
  closing      TEXT NOT NULL DEFAULT '',        -- YYYY-MM-DD (Qatar date), optional
  status       TEXT NOT NULL DEFAULT 'pending', -- pending | live | rejected | closed | deleted
  review_note  TEXT NOT NULL DEFAULT '',        -- the team's reason for a rejection (the member sees it)
  reviewed_by  TEXT NOT NULL DEFAULT '',
  reviewed_at  TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  expires_at   TEXT NOT NULL                    -- the end of the closing day in Qatar, else 60 days after the post
);
CREATE INDEX IF NOT EXISTS partner_posts_status ON partner_posts(status, created_at);
CREATE INDEX IF NOT EXISTS partner_posts_member ON partner_posts(member_id, created_at);
CREATE TABLE IF NOT EXISTS partner_requests (
  id           TEXT PRIMARY KEY,                -- pr-<10 hex>
  post_id      TEXT NOT NULL,
  from_member  TEXT NOT NULL,                   -- members.id of the member who asks to join
  message      TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'sent',    -- sent | accepted | declined | withdrawn
  created_at   TEXT NOT NULL,
  decided_at   TEXT NOT NULL DEFAULT '',
  UNIQUE (post_id, from_member)
);
CREATE INDEX IF NOT EXISTS partner_requests_post ON partner_requests(post_id, created_at);
CREATE INDEX IF NOT EXISTS partner_requests_from ON partner_requests(from_member, created_at);
-- the owner's switch of the board: k = 'on', v = '1' (on) | '0' (off); a missing row = off
CREATE TABLE IF NOT EXISTS partner_settings (
  k           TEXT PRIMARY KEY,
  v           TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  updated_by  TEXT NOT NULL DEFAULT ''
);
