# SEO for every page: description, keywords, canonical, Open Graph, Twitter, JSON-LD (Organization, WebSite, BreadcrumbList + page type)
import json as _json
SITE = 'https://madeinqatar.qa/'
OG_IMG = SITE + 'img/og-cover.jpg'
# The owner's approved identity text, address, phone and working hours (docs/IDENTITY-APPROVED.md, 2026-11-27), word for word
IDENTITY_AR = 'منصة صنع في قطر هي منظومة رقمية متكاملة للصناعة والتوريدات والمشتريات والتصدير، تعمل تحت مظلة اتحاد الصناعات لدول مجلس التعاون الخليجي، أُطلقت في عام 2020، وتُعد المنصة الأولى التي تساعد المصانع القطرية في التوسع محلياً وخليجياً وعالمياً، ووصول المنتجات القطرية إلى حصة سوقية متطورة.'
IDENTITY_EN = 'Made in Qatar Gate is an integrated digital ecosystem for industry, supply, procurement and export, operating under the umbrella of the Federation of GCC Industries. Launched in 2020, it is the first platform that helps Qatari factories expand locally, across the Gulf and worldwide, and brings Qatari products to an advanced market share.'
ADDR_AR = 'جلوبل بيزنس سنتر، قرية الهتمي، مبنى 36، الدور الرابع، شارع 230، منطقة 27، طريق الكورنيش، الدوحة، قطر'
ADDR_EN = 'Global Business Centre, Al Hitmi Village, Building 36, 4th Floor, Street 230, Zone 27, Corniche Road, Doha, Qatar'
PHONE_E164, PHONE_SHOW = '+97444023000', '+974 4402 3000'
HOURS_AR, HOURS_EN = 'من الأحد للخميس، من 8 صباحاً حتى 4 عصراً؛ الجمعة والسبت إجازة.', 'Sunday to Thursday, 8 am to 4 pm; Friday and Saturday closed.'
# the operator (owner 2026-11-28, as published on the owner's Qatar platform qbusinessgate.qa); its official English name is pending
OPERATOR_AR, OPERATOR_EN = 'المركز الاتحادي للخدمات والتنظيم', 'Alethadi Organization and Service Center'
# a map link built from the address text itself (no coordinates are invented)
import urllib.parse as _up
MAP_URL = 'https://www.google.com/maps/search/?api=1&query=' + _up.quote(ADDR_AR)
_HOURS = {"@type": "OpeningHoursSpecification", "dayOfWeek": ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"], "opens": "08:00", "closes": "16:00"}
# No commercial registration, tax number or social account is published until the owner gives them (docs/OWNER-TODO.md).
ORG = {
    "@type": "Organization", "@id": SITE + "#org", "name": "منصة صنع في قطر", "alternateName": ["Made in Qatar Gate", "صنع في قطر"],
    "url": SITE, "logo": {"@type": "ImageObject", "url": SITE + "img/logo-site.png"}, "image": OG_IMG, "foundingDate": "2020",
    "description": IDENTITY_AR,
    "email": "info@madeinqatar.qa", "telephone": PHONE_E164,
    "contactPoint": [{"@type": "ContactPoint", "contactType": "customer support", "telephone": PHONE_E164, "email": "info@madeinqatar.qa", "areaServed": "QA", "availableLanguage": ["ar", "en"], "hoursAvailable": _HOURS}],
    "address": {"@type": "PostalAddress", "streetAddress": "جلوبل بيزنس سنتر، قرية الهتمي، مبنى 36، الدور الرابع، شارع 230، منطقة 27، طريق الكورنيش", "addressLocality": "الدوحة", "addressCountry": "QA"},
    "parentOrganization": {"@type": "Organization", "name": "اتحاد الصناعات لدول مجلس التعاون الخليجي", "alternateName": "Federation of GCC Industries", "url": "https://fgccci.org"},
    "areaServed": [{"@type": "Country", "name": "QA"}, {"@type": "AdministrativeArea", "name": "دول مجلس التعاون لدول الخليج العربية"}]
}
# the office in Doha (Google Business Profile / local results): the address, phone and working hours given by the owner
OFFICE = {
    "@type": "ProfessionalService", "@id": SITE + "#office", "name": "منصة صنع في قطر", "alternateName": "Made in Qatar Gate",
    "description": IDENTITY_AR, "url": SITE + "contact", "image": OG_IMG, "logo": SITE + "img/logo-site.png",
    "telephone": PHONE_E164, "email": "info@madeinqatar.qa", "parentOrganization": {"@id": SITE + "#org"},
    "address": ORG["address"], "hasMap": MAP_URL, "areaServed": {"@type": "Country", "name": "QA"},
    "openingHoursSpecification": [_HOURS]
}
WEBSITE = {"@type": "WebSite", "@id": SITE + "#web", "url": SITE, "name": "منصة صنع في قطر", "alternateName": "Made in Qatar Gate", "description": IDENTITY_AR, "inLanguage": ["ar-QA", "en"], "publisher": {"@id": SITE + "#org"},
           "potentialAction": {"@type": "SearchAction", "target": {"@type": "EntryPoint", "urlTemplate": SITE + "market?q={search_term_string}"}, "query-input": "required name=search_term_string"}}
BASE_KW = 'صنع في قطر, منصة صناعية, المصانع القطرية, المنتجات الوطنية, B2B قطر'
# key: (description, keywords, schema type, breadcrumb parent [(name, url)], change frequency, priority)
SEO = {
 'home': ('منصة صنع في قطر: البوابة الرقمية للمصانع القطرية منذ عام 2020. سوق إلكتروني للمنتجات الوطنية، ومناقصات وطلبات أسعار، ومشاريع وفرص في البلديات الثماني وخمسة أسواق تصدير.', 'مناقصات قطر, طلبات عروض أسعار, سوق المنتجات الوطنية, دليل المصانع, صنع في قطر, تصدير', 'WebPage', [], 'daily', '1.0'),
 'about': ('من نحن: منصة صنع في قطر هي منظومة رقمية متكاملة للصناعة والتوريدات والمشتريات والتصدير، تعمل تحت مظلة اتحاد الصناعات لدول مجلس التعاون الخليجي، أُطلقت في عام 2020، وتُعد المنصة الأولى التي تساعد المصانع القطرية في التوسع محلياً وخليجياً وعالمياً، ووصول المنتجات القطرية إلى حصة سوقية متطورة.', 'عن المنصة, اتحاد الصناعات الخليجي, المركز الاتحادي للخدمات والتنظيم, رؤية ورسالة', 'AboutPage', [], 'monthly', '0.7'),
 'market': ('السوق الإلكتروني للمنتجات القطرية: اشترِ بالجملة من مصانع وموردين ومنافذ بيع في البلديات الثماني، أو اطلب عرض سعر لكميتك، مع الشحن إلى خمسة أسواق.', 'سوق إلكتروني, منتجات قطرية, صنع في قطر, جملة, موردين, منافذ بيع', 'CollectionPage', [], 'daily', '0.9'),
 'offers': ('آخر عروض منافذ البيع في مدن قطر، مع إبراز المنتجات المصنوعة في قطر: السعر، والمتجر، والفرع، والمدينة، ومدة العرض، ورابط المصدر.', 'عروض قطر, تخفيضات, منافذ البيع, منتجات قطرية', 'CollectionPage', [('السوق', 'market.html')], 'daily', '0.8'),
 'offer': ('تفاصيل العرض: السعر قبل وبعد الخصم بالريال القطري، والمتجر والفرع، والمدن التي يتوفر فيها، ومدة العرض ورابط النشرة الرسمية.', 'عرض, سعر, فرع, منتج قطري', 'WebPage', [('آخر العروض', 'offers.html')], 'daily', '0.5'),
 'company': ('ملف المصنع أو الشركة في دليل منصة صنع في قطر: نبذة عن المنشأة، والقطاع، والبلدية، والمنتجات والخدمات، ومنشآت مشابهة، وطلب عرض سعر مباشر.', 'ملف مصنع, شركة قطرية, مورد في قطر, منتجات المصنع, طلب عرض سعر', 'WebPage', [('دليل المصانع', 'factories.html')], 'weekly', '0.7'),
 'suppliers': ('دليل الموردين في قطر: شركات توريد المواد الخام والمعدات والخدمات الصناعية المسجّلة في منصة صنع في قطر، حسب القطاع والبلدية، مع ملف لكل مورد.', 'موردين قطر, شركات توريد, مواد خام, معدات صناعية, موردين الدوحة', 'CollectionPage', [('دليل المصانع', 'factories.html')], 'weekly', '0.8'),
 'outlets': ('منافذ بيع المنتج القطري: الهايبر ماركت والجمعيات التعاونية في قطر التي تعرض منتجات المصانع الوطنية، مع أحدث العروض والخصومات على المنتجات المصنوعة في قطر.', 'منافذ البيع, هايبر ماركت قطر, الجمعيات التعاونية, عروض المنتجات القطرية, صنع في قطر', 'CollectionPage', [('السوق', 'market.html')], 'daily', '0.7'),
 'factories': ('دليل المصانع في قطر: مصانع وشركات صناعية في البلديات الثماني مصنّفة حسب القطاع والبلدية والمنتج، مع ملف تعريفي لكل مصنع.', 'دليل المصانع, مصانع قطر, شركات صناعية, موردين, مصانع مسيعيد, مصانع رأس لفان', 'CollectionPage', [], 'weekly', '0.9'),
 'factory': ('ملف المصنع: المنتجات، والقطاع، والموقع، وأسواق التصدير، والصور، وطلب عرض سعر عبر منصة صنع في قطر.', 'ملف مصنع, مصنع قطري, منتجات, طلب عرض سعر', 'WebPage', [('المصانع', 'factories.html')], 'monthly', '0.6'),
 'dashboard': ('لوحة المصنع: المناقصات وطلبات عروض الأسعار حسب القطاع والبلدية، والمشاريع والترسيات وأسواق التصدير.', 'مناقصات, طلبات أسعار, لوحة المصنع', 'WebPage', [], 'daily', '0.8'),
 'opportunity': ('كل الفرص المفتوحة: المناقصات وطلبات عروض الأسعار في البلديات الثماني والأسواق الخليجية والدولية، بعنوان كل فرصة وقطاعها ومكانها وآخر موعد لها، والتفاصيل للأعضاء حسب الباقة.', 'الفرص المفتوحة, مناقصات, طلب عرض سعر, مشتريات, توريد', 'WebPage', [('طلبات الأسعار', 'rfqs.html')], 'daily', '0.6'),
 'radar': ('رادار الفرص القطاعي: الفرص محلياً حسب البلدية وفي الأسواق الخليجية والأفريقية والآسيوية والأوروبية، مع المشاريع والجهات والترسيات والإحصاءات.', 'رادار الفرص, تقرير قطاعي, فرص تصدير, إحصاءات', 'WebPage', [('طلبات الأسعار', 'rfqs.html')], 'daily', '0.7'),
 'winners': ('الشركات الفائزة ونتائج الترسية المعلنة في قطر: عنوان كل ترسية وتاريخها وبلديتها، وتفاصيلها (الفائز والقيمة والجهة والمصدر) لأعضاء المنصة.', 'ترسيات, الشركات الفائزة, عقود, نتائج المناقصات', 'CollectionPage', [('طلبات الأسعار', 'rfqs.html')], 'weekly', '0.7'),
 'agencies': ('الجهات الحكومية وشبه الحكومية الطارحة للمناقصات في قطر حسب القطاع والبلدية، وترسياتها.', 'جهات حكومية, جهات شبه حكومية, مناقصات, مشتريات حكومية', 'CollectionPage', [('طلبات الأسعار', 'rfqs.html')], 'weekly', '0.6'),
 'entity': ('ملف الجهة أو الشركة: الترسيات والمناقصات المرتبطة بها.', 'ترسية, شركة, جهة حكومية', 'WebPage', [('الشركات الفائزة', 'winners.html')], 'weekly', '0.4'),
 'contractors': ('دليل المقاولين والموردين في قطر حسب البلدية والتخصص.', 'مقاولين, موردين, مقاولين قطر', 'CollectionPage', [('المشاريع', 'projects.html')], 'weekly', '0.6'),
 'projects': ('مشاريع قطر: المشاريع الحكومية والخاصة في البلديات الثماني ومراحلها، وتفاصيل كل مشروع (القيمة والجهات المنفذة والمواد المطلوبة) لأعضاء المنصة حسب الباقة.', 'مشاريع قطر, مشاريع البناء, مشاريع الدوحة, حزم المواد', 'CollectionPage', [], 'weekly', '0.8'),
 'project': ('تفاصيل المشروع: المالك والمقاول والاستشاري والقيمة والمرحلة وحزم المواد المطلوبة.', 'مشروع, حزم المواد, مقاول, استشاري', 'WebPage', [('المشاريع', 'projects.html')], 'weekly', '0.5'),
 'leads': ('طلبات المواد من المقاولين والاستشاريين في مشاريع قطر.', 'طلبات مواد, مقاولين, استشاريين', 'CollectionPage', [('المشاريع', 'projects.html')], 'daily', '0.6'),
 'contractor-leads': ('طلبات المواد من المقاولين: الكمية والبلدية والمهلة والميزانية لكل طلب.', 'طلبات المقاولين, مواد بناء, توريد', 'CollectionPage', [('المشاريع', 'projects.html')], 'daily', '0.7'),
 'consultant-leads': ('طلبات الاستشاريين لإدراج منتجات المصانع الوطنية ضمن قوائم المواد المعتمدة في المشاريع.', 'طلبات الاستشاريين, موافقة المواد, مواصفات', 'CollectionPage', [('المشاريع', 'projects.html')], 'daily', '0.7'),
 'lead': ('تفاصيل طلب المواد: المادة والكمية والبلدية والمهلة والمشروع المرتبط.', 'طلب مواد, توريد', 'WebPage', [('طلبات المقاولين', 'contractor-leads.html')], 'daily', '0.4'),
 'project-news': ('أخبار المشاريع في قطر: ترسيات، وبدء تنفيذ، ومراحل جديدة، مع رابط كل مشروع.', 'أخبار المشاريع, ترسيات, مشاريع جديدة', 'CollectionPage', [('المشاريع', 'projects.html')], 'daily', '0.6'),
 'region': ('البلديات الثماني: المناقصات وطلبات الأسعار والمنتجات والمصانع والمشاريع والمناطق الصناعية والحرة في كل بلدية.', 'الدوحة, الريان, الوكرة, الخور والذخيرة, الشمال, أم صلال, الضعاين, الشحانية, فرص', 'CollectionPage', [], 'daily', '0.8'),
 'map': ('خريطة الفرص في مدن قطر: المناقصات وطلبات الأسعار والمشاريع والمصانع والمناطق الصناعية والحرة في كل مدينة، مع جداول ورسوم بيانية.', 'خريطة الفرص, مدن قطر, إحصاءات', 'WebPage', [('البلديات والمدن', 'region.html')], 'daily', '0.7'),
 'cities': ('المناطق الصناعية والحرة في قطر حسب البلدية: مدينة رأس لفان الصناعية، ومدينة مسيعيد الصناعية، ومنطقتا رأس بوفنطاس وأم الحول الحرتان، ومناطق «مناطق» الاقتصادية واللوجستية، ومصانع كل منطقة.', 'المناطق الصناعية, المناطق الحرة, رأس لفان, مسيعيد, مناطق, هيئة المناطق الحرة', 'CollectionPage', [('البلديات والمدن', 'region.html')], 'monthly', '0.7'),
 'export-market': ('أسواق التصدير الخمسة للمصانع القطرية: المحلي والخليجي والأفريقي والآسيوي والأوروبي، بالفرص والمتطلبات والقطاعات.', 'تصدير, أسواق الخليج, أفريقيا, آسيا, أوروبا, صادرات قطر', 'WebPage', [], 'weekly', '0.7'),
 'intl': ('المنصات الدولية لمنظومة «صنع في»: الخليج والسعودية وقطر والكويت والبحرين وعُمان ومصر وأفريقيا وآسيا وأوروبا.', 'صنع في الخليج, منصات صنع في, منصات دولية', 'CollectionPage', [], 'monthly', '0.5'),
 'register': ('التسجيل والباقات السنوية بالريال القطري: اختر الباقة المناسبة لحجم مصنعك وأسواقك، وارفع السجل التجاري والرخصة التجارية، وتصلك الفاتورة وتعليمات الدفع من فريق المنصة.', 'تسجيل مصنع, باقات, اشتراك, الشريك الاستراتيجي, صنع في قطر', 'WebPage', [], 'monthly', '0.9'),
 'media-center': ('المركز الإعلامي: أخبار الصناعة القطرية بمصادرها، والمرئيات واللقاءات، وأجندة المعارض والفعاليات.', 'أخبار الصناعة, معارض, فعاليات, مرئيات', 'CollectionPage', [], 'daily', '0.7'),
 'bourse': ('البورصة الصناعية: أسعار إغلاق أسهم الشركات الصناعية في بورصة قطر وأسعار السلع الأساسية، من مصادرها اليومية فقط.', 'بورصة قطر, أسهم صناعية, حديد التسليح, الألمنيوم', 'WebPage', [], 'daily', '0.6'),
 'deal': ('رحلة الصفقة: من طلب السعر إلى العرض والاتفاق، ودليل جهات التمويل والشحن والتأمين للمصانع.', 'تمويل صناعي, شحن, تأمين, صفقة توريد', 'WebPage', [], 'monthly', '0.5'),
 'track': ('تابع حالة طلب عرض السعر الذي أرسلته عبر منصة صنع في قطر برقم الطلب، واعرف ردود المصانع والموردين عليه.', 'تتبع الطلب, طلب عرض سعر', 'WebPage', [], 'monthly', '0.3'),
 'tender-request': ('اطلب مناقصة معيّنة مش لاقيها على المنصة، وفريق المنصة يدوّر عليها ويبعتلك تفاصيلها وكراستها.', 'طلب مناقصة, مناقصات', 'ContactPage', [], 'monthly', '0.5'),
 'contact': ('اتصل بمنصة صنع في قطر: الهاتف والبريد والعنوان في جلوبل بيزنس سنتر بالدوحة، وأرسل استفسارك أو طلب عرض سعر.', 'اتصل بنا, تواصل, الدوحة', 'ContactPage', [], 'yearly', '0.5'),
 'news': ('أخبار الصناعة القطرية والاستثمار والتصدير بمصادرها الأصلية، محدّثة باستمرار.', 'أخبار الصناعة, أخبار المصانع, الاستثمار الصناعي, صنع في قطر', 'CollectionPage', [('المركز الإعلامي', 'media-center.html')], 'daily', '0.7'),
 'videos': ('المرئيات واللقاءات الصناعية: مؤتمرات ولقاءات وجولات مرئية في القطاع الصناعي القطري.', 'فيديو صناعي, لقاءات, مؤتمرات', 'CollectionPage', [('المركز الإعلامي', 'media-center.html')], 'weekly', '0.6'),
 'events': ('رزنامة المعارض والفعاليات الصناعية في قطر: التواريخ والأماكن والمنظّمون ومواقع التسجيل.', 'معارض قطر, معارض الدوحة, فعاليات صناعية, رزنامة', 'CollectionPage', [('المركز الإعلامي', 'media-center.html')], 'weekly', '0.7'),
 'event': ('تفاصيل المعرض: التاريخ والمكان والأجندة والمنظّم والموقع الرسمي، مع الإضافة إلى التقويم.', 'معرض, فعالية, أجندة', 'WebPage', [('المعارض والفعاليات', 'events.html')], 'weekly', '0.5'),
 'admin': ('لوحة إدارة منصة صنع في قطر.', '', 'WebPage', [], 'yearly', '0.1'),
 'useful-links': ('المراجع الرسمية ومواقع تهمك: دليل الجهات الصناعية في قطر والخليج وأهمية كل جهة للمصنع: الترخيص، والمطابقة والمواصفات، والمناطق الصناعية والحرة، والتصدير، والضرائب والجمارك.', 'وزارة التجارة والصناعة, المواصفات القياسية القطرية, هيئة المناطق الحرة, الهيئة العامة للضرائب, الهيئة العامة للجمارك', 'CollectionPage', [], 'monthly', '0.6'),
 'tenders': ('المناقصات في قطر: مناقصات الجهات الحكومية وشبه الحكومية والشركات من مصادرها الرسمية، مقسّمة على البلديات الثماني، بعنوان كل مناقصة وقطاعها وآخر موعد لتقديم العطاءات، وتفاصيلها لأعضاء المنصة.', 'مناقصات قطر, مناقصات حكومية, مناقصات, عطاءات, مناقصات قطر للطاقة', 'CollectionPage', [], 'daily', '0.9'),
 'rfqs': ('طلبات عروض الأسعار (RFQs) من الشركات والمقاولين في قطر: المنتج المطلوب والقطاع والموعد النهائي، مقسّمة حسب البلدية، وتفاصيل كل طلب لأعضاء المنصة.', 'طلبات عروض الأسعار, RFQ, طلبات توريد, مشتريات الشركات, طلبات شراء', 'CollectionPage', [], 'daily', '0.9'),
 'maryam': ('@@ASSISTANT_AR@@، مساعدة منصة صنع في قطر بالذكاء الاصطناعي: تشرح خدمات المنصة بالصوت والصورة، وتبحث في المصانع والمنتجات والفرص، وتسجّل مصنعك خطوة بخطوة، بالعربية وبلغتك.', '@@ASSISTANT_AR@@, مساعدة ذكية, مساعد بالذكاء الاصطناعي, تسجيل مصنع, صنع في قطر', 'WebPage', [('عن المنصة', 'about.html')], 'monthly', '0.6'),
 'jassim': ('@@ADVISOR_AR@@، مستشار الأعمال بالذكاء الاصطناعي لأعضاء باقتي الشريك الأساسي والشريك الاستراتيجي في منصة صنع في قطر: الفرص، وملف الشركة، وإيميلات المشترين، والتقرير اليومي.', '@@ADVISOR_AR@@, مستشار أعمال, الشريك الاستراتيجي, الشريك الأساسي, صنع في قطر', 'WebPage', [('عن المنصة', 'about.html')], 'monthly', '0.6'),
 'legal': ('المركز القانوني لمنصة صنع في قطر: الشروط والأحكام، واتفاقية العضوية، وسياسة الخصوصية وحماية البيانات الشخصية، والاسترداد، وإخلاء مسؤولية المناقصات، والشكاوى.', 'الشروط والأحكام, سياسة الخصوصية, حماية البيانات الشخصية, سياسة الاسترداد, المركز القانوني', 'WebPage', [], 'yearly', '0.4'),
}
# Cloudflare Pages serves every page at its clean address (/about; /about.html answers 308 → /about): canonical, hreflang, Open Graph,
# breadcrumbs, the sitemap and llms.txt name that address, never one that redirects. English is the same page with ?lang=en
# (data/i18n.js); functions/_middleware.js gives that address its own canonical, <html lang="en" dir="ltr"> and the English title and
# description of /seo-en.json (written below).
def PURL(key):
    return SITE + ('' if key in ('home', 'index') else key)
def _abs(u):
    u = u.split('#')[0]
    return SITE + ('' if u in ('', 'home.html', 'index.html') else re.sub(r'\.html$', '', u))
# pages that are never indexed (private, staff, pointers), the item templates that show one record only after a #fragment, which a
# search engine does not see (their records are reached from the lists), and the members-only pages a visitor is sent on from
# (site.py PAGE_GATES → the plans): noindex, follow — kept out of the sitemap
NOINDEX = ('admin', 'dashboard', 'advisor', 'pay', 'pay-admin', '404', 'factory', 'master-taxonomy', 'partners')  # partners: «شراكات صناعية», a members' board (partners.part.py)
TEMPLATES = ('project', 'lead', 'entity', 'offer', 'event', 'company')
def _hidden(key):
    ov = (globals().get('PAGE_SEO') or {}).get(key)
    return key in NOINDEX or key in TEMPLATES or key in (globals().get('PAGE_GATES') or {}) or bool(ov and ov.get('noindex'))
def _crumbs(title, key, parents):
    items = [{"@type": "ListItem", "position": 1, "name": "الرئيسية", "item": SITE}]
    for i, (n, u) in enumerate(parents):
        items.append({"@type": "ListItem", "position": i + 2, "name": n, "item": _abs(u)})
    if key != 'home':
        items.append({"@type": "ListItem", "position": len(items) + 1, "name": title.split(' – ')[0], "item": PURL(key)})
    return {"@type": "BreadcrumbList", "itemListElement": items}
def _ld(o):
    # JSON inside <script>: a "</" in a text never closes the tag
    return _json.dumps(o, ensure_ascii=False).replace('</', '<\\/')
# the assistants' own pictures on their pages (Open Graph, Twitter and the page's JSON-LD)
PAGE_IMG = {'maryam': 'img/maryam.jpg', 'jassim': 'img/jassim.jpg'}
def seo_head(key, title):
    d = SEO.get(key) or (title, '', 'WebPage', [], 'weekly', '0.5')
    desc, kw, typ, parents = d[0], d[1], d[2], d[3]
    ov = (globals().get('PAGE_SEO') or {}).get(key)  # a page with its own texts and JSON-LD (profiles.part.py: one page per company)
    if ov: desc, kw, typ, parents = ov['desc'], ov['kw'], 'WebPage', ov['parents']
    if key in NOINDEX[:6]:  # advisor: @@ADVISOR_EN@@, the partner members' advisor (signed-in members only)
        return '<meta name="robots" content="noindex, nofollow">\n'
    url = PURL(key)
    page_obj = {"@type": typ, "@id": url + "#page", "url": url, "name": title, "description": desc, "inLanguage": "ar-QA", "isPartOf": {"@id": SITE + "#web"}, "publisher": {"@id": SITE + "#org"}}
    if key in ('about', 'contact', 'home'):
        page_obj["about"] = {"@id": SITE + "#org"}
    img = SITE + PAGE_IMG[key] if key in PAGE_IMG else OG_IMG
    if key in PAGE_IMG:
        page_obj["primaryImageOfPage"] = {"@type": "ImageObject", "url": img}
    if ov and ov.get('main'):
        page_obj["mainEntity"] = {"@id": ov['main']}
    graph = [ORG, WEBSITE, page_obj, _crumbs(title, key, parents)]
    if key in ('home', 'about', 'contact'):
        graph.insert(1, OFFICE)
    for x in (ov or {}).get('ld', []):
        graph.append(x)
    for x in (globals().get('PAGE_LD') or {}).get(key, []):  # extra nodes of a page (assistants.part.py: the assistant + its FAQPage)
        graph.append(x)
    # [2026-12-18] SEO audit: Google shows ~160 characters of a description; cut longer ones at a word
    desc = re.sub(r'\s+', ' ', desc or '').strip()
    if len(desc) > 160: desc = (desc[:159].rsplit(' ', 1)[0].rstrip(' ،,:;–—-') or desc[:159]) + '…'
    t = title.replace('"', '&quot;'); dd = desc.replace('"', '&quot;')
    robots = 'noindex, follow' if _hidden(key) else 'index, follow, max-image-preview:large'
    return ('<meta name="description" content="%s">\n<meta name="keywords" content="%s">\n<meta name="robots" content="%s">\n'
            '<link rel="canonical" href="%s">\n<link rel="alternate" hreflang="ar-QA" href="%s">\n' + ('<link rel="alternate" hreflang="en" href="%s?lang=en">\n' if not ov or ov.get('en') else '<!-- %s: no English pair -->\n') + '<link rel="alternate" hreflang="x-default" href="%s">\n'
            '<meta name="theme-color" content="#5E0F27">\n<link rel="icon" href="img/logo-site.png">\n<link rel="apple-touch-icon" href="img/logo-site.png">\n<link rel="manifest" href="manifest.webmanifest">\n'
            '<meta property="og:type" content="%s">\n<meta property="og:site_name" content="منصة صنع في قطر">\n<meta property="og:locale" content="ar_QA">\n<meta property="og:locale:alternate" content="en_US">\n<meta property="og:title" content="%s">\n<meta property="og:description" content="%s">\n<meta property="og:url" content="%s">\n<meta property="og:image" content="%s">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
            '<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="%s">\n<meta name="twitter:description" content="%s">\n<meta name="twitter:image" content="%s">\n'
            '<script type="application/ld+json">%s</script>\n') % (dd, BASE_KW + (', ' + kw if kw else ''), robots, url, url, url, url, 'website' if key == 'home' else 'article', t, dd, url, img, t, dd, img, _ld({"@context": "https://schema.org", "@graph": graph}))

# ---- sitemap <lastmod>: the date of the last commit that changed what the page shows (its part file and the data files it reads).
# Without the full git history (a shallow checkout dates every file with the last commit) the date is left out rather than guessed.
_PART_OF = {}
def _part_of(key):
    if not _PART_OF:
        for f in sorted(os.listdir(B)):
            if f.endswith(('.part.py', '.part.html')):
                for k in re.findall(r"PAGES\['([a-z0-9-]+)'\]\s*=", open(B + f, encoding='utf-8').read()):
                    _PART_OF.setdefault(k, []).append(f)
        _PART_OF.setdefault('home', []).append('home2.part.html'); _PART_OF.setdefault('market', []).append('market.part.html')
        _PART_OF.setdefault('dashboard', []).append('dash.part.html')
    return _PART_OF.get(key, [])
_GLOBAL_DATA = ('plan.js', 'guard.js', 'mig-api.js', 'opps.js', 'mig-inquiry.js', 'regions.js', 'i18n.js', 'i18n-en.js', 'captions.js', 'holo.js', 'maryam-call.js', 'maryam-live.js', 'seo.js')
# data every page loads but only these pages show (news, tenders, awards, events and the market closes are in data/real.js)
_REAL_PAGES = ('home', 'news', 'media-center', 'events', 'tenders', 'winners', 'bourse', 'region', 'map', 'radar', 'export-market', 'useful-links', 'cities')
def _git_date(files):
    import subprocess
    try:
        if subprocess.run(['git', '-C', B, 'rev-parse', '--is-shallow-repository'], capture_output=True, text=True).stdout.strip() != 'false':
            return ''
        return subprocess.run(['git', '-C', B, 'log', '-1', '--format=%cs', '--'] + files, capture_output=True, text=True, timeout=30).stdout.strip()
    except Exception:
        return ''
def _lastmod(OUT, key):
    ov = (globals().get('PAGE_SEO') or {}).get(key)
    if ov and ov.get('src'):
        d = _git_date([f for f in ov['src'] if os.path.exists(B + f)])
        return d if re.match(r'^\d{4}-\d{2}-\d{2}$', d) else ''
    fs = list(_part_of(key))
    try:
        h = open(OUT + key + '.html', encoding='utf-8').read()
        fs += ['data/' + x for x in sorted(set(re.findall(r'<script src="data/([a-z0-9-]+\.js)', h))) if x not in _GLOBAL_DATA and x not in ('real.js', 'factories.js')]
    except OSError:
        pass
    if key in _REAL_PAGES: fs.append('data/real.js')
    if key in ('home', 'factories', 'region', 'suppliers', 'about', 'map'): fs.append('data/factories.js')
    fs = [f for f in fs if os.path.exists(B + f)]
    d = _git_date(fs) if fs else ''
    return d if re.match(r'^\d{4}-\d{2}-\d{2}$', d) else ''

ROBOTS_PRIVATE = ['/dashboard', '/advisor', '/pay', '/api/']
# search engines and the AI search / answer engines that send visitors to the platform (functions/_middleware.js COPIER never matches them)
ROBOTS_WELCOME = ['Googlebot', 'Bingbot', 'Google-Extended', 'OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'PerplexityBot', 'Perplexity-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'Applebot', 'DuckDuckBot']
def seo_files(OUT, keys):
    keys = [k for k in keys if not _hidden(k)] + [k for k in (globals().get('PROFILE_KEYS') or []) if not _hidden(k)]
    seen, urls = set(), ''
    for k in keys:
        u = PURL(k)
        if u in seen: continue
        seen.add(u)
        d = SEO.get(k, ('', '', '', [], 'monthly', '0.6'))
        lm = _lastmod(OUT, k)
        urls += '<url><loc>%s</loc>%s<changefreq>%s</changefreq><priority>%s</priority></url>\n' % (u, '<lastmod>%s</lastmod>' % lm if lm else '', d[4], d[5])
    open(OUT + 'sitemap.xml', 'w', encoding='utf-8').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '</urlset>\n')
    dis = ''.join('Disallow: %s\n' % x for x in ROBOTS_PRIVATE)
    open(OUT + 'robots.txt', 'w', encoding='utf-8').write(
        '# منصة صنع في قطر · Made in Qatar Gate — ' + SITE + '\n# The private pages (the factory dashboard, the partners\' advisor, invoices, the API) are not for search engines.\n\n'
        'User-agent: *\nAllow: /\n' + dis + '\n'
        '# Search engines and AI search assistants are welcome (same rules)\n' + ''.join('User-agent: %s\n' % a for a in ROBOTS_WELCOME) + 'Allow: /\n' + dis + '\n'
        'Sitemap: ' + SITE + 'sitemap.xml\n')
    open(OUT + 'manifest.webmanifest', 'w', encoding='utf-8').write(_json.dumps({"name": "منصة صنع في قطر", "short_name": "صنع في قطر", "lang": "ar", "dir": "rtl", "start_url": "/", "display": "standalone", "background_color": "#FFFFFF", "theme_color": "#5E0F27", "icons": [{"src": "img/logo-site.png", "sizes": "520x252", "type": "image/png", "purpose": "any"}]}, ensure_ascii=False, indent=1))
    seo_llms(OUT, keys)
    seo_en(OUT, keys)

# ---- /llms.txt (Arabic + English) and /en/llms.txt (English): what the platform is and where its sections are, for AI assistants.
# Public sections only, no member details (tenders, RFQs, awards and projects are members-only beyond their titles).
LLMS_SECTIONS = [  # (key, Arabic, English)
    ('home', 'الصفحة الرئيسية', 'Home'), ('about', 'عن المنصة', 'About the platform'), ('factories', 'دليل المصانع والشركات القطرية', 'Directory of Qatar factories and companies'),
    ('gcc-branches', 'فروع المصانع الخليجية في قطر (من مصادر عامة)', 'GCC Factory Branches in Qatar (public sources)'),
    ('market', 'السوق الإلكتروني للمنتجات القطرية', 'Marketplace of Qatar-made products'), ('suppliers', 'دليل الموردين', 'Suppliers directory'),
    ('tenders', 'المناقصات في قطر (العناوين للجميع، التفاصيل للأعضاء)', 'Tenders in Qatar (titles public, details for members)'),
    ('rfqs', 'طلبات عروض الأسعار (العناوين للجميع، التفاصيل للأعضاء)', 'Requests for quotation (titles public, details for members)'),
    ('opportunity', 'كل الفرص المفتوحة', 'All open opportunities'), ('winners', 'الترسيات المعلنة', 'Announced contract awards'), ('projects', 'مشاريع قطر', 'Qatar projects'),
    ('region', 'البلديات الثماني', 'The eight municipalities'), ('cities', 'المناطق الصناعية والحرة', 'Industrial and free zones'), ('map', 'خريطة الفرص', 'Opportunity map'),
    ('export-market', 'أسواق التصدير', 'Export markets'), ('intl', 'منصات «صنع في» الدولية', 'The international «Made in» platforms'),
    ('offers', 'عروض منافذ البيع', 'Retail offers'), ('outlets', 'منافذ بيع المنتج القطري', 'Outlets selling Qatar products'), ('bourse', 'البورصة الصناعية', 'Industrial stock prices'),
    ('news', 'أخبار الصناعة القطرية', 'Qatar industry news'), ('events', 'المعارض والفعاليات', 'Exhibitions and events'), ('videos', 'المرئيات واللقاءات', 'Videos and interviews'),
    ('maryam', '@@ASSISTANT_AR@@: مساعدة المنصة للزوار', '@@ASSISTANT_EN@@: the platform\'s assistant for visitors'), ('jassim', '@@ADVISOR_AR@@: مستشار الأعمال لأعضاء باقات الشريك', '@@ADVISOR_EN@@: the business advisor of the partner plans'),
    ('register', 'الباقات والتسجيل', 'Plans and registration'), ('useful-links', 'المراجع الرسمية', 'Official references'), ('legal', 'المركز القانوني والخصوصية', 'Legal centre and privacy'),
    ('contact', 'اتصل بنا', 'Contact'),
]
def seo_llms(OUT, keys):
    C = globals().get('COUNTS') or {}
    live = [x for x in LLMS_SECTIONS if x[0] in keys]
    cnt_ar = cnt_en = ''
    if C.get('N_DIR') and C.get('N_MPROD', C.get('N_PROD')):
        cnt_ar = '- في الدليل اليوم %s منشأة، وفي السوق %s منتج (أرقام محسوبة من بيانات المنصة عند كل بناء).\n' % (C['N_DIR'], C.get('N_MPROD', C['N_PROD']))
        cnt_en = '- Today the directory lists %s establishments and the marketplace %s products (computed from the platform\'s data at every build).\n' % (C['N_DIR'], C.get('N_MPROD', C['N_PROD']))
    en = ('# Made in Qatar Gate (منصة صنع في قطر)\n\n> ' + IDENTITY_EN + '\n\n'
          '- Website: ' + SITE + ' (Arabic; English: add ?lang=en to any address)\n'
          '- Operator: ' + OPERATOR_EN + ' (المركز الاتحادي للخدمات والتنظيم), Doha, Qatar\n'
          '- Office: ' + ADDR_EN + ' · Phone ' + PHONE_E164 + ' · ' + HOURS_EN + '\n'
          '- E-mail: info@madeinqatar.qa\n' + cnt_en +
          '- Tenders, RFQs, awards and project details are for registered members (the public lists show each item\'s title); company contact details are never published: buyers reach companies through the platform.\n\n'
          '## Sections\n' + ''.join('- [%s](%s)\n' % (e, PURL(k) + '?lang=en') for k, a, e in live) + '\n'
          '## Optional\n- [Sitemap](' + SITE + 'sitemap.xml)\n- [Arabic version of this file](' + SITE + 'llms.txt)\n')
    ar = ('# منصة صنع في قطر (Made in Qatar Gate)\n\n> ' + IDENTITY_AR + '\n\n'
          '- الموقع: ' + SITE + ' (بالعربية؛ والإنجليزية بإضافة ?lang=en إلى أي عنوان)\n'
          '- المشغّل: ' + OPERATOR_AR + '، الدوحة\n'
          '- المكتب: ' + ADDR_AR + ' · الهاتف ' + PHONE_SHOW + ' · ' + HOURS_AR + '\n'
          '- البريد: info@madeinqatar.qa\n' + cnt_ar +
          '- تفاصيل المناقصات وطلبات الأسعار والترسيات والمشاريع للأعضاء المسجّلين (القوائم العامة تعرض عنوان كل فرصة)؛ ولا تُنشر بيانات تواصل الشركات: يصل المشتري إلى الشركة عن طريق المنصة.\n\n'
          '## الأقسام\n' + ''.join('- [%s](%s)\n' % (a, PURL(k)) for k, a, e in live) + '\n'
          '## English\n\n' + en.split('\n\n', 1)[1])
    open(OUT + 'llms.txt', 'w', encoding='utf-8').write(ar)
    os.makedirs(OUT + 'en', exist_ok=True)
    open(OUT + 'en/llms.txt', 'w', encoding='utf-8').write(en)

# ---- /seo-en.json: the English <title> and description of each page (from the dictionary data/i18n-en.js), for
# functions/_middleware.js on ?lang=en. A text with any Arabic left untranslated is left out (the page then translates it itself).
_AR = re.compile(r'[؀-ۿ]')
_NUMRX = re.compile(r'[0-9٠-٩][0-9٠-٩,.:%/\-]*')
_D_EN = None
def _en(s):
    global _D_EN
    if _D_EN is None:
        t = open(B + 'data/i18n-en.js', encoding='utf-8').read().split('\n', 1)[1]
        _D_EN = _json.loads(t[len('window.I18N_EN='):].rstrip().rstrip(';'))
    s = re.sub(r'\s+', ' ', s).strip()
    if not _AR.search(s): return s
    nums = []
    k = _NUMRX.sub(lambda m: nums.append(m.group(0)) or '{n}', s)
    v = _D_EN.get(k)
    if v is not None:
        it = iter(nums); v = re.sub(r'\{n\}', lambda m: next(it, ''), v)
        return None if _AR.search(v) else v
    for sep in (' – ', ' — ', ' · ', ' | ', ': '):
        if sep in s:
            parts = [_en(x) for x in s.split(sep)]
            return None if any(x is None for x in parts) else sep.join(parts)
    return None
def seo_en(OUT, keys):
    P = globals().get('pages') or {}
    m = {}
    for k in keys:
        ov = (globals().get('PAGE_SEO') or {}).get(k)
        if ov:
            if ov.get('en'): m['/' + k] = {"t": ov['t_en'], "d": ov['d_en']}
            continue
        if k not in P: continue
        t = _en(P[k][0]); d = _en((SEO.get(k) or ('',))[0] or '')
        if t or d:
            m['/' + ('' if k == 'home' else k)] = {"t": t or "", "d": d or ""}
    _json.dump(m, open(OUT + 'seo-en.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('seo: %d pages, English title %d, description %d' % (len(m), sum(1 for v in m.values() if v['t']), sum(1 for v in m.values() if v['d'])))
