# -*- coding: utf-8 -*-
PAGES['export-market'] = ('أسواق التصدير – صنع في قطر', 'home', COMMON_CSS + '''
.mtabs { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; }
.mtabs a { flex: none; display: flex; align-items: center; gap: 8px; border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 8px 14px; font-weight: 700; font-size: .9rem; color: var(--fg); transition: all .2s ease; }
.mtabs a.on { background: var(--green); border-color: var(--green); color: #fff; transform: translateY(-2px); }
.mk4 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.mk4 div { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 14px; border-inline-start: 4px solid var(--gold); }
.mk4 b { display: block; font-size: 1.5rem; font-weight: 800; color: var(--green); }
.mk4 span { font-size: .82rem; color: var(--muted); }
.mapbox { position: relative; height: 480px; border-radius: 20px; overflow: hidden; border: 1px solid var(--line); background: #04182A; }
.mapbox canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.two2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.two2 > * { min-width: 0; }
.cty { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.cty span { display: flex; align-items: center; gap: 8px; background: var(--sunken); border-radius: 10px; padding: 8px 10px; font-weight: 700; font-size: .88rem; }
.hb2 { display: grid; grid-template-columns: 130px 1fr 40px; gap: 10px; align-items: center; font-size: .88rem; }
.hb2 .t { height: 14px; background: var(--sunken); border-radius: 99px; overflow: hidden; }
.hb2 .t i { display: block; height: 100%; width: 0; background: linear-gradient(270deg, var(--gold), var(--green)); border-radius: 99px; transition: width 1.2s cubic-bezier(.2,.8,.2,1); }
.op2 { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px; border: 1px solid var(--line); border-radius: 12px; color: var(--fg); transition: border-color .2s ease, transform .2s ease; }
.op2:hover { border-color: var(--gold); transform: translateX(-4px); }
.req li { margin-bottom: 6px; }
@media (max-width: 900px) { .mk4 { grid-template-columns: 1fr 1fr; } .two2 { grid-template-columns: 1fr; } .mapbox { height: 340px; } }
''', '''
<div id="mhero"></div>
<main class="wrap pbody2" id="top">
  <nav class="mtabs" id="mtabs" aria-label="الأسواق"></nav>
  <div class="mk4" id="mk4"></div>
  <div class="mapbox"><canvas id="mcv" aria-label="خريطة مسارات التصدير إلى السوق"></canvas></div>
  <div class="two2">
    <div class="card2"><h2>🌍 الدول والمدن المستهدفة</h2><div class="cty" id="cty"></div><h2 style="margin-top:6px">📊 قطاعات الفرص المفتوحة</h2><div id="secs" style="display:flex;flex-direction:column;gap:8px"></div></div>
    <div class="card2"><h2>📨 فرص مفتوحة في هذا السوق</h2><div id="ops" style="display:flex;flex-direction:column;gap:8px"></div><a class="btn btn-line" href="opportunity.html">كل الفرص المفتوحة</a></div>
  </div>
  <div class="two2">
    <div class="card2"><h2>✅ متطلبات دخول السوق</h2><ul class="req" id="req" style="margin:0;padding-inline-start:20px"></ul></div>
    <div class="card2"><h2>🚢 الشحن والتأمين والتمويل</h2><p class="muted" id="ship"></p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-green" href="dashboard.html#shipping">شركات الشحن</a><a class="btn btn-line" href="dashboard.html#insurance">التأمين</a><a class="btn btn-line" href="dashboard.html#bank">التمويل</a></div></div>
  </div>
  <div class="card2" style="flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between"><div><h2 id="ctaT"></h2><p class="muted">سجّل مصنعك واختر هذا السوق ضمن باقتك لتصلك فرصه أولاً بأول.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-gold" id="ctaB" href="register.html">سجّل الآن</a><a class="btn btn-line" href="market.html">منتجات تُشحن لهذا السوق</a></div></div>
  <span class="note2">عدد الفرص وقطاعاتها محسوبة من المناقصات وطلبات الأسعار المفتوحة المنشورة في مصادرها الرسمية.</span>
</main>
''', OPPS_JS + '''
var M = {
 local: [0, "السوق المحلي", "m0", "دولة قطر: السوق الأول للمنتج الوطني في البلديات الثماني، تدعمه مشتريات الجهات الحكومية وشبه الحكومية وأفضلية المنتج الوطني في المناقصات حيث تنطبق.", 486, "1–2 يوم برّاً", "8 بلديات", [["🇶🇦", "الدوحة"], ["🇶🇦", "الريان"], ["🇶🇦", "الوكرة"], ["🇶🇦", "مسيعيد"], ["🇶🇦", "رأس لفان"], ["🇶🇦", "الخور"]], [["مواد البناء", 92], ["الصناعات الغذائية", 81], ["البلاستيك والتغليف", 64], ["المعادن والألمنيوم", 52], ["الكهربائية", 41]], ["رخصة تجارية/صناعية سارية من الجهة المختصة في البلدية أو المنطقة الحرة", "السجل التجاري والتسجيل كمورّد لدى الجهة المشترية", "مطابقة اللوائح الفنية القطرية (نظام ECAS) وعلامة الجودة القطرية (EQM) عند الطلب", "التسجيل كمورّد في منصة المناقصات والمزايدات الحكومية «مناقصات» وبوابات موردي الجهات والشركات شبه الحكومية"], "نقل بري بين البلديات الثماني بأسطول المصنع أو شركات النقل خلال يوم إلى يومين لأغلب المدن، مع خدمات الشحن بالقطارات عبر شبكة قطارات الاتحاد.", "المحلي"],
 gulf: [1, "السوق الخليجي", "m1", "السعودية، الإمارات، عُمان، الكويت، البحرين: سوق خليجية مشتركة واتحاد جمركي يعفي المنتج الوطني المستوفي لقواعد المنشأ من الرسوم الجمركية.", 312, "2–5 أيام برّاً", "5 دول", [["🇸🇦", "الرياض"], ["🇴🇲", "مسقط"], ["🇰🇼", "الكويت"], ["🇦🇪", "أبوظبي"], ["🇧🇭", "المنامة"]], [["الصناعات الغذائية", 88], ["مواد البناء", 70], ["المعادن والألمنيوم", 49], ["التغليف", 47], ["الأدوية", 33]], ["شهادة منشأ خليجية (منتج وطني) من الجهة المختصة في الدولة", "مطابقة المواصفات الخليجية (GSO) وعلامة المطابقة الخليجية حيث تنطبق", "بطاقة بيانات باللغة العربية", "وكيل أو موزع محلي في بعض الفئات"], "شحن بري عبر منفذ أبو سمرة إلى السعودية ومنها إلى دول المجلس، مع تخليص جمركي ميسّر بين دول المجلس، إضافة إلى خطوط بحرية قصيرة من ميناء حمد.", "الخليجي"],
 africa: [2, "السوق الأفريقي", "m2", "مصر، كينيا، تنزانيا، جيبوتي، الصومال: طلب متنامٍ على مواد البناء والبلاستيك والغذاء، وخطوط بحرية من ميناء حمد إلى موانئ القارة.", 158, "7–14 يوماً بحراً", "+10 دول", [["🇪🇬", "القاهرة"], ["🇰🇪", "مومباسا"], ["🇩🇯", "جيبوتي"], ["🇸🇴", "مقديشو"], ["🇹🇿", "دار السلام"]], [["مواد البناء", 74], ["البلاستيك", 61], ["الصناعات الغذائية", 58], ["المعادن والألمنيوم", 36], ["الأدوية", 29]], ["شهادة منشأ مصدّقة من غرفة التجارة والصناعة", "شهادة مطابقة ما قبل الشحن (PVoC) لبعض الدول", "خطاب اعتماد أو تأمين ائتمان المشتري (مثل الاتحاد لائتمان الصادرات)", "تسجيل المنتج لدى الجهة المختصة في بلد الوصول"], "شحن بحري من ميناء حمد إلى موانئ البحر الأحمر وشرق أفريقيا.", "الأفريقي"],
 asia: [3, "السوق الآسيوي", "m3", "الهند، باكستان، الصين، فيتنام، سريلانكا: وجهة رئيسية للبتروكيماويات والألمنيوم والأسمدة القطرية.", 121, "5–20 يوماً بحراً", "+8 دول", [["🇮🇳", "مومباي"], ["🇵🇰", "كراتشي"], ["🇨🇳", "شنغهاي"], ["🇻🇳", "هو تشي منه"], ["🇱🇰", "كولومبو"]], [["البتروكيماويات", 95], ["الألمنيوم", 66], ["الأسمدة", 52], ["الحديد والصلب", 40], ["البلاستيك", 18]], ["شهادة تحليل (COA) وصحيفة سلامة (SDS) للكيماويات", "شهادة منشأ وفاتورة مصدّقة (وشهادة منشأ تفضيلية حيث تنطبق اتفاقيات التجارة)", "مطابقة اشتراطات الاستيراد في بلد الوصول", "شروط شحن واضحة (Incoterms)"], "شحن بحري من ميناء حمد إلى موانئ آسيا.", "الآسيوي"],
 europe: [4, "السوق الأوروبي", "m4", "هولندا، إيطاليا، ألمانيا، إسبانيا، اليونان: سوق عالي القيمة للألمنيوم والبوليمرات والمنتجات الغذائية القطرية.", 68, "14–24 يوماً بحراً", "+12 دولة", [["🇳🇱", "روتردام"], ["🇮🇹", "ميلانو"], ["🇩🇪", "هامبورغ"], ["🇪🇸", "برشلونة"], ["🇬🇷", "أثينا"]], [["الألمنيوم", 80], ["البوليمرات والبلاستيك", 57], ["الصناعات الغذائية", 30], ["الحديد والصلب", 21], ["مستحضرات التجميل", 15]], ["علامة المطابقة الأوروبية (CE) حيث تنطبق", "تسجيل REACH للمواد الكيميائية", "شهادات سلامة الغذاء للمنتجات الغذائية", "شهادة منشأ مصدّقة من غرفة التجارة والصناعة"], "شحن بحري من ميناء حمد عبر البحر الأحمر وقناة السويس إلى موانئ المتوسط وشمال أوروبا.", "الأوروبي"]
};
var KEYS = ["local", "gulf", "africa", "asia", "europe"];
function show() {
  var k = (location.hash || "").slice(1); if (!M[k]) { k = "gulf"; }
  var m = M[k];
  $("#mhero").innerHTML = HERO(m[2] + ".jpg", '<a href="home.html#export-map">خريطة التصدير</a> › ' + m[1], m[1], m[3], '<a class="btn btn-gold" href="register.html#' + (m[0] < 2 ? "pro" : "all") + '">ادخل هذا السوق</a><a class="btn" style="background:rgba(255,255,255,.14);color:#fff" href="#ops">الفرص المفتوحة</a>');
  $("#mtabs").innerHTML = KEYS.map(function (x) { return '<a href="#' + x + '"' + (x === k ? ' class="on"' : '') + '>' + M[x][1] + '</a>'; }).join("");
  /* open = closes after today's Qatar date (site.py MIGOPEN = functions/_lib/open.js) */
  var ops = OPPS.filter(function (o) { return o[5] === m[11] && (window.MIGOPEN ? MIGOPEN(o[13]) : o[7] > 0); }), sc = {}; ops.forEach(function (o) { if (o[6]) sc[o[6]] = (sc[o[6]] || 0) + 1; });
  var SEC = Object.keys(sc).map(function (s) { return [s, sc[s]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6);
  $("#mk4").innerHTML = '<div><b class="num">' + ops.length + '</b><span>فرصة مفتوحة الآن</span></div><div><b>' + m[6] + '</b><span>نطاق السوق</span></div><div><b>' + (SEC.length ? SEC[0][0] : "—") + '</b><span>القطاع الأكثر ظهوراً</span></div>';
  $("#cty").innerHTML = m[7].map(function (c) { return '<span>📍 ' + c[1] + '</span>'; }).join("");
  $("#secs").innerHTML = SEC.length ? SEC.map(function (r) { return '<div class="hb2"><span>' + r[0] + '</span><span class="t"><i data-w="' + (r[1] / SEC[0][1] * 100) + '"></i></span><b class="num">' + r[1] + '</b></div>'; }).join("") : '<span class="muted">لا توجد فرص مفتوحة حالياً في هذا السوق.</span>';
  setTimeout(function () { $$("#secs i").forEach(function (i) { i.style.width = i.dataset.w + "%"; }); }, 100);
  $("#ops").innerHTML = ops.length ? ops.map(function (o) { return '<a class="op2" href="opportunity.html#' + o[0].toLowerCase() + '"><span><b>' + o[2] + '</b><br><small class="muted">' + (o[3] ? '<span>' + o[3] + '</span> · ' : '') + '<span>' + o[6] + '</span></small>' + (o[3] ? '' : ' <span class="mig-lk">🔒 التفاصيل للأعضاء</span>') + '</span><span class="chip ' + (o[7] <= 5 ? "chip-red" : "chip-amber") + '">' + closeIn(o) + '</span></a>'; }).join("") : '<span class="muted">لا توجد فرص مفتوحة حالياً.</span>';
  $("#req").innerHTML = m[9].map(function (r) { return "<li>" + r + "</li>"; }).join("");
  $("#ship").textContent = m[10];
  $("#ctaT").textContent = "جاهز تدخل " + m[1] + "؟";
  $$(".pbody2 > *").forEach(function (el) { el.style.display = el.id === "mlock" ? "none" : ""; });
  var old = $("#mcv"), cv = old.cloneNode(false); old.parentNode.replaceChild(cv, old);
  if (window.MIGMap) MIGMap.start(cv, m[0]);
  window.scrollTo(0, 0);
}
show(); window.addEventListener("hashchange", show);
''')
