-- «الرد التلقائي على بريد المنصة» — the automatic answer to people who write to the platform's mailbox (owner 2026-11-29).
-- The mailbox stays on the owner's mail server; the server forwards a COPY of every message to inbox@reply.<site domain>, Cloudflare Email
-- Routing hands it to the small Worker worker-inbox/ (bound to this same database, no secrets), which writes ONE row here and pings
-- POST /api/mail/inbox-run. The site (functions/_lib/inbox-auto.js) claims the row, decides, sends at most one bilingual answer and marks
-- the row done with the reason. A finished row keeps NO personal data: the addresses, the subject, the headers, the text and the
-- attachment names are emptied when it is settled; what stays is the status, the reason, the day and a keyed hash of the answered
-- address (one answer per address per 7 days, the daily cap, the owner's daily report line).
-- Additive and idempotent only (CREATE … IF NOT EXISTS), applied by the deploy workflow on every deploy. Internal: never served as a file.
CREATE TABLE IF NOT EXISTS inbox_queue (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  msg_key      TEXT NOT NULL DEFAULT '',          -- SHA-256 of the Message-ID (a copy delivered twice is stored once); '' = none
  env_from     TEXT NOT NULL DEFAULT '',          -- the envelope sender (the forwarder's; never answered)
  env_to       TEXT NOT NULL DEFAULT '',          -- the envelope recipient (inbox@reply.<site domain>)
  from_addr    TEXT NOT NULL DEFAULT '',          -- the From header's address, lower case
  from_name    TEXT NOT NULL DEFAULT '',
  reply_to     TEXT NOT NULL DEFAULT '',          -- the first Reply-To address, lower case
  subject      TEXT NOT NULL DEFAULT '',
  headers      TEXT NOT NULL DEFAULT '',          -- JSON [[key, value], …] of the headers the decision reads, topmost first
  body         TEXT NOT NULL DEFAULT '',          -- the text part (or the HTML part as text), at most 20 KB
  attachments  TEXT NOT NULL DEFAULT '',          -- JSON [[file name, mime type, disposition], …] (names only, never a file)
  raw_size     INTEGER NOT NULL DEFAULT 0,
  received_at  TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending',   -- pending | claimed | sending | sent | skipped | failed
  reason       TEXT NOT NULL DEFAULT '',          -- sent, or why nothing was sent (own_address, robot_sender, bulk, dmarc_fail, phishing …)
  cls          TEXT NOT NULL DEFAULT '',          -- update | join | rfq | other
  reply_key    TEXT NOT NULL DEFAULT '',          -- keyed hash of the answered address
  day          TEXT NOT NULL DEFAULT '',          -- the platform's local day of the answer (the daily cap)
  mail_id      TEXT NOT NULL DEFAULT '',
  claimed_at   TEXT NOT NULL DEFAULT '',
  done_at      TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS inbox_queue_status ON inbox_queue(status, id);
CREATE INDEX IF NOT EXISTS inbox_queue_reply ON inbox_queue(reply_key, done_at);
CREATE INDEX IF NOT EXISTS inbox_queue_day ON inbox_queue(day, status);
CREATE INDEX IF NOT EXISTS inbox_queue_received ON inbox_queue(received_at);
CREATE UNIQUE INDEX IF NOT EXISTS inbox_queue_msg ON inbox_queue(msg_key) WHERE msg_key != '';
