# Municipalities hub: region.html (overview of the 8 municipalities) and region.html#DOH … (everything in one municipality).
import re as _re
_src = open(B + 'pages.part.py', encoding='utf-8').read()
def _grab(pat):
    m = _re.search(pat, _src, _re.S)
    return m.group(0) if m else ''
_FAC = _grab(r'var FAC = \[.*?\n\];')
_FP = _grab(r'var FP = \{.*?\};')
_CITY = _grab(r'var CITY = \[.*?\n\];')
# The municipality's products: the members' real products (data/oldprod.js MIGOLDP) whose company (data/oldfac.js, linked by MIGP2F)
# names its municipality — loaded by site.py. No sample catalogue.
_MKP = 'var MKP = [];'
_SREG = 'var SREG = {};'

PAGES['region'] = ('البلديات الثماني – صنع في قطر', 'cities', COMMON_CSS + '''
.rgbar { position: sticky; top: calc(env(safe-area-inset-top, 0px) + 74px); z-index: 20; background: var(--surface); border-bottom: 1px solid var(--line); box-shadow: 0 10px 20px -18px rgba(0,0,0,.35); }
.rgbar .wrap { display: flex; gap: 6px; overflow-x: auto; padding-block: 8px; scrollbar-width: thin; }
.rgbar a { flex: none; display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 99px; border: 1px solid var(--line); color: var(--fg); font-size: .84rem; font-weight: 700; white-space: nowrap; transition: background .2s ease, color .2s ease, border-color .2s ease; }
.rgbar a small { font-size: .66rem; color: var(--muted); font-weight: 700; letter-spacing: .04em; }
.rgbar a:hover { border-color: var(--green); color: var(--green); }
.rgbar a.on { background: var(--green); border-color: var(--green); color: #fff; } .rgbar a.on small { color: rgba(255,255,255,.75); }
.rkpi { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
.rkpi button { text-align: start; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 14px; cursor: pointer; border-inline-start: 4px solid var(--green); transition: transform .2s ease, box-shadow .2s ease; font: inherit; color: var(--fg); }
.rkpi button:hover { transform: translateY(-3px); box-shadow: 0 12px 22px -18px rgba(94,15,39,.5); }
.rkpi button.on { background: var(--green-soft); }
.rkpi b { display: block; font-size: 1.6rem; font-weight: 800; color: var(--green); }
.rkpi span { font-size: .82rem; color: var(--muted); }
.rtabs { display: flex; gap: 6px; flex-wrap: wrap; }
.rtabs button { border: 1px solid var(--line); background: var(--surface); border-radius: 10px; padding: 7px 14px; font: inherit; font-weight: 700; font-size: .88rem; cursor: pointer; color: var(--fg); }
.rtabs button.on { background: var(--green-deep); color: #fff; border-color: var(--green-deep); }
.rlist { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
.ro { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; gap: 6px; color: var(--fg); transition: border-color .2s ease, transform .2s ease; }
.ro:hover { border-color: var(--green); transform: translateY(-2px); }
.ro .top { display: flex; justify-content: space-between; gap: 8px; align-items: center; flex-wrap: wrap; font-size: .76rem; color: var(--muted); }
.ro h3 { font-size: .98rem; line-height: 1.5; }
.ro .meta { display: flex; gap: 6px 14px; flex-wrap: wrap; font-size: .8rem; color: var(--muted); }
.ro .meta b { color: var(--fg); }
.rprods { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.rp { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; color: var(--fg); display: flex; flex-direction: column; transition: transform .2s ease, border-color .2s ease; }
.rp:hover { transform: translateY(-3px); border-color: var(--green); }
.rp img { width: 100%; height: 130px; object-fit: cover; background: var(--sunken); }
.rp div { padding: 10px 12px; display: flex; flex-direction: column; gap: 3px; }
.rp b { font-size: .86rem; line-height: 1.45; } .rp small { color: var(--muted); font-size: .74rem; } .rp em { font-style: normal; color: var(--green); font-weight: 800; }
.rempty { grid-column: 1 / -1; background: var(--sunken); border: 1px dashed var(--line); border-radius: 14px; padding: 22px; text-align: center; color: var(--muted); display: flex; flex-direction: column; gap: 10px; align-items: center; }
.rmore { display: flex; justify-content: center; }
.rgrid13 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
.rg { position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 16px; color: var(--fg); display: flex; flex-direction: column; gap: 6px; overflow: hidden; transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease; }
.rg::before { content: attr(data-code); position: absolute; top: 8px; inset-inline-end: 12px; font-size: 1rem; font-weight: 800; color: #fff; background: rgba(63,10,26,.75); border-radius: 8px; padding: 0 8px; letter-spacing: .06em; z-index: 2; }
.rg > * { position: relative; }
.rg:hover { transform: translateY(-4px); border-color: var(--green); box-shadow: 0 16px 28px -20px rgba(94,15,39,.5); }
.rg .rimg { display: block; height: 120px; margin: -16px -16px 6px; background-size: cover; background-position: center; transition: transform .5s ease; }
.rg:hover .rimg { transform: scale(1.05); }
.rg h3 { font-size: 1.08rem; } .rg p { font-size: .82rem; color: var(--muted); }
.rg .cnt { display: flex; gap: 10px; flex-wrap: wrap; font-size: .76rem; color: var(--muted); margin-top: auto; padding-top: 6px; }
.rg .cnt b { color: var(--green); }
.rg .go { font-weight: 700; font-size: .84rem; color: var(--green); }
.rg .pa { display: flex; gap: 10px; flex-wrap: wrap; font-size: .76rem; color: var(--muted); }
.rg .pa b { color: var(--fg); }
.rprof { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)) minmax(0, 2fr); gap: 12px; margin-bottom: 18px; }
.rprof .pf { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.rprof .pf b { font-size: 1.45rem; font-weight: 800; color: var(--green); }
.rprof .pf span { font-size: .82rem; color: var(--muted); }
.rprof .pf small { font-size: .72rem; color: var(--muted); } .rprof .pf small a { color: var(--green); }
.rprof .chips { display: flex; flex-wrap: wrap; gap: 6px; }
.rprof .sum { grid-column: 1 / -1; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.rprof .sum h3 { font-size: 1rem; } .rprof .sum p { font-size: .9rem; line-height: 1.9; color: var(--fg); }
.rprof .pf.wide.w2 { grid-column: 2 / -1; }
.rprof .srcs { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: .74rem; color: var(--muted); } .rprof .srcs a { color: var(--green); overflow-wrap: anywhere; }
@media (max-width: 1000px) { .rprof { grid-template-columns: repeat(2, minmax(0, 1fr)); } .rprof .pf.wide, .rprof .pf.wide.w2, .rprof .pf.solo { grid-column: 1 / -1; } .rkpi { grid-template-columns: repeat(3, 1fr); } .rprods, .rgrid13 { grid-template-columns: repeat(2, 1fr); } .rlist { grid-template-columns: 1fr; } }
@media (max-width: 520px) { .rkpi { grid-template-columns: repeat(2, 1fr); } .rprods { grid-template-columns: repeat(2, 1fr); } .rgrid13 { grid-template-columns: 1fr; } }
''', '''
<section class="phero"><span class="bg" id="rgBg" style="background-image:url(img/hero.jpg)"></span><div class="wrap"><nav class="crumb"><a href="home.html">الرئيسية</a> › <a href="region.html">البلديات الثماني</a><span id="rgCrumb"></span></nav><h1 id="rgTitle">البلديات الثماني</h1><p id="rgText"></p><div class="acts" id="rgActs"></div><small id="rgCred" style="opacity:.7;font-size:.72rem"></small></div></section>
<nav class="rgbar" aria-label="البلديات الثماني"><div class="wrap" id="rgBar"></div></nav>
<main class="wrap pbody2" id="top">
  <div id="rgOverview">
    <div class="sh" style="margin-bottom:14px"><div><h2>8 بلديات · سوق صناعي واحد</h2><p class="muted">تصفّح المناقصات وطلبات الأسعار والمنتجات والمصانع والمشاريع والمناطق الصناعية والحرة في كل بلدية من البلديات الثماني.</p></div></div>
    <div class="rgrid13" id="rgGrid"></div>
  </div>
  <div id="rgOne" hidden>
    <div class="rprof" id="rgProf"></div>
    <div class="rkpi" id="rgKpi"></div>
    <div class="card2" style="margin-top:18px">
      <div class="rtabs" id="rgTabs"><button data-t="opps" class="on">المناقصات وطلبات الأسعار</button><button data-t="prods">المنتجات</button><button data-t="facs">المصانع والشركات</button><button data-t="projs">المشاريع</button><button data-t="cities">المناطق الصناعية والحرة</button></div>
      <div id="rgBody"></div>
    </div>
  </div>
  <span class="note2">بيانات السكان والمساحة والصناعة مأخوذة من المصادر الرسمية المذكورة مع كل بلدية. الفرص والمنتجات والمشاريع المعروضة لبيان التقسيم الجغرافي، وتُصنَّف كل فرصة ومنتج ومنشأة ومشروع تلقائياً حسب بلديتها.</span>
</main>
<script src="data/zones.js"></script>
''', OPPS_JS + FAC_DIR_JS + '\n' + _FP + '\n' + _CITY + '\n' + _MKP + '\n' + _SREG + '''
var COVER = { "مواد البناء": "m3", "الأغذية": "m2", "الصناعات الغذائية": "m2", "البتروكيماويات": "m1", "الكيماويات": "m1", "المعادن": "m4", "الألمنيوم": "m4", "الأدوية": "e1", "الكهرباء": "e2", "الورق": "m3", "السيارات وقطع الغيار": "e0", "البلاستيك والتغليف": "m3", "الزجاج": "m0", "الأنابيب": "m4", "المعادن المشكلة": "m4", "الحديد": "m4", "الكهربائية": "e2", "التكييف": "e2", "الألبان": "m2", "التمور": "m2", "المنظفات": "m1", "الدهانات": "m1", "الأسمدة": "m1", "معالجة المياه": "m1", "الطباعة": "m3", "الأثاث": "m3", "الأسمنت": "m3", "السيراميك": "m3" };
if (window.MIGFAC) MIGFAC.forEach(function (f) { if (FAC.some(function (x) { return x[0] === f.name_ar; })) return; var cv = "e3"; Object.keys(COVER).forEach(function (k) { if ((f.sector_ar || "").indexOf(k) > -1) cv = COVER[k]; }); FAC.push([f.name_ar, f.sector_ar, f.city, "مصنع", f.description_ar || (f.main_products_ar || []).join("، "), 0, "", cv, f.source_url, f.website]); });

var R = MIGREG;
/* Municipality profiles: population and area of the 8 municipalities — the General Census of Population, Housing and Establishments,
   December 2020, as the National Planning Council publishes it in «Population Chapter 2024» (released 2025-11-04), Table 9 «Population by
   municipality, area and population density», read on 2026-11-29; the chapter gives no newer figure per municipality. py / ay = the
   reference year of the population / the area, ps / asrc = the exact source. Also the zones of data/zones.js in each, and a short note. */
var EMP = {"SHA": {"pop": 16730, "py": 2020, "ps": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "pn": "تعداد ديسمبر 2020", "area": 863, "ay": 2020, "asrc": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "ind": [], "zones": [], "sum": "", "src": ["https://www.npc.qa/en/statistics/census2020/Pages/results/default.aspx"]}, "KHO": {"pop": 140453, "py": 2020, "ps": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "pn": "تعداد ديسمبر 2020", "area": 1617, "ay": 2020, "asrc": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "ind": ["الغاز الطبيعي المسال", "تحويل الغاز إلى سوائل", "البتروكيماويات", "الكهرباء والمياه"], "zones": ["مدينة رأس لفان الصناعية", "منطقة الخور الصناعية"], "sum": "تضم البلدية مدينة رأس لفان الصناعية، مركز إنتاج الغاز الطبيعي المسال وتصديره وتحويل الغاز إلى سوائل.", "src": ["https://www.npc.qa/en/statistics/census2020/Pages/results/default.aspx"]}, "SHH": {"pop": 161240, "py": 2020, "ps": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "pn": "تعداد ديسمبر 2020", "area": 3308, "ay": 2020, "asrc": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "ind": ["النفط والغاز", "مواد البناء والأسمنت"], "zones": ["منطقة امتياز دخان"], "sum": "تضم البلدية منطقة امتياز دخان البرية لقطر للطاقة، وأم باب حيث مصنع شركة قطر الوطنية لصناعة الأسمنت.", "src": ["https://www.npc.qa/en/statistics/census2020/Pages/results/default.aspx"]}, "USL": {"pop": 149701, "py": 2020, "ps": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "pn": "تعداد ديسمبر 2020", "area": 318, "ay": 2020, "asrc": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "ind": ["الخدمات اللوجستية والتخزين"], "zones": ["منطقة بو فسيلة اللوجستية", "منطقة أم شهرين الصناعية 1", "منطقة أم شهرين الصناعية 2"], "sum": "تضم البلدية المناطق اللوجستية والتخزينية في جري السمر وأم شهرين وبو فسيلة.", "src": ["https://www.npc.qa/en/statistics/census2020/Pages/results/default.aspx"]}, "DAA": {"pop": 100083, "py": 2020, "ps": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "pn": "تعداد ديسمبر 2020", "area": 300, "ay": 2020, "asrc": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "ind": [], "zones": [], "sum": "", "src": ["https://www.npc.qa/en/statistics/census2020/Pages/results/default.aspx"]}, "DOH": {"pop": 1186023, "py": 2020, "ps": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "pn": "تعداد ديسمبر 2020", "area": 222, "ay": 2020, "asrc": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "ind": ["الخدمات والأعمال", "التجارة"], "zones": [], "sum": "", "src": ["https://www.npc.qa/en/statistics/census2020/Pages/results/default.aspx"]}, "RAY": {"pop": 826786, "py": 2020, "ps": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "pn": "تعداد ديسمبر 2020", "area": 2450, "ay": 2020, "asrc": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "ind": ["الصناعات الخفيفة", "التعليم والبحث"], "zones": [], "sum": "", "src": ["https://www.npc.qa/en/statistics/census2020/Pages/results/default.aspx"]}, "WAK": {"pop": 265102, "py": 2020, "ps": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "pn": "تعداد ديسمبر 2020", "area": 2559, "ay": 2020, "asrc": "https://www.npc.qa/en/statistics/Statistical%20Releases/Population/Population/Population_2024.pdf", "ind": ["البتروكيماويات", "الأسمدة", "الحديد والصلب", "الألمنيوم", "الموانئ والخدمات اللوجستية"], "zones": ["مدينة مسيعيد الصناعية", "منطقة رأس بوفنطاس الحرة", "منطقة أم الحول الحرة", "ميناء حمد", "منطقة مسيعيد الصناعية", "منطقة بركة العوامر اللوجستية", "منطقة الوكرة اللوجستية", "منطقة أبا الصليل اللوجستية", "منطقة الوكير اللوجستية", "منطقة بوصلبة اللوجستية"], "sum": "تضم البلدية مدينة مسيعيد الصناعية التي تديرها قطر للطاقة، وميناء حمد، والمنطقتين الحرتين رأس بوفنطاس وأم الحول، ومناطق «مناطق» الصناعية واللوجستية.", "src": ["https://www.npc.qa/en/statistics/census2020/Pages/results/default.aspx"]}};
var RO = OPPS.map(function (o) { return { o: o, r: R.of(o[4]) || R.of(o[3]) }; });
var PIMG = { food: "m2", build: "m3", plastic: "m1", elec: "e2", glass: "e3", metal: "v4", petro: "m1", med: "e1", furn: "e3" };
var PRODS = (function () { var F = window.MIGOLDFAC || [], U = {}, out = []; F.forEach(function (o, i) { if (o[7]) U[o[7]] = i; });
  (window.MIGOLDP || []).forEach(function (o, i) { var u = window.MIGP2F ? MIGP2F[i] : "", fi = u && U[u] != null ? U[u] : null, f = fi != null ? F[fi] : null; if (f && f[10]) out.push({ p: [1000 + i, o[0], o[2], f[0], o[3] >= 0 ? "SP:" + o[3] + ":" + o[4] : (PIMG[o[2]] || "e3"), 0, fi], r: f[10] }); });
  return out; })();
/* the whole factory directory (pages.part.py FAC_DIR_JS), each establishment in its municipality by the directory's own rule, so a region shows the same establishments as the directory filtered on it */
var FACS = FAC.map(function (f) { return { f: f, r: R.of(f[2]) || (f[10] === "old" ? "" : R.seller(f[0])) }; });
var PROJ = (window.MIG && MIG.PROJECTS ? MIG.PROJECTS : []).map(function (p) { return { p: p, r: R.of(p[2]) || R.of(p[3]) }; });
var ZTY = { industrial_city: "مدينة صناعية", industrial_area: "منطقة صناعية", free_zone: "منطقة حرة", tech_park: "مجمع تقني", port_zone: "ميناء ومنطقة مينائية" };
var CITIES = (window.MIGZONES || []).map(function (z) { return { c: z.name_ar, t: ZTY[z.type] || "منطقة صناعية", r: (R.by[z.region_code] ? z.region_code : "") || R.of(z.city) || R.of(z.name_ar) }; });
CITY.forEach(function (c) { if (!CITIES.some(function (x) { return x.c === c[1]; })) CITIES.push({ c: c[1], t: "منطقة صناعية وحرة", r: R.of(c[2]) || R.of(c[1]) }); });
function fmt(n) { return Number(n).toLocaleString("en-US"); }
/* English: every fixed piece in both languages here, every data piece (profile, zones, notes) in its own element, so the dictionary
   (data/i18n-en.js) translates it whole — a sentence glued from pieces never matches an entry */
function T(a, e) { return window.MIGLANG === "en" ? e : a; }
var EN_EM = { DOH: "Doha", RAY: "Al Rayyan", WAK: "Al Wakrah", KHO: "Al Khor and Al Thakhira", SHA: "Al Shamal", USL: "Umm Salal", DAA: "Al Daayen", SHH: "Al Shahaniya" };
function emName(c) { return window.MIGLANG === "en" && EN_EM[c] ? EN_EM[c] : (R.by[c] ? R.by[c][1] : ""); }
function host(u) { try { return new URL(u).hostname.replace(/^www\\./, ""); } catch (e) { return "المصدر"; } }
function cnt(arr, code) { return arr.filter(function (x) { return x.r === code; }).length; }
var cur = "", tab = "opps";
function bar() { $("#rgBar").innerHTML = '<a href="region.html"' + (cur ? "" : ' class="on"') + '>كل البلديات</a>' + R.list.map(function (r) { return '<a href="region.html#' + r[0] + '"' + (r[0] === cur ? ' class="on"' : '') + '><small>' + r[0] + '</small>' + r[1] + '</a>'; }).join(""); var on = $("#rgBar .on"); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", inline: "center" }); }
function overview() {
  $("#rgTitle").textContent = "البلديات الثماني"; $("#rgCrumb").textContent = ""; $("#rgCred").textContent = ""; $("#rgText").textContent = "ثماني بلديات وسوق صناعي واحد: اختر بلدية لتعرض ملفها الصناعي ومناقصاتها وطلبات الأسعار فيها، ومنتجات مصانعها، ومشاريعها ومناطقها الصناعية والحرة.";
  $("#rgActs").innerHTML = '<a class="btn btn-gold" href="dashboard.html#tenders">كل المناقصات</a><a class="btn" style="background:rgba(255,255,255,.14);color:#fff" href="cities.html">المناطق الصناعية والحرة</a>';
  $("#rgBg").style.backgroundImage = "url(img/hero.jpg)";
  $("#rgGrid").innerHTML = R.list.map(function (r, i) { return '<a class="rg cin" style="animation-delay:' + i * 40 + 'ms" data-code="' + r[0] + '" href="region.html#' + r[0] + '"><span class="rimg" style="background-image:url(' + R.img(r[0]) + ')"></span><h3>' + r[1] + '</h3><p>' + r[2] + '</p>' + (EMP[r[0]] ? '<span class="pa"><span>👥 <b class="num">' + fmt(EMP[r[0]].pop) + '</b> ' + T("نسمة", "people") + (EMP[r[0]].py ? ' (' + EMP[r[0]].py + ')' : '') + '</span>' + (EMP[r[0]].area ? '<span>📐 <b class="num">' + fmt(EMP[r[0]].area) + '</b> كم²</span>' : '') + '</span>' : '') + '<span class="cnt"><span><b>' + cnt(RO, r[0]) + '</b> فرصة</span><span><b>' + cnt(FACS, r[0]) + '</b> منشأة</span><span><b>' + cnt(PROJ, r[0]) + '</b> مشروع</span><span><b>' + cnt(CITIES, r[0]) + '</b> منطقة صناعية وحرة</span></span><span class="go">استكشف البلدية ←</span></a>'; }).join("");
  $("#rgOverview").hidden = false; $("#rgOne").hidden = true;
}
function one() {
  var r = R.by[cur], E = EMP[cur]; $("#rgTitle").textContent = "بلدية " + r[1]; $("#rgCrumb").textContent = " › " + r[1]; $("#rgText").innerHTML = '<span>' + r[2] + '</span>' + (E ? ' <span>' + T("أبرز المناطق الصناعية:", "Main industrial areas:") + '</span> ' + E.zones.slice(0, 3).map(function (z) { return '<span>' + z + '</span>'; }).join(T("، ", ", ")) + "." : "");
  $("#rgBg").style.backgroundImage = "url(" + R.img(cur) + ")"; $("#rgCred").innerHTML = R.credit(cur) ? 'صورة البلدية: <a href="' + R.credit(cur) + '" target="_blank" rel="noopener" style="color:#fff;text-decoration:underline">ويكيميديا كومنز ↗</a>' : "";
  $("#rgActs").innerHTML = '<a class="btn btn-gold" href="contact.html#rfq-form" translate="no">' + T("أرسل طلب عرض في ", "Send an RFQ in ") + emName(cur) + '</a><a class="btn" style="background:rgba(255,255,255,.14);color:#fff" href="register.html">سجّل منشأتك</a>';
  $("#rgProf").innerHTML = E ? '<div class="pf' + (E.area ? '' : ' solo') + '"><span>عدد السكان</span><b class="num">' + fmt(E.pop) + '</b><small><span>' + T("نسمة", "people") + '</span>' + (E.py ? ' · ' + E.py : '') + (E.pn ? ' · <span>' + E.pn + '</span>' : '') + ' · <a href="' + E.ps + '" target="_blank" rel="noopener">' + host(E.ps) + ' ↗</a></small></div>' + (E.area ? '<div class="pf"><span>المساحة</span><b class="num">' + fmt(E.area) + ' كم²</b><small>' + (E.ay ? E.ay + ' · ' : '') + '<a href="' + E.asrc + '" target="_blank" rel="noopener">' + host(E.asrc) + ' ↗</a></small></div>' : '') + '<div class="pf wide' + (E.area ? '' : ' w2') + '"><span>أبرز القطاعات الصناعية</span><div class="chips">' + E.ind.map(function (x) { return '<span class="chip chip-green">' + x + '</span>'; }).join("") + '</div><span style="margin-top:6px">أبرز المناطق الصناعية والحرة</span><div class="chips">' + E.zones.map(function (x) { return '<span class="chip chip-gray">' + x + '</span>'; }).join("") + '</div></div><div class="sum"><h3>' + T('الملف الصناعي لبلدية ' + r[1], 'Industrial profile of ' + emName(cur) + ' Municipality') + '</h3><p>' + E.sum + '</p><div class="srcs"><span>المصادر:</span>' + E.src.map(function (u) { return '<a href="' + u + '" target="_blank" rel="noopener">' + host(u) + ' ↗</a>'; }).join("") + '</div></div>' : "";
  var K = [["opps", cnt(RO, cur), "مناقصة وطلب سعر"], ["prods", cnt(PRODS, cur), "منتج من مصانع البلدية"], ["facs", cnt(FACS, cur), "مصنع وشركة"], ["projs", cnt(PROJ, cur), "مشروع قائم"], ["cities", cnt(CITIES, cur), "منطقة صناعية وحرة"]];
  $("#rgKpi").innerHTML = K.map(function (k) { return '<button type="button" data-t="' + k[0] + '"' + (k[0] === tab ? ' class="on"' : '') + '><b class="num">' + k[1] + '</b><span>' + k[2] + '</span></button>'; }).join("");
  $$("#rgTabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.t === tab); });
  $("#rgOverview").hidden = true; $("#rgOne").hidden = false; body();
}
function empty(t, href, cta, te) { return '<div class="rempty"><span>' + T('لا توجد ' + t + ' منشورة في بلدية ' + R.by[cur][1] + ' حالياً.', 'No ' + te + ' published in ' + emName(cur) + ' yet.') + '</span><a class="btn btn-green btn-sm" href="' + href + '">' + cta + '</a></div>'; }
function body() {
  var h = "", nm = R.by[cur][1];
  if (tab === "opps") { var l = RO.filter(function (x) { return x.r === cur; }); h = '<div class="rlist">' + (l.length ? l.map(function (x) { var o = x.o; return '<a class="ro" href="opportunity.html#' + o[0] + '"><span class="top"><span class="chip ' + (o[1] === "gov" ? "chip-green" : "chip-gold") + '">' + (o[1] === "gov" ? "مناقصة حكومية" : "طلب عرض سعر") + '</span><span class="num">' + o[0] + '</span></span><h3>' + o[2] + '</h3><span class="meta">' + (o[3] ? '<span>الجهة: <b>' + o[3] + '</b></span>' : '<span class="mig-lk">🔒 التفاصيل للأعضاء</span>') + '<span>📍 ' + o[4] + '</span><span>القطاع: <b>' + o[6] + '</b></span><span>' + (o[7] > 0 ? '⏳ يغلق بعد ' + o[7] + ' يوم' : '🔒 مغلقة') + '</span>' + (o[9] ? '<span>🔗 مصدر رسمي</span>' : '') + '' + (o[8] ? '<span>القيمة: <b>' + o[8] + '</b></span>' : '') + '</span></a>'; }).join("") : empty("فرص", "dashboard.html#tenders", "كل المناقصات", "opportunities")) + '</div><div class="rmore"><a class="btn btn-line btn-sm" href="dashboard.html#tenders" data-reg="' + cur + '">' + T('كل مناقصات ' + nm + ' في لوحة المصنع ←', 'All ' + emName(cur) + ' tenders in the factory dashboard →') + '</a></div>'; }
  if (tab === "prods") { var p = PRODS.filter(function (x) { return x.r === cur; }); h = '<div class="rprods">' + (p.length ? p.map(function (x) { var q = x.p; var sp = String(q[4]).indexOf("SP:") === 0 ? String(q[4]).split(":") : null; return '<a class="rp" href="market.html#results" data-open="' + q[0] + '">' + (sp ? '<span role="img" aria-label="" style="display:block;width:130px;height:130px;margin:0 auto;background:#fff url(img/old/pr' + sp[1] + '.jpg) no-repeat;background-size:1000% 1000%;background-position:' + (+sp[2] % 10) * 100 / 9 + '% ' + Math.floor(+sp[2] / 10) * 100 / 9 + '%"></span>' : '<img src="img/' + q[4] + '.jpg" alt="" loading="lazy">') + '<div><b>' + q[1] + '</b><small>' + q[3] + '</small><em>السعر عند الطلب</em></div></a>'; }).join("") : empty("منتجات", "market.html", "السوق الإلكتروني", "products")) + '</div><div class="rmore"><a class="btn btn-line btn-sm" href="market.html#reg-' + cur + '" data-reg="' + cur + '">' + T('كل منتجات ' + nm + ' في السوق ←', 'All ' + emName(cur) + ' products in the market →') + '</a></div>'; }
  if (tab === "facs") { var f = FACS.filter(function (x) { return x.r === cur; }); h = '<div class="rlist">' + (f.length ? f.map(function (x) { var a = x.f; return '<a class="ro" href="' + (a[13] ? (window.MIGPROF ? MIGPROF("x", a[13]) : "company.html#x-" + encodeURIComponent(a[13])) : "factories.html") + '"' + (a[13] ? "" : ' data-q="' + String(a[0]).replace(/"/g, "") + '"') + '><span class="top"><span class="chip chip-gray">' + a[3] + '</span>' + (a[5] ? '<span class="chip chip-green">✓ موثّق</span>' : '') + '</span><h3>' + a[0] + '</h3><span class="meta"><span>القطاع: <b>' + a[1] + '</b></span><span>📍 ' + a[2] + '</span></span><small class="muted">' + a[4] + '</small></a>'; }).join("") : empty("منشآت", "register.html", "سجّل منشأتك", "businesses")) + '</div><div class="rmore"><a class="btn btn-line btn-sm" href="factories.html" data-reg="' + cur + '">' + T('دليل مصانع ' + nm + ' ←', emName(cur) + ' factory directory →') + '</a></div>'; }
  if (tab === "projs") { var pj = PROJ.filter(function (x) { return x.r === cur; }); h = '<div class="rlist">' + (pj.length ? pj.map(function (x) { var p = x.p; return '<a class="ro" href="project.html#' + p[0] + '"><span class="top"><span class="chip chip-green">' + MIG.STAGES[p[5]] + '</span><span>' + p[4] + '</span></span><h3>' + p[1] + '</h3><span class="meta"><span>📍 ' + p[3] + '</span>' + (p[7] ? '<span>القيمة: <b>' + MIG.money(p[6]) + '</b></span><span>المالك: <b>' + p[7] + '</b></span>' : '<span class="mig-lk">🔒 القيمة والمالك للأعضاء</span>') + '</span></a>'; }).join("") : empty("مشاريع", "projects.html", "كل المشاريع", "projects")) + '</div><div class="rmore"><a class="btn btn-line btn-sm" href="projects.html" data-reg="' + cur + '">' + T('مشاريع ' + nm + ' ←', emName(cur) + ' projects →') + '</a></div>'; }
  if (tab === "cities") { var c = CITIES.filter(function (x) { return x.r === cur; }); h = '<div class="rlist">' + (c.length ? c.map(function (x) { return '<a class="ro" href="cities.html"><span class="top"><span class="chip chip-gray">' + (x.t || "منطقة صناعية") + '</span></span><h3>🏭 ' + x.c + '</h3><span class="meta"><span>بلدية ' + nm + '</span></span></a>'; }).join("") : empty("مناطق صناعية مسجلة", "cities.html", "كل المناطق الصناعية والحرة", "registered industrial zones")) + '</div>'; }
  $("#rgBody").innerHTML = h;
}
function route() { var h = (location.hash || "").slice(1).toUpperCase(); cur = R.by[h] ? h : ""; bar(); if (cur) one(); else overview(); window.scrollTo({ top: 0, behavior: "smooth" }); }
$("#rgTabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; tab = b.dataset.t; one(); });
$("#rgKpi").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; tab = b.dataset.t; one(); });
document.addEventListener("click", function (e) { var a = e.target.closest("[data-reg]"); if (a) R.set(a.dataset.reg); var o = e.target.closest("[data-open]"); if (o) { try { sessionStorage.setItem("mig-open", o.dataset.open); } catch (x) {} } var fq = e.target.closest("a[data-q]"); if (fq) { try { sessionStorage.setItem("mig-q", fq.dataset.q); } catch (x) {} } });
window.addEventListener("hashchange", route);
route();
''')
