-- The permanent classification rule and the owner's decisions of 2026-12-12 22:31 (Cairo) on the end-to-end test report. STAGING ONLY,
-- additive only (deploy/check_schema.py). No taxonomy node is deleted, merged or changed: the decisions live in their own tables.
--   1. A PRODUCT has exactly one primary sector (the sector that manufactures it).
--   2. A SUPPLIER / FACTORY may have several verified business activities (tax_assignments entity_type 'member').
--   3. An APPLICATION / END USE (water, construction, energy...) never becomes the product's primary sector by itself.
CREATE TABLE IF NOT EXISTS tax_classification_rules (code TEXT PRIMARY KEY, sort_order INTEGER NOT NULL, name_ar TEXT NOT NULL, name_en TEXT NOT NULL,
  rule_ar TEXT NOT NULL, rule_en TEXT NOT NULL, decided_by TEXT NOT NULL, decided_at TEXT NOT NULL);
INSERT OR IGNORE INTO tax_classification_rules (code, sort_order, name_ar, name_en, rule_ar, rule_en, decided_by, decided_at) VALUES
  ('PRODUCT_PRIMARY', 1, 'تصنيف المنتج', 'Product classification',
   'المنتج له قطاع أساسي واحد فقط: القطاع الذي يصنّعه. لا يُكرر المنتج كمنتج أساسي في أكثر من قطاع.',
   'A product has exactly one primary sector, the sector that manufactures it. The same product is never primary in more than one sector.', 'khaled', '2026-12-12 22:31'),
  ('SUPPLIER_ACTIVITY', 2, 'نشاط المورد', 'Supplier activity',
   'المصنع أو المورد يمكن أن يعمل في عدة قطاعات وأنشطة متحقق منها.',
   'A factory or supplier may have several verified sectors and activities.', 'khaled', '2026-12-12 22:31'),
  ('APPLICATION_END_USE', 3, 'مجال الاستخدام', 'Application / end use',
   'استخدام المنتج في المياه أو الإنشاءات أو الطاقة لا يغيّر قطاع تصنيعه الأساسي تلقائياً، ويُربط بعلاقة منفصلة.',
   'Use in water, construction or energy never changes the product''s primary manufacturing sector by itself; it is a separate relation.', 'khaled', '2026-12-12 22:31');

-- Where the same product sits under more than one sector, which node is the product and what the others are. Nodes are kept as they are.
CREATE TABLE IF NOT EXISTS tax_product_roles (node_id TEXT PRIMARY KEY, canonical_node_id TEXT NOT NULL, sector_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('CANONICAL_PRODUCT','INDUSTRY_PROCUREMENT_RELATION','APPLICATION_END_USE')),
  basis_ar TEXT NOT NULL, decided_by TEXT NOT NULL, decided_at TEXT NOT NULL, version TEXT NOT NULL);
INSERT OR IGNORE INTO tax_product_roles (node_id, canonical_node_id, sector_id, role, basis_ar, decided_by, decided_at, version) VALUES
  ('S023.05.01.01.03', 'S023.05.01.01.03', 'S023', 'CANONICAL_PRODUCT', 'S023 قطاع تصنيع المنتج البلاستيكي: القطاع الأساسي لمواسير HDPE المصنّعة.', 'khaled', '2026-12-12 22:31', '0.3-r3'),
  ('S106.03.01.02.01', 'S023.05.01.01.03', 'S106', 'INDUSTRY_PROCUREMENT_RELATION', 'S106 المضخات والصمامات والأنابيب: تصنيف مرتبط عندما يكون الطلب أو النشاط متعلقاً بمنظومة الأنابيب.', 'khaled', '2026-12-12 22:31', '0.3-r3'),
  ('S051.04.01.01.02', 'S023.05.01.01.03', 'S051', 'APPLICATION_END_USE', 'S051 المياه والمعالجة: مجال استخدام أو قطاع مشروع، وليس القطاع الأساسي للمنتج.', 'khaled', '2026-12-12 22:31', '0.3-r3');

-- A product (entity_type 'product') can never hold two primary rows, whichever path wrote them.
CREATE UNIQUE INDEX IF NOT EXISTS ux_tax_product_one_primary ON tax_assignments(entity_id) WHERE entity_type = 'product' AND is_primary = 1;

-- Application / end-use links, kept apart from the product's primary sector and from the supplier's activities.
CREATE TABLE IF NOT EXISTS tax_application_links (entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, sector_id TEXT NOT NULL, basis TEXT NOT NULL,
  created_by TEXT, created_at TEXT NOT NULL, PRIMARY KEY(entity_type, entity_id, sector_id));

-- Records where the engine and the reviewer disagree: never resolved automatically, shown side by side until a person decides.
CREATE TABLE IF NOT EXISTS tax_disputes (entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, engine_sector TEXT, reviewer_sector TEXT,
  question_ar TEXT NOT NULL, owner_rule_ar TEXT NOT NULL, missing_ar TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING_HUMAN_APPROVAL' CHECK(status IN ('PENDING_HUMAN_APPROVAL','DECIDED')),
  decided_sector TEXT, decided_by TEXT, decided_at TEXT, opened_at TEXT NOT NULL, PRIMARY KEY(entity_type, entity_id));
INSERT OR IGNORE INTO tax_disputes (entity_type, entity_id, engine_sector, reviewer_sector, question_ar, owner_rule_ar, missing_ar, opened_at) VALUES
  ('uae_oldrfq', '17813', 'S106', 'S029', 'هل الصنف منتج حديد أو صلب (S029) أم منتج مواسير وصمامات ومعدات أنابيب (S106)؟',
   'إذا كان المنتج مواسير أو صمامات أو معدات أنابيب، فـS106 هو الأقرب. وإذا كان حديداً أو صلباً أو خامات معدنية، فـS029 هو الأقرب.',
   'سجل المنصة عنوان فقط: لا وصف ولا مواصفات ولا كميات ولا غرض توريد. الرابط الأصلي يحوّل إلى صفحة قائمة عامة (فُحص 2026-12-12).', '2026-12-12 22:31'),
  ('uae_oldrfq', '013777', 'S115', 'S027', 'هل الطلب توريد رمل كمنتج أو مادة من مواد المحاجر (S027) أم نشاط استخراج الخامات (S115)؟',
   'إذا كان الطلب لتوريد الرمل كمنتج أو مادة من مواد المحاجر، فـS027 هو الأقرب. أما إذا كان متعلقاً بنشاط استخراج الخامات من المحاجر، فـS115 هو الأقرب.',
   'لا ذكر للمشتري ولا لموقع التسليم ولا لكميات الدرجتين الأخريين. الرابط الأصلي يحوّل إلى صفحة قائمة عامة (فُحص 2026-12-12).', '2026-12-12 22:31');

-- The source of both disputed records was opened again today: it shows a general list, which proves nothing about the request.
INSERT OR IGNORE INTO rfq_source_checks (entity_type, entity_id, checked_at, source_state, proves_status, url, evidence, checked_by) VALUES
  ('uae_oldrfq', '17813', '2026-12-12', 'REDIRECTS_TO_LIST', 0, 'https://madeinuaegate.ae/tenders/rfq-indess-51003814-di-pipes-mechanical-joints-repair-clamps-pump-seals/',
   'فُتح الرابط الأصلي يوم 2026-12-12 فظهرت صفحة قائمة عامة للمناقصات بدون تفاصيل هذا الطلب، فلا يثبت حالته ولا يضيف وصفاً.', 'claude (dispute review)'),
  ('uae_oldrfq', '013777', '2026-12-12', 'REDIRECTS_TO_LIST', 0, 'https://madeinuaegate.ae/tenders/rfq-bulk-supply-of-three-grades-of-washed-beach-sand-and-dune-20-8-2026-013777/',
   'فُتح الرابط الأصلي يوم 2026-12-12 فظهرت صفحة قائمة عامة للمناقصات بدون تفاصيل هذا الطلب، فلا يثبت حالته ولا يضيف وصفاً.', 'claude (dispute review)');

INSERT OR IGNORE INTO tax_versions (version, status, approved_for, approved_by, approved_at, note) VALUES ('0.3-r3', 'staging_owner_decisions', 'staging', NULL, NULL,
  'قرارات خالد 12-12 22:31 على تقرير الاختبار الكامل: مواسير HDPE في S023، وقاعدة الفصل الدائمة، والسجلان 17813 و013777 بانتظار الموافقة البشرية. التصنيف نفسه لم يُعتمد للمنصات الحية.');
INSERT OR IGNORE INTO tax_changelog (id, node_id, action, old_value, new_value, by_email, at, version) VALUES
  (37, 'S023.05.01.01.03', 'قطاع المنتج الأساسي', 'مواسير HDPE مكررة كمنتج في S023 وS106 وS051', 'S023 القطاع الأساسي لمواسير HDPE المصنّعة (قرار خالد)', NULL, '2026-12-12 22:31:00', '0.3-r3'),
  (38, 'S106.03.01.02.01', 'علاقة صناعة ومشتريات', 'منتج في S106', 'علاقة مرتبطة بمنظومة الأنابيب تشير إلى S023.05.01.01.03؛ البند باقٍ ولم يُحذف (قرار خالد)', NULL, '2026-12-12 22:31:00', '0.3-r3'),
  (39, 'S051.04.01.01.02', 'مجال استخدام', 'منتج في S051', 'مجال استخدام يشير إلى S023.05.01.01.03، لا قطاع أساسي؛ البند باقٍ ولم يُحذف (قرار خالد)', NULL, '2026-12-12 22:31:00', '0.3-r3'),
  (40, 'كل المنتجات', 'قاعدة دائمة', 'لا فصل بين المنتج والمورد والاستخدام', 'قطاع أساسي واحد للمنتج؛ أنشطة متعددة للمورد؛ الاستخدام علاقة منفصلة لا تصبح قطاعاً أساسياً تلقائياً (قرار خالد)', NULL, '2026-12-12 22:31:00', '0.3-r3'),
  (41, 'طلب 17813', 'سجل مختلف عليه', 'المحرك S106، المراجع S029', 'بانتظار الموافقة البشرية بعد مراجعة الوصف الأصلي؛ لا حسم آلي (قرار خالد)', NULL, '2026-12-12 22:31:00', '0.3-r3'),
  (42, 'طلب 013777', 'سجل مختلف عليه', 'المحرك S115، المراجع S027', 'بانتظار الموافقة البشرية بعد مراجعة الوصف الأصلي؛ لا حسم آلي (قرار خالد)', NULL, '2026-12-12 22:31:00', '0.3-r3');
