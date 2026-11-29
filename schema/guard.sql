-- «حماية الموقع» (functions/_lib/guard.js): what data/guard.js reports — the kind of attempt (save / view source / developer tools /
-- save image) and the page's path, counted per day, browser family and a keyed daily visitor hash (never an IP address).
CREATE TABLE IF NOT EXISTS guard_hits (
  day       TEXT NOT NULL,                 -- YYYY-MM-DD (Qatar time); since 2026-11-29 the local hour YYYY-MM-DDTHH
  kind      TEXT NOT NULL,                 -- save | source | devtools_key | devtools_open | save_image | copier | probe | headless | burst
  page      TEXT NOT NULL,                 -- the path only
  ua        TEXT NOT NULL DEFAULT '',      -- browser family / tool, e.g. "Chrome · Windows" or "HTTrack"
  vis       TEXT NOT NULL DEFAULT '',      -- keyed hash of the network and the day (functions/_lib/db.js ipHash)
  n         INTEGER NOT NULL DEFAULT 1,
  first_at  TEXT NOT NULL,
  last_at   TEXT NOT NULL,
  PRIMARY KEY (day, kind, page, ua, vis)
);
CREATE INDEX IF NOT EXISTS guard_hits_last ON guard_hits(last_at);
