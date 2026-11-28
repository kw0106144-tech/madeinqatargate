# -*- coding: utf-8 -*-
# maryam.html and jassim.html — one public information page per assistant (owner 2026-11-28: «تظهر في جوجل»): what the assistant
# does, for whom, how to start, languages, what it cannot do, the privacy line and an FAQ (the FAQPage JSON-LD is built from the same
# list as the visible questions, seo.part.py PAGE_LD). Every fact comes from docs/maryam/knowledge-base.md, docs/jassim/knowledge-base.md,
# data/maryam-live.js, data/maryam-call.js and advisor.part.py; nothing is promised that the assistants do not do today.
# Every visible string has its English in data/i18n-en.js (added with tools/i18n_add.py). The page script is ES5.
ASSIST_CSS = '''
.ash { background: linear-gradient(120deg, #3F0A1A 0%, var(--green-deep) 55%, var(--green) 100%); color: #fff; }
.ash .wrap { padding-block: 28px 30px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 420px); gap: 24px; align-items: center; }
.ash .crumb { font-size: .8rem; opacity: .85; } .ash .crumb a { color: #fff; }
.ash h1 { font-size: clamp(1.4rem, 3.4vw, 2.1rem); font-weight: 800; color: #fff; margin: 6px 0 8px; }
.ash p { opacity: .94; margin: 0; line-height: 1.9; max-width: 44em; }
.ash .acts { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
.ash .acts .btn-w { background: rgba(255,255,255,.14); color: #fff; }
.ash .pic { position: relative; border-radius: 18px; overflow: hidden; aspect-ratio: 3 / 2; background: #2A0A14; box-shadow: 0 20px 44px -18px rgba(0,0,0,.6); border: 1px solid rgba(233,196,106,.5); }
.ash .pic img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 30%; display: block; }
.ash .pic video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 30%; display: block; }
@media (prefers-reduced-motion: reduce) { .ash .pic video { display: none; } }
.asg { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.asg .card2 h2, .asfaq h2 { font-size: 1.12rem; font-weight: 800; margin: 0; }
.asl { margin: 0; padding-inline-start: 20px; display: flex; flex-direction: column; gap: 7px; line-height: 1.85; }
.asfaq details { border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; background: var(--surface); }
.asfaq summary { cursor: pointer; font-weight: 700; }
.asfaq details p { margin: 8px 0 0; color: var(--muted); line-height: 1.85; }
.asnote { border-inline-start: 4px solid var(--green); background: var(--green-soft); border-radius: 12px; padding: 12px 14px; line-height: 1.85; margin: 0; }
@media (max-width: 860px) { .ash .wrap, .asg { grid-template-columns: 1fr; } }
'''

# the assistant moving in its picture: its own Anam avatar's idle loop (muted, no sound; the still picture stays for reduced motion)
_LOOP = {'maryam': 'media/maryam/maryam-idle.mp4', 'jassim': 'media/jassim/jassim-idle.mp4'}
def _loop(key, pic):
    return ('<video src="%s" poster="%s" muted loop playsinline autoplay preload="auto" aria-hidden="true" tabindex="-1"></video>' % (_LOOP[key], pic)) if key in _LOOP else ''

def _assist_page(key, title, crumb, h1, lede, pic, acts, cards, note, faq, extra_ld):
    cards_html = ''.join('<section class="card2"><h2>%s</h2><ul class="asl">%s</ul></section>' % (h, ''.join('<li>%s</li>' % x for x in items)) for h, items in cards)
    faq_html = ''.join('<details%s><summary>%s</summary><p>%s</p></details>' % (' open' if i == 0 else '', q, a) for i, (q, a) in enumerate(faq))
    body = ('<section class="ash" id="top"><div class="wrap"><div><nav class="crumb"><a href="home.html">الرئيسية</a> › %s</nav><h1>%s</h1><p>%s</p><div class="acts">%s</div></div>'
            '<div class="pic"><img src="%s" width="1152" height="768" alt="%s" decoding="async">%s</div></div></section>'
            '<main class="wrap pbody2"><div class="asg">%s</div><p class="asnote">%s</p>'
            '<section class="card2 asfaq"><h2>أسئلة شائعة</h2>%s</section></main>') % (crumb, h1, lede, acts, pic, h1, _loop(key, pic), cards_html, note, faq_html)
    PAGES[key] = (title, 'home', COMMON_CSS + ASSIST_CSS, body, ASSIST_JS)
    _strip = lambda t: re.sub(r'<[^>]+>', '', t)
    PAGE_LD[key] = [{"@type": "FAQPage", "@id": SITE + key + "#faq", "inLanguage": "ar-QA", "mainEntity": [{"@type": "Question", "name": _strip(q), "acceptedAnswer": {"@type": "Answer", "text": _strip(a)}} for q, a in faq]}] + extra_ld

# the call button: the same call as @@ASSISTANT_EN@@'s standing figure (data/maryam-live.js MARYAM_LIVE.open, inside the visitor's tap)
ASSIST_JS = '''
var b = $("#shkGo");
if (b) b.addEventListener("click", function () {
  if (window.MARYAM_LIVE && MARYAM_LIVE.open) { MARYAM_LIVE.open(); return; }
  location.href = "home.html?live=1";
});
'''
PAGE_LD = globals().get('PAGE_LD') or {}
SITE = 'https://madeinqatar.qa/'

_assist_page('maryam', '@@ASSISTANT_AR@@، مساعدة المنصة – صنع في قطر', '@@ASSISTANT_AR@@',
  '@@ASSISTANT_AR@@، مساعدة منصة صنع في قطر',
  '@@ASSISTANT_AR@@ مساعدة رقمية بالذكاء الاصطناعي تستقبل زوار المنصة بالصوت والصورة: تشرح لك خدمات المنصة، وتفتح لك صفحاتها الحقيقية على شاشتها أثناء المكالمة، وتسجّل مصنعك أو شركتك خطوة بخطوة.',
  'img/maryam-desk.webp',
  '<button class="btn btn-gold" type="button" id="shkGo">🎥 ابدأ مكالمة مع @@ASSISTANT_AR@@</button><a class="btn btn-w" href="register.html#plans">📝 الباقات والتسجيل</a>',
  [('ماذا تفعل @@ASSISTANT_AR@@؟', [
      'تشرح المنصة وخدماتها: المناقصات والمشتريات، وأخبار المشتريات اليومية، ومتابعة المشاريع، وجسر التصدير، وظهور الشركة في دليل المصانع والسوق الإلكتروني.',
      'تبحث في بيانات المنصة عن المصانع والمنتجات والموردين والمناقصات وطلبات الأسعار والمشاريع، وتعرض ما تجده على «شاشة @@ASSISTANT_AR@@» بجانبها.',
      'تبحث في الإنترنت عن مشترين أو أسعار أو أخبار تجارية حين لا تجد ما تطلبه في بيانات المنصة.',
      'تساعدك في اختيار الباقة المناسبة لنشاطك، وتعبّئ معك نموذج التسجيل بكلامك وموافقتك، وتراجع معك كل خطوة.',
      'تعبّئ معك نموذج التواصل أو طلب عرض السعر، وترسله بعد موافقتك.']),
   ('لمن @@ASSISTANT_AR@@؟', [
      'لكل زوار المنصة، دون تسجيل: المصانع والشركات القطرية التي تريد التعرّف على المنصة والتسجيل فيها، والمشترون الذين يبحثون عن منتج أو مورد.',
      'أعضاء باقتي «الشريك الأساسي» و«الشريك الاستراتيجي» يعمل معهم <a href="jassim.html">@@ADVISOR_AR@@</a>، مستشار الأعمال، من حساباتهم.']),
   ('كيف تبدأ؟', [
      'اضغط على صورة @@ASSISTANT_AR@@ أسفل أي صفحة ثم «🎥 اضغط هنا ونتكلم»، أو على زر «ابدأ مكالمة مع @@ASSISTANT_AR@@» في أعلى هذه الصفحة.',
      'اسمح للمتصفح باستخدام المايكروفون لتتحدث معها، أو اكتب لها رسالتك في الخانة تحت الفيديو.',
      'زر «💬 اكتبلي» بجانبها يفتح محادثة واتساب مع فريق المنصة.']),
   ('اللغات', [
      'تتحدث @@ASSISTANT_AR@@ العربية باللهجة القطرية، وتجيبك باللغة التي تتحدث بها: الإنجليزية والأردية والهندية وغيرها.',
      'اختر لغتك من زر 🌐 بجانب المايكروفون، أو اكتب لها بأي لغة.']),
   ('ما الذي لا تفعله @@ASSISTANT_AR@@؟', [
      'لا تعطي أرقام أو عناوين بريد الشركات: التواصل مع الشركات يتم عن طريق المنصة.',
      'تعرض لك عناوين المناقصات وطلبات الأسعار والترسيات والمشاريع، أما تفاصيلها فللأعضاء المسجّلين حسب الباقة.',
      'لا تضمن ترسية ولا عقداً: كل مناقصة ترسّيها الجهة التي طرحتها.',
      'لا تطلب أبداً بيانات بطاقة أو كلمة سر بنك أو رمز تحقق (OTP)؛ والمستندات والتوقيع والدفع يقوم بها العميل بنفسه على الصفحة.']),
   ],
  'تخضع المكالمات والبيانات التي تكتبها في النماذج لأحكام <a href="legal.html#privacy">سياسة الخصوصية وحماية البيانات الشخصية</a> في المركز القانوني للمنصة.',
  [('من هي @@ASSISTANT_AR@@؟', '@@ASSISTANT_AR@@ مساعدة رقمية بالذكاء الاصطناعي في منصة صنع في قطر، تستقبل الزوار بالصوت والصورة، وتشرح المنصة وخدماتها، وتسجّل المصانع والشركات الجديدة خطوة بخطوة.'),
   ('هل أحتاج إلى حساب لأتحدث مع @@ASSISTANT_AR@@؟', 'لا. @@ASSISTANT_AR@@ متاحة لكل زوار المنصة من أي صفحة، دون تسجيل.'),
   ('بأي لغة أتحدث معها؟', 'بالعربية أو بلغتك: اختر لغتك من زر 🌐 بجانب المايكروفون، أو اكتب لها بأي لغة في الخانة تحت الفيديو.'),
   ('هل تعطيني @@ASSISTANT_AR@@ أرقام تواصل الشركات؟', 'لا. المنصة لا تنشر بيانات تواصل الشركات؛ يصل طلبك إلى الشركة عن طريق المنصة، مثل نموذج طلب عرض السعر.'),
   ('هل أرى معها تفاصيل المناقصات؟', 'تعرض لك @@ASSISTANT_AR@@ عناوين الفرص المنشورة، أما تفاصيلها، مثل الجهة والرابط الرسمي، فللأعضاء المسجّلين حسب الباقة.'),
   ('كيف أدفع رسوم الباقة؟', 'بالتحويل البنكي فقط: تظهر لك الفاتورة وبيانات الحساب بعد التسجيل، وترفع إيصال التحويل في صفحة الدفع، ثم يفعّل فريق المنصة حسابك. @@ASSISTANT_AR@@ لا تطلب أبداً بيانات بطاقة أو كلمة سر.'),
   ('ما الفرق بين @@ASSISTANT_AR@@ و@@ADVISOR_AR@@؟', '@@ASSISTANT_AR@@ للزوار والتسجيل. @@ADVISOR_AR@@ مستشار الأعمال لأعضاء باقتي «الشريك الأساسي» و«الشريك الاستراتيجي» طوال مدة الباقة.')],
  [])

_assist_page('jassim', '@@ADVISOR_AR@@، مستشار الأعمال للشركاء – صنع في قطر', '@@ADVISOR_AR@@',
  '@@ADVISOR_AR@@، مستشار الأعمال لأعضاء باقات الشريك',
  '@@ADVISOR_AR@@ مستشار أعمال رقمي بالذكاء الاصطناعي ومدير حسابات الشركاء في منصة صنع في قطر، يعمل مع أعضاء باقتي «الشريك الأساسي» و«الشريك الاستراتيجي» طوال عام الباقة: يبحث معهم عن الفرص، ويحفظ ملف شركتهم، ويكتب إيميلاتهم إلى المشترين والجهات.',
  'img/jassim-desk.webp',
  '<a class="btn btn-gold" href="advisor.html">🎥 مستشارك @@ADVISOR_AR@@ (للأعضاء)</a><a class="btn btn-w" href="register.html#partner">🤝 باقات الشريك</a>',
  [('ماذا يفعل @@ADVISOR_AR@@؟', [
      'يبحث مع العضو في بيانات المنصة: المناقصات وطلبات عروض الأسعار والمشاريع والمصانع والموردين والمنتجات والأخبار والمناطق الصناعية والحرة، ويعرض النتائج على شاشته بجانبه.',
      'يبحث له عن فرص جديدة خارج بيانات المنصة، مثل المناقصات والمشترين والمشاريع، حين لا يجد في المنصة ما يناسبه.',
      'يحفظ ملف الشركة بكلام العضو نفسه: المنتجات والمواصفات والطاقة الإنتاجية والأسواق المستهدفة والشهادات وخبرة التصدير، فتبدأ المكالمة التالية منه.',
      'يكتب الإيميل إلى المشترين والجهات والموردين على الشاشة، ولا يرسله إلا بعد موافقة العضو الصريحة، بحد أقصى 10 إيميلات في اليوم.',
      '«تقرير @@ADVISOR_AR@@ اليومي» على الإيميل: المناقصات وطلبات الأسعار والمشاريع الجديدة المفتوحة التي تطابق منتجات ملف الشركة.']),
   ('لمن @@ADVISOR_AR@@؟', [
      'لأعضاء باقة «الشريك الأساسي» وباقة «الشريك الاستراتيجي» فقط، لمدة عام كامل من تفعيل الاشتراك.',
      '@@ADVISOR_AR@@ لا يسجّل العملاء الجدد: التسجيل مع <a href="maryam.html">@@ASSISTANT_AR@@</a> أو من <a href="register.html#plans">صفحة الباقات</a>.']),
   ('كيف تبدأ؟', [
      'سجّل الدخول بإيميل حسابك في المنصة: يصلك رمز على بريدك المسجّل، دون كلمة مرور.',
      'افتح صفحة <a href="advisor.html">«مستشارك @@ADVISOR_AR@@»</a> واضغط «🎥 ابدأ المكالمة مع @@ADVISOR_AR@@»: تنفتح المكالمة على الصفحة نفسها، @@ADVISOR_AR@@ على مكتبه وبجانبه شاشته.',
      'اسمح للمتصفح باستخدام المايكروفون، أو اكتب له رسالتك.']),
   ('اللغات', [
      'يسمعك @@ADVISOR_AR@@ ويرد عليك باللغة التي تختارها من زر 🌐 في المكالمة، وتستطيع أن تكتب له بأي لغة.']),
   ('ما الذي لا يفعله @@ADVISOR_AR@@؟', [
      'لا يضمن ترسية ولا عقداً: الشروط والمواعيد النهائية عند الجهة التي طرحت المناقصة.',
      'لا يعطي بيانات تواصل الشركات الأخرى: التواصل عن طريق المنصة أو بإيميل يرسله العضو نفسه بعد موافقته.',
      'لا يرسل رسائل واتساب ولا يحدد مواعيد مكالمات ثابتة حالياً.',
      'لا يطلب أبداً بيانات بطاقة أو كلمة سر بنك أو رمز تحقق (OTP).']),
   ],
  'ملف شركتك عند @@ADVISOR_AR@@ يراه @@ADVISOR_AR@@ وأنت فقط، وتخضع المكالمات والبيانات لأحكام <a href="legal.html#privacy">سياسة الخصوصية وحماية البيانات الشخصية</a> في المركز القانوني للمنصة.',
  [('من هو @@ADVISOR_AR@@؟', '@@ADVISOR_AR@@ مستشار أعمال رقمي بالذكاء الاصطناعي ومدير حسابات الشركاء في منصة صنع في قطر، لأعضاء باقتي «الشريك الأساسي» و«الشريك الاستراتيجي».'),
   ('كيف أبدأ المكالمة مع @@ADVISOR_AR@@؟', 'سجّل الدخول بإيميل حسابك، ثم افتح صفحة «مستشارك @@ADVISOR_AR@@» واضغط «ابدأ المكالمة مع @@ADVISOR_AR@@». تحتاج إلى باقة شريك سارية.'),
   ('ما «تقرير @@ADVISOR_AR@@ اليومي»؟', 'رسالة على إيميلك المسجّل كل يوم الساعة 6:15 صباحاً بتوقيت قطر، فيها المناقصات وطلبات عروض الأسعار والمشاريع الجديدة المفتوحة التي تطابق منتجات ملف شركتك، مع درجة المطابقة والأيام الباقية على آخر موعد، ومعها ملف PDF بكل التفاصيل، وفي الرسالة نفسها تقريرك اليومي للأعضاء. رسالة واحدة في اليوم على الأكثر، ولا تُرسل إن لم يكن هناك جديد، ويمكنك إيقافها من رابط في آخر الرسالة.'),
   ('هل يرسل @@ADVISOR_AR@@ إيميلات باسمي دون موافقتي؟', 'لا. يكتب @@ADVISOR_AR@@ الإيميل على الشاشة، ولا يرسله إلا بعد موافقتك الصريحة بكلامك أو بضغطة «أرسل».'),
   ('هل يضمن @@ADVISOR_AR@@ الفوز بمناقصة؟', 'لا. @@ADVISOR_AR@@ يضع أمامك الفرص ويساعدك في الوصول إليها، والترسية قرار الجهة التي طرحت المناقصة وبشروطها.'),
   ('من يرى ملف شركتي؟', 'ملف شركتك عند @@ADVISOR_AR@@ يراه @@ADVISOR_AR@@ وأنت فقط.'),
   ('باقتي أساسية أو مميزة، هل أستطيع العمل مع @@ADVISOR_AR@@؟', '@@ADVISOR_AR@@ في باقتي «الشريك الأساسي» و«الشريك الاستراتيجي» فقط؛ ويمكنك ترقية باقتك عن طريق فريق المنصة.')],
  [])
