# نصوص التعريف المعتمدة — منصة صنع في قطر · Made in Qatar Gate

هذه النصوص هي المرجع الوحيد لتعريف المنصة في الموقع (الرئيسية، عن المنصة، اتصل بنا، الفوتر، المركز القانوني، JSON-LD، `/llms.txt`)
وفي ملفات المساعدين (`docs/maryam/`، `docs/jassim/`). لا يُغيَّر حرف منها إلا بكلمة صاحب المنصة. ما لم يعتمده صاحب المنصة بعد مكتوب في
`docs/OWNER-TODO.md`، ولا يُكتب في الموقع حتى يُعتمد.

## 1) جملة التعريف (النص النهائي من صاحب المنصة 2026-11-27؛ الإملاء فقط اتظبط: الهمزات والتاء المربوطة)
«منصة صنع في قطر هي منظومة رقمية متكاملة للصناعة والتوريدات والمشتريات والتصدير، تعمل تحت مظلة اتحاد الصناعات لدول مجلس التعاون الخليجي، أُطلقت في عام 2020، وتُعد المنصة الأولى التي تساعد المصانع القطرية في التوسع محلياً وخليجياً وعالمياً، ووصول المنتجات القطرية إلى حصة سوقية متطورة.»

English (the same sentence as the UAE platform's approved English, with Qatar / Qatari; used by `data/i18n-en.js`, `/llms.txt`,
`seo.part.py` `IDENTITY_EN`):
"Made in Qatar Gate is an integrated digital ecosystem for industry, supply, procurement and export, operating under the umbrella of the
Federation of GCC Industries. Launched in 2020, it is the first platform that helps Qatari factories expand locally, across the Gulf and
worldwide, and brings Qatari products to an advanced market share."

## 2) رسمية، وليست خاصة (صاحب المنصة 2026-11-28)
«منصة صنع في قطر منصة رسمية تابعة لاتحاد الصناعات لدول مجلس التعاون الخليجي.»
English: "Made in Qatar Gate is an official platform affiliated with the Federation of GCC Industries."

- صاحب المنصة 2026-12-04: «هي بس تعريف واحد – المنصة رسمية تابعة لاتحاد الصناعات بدول مجلس التعاون الخليجي، بدون كلام كتير». المساعدين بيقولوا الجملة دي بس لما حد يسأل «رسمية ولا خاصة؟»، من غير أي كلام زيادة.
- لا تُكتب جمل نفي عن طبيعة المنصة («ليست جهة حكومية»، «ليست جهة مشتريات حكومية» …): صاحب المنصة شالها من كل المنصات. المسموح هو
  الوصف الإيجابي لما تفعله المنصة، وأن التقديم على المناقصات يتم عبر البوابات الرسمية. ولا جمل «لا نضمن / لا ترسي» في المركز القانوني ولا عند المساعدين
  (صاحب المنصة 2026-12-04: «شيلهم كلهم من المركز القانوني والشخصيات»).
- المساعدين لا يذكرون أي مبادرة أو برنامج «صنع في» حكومي ولا يقولون إنه «جهة مختلفة» (صاحب المنصة 2026-12-04)
  حتى يحدده صاحب المنصة (`docs/OWNER-TODO.md`).

## 3) المشغّل (منسّق صاحب المنصة 2026-11-28، من صفحة «عن المنصة» في qbusinessgate.qa)
- «المشغّل: المركز الاتحادي للخدمات والتنظيم»
- الاسم الإنجليزي المعتمد (صاحب المنصة 2026-11-28): "Alethadi Organization and Service Center".
- لا شيء غير ذلك منقول من qbusinessgate.qa: لا أرقام ولا نصوص ولا جملة «وليست جهة مشتريات حكومية».

## 4) بيانات التواصل (معتمدة)
| | عربي | English |
|---|---|---|
| المقر | جلوبل بيزنس سنتر، قرية الهتمي، مبنى 36، الدور الرابع، شارع 230، منطقة 27، طريق الكورنيش، الدوحة، قطر | Global Business Centre, Al Hitmi Village, Building 36, 4th Floor, Street 230, Zone 27, Corniche Road, Doha, Qatar |
| الهاتف | ‎+974 4402 3000 | +974 4402 3000 |
| البريد | info@madeinqatar.qa (أكده صاحب المنصة: «ايوه الإيميل ده تمام») | info@madeinqatar.qa |
| ساعات العمل | من الأحد للخميس، من 8 صباحاً حتى 4 عصراً؛ الجمعة والسبت إجازة | Sunday to Thursday, 8 am to 4 pm; Friday and Saturday closed |

أماكن الاستخدام: `seo.part.py` (`ADDR_AR/EN`، `PHONE_E164`، `PHONE_SHOW`، `HOURS`، `OPERATOR_AR/EN`، JSON-LD `Organization` و`ProfessionalService`،
`/llms.txt`)، الفوتر وشريط الأعلى (`site.py`)، صفحة اتصل بنا (`pages.part.py`)، المركز القانوني (`legal.part.py`)، عن المنصة
(`about.part.py`)، رسائل البريد (`functions/_lib/mail.js`، `mail-center.js`)، و`data/bot.js`.

لا رقم واتساب في الموقع ولا في الرسائل حتى يعطيه صاحب المنصة؛ التواصل بالهاتف والبريد وصفحة التواصل.

## 5) المساعدان (صاحب المنصة 2026-11-28)
- **«مريم» Maryam**: مساعدة المنصة للزوار والتسجيل (الصفحة `/maryam`).
- **«جاسم» Jassim**: مستشار الأعمال لأعضاء باقتي الشريك الأساسي والشريك الاستراتيجي (الصفحة `/jassim`).
- الاسمان في مكان واحد: `config/assistants.mjs` (الموقع يكتبهما وقت البناء عبر `deploy/names.py`، والخادم يقرأهما من
  `functions/_lib/names.js`). الصور: `img/maryam.jpg`، `img/jassim.jpg` ونسخها المصغّرة.
- اللهجة: قطرية خليجية في المكالمة والردود (`docs/maryam/system-prompt.md`، `docs/jassim/system-prompt.md`).
- الشخصيتان أُنشئتا في Anam في 2026-11-28 بموافقة صاحب المنصة (`docs/OWNER-TODO.md` البند 12).
