# -*- coding: utf-8 -*-
# Bodies for the new pages. Each entry: (title, nav_key, css, html, js)
PAGES = {}

COMMON_CSS = '''
.faq .fgo { display: inline-flex; align-items: center; gap: 6px; margin: 2px 0 10px; padding: 7px 14px; border-radius: 10px; background: var(--green); color: #fff; font-weight: 800; font-size: .85rem; } .faq .fgo:hover { background: var(--green-deep); }
.phero { position: relative; overflow: hidden; background: var(--green-deep); color: #fff; }
.phero .bg { position: absolute; inset: 0; background-size: cover; background-position: center; opacity: .28; transform: scale(1.05); animation: kb 18s ease-in-out infinite alternate; }
@keyframes kb { to { transform: scale(1.15) translate(-2%, 1%); } }
.phero::after { content: ""; position: absolute; inset: 0; background: linear-gradient(270deg, rgba(4,25,14,.85), rgba(4,25,14,.35)); }
.phero .wrap { position: relative; z-index: 1; padding-block: 44px 40px; display: flex; flex-direction: column; gap: 10px; }
.phero .crumb { font-size: .82rem; opacity: .8; } .phero .crumb a { color: #fff; }
.phero h1 { font-size: clamp(1.7rem, 4vw, 2.7rem); font-weight: 800; animation: heroIn .8s cubic-bezier(.2,.8,.2,1) both; }
.phero p { max-width: 46em; opacity: .9; animation: heroIn .8s cubic-bezier(.2,.8,.2,1) .12s both; }
.phero .acts { display: flex; gap: 8px; flex-wrap: wrap; animation: heroIn .8s cubic-bezier(.2,.8,.2,1) .24s both; }
@keyframes heroIn { from { opacity: .25; transform: translateY(26px); } to { opacity: 1; transform: none; } }
.pbody2 { padding-block: 30px 56px; display: flex; flex-direction: column; gap: 22px; }
.card2 { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 12px; }
.card2 h2 { font-size: 1.2rem; font-weight: 800; }
.tools2 { display: flex; flex-wrap: wrap; gap: 10px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px; }
.tools2 input, .tools2 select, .f2 input, .f2 select, .f2 textarea { font: inherit; color: var(--fg); background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 9px 12px; min-width: 0; }
.tools2 input[type=search] { flex: 2 1 220px; } .tools2 select { flex: 1 1 160px; }
.f2 { display: flex; flex-direction: column; gap: 5px; font-size: .86rem; font-weight: 600; }
.f2 textarea { min-height: 110px; resize: vertical; font-weight: 400; }
.fgrid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .fgrid2 .full { grid-column: 1 / -1; }
@media (max-width: 600px) { .fgrid2 { grid-template-columns: 1fr; } }
.okbox2 { background: var(--green-soft); color: var(--green); border-radius: 12px; padding: 14px 16px; font-weight: 700; }
.seg2 { display: inline-flex; background: var(--sunken); border-radius: 10px; padding: 4px; flex-wrap: wrap; gap: 2px; }
.seg2 button { border: 0; background: transparent; padding: 6px 14px; border-radius: 8px; cursor: pointer; font-weight: 700; font-size: .86rem; color: var(--muted); }
.seg2 button.on { background: var(--surface); color: var(--green); box-shadow: 0 1px 3px rgba(0,0,0,.08); }
.cin { animation: cin .5s ease both; }
@keyframes cin { from { opacity: .2; transform: translateY(16px) scale(.97); } to { opacity: 1; transform: none; } }
.chip-red { background: #FBF3E4; color: #C0392B; } .chip-amber { background: #FFF4E0; color: #A86400; }
.note2 { font-size: .76rem; color: var(--muted); display: inline-flex; gap: 5px; align-items: center; }
.note2::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--gold); }
@media (prefers-reduced-motion: reduce) { .phero .bg, .phero h1, .phero p, .phero .acts, .cin { animation: none !important; } }
'''

def hero(img, crumb, title, text, acts=''):
    return ('<section class="phero"><span class="bg" style="background-image:url(img/%s)"></span><div class="wrap"><nav class="crumb"><a href="home.html">الرئيسية</a> › %s</nav>'
            '<h1>%s</h1><p>%s</p>%s</div></section>') % (img, crumb, title, text, ('<div class="acts">%s</div>' % acts) if acts else '')

OPPS_JS = '''
/* the opportunities: ONLY the real tenders of data/real.js (REAL.tenders inside Qatar, REAL.tenders_intl abroad), each with its source */
var OPPS = [];
function realOpps(openOnly) {
  if (!(window.REAL && REAL.tenders && REAL.tenders.length)) return null;
  var now = new Date((window.MIGTODAY ? MIGTODAY() : new Date(Date.now() + 108e5).toISOString().slice(0, 10)) + "T00:00:00");
  return REAL.tenders.map(function (t, i) {
    var d = t.closing_date ? Math.round((new Date(t.closing_date + "T00:00:00") - now) / 864e5) : 0, v = t.estimated_value_aed || t.estimated_value_sar;
    var vs = v ? (v >= 1e9 ? (v / 1e9).toFixed(1) + " مليار" : (v / 1e6).toFixed(1) + " مليون") : "";
    return [(window.MIGOPPID ? MIGOPPID(i) : t.ref ? "ET" + t.ref : "MD" + (i + 1)), t.kind, t.title_ar, t.entity_ar, t.city || (window.MIGREG ? MIGREG.name(t.region_code) : ""), "المحلي", t.sector_ar, d, vs, t.category === "rfq" ? t.source_url || "" : "", t.ref, t.procurement_type, t.publish_date, t.closing_date];
  }).filter(function (o) { return !openOnly || (window.MIGOPEN ? MIGOPEN(o[13]) : o[7] > 0); });  /* open = closes after today (site.py MIGOPEN) */
}
function realIntl(openOnly) {
  if (!(window.REAL && REAL.tenders_intl && REAL.tenders_intl.length)) return null;
  /* an item of market «arab» goes to its continent, as the daily update files it (PLAYBOOK: Egypt / Morocco → africa, Jordan / Iraq → asia) */
  var AFA = ["مصر", "جيبوتي", "المغرب", "الجزائر", "تونس", "ليبيا", "السودان", "موريتانيا", "الصومال", "جزر القمر"];
  var MK = { gulf: "الخليجي", africa: "الأفريقي", asia: "الآسيوي", europe: "الأوروبي" }, now = new Date((window.MIGTODAY ? MIGTODAY() : new Date(Date.now() + 108e5).toISOString().slice(0, 10)) + "T00:00:00");
  /* «دولية · <country> – <city>» where a local opportunity shows its city or municipality (owner 2026-12-13 «بدل محلية اكتب دولية»; data/regions.js MIGREG.intl) */
  function intlPlace(t) { var x = window.MIGREG && MIGREG.intl ? MIGREG.intl(t) : null; return x ? "دولية" + (x.ar ? " · " + x.ar : "") + (t.city ? " – " + t.city : "") : (t.city ? t.city + " – " : "") + (t.country_ar || ""); }
  return REAL.tenders_intl.map(function (t, i) {
    var d = t.closing_date ? Math.round((new Date(t.closing_date + "T00:00:00") - now) / 864e5) : 0;
    var vs = t.estimated_value ? Math.round(t.estimated_value).toLocaleString("en-US") + " " + (t.currency || "") : "";
    return ["IN" + (i + 1), t.kind || "gov", t.title_ar, t.entity_ar, intlPlace(t), MK[t.market === "arab" ? (AFA.indexOf(t.country_ar) > -1 ? "africa" : "asia") : t.market] || "الخليجي", t.sector_ar, d, vs, t.category === "rfq" ? t.source_url || "" : "", t.ref, t.category === "rfq" ? t.source_name : t.procurement_type || "", t.publish_date, t.closing_date];
  }).filter(function (o) { return !openOnly || (window.MIGOPEN ? MIGOPEN(o[13]) : o[7] > 0); });  /* open = closes after today (site.py MIGOPEN) */
}
/* the closing line of an opportunity: closed (its closing date is today or earlier: site.py MIGOPEN) / tomorrow / in N days; an undated one points to its source */
function closeIn(o) { return !o[13] ? "موعد الإغلاق في المصدر" : o[7] <= 0 ? "مغلقة" : o[7] === 1 ? "يُغلق غداً" : "يُغلق بعد " + o[7] + " يوم"; }
var RO_ = realOpps(false), RI_ = realIntl(false); OPPS = (RO_ || []).concat(RI_ || []); window.MIG_REAL_OPPS = true;
'''

# ---------------- OPPORTUNITY DETAIL ----------------
PAGES['opportunity'] = ('كل الفرص المفتوحة – صنع في قطر', 'rfq', COMMON_CSS + '''
.odet { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 20px; align-items: start; }
.side2 { display: flex; flex-direction: column; gap: 16px; position: sticky; top: calc(env(safe-area-inset-top, 0px) + 84px); }
.cdown { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; text-align: center; }
.cdown div { background: var(--green-deep); color: #fff; border-radius: 12px; padding: 10px 4px; }
.cdown b { display: block; font-size: 1.7rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.cdown span { font-size: .72rem; opacity: .8; }
.facts2 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.facts2 div { background: var(--sunken); border-radius: 12px; padding: 12px; }
.facts2 small { display: block; color: var(--muted); font-size: .76rem; }
.facts2 b { font-size: .98rem; }
.reqs { margin: 0; padding-inline-start: 20px; display: flex; flex-direction: column; gap: 6px; }
.docs a { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; color: var(--fg); }
.docs a:hover { border-color: var(--green); }
.tline { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.tline li { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; font-size: .78rem; position: relative; }
.tline li .d { width: 30px; height: 30px; border-radius: 50%; border: 3px solid var(--line); background: var(--surface); display: grid; place-items: center; font-size: .75rem; font-weight: 800; z-index: 1; }
.tline li.done .d { border-color: var(--green); background: var(--green); color: #fff; }
.tline li.now .d { border-color: var(--gold); background: var(--gold); color: #fff; box-shadow: 0 0 0 6px rgba(156,111,36,.25); animation: pulseg 1.6s infinite; }
@keyframes pulseg { 50% { box-shadow: 0 0 0 10px rgba(156,111,36,.08); } }
.tline li::before { content: ""; position: absolute; top: 14px; inset-inline-start: -50%; width: 100%; height: 3px; background: var(--line); }
.tline li:first-child::before { display: none; }
.tline li.done::before, .tline li.now::before { background: var(--green); }
.sim a { display: block; padding: 10px; border: 1px solid var(--line); border-radius: 10px; color: var(--fg); font-size: .86rem; }
.sim a:hover { border-color: var(--gold); }
@media (max-width: 900px) { .odet { grid-template-columns: 1fr; } .side2 { position: static; } .facts2 { grid-template-columns: 1fr 1fr; } }
@media (max-width: 520px) { .tline { grid-template-columns: repeat(5, minmax(0,1fr)); font-size: .7rem; } }
''', '''
<div id="ohero"></div>
<main class="wrap pbody2" id="top"><div class="odet" id="odet"></div></main>
<script src="data/partners-on.js"></script>
''', OPPS_JS + '''
var DESC = { "مواد البناء": ["شهادة مطابقة للمواصفات القياسية القطرية أو ما يعادلها", "جدول توريد على دفعات حسب تقدم المشروع"], "الصناعات الغذائية": ["شهادة سلامة غذاء (ISO 22000 أو ما يعادلها)", "تسجيل المنتج لدى الجهة الرقابية المختصة في قطر", "صلاحية متبقية لا تقل عن 70% عند التسليم", "بطاقة بيانات باللغتين العربية والإنجليزية"], "البلاستيك والمطاط": ["شهادة مطابقة للمواصفة المطلوبة", "تقرير اختبار من مختبر معتمد", "عينة قبل الإنتاج الكمي"], "الكهرباء والكابلات": ["Datasheet لكل بند", "شهادات اختبار النوع (Type Test)", "شهادة المنشأ"], "المعادن والألمنيوم": ["شهادة المطحنة (MTC)", "مطابقة الدرجة المطلوبة", "تقرير فحص الأبعاد"], "الزجاج": ["شهادة مطابقة السماكة والمقاس", "اختبار الأمان للزجاج المقسّى", "خطة تعبئة ونقل آمنة"], "البتروكيماويات": ["شهادة تحليل (COA) لكل دفعة", "صحيفة بيانات السلامة (SDS)", "شروط الشحن (Incoterms)"], "الأدوية والطبي": ["تسجيل المنتج لدى وزارة الصحة العامة", "شهادة GMP", "سلسلة تبريد موثقة عند الحاجة"], "الأثاث": ["عينة معتمدة لكل صنف", "ضمان لا يقل عن سنتين", "التركيب في الموقع"] };
function closeOf(t) { var x = new Date(); x.setDate(x.getDate() + t[7]); x.setHours(15, 0, 0, 0); return x; }
function dAr(x) { return new Intl.DateTimeFormat("ar-QA-u-ca-gregory-nu-latn", { day: "numeric", month: "long", year: "numeric" }).format(x); }
var cdT;
function show() {
  /* the hash is decoded and compared case-insensitively in the URL-safe form of MIGOPPID (old links: #ETabc, #etrfi%20/%20doc1 …) */
  var hk = (location.hash || "").slice(1), id = window.MIGOPPKEY ? MIGOPPKEY(hk) : hk.toLowerCase();
  /* a removed duplicate (data/real.js REAL_OPPALIAS): its old id opens the record that was kept */
  if (window.REAL_OPPALIAS && REAL_OPPALIAS[id]) id = REAL_OPPALIAS[id];
  var t = OPPS.filter(function (o) { return (window.MIGOPPKEY ? MIGOPPKEY(o[0]) : o[0].toLowerCase()) === id; })[0];
  if (!t) {
    $("#ohero").innerHTML = HERO("m3.jpg", '<a href="dashboard.html#tenders">الفرص</a>', "كل الفرص المفتوحة", "اختر فرصة لعرض تفاصيلها والتقديم عليها.");
    $("#odet").innerHTML = '<div class="card2" style="grid-column:1/-1">' + OPPS.filter(function (o) { return window.MIGOPEN ? MIGOPEN(o[13]) : o[7] > 0; }).map(function (o) { return '<a class="sim" href="#' + o[0].toLowerCase() + '" style="display:block"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:10px;border:1px solid var(--line);border-radius:10px;color:var(--fg)"><span><b>' + o[2] + '</b><br><small class="muted">' + [o[3], o[4], o[5], o[13] ? "⏳ " + o[13] : ""].filter(function (v) { return v; }).join(" · ") + '</small></span>' + (window.MIGOPP && !MIGOPP.full("tenders") ? '<span class="mig-lk">🔒 التفاصيل للأعضاء</span>' : '') + '<span class="chip ' + (o[1] === "gov" ? "chip-green" : "chip-gold") + '">' + (o[1] === "gov" ? "مناقصة حكومية" : "طلب عرض سعر") + '</span></div></a>'; }).join("") + '</div>';
    return;
  }
  if (window.MIGPLAN) { var mk = { "المحلي": "local", "الخليجي": "gulf", "الأفريقي": "africa", "الآسيوي": "asia", "الأوروبي": "europe" }[t[5]]; if (!MIGPLAN.can("tenders") || !MIGPLAN.market(mk)) { try { sessionStorage.setItem("mig-gate", "تفاصيل الفرصة: " + t[2]); } catch (x) {} location.replace("register.html#" + (mk === "local" || mk === "gulf" ? "basic" : "premium")); return; } }
  /* the one rule (site.py MIGOPEN = functions/_lib/open.js): open only while the closing date is after today's Qatar date; a notice that
     closes today is closed, so the time left runs to the start of its closing day (Qatar time) */
  var isO = window.MIGOPEN ? MIGOPEN(t[13]) : t[7] > 0;
  var gov = t[1] === "gov", loc = t[5] === "المحلي", end = t[13] && isO ? new Date(t[13] + "T00:00:00+03:00") : null;
  var stage = t[13] && !isO ? 2 : 1;
  $("#ohero").innerHTML = HERO(gov ? "m1.jpg" : "m3.jpg", '<a href="dashboard.html#' + (gov ? "tenders" : "rfq") + '">' + (gov ? "المناقصات الحكومية" : "طلبات عروض الأسعار") + '</a> › ' + (t[10] || t[0]), t[2], t[3] + ' · ' + t[4] + ' · السوق ' + t[5], '<a class="btn btn-gold" href="#offer">كيف أقدّم؟</a><button class="btn" style="background:rgba(255,255,255,.14);color:#fff" type="button" id="shareO">🔗 مشاركة</button>');
  var reqs = DESC[t[6]] || ["مطابقة المواصفات المطلوبة", "شهادة المنشأ"];
  if (!loc) reqs = reqs.filter(function (r) { return !/قطر|القطرية/.test(r); }).concat(["الالتزام بشروط التسجيل والمواصفات المعتمدة في بلد الجهة الطارحة"]);
  var sim = OPPS.filter(function (o) { return o[6] === t[6] && o[0] !== t[0] && (window.MIGOPEN ? MIGOPEN(o[13]) : o[7] > 0); }).slice(0, 4);  /* open ones only */
  $("#odet").innerHTML =
    '<div style="display:flex;flex-direction:column;gap:18px;min-width:0">' +
    '<div class="card2 cin"><div style="display:flex;flex-wrap:wrap;gap:6px"><span class="chip chip-gray" dir="ltr">' + (t[10] || t[0]) + '</span>' + (t[9] ? '<a class="chip chip-green" href="' + t[9] + '" target="_blank" rel="noopener">' + (/mof\\.gov\\.ae|esupply|adgpg|\\.gov\\.ae/.test(t[9]) ? 'الإعلان الرسمي على بوابة المشتريات ↗' : 'مصدر الإعلان ↗') + '</a>' + (t[11] ? '<span class="chip chip-gray" style="white-space:normal;max-width:100%;overflow-wrap:anywhere">' + t[11] + '</span>' : '') : '') + '<span class="chip ' + (gov ? "chip-green" : "chip-gold") + '">' + (gov ? "مناقصة حكومية" : "طلب عرض سعر") + '</span><span class="chip chip-gray">' + t[6] + '</span><span class="chip ' + (!isO ? "chip-gray" : t[7] <= 3 ? "chip-red" : t[7] <= 10 ? "chip-amber" : "chip-green") + '">' + (!isO ? (t[13] ? "مغلقة" : "الموعد غير منشور") : "يُغلق بعد " + t[7] + " يوم") + '</span></div>' +
    '<div class="facts2"><div><small>القيمة التقديرية</small><b>' + (t[8] ? t[8] + ' ريال قطري' : 'غير معلنة') + '</b></div>' + (t[12] ? '<div><small>تاريخ الطرح</small><b>' + dAr(new Date(t[12] + 'T12:00:00')) + '</b></div>' : '') + '<div><small>آخر موعد للتقديم</small><b>' + (t[13] ? dAr(new Date(t[13] + 'T12:00:00')) : 'غير معلن') + '</b></div><div><small>مكان التسليم</small><b>' + t[4] + '</b></div><div><small>السوق</small><b>' + t[5] + '</b></div><div><small>' + (t[11] ? 'نوع الطرح' : 'مدة التنفيذ') + '</small><b>' + (t[11] || (gov ? "6 أشهر" : "30–60 يوماً")) + '</b></div></div></div>' +
    '<div class="card2 cin" style="animation-delay:.08s"><h2>وصف الطلب</h2><p>' + (gov ? "تطرح " + t[3] + " منافسة عامة لـ" : "يطلب " + t[3] + " عروض أسعار لـ") + t[2] + '، وفق الشروط والمواصفات الواردة في كراسة الطلب' + (loc ? '، مع مراعاة أفضلية المنتج الوطني حيث ينطبق' : '') + '.</p><h2>المتطلبات</h2><ul class="reqs">' + reqs.map(function (r) { return "<li>" + r + "</li>"; }).join("") + '<li>عرض فني وعرض مالي منفصلان</li></ul></div>' +
    '<div class="card2 cin" style="animation-delay:.16s"><h2>مراحل الطلب</h2><ol class="tline">' + ["الطرح", "الاستفسارات", "إغلاق التقديم", "فتح العروض", "الترسية"].map(function (s, i) { return '<li class="' + (i < stage ? "done" : i === stage ? "now" : "") + '"><span class="d">' + (i < stage ? "✓" : i + 1) + '</span>' + s + '</li>'; }).join("") + '</ol></div>' +
    '<div class="card2 cin" id="offer" style="animation-delay:.24s"><h2>التقديم على هذه الفرصة</h2><p>' + (t[9] ? 'تحميل الكراسة والمستندات وتقديم العروض يتم لدى الجهة الطارحة عبر إعلانها الرسمي ووفق شروطها.' : 'كل تفاصيل الطرح والمستندات ومواعيده هنا على المنصة. فريق المنصة يساعدك في تجهيز عرضك وتقديمه.') + '</p><div style="display:flex;gap:8px;flex-wrap:wrap">' + (t[9] ? '<a class="btn btn-green" href="' + t[9] + '" target="_blank" rel="noopener">افتح الإعلان الرسمي ↗</a><a class="btn btn-line" href="contact.html">استفسر من فريق المنصة</a>' : '<a class="btn btn-green" href="contact.html">استفسر من فريق المنصة</a>') + '</div></div>' +
    '</div>' +
    '<aside class="side2"><div class="card2"><h2>الوقت المتبقي</h2><div class="cdown" id="cd"><div><b>0</b><span>يوم</span></div><div><b>0</b><span>ساعة</span></div><div><b>0</b><span>دقيقة</span></div><div><b>0</b><span>ثانية</span></div></div><a class="btn btn-gold" href="#offer">كيف أقدّم؟</a></div>' +
    /* «شراكات صناعية» (partners.html): an OPEN opportunity only, shown by data/partners-on.js only while the owner's switch is on */
    (isO ? '<div class="card2" data-pt-on hidden><h2>🤝 ابحث عن شريك لهذه الفرصة</h2><p class="muted">فيها بنود لا تنتجها؟ انشر إعلان «تحالف لدخول مناقصة» في «شراكات صناعية»، ويطلب الانضمام مصنع عضو يغطيها.</p><a class="btn btn-green" href="/partners?tender=' + encodeURIComponent("/opportunity#" + (window.MIGOPPKEY ? MIGOPPKEY(t[0]) : t[0].toLowerCase())) + '#new">انشر إعلان تحالف</a></div>' : '') +
    '<div class="card2"><h2>الجهة الطارحة</h2><b>' + t[3] + '</b><span class="muted">📍 ' + t[4] + ' · السوق ' + t[5] + '</span><span class="muted">' + (t[9] ? "التفاصيل الملزمة في الإعلان الرسمي لدى الجهة" : gov ? "جهة حكومية" : "مشترٍ على المنصة") + '</span><a class="btn btn-line btn-sm" href="dashboard.html#' + (gov ? "tenders" : "rfq") + '">كل طلبات الجهة</a></div>' +
    '<div class="card2"><h2>فرص مشابهة</h2><div class="sim" style="display:flex;flex-direction:column;gap:8px">' + (sim.length ? sim.map(function (o) { return '<a href="#' + o[0].toLowerCase() + '"><b>' + o[2] + '</b><br><small class="muted">' + o[5] + ' · ' + closeIn(o) + '</small></a>'; }).join("") : '<span class="muted">لا توجد فرص مشابهة حالياً.</span>') + '</div></div></aside>';
  clearInterval(cdT);
  function tick() { var ms = end ? Math.max(0, end - Date.now()) : 0, b = $$("#cd b"); b[0].textContent = Math.floor(ms / 864e5); b[1].textContent = Math.floor(ms % 864e5 / 36e5); b[2].textContent = Math.floor(ms % 36e5 / 6e4); b[3].textContent = Math.floor(ms % 6e4 / 1e3); }
  tick(); cdT = setInterval(tick, 1000);
  if (window.MIGPARTNERS) MIGPARTNERS.reveal($("#odet"));
  $("#shareO").onclick = function () { var u = location.href; try { navigator.clipboard.writeText(u).then(function () { toast("تم نسخ رابط الفرصة"); }, function () { toast(u); }); } catch (x) { toast(u); } };
  window.scrollTo(0, 0);
}
show(); window.addEventListener("hashchange", show);
''')

# ---------------- FACTORIES DIRECTORY ----------------
# The factory directory (factories.html): the hand-researched list below + the verified companies (data/factories.js MIGFAC) + the
# members imported from the old site (data/oldfac.js MIGOLDFAC) that are in Qatar, without repeats. site.py runs this same code
# (node) to print the directory count on the home and about pages, so every count of the directory is the same number.
FAC_DIR_JS = '''
/* the directory: the public-source companies of data/factories.js (each with its own page) and the members of data/oldfac.js.
   (The 18 hand-typed rows that were here were the same companies as MIGFAC rows: dropped 2026-11-28, their MIGFAC rows show instead.) */
var FAC = [];
var PROFILE = "قطر للزجاج المسطح";
var COVER = { "مواد البناء": "m3", "الأسمنت": "m3", "السيراميك": "m3", "الحديد": "m4", "الألمنيوم": "m4", "الأغذية": "m2", "الدهانات": "m1", "التكييف": "e2", "الكابلات": "e2", "الدفاعية": "e0", "الطيران": "e0", "اليخوت": "e3", "الصناعات الغذائية": "m2", "البتروكيماويات": "m1", "الكيماويات": "m1", "المعادن": "m4", "الأدوية": "e1", "الكهرباء": "e2", "الورق": "m3", "السيارات وقطع الغيار": "e0", "البلاستيك والتغليف": "m3", "الزجاج": "m0", "الأنابيب": "m4", "المعادن المشكلة": "m4", "الكهربائية": "e2", "التبريد": "e2", "الألبان": "m2", "التمور": "m2", "المنظفات": "m1", "الأسمدة": "m1", "معالجة المياه": "m1", "الطباعة": "m3", "الأثاث": "m3", "الخرسانة": "m3", "الرخام": "m3", "المياه المعبأة": "m2", "المخابز": "m2", "الزراعة": "m2", "الإلكترونيات": "e2" };
if (window.MIGFAC) MIGFAC.forEach(function (f) { if (FAC.some(function (x) { return x[0] === f.name_ar; })) return; var cv = "e3"; Object.keys(COVER).forEach(function (k) { if ((f.sector_ar || "").indexOf(k) > -1) cv = COVER[k]; }); FAC.push([f.name_ar, f.sector_ar, f.city, "مصنع", f.description_ar || (f.main_products_ar || []).join("، "), 0, "", cv, f.source_url, f.website, "", "", f.name_en || "", f.slug || ""]); });
function NN(t) { return String(t).replace(/[ةه]/g, "ه").replace(/[ىي]/g, "ي").replace(/[أإآ]/g, "ا").replace(/\\s+/g, " ").replace(/^(مصنع|شركة|الشركة)\\s+/, "").trim().toLowerCase(); }
/* a member listed only as «دولة قطر»: in Qatar, its municipality not stated (never guessed) */
var NOEM = "قطر (البلدية غير محددة)";
if (window.MIGOLDFAC) MIGOLDFAC.forEach(function (o, oi) { if (FAC.some(function (x) { return NN(x[0]) === NN(o[0]); }) || /obeikan|العبيكان/i.test(o[0]) || (o[2] !== "دولة قطر" && o[2] !== "دولة قطر" && !MIGREG.of(o[2]))) return; var cv = "e3"; Object.keys(COVER).forEach(function (k) { if (o[1].indexOf(k) > -1) cv = COVER[k]; }); FAC.push([o[0], o[1], MIGREG.of(o[2]) ? o[2] : NOEM, o[3], o[8] || "منشأة في دليل منصة صنع في قطر.", o[4], o[5] >= 0 ? "SP:" + o[5] + ":" + o[6] : "", cv, o[7], "", "old", oi]); });
'''
PAGES['factories'] = ('دليل المصانع – صنع في قطر', 'factories', COMMON_CSS + '''
.fstats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.fstats a { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 14px; color: var(--fg); border-inline-start: 4px solid var(--green); transition: transform .2s ease; }
.fstats a:hover { transform: translateY(-3px); }
.fstats b { display: block; font-size: 1.6rem; font-weight: 800; color: var(--green); }
.fstats span { font-size: .82rem; color: var(--muted); }
.fgrid3 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
.fc { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; color: var(--fg); transition: transform .25s ease, box-shadow .25s ease; }
.fc:hover { transform: translateY(-5px); box-shadow: 0 18px 34px -20px rgba(0,0,0,.4); }
.fc .cv { height: 92px; background-size: cover; background-position: center; position: relative; }
.fc .cv::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(4,25,14,.6), rgba(4,25,14,.1)); }
.fc .lg { position: absolute; bottom: -26px; inset-inline-start: 14px; z-index: 1; width: 58px; height: 58px; border-radius: 14px; background: #fff; border: 1px solid var(--line); display: grid; place-items: center; font-weight: 800; color: #8A1538; overflow: hidden; padding: 4px; font-size: 1.2rem; }
.fc .lg img { max-width: 100%; max-height: 100%; }
.fc .lg i.sp { display: block; width: 56px; height: 56px; background-size: 560px 560px; background-repeat: no-repeat; border-radius: 12px; }
.fc .b { padding: 32px 14px 14px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
.fc h3 { font-size: .96rem; font-weight: 800; line-height: 1.45; }
.fc small { color: var(--muted); font-size: .78rem; }
.fc .ft { display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: auto; padding-top: 8px; }
@media (max-width: 1000px) { .fgrid3 { grid-template-columns: repeat(2, 1fr); } .fstats { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 480px) { .fgrid3 { grid-template-columns: 1fr; } }
''', '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="fstats"><a href="#verified"><b class="num" id="fsN">{{N_DIR}}</b><span>منشأة ومصنع في الدليل</span></a><a href="cities.html"><b class="num">{{N_GOV}}</b><span>بلديات بمناطقها الصناعية والحرة</span></a><a href="market.html"><b class="num">{{N_MPROD}}</b><span>منتج في السوق</span></a><a href="rfqs.html"><b class="num">{{N_RFQPUB}}</b><span>طلب عرض سعر منشور</span></a></div>
  <div class="tools2"><input type="search" id="q" placeholder="ابحث باسم المصنع أو المنتج أو التخصص…" aria-label="بحث"><select id="pp" aria-label="المنتج"><option value="">كل المنتجات</option></select><select id="c" aria-label="البلدية"></select><select id="s" aria-label="القطاع"><option value="">كل القطاعات</option></select><select id="k" aria-label="النوع"><option value="">كل الأنواع</option><option value="مصنع">مصانع</option><option value="مورد">موردون</option><option value="شركة">شركات</option></select><label style="display:flex;align-items:center;gap:6px;font-size:.88rem"><input type="checkbox" id="v"> ✓ موثّق فقط</label></div>
  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span id="cnt" class="muted"></span><span class="note2">يجمع الدليل مصانع قطرية من مصادر عامة موثّقة الرابط، إلى جانب أعضاء المنصة المسجّلين.</span></div>
  <div class="fgrid3" id="grid"></div>
  <button class="btn btn-line" type="button" id="fMore" style="align-self:center" hidden>عرض المزيد</button>
</main>
''', FAC_DIR_JS + '''
var FP = {};
if (window.MIGFAC) MIGFAC.forEach(function (f) { if (!FP[f.name_ar]) FP[f.name_ar] = f.main_products_ar || []; });
var allP = []; FAC.forEach(function (f) { (FP[f[0]] || []).forEach(function (x) { if (allP.indexOf(x) < 0) allP.push(x); }); });
$("#pp").innerHTML += allP.map(function (x) { return "<option>" + x + "</option>"; }).join("");
/* a member's card shows the first products it listed (data/oldfac.js column 9; the product filter above keeps the researched companies' list) */
if (window.MIGOLDFAC) MIGOLDFAC.forEach(function (o) { if (o && o[0] && !FP[o[0]]) FP[o[0]] = (o[9] || []).filter(function (x) { return x !== o[1]; }).slice(0, 4); });
function uniq(i) { var u = []; FAC.forEach(function (f) { if (u.indexOf(f[i]) < 0) u.push(f[i]); }); return u; }
$("#c").innerHTML = MIGREG.opts(MIGREG.take()) + '<option value="-">' + NOEM + '</option>';
function FR(f) { return MIGREG.of(f[2]) || (f[10] === "old" ? "" : MIGREG.seller(f[0])); }
var SHOW = 24;
(function () { var n = $("#fsN"); if (n) n.textContent = FAC.length.toLocaleString("en-US"); })();  /* the same count as the home and about pages (site.py N_DIR) */
function FURL(f) { if (f[13]) return window.MIGPROF ? MIGPROF("x", f[13]) : "company.html#x-" + encodeURIComponent(f[13]); if (f[9]) return "https://" + String(f[9]).replace(/^https?:\\/\\//, ""); return f[8] || "factories.html"; }
function FEXT(f) { return f[10] !== "old" && FURL(f).indexOf("http") === 0; }
$("#s").innerHTML += uniq(1).map(function (x) { return "<option>" + x + "</option>"; }).join("");
try { var pq = sessionStorage.getItem("mig-q"); if (pq) { $("#q").value = pq; sessionStorage.removeItem("mig-q"); } var pc = sessionStorage.getItem("mig-city"); if (pc) { if (MIGREG.of(pc)) $("#c").value = MIGREG.of(pc); sessionStorage.removeItem("mig-city"); } } catch (x) {}
if (location.hash === "#verified") $("#v").checked = true;
if (/^#q=/.test(location.hash)) $("#q").value = decodeURIComponent(location.hash.slice(3));
function render() {
  var q = $("#q").value.trim(), c = $("#c").value, s = $("#s").value, k = $("#k").value, v = $("#v").checked, pp = $("#pp").value, ql = q.toLowerCase();
  var l = FAC.filter(function (f) { var pr = (FP[f[0]] || []).join(" "); return (!c || FR(f) === c || (c === "-" && !FR(f))) && (!s || f[1] === s) && (!k || String(f[3]).indexOf(k) > -1) && (!v || f[5]) && (!pp || pr.indexOf(pp) > -1) && (!q || (f[0] + f[1] + f[4] + " " + pr).toLowerCase().indexOf(ql) > -1); });
  $("#cnt").textContent = l.length + " منشأة مطابقة";
  var total = l.length; l = l.slice(0, SHOW); var mb = $("#fMore"); if (mb) { mb.hidden = total <= SHOW; mb.textContent = "عرض المزيد (" + (total - SHOW) + " منشأة أخرى)"; }
  $("#grid").innerHTML = l.length ? l.map(function (f, i) { return '<a class="fc cin" style="animation-delay:' + Math.min(i, 12) * 50 + 'ms" href="' + (f[10] === "old" ? (window.MIGPROF ? MIGPROF("m", f[11]) : "company.html#" + f[11]) : FURL(f)) + '"' + (FEXT(f) ? ' target="_blank" rel="noopener"' : "") + "" + '><div class="cv" style="background-image:url(img/' + f[7] + '.jpg)"><span class="lg">' + (f[6] && f[6].indexOf("SP:") === 0 ? spr(f[6]) : f[6] ? '<img src="' + f[6] + '" alt="">' : (window.MIGLANG === "en" && f[12] ? f[12] : f[0].replace(/^(مصنع|شركة|الشركة|مورد)\\s+/, "")).charAt(0)) + '</span></div><div class="b"><h3>' + f[0] + '</h3><small>🏷️ ' + f[1] + ' · ' + f[3] + '</small><small>📍 ' + f[2] + (MIGREG.of(f[2]) || !FR(f) ? '' : ' · ' + MIGREG.name(FR(f))) + '</small><p class="muted" style="font-size:.84rem">' + f[4] + '</p><div style="display:flex;flex-wrap:wrap;gap:5px">' + (FP[f[0]] || []).map(function (x) { var hit = (pp && x === pp) || (ql && x.toLowerCase().indexOf(ql) > -1); return '<span style="font-size:.74rem;border-radius:6px;padding:1px 8px;font-weight:700;' + (hit ? 'background:var(--green);color:#fff' : 'background:var(--gold-soft);color:var(--gold-deep)') + '">📦 ' + x + '</span>'; }).join("") + '</div><div class="ft">' + (f[5] ? '<span class="chip chip-green">✓ موثّق</span>' : f[10] === "old" ? '<span class="chip chip-gray">مسجّل</span>' : '<span class="chip chip-gray">من مصادر عامة</span>') + '<span class="more" style="font-size:.84rem;color:var(--green);font-weight:700">' + (FEXT(f) ? "الموقع الرسمي ↗" : "ملف المصنع ←") + '</span></div></div></a>'; }).join("") : '<div class="card2" style="grid-column:1/-1;text-align:center">لا توجد نتائج بهذه الفلاتر.</div>';
}
function spr(v) { var a = v.split(":"), c = +a[2]; return '<i class="sp" role="img" aria-label="الشعار" style="background-image:url(img/old/lg' + a[1] + '.jpg);background-position:-' + (c % 10) * 56 + 'px -' + Math.floor(c / 10) * 56 + 'px"></i>'; }
$("#fMore").addEventListener("click", function () { SHOW += 24; render(); });
["#q", "#c", "#s", "#k", "#v", "#pp"].forEach(function (id) { $(id).addEventListener(id === "#q" ? "input" : "change", function () { SHOW = 24; }); });
$("#grid").addEventListener("click", function (e) {
  var a = e.target.closest("[data-old]"); if (!a) return; e.preventDefault(); var f = FAC[+a.dataset.old];
  var o = document.createElement("div"); o.className = "pdov";
  o.innerHTML = '<div class="box" role="dialog" aria-modal="true" style="position:relative;max-width:560px"><button class="x" type="button" aria-label="إغلاق">✕</button><div class="bd" style="padding:22px;display:flex;flex-direction:column;gap:10px"><div style="display:flex;gap:14px;align-items:center"><span class="fc" style="position:static;display:block"><span class="lg" style="position:static">' + (f[6] ? spr(f[6]) : f[0].charAt(0)) + '</span></span><div><h2 style="margin:0;font-size:1.2rem">' + f[0] + '</h2><small class="muted">🏷️ ' + f[1] + ' · ' + f[3] + '</small></div></div><dl style="display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0"><dt class="muted">الموقع</dt><dd style="margin:0">📍 ' + f[2] + '</dd><dt class="muted">القطاع</dt><dd style="margin:0">' + f[1] + '</dd><dt class="muted">الحالة</dt><dd style="margin:0">' + (f[5] ? '<span class="chip chip-green">✓ مصنع معتمد</span>' : '<span class="chip chip-gray">منشأة في الدليل</span>') + '</dd></dl><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><a class="btn btn-green" href="contact.html#rfq-form">📝 اطلب عرض سعر</a><a class="btn btn-line" href="' + f[8] + '" target="_blank" rel="noopener">الملف الكامل ↗</a></div></div></div>';
  document.body.appendChild(o); o.addEventListener("click", function (ev) { if (ev.target === o || ev.target.closest(".x")) o.remove(); });
});
["#q"].forEach(function (id) { $(id).addEventListener("input", render); });
["#c", "#s", "#k", "#v", "#pp"].forEach(function (id) { $(id).addEventListener("change", render); });
render();
''')

# ---------------- CITIES ----------------
PAGES['cities'] = ('المناطق الصناعية والحرة – صنع في قطر', 'cities', COMMON_CSS + '''
.ctabs { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; }
.ctabs button { flex: none; display: flex; align-items: center; gap: 8px; border: 1px solid var(--line); background: var(--surface); border-radius: 12px; padding: 10px 14px; cursor: pointer; font-weight: 700; font-size: .9rem; color: var(--fg); transition: all .2s ease; }
.ctabs button.on { background: var(--green); border-color: var(--green); color: #fff; transform: translateY(-2px); }
.city { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 0; background: var(--surface); border: 1px solid var(--line); border-radius: 20px; overflow: hidden; }
.city .ph { min-height: 340px; background-size: cover; background-position: center; position: relative; }
.city .ph::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(4,25,14,.85), rgba(4,25,14,.15)); }
.city .ph .in { position: absolute; inset: auto 20px 20px; z-index: 1; color: #fff; display: flex; flex-direction: column; gap: 6px; }
.city .ph h2 { font-size: 1.6rem; font-weight: 800; }
.city .b { padding: 22px; display: flex; flex-direction: column; gap: 14px; }
.city h3 { font-size: 1rem; font-weight: 800; }
.city ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.city li { background: var(--sunken); border-radius: 10px; padding: 8px 10px; font-size: .84rem; display: flex; justify-content: space-between; gap: 6px; }
.allc { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px; }
.allc button { text-align: start; border: 1px solid var(--line); background: var(--surface); border-radius: 10px; padding: 10px 12px; cursor: pointer; font-size: .86rem; color: var(--fg); display: flex; justify-content: space-between; gap: 8px; transition: border-color .2s ease; }
.allc button:hover { border-color: var(--green); }
.allc button { align-items: center; padding: 6px 10px 6px 6px; }
.allc .cimg { flex: none; width: 74px; height: 56px; border-radius: 8px; background-size: cover; background-position: center; }
.allc .ctx { flex: 1; min-width: 0; line-height: 1.5; }
.nsrc { font-size: .78rem; font-weight: 700; margin-top: auto; }
.allc .cg { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; margin-top: 10px; padding: 6px 0; border-bottom: 2px solid var(--green-soft); font-weight: 800; color: var(--fg); }
.allc .cg small { font-size: .66rem; color: var(--gold-deep); letter-spacing: .06em; } .allc .cg span { color: var(--muted); font-weight: 600; font-size: .8rem; } .allc .cg em { margin-inline-start: auto; font-style: normal; font-size: .8rem; color: var(--green); }
.swap { animation: cin .5s ease; }
@media (max-width: 860px) { .city { grid-template-columns: 1fr; } .city .ph { min-height: 240px; } }
@media (max-width: 480px) { .city ul { grid-template-columns: 1fr; } }
''', '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="ctabs" id="ctabs" role="tablist"></div>
  <div id="city"></div>
  <div class="card2"><h2>المناطق الصناعية والحرة حسب البلدية</h2><p class="muted">اختر منطقة لعرض مصانع بلديتها في دليل المصانع، أو افتح صفحة البلدية لعرض مناقصاتها ومنتجاتها ومشاريعها.</p><div class="allc" id="allc"></div></div>
</main>
''', '''
var CITY = [
 ["🛢️", "مدينة رأس لفان الصناعية", "بلدية الخور والذخيرة", "بدأ تشغيلها عام 1996", "مدينة قطر للطاقة الصناعية على الساحل الشمالي الشرقي، مركز إنتاج الغاز الطبيعي المسال وتصديره، وتضم ميناء رأس لفان ومصنعي أوريكس واللؤلؤة لتحويل الغاز إلى سوائل.", ["الغاز الطبيعي المسال", "تحويل الغاز إلى سوائل", "البتروكيماويات", "الكهرباء والمياه"], ["قطر للطاقة للغاز الطبيعي المسال", "أوريكس جي تي إل", "اللؤلؤة جي تي إل"], "rg-KHO", "KHO", "https://www.qatarenergy.qa"],
 ["🏭", "مدينة مسيعيد الصناعية", "بلدية الوكرة", "نحو 104 كم²", "مدينة صناعية تديرها قطر للطاقة على بعد ساعة تقريباً بالطريق جنوب الدوحة، وفيها صناعات البتروكيماويات والأسمدة والحديد والصلب والألمنيوم.", ["البتروكيماويات", "الأسمدة الكيماوية", "الحديد والصلب", "الألمنيوم"], ["قطر للأسمدة الكيماوية (قافكو)", "قطر للبتروكيماويات (قابكو)", "قطر للصلب"], "rg-WAK", "WAK", "https://www.qatarenergy.qa"],
 ["✈️", "منطقة رأس بوفنطاس الحرة", "بلدية الوكرة", "المنطقة الحرة المتصلة بمطار حمد الدولي", "منطقة حرة تابعة لهيئة المناطق الحرة – قطر تخدم المنتجات عالية القيمة والحساسة للوقت، وتضم حديقة الأعمال والابتكار.", ["المنتجات عالية القيمة", "الخدمات اللوجستية", "التقنيات الناشئة"], [], "rg-WAK", "WAK", "https://qfz.gov.qa"],
 ["⚓", "منطقة أم الحول الحرة", "بلدية الوكرة", "المنطقة الحرة المينائية بجوار ميناء حمد", "منطقة حرة تتيح لشركات الشحن الدولية الوصول إلى صناعات الكيماويات والنفط والغاز والمعدات الثقيلة.", ["الكيماويات", "النفط والغاز", "المعدات الثقيلة", "الشحن الدولي"], [], "rg-WAK", "WAK", "https://qfz.gov.qa"],
 ["🏗️", "منطقة مسيعيد الصناعية (مناطق)", "بلدية الوكرة", "11,125,448 م² إجمالي المساحة", "منطقة صناعية تابعة لشركة المناطق الاقتصادية «مناطق» بجوار ميناء حمد، للبتروكيماويات والأسمدة الكيماوية والمعادن والورش ومواد البناء الأولية.", ["البتروكيماويات", "الأسمدة الكيماوية", "المعادن", "مواد البناء الأولية"], [], "rg-WAK", "WAK", "https://manateq.qa"],
 ["📦", "منطقة بركة العوامر اللوجستية", "بلدية الوكرة", "9,677,993 م² إجمالي المساحة", "منطقة لوجستية تابعة لمناطق قرب ميناء حمد، تتيح للشركات بناء مرافقها وصالات العرض والمكاتب على قطع تبدأ من 1000 م².", ["الخدمات اللوجستية", "المستودعات", "صالات العرض"], [], "rg-WAK", "WAK", "https://manateq.qa"],
 ["🛢️", "منطقة امتياز دخان", "بلدية الشحانية", "767 كم²", "منطقة الامتياز البرية لقطر للطاقة على الساحل الغربي، على بعد ساعة تقريباً غرب الدوحة.", ["إنتاج النفط والغاز"], [], "rg-SHH", "SHH", "https://www.qatarenergy.qa"]
];
var ZT = { industrial_city: "مدينة صناعية", industrial_area: "منطقة صناعية", free_zone: "منطقة حرة", tech_park: "مجمع تقني وعلمي", port_zone: "ميناء ومنطقة مينائية" };
var ALL = (window.MIGZONES || []).map(function (z) { return z; });
var ci = 0;
$("#ctabs").innerHTML = CITY.map(function (c, i) { return '<button role="tab"' + (i ? "" : ' class="on"') + ' data-i="' + i + '">' + c[0] + ' ' + c[1].replace(/\\s*\\(.*?\\)/, "").replace(/ – .*$/, "").replace(/ وميناء .*$/, "") + '</button>'; }).join("");
function showCity() {
  var c = CITY[ci];
  $("#city").innerHTML = '<div class="city swap"><div class="ph" style="background-image:url(img/' + c[7] + '.jpg)"><div class="in"><span class="chip chip-gold" style="align-self:flex-start">📊 ' + c[3] + '</span><h2>' + c[0] + ' ' + c[1] + '</h2><span>📍 ' + c[2] + '</span></div></div><div class="b"><p>' + c[4] + '</p><h3>القطاعات المستهدفة</h3><ul>' + c[5].map(function (x) { return '<li>🏢 ' + x + ' <span class="chip chip-green">قطاع رئيسي</span></li>'; }).join("") + '</ul><h3>مصانع من البلدية في دليل المنصة</h3><ul>' + c[6].map(function (x) { return '<li>🔹 ' + x + ' <span class="chip chip-gold">في الدليل</span></li>'; }).join("") + '</ul><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-green" href="factories.html" data-city="' + c[8] + '">استعراض مصانع البلدية</a><a class="btn btn-line" href="region.html#' + c[8] + '">صفحة البلدية</a>' + (c[9] ? '<a class="btn btn-line" href="' + c[9] + '" target="_blank" rel="noopener">الموقع الرسمي ↗</a>' : '') + '</div></div></div>';
}
$("#ctabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; ci = +b.dataset.i; $$("#ctabs button").forEach(function (x) { x.classList.toggle("on", x === b); }); showCity(); });
var CIND = ["m0.jpg", "m1.jpg", "m2.jpg", "m3.jpg", "m4.jpg", "e0.jpg", "e1.jpg", "e2.jpg", "e3.jpg", "e4.jpg"];
function CIMG(c, rg, k) { return k === 0 ? MIGREG.img(rg) : "img/" + CIND[(c.length * 7 + k * 3) % CIND.length]; }
$("#allc").innerHTML = MIGREG.list.map(function (r) { var l = ALL.filter(function (z) { return z.region_code === r[0]; }); return l.length ? '<a class="cg" href="region.html#' + r[0] + '"><small>' + r[0] + '</small>بلدية ' + r[1] + ' <span>(' + l.length + ')</span><em>صفحة البلدية ←</em></a>' + l.map(function (z, k) { return '<button type="button" data-city="' + r[0] + '" title="' + (z.operator_ar || "").replace(/"/g, "") + '"><span class="cimg" style="background-image:url(' + CIMG(z.name_ar, r[0], k) + ')"></span><span class="ctx">📍 ' + z.name_ar + '<br><small class="muted">' + (ZT[z.type] || "") + (z.city ? " · " + z.city : "") + '</small></span><span class="muted">←</span></button>'; }).join("") : ""; }).join("");
document.addEventListener("click", function (e) { var a = e.target.closest("[data-city]"); if (!a) return; try { sessionStorage.setItem("mig-city", a.dataset.city); } catch (x) {} if (a.tagName === "BUTTON") location.href = "factories.html"; });
showCity();
if (!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) { var auto = setInterval(function () { ci = (ci + 1) % CITY.length; $$("#ctabs button").forEach(function (x, i) { x.classList.toggle("on", i === ci); }); showCity(); }, 7000); $("#ctabs").addEventListener("click", function () { clearInterval(auto); }); }
''')

# ---------------- MEDIA CENTER ----------------
PAGES['media-center'] = ('المركز الإعلامي – صنع في قطر', 'media', COMMON_CSS + '''
.vgrid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.vc { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; cursor: pointer; text-align: start; padding: 0; color: var(--fg); transition: transform .25s ease, box-shadow .25s ease; }
.vc:hover { transform: translateY(-5px); box-shadow: 0 18px 34px -20px rgba(0,0,0,.4); }
.vc .th { display: block; width: 100%; aspect-ratio: 16/9; max-width: 100%; background-size: cover; background-position: center; position: relative; }
.vc .th .pl { position: absolute; inset: 0; margin: auto; width: 56px; height: 56px; border-radius: 50%; background: rgba(255,255,255,.92); color: #5E0F27; display: grid; place-items: center; transition: transform .25s ease; }
.vc:hover .pl { transform: scale(1.15); }
.vc .th .du { position: absolute; bottom: 8px; inset-inline-end: 8px; background: rgba(0,0,0,.7); color: #fff; font-size: .75rem; border-radius: 6px; padding: 0 8px; }
.vc .b { width: 100%; box-sizing: border-box; padding: 14px; display: flex; flex-direction: column; gap: 6px; }
.vc h3 { font-size: .98rem; font-weight: 800; line-height: 1.5; }
.vc small { color: var(--muted); font-size: .8rem; }
.ngrid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.nrel { display: flex; flex-wrap: wrap; gap: 6px; } .nrel a { font-size: .76rem; font-weight: 700; background: var(--green-soft); color: var(--green); border-radius: 999px; padding: 3px 10px; }
.nw2 { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 0 0 16px; display: flex; flex-direction: column; gap: 8px; color: var(--fg); overflow: hidden; transition: transform .2s ease, box-shadow .2s ease; }
.nw2:hover { transform: translateY(-3px); box-shadow: 0 16px 28px -22px rgba(94,15,39,.55); }
.nw2 > :not(.nim) { margin-inline: 16px; }
.nim { position: relative; display: block; aspect-ratio: 16 / 9; background-size: cover; background-position: center; margin-bottom: 4px; }
.nim::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(4,25,14,.45), transparent 55%); }
.nim .chip { position: absolute; top: 10px; inset-inline-start: 10px; z-index: 1; background: var(--green); color: #fff; }
.nw2 h3 { font-size: 1rem; font-weight: 800; line-height: 1.55; }
.nw2:target { outline: 3px solid var(--gold); outline-offset: 2px; } /* an old news address of madeinqatar.qa (deploy/old_urls.py) lands on its card */
.evl { display: flex; flex-direction: column; gap: 10px; }
.ev2 { display: grid; grid-template-columns: 90px 1fr auto; gap: 14px; align-items: center; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px; }
.ev2 .d { background: var(--green); color: #fff; border-radius: 12px; text-align: center; padding: 8px 4px; font-weight: 800; line-height: 1.3; }
.ev2 .d small { display: block; font-weight: 600; font-size: .72rem; opacity: .85; }
.vmodal { position: fixed; inset: 0; background: rgba(4,15,9,.75); z-index: 70; display: grid; place-items: center; padding: 16px; }
.vmodal .box { width: min(860px, 100%); background: #000; border-radius: 16px; overflow: hidden; position: relative; }
.vmodal .box .th { aspect-ratio: 16/9; max-width: 100%; background-size: cover; background-position: center; display: grid; place-items: center; color: #fff; text-align: center; }
.vmodal .box .th div { background: rgba(0,0,0,.6); padding: 14px 18px; border-radius: 12px; max-width: 80%; }
.vmodal .x { position: absolute; top: 10px; inset-inline-end: 10px; z-index: 1; width: 38px; height: 38px; border-radius: 50%; border: 0; background: #fff; cursor: pointer; }
@media (max-width: 900px) { .vgrid, .ngrid { grid-template-columns: 1fr 1fr; } }
@media (max-width: 560px) { .vgrid, .ngrid { grid-template-columns: 1fr; } .ev2 { grid-template-columns: 70px 1fr; } .ev2 .btn { grid-column: 1 / -1; } }
''', '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="seg2" id="mtabs" role="tablist"><button class="on" data-k="news">📰 البوابة الإخبارية</button><button data-k="videos">🎥 المرئيات واللقاءات</button><button data-k="events">📅 المعارض والفعاليات</button></div>
  <section id="news" class="card2"><h2>البوابة الإخبارية</h2><div class="ngrid" id="ngrid"></div></section>
  <section id="videos" class="card2"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h2>المرئيات واللقاءات الصناعية</h2><div class="seg2" id="vcat"></div></div><div class="vgrid" id="vgrid"></div></section>
  <section id="events" class="card2"><h2>المعارض والفعاليات القادمة</h2><div class="evl" id="evl"></div><span class="note2">المواعيد وفق المواقع الرسمية للمنظمين؛ يُرجى التأكد منها قبل الزيارة.</span></section>
</main>
<div class="vmodal" id="vm" hidden></div>
''', '''
var NEWS = [];
var VID = [];
var EV = [];
function dA(d) { try { return new Intl.DateTimeFormat("ar-QA-u-ca-gregory-nu-latn", { day: "numeric", month: "long", year: "numeric" }).format(new Date(d)); } catch (e) { return d; } }
if (window.REAL && REAL.news.length) NEWS = (REAL.news.filter(function (n) { return n.category_ar !== "شؤون حكومية"; }).length ? REAL.news.filter(function (n) { return n.category_ar !== "شؤون حكومية"; }) : REAL.news).map(function (n) { return [n.category_ar, dA(n.date), n.title_ar, n.summary_ar, (window.MIGLANG === "en" && n.source_name_en) || n.source_name, n.url, n.locked, n.oid || ""]; });
if (window.REAL && REAL.events.length) EV = REAL.events.filter(function (e) { return (e.end_date || e.start_date) >= (window.MIGTODAY ? MIGTODAY() : ""); }).map(function (e) {  /* the upcoming ones only; past events stay on events.html */ var s = new Date(e.start_date), t = new Date(e.end_date || e.start_date), mo = new Intl.DateTimeFormat("ar-QA-u-ca-gregory-nu-latn", { month: "long", year: "numeric" }).format(s); return [s.getDate() + (t.getDate() !== s.getDate() ? "–" + t.getDate() : ""), mo, e.name_ar, e.city + (e.venue ? " · " + e.venue : ""), e.url, e.organizer]; });
var NK = [["أسمنت", "m3"], ["بناء", "m3"], ["عقار", "m3"], ["إسكان", "m3"], ["حديد", "m4"], ["صلب", "m4"], ["تعدين", "m4"], ["معادن", "m4"], ["بتروك", "m1"], ["كيماو", "m1"], ["بوليمر", "m1"], ["بروبيلين", "m1"], ["نفط", "m1"], ["طاقة", "e3"], ["كهرب", "e2"], ["هيدروجين", "e3"], ["أغذية", "m2"], ["غذائ", "m2"], ["زراع", "m2"], ["تمور", "m2"], ["ميناء", "hero"], ["موانئ", "hero"], ["صادرات", "hero"], ["تصدير", "hero"], ["لوجست", "hero"], ["شحن", "hero"], ["أدوية", "e1"], ["دواء", "e1"], ["صح", "e1"], ["معرض", "e2"], ["منتدى", "e0"], ["مؤتمر", "e0"], ["مصنع", "e0"], ["صناع", "m0"], ["تراخيص", "p2"], ["استثمار", "p2"], ["أسعار", "p2"], ["مؤشر", "p2"]];
var NPOOL = ["m0", "e0", "m4", "p2", "m1", "e2", "m3", "hero"];
function NIMG(n, i) { var t = n[2] + " " + n[3]; if (t.indexOf("تهنئكم بالعام الجديد 2027") > -1) return "news/newyear-2027"; for (var k = 0; k < NK.length; k++) if (t.indexOf(NK[k][0]) > -1) return NK[k][1]; return NPOOL[i % NPOOL.length]; }
/* NREL: news text → links to the factory profiles and the market departments it names (ES5) */
var NREL = (function () {
  function N(t) { return String(t || "").replace(/[ً-ْـ]/g, "").replace(/[ةه]/g, "ه").replace(/[ىي]/g, "ي").replace(/[أإآ]/g, "ا").replace(/[«»"'()\\[\\]،,.:؛!؟?\\-–—\\/]/g, " ").replace(/\\s+/g, " ").trim().toLowerCase(); }
  var AL = /[ء-يa-z0-9]/, F = [], seen = {};
  /* names too generic to be a company on their own */
  var STOP = { "قطر": 1, "الدوحه": 1, "الخليج": 1, "الوطنيه": 1, "الصناعات": 1, "الدوليه": 1, "العالميه": 1 };
  function add(name, href, cls) {
    var k = N(name).replace(/^(مصنع|شركه|الشركه|مؤسسه)\\s+/, "").replace(/\\s+(ذ م م|ش م ع|ش ذ م م|llc|l l c|fze|fzco|fzc|ltd)$/, "").trim();
    if (k.length < 4 || seen[k] || STOP[k] || !/[ء-ي]/.test(k)) return; seen[k] = 1; F.push([" " + k + " ", name, href, cls]);
  }
  (window.MIGOLDFAC || []).forEach(function (o, oi) { if (o && o[0] && (o[2] === "دولة قطر" || o[2] === "دولة قطر" || (window.MIGREG && MIGREG.of(o[2])))) add(o[0], (window.MIGPROF ? MIGPROF("m", oi) : "company.html#" + oi), "f"); });
  (window.MIGFAC || []).forEach(function (f) { if (f && f.name_ar) add(f.name_ar, f.slug && window.MIGPROF ? MIGPROF("x", f.slug) : "factories.html#q=" + encodeURIComponent(f.name_ar), "f"); });
  var SEC = [["food", "الصناعات الغذائية", /(اغذيه|غذائي|المشروبات|الالبان|التمور)/], ["build", "مواد البناء", /(مواد البناء|الاسمنت|اسمنت|السيراميك|الخرسانه)/], ["plastic", "البلاستيك والتغليف", /(بلاستيك|التغليف)/],
             ["elec", "الكهرباء والتكييف", /(الكابلات|التكييف|المعدات الكهربائيه)/], ["glass", "الزجاج", /(الزجاج)/], ["metal", "المعادن والألمنيوم", /(الالمنيوم|الحديد|الصلب|المعادن)/],
             ["petro", "البتروكيماويات", /(البتروكيماويات|الكيماويات)/], ["med", "الطبي والأدوية", /(الادويه|الدوائيه|الاجهزه الطبيه|المستلزمات الطبيه)/], ["furn", "الأثاث", /(الاثاث)/]];
  return function (txt) {
    var t = " " + N(txt) + " ", out = [], got = {};
    for (var i = 0; i < F.length && out.length < 3; i++) {
      var f = F[i], j = t.indexOf(f[0]);
      if (j < 0) { /* the name with one attached prefix letter (و / ب / ل / ك / ف) */ var m = t.match(new RegExp(" [وبلكف]" + f[0].slice(1).replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&"))); if (!m) continue; }
      var at = j >= 0 ? j : t.indexOf(m[0]), rest = t.slice(at + (j >= 0 ? f[0].length : m[0].length));
      if (f[0].split(" ").length <= 4 && /^ال/.test(rest)) continue;
      if (got[f[2]]) continue; got[f[2]] = 1; out.push([f[1], f[2], f[3]]);
    }
    for (var s = 0; s < SEC.length; s++) if (SEC[s][2].test(t)) { out.push([SEC[s][1], "market.html#cat-" + SEC[s][0], "s"]); break; }
    return out;
  };
})();
/* the factory profiles and market departments a news item names (NREL): public text only (a members-only item: its title) */
function NRELH(n) { var r = NREL(n[2] + " " + (n[6] ? "" : n[3] || "")); return r.length ? '<span class="nrel">' + r.map(function (x) { return '<a href="' + x[1] + '">' + (x[2] === "f" ? "🏭 " : "🗂️ ") + x[0] + '</a>'; }).join("") + '</span>' : ""; }
$("#ngrid").innerHTML = NEWS.map(function (n, i) { return '<article class="nw2 cin"' + (n[7] ? ' id="n-' + n[7] + '"' : "") + ' style="animation-delay:' + Math.min(i, 12) * 60 + 'ms"><span class="nim" style="background-image:url(img/' + NIMG(n, i) + '.jpg)"><span class="chip chip-green">' + n[0] + '</span></span><h3>' + n[2] + '</h3>' + (n[6] ? '<a class="mig-lk" href="' + MIGOPP.href("procurement") + '" style="align-self:flex-start">🔒 خبر المشتريات للأعضاء — سجّل الآن</a>' : '<p class="muted" style="font-size:.86rem">' + n[3] + '</p>') + '<small class="muted">📅 ' + n[1] + '</small>' + NRELH(n) + (n[5] && !(window.MIGOWN && MIGOWN(n[5])) ? '<a class="nsrc" href="' + n[5] + '" target="_blank" rel="noopener">المصدر: <span class="nsn">' + n[4] + '</span> ↗</a>' : '') + '</article>'; }).join("");
if (window.MIGVIDS && MIGVIDS.length) VID = MIGVIDS.map(function (v) { return ["yt/" + v.id, v.category_ar, v.duration || "", (v.date && v.date.length >= 10) ? dA(v.date.slice(0, 10)) : (v.date ? v.date.slice(0, 4) : "يوتيوب"), v.title_ar, v.channel, v.url]; });
var cats = ["الكل"]; VID.forEach(function (v) { if (cats.indexOf(v[1]) < 0) cats.push(v[1]); });
$("#vcat").innerHTML = cats.map(function (c, i) { return '<button' + (i ? "" : ' class="on"') + '>' + c + (i ? "" : " (" + VID.length + ")") + '</button>'; }).join("");
var vc = "الكل";
function rv() { $("#vgrid").innerHTML = VID.filter(function (v) { return vc === "الكل" || v[1] === vc; }).map(function (v, i) { return '<button class="vc cin" style="animation-delay:' + i * 50 + 'ms" data-v="' + VID.indexOf(v) + '"><span class="th" style="background-image:url(img/' + v[0] + '.jpg)"><span class="pl"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span><span class="du num">' + v[2] + '</span></span><span class="b"><span class="chip chip-gold" style="align-self:flex-start">' + v[1] + '</span><h3>' + v[4] + '</h3><small>🎤 ' + v[5] + ' · 📅 ' + v[3] + '</small></span></button>'; }).join(""); }
$("#vcat").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; vc = b.textContent.replace(/ \\(\\d+\\)$/, ""); $$("#vcat button").forEach(function (x) { x.classList.toggle("on", x === b); }); rv(); });
rv();
$("#vgrid").addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (!b) return; var v = VID[+b.dataset.v]; $("#vm").innerHTML = '<div class="box"><button class="x" id="vx" aria-label="إغلاق">✕</button><div class="th" style="background-image:url(img/' + v[0] + '.jpg)"><div><b>' + v[4] + '</b><br><small>🎤 ' + v[5] + '</small><br>' + (v[6] ? '<a class="btn btn-gold" style="margin-top:10px" href="' + v[6] + '" target="_blank" rel="noopener">شاهد على يوتيوب ↗</a>' : '') + '</div></div></div>'; $("#vm").hidden = false; });
$("#vm").addEventListener("click", function (e) { if (e.target.id === "vm" || e.target.id === "vx") $("#vm").hidden = true; });
$("#evl").innerHTML = (EV.length ? EV.map(function (e) { return '<div class="ev2"><span class="d num">' + e[0] + '<small>' + e[1] + '</small></span><div><b>' + e[2] + '</b><br><small class="muted">📍 ' + e[3] + '</small></div>' + (e[4] ? '<a class="btn btn-sm btn-green" href="' + e[4] + '" target="_blank" rel="noopener">الموقع الرسمي ↗</a>' : '') + '</div>'; }).join("") : '<p class="muted" style="margin:0">لا توجد فعاليات قادمة مسجّلة حالياً. <a href="events.html">أرشيف الفعاليات ←</a></p>');
$("#mtabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; $$("#mtabs button").forEach(function (x) { x.classList.toggle("on", x === b); }); document.getElementById(b.dataset.k).scrollIntoView({ behavior: "smooth", block: "start" }); });
function hashGo() { var h = location.hash.slice(1); if (h && document.getElementById(h)) { $$("#mtabs button").forEach(function (x) { x.classList.toggle("on", x.dataset.k === h); }); setTimeout(function () { document.getElementById(h).scrollIntoView({ block: "start" }); }, 200); } }
hashGo(); window.addEventListener("hashchange", hashGo);
''')

# ---------------- CONTACT ----------------
PAGES['contact'] = ('اتصل بنا – منصة صنع في قطر للمصانع والموردين', 'contact', COMMON_CSS + '''
.cgrid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); gap: 20px; align-items: start; }
.cinfo { display: flex; flex-direction: column; gap: 10px; }
.cinfo .it { display: flex; gap: 12px; align-items: center; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 14px; color: var(--fg); transition: transform .2s ease, border-color .2s ease; }
.cinfo .it:hover { transform: translateX(-4px); border-color: var(--green); }
.cinfo .ic { width: 46px; height: 46px; border-radius: 12px; background: var(--green-soft); color: var(--green); display: grid; place-items: center; font-size: 1.3rem; flex: none; }
.cinfo small { display: block; color: var(--muted); font-size: .78rem; }
.cinfo b { overflow-wrap: anywhere; }
.faq details { border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; background: var(--surface); }
.faq summary { cursor: pointer; font-weight: 700; }
.faq p { margin-top: 8px; color: var(--muted); }
.ferr { color: #B42318; font-weight: 700; margin: 0; }
.f2 [aria-invalid=true] { border-color: #B42318; }
/* the RFQ form (owner 2026-11-29): a line-items table (م · المنتج · الكمية + الوحدة · المواصفات · وقت التوريد), stacked cards on phones */
.rqf { gap: 18px; scroll-margin-top: 90px; }
.rqf h2 { margin: 0; }
.rq-sec { border: 0; margin: 0; padding: 0; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.rq-sec > legend { display: flex; align-items: center; gap: 8px; padding: 0; margin: 0 0 4px; font-weight: 800; font-size: 1rem; color: var(--fg); }
.rq-sec > legend .n { flex: none; width: 26px; height: 26px; border-radius: 50%; background: var(--green-deep, #8E0B20); color: #fff; display: inline-grid; place-items: center; font-size: .78rem; }
.rq-hint { margin: 0; font-size: .84rem; color: var(--muted); line-height: 1.8; }
.rq-tw { border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: var(--surface); }
.rq-t { width: 100%; border-collapse: collapse; table-layout: fixed; }
.rq-t th { background: var(--sunken); color: var(--muted); font-size: .8rem; font-weight: 800; text-align: start; padding: 10px 8px; border-bottom: 1px solid var(--line); }
.rq-t td { padding: 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
.rq-t tbody tr:last-child td { border-bottom: 0; }
.rq-t .w-n { width: 46px; } .rq-t .w-q { width: 22%; } .rq-t .w-d { width: 19%; } .rq-t .w-x { width: 48px; }
.rq-t input, .rq-t select { display: block; width: 100%; box-sizing: border-box; min-width: 0; font: inherit; font-size: .88rem; color: var(--fg); background: var(--surface); border: 1px solid var(--line); border-radius: 9px; padding: 8px 9px; }
.rq-t input[hidden] { display: none; }
.rq-t input:focus, .rq-t select:focus { outline: 2px solid var(--green); outline-offset: -1px; }
.rq-t [aria-invalid="true"] { border-color: #B42318; box-shadow: 0 0 0 2px rgba(180,35,24,.15); }
.rq-t .c-n { text-align: center; font-weight: 800; color: var(--muted); padding-top: 16px; }
.rq-t .rq-lb { display: none; }
.rq-q { display: flex; gap: 6px; } .rq-q input { flex: 1 1 55%; } .rq-q select { flex: 1 1 45%; }
.rq-dv { display: flex; flex-direction: column; gap: 6px; }
.rq-t .c-x { text-align: center; }
.rq-x { width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--line); background: var(--surface); color: #B42318; font: inherit; font-size: .9rem; cursor: pointer; }
.rq-x:hover:not([disabled]) { background: #FEF3F2; border-color: #F4B9B2; }
.rq-x[disabled] { opacity: .35; cursor: not-allowed; }
.rq-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.rq-add { border: 1px dashed var(--green); background: var(--green-soft); color: var(--green-deep, #8E0B20); border-radius: 10px; padding: 9px 16px; font: inherit; font-weight: 800; font-size: .9rem; cursor: pointer; }
.rq-add[disabled] { opacity: .5; cursor: not-allowed; }
.rq-send { align-self: flex-start; min-width: 220px; }
.rq-all { display: flex; flex-direction: column; gap: 18px; }
.rqf .fgrid2 { grid-template-columns: repeat(2, minmax(0, 1fr)); } .rqf .f2 > input, .rqf .f2 > select, .rqf .f2 > textarea { width: 100%; box-sizing: border-box; min-width: 0; }
@media (max-width: 600px) { .rqf .fgrid2 { grid-template-columns: minmax(0, 1fr); } }
.vh { position: absolute !important; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (max-width: 760px) {
  .rq-tw { border: 0; border-radius: 0; overflow: visible; background: none; }
  .rq-t, .rq-t tbody, .rq-t tr, .rq-t td { display: block; width: auto; }
  .rq-t thead, .rq-t colgroup { display: none; }
  .rq-t tbody tr { position: relative; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); padding: 10px 12px 12px; margin-bottom: 10px; }
  .rq-t td { border: 0; padding: 5px 0; }
  .rq-t td[data-l]::before { content: attr(data-l); display: block; font-size: .8rem; font-weight: 700; margin-bottom: 4px; color: var(--fg); }
  .rq-t .c-n { text-align: start; padding: 2px 0 4px; color: var(--green-deep, #8E0B20); }
  .rq-t .rq-no { display: none; } .rq-t .rq-lb { display: inline; }
  .rq-t .c-x { position: absolute; top: 6px; inset-inline-end: 8px; padding: 0; }
  .rq-send { align-self: stretch; }
}
@media (max-width: 860px) { .cgrid { grid-template-columns: 1fr; } }
''', '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="cgrid">
    <div class="cinfo">
      <button class="it" type="button" data-copy="+97444023000"><span class="ic">☎️</span><span><small>الهاتف الرسمي</small><b dir="ltr">4402 3000</b><small dir="ltr" style="text-align:right">+974 4402 3000</small></span></button>
      <div class="it"><span class="ic">🕗</span><span><small>مواعيد العمل</small><b>من الأحد للخميس، من 8 صباحاً حتى 4 عصراً</b><small>الجمعة والسبت إجازة</small></span></div>
      <a class="it" href="https://www.google.com/maps/search/?api=1&amp;query=%D8%AC%D9%84%D9%88%D8%A8%D9%84%20%D8%A8%D9%8A%D8%B2%D9%86%D8%B3%20%D8%B3%D9%86%D8%AA%D8%B1%D8%8C%20%D9%82%D8%B1%D9%8A%D8%A9%20%D8%A7%D9%84%D9%87%D8%AA%D9%85%D9%8A%D8%8C%20%D9%85%D8%A8%D9%86%D9%89%2036%D8%8C%20%D8%A7%D9%84%D8%AF%D9%88%D8%B1%20%D8%A7%D9%84%D8%B1%D8%A7%D8%A8%D8%B9%D8%8C%20%D8%B4%D8%A7%D8%B1%D8%B9%20230%D8%8C%20%D9%85%D9%86%D8%B7%D9%82%D8%A9%2027%D8%8C%20%D8%B7%D8%B1%D9%8A%D9%82%20%D8%A7%D9%84%D9%83%D9%88%D8%B1%D9%86%D9%8A%D8%B4%D8%8C%20%D8%A7%D9%84%D8%AF%D9%88%D8%AD%D8%A9%D8%8C%20%D9%82%D8%B7%D8%B1" target="_blank" rel="noopener"><span class="ic">📍</span><span><small>المقر الرئيسي (الدوحة) · افتح على الخريطة</small><b>جلوبل بيزنس سنتر، قرية الهتمي، مبنى 36، الدور الرابع، شارع 230، منطقة 27، طريق الكورنيش، الدوحة، قطر</b><small>دولة قطر</small></span></a>
      <button class="it" type="button" data-copy="info@madeinqatar.qa"><span class="ic">✉️</span><span><small>البريد الإلكتروني الرسمي</small><b>info@madeinqatar.qa</b></span></button>
      <div class="it"><span class="ic">🏢</span><span><small>الجهة المشغّلة للمنصة</small><b>المركز الاتحادي للخدمات والتنظيم</b></span></div>
      <div class="card2 faq"><h2>أسئلة شائعة</h2>
        <details open><summary>كيف أسجّل مصنعي؟</summary><p>اختر الباقة المناسبة لحجم مصنعك، واملأ استمارة التسجيل بالسجل التجاري والرخصة التجارية / الصناعية، وتصلك الفاتورة وتعليمات الدفع من فريق المنصة. بعد التحقق تحصل على شارة "موثّق" وملف رقمي كامل.</p><a class="fgo" href="register.html#plans">📝 ابدأ التسجيل الآن ←</a></details>
        <details><summary>هل يوجد تسجيل مجاني؟</summary><p>لا يوجد تسجيل مجاني. التسجيل بباقات سنوية تُختار وفق حجم مصنعك وإنتاجه، وتتيح لك المنصة الوصول إلى طلبات التوريد وفرص البيع من الجهات والمقاولين والمشترين.</p><a class="fgo" href="register.html#plans">📦 الباقات والأسعار ←</a></details>
        <details><summary>كيف أتابع طلب عرض السعر؟</summary><p>بعد الإرسال يظهر لك رقم الطلب. يتواصل معك فريق المنصة بشأن طلبك على بريدك أو هاتفك، وللاستفسار عن طلب أرسلته اكتب رقمه في صفحة متابعة الطلب.</p><a class="fgo" href="track.html">🎯 متابعة طلب أرسلته ←</a></details>
        <details><summary>أين أجد المناقصات وطلبات الأسعار؟</summary><p>في لوحة المصنع مقسّمة حسب البلدية والقطاع، مع كل تفاصيل المناقصة على صفحتها في المنصة.</p><a class="fgo" href="dashboard.html#tenders">📑 المناقصات وطلبات الأسعار ←</a></details>
        <details><summary>كيف أعرض منتجاتي في السوق؟</summary><p>بعد التسجيل تضيف منتجاتك من لوحة المصنع بحسب حد باقتك، فتظهر في السوق الإلكتروني للمشترين في الأسواق الخمسة.</p><a class="fgo" href="market.html">🛒 السوق الإلكتروني ←</a></details>
      </div>
    </div>
    <div style="display:flex;flex-direction:column;gap:20px">
      <form class="card2" id="msgF" novalidate><h2>✉️ أرسل استفسارك أو طلبك</h2><p class="muted">تصل رسالتك إلى فريق المنصة، ويتواصل معك على بريدك أو هاتفك. الحقول المعلّمة بـ * مطلوبة.</p><div class="fgrid2" id="msgFlds"><label class="f2">الاسم الكريم / المسؤول *<input id="c-n" maxlength="120" autocomplete="name" required></label><label class="f2">البريد الإلكتروني *<input id="c-e" type="email" dir="ltr" maxlength="254" autocomplete="email" required></label><label class="f2">رقم الهاتف / الواتساب<input id="c-p" type="tel" dir="ltr" maxlength="24" autocomplete="tel" placeholder="+974"></label><label class="f2">الشركة / المنشأة<input id="c-co" maxlength="160" autocomplete="organization"></label><label class="f2">صفة المرسل<select id="c-r"><option>صاحب منشأة / مصنع وطني</option><option>مشترٍ / شركة توريدات</option><option>مستثمر محلي / خليجي</option><option>جهة حكومية / شريك</option><option>أخرى</option></select></label><label class="f2">موضوع الرسالة<input id="c-s" maxlength="200"></label><label class="f2 full">تفاصيل الرسالة *<textarea id="c-m" maxlength="4800" required></textarea></label></div><p class="ferr" id="msgErr" role="alert" hidden></p><button class="btn btn-green" type="submit" style="align-self:flex-start">إرسال الرسالة الآن</button><div id="msgOk" hidden></div></form>
    </div>
  </div>
  <form class="card2 rqf" id="rfq-form" novalidate><h2>📝 طلب عرض أسعار (RFQ)</h2><p class="muted">يصل طلبك إلى فريق المنصة، ويتواصل معك بشأن عروض الأسعار على بريدك أو هاتفك. الحقول المعلّمة بـ * مطلوبة.</p><div id="rfqFlds" class="rq-all"><fieldset class="rq-sec"><legend><span class="n">1</span>الأصناف المطلوبة</legend><p class="rq-hint">اكتب كل صنف في سطر لوحده بكميته ووحدته ومواصفاته ووقت التوريد اللي تحتاجه. تقدر تضيف لحد 20 صنف في نفس الطلب.</p><div class="rq-tw"><table class="rq-t" id="r-items"><colgroup><col class="w-n"><col class="w-p"><col class="w-q"><col class="w-s"><col class="w-d"><col class="w-x"></colgroup><thead><tr><th scope="col" id="r-hn" translate="no">م</th><th scope="col">اسم المنتج *</th><th scope="col">الكمية *</th><th scope="col">المواصفات</th><th scope="col">وقت التوريد</th><th scope="col"><span class="vh">حذف الصنف</span></th></tr></thead><tbody id="r-rows"></tbody></table></div><div class="rq-foot"><button class="rq-add" type="button" id="r-add">+ إضافة صنف</button><small class="muted" id="r-cnt" aria-live="polite"></small></div></fieldset><fieldset class="rq-sec"><legend><span class="n">2</span>مكان التسليم</legend><div class="fgrid2"><label class="f2">بلدية التسليم<select id="r-g"><option value="">غير محدد</option><option value="DOH">الدوحة · Doha</option><option value="RAY">الريان · Al Rayyan</option><option value="WAK">الوكرة · Al Wakrah</option><option value="KHO">الخور والذخيرة · Al Khor and Al Thakhira</option><option value="SHA">الشمال · Al Shamal</option><option value="USL">أم صلال · Umm Salal</option><option value="DAA">الضعاين · Al Daayen</option><option value="SHH">الشحانية · Al Shahaniya</option></select></label><label class="f2">مدينة / منطقة التسليم<input id="r-c" maxlength="100"></label></div></fieldset><fieldset class="rq-sec"><legend><span class="n">3</span>بيانات التواصل</legend><div class="fgrid2"><label class="f2">الاسم *<input id="r-n" maxlength="120" autocomplete="name" required></label><label class="f2">الشركة<input id="r-co" maxlength="160" autocomplete="organization"></label><label class="f2">البريد الإلكتروني *<input id="r-e" type="email" dir="ltr" maxlength="254" autocomplete="email" required></label><label class="f2">الموبايل *<input id="r-ph" type="tel" dir="ltr" maxlength="24" autocomplete="tel" placeholder="+974" required></label></div></fieldset><fieldset class="rq-sec"><legend><span class="n">4</span>ملاحظات</legend><div class="fgrid2"><label class="f2">القطاع<select id="r-s"><option value="">اختر القطاع</option><option>الزجاج</option><option>مواد البناء</option><option>الصناعات الغذائية</option><option>البلاستيك والتغليف</option><option>الكهرباء والتكييف</option><option>المعادن والألمنيوم</option><option>البتروكيماويات والكيماويات</option><option>الطبي والأدوية</option><option>الأثاث</option><option>أخرى</option></select></label><label class="f2">آخر موعد للعروض<select id="r-d"><option value="">بدون موعد محدد</option><option>خلال أسبوع</option><option>خلال أسبوعين</option><option>خلال شهر</option></select></label><label class="f2 full">ملاحظات<textarea id="r-x" maxlength="4800" placeholder="شروط الدفع والتسليم، الشهادات المطلوبة، أي تفاصيل أخرى…"></textarea></label></div></fieldset></div><p class="ferr" id="rfqErr" role="alert" hidden></p><button class="btn btn-gold rq-send" type="submit">إرسال طلب عرض السعر</button><div id="rfqOk" hidden></div></form>
</main>
''', '''
document.addEventListener("click", function (e) { var c = e.target.closest("[data-copy]"); if (!c) return; var v = c.dataset.copy; try { navigator.clipboard.writeText(v).then(function () { toast("تم النسخ: " + v); }, function () { toast(v); }); } catch (x) { toast(v); } });
/* the two forms are real: POST /api/inquiries (data/mig-inquiry.js); only the platform's reference is shown as sent.
   Field ids stay as they are (@@ASSISTANT_EN@@ fills them: data/maryam-call.js maryam_fill_contact / maryam_fill_rfq, and presses submit). */
var EN = window.MIGLANG === "en", T = function (a, e) { return EN ? e : a; }, NL = String.fromCharCode(10);
function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function fv(id) { var el = $("#" + id); return el ? String(el.value || "").trim() : ""; }
var EMAIL = /^[^@ ]+@[^@ ]+[.][A-Za-z]{2,}$/;
function wire(o) {
  var f = $("#" + o.form), key = window.MIGINQ ? MIGINQ.key() : "", busy = false;
  function err(m, id) { var e = $("#" + o.err); e.textContent = m; e.hidden = !m; if (id) { var x = typeof id === "string" ? $("#" + id) : id; if (x) { x.setAttribute("aria-invalid", "true"); try { x.focus(); } catch (z) {} } } }
  f.addEventListener("input", function (e) { if (e.target.removeAttribute) e.target.removeAttribute("aria-invalid"); });
  f.addEventListener("submit", function (e) {
    e.preventDefault(); if (busy) return; err("");
    if (o.check) { var ck = o.check(); if (ck) { err(ck.err, ck.el); try { window.dispatchEvent(new CustomEvent("mig:inquiry", { detail: { error: ck.err, code: "missing", kind: o.kind } })); } catch (z) {} return; } }
    for (var i = 0; i < o.req.length; i++) if (!fv(o.req[i][0])) { err(T("أكمل: ", "Please fill in: ") + T(o.req[i][1], o.req[i][2]), o.req[i][0]); try { window.dispatchEvent(new CustomEvent("mig:inquiry", { detail: { error: $("#" + o.err).textContent, code: "missing", kind: o.kind } })); } catch (z) {} return; }
    if (!EMAIL.test(fv(o.mail))) { err(T("اكتب بريداً إلكترونياً صحيحاً.", "Enter a valid e-mail address."), o.mail); try { window.dispatchEvent(new CustomEvent("mig:inquiry", { detail: { error: $("#" + o.err).textContent, code: "invalid_email", kind: o.kind } })); } catch (z) {} return; }
    if (!window.MIGINQ) { err(T("تعذّر تحميل الإرسال، حدّث الصفحة.", "Sending could not load, please reload the page.")); return; }
    var b = f.querySelector('button[type="submit"]'), bt = b.textContent; busy = true; b.disabled = true; b.textContent = T("جارٍ الإرسال…", "Sending…");
    MIGINQ.send(o.kind, o.fields(), { key: key, page: "contact.html" + (o.kind === "rfq" ? "#rfq-form" : "") }).then(function (r) {
      busy = false; b.disabled = false; b.textContent = bt; b.hidden = true; $("#" + o.flds).hidden = true;
      var ok = $("#" + o.ok); ok.hidden = false;
      ok.innerHTML = '<div class="okbox2">✓ ' + esc(T(o.okAr, o.okEn)) + '<br>' + esc(T("رقم الطلب", "Reference")) + ': <b class="num"><bdi dir="ltr">' + esc(r.ref) + '</bdi></b> · ' + esc(T("احتفظ به للمتابعة.", "Keep it for follow-up.")) + '</div><button class="btn btn-line btn-sm" type="button" data-again style="align-self:flex-start;margin-top:8px">' + esc(T("إرسال طلب آخر", "Send another")) + '</button>';
    }, function (x) {
      busy = false; b.disabled = false; b.textContent = bt;
      err(x.error, x.field && o.ids[x.field]);
    });
  });
  f.addEventListener("click", function (e) {
    if (!e.target.closest("[data-again]")) return;
    o.clear.forEach(function (id) { var x = $("#" + id); if (x) x.value = ""; }); if (o.reset) o.reset();
    key = MIGINQ.key(); $("#" + o.ok).hidden = true; $("#" + o.ok).innerHTML = ""; $("#" + o.flds).hidden = false; f.querySelector('button[type="submit"]').hidden = false;
  });
}
wire({ form: "msgF", flds: "msgFlds", err: "msgErr", ok: "msgOk", kind: "contact", mail: "c-e",
  req: [["c-n", "الاسم", "your name"], ["c-e", "البريد الإلكتروني", "your e-mail"], ["c-m", "تفاصيل الرسالة", "the message"]],
  ids: { name: "c-n", email: "c-e", phone: "c-p", company: "c-co", subject: "c-s", message: "c-m" },
  clear: ["c-s", "c-m"],
  okAr: "وصلت رسالتك إلى فريق المنصة، وسيتواصل معك على بريدك أو هاتفك.", okEn: "Your message reached the platform's team; they will contact you by e-mail or phone.",
  fields: function () { var r = $("#c-r"), role = r ? r.options[r.selectedIndex].text : ""; return { name: fv("c-n"), email: fv("c-e"), phone: fv("c-p"), company: fv("c-co"), subject: fv("c-s"), message: (role ? T("صفة المرسل: ", "Sender: ") + role + NL + NL : "") + fv("c-m") }; } });
/* ---- the RFQ line items (owner 2026-11-29): rows of {name, qty, unit, specs, delivery}; row 1 keeps the ids #r-p / #r-q that the
   assistant's fill_rfq tool and the product pages fill; at least 1 row, at most RQ_MAX ---- */
var RQ_MAX = 20, RQ_LAST = {}, RQ_UNITS = [["قطعة", "piece"], ["كرتونة", "carton"], ["عبوة", "pack"], ["كجم", "kg"], ["طن", "ton"], ["لتر", "litre"], ["متر", "metre"], ["م²", "m²"], ["م³", "m³"], ["طقم", "set"], ["لفة", "roll"], ["كيس", "bag"], ["حاوية", "container"]];
var RQ_DLV = [["", "غير محدد", "Not set"], ["خلال أسبوع", "خلال أسبوع", "Within a week"], ["خلال أسبوعين", "خلال أسبوعين", "Within two weeks"], ["خلال شهر", "خلال شهر", "Within a month"], ["date", "تاريخ محدد…", "A specific date…"]];
function rqDig(v) { return String(v == null ? "" : v).replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); }).replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 1776); }); }
function rqUnitOpts() { return '<option value="">' + T("الوحدة", "Unit") + "</option>" + RQ_UNITS.map(function (u) { return '<option value="' + esc(u[0]) + '">' + esc(EN ? u[1] : u[0]) + "</option>"; }).join(""); }
function rqDlvOpts() { return RQ_DLV.map(function (d) { return '<option value="' + esc(d[0]) + '">' + esc(EN ? d[2] : d[1]) + "</option>"; }).join(""); }
function rqRow(first) {
  var id = function (x) { return first ? ' id="' + x + '"' : ""; };
  return '<tr class="rq-r"><td class="c-n"><span class="rq-no"></span><span class="rq-lb"></span></td>'
    + '<td data-l="' + T("اسم المنتج *", "Product name *") + '"><input class="rq-p" dir="auto"' + id("r-p") + ' maxlength="190" autocomplete="off" placeholder="' + T("مثلاً: زجاج شفاف 6 مم", "e.g. 6 mm clear glass") + '"></td>'
    + '<td data-l="' + T("الكمية *", "Quantity *") + '"><div class="rq-q"><input class="rq-qn"' + id("r-q") + ' inputmode="decimal" maxlength="40" autocomplete="off" placeholder="' + T("مثلاً: 1200", "e.g. 1200") + '"><select class="rq-u"' + id("r-u") + ">" + rqUnitOpts() + "</select></div></td>"
    + '<td data-l="' + T("المواصفات", "Specifications") + '"><input class="rq-sp" dir="auto" maxlength="480" autocomplete="off" placeholder="' + T("المقاس، الخامة، الجودة، اللون…", "Size, material, grade, colour…") + '"></td>'
    + '<td data-l="' + T("وقت التوريد", "Delivery time") + '"><div class="rq-dv"><select class="rq-ds">' + rqDlvOpts() + '</select><input class="rq-dd" type="date" dir="ltr" hidden></div></td>'
    + '<td class="c-x"><button class="rq-x" type="button">✕</button></td></tr>';
}
function rqRows() { return [].slice.call(document.querySelectorAll("#r-rows tr.rq-r")); }
function rqSync() {
  var R = rqRows(), n = R.length;
  R.forEach(function (tr, k) {
    var lab = T("صنف ", "Item ") + (k + 1), q = function (c) { return tr.querySelector(c); };
    q(".rq-no").textContent = String(k + 1); q(".rq-lb").textContent = lab;
    q(".rq-p").setAttribute("aria-label", T("اسم المنتج", "Product name") + " — " + lab); q(".rq-qn").setAttribute("aria-label", T("الكمية", "Quantity") + " — " + lab);
    q(".rq-u").setAttribute("aria-label", T("الوحدة", "Unit") + " — " + lab); q(".rq-sp").setAttribute("aria-label", T("المواصفات", "Specifications") + " — " + lab);
    q(".rq-ds").setAttribute("aria-label", T("وقت التوريد", "Delivery time") + " — " + lab); q(".rq-dd").setAttribute("aria-label", T("تاريخ التوريد", "Delivery date") + " — " + lab);
    var x = q(".rq-x"); x.disabled = n < 2; x.setAttribute("aria-label", T("احذف ", "Remove ") + lab); x.title = T("احذف الصنف", "Remove the item");
  });
  $("#r-add").disabled = n >= RQ_MAX;
  $("#r-cnt").textContent = EN ? n + " of " + RQ_MAX + " items" : n + " من " + RQ_MAX + " صنف";
}
function rqAdd(v, focus) {
  if (rqRows().length >= RQ_MAX) return null;
  $("#r-rows").insertAdjacentHTML("beforeend", rqRow(!rqRows().length));
  var R = rqRows(), tr = R[R.length - 1]; if (v) rqSet(tr, v); rqSync();
  if (focus) try { tr.querySelector(".rq-p").focus(); } catch (x) {}
  return tr;
}
/* «1,200 م²» / «25 ton» typed (or filled by the assistant / a product page) in the quantity → the number stays, the unit goes to the list */
function rqSplit(tr) {
  var qi = tr.querySelector(".rq-qn"), m = /^ *([0-9.,٫٬]+) *(.*)$/.exec(rqDig(qi.value));
  if (!m || !m[2]) return;
  qi.value = m[1].replace(/[٬,]/g, "").replace("٫", "."); rqUnit(tr, m[2]);
}
function rqUnit(tr, u) {
  u = String(u || "").trim(); if (!u) return; var sel = tr.querySelector(".rq-u"), lo = u.toLowerCase(), hit = "";
  RQ_UNITS.forEach(function (x) { if (!hit && (x[0] === u || x[1].toLowerCase() === lo || x[1].toLowerCase() + "s" === lo)) hit = x[0]; });
  if (!hit) { hit = u.slice(0, 30); if (![].some.call(sel.options, function (o) { return o.value === hit; })) { var o = document.createElement("option"); o.value = hit; o.textContent = hit; sel.appendChild(o); } }
  sel.value = hit;
}
function rqSet(tr, v) {
  var q = function (c) { return tr.querySelector(c); };
  if (v.name) q(".rq-p").value = String(v.name).slice(0, 190);
  if (v.qty != null && v.qty !== "") { q(".rq-qn").value = String(v.qty).slice(0, 40); rqSplit(tr); }
  if (v.unit) rqUnit(tr, v.unit);
  if (v.specs) q(".rq-sp").value = String(v.specs).slice(0, 480);
  var d = String(v.delivery || "");
  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d)) { q(".rq-ds").value = "date"; q(".rq-dd").hidden = false; q(".rq-dd").value = d; }
  else if (d && [].some.call(q(".rq-ds").options, function (o) { return o.value === d; })) q(".rq-ds").value = d;
}
function rqToday() { var t = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; }; return t.getFullYear() + "-" + p(t.getMonth() + 1) + "-" + p(t.getDate()); }
/* the rows as the request's items → {items} or {err, el} */
function rqCollect() {
  var out = [], bad = null;
  rqRows().forEach(function (tr) {
    if (bad) return;
    var q = function (c) { return tr.querySelector(c); }, nm = q(".rq-p").value.trim(), qr = rqDig(q(".rq-qn").value).replace(/[ ٬,]/g, "").replace("٫", "."), un = q(".rq-u").value, sp = q(".rq-sp").value.trim(), ds = q(".rq-ds").value, dd = q(".rq-dd").value;
    if (!nm && !qr && !sp && !ds) return;   /* an empty row is skipped */
    if (!nm) { bad = { el: q(".rq-p"), err: T("اكتب اسم المنتج لكل صنف (*).", "Enter the product name for every item (*).") }; return; }
    var n = parseFloat(qr);
    if (!qr || !/^[0-9]+([.][0-9]+)?$/.test(qr) || !(n > 0)) { bad = { el: q(".rq-qn"), err: T("اكتب الكمية رقماً أكبر من صفر لكل صنف (مثلاً 1200) واختر الوحدة.", "Enter the quantity of every item as a number above zero (e.g. 1200) and choose the unit.") }; return; }
    if (ds === "date" && !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dd)) { bad = { el: q(".rq-dd"), err: T("اختر تاريخ التوريد، أو اختر مدة من القائمة.", "Pick the delivery date, or choose a period from the list.") }; return; }
    if (ds === "date" && dd < rqToday()) { bad = { el: q(".rq-dd"), err: T("تاريخ التوريد لازم يكون اليوم أو بعده.", "The delivery date must be today or later.") }; return; }
    var it = { name: nm, qty: n }, dv = ds === "date" ? dd : ds; if (un) it.unit = un; if (sp) it.specs = sp; if (dv) it.delivery = dv; out.push(it);
  });
  if (bad) return bad;
  if (!out.length) return { el: $("#r-p"), err: T("أضف صنفاً واحداً على الأقل: اسم المنتج والكمية (*).", "Add at least one item: the product name and the quantity (*).") };
  return { items: out };
}
/* «إرسال طلب آخر»: one empty row again */
function rqReset() { $("#r-rows").innerHTML = ""; RQ_LAST = {}; rqAdd(); }
$("#r-add").addEventListener("click", function () { rqAdd(null, true); });
$("#r-rows").addEventListener("click", function (e) {
  var x = e.target.closest ? e.target.closest(".rq-x") : null; if (!x || x.disabled) return;
  var R = rqRows(); if (R.length < 2) return; var tr = x.closest("tr"), k = R.indexOf(tr), first = k === 0;
  tr.parentNode.removeChild(tr); R = rqRows();
  if (first && R[0]) { R[0].querySelector(".rq-p").id = "r-p"; R[0].querySelector(".rq-qn").id = "r-q"; R[0].querySelector(".rq-u").id = "r-u"; }
  rqSync(); var nx = R[Math.min(k, R.length - 1)]; if (nx) try { nx.querySelector(".rq-p").focus(); } catch (y) {}
});
$("#r-rows").addEventListener("change", function (e) {
  var t = e.target, tr = t.closest ? t.closest("tr") : null; if (!tr) return;
  if (t.classList.contains("rq-qn")) rqSplit(tr);
  if (t.classList.contains("rq-ds")) { var dd = tr.querySelector(".rq-dd"); dd.hidden = t.value !== "date"; if (t.value === "date") { dd.min = rqToday(); try { dd.focus(); } catch (y) {} } }
});
rqAdd(); $("#r-hn").textContent = T("م", "#");
wire({ form: "rfq-form", flds: "rfqFlds", err: "rfqErr", ok: "rfqOk", kind: "rfq", mail: "r-e",
  req: [["r-n", "الاسم", "your name"], ["r-e", "البريد الإلكتروني", "your e-mail"], ["r-ph", "الموبايل", "your mobile"]],
  check: function () { var R = rqCollect(); RQ_LAST = R; return R.err ? R : null; },
  ids: { product: "r-p", quantity: "r-q", items: "r-p", city: "r-c", sector: "r-s", deadline: "r-d", message: "r-x", name: "r-n", company: "r-co", email: "r-e", phone: "r-ph", municipality: "r-g" },
  clear: ["r-c", "r-x"], reset: rqReset,
  okAr: "وصل طلب عرض السعر إلى فريق المنصة، وسيتواصل معك بشأن العروض على بريدك أو هاتفك.", okEn: "Your quote request reached the platform's team; they will contact you about offers by e-mail or phone.",
  /* fields.items = every row; product / quantity = the first item, for every reader of a single-product request (functions/_lib/rfq-items.js) */
  fields: function () { var it = (RQ_LAST && RQ_LAST.items) || rqCollect().items || [], a = it[0] || {}, s = $("#r-s"), d = $("#r-d"); return { product: a.name || "", quantity: a.name ? String(a.qty) + (a.unit ? " " + a.unit : "") : "", items: it, municipality: fv("r-g"), city: fv("r-c"), sector: s && s.value ? s.options[s.selectedIndex].text : "", deadline: d && d.value ? d.options[d.selectedIndex].text : "", message: fv("r-x"), name: fv("r-n"), company: fv("r-co"), email: fv("r-e"), phone: fv("r-ph") }; } });
/* a product chosen elsewhere (market, profile pages) arrives in the RFQ form */
/* a product chosen elsewhere (market, profile pages: sessionStorage "mig-rfq-product") arrives in row 1; a list of items (the market's
   quote-request list: "mig-rfq-items" [{name, qty, unit}]) fills one row each */
(function () {
  var L = null, pq = "";
  try { L = JSON.parse(sessionStorage.getItem("mig-rfq-items") || "null"); sessionStorage.removeItem("mig-rfq-items"); } catch (x) { L = null; }
  try { pq = sessionStorage.getItem("mig-rfq-product") || ""; sessionStorage.removeItem("mig-rfq-product"); } catch (x) {}
  if (Object.prototype.toString.call(L) === "[object Array]" && L.length) {
    L.filter(function (v) { return v && typeof v === "object" && v.name; }).slice(0, RQ_MAX).forEach(function (v, k) { if (k === 0) rqSet(rqRows()[0], v); else rqAdd(v); });
    rqSync();
  } else if (pq) rqSet(rqRows()[0], { name: pq.slice(0, 190) });
})();
if (location.hash === "#rfq-form") setTimeout(function () { $("#rfq-form").scrollIntoView({ block: "start" }); }, 200);
''')

# ---------------- TRACK RFQ ----------------
PAGES['track'] = ('متابعة طلب عرض السعر – منصة صنع في قطر', 'rfq', COMMON_CSS + '''
.ferr { color: #B42318; font-weight: 700; margin: 0; }
.f2 [aria-invalid=true] { border-color: #B42318; }
.tkgrid { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 20px; align-items: start; }
@media (max-width: 860px) { .tkgrid { grid-template-columns: 1fr; } }
''', '''
%HERO%
<main class="wrap pbody2" id="top">
  <div id="tOrd" hidden></div><script src="data/relay.js"></script><script src="data/orders.js"></script>
  <div class="tkgrid">
    <form class="card2" id="tf" novalidate><h2>🎯 استفسر عن طلب أرسلته</h2><p class="muted">اكتب رقم الطلب الذي ظهر لك بعد الإرسال (يبدأ بـ MQA) وبريدك الإلكتروني، ويصل استفسارك إلى فريق المنصة ليرد عليك بحالة الطلب على بريدك.</p><div class="fgrid2" id="tFlds"><label class="f2">رقم الطلب *<input id="tn" dir="ltr" maxlength="40" placeholder="MQA-" autocomplete="off" required></label><label class="f2">البريد الإلكتروني *<input id="te" type="email" dir="ltr" maxlength="254" autocomplete="email" required></label><label class="f2">الاسم *<input id="tnm" maxlength="120" autocomplete="name" required></label><label class="f2">الهاتف<input id="tp" type="tel" dir="ltr" maxlength="24" autocomplete="tel" placeholder="+974"></label><label class="f2 full">ملاحظات<textarea id="tx" maxlength="2000"></textarea></label></div><p class="ferr" id="tErr" role="alert" hidden></p><button class="btn btn-green" type="submit" style="align-self:flex-start">إرسال الاستفسار</button><div id="tOk" hidden></div></form>
    <div class="card2"><h2>كيف تتم متابعة طلبك؟</h2><ol style="margin:0;padding-inline-start:20px;display:flex;flex-direction:column;gap:6px"><li>ترسل طلب عرض السعر أو رسالتك من صفحة <a href="contact.html#rfq-form">اتصل بنا</a>، فيظهر لك رقم الطلب.</li><li>يصل الطلب إلى فريق المنصة ويراجعه.</li><li>يتواصل معك الفريق على بريدك أو هاتفك بشأن طلبك.</li><li>عروض الأسعار من الشركات المسجّلة تصلك على بريدك، وتفتح من الرابط الذي فيه هذه الصفحة بعروض طلبك: توافق على العرض المناسب فيصدر أمر الشراء، ثم تتابع الشحن والتسليم وتؤكد الاستلام وتقيّم.</li></ol><p class="muted" style="margin:0">عروض طلبك وأمر الشراء تظهر هنا فقط عند فتح الصفحة من الرابط الذي وصلك على البريد.</p><a class="btn btn-line" href="contact.html#rfq-form" style="align-self:flex-start">أرسل طلب عرض سعر جديد</a></div>
  </div>
</main>
''', '''
var EN = window.MIGLANG === "en", T = function (a, e) { return EN ? e : a; }, NL = String.fromCharCode(10);
function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function fv(id) { return String($("#" + id).value || "").trim(); }
var key = window.MIGINQ ? MIGINQ.key() : "", busy = false;
/* track.html#MQA-… (the link in the platform's e-mails about a request) fills the reference */
/* track.html#MQA-…&t=<token> (the buyer's own e-mails, functions/_lib/orders.js): the quotes, the purchase order, the receipt and the rating (data/orders.js) */
try { var hr = /^#?(MQA-[0-9]{4}-[0-9]{6,})(?:&t=([A-Za-z0-9_-]{32}))?$/i.exec(decodeURIComponent(location.hash || "")); if (hr && $("#tn")) $("#tn").value = hr[1].toUpperCase(); if (hr && hr[2] && window.MIGORDERS) MIGORDERS.mount($("#tOrd"), { ref: hr[1], t: hr[2] }); } catch (z) {}
function err(m, id) { var e = $("#tErr"); e.textContent = m; e.hidden = !m; if (id) { $("#" + id).setAttribute("aria-invalid", "true"); try { $("#" + id).focus(); } catch (z) {} } }
$("#tf").addEventListener("input", function (e) { if (e.target.removeAttribute) e.target.removeAttribute("aria-invalid"); });
$("#tf").addEventListener("submit", function (e) {
  e.preventDefault(); if (busy) return; err("");
  var ref = fv("tn").toUpperCase();
  if (!/^MQA-[0-9]{4}-[0-9]{6,}$/.test(ref)) { err(T("اكتب رقم الطلب كما ظهر لك، مثل MQA-2026-000123.", "Type the reference as it was shown to you, like MQA-2026-000123."), "tn"); return; }
  if (!/^[^@ ]+@[^@ ]+[.][A-Za-z]{2,}$/.test(fv("te"))) { err(T("اكتب بريداً إلكترونياً صحيحاً.", "Enter a valid e-mail address."), "te"); return; }
  if (!fv("tnm")) { err(T("أكمل: الاسم", "Please fill in: your name"), "tnm"); return; }
  if (!window.MIGINQ) { err(T("تعذّر تحميل الإرسال، حدّث الصفحة.", "Sending could not load, please reload the page.")); return; }
  var b = $("#tf").querySelector('button[type="submit"]'), bt = b.textContent; busy = true; b.disabled = true; b.textContent = T("جارٍ الإرسال…", "Sending…");
  MIGINQ.send("contact", { name: fv("tnm"), email: fv("te"), phone: fv("tp"), subject: T("استفسار عن حالة الطلب ", "Status of request ") + ref, message: T("رقم الطلب: ", "Reference: ") + ref + (fv("tx") ? NL + NL + fv("tx") : "") }, { key: key, page: "track.html" }).then(function (r) {
    busy = false; b.disabled = false; b.textContent = bt; b.hidden = true; $("#tFlds").hidden = true; $("#tOk").hidden = false;
    $("#tOk").innerHTML = '<div class="okbox2">✓ ' + esc(T("وصل استفسارك إلى فريق المنصة، وسيرد عليك بحالة الطلب على بريدك.", "Your enquiry reached the platform's team; they will reply with the status by e-mail.")) + '<br>' + esc(T("رقم الاستفسار", "Enquiry reference")) + ': <b class="num"><bdi dir="ltr">' + esc(r.ref) + '</bdi></b></div>';
  }, function (x) { busy = false; b.disabled = false; b.textContent = bt; err(x.error, { email: "te", name: "tnm", phone: "tp" }[x.field]); });
});
''')

# ---------------- INTERNATIONAL ----------------
PAGES['intl'] = ('المنصات الدولية – صنع في قطر', 'intl', COMMON_CSS + '''
.igrid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
@media (max-width: 1100px) { .igrid { grid-template-columns: repeat(3, 1fr); } }
.ic2 { position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 20px; display: flex; flex-direction: column; gap: 10px; color: var(--fg); overflow: hidden; transition: transform .25s ease, box-shadow .25s ease; }
.ic2:hover { transform: translateY(-5px); box-shadow: 0 18px 34px -20px rgba(0,0,0,.4); }
.ic2 .flag { display: block; width: 64px; height: 43px; border-radius: 5px; box-shadow: 0 4px 12px -4px rgba(0,0,0,.35); overflow: hidden; transition: transform .3s ease; } .ic2 .flag svg { width: 100%; height: 100%; display: block; } .ic2:hover .flag { transform: rotate(-4deg) scale(1.08); }
.ic2 h3 { font-size: 1.08rem; font-weight: 800; }
.ic2 .tags { display: flex; flex-wrap: wrap; gap: 5px; }
.plogo2 { background: #fff; border-radius: 10px; padding: 4px 8px; height: 50px; display: flex; align-items: center; border: 1px solid var(--line); } .plogo2 img { max-height: 42px; max-width: 150px; }
.ic2 .go { margin-top: auto; font-weight: 700; color: var(--green); }
.ic2.home { border-color: var(--gold); background: var(--gold-soft); }
.ic2::before { content: ""; position: absolute; top: 0; inset-inline: 0; height: 4px; background: linear-gradient(90deg, var(--gold), var(--green)); }
@media (max-width: 900px) { .igrid { grid-template-columns: 1fr 1fr; } }
@media (max-width: 520px) { .igrid { grid-template-columns: 1fr; } }
''', '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="igrid" id="ig"></div>
  <div class="card2"><h2>🤝 التكامل الصناعي والتصدير البيني</h2><p>تهدف منصة «صنع في قطر» إلى الربط والتكامل المباشر مع المنصات الصناعية الخليجية والدولية لدعم نفاذ المنتجات الوطنية، وتعزيز الشراكات بين المصانع والموردين، وتوحيد سلاسل التوريد الخليجية.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-green" href="dashboard.html#markets">الأسواق الخمسة في لوحة المصنع</a><a class="btn btn-line" href="contact.html">شراكة مع المنصة</a></div></div>
</main>
''', '''

var FLAG = {
 gcc: '<svg viewBox="0 0 60 40"><rect width="60" height="40" rx="4" fill="#5E0F27"/><circle cx="30" cy="20" r="12" fill="none" stroke="#9C6F24" stroke-width="2.5"/><path d="M18 20h24M30 8c5 4 5 20 0 24M30 8c-5 4-5 20 0 24" stroke="#9C6F24" stroke-width="1.6" fill="none"/></svg>',
 sa: '<img src="img/flag-sa.svg" alt="علم المملكة العربية السعودية" style="display:block;width:100%;height:100%;object-fit:cover;border-radius:4px">',
 ae: '<svg viewBox="0 0 60 40"><clipPath id="cae"><rect width="60" height="40" rx="4"/></clipPath><g clip-path="url(#cae)"><rect width="60" height="13.4" fill="#00732F"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#000"/><rect width="16" height="40" fill="#FF0000"/></g></svg>',
 qa: '<svg viewBox="0 0 60 40"><clipPath id="cqa"><rect width="60" height="40" rx="4"/></clipPath><g clip-path="url(#cqa)"><rect width="60" height="40" fill="#8A1538"/><path d="M0 0h18l6 2.2-6 2.2 6 2.2-6 2.2 6 2.2-6 2.2 6 2.2-6 2.2 6 2.2-6 2.2 6 2.2-6 2.2 6 2.2-6 2.2 6 2.2-6 2.2 6 2.2-6 2.2L18 40H0z" fill="#fff"/></g></svg>',
 kw: '<svg viewBox="0 0 60 40"><clipPath id="ckw"><rect width="60" height="40" rx="4"/></clipPath><g clip-path="url(#ckw)"><rect width="60" height="13.4" fill="#007A3D"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#CE1126"/><path d="M0 0l15 13.3v13.4L0 40z" fill="#000"/></g></svg>',
 bh: '<svg viewBox="0 0 60 40"><clipPath id="cbh"><rect width="60" height="40" rx="4"/></clipPath><g clip-path="url(#cbh)"><rect width="60" height="40" fill="#CE1126"/><path d="M0 0h16l6 4-6 4 6 4-6 4 6 4-6 4 6 4-6 4 6 4-6 4H0z" fill="#fff"/></g></svg>',
 om: '<svg viewBox="0 0 60 40"><clipPath id="com"><rect width="60" height="40" rx="4"/></clipPath><g clip-path="url(#com)"><rect width="60" height="40" fill="#DB161B"/><rect x="16" width="44" height="13.4" fill="#fff"/><rect x="16" y="26.6" width="44" height="13.4" fill="#008000"/><path d="M5 5l6 6M11 5l-6 6M8 4v9" stroke="#fff" stroke-width="1.5"/></g></svg>',
 af: '<svg viewBox="0 0 60 40"><clipPath id="caf"><rect width="60" height="40" rx="4"/></clipPath><g clip-path="url(#caf)"><rect width="60" height="13.4" fill="#0B7A3E"/><rect y="13.3" width="60" height="13.4" fill="#F2B705"/><rect y="26.6" width="60" height="13.4" fill="#C8102E"/><path d="M26 9c4-1 8 0 10 3 2 2 5 3 5 6 0 4-4 6-5 10-1 3-3 4-5 2-2-3 0-6-2-8-3-1-6-1-6-5 0-4 1-7 3-8z" fill="#111" opacity=".85"/></g></svg>',
 as: '<svg viewBox="0 0 60 40"><clipPath id="cas"><rect width="60" height="40" rx="4"/></clipPath><g clip-path="url(#cas)"><rect width="60" height="40" fill="#0E5E8C"/><circle cx="30" cy="20" r="12" fill="none" stroke="#fff" stroke-width="2"/><path d="M18 20h24M30 8v24M21 12c6 3 12 3 18 0M21 28c6-3 12-3 18 0" stroke="#fff" stroke-width="1.4" fill="none"/><circle cx="30" cy="20" r="3" fill="#E8711C"/></g></svg>',
 eu: '<svg viewBox="0 0 60 40"><rect width="60" height="40" rx="4" fill="#003399"/><circle cx="40.0" cy="20.0" r="1.5" fill="#FFCC00"/><circle cx="38.7" cy="25.0" r="1.5" fill="#FFCC00"/><circle cx="35.0" cy="28.7" r="1.5" fill="#FFCC00"/><circle cx="30.0" cy="30.0" r="1.5" fill="#FFCC00"/><circle cx="25.0" cy="28.7" r="1.5" fill="#FFCC00"/><circle cx="21.3" cy="25.0" r="1.5" fill="#FFCC00"/><circle cx="20.0" cy="20.0" r="1.5" fill="#FFCC00"/><circle cx="21.3" cy="15.0" r="1.5" fill="#FFCC00"/><circle cx="25.0" cy="11.3" r="1.5" fill="#FFCC00"/><circle cx="30.0" cy="10.0" r="1.5" fill="#FFCC00"/><circle cx="35.0" cy="11.3" r="1.5" fill="#FFCC00"/><circle cx="38.7" cy="15.0" r="1.5" fill="#FFCC00"/></svg>',
 eg: '<svg viewBox="0 0 60 40"><clipPath id="ceg"><rect width="60" height="40" rx="4"/></clipPath><g clip-path="url(#ceg)"><rect width="60" height="13.4" fill="#CE1126"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#000"/><path d="M30 15.5l2.5 3.5-2.5 5-2.5-5z" fill="#C09300"/></g></svg>'
};
var IP = [["gcc", "منصة المنتجات الوطنية الخليجية", "التكامل الخليجي", ["تكامل صناعي خليجي", "تبادل تجاري", "سلاسل إمداد مشتركة", "استثمارات مشتركة"], "https://madeingcc.org", 0, ""], ["qa", "منصة المنتجات الوطنية بدولة قطر", "منصة صنع في قطر", ["صناعات غاز ومسال", "أسمدة ومخصبات", "حديد وصلب", "صناعات دوائية"], "home.html", 1, "img/logo-site.png"], ["ae", "منصة المنتجات الوطنية بدولة الإمارات العربية المتحدة", "منصة صنع في الإمارات", ["ألمنيوم ومعادن", "بتروكيماويات وبلاستيك", "صناعات دوائية وطبية", "طيران ودفاع"], "https://madeinuaegate.ae", 0, ""], ["sa", "منصة المنتجات الوطنية بالمملكة العربية السعودية", "منصة صنع في السعودية", ["صناعات ثقيلة", "بتروكيماويات", "تعدين", "أغذية ومشروبات"], "https://madesaudi.org", 0, "img/pl-sa.png"], ["kw", "منصة المنتجات الوطنية بدولة الكويت", "منصة صنع في الكويت", ["صناعات نفطية", "مواد بناء", "بلاستيك وبوليمرات", "صناعات كهربائية"], "https://madeinkuwaitgate.com", 0, ""], ["bh", "منصة المنتجات الوطنية بمملكة البحرين", "منصة صنع في البحرين", ["ألمنيوم", "صناعات تحويلية", "بتروكيماويات", "خدمات لوجستية"], "https://madeinbahraingate.com", 0, ""], ["om", "منصة المنتجات الوطنية بسلطنة عُمان", "منصة صنع في عُمان", ["صناعات معدنية", "منتجات كيميائية", "صناعات بحرية", "خامات طبيعية"], "https://madeinomangate.com", 0, ""], ["eg", "منصة المنتجات الوطنية بجمهورية مصر العربية", "منصة صنع في مصر", ["صناعات غذائية", "منسوجات وملابس", "كيماويات", "صناعات هندسية"], "https://www.madeinegyptgate.com", 0, ""], ["af", "منصة المنتجات الوطنية في القارة الأفريقية", "منصة صنع في أفريقيا", ["مواد البناء", "الأغذية والزراعة", "التعدين", "الطاقة"], "https://www.madeinafrica.com", 0, ""], ["as", "منصة المنتجات الوطنية في القارة الآسيوية", "منصة صنع في آسيا", ["الصناعات الهندسية", "الإلكترونيات", "البتروكيماويات", "المنسوجات"], "https://www.madeinasia.com", 0, ""], ["eu", "منصة المنتجات الوطنية في القارة الأوروبية", "منصة صنع في أوروبا", ["المعدات والآلات", "الأدوية", "السيارات وقطع الغيار", "الأغذية المصنعة"], "https://madeineurope.com", 0, ""]];
var SOON = { bh: 1, af: 1, as: 1, eu: 1 }; /* owner 2026-11-29: sister platforms not launched yet keep their card with «قريباً» and are not links (their addresses do not answer) */
$("#ig").innerHTML = IP.map(function (p, i) { var soon = SOON[p[0]] === 1; return '<' + (soon ? 'div' : 'a') + ' class="ic2 cin' + (p[5] ? " home" : "") + '" style="animation-delay:' + i * 60 + 'ms' + (soon ? ';opacity:.78;cursor:default' : '') + '"' + (soon ? '' : ' href="' + p[4] + '"') + '><span style="display:flex;align-items:center;justify-content:space-between;gap:10px"><span class="flag">' + FLAG[p[0]] + '</span>' + (p[6] ? '<span class="plogo2"><img src="' + p[6] + '" alt="شعار ' + p[2] + '"></span>' : '') + '</span><span class="chip chip-gold" style="align-self:flex-start">' + p[2] + '</span><h3>' + p[1] + '</h3><small class="muted">⚙️ أبرز القطاعات المستهدفة:</small><div class="tags">' + p[3].map(function (t) { return '<span class="chip chip-gray">' + t + '</span>'; }).join("") + '</div><span class="go">' + (p[5] ? "أنت هنا ✓" : soon ? "قريباً" : "زيارة المنصة الرسمية ↗") + '</span></' + (soon ? 'div' : 'a') + '>'; }).join("");
''')

# ---------------- ABOUT ----------------
PAGES['about'] = ('عن منصة صنع في قطر – البوابة الرقمية للصناعة القطرية', 'home', COMMON_CSS + '''
.agrid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.ab { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 8px; scroll-margin-top: 90px; }
.ab .ic { width: 48px; height: 48px; border-radius: 12px; background: var(--green-soft); color: var(--green); display: grid; place-items: center; font-size: 1.4rem; }
.ab h2 { font-size: 1.1rem; font-weight: 800; }
@media (max-width: 900px) { .agrid { grid-template-columns: 1fr; } }
''', '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="agrid">
    <section class="ab cin" id="vision-mission"><span class="ic">👁️</span><h2>الرؤية والرسالة</h2><p>أن تكون المنصة المرجع الرقمي الأول لربط المصانع والموردين بالمشترين المحليين والدوليين، ودعم التحول الرقمي للقطاع الصناعي تماشياً مع رؤية قطر الوطنية 2030 واستراتيجية التنمية الوطنية الثالثة 2024–2030.</p></section>
    <section class="ab cin" id="what-we-offer" style="animation-delay:.08s"><span class="ic">🛠️</span><h2>ماذا نقدم؟</h2><p>ملف رقمي متكامل لكل مصنع، وسوق إلكتروني للمنتجات الوطنية، ومناقصات وطلبات عروض أسعار من خمسة أسواق، ودليل للمقاولين والاستشاريين وشركات الشحن والتأمين.</p></section>
    <section class="ab cin" id="why-us" style="animation-delay:.16s"><span class="ic">⭐</span><h2>القيمة المضافة</h2><p>المنصة تابعة لاتحاد الصناعات لدول مجلس التعاون الخليجي، وتربط المصانع ومراكز البيع ببعضها كسوق خليجي واحد، فلا يحتاج المصنع إلى بناء سوقه بنفسه.</p></section>
  </div>
  <section class="ab cin" id="future-vision"><span class="ic">🌐</span><h2>الرؤية المستقبلية</h2><p>التوسع إلى الأسواق الأفريقية والآسيوية والأوروبية عبر شراكات مع المنصات الدولية، وربط كامل لسلسلة الصفقة: من طلب السعر إلى الشحن والتأمين والتسليم.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-green" href="intl.html">المنصات الدولية</a><a class="btn btn-line" href="useful-links.html">مواقع تهمك</a></div></section>
</main>
''', '''
function hg() { var h = location.hash.slice(1); if (h && document.getElementById(h)) setTimeout(function () { document.getElementById(h).scrollIntoView({ block: "start" }); }, 200); }
hg(); window.addEventListener("hashchange", hg);
''')

PAGES['useful-links'] = ('مواقع تهمك – صنع في قطر', 'home', COMMON_CSS + '''
.ul2 { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
.ul2 a { display: flex; gap: 12px; align-items: center; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 16px; color: var(--fg); font-weight: 700; transition: transform .2s ease, border-color .2s ease; }
.ul2 a:hover { transform: translateY(-3px); border-color: var(--green); }
.ul2 .ic { width: 44px; height: 44px; border-radius: 12px; background: var(--green-soft); display: grid; place-items: center; font-size: 1.3rem; flex: none; }
''', '''
%HERO%
<main class="wrap pbody2" id="top"><div class="ul2">
<a href="https://www.moci.gov.qa/"><span class="ic">🏛️</span>وزارة التجارة والصناعة</a>
<a href="https://monaqasat.mof.gov.qa/"><span class="ic">📑</span>منصة المناقصات والمزايدات الحكومية (مناقصات) – وزارة المالية</a>
<a href="https://qfz.gov.qa/"><span class="ic">🏭</span>هيئة المناطق الحرة – قطر</a>
<a href="https://manateq.qa/"><span class="ic">🏗️</span>مناطق – شركة المناطق الاقتصادية</a>
<a href="https://www.qdb.qa/"><span class="ic">🏦</span>بنك قطر للتنمية</a>
<a href="https://www.qatarchamber.com/"><span class="ic">🤝</span>غرفة قطر</a>
<a href="https://www.gta.gov.qa/"><span class="ic">🧾</span>الهيئة العامة للضرائب</a>
<a href="https://www.customs.gov.qa/"><span class="ic">🚢</span>الهيئة العامة للجمارك</a>
</div></main>
''', '')

HEROS = {
 'factories': ('m0.jpg', 'المصانع', 'دليل المصانع والشركات الوطنية', 'تصفّح المصانع والموردين في دولة قطر حسب البلدية والقطاع، وافتح ملف أي مصنع لرؤية منتجاته وشهاداته وبيانات التواصل.', '<a class="btn btn-gold" href="dashboard.html#profile">سجّل مصنعك بالدليل الآن 🏭</a><a class="btn" style="background:rgba(255,255,255,.14);color:#fff" href="contact.html#rfq-form">أرسل طلب عرض سعر (RFQ) 📝</a>'),
 'cities': ('m1.jpg', 'المناطق الصناعية والحرة', 'دليل المناطق الصناعية والحرة في دولة قطر', 'الخريطة الصناعية لقطر؛ استكشف المدن الصناعية والمناطق الحرة والاقتصادية واللوجستية، من رأس لفان ومسيعيد إلى رأس بوفنطاس وأم الحول ومناطق «مناطق»، وقطاعاتها المستهدفة.', '<a class="btn btn-gold" href="dashboard.html#profile">سجّل مصنعك بالدليل الآن 🏭</a><a class="btn" style="background:rgba(255,255,255,.14);color:#fff" href="contact.html#rfq-form">أرسل طلب عرض سعر (RFQ) 📝</a>'),
 'media-center': ('v3.jpg', 'المركز الإعلامي', 'المركز الإعلامي', 'أحدث الأخبار الصناعية، واللقاءات التلفزيونية، وتغطيات المؤتمرات، وأجندة المعارض.', ''),
 'contact': ('m1.jpg', 'اتصل بنا', 'تواصل مع إدارة منصة صنع في قطر', 'يسعدنا استقبال استفسارات المصانع الوطنية، وطلبات التوثيق، وشراكات التوريد، ومقترحات التعاون الاقتصادي والتجاري المحلي والدولي.', '<a class="btn btn-gold" href="#rfq-form">📝 اطلب عرض أسعار</a>'),
 'track': ('m3.jpg', '<a href="contact.html#rfq-form">طلب عرض سعر</a> › متابعة طلب', 'متابعة طلب أرسلته', 'استفسر عن طلب أرسلته إلى المنصة برقمه، ويرد عليك فريق المنصة بحالته.', ''),
 'intl': ('m4.jpg', 'المنصات الدولية', 'بوابات ومنصات الصناعة الدولية والخليجية', 'دليلك المباشر لاستكشاف المنصات الصناعية في دول مجلس التعاون الخليجي والعالم، وتسهيل التبادل التجاري والمناقصات وسلاسل الإمداد المشتركة.', ''),
 'about': ('hero-poster.jpg', 'عن المنصة', 'عن منصة صنع في قطر', 'المرجع الرقمي الأول لربط المصانع والموردين بالمشترين المحليين والدوليين، ودعم التحول الرقمي للقطاع الصناعي تماشياً مع رؤية قطر الوطنية 2030 واستراتيجية التنمية الوطنية الثالثة 2024–2030.', '<a class="btn btn-gold" href="dashboard.html#profile">سجّل مصنعك معنا الآن 🏭</a>'),
 'useful-links': ('m4.jpg', '<a href="about.html">عن المنصة</a> › مواقع تهمك', 'مواقع تهمك', 'روابط الجهات الحكومية الداعمة للقطاع الصناعي في دولة قطر.', ''),
}
