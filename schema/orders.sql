-- «الطلبيات» — the order lifecycle after a quote (owner decision 2026-11-29: «الطلبات لازم تتقدم ويترد عليها … عن طريق الداش بورد … يبعت
-- الكوتيشن من المنصة للمشتري ولو المشتري وافق يتبعت امر شراء وبعدها التسليم والتسلّم … واحنا كادارة يجيلنا ايه الطلبيات اللي تمت وحالتها
-- ومدي رضاء المشتري عن المنصة وعملاءها»). functions/_lib/orders.js:
--   * a quote reaches the buyer ONLY from a registered member's dashboard («طلبات واردة لي», POST /api/me/requests/reply with a price);
--   * the buyer (the signed tracking link of his e-mails) accepts ONE quote of the request or declines quotes;
--   * acceptance issues the purchase order PO-<ref> (one per request), e-mailed to both with its printable page and a PDF;
--   * the supplier marks it shipped then delivered from his dashboard; the buyer confirms receipt and rates the supplier and the platform;
--   * the owner's /admin and daily report read the pipeline and the ratings.
-- Prices come only from the member's quote. The buyer's e-mail / phone never appear on a purchase order.
-- Applied by the deploy workflow on every deploy: CREATE … IF NOT EXISTS only (additive, idempotent). Without these tables the order
-- endpoints answer 503 orders_off and the dashboard answers go to the buyer as before.
CREATE TABLE IF NOT EXISTS rfq_quotes (
  id            TEXT PRIMARY KEY,                       -- random 16
  inquiry_ref   TEXT NOT NULL,                          -- inquiries.ref (kind rfq)
  member_id     TEXT NOT NULL,                          -- members.id of the supplier (a registered member)
  supplier_name TEXT NOT NULL DEFAULT '',               -- his company at the time of the quote
  price         TEXT NOT NULL DEFAULT '',               -- as the member wrote it
  currency      TEXT NOT NULL DEFAULT '',
  moq           TEXT NOT NULL DEFAULT '',
  lead_time     TEXT NOT NULL DEFAULT '',
  validity      TEXT NOT NULL DEFAULT '',               -- YYYY-MM-DD or ''
  note          TEXT NOT NULL DEFAULT '',               -- the member's answer text
  reply_id      TEXT NOT NULL DEFAULT '',               -- rfq_replies.id
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS rfq_quotes_ref ON rfq_quotes(inquiry_ref, member_id, created_at);
CREATE TABLE IF NOT EXISTS quote_decisions (
  quote_id     TEXT PRIMARY KEY,                        -- rfq_quotes.id
  inquiry_ref  TEXT NOT NULL,
  decision     TEXT NOT NULL CHECK (decision IN ('accepted', 'declined')),
  reason       TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS quote_decisions_ref ON quote_decisions(inquiry_ref);
CREATE TABLE IF NOT EXISTS purchase_orders (
  id            TEXT PRIMARY KEY,                       -- random 16 (the printable page's signed link names it)
  po_no         TEXT NOT NULL UNIQUE,                   -- PO-<request ref>
  inquiry_ref   TEXT NOT NULL UNIQUE,                   -- one purchase order per request
  quote_id      TEXT NOT NULL,
  supplier_id   TEXT NOT NULL,
  supplier_name TEXT NOT NULL DEFAULT '',
  buyer_name    TEXT NOT NULL DEFAULT '',               -- snapshots: never an e-mail or a phone
  buyer_company TEXT NOT NULL DEFAULT '',
  about         TEXT NOT NULL DEFAULT '',
  items_json    TEXT NOT NULL DEFAULT '[]',
  terms_json    TEXT NOT NULL DEFAULT '{}',
  price         TEXT NOT NULL DEFAULT '',
  currency      TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'shipped', 'delivered', 'received')),
  ship_note     TEXT NOT NULL DEFAULT '',
  issued_at     TEXT NOT NULL,
  shipped_at    TEXT NOT NULL DEFAULT '',
  delivered_at  TEXT NOT NULL DEFAULT '',
  received_at   TEXT NOT NULL DEFAULT '',
  reminded_at   TEXT NOT NULL DEFAULT '',               -- the one reminder to confirm receipt / rate
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS purchase_orders_supplier ON purchase_orders(supplier_id, issued_at);
CREATE INDEX IF NOT EXISTS purchase_orders_status ON purchase_orders(status, delivered_at);
CREATE TABLE IF NOT EXISTS order_ratings (
  po_id            TEXT PRIMARY KEY,                    -- one rating per order
  inquiry_ref      TEXT NOT NULL,
  supplier_id      TEXT NOT NULL,
  supplier_stars   INTEGER NOT NULL CHECK (supplier_stars BETWEEN 1 AND 5),
  supplier_comment TEXT NOT NULL DEFAULT '',
  platform_stars   INTEGER NOT NULL CHECK (platform_stars BETWEEN 1 AND 5),
  platform_comment TEXT NOT NULL DEFAULT '',
  created_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS order_ratings_day ON order_ratings(created_at);
-- every write (and every CSV export) of the owner's /admin: who, what, before / after, when (functions/_lib/admin.js; «سجل العمليات»)
CREATE TABLE IF NOT EXISTS admin_audit (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  actor       TEXT NOT NULL,                            -- the signed-in admin's e-mail (an owner / team mailbox)
  action      TEXT NOT NULL,                            -- member_add | member_edit | member_plan | member_pause | member_resume | export …
  target      TEXT NOT NULL DEFAULT '',                 -- the member's e-mail, the export's name …
  before_json TEXT NOT NULL DEFAULT '',
  after_json  TEXT NOT NULL DEFAULT '',
  ip_hash     TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_audit_at ON admin_audit(created_at);
-- what the owner's /admin keeps about a member beyond members (functions/_lib/admin.js): his sector, region, products, the directory profile
-- he is, and a pause (paused = 1: no sign-in, no buyer requests; the plan and its end date stay as they are)
CREATE TABLE IF NOT EXISTS member_admin (
  member_id   TEXT PRIMARY KEY,                         -- members.id
  sector      TEXT NOT NULL DEFAULT '',
  region      TEXT NOT NULL DEFAULT '',                 -- the platform's region code (municipality)
  products    TEXT NOT NULL DEFAULT '',
  profile_url TEXT NOT NULL DEFAULT '',                 -- his directory profile on the site (a path such as /company.html#12), if any
  paused      INTEGER NOT NULL DEFAULT 0,
  note        TEXT NOT NULL DEFAULT '',                 -- the team's own note (never public)
  added_by    TEXT NOT NULL DEFAULT '',                 -- the admin who added him ('' = he registered himself)
  updated_at  TEXT NOT NULL
);
