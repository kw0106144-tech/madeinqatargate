# دليل المطوّر — منصة صنع في قطر · Made in Qatar Gate (madeinqatar.qa)

نسخة من منصة صنع في الإمارات بنفس كل شيء، محوّلة لقطر (صاحب المنصة 2026-11-28: «زي صنع في الإمارات بنفس كل حاجه»، «امسح القديم ده
خالص واعمل الجديد»). محتوى الموقع القديم madeinqatar.qa لم يُنقل؛ روابطه فقط تتحول 301 إلى أقرب قسم في الموقع الجديد.

- نصوص التعريف والتواصل المعتمدة: `docs/IDENTITY-APPROVED.md`. لا يُكتب في الموقع شيء غيرها عن هوية المنصة.
- الناقص عن قصد (سجل تجاري، مفاتيح بوابة الدفع، واتساب، حسابات تواصل، Anam …): `docs/OWNER-TODO.md`.
- الفاتورة («فاتورة»، بدون ضريبة: صاحب المنصة 2026-11-28): `tools/invoice/` (`seller.json` المصدر الوحيد للمُصدر والحساب البنكي، `template.py`،
  `build_assets.py` يولّد `functions/_lib/invoice-assets.js` و`data/bank.js`؛ لا يُعدّلان باليد) ← `functions/_lib/invoice-pdf.js` و`invoice-doc.js`.
  تصدر لكل اشتراك مدفوع (N-Genius أو تحويل بنكي) وتُرفق بإيميل «تم تفعيل حسابك». بيانات البنك على الفاتورة وصفحة الدفع فقط (`deploy/check.py`).
- كود المتصفح ES5 فقط (`var`، `function`، بدون `let`/`const`/arrow/template literals). كود الخادم (`functions/`) ES modules حديث.
- لا أرقام مخترعة ولا صفوف «تجريبية»: كل رقم في الصفحات محسوب من البيانات وقت البناء (`deploy/check.py` يرفض غير ذلك).

## 1) البنية
| المسار | المحتوى |
|---|---|
| `site.py` + `*.part.py` + `*.part.html` | مولّد الموقع: كل ملف يسجّل صفحة أو أكثر في `PAGES`. `factory-profile.html` يُقرأ لأجل الـ CSS الأساسي فقط |
| `seo.part.py` | الوصف والكلمات وJSON-LD لكل صفحة، وثوابت الهوية (`IDENTITY_*`، `ADDR_*`، `PHONE_*`، `HOURS_*`، `OPERATOR_*`) |
| `data/` | ملفات المتصفح: البيانات (`window.*`) والسكربتات. `data/i18n-en.js` قاموس العربي ← الإنجليزي (يُعدّل بـ `tools/i18n_add.py`) |
| `config/assistants.mjs` | اسما المساعدين «مريم» Maryam و«جاسم» Jassim ورقما شخصيتيهما في Anam (فارغان الآن). المكان الوحيد للأسماء |
| `config/plans.json` | الباقات الخمس (المصدر الوحيد للصفحات؛ الخادم في `functions/_lib/inquiries.js`) |
| `functions/` | Cloudflare Pages Functions: `_middleware.js` (البوابة، تحويلات الروابط القديمة، رؤوس الأمان)، `api/*` (التسجيل والفواتير، الدخول، مريم وجاسم، البريد اليومي، الفرص للأعضاء)، `_lib/` المنطق، `_tests/` الاختبارات |
| `schema/*.sql` | جداول D1 (`mqa-db`، الربط `DB`)، إضافية وقابلة لإعادة التشغيل فقط (`deploy/check_schema.py`) |
| `deploy/` | `build.sh` (البناء + الفحص)، `check.py`، `bust.py`، `names.py`، `old_urls.py` + `legacy/madeinqatar-old-urls.txt`، `ci-deploy.sh`، `dns-switch.py`، `firewall.py` |
| `tools/` | `make_qa_images.py` (الشعار النصي والصور البديلة)، `i18n_add.py`، `opps_split.mjs`، `build_index.mjs`، `dir_contacts.py`، `invoice/` (قالب الفاتورة، أعلاه)، و`rebrand_qa*.py` (سكربتات التحويل من الإمارات، شُغّلت مرة واحدة: لا تُشغّل ثانية) |
| `docs/maryam/`، `docs/jassim/`، `docs/assist/` | نصوص الشخصيتين وأدواتهما لـ Anam (لم تُطبّق في Anam؛ صاحب المنصة يطبّقها بعد الإطلاق) |
| `.github/workflows/` | `deploy-site` (عند الدفع إلى `main`)، `member-daily`، `jassim-daily`، `owner-report` (رسائل يومية بتوقيت قطر)، `dns-switch` و`firewall` (يدوي) |

## 2) البلديات والرموز
البلديات الثماني (منذ 2014/2015)، ورموزها في كل البيانات والروابط (`region.html#DOH` …):
`DOH` الدوحة · `RAY` الريان · `WAK` الوكرة · `KHO` الخور والذخيرة · `SHA` الشمال · `USL` أم صلال · `DAA` الضعاين · `SHH` الشحانية
(`data/regions.js`). السوق المحلي في البحث والتقارير رمزه `qa`، والإمارات `ae` كدولة خليجية.
التوقيت: Asia/Qatar (UTC+3). العملة: الريال القطري (QAR)، بدون ضريبة قيمة مضافة اليوم (`VAT_BP = 0`).

## 3) البيانات ومصادرها (2026-11-28)
| الملف | المحتوى |
|---|---|
| `data/factories.js` | الشركات الصناعية القطرية من مصادر عامة (19 ثم 325 بحثاً في 2026-11-28)، برابط المصدر ومنتجاتها بالعربي (`main_products_ar`) والإنجليزي (`main_products_en`)، وبيانات تواصل رسمية فقط حين تنشرها الشركة. منتجاتها تظهر في السوق (`market.part.html`) بملف الشركة وعلامة «من مصادر عامة» (`N_XPROD`) |
| `data/zones.js` | 18 مدينة ومنطقة صناعية وحرة ولوجستية: رأس لفان، مسيعيد، دخان (قطر للطاقة)، رأس بوفنطاس وأم الحول (هيئة المناطق الحرة)، 12 منطقة لـ«مناطق»، ميناء حمد؛ الإحداثيات من OpenStreetMap |
| `data/regions.js` | البلديات الثماني؛ السكان والمساحة (تعداد 2015) في `regions.part.py` |
| `data/real.js` | 8 أخبار من وكالة الأنباء القطرية (قنا) بروابطها، و64 مناقصة دولية مفتوحة (السوق الدولي) |
| `data/registry.js` | الشركات أعلاه + 5 جهات شراء (المالية/مناقصات، أشغال، كهرماء، قطر للطاقة، مؤسسة حمد الطبية) |
| فارغ عن قصد | `oldfac.js`، `oldprod.js`، `oldtend.js`، `oldrfq.js`، `offers.js`، `videos.js`، المشاريع، المعارض، الترسيات: تُملأ من الأعضاء ومن المصادر الرسمية |

## 4) أوامر
```bash
node --test functions/_tests/*.test.mjs          # اختبارات الخادم
python3 deploy/check_schema.py schema            # جداول D1: إضافية فقط
bash deploy/build.sh /dev/shm/q/site             # البناء + الفحص (يجب أن ينتهي بـ "check: OK")
cd /dev/shm/q/site && python3 -m http.server 8080   # عرض محلي؛ الإنجليزية: ?lang=en
```
فحص ES5: `for f in data/*.js; do acorn --ecma5 --silent "$f" >/dev/null || echo "NOT ES5: $f"; done` (acorn 8.14.0).

## 5) النشر
- لا نشر من جلسة تطوير. الـ workflow `deploy-site` ينشر عند الدفع إلى `main` بشرط وجود `CLOUDFLARE_API_TOKEN` في GitHub secrets:
  يبني ويفحص، يجد قاعدة D1 `mqa-db` أو ينشئها ويطبّق `schema/*.sql`، يضع أسرار Pages، ثم يرفع إلى مشروع `madeinqatargate`.
- لا يلمس النشر Anam إلا إذا كان متغير المستودع `ANAM_CONNECT=1` (بعد إنشاء الشخصيات).
- العنوان المؤقت `madeinqatargate.pages.dev` عليه `noindex`. الدومين يُحوّل بـ `dns-switch` يدوياً بكلمة صاحب المنصة.
- الأسرار: الأسماء فقط في المستودع (`docs/OWNER-TODO.md` البند 14)، القيم عند صاحب المنصة.
