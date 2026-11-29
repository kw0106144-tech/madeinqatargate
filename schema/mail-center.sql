-- The platform's mail centre (owner decisions 2026-11-28): buyer requests routed to the matching companies, the 10:00 daily report
-- of every registered member, the owner's daily report, the stop links and the instant alerts to info@. Used by
-- functions/_lib/mail-center.js, rfq-route.js, member-daily.js, owner-report.js. Additive and idempotent only (CREATE … IF NOT EXISTS),
-- applied by the deploy workflow on every deploy. Internal tables: they are read only by the Functions, never served as files.

-- every e-mail the platform sent (or tried to send): the owner's daily report lists the day's rows. Internal only (the owner's own inbox).
CREATE TABLE IF NOT EXISTS mail_log (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  day          TEXT NOT NULL,                   -- YYYY-MM-DD, Qatar time
  kind         TEXT NOT NULL DEFAULT '',        -- rfq_full | rfq_teaser | member_daily | jassim_daily | rfq_reply | owner_report | alert | signin_code | inquiry | …
  to_email     TEXT NOT NULL DEFAULT '',
  company      TEXT NOT NULL DEFAULT '',
  what         TEXT NOT NULL DEFAULT '',        -- one line: what was sent (never a sign-in code)
  status       TEXT NOT NULL DEFAULT '',        -- sent | failed
  provider_id  TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS mail_log_day ON mail_log(day, id);

-- the stop links: an address that pressed «إيقاف» for one kind of e-mail never gets that kind again
CREATE TABLE IF NOT EXISTS mail_stops (
  to_email    TEXT NOT NULL,                    -- lower case
  kind        TEXT NOT NULL,                    -- daily | requests | teaser
  company     TEXT NOT NULL DEFAULT '',
  stopped_at  TEXT NOT NULL,
  PRIMARY KEY (to_email, kind)
);

-- a buyer request (inquiries.kind = 'rfq') routed to one recipient: claimed BEFORE the e-mail goes out, so nobody gets one twice
CREATE TABLE IF NOT EXISTS rfq_routes (
  inquiry_ref  TEXT NOT NULL,
  to_email     TEXT NOT NULL,                   -- lower case
  member_id    TEXT NOT NULL DEFAULT '',        -- '' = a directory company (teaser only)
  company      TEXT NOT NULL DEFAULT '',
  tier         TEXT NOT NULL,                   -- full | teaser
  day          TEXT NOT NULL,                   -- Qatar day of the routing (the daily cap of teasers)
  status       TEXT NOT NULL DEFAULT 'claimed', -- claimed | sent | failed
  mail_id      TEXT NOT NULL DEFAULT '',
  replies      INTEGER NOT NULL DEFAULT 0,      -- the member's answers sent through the platform
  replied_at   TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL,
  PRIMARY KEY (inquiry_ref, to_email)
);
CREATE INDEX IF NOT EXISTS rfq_routes_member ON rfq_routes(member_id, created_at);
CREATE INDEX IF NOT EXISTS rfq_routes_day ON rfq_routes(day, tier);

-- the member's answers to a routed request (the text goes to the buyer by e-mail; kept for the member's dashboard)
CREATE TABLE IF NOT EXISTS rfq_replies (
  id           TEXT PRIMARY KEY,
  inquiry_ref  TEXT NOT NULL,
  member_id    TEXT NOT NULL,
  message      TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT '',        -- sent | failed
  mail_id      TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS rfq_replies_ref ON rfq_replies(inquiry_ref, member_id);

-- the 10:00 daily report of every registered member: one row per member and Qatar day, claimed before the e-mail goes out
CREATE TABLE IF NOT EXISTS member_daily (
  member_id   TEXT NOT NULL,
  day         TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT '',         -- claimed | sent | nothing_new | stopped | failed
  items       INTEGER NOT NULL DEFAULT 0,
  mail_id     TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  PRIMARY KEY (member_id, day)
);
CREATE TABLE IF NOT EXISTS member_daily_items (  -- what a member was already sent: never twice
  member_id   TEXT NOT NULL,
  item_key    TEXT NOT NULL,
  sent_at     TEXT NOT NULL,
  PRIMARY KEY (member_id, item_key)
);

-- the owner's daily report: one per Qatar day; snap = the hashed keys of everything published, to find what is new the next day
CREATE TABLE IF NOT EXISTS owner_reports (
  day         TEXT PRIMARY KEY,
  status      TEXT NOT NULL DEFAULT '',         -- claimed | sent | failed
  snap        TEXT NOT NULL DEFAULT '',
  mail_id     TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL
);

-- the instant alerts to info@ (a member stopped the daily e-mails; somebody could not register): also listed in the owner's report
CREATE TABLE IF NOT EXISTS mail_alerts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  day         TEXT NOT NULL,
  kind        TEXT NOT NULL,                    -- stop | register_help
  dedupe      TEXT NOT NULL DEFAULT '',         -- keyed hash: the same alert is sent once
  summary     TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS mail_alerts_day ON mail_alerts(day, kind);
CREATE UNIQUE INDEX IF NOT EXISTS mail_alerts_dedupe ON mail_alerts(dedupe) WHERE dedupe != '';

-- the follow-up of a buyer request (owner 2026-11-29 «مفيش ولا طلب اترد عليه»; functions/_lib/rfq-followup.js), one row per step, claimed
-- BEFORE its e-mail goes out so nothing is sent twice:
--   run      = the request's follow-up was done (its directory teasers ~10 minutes after it arrived, and the next two rows)
--   buyer    = the buyer of a request no registered member matched got the closest directory profiles + the tracking link (once)
--   team     = the team's inbox got who was invited and who has no usable address (once)
--   reminder = the one reminder teaser to a directory address 48 h after its first teaser (to_email = that address; in the daily cap)
CREATE TABLE IF NOT EXISTS rfq_followups (
  inquiry_ref  TEXT NOT NULL,
  kind         TEXT NOT NULL,                   -- run | buyer | team | reminder
  to_email     TEXT NOT NULL DEFAULT '',        -- lower case; '' for run / buyer / team
  day          TEXT NOT NULL,                   -- Qatar day (the reminders share the teasers' daily cap)
  status       TEXT NOT NULL DEFAULT 'claimed', -- claimed | sent | failed | done | none
  mail_id      TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL,
  PRIMARY KEY (inquiry_ref, kind, to_email)
);
CREATE INDEX IF NOT EXISTS rfq_followups_day ON rfq_followups(day, kind);
CREATE INDEX IF NOT EXISTS rfq_routes_teasers ON rfq_routes(member_id, tier, status, created_at);
