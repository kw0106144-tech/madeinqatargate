-- «رسائل عبر المنصة» — the automatic relay of messages between a buyer and a supplier (owner decision 2026-12-03: «اه» to «رد المشتري
-- على عرض السعر بيوصل لإيميل المنصة والفريق بينقله بإيده. أبني نقل تلقائي؟»). functions/_lib/relay.js:
--   * one thread per request and supplier (a registered member who answered the request from his dashboard «طلبات واردة لي»);
--   * the buyer writes from his tracking page (the signed link of his e-mails), the supplier from his dashboard; or either side simply
--     replies to the platform's e-mail: its Reply-To / subject carry the thread's signed token, worker-inbox/ queues the reply and
--     functions/_lib/inbox-auto.js hands it here instead of the automatic answer;
--   * a message that carries a contact (phone, e-mail, link, social handle, «واتساب / اتصل + digits») is refused whole
--     (functions/_lib/contacts.js), nothing is stored or sent; the other side gets an e-mail with the text and the link back to its page,
--     never the writer's address.
-- Additive and idempotent only (CREATE … IF NOT EXISTS), applied by the deploy workflow on every deploy. Until it is applied the message
-- endpoints answer 503 relay_off, the pages show no message box and the quote e-mail keeps the team's mailbox in Reply-To.
CREATE TABLE IF NOT EXISTS relay_threads (
  id           TEXT PRIMARY KEY,                       -- random 16 (lower case: it travels in an e-mail address)
  inquiry_ref  TEXT NOT NULL,                          -- inquiries.ref (kind rfq)
  member_id    TEXT NOT NULL,                          -- members.id of the supplier
  created_at   TEXT NOT NULL,
  last_at      TEXT NOT NULL DEFAULT '',               -- the latest message
  UNIQUE (inquiry_ref, member_id)
);
CREATE INDEX IF NOT EXISTS relay_threads_member ON relay_threads(member_id, last_at);
CREATE TABLE IF NOT EXISTS relay_messages (
  id           TEXT PRIMARY KEY,                       -- random 16
  thread_id    TEXT NOT NULL,                          -- relay_threads.id
  inquiry_ref  TEXT NOT NULL,
  side         TEXT NOT NULL,                          -- buyer | supplier (who wrote it)
  body         TEXT NOT NULL,                          -- the text as relayed (no contact: refused before it is stored)
  via          TEXT NOT NULL DEFAULT 'web',            -- web | email
  src_key      TEXT NOT NULL DEFAULT '',               -- 'inbox:<inbox_queue.id>' for an e-mail reply (relayed once), else ''
  notified     INTEGER NOT NULL DEFAULT 0,             -- 1 when the other side's e-mail went out (the provider returned an id)
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS relay_messages_thread ON relay_messages(thread_id, created_at);
CREATE INDEX IF NOT EXISTS relay_messages_day ON relay_messages(created_at);
CREATE UNIQUE INDEX IF NOT EXISTS relay_messages_src ON relay_messages(src_key) WHERE src_key != '';
