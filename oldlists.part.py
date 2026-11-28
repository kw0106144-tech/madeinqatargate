# Public listing pages for tenders (MIGTEND) and RFQs (MIGRFQ) imported from the platform's current site, with region split
OL_CSS = COMMON_CSS + '''
.ol-top { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.ol-top .k { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; }
.ol-top .k b { display: block; font-size: 1.5rem; color: var(--green); } .ol-top .k small { color: var(--muted); }
.ol-f { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 10px; }
.ol-f input, .ol-f select { border: 1px solid var(--line); border-radius: 10px; padding: 9px 12px; font: inherit; background: #fff; min-width: 150px; max-width: 240px; }
.ol-f input[type=search] { flex: 1; min-width: 220px; }
.ol-rg { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; }
.ol-rg button { flex: none; border: 1px solid var(--line); background: var(--surface); border-radius: 99px; padding: 6px 12px; font: inherit; font-size: .84rem; font-weight: 700; cursor: pointer; color: var(--fg); }
.ol-rg button.on { background: var(--green); color: #fff; border-color: var(--green); }
.ol-rg button small { opacity: .7; margin-inline-start: 4px; }
.ol-list { display: flex; flex-direction: column; gap: 10px; }
.ol-it { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 14px; cursor: pointer; transition: border-color .2s ease, transform .2s ease; text-align: start; font: inherit; color: inherit; width: 100%; }
.ol-it:hover { border-color: var(--green); transform: translateY(-2px); }
.ol-it h3 { margin: 0; font-size: 1rem; line-height: 1.7; }
.ol-it .m { display: flex; flex-wrap: wrap; gap: 6px 14px; color: var(--muted); font-size: .84rem; grid-column: 1; }
.ol-it .s { grid-row: 1 / span 2; grid-column: 2; display: flex; flex-direction: column; gap: 6px; align-items: flex-end; justify-content: center; }
.st2 { border-radius: 99px; padding: 2px 10px; font-size: .78rem; font-weight: 800; white-space: nowrap; }
.st2.ok { background: #E7F6EE; color: #8A1538; } .st2.soon { background: #FFF4E0; color: #A15C00; } .st2.end { background: #F1F5F9; color: #64748B; }
.ol-pg { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
.ol-pg button { border: 1px solid var(--line); background: var(--surface); border-radius: 10px; min-width: 38px; padding: 6px 10px; font: inherit; cursor: pointer; }
.ol-pg button.on { background: var(--green); color: #fff; border-color: var(--green); }
.oldv dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; margin: 0; } .oldv dt { color: var(--muted); } .oldv dd { margin: 0; }
.oldv .lock { background: #FBF3E4; border: 1px solid #EBD9B5; border-radius: 12px; padding: 12px; font-size: .9rem; }
@media (max-width: 760px) { .ol-top { grid-template-columns: repeat(2, 1fr); } .ol-it { grid-template-columns: 1fr; } .ol-it .s { grid-row: auto; grid-column: 1; flex-direction: row; justify-content: flex-start; } }
'''

def _ol_body(kind):
    ph = 'ابحث برقم المناقصة أو الجهة أو النشاط…' if kind == 't' else 'ابحث برقم الطلب أو المنتج أو المواصفات…'
    extra = ('<select id="olS"><option value="">كل الحالات</option><option>سارية</option><option>تنتهي قريباً</option><option>منتهية</option><option>الموعد غير منشور</option></select><select id="olSec"><option value="">كل الأنشطة</option></select>' if kind == 't'
             else '<select id="olSt"><option value="">كل الطلبات</option><option>مفتوح</option><option>مغلق</option></select><select id="olS"><option value="">كل الفترات</option><option value="30">آخر 30 يوماً</option><option value="90">آخر 90 يوماً</option><option value="365">آخر سنة</option></select>')
    return '''%HERO%
<main class="wrap pbody2" id="top">
<div class="ol-top" id="olK"></div>
<div class="ol-rg" id="olRg" aria-label="التقسيم الجغرافي"></div>
<div class="ol-f"><input id="olQ" type="search" placeholder="''' + ph + '''" aria-label="بحث">''' + extra + '''<select id="olO"><option value="new">الأحدث</option><option value="dl">أقرب موعد</option></select></div>
<div class="card2" id="olClosed" hidden style="border-color:#EBD9B5;background:#FFF7F8"><b>لا توجد حالياً طلبات مفتوحة</b><span class="muted" style="font-size:.9rem">انتهى الموعد النهائي لكل الطلبات المنشورة هنا، وهي معروضة للاطلاع فقط.</span></div>
<p class="muted" id="olC" style="margin:0"></p>
<div id="migWeb" data-kind="''' + ('tenders' if kind == 't' else 'rfqs,buyers') + '''" hidden translate="no"></div><script src="data/webopps.js" defer></script>
<div class="ol-list" id="olL"></div>
<div class="ol-pg" id="olP"></div>
<p class="muted" style="font-size:.84rem">''' + ('ℹ️ المناقصات منشورة من المصادر الرسمية المفتوحة للإعلام فقط، والمرجع لشروطها ومواعيدها هو الجهة المالكة ومنصتها الرسمية. راجع <a href="legal.html#tenders">إخلاء مسؤولية المناقصات</a>.' if kind == 't' else 'ℹ️ بيانات التواصل مع أصحاب الطلبات متاحة للأعضاء المشتركين فقط. راجع <a href="legal.html#rfq">قواعد طلبات الأسعار</a>.') + '''</p>
</main>'''

OL_JS = r'''
var KIND = "%KIND%", D = KIND === "t" ? (window.MIGTEND || []) : (window.MIGRFQ || []), R = window.MIGREG, PAGE = 1, PER = 20, RG = "";
var RI = KIND === "t" ? 10 : 7, FEAT = KIND === "t" ? "tenders" : "rfq", can = window.MIGPLAN && MIGPLAN.can ? MIGPLAN.can(FEAT) : false;
/* members only (owner 2026-11-28): a visitor's data file holds the teaser of each item (title, sector, municipality, dates, status); FULL =
   this member's details are in the page (data/opps.js). A click on an item opens the registration page for a visitor (MIGOPP.go). */
var FULL = !!(window.MIGOPP && MIGOPP.full(FEAT)), LKB = FULL ? "" : '<span class="mig-lk">🔒 التفاصيل للأعضاء</span>';
function open1(x) { if (window.MIGOPP && !MIGOPP.go(FEAT, (KIND === "t" ? "تفاصيل المناقصة: " : "تفاصيل الطلب: ") + (KIND === "t" ? x[3] : x[2]))) return; detail(x); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function fmt(n) { return Number(n).toLocaleString("en-US"); }
function rname(c) { return c && R ? R.name(c) : "غير محددة"; }
function stc(s) { return s === "سارية" || s === "مفتوح" ? "ok" : s === "تنتهي قريباً" ? "soon" : "end"; }
/* the status ALWAYS comes from the deadline and today's Qatar date (never from the stored text): a tender is «سارية» until its
   deadline, «تنتهي قريباً» in its last 7 days, «منتهية» after it; without a published deadline it is «الموعد غير منشور» (or
   «منتهية» when the source said so). An RFQ is «مفتوح» until its deadline, then «مغلق». */
var today = window.MIGTODAY ? MIGTODAY() : new Date(Date.now() + 108e5).toISOString().slice(0, 10);
function ddays(d) { return Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 864e5); }
function stOf(x) {
  var d = KIND === "t" ? x[9] : x[6];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d || "")) return KIND === "t" ? (x[2] === "منتهية" ? "منتهية" : "الموعد غير منشور") : "الموعد غير منشور";
  var n = ddays(d);
  return KIND === "t" ? (n < 0 ? "منتهية" : n <= 7 ? "تنتهي قريباً" : "سارية") : (n < 0 ? "مغلق" : "مفتوح");
}
var ST = D.map(stOf);
function st(x) { return ST[D.indexOf(x)]; }
if (KIND === "t") { var secs = {}; D.forEach(function (t) { if (t[6]) secs[t[6]] = (secs[t[6]] || 0) + 1; }); $("#olSec").innerHTML += Object.keys(secs).sort(function (a, b) { return secs[b] - secs[a]; }).map(function (s) { return "<option>" + esc(s) + "</option>"; }).join(""); }
(function () {
  var cnt = {}; D.forEach(function (x) { var k = x[RI] || "-"; cnt[k] = (cnt[k] || 0) + 1; });
  var codes = R ? R.list.map(function (r) { return r[0]; }) : [];
  $("#olRg").innerHTML = '<button type="button" class="on" data-rg="">كل البلديات<small>' + fmt(D.length) + '</small></button>' + codes.map(function (c) { return '<button type="button" data-rg="' + c + '">' + rname(c) + '<small>' + fmt(cnt[c] || 0) + '</small></button>'; }).join("") + '<button type="button" data-rg="-">على مستوى الدولة / غير محددة<small>' + fmt(cnt["-"] || 0) + '</small></button>';
  if (KIND === "t") { var open = ST.filter(function (s) { return s === "سارية" || s === "تنتهي قريباً"; }).length, soon = ST.filter(function (s) { return s === "تنتهي قريباً"; }).length, au = {}; D.forEach(function (t) { au[t[4]] = 1; });
    delete au[""];
    $("#olK").innerHTML = '<div class="k"><b>' + fmt(D.length) + '</b><small>مناقصة منشورة</small></div><div class="k"><b>' + fmt(open) + '</b><small>مناقصة مفتوحة</small></div><div class="k"><b>' + fmt(soon) + '</b><small>تنتهي قريباً</small></div>' + (Object.keys(au).length ? '<div class="k"><b>' + fmt(Object.keys(au).length) + '</b><small>جهة طارحة</small></div>' : '<div class="k"><b>' + fmt(Object.keys(secs).length) + '</b><small>نشاطاً صناعياً</small></div>');
  } else { var m30 = D.filter(function (r) { return r[1] && -ddays(r[1]) <= 30; }).length, yr = D.filter(function (r) { return r[1] && r[1].slice(0, 4) === today.slice(0, 4); }).length, opn = ST.filter(function (s) { return s === "مفتوح"; }).length;
    $("#olK").innerHTML = '<div class="k"><b>' + fmt(D.length) + '</b><small>طلب عرض سعر منشور</small></div><div class="k"><b>' + fmt(opn) + '</b><small>طلب مفتوح الآن</small></div><div class="k"><b>' + fmt(m30) + '</b><small>نُشر خلال آخر 30 يوماً</small></div><div class="k"><b>' + fmt(yr) + '</b><small>طلب هذا العام</small></div>';
    if (!opn && D.length) $("#olClosed").hidden = false;
  }
})();
function list() {
  var q = $("#olQ").value.trim().toLowerCase(), s = $("#olS").value, sec = KIND === "t" ? $("#olSec").value : "", o = $("#olO").value, rs = KIND === "t" ? "" : $("#olSt").value;
  var l = D.filter(function (x) {
    if (RG && (x[RI] || "-") !== RG) return false;
    if (KIND === "t") { if (s && st(x) !== s) return false; if (sec && x[6] !== sec) return false; }
    else { if (rs && st(x) !== rs) return false; if (s && (!x[1] || -ddays(x[1]) > +s)) return false; }
    return !q || (x.join(" ")).toLowerCase().indexOf(q) > -1;
  });
  if (o === "dl") l = l.slice().sort(function (a, b) { var da = KIND === "t" ? a[9] : a[6], db = KIND === "t" ? b[9] : b[6]; da = da && da >= today ? da : "9999"; db = db && db >= today ? db : "9999"; return da < db ? -1 : da > db ? 1 : 0; });
  return l;
}
function render() {
  var l = list(), pages = Math.max(1, Math.ceil(l.length / PER)); if (PAGE > pages) PAGE = pages;
  $("#olC").textContent = fmt(l.length) + (KIND === "t" ? " مناقصة مطابقة" : " طلباً مطابقاً") + (RG ? " · " + (RG === "-" ? "على مستوى الدولة / بلدية غير محددة" : rname(RG)) : "");
  var part = l.slice((PAGE - 1) * PER, PAGE * PER);
  $("#olL").innerHTML = part.length ? part.map(function (x) { var i = D.indexOf(x);
    if (KIND === "t") return '<button type="button" class="ol-it" data-i="' + i + '"><h3>' + esc(x[3]) + '</h3><span class="m">' + (x[4] ? '<span>🏛️ ' + esc(x[4]) + '</span>' : '') + '<span>📍 ' + rname(x[10]) + '</span><span># ' + esc(x[0]) + '</span>' + (x[6] ? '<span>🏷️ ' + esc(x[6]) + '</span>' : '') + '</span><span class="s"><span class="st2 ' + stc(st(x)) + '">' + esc(st(x)) + '</span>' + (x[9] ? '<small class="muted">⏳ ' + x[9] + '</small>' : '') + LKB + '</span></button>';
    return '<button type="button" class="ol-it" data-i="' + i + '"><h3>' + esc(x[2]) + '</h3><span class="m"><span># ' + esc(x[0]) + '</span>' + (x[1] ? '<span>📅 ' + x[1] + '</span>' : '') + '<span>📍 ' + rname(x[7]) + '</span>' + (x[5] ? '<span>📦 ' + esc(x[5]) + '</span>' : '') + '</span><span class="s">' + (x[6] ? '<small class="muted">⏳ ' + esc(x[6]) + '</small>' : '') + '<span class="st2 ' + stc(st(x)) + '">' + esc(st(x)) + '</span>' + LKB + '</span></button>';
  }).join("") : '<div class="card2" style="text-align:center">لا توجد نتائج بهذه الفلاتر.</div>';
  var pg = [], a = Math.max(1, PAGE - 3), b = Math.min(pages, a + 6); for (var p = a; p <= b; p++) pg.push(p);
  $("#olP").innerHTML = (PAGE > 1 ? '<button type="button" data-p="' + (PAGE - 1) + '">‹</button>' : '') + pg.map(function (p) { return '<button type="button" data-p="' + p + '"' + (p === PAGE ? ' class="on"' : '') + '>' + fmt(p) + '</button>'; }).join("") + (PAGE < pages ? '<button type="button" data-p="' + (PAGE + 1) + '">›</button>' : '');
}
/* a request's details, delivery place and quantity in the visitor's language: column 10 of data/oldrfq.js holds their English (members only,
   like columns 3-5: tools/opps_split.mjs); translate="no" keeps the language engine away from a text already in English */
function RV(x, c) { var e = window.MIGLANG === "en" && Array.isArray(x[10]) ? x[10][{ 3: 0, 4: 1, 5: 2 }[c]] : ""; return e || x[c] || ""; }
function RX(c) { return window.MIGLANG === "en" ? ' translate="no"' : ""; }
function detail(x) {
  var o = document.createElement("div"); o.className = "pdov"; var lock = '<div class="lock">🔒 ' + (KIND === "t" ? "متابعة المناقصة وتنبيهات المواعيد ومطابقة المنتجات" : "بيانات التواصل مع صاحب الطلب وتقديم العرض") + ' متاحة للأعضاء المشتركين. <a href="register.html#plans" style="font-weight:800;color:var(--green)">اشترك الآن ←</a></div>';
  var body = KIND === "t"
    ? '<h2 style="margin:0;font-size:1.15rem;line-height:1.7">' + esc(x[3]) + '</h2><span class="st2 ' + stc(st(x)) + '" style="align-self:flex-start">' + esc(st(x)) + '</span><dl><dt>رقم المنافسة</dt><dd class="num">' + esc(x[0]) + '</dd><dt>النوع</dt><dd>' + esc(x[1]) + '</dd><dt>الجهة</dt><dd>' + esc(x[4]) + '</dd><dt>العنوان</dt><dd>' + esc(x[5] || "—") + '</dd><dt>البلدية</dt><dd>' + rname(x[10]) + '</dd><dt>النشاط</dt><dd>' + esc(x[6] || "—") + '</dd><dt>رسوم وثائق المناقصة</dt><dd>' + (x[7] ? fmt(+x[7]) + " ريال قطري" : "—") + '</dd><dt>ضمان العطاء الابتدائي</dt><dd>' + (x[8] ? esc(x[8]) + (/^[0-9.]+$/.test(x[8]) ? "%" : "") : "—") + '</dd><dt>آخر موعد للعطاءات</dt><dd>' + (x[9] || "—") + '</dd></dl>' + (can ? '<a class="btn btn-green" href="dashboard.html#tenders" style="align-self:flex-start">متابعة من لوحة المصنع</a>' : lock) + (/^https?:/.test(x[11] || "") && !(window.MIGOWN && MIGOWN(x[11])) ? '<a class="btn btn-line btn-sm" href="' + esc(x[11]) + '" target="_blank" rel="noopener" style="align-self:flex-start">بوابة الشراء الرسمية للجهة ↗</a>' : '') + '<small class="muted">المرجع لشروط المنافسة ومواعيدها هو الجهة المالكة وبوابة الشراء الرسمية التابعة لها؛ المنصة جهة إعلامية.</small>'
    : '<h2 style="margin:0;font-size:1.15rem;line-height:1.7">' + esc(x[2]) + '</h2><span class="st2 ' + stc(st(x)) + '" style="align-self:flex-start">' + esc(st(x)) + '</span><dl><dt>رقم الطلب</dt><dd class="num">' + esc(x[0]) + '</dd><dt>تاريخ النشر</dt><dd>' + (x[1] || "—") + '</dd><dt>مكان التسليم</dt><dd' + RX(4) + '>' + esc(RV(x, 4) || rname(x[7])) + '</dd><dt>الكمية</dt><dd' + RX(5) + '>' + esc(RV(x, 5) || "—") + '</dd><dt>الموعد النهائي</dt><dd>' + esc(x[6] || "—") + '</dd></dl>' + (RV(x, 3) ? '<p' + RX(3) + ' style="margin:0;font-size:.9rem;line-height:1.9;max-height:220px;overflow:auto;background:var(--sunken, #F8FAFC);padding:10px;border-radius:10px">' + esc(RV(x, 3)) + (RV(x, 3).length >= 600 ? "…" : "") + '</p>' : '') + (st(x) === "مغلق" ? '<div class="lock" style="background:#F1F5F9;border-color:#E2E8F0">⏹ انتهى الموعد النهائي لهذا الطلب، ولم يعد يستقبل عروضاً.</div>' : can ? '<a class="btn btn-green" href="dashboard.html#rfq" style="align-self:flex-start">📝 قدّم عرض سعر</a>' : lock);
  if (!FULL && window.MIGOPP) body += MIGOPP.box(FEAT);
  o.innerHTML = '<div class="box oldv" role="dialog" aria-modal="true" style="position:relative;max-width:640px;max-height:90vh;overflow:auto"><button class="x" type="button" aria-label="إغلاق">✕</button><div class="bd" style="padding:22px;display:flex;flex-direction:column;gap:12px">' + body + '</div></div>';
  document.body.appendChild(o); o.addEventListener("click", function (ev) { if (ev.target === o || ev.target.closest(".x")) o.remove(); });
}
$("#olL").addEventListener("click", function (e) { var b = e.target.closest("[data-i]"); if (b) open1(D[+b.dataset.i]); });
$("#olP").addEventListener("click", function (e) { var b = e.target.closest("[data-p]"); if (!b) return; PAGE = +b.dataset.p; render(); window.scrollTo({ top: $("#olRg").getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" }); });
$("#olRg").addEventListener("click", function (e) { var b = e.target.closest("[data-rg]"); if (!b) return; RG = b.dataset.rg; PAGE = 1; $$("#olRg button").forEach(function (x) { x.classList.toggle("on", x === b); }); history.replaceState(null, "", RG && RG !== "-" ? "#" + RG : location.pathname); render(); });
["#olQ"].forEach(function (i) { $(i).addEventListener("input", function () { PAGE = 1; render(); }); });
["#olS", "#olO"].concat(KIND === "t" ? ["#olSec"] : ["#olSt"]).forEach(function (i) { $(i).addEventListener("change", function () { PAGE = 1; render(); }); });
var h = location.hash.slice(1); if (h) { var hb = document.querySelector('#olRg [data-rg="' + h + '"]'); if (hb) hb.click();
  /* #no-<number>: one tender / request opens (dashboard links; the old site's /tenders/<slug>/ URLs land here) */
  else if (/^no-/i.test(h) && window.MIGOPPKEY) { var hk = MIGOPPKEY(h.slice(3)), hx = D.filter(function (x) { return MIGOPPKEY(x[0]) === hk; })[0];
    /* a removed duplicate tender (data/oldtend.js MIGTEND_ALIAS): its #no-<ref> opens the copy that was kept */
    if (!hx && KIND === "t" && window.MIGTEND_ALIAS && MIGTEND_ALIAS[hk]) { hk = MIGOPPKEY(MIGTEND_ALIAS[hk]); hx = D.filter(function (x) { return MIGOPPKEY(x[0]) === hk; })[0]; } if (hx) setTimeout(function () { open1(hx); }, 300); } }
document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var o = document.querySelector(".pdov"); if (o) o.remove(); } });
render();
'''
PAGES['tenders'] = ('المناقصات الحكومية – صنع في قطر', 'rfq', OL_CSS, _ol_body('t'), OL_JS.replace('%KIND%', 't'))
HEROS['tenders'] = ('m1.jpg', '<a href="dashboard.html#tenders">طلبات الأسعار</a> › المناقصات الحكومية', 'المناقصات الحكومية', 'المناقصات الحكومية وشبه الحكومية المنشورة على المنصة من المصادر الرسمية المفتوحة: منصة المناقصات والمزايدات الحكومية «مناقصات» (وزارة المالية)، ومواقع الجهات والشركات الحكومية وشبه الحكومية؛ مقسّمة على البلديات الثماني، مع الجهة والنشاط والمواعيد.', '<a class="btn btn-gold" href="register.html#plans">🔔 فعّل تنبيهات المناقصات</a><a class="btn btn-line" style="background:#fff" href="agencies.html">الجهات الحكومية</a>')
PAGES['rfqs'] = ('طلبات عروض الأسعار – صنع في قطر', 'rfq', OL_CSS, _ol_body('r'), OL_JS.replace('%KIND%', 'r'))
HEROS['rfqs'] = ('m3.jpg', '<a href="dashboard.html#rfq">طلبات الأسعار</a> › طلبات عروض الأسعار', 'طلبات عروض الأسعار (RFQs)', 'طلبات الشراء الفعلية التي وصلت إلى المنصة من الشركات والمقاولين والجهات، مقسّمة حسب بلدية التسليم.', '<a class="btn btn-gold" href="register.html#plans">📝 اشترك لتقديم العروض</a><a class="btn btn-line" style="background:#fff" href="contact.html#rfq-form">أرسل طلبك</a>')
