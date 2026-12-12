-- Owner review 2026-12-12 22:07 (Cairo), point 1 and PHASE 1 of the end-to-end staging test: a request is called expired or cancelled
-- ONLY when its original source says so. Every check of an original source is kept here with what was seen and when; the request's own
-- status (functions/_lib/master-taxonomy.js rfqStatus) reads the latest one. No check = «قديم – غير متحقق من الحالة الحالية».
-- Staging only (applied by deploy/ci-deploy.sh to the -staging D1 only). Adds tables and rows; changes nothing that exists.
CREATE TABLE IF NOT EXISTS rfq_source_checks (entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, checked_at TEXT NOT NULL,
  source_state TEXT NOT NULL CHECK(source_state IN ('OPEN','CLOSED','CANCELLED','AWARDED','ARCHIVED_RECORD','NOT_FOUND','REDIRECTS_TO_LIST','UNREACHABLE')),
  proves_status INTEGER NOT NULL DEFAULT 0 CHECK(proves_status IN (0,1)),
  url TEXT, evidence TEXT NOT NULL, checked_by TEXT NOT NULL, PRIMARY KEY(entity_type, entity_id, checked_at));
-- the archive a historical record was read from: the date the copy was saved is NOT the request's publication or closing date
CREATE TABLE IF NOT EXISTS rfq_source_archive (source_file TEXT PRIMARY KEY, saved_at TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('HISTORICAL_ARCHIVE','LIVE_SOURCE')),
  what_ar TEXT NOT NULL, what_en TEXT NOT NULL);
INSERT OR IGNORE INTO rfq_source_archive (source_file, saved_at, kind, what_ar, what_en) VALUES ('data/oldrfq.js', '2026-12-12', 'HISTORICAL_ARCHIVE',
  'أرشيف طلبات عروض الأسعار من موقع المنصة السابق، حُفظت نسخته في المنصة الجديدة يوم 2026-12-12. هو مصدر لسجل تاريخي، وليس بالضرورة مصدراً لطلب شراء نشط.',
  'Archive of RFQs from the platform''s former site, copied into the new platform on 2026-12-12. A source of a historical record, not necessarily of an active purchase request.');
-- the one original link opened so far (v0.3 evidence, 2026-12-12): it leads to a general list page, which proves neither open nor closed
INSERT OR IGNORE INTO rfq_source_checks (entity_type, entity_id, checked_at, source_state, proves_status, url, evidence, checked_by) VALUES ('uae_oldrfq', '013781', '2026-12-12',
  'REDIRECTS_TO_LIST', 0, 'https://madeinuaegate.ae/tenders/rfq-supply-of-tuff-pads-23-8-2026-013781/',
  'فُتح الرابط الأصلي يوم 2026-12-12 فحوّل إلى صفحة قائمة عامة. الصفحة لا تذكر أن الطلب انتهى أو أُلغي أو تمت ترسيته، فلا يثبت ذلك حالته الحالية.', 'claude (v0.3 evidence)');
-- the owner's review of 2026-12-12 22:07 in the change log (revision 0.3-r2, staging only, approved by nobody yet)
INSERT OR IGNORE INTO tax_versions (version, status, approved_for, approved_by, approved_at, note) VALUES ('0.3-r2', 'staging_review_fixes', 'staging', NULL, NULL,
  'ملاحظات خالد 12-12 22:07: حالة الطلب بدليل من المصدر فقط، ومعايير ثقة ثابتة، وفصل تواريخ الأرشيف والنشر والإغلاق، والأرشيف مصدر سجل تاريخي. لا اعتماد تلقائي.');
INSERT OR IGNORE INTO tax_changelog (id, node_id, action, old_value, new_value, by_email, at, version) VALUES
  (34, 'طلبات الإمارات الـ36', 'حالة الطلب', 'منتهي أو ملغى عند مرور تاريخ الإغلاق', 'قديم – غير متحقق من الحالة الحالية، إلا بدليل من المصدر الأصلي (ملاحظة خالد 1)', NULL, '2026-12-12 22:07:00', '0.3-r2'),
  (35, 'طلبات الإمارات الـ36', 'درجة الثقة', 'تقدير لكل طلب', 'ستة معايير ثابتة C1–C6 مجموعها 100، وحدود 80 / 60 / 40، والكلمات التي اختارت القطاع (ملاحظة خالد 2)', NULL, '2026-12-12 22:07:00', '0.3-r2'),
  (36, 'طلبات الإمارات الـ36', 'التواريخ والمصدر', 'تاريخ قراءة السجل فقط', 'تاريخ النشر الأصلي وتاريخ الإغلاق وتاريخ حفظ الأرشيف وتاريخ فحص المصدر منفصلة؛ الأرشيف مصدر سجل تاريخي (ملاحظة خالد 1 و3)', NULL, '2026-12-12 22:07:00', '0.3-r2');
