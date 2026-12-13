# Public listing pages of the tenders and the RFQs: this country's notices of the daily update (REAL.tenders), the lists of the earlier site
# (MIGTEND / MIGRFQ, when there are any) and the Gulf / international notices (REAL.tenders_intl, under the market filter); OL_JS says how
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
.ol-it .m .kd { border-radius: 99px; padding: 0 9px; font-size: .76rem; font-weight: 800; background: #F1F5F9; color: #475569; } .ol-it .m .kd-semi-gov { background: #FBEFF3; color: #8A1538; } .ol-it .m .kd-pvt { background: #FFF4E0; color: #A15C00; }
.ol-it .s { grid-row: 1 / span 2; grid-column: 2; display: flex; flex-direction: column; gap: 6px; align-items: flex-end; justify-content: center; }
.st2 { border-radius: 99px; padding: 2px 10px; font-size: .78rem; font-weight: 800; white-space: nowrap; }
.st2.ok { background: #E7F6EE; color: #8A1538; } .st2.soon { background: #FFF4E0; color: #A15C00; } .st2.end { background: #F1F5F9; color: #64748B; }
.ol-pg { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
.ol-pg button { border: 1px solid var(--line); background: var(--surface); border-radius: 10px; min-width: 38px; padding: 6px 10px; font: inherit; cursor: pointer; }
.ol-pg button.on { background: var(--green); color: #fff; border-color: var(--green); }
.oldv dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; margin: 0; } .oldv dt { color: var(--muted); } .oldv dd { margin: 0; }
.oldv .lock { background: #FBF3E4; border: 1px solid #EBD9B5; border-radius: 12px; padding: 12px; font-size: .9rem; }
@media (max-width: 760px) { .ol-top { grid-template-columns: repeat(2, 1fr); } .ol-it { grid-template-columns: 1fr; } .ol-it .s { grid-row: auto; grid-column: 1; flex-direction: row; justify-content: flex-start; } }
@media (max-width: 760px) { .ol-f input[type=search] { flex: 1 1 100%; min-width: 0; max-width: none; } .ol-f select { flex: 1 1 calc(50% - 8px); min-width: 0; max-width: none; } }
'''

def _ol_body(kind):
    ph = 'ابحث برقم المناقصة أو عنوانها أو النشاط أو المكان…' if kind == 't' else 'ابحث برقم الطلب أو المنتج أو النشاط أو المكان…'
    st = ('<select id="olS" aria-label="الحالة"><option value="open">المفتوحة الآن</option><option value="تنتهي قريباً">تنتهي قريباً</option><option value="منتهية">المنتهية (الأرشيف)</option><option value="الموعد غير منشور">الموعد غير منشور</option><option value="all">كل الحالات</option></select>' if kind == 't'
          else '<select id="olS" aria-label="الحالة"><option value="open">المفتوحة الآن</option><option value="مغلق">المغلقة (الأرشيف)</option><option value="الموعد غير منشور">الموعد غير منشور</option><option value="all">كل الطلبات</option></select>')
    extra = (st + '<select id="olM" aria-label="السوق"><option value="">كل الأسواق</option></select><select id="olSec" aria-label="النشاط"><option value="">كل الأنشطة</option></select>'
             '<select id="olPer" aria-label="فترة النشر"><option value="">كل الفترات</option><option value="30">آخر 30 يوماً</option><option value="90">آخر 90 يوماً</option><option value="365">آخر سنة</option></select>')
    closed = ('<b>لا توجد حالياً مناقصات مفتوحة</b><span class="muted" style="font-size:.9rem">انتهى الموعد النهائي لكل المناقصات المنشورة هنا، وهي معروضة للاطلاع فقط.</span>' if kind == 't'
              else '<b>لا توجد حالياً طلبات مفتوحة</b><span class="muted" style="font-size:.9rem">انتهى الموعد النهائي لكل الطلبات المنشورة هنا، وهي معروضة للاطلاع فقط.</span>')
    return '''%HERO%
<main class="wrap pbody2" id="top">
<div class="ol-top" id="olK"></div>
<div class="ol-rg" id="olRg" aria-label="التقسيم الجغرافي"></div>
<div class="ol-f"><input id="olQ" type="search" placeholder="''' + ph + '''" aria-label="بحث">''' + extra + '''<select id="olO" aria-label="الترتيب"><option value="new">الأحدث</option><option value="dl">أقرب موعد</option></select></div>
<div class="card2" id="olClosed" hidden style="border-color:#EBD9B5;background:#FFF7F8">''' + closed + '''</div>
<p class="muted" id="olC" style="margin:0"></p>
<div id="migWeb" data-kind="''' + ('tenders' if kind == 't' else 'rfqs,buyers') + '''" hidden translate="no"></div><script src="data/webopps.js" defer></script>
<div class="ol-list" id="olL"></div>
<div class="ol-pg" id="olP"></div>
<p class="muted" style="font-size:.84rem">''' + ('ℹ️ المناقصات منشورة من المصادر الرسمية المفتوحة للإعلام فقط، والمرجع لشروطها ومواعيدها هو الجهة المالكة ومنصتها الرسمية. راجع <a href="legal.html#tenders">إخلاء مسؤولية المناقصات</a>.' if kind == 't' else 'ℹ️ بيانات التواصل مع أصحاب الطلبات متاحة للأعضاء المشتركين فقط. راجع <a href="legal.html#rfq">قواعد طلبات الأسعار</a>.') + '''</p>
</main>'''

OL_JS = r'''
/* One list per page (tenders.html: KIND "t", rfqs.html: KIND "r"), merged from three sources, without duplicates:
     REAL.tenders       (data/real.js) this country's notices of the daily update: category "tender" (or none) → tenders, "rfq" → RFQs;
                        place = the البلدية (region_code), «على مستوى الدولة» when it is empty
     MIGTEND / MIGRFQ   (data/oldtend.js, data/oldrfq.js) the lists imported from the platform's earlier site, when there are any
     REAL.tenders_intl  (data/real.js) Gulf, Arab and international notices, under the market filter (gulf arab africa asia europe);
                        place = «دولية · <country> – <city>» (data/regions.js MIGREG.intl)
   An old RFQ with no municipality whose delivery place names another country (data/regions.js MIGREG.abroad: «ميناء العقبة، الأردن»)
   reads «دولية · <country>» too; the delivery place is a member's detail (tools/opps_split.mjs), so a visitor's list shows it as before.
   The status ALWAYS comes from the closing date and today's Qatar date (never from a stored text): open until the day before its
   closing date (a notice closing today counts as closed, as on the home page), «تنتهي قريباً» in its last 7 days. The default view
   lists the open notices; «المنتهية (الأرشيف)» / «المغلقة (الأرشيف)» lists the closed ones (also #archive).
   Members only (owner 2026-11-28): a visitor's data file holds the teaser of each item only (title, sector, place, dates, status:
   tools/opps_split.mjs); the issuing body, the value, the documents, the link and the details are filled in for a signed-in member
   of the right plan (data/opps.js: FULL). This page prints only what the data file holds; a visitor's click opens the registration
   page (MIGOPP.go), and the reference number is shown to members only. */
var KIND = "%KIND%", R = window.MIGREG, PAGE = 1, PER = 20, RG = "", MKF = "", EN = window.MIGLANG === "en";
var FEAT = KIND === "t" ? "tenders" : "rfq", can = window.MIGPLAN && MIGPLAN.can ? MIGPLAN.can(FEAT) : false;
/* the details of REAL.tenders / REAL.tenders_intl come with the "tenders" right (data/opps.js KF: rt, ri), the same plan as "rfq" */
/* (a platform with data/locked.js instead of data/opps.js: MIGLOCK.on = the details are in this page, MIGLOCK.open = the click rule) */
var FULL = !!(window.MIGLOCK ? MIGLOCK.on : window.MIGOPP && (MIGOPP.full(FEAT) || MIGOPP.full("tenders")));
var LKB = FULL ? "" : window.MIGLOCK ? MIGLOCK.mask() : '<span class="mig-lk">🔒 التفاصيل للأعضاء</span>';
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function fmt(n) { return Number(n).toLocaleString("en-US"); }
function rname(c) { return c && R ? R.name(c) : "غير محددة"; }
/* a text of the data in the visitor's language: the record's English (translate="no": already English), else the Arabic (the
   language engine translates it from the dictionary) */
function bi(ar, en) { return EN && en ? '<span translate="no">' + esc(en) + '</span>' : esc(ar || en || ""); }
var AR = /[\u0600-\u06FF]/, ISO = /^\d{4}-\d{2}-\d{2}$/;
/* a date as YYYY-MM-DD (an old row may hold DD/MM/YYYY), else "" */
function isoD(s) { s = String(s || "").trim(); if (ISO.test(s)) return s; var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); return m ? m[3] + "-" + (m[2].length < 2 ? "0" : "") + m[2] + "-" + (m[1].length < 2 ? "0" : "") + m[1] : ""; }
var today = window.MIGTODAY ? MIGTODAY() : new Date(Date.now() + 108e5).toISOString().slice(0, 10);
function ddays(d) { return Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 864e5); }
var MKN = { local: "السوق المحلي", gulf: "السوق الخليجي", arab: "الأسواق العربية", africa: "السوق الأفريقي", asia: "السوق الآسيوي", europe: "السوق الأوروبي" }, MKO = ["local", "gulf", "arab", "africa", "asia", "europe"];
function key(s) { return window.MIGOPPKEY ? MIGOPPKEY(s) : String(s || "").toLowerCase(); }

/* ---------- the merged list ---------- */
var D = [], SEEN = {};
function add(o) {
  var k1 = o.ref ? "r:" + key(o.ref) : "", k2 = "t:" + String(o.ti || "").replace(/\s+/g, " ").trim() + "|" + o.close;
  /* the same reference number, or the same title and closing date in ANOTHER list (several tenders of one buyer often share a
     generic title such as «توريد أدوية»: within one list only the reference tells them apart) */
  if ((k1 && SEEN[k1]) || (SEEN[k2] && SEEN[k2] !== o.k)) return;
  if (k1) SEEN[k1] = 1; if (!SEEN[k2]) SEEN[k2] = o.k;
  o.txt = [o.ref, o.ti, o.te, o.to, o.sec, o.sece, o.pl, o.ple, o.ent, o.ente, MKN[o.mk], o.kd ? KD[o.kd] : ""].join(" ").toLowerCase();
  D.push(o);
}
function real(t, i, intl) {
  var loc = !intl, mk = loc ? "local" : MKN[t.market] && t.market !== "local" ? t.market : "gulf";
  /* a notice abroad (data/regions.js MIGREG.intl: no Qatar municipality, a country that is not Qatar) shows «دولية · <country>» where a
     local notice shows its municipality (owner 2026-12-13 «بدل محلية اكتب دولية»), then its city */
  var ix = R && R.intl ? R.intl(t) : null;
  var pl = ix ? "دولية" + (ix.ar || ix.en ? " · " + (ix.ar || ix.en) : "") + (t.city ? " – " + t.city : "") : loc ? (t.region_code ? rname(t.region_code) : "على مستوى الدولة") + (t.city && t.city !== rname(t.region_code) ? " – " + t.city : "") : (t.city ? t.city + " – " : "") + (t.country_ar || "");
  var ple = ix ? "International" + (ix.en || ix.ar ? " · " + (ix.en || ix.ar) : "") + (t.city && !AR.test(t.city) ? " – " + t.city : "") : loc ? (t.city_en ? t.city_en : "") : (t.city && !AR.test(t.city) ? t.city + " – " : "") + (t.country_en || "");
  return { k: intl ? "ri" : "rt", x: t, ref: t.ref || "", ti: t.title_ar || t.title_en || "", te: String(t.title_en || (t.title_original && !AR.test(t.title_original) ? t.title_original : "")).replace(/\s*\(Arabic original:[\s\S]*$/, ""), to: t.title_original || "",
    ent: t.entity_ar || "", ente: t.entity_en || "", sec: t.sector_ar || "", sece: t.sector_en || "", rg: loc ? t.region_code || "" : "", mk: mk, pl: pl, ple: ple,
    pub: ISO.test(t.publish_date || "") ? t.publish_date : "", close: ISO.test(t.closing_date || "") ? t.closing_date : "",
    oid: intl ? "in" + (i + 1) : window.MIGOPPID ? MIGOPPID(i) : t.ref ? ("et" + t.ref).toLowerCase() : "", kd: KD[t.kind] ? t.kind : "" };
}
/* who issues the notice (tools/daily_media/merge.py «kind»: gov = a government body, semi-gov = a state-owned / government-linked company,
   pvt = a private buyer); the imported lists of the old site carry no issuer type */
var KD = { gov: "جهة حكومية", "semi-gov": "جهة شبه حكومية", pvt: "قطاع خاص" };
function catOf(t) { return t && t.category === "rfq" ? "r" : "t"; }
var RT = (window.REAL && REAL.tenders) || [], RIN = (window.REAL && REAL.tenders_intl) || [];
RT.forEach(function (t, i) { if (t && catOf(t) === KIND) add(real(t, i, false)); });
/* (data/lists.js MIGLIST.rfqs(), where it exists: the RFQs without glued CSV fragments and repeated titles) */
(KIND === "t" ? (window.MIGTEND || []) : window.MIGLIST && MIGLIST.rfqs ? MIGLIST.rfqs().map(function (a) { return a[0]; }) : (window.MIGRFQ || [])).forEach(function (x) {
  if (!x) return;
  if (KIND === "t") add({ k: "old", x: x, ref: x[0] || "", ti: x[3] || "", ent: x[4] || "", sec: x[6] || "", rg: x[10] || "", mk: "local", pl: x[10] ? rname(x[10]) : "على مستوى الدولة", pub: "", close: isoD(x[9]) });
  else { var ab = !x[7] && R && R.abroad ? R.abroad(x[4], Array.isArray(x[10]) ? x[10][1] : "") : null;  /* delivered abroad: «دولية · <country>» */
    add({ k: "old", x: x, ref: x[0] || "", ti: x[2] || "", sec: x[9] || "", rg: x[7] || "", mk: "local", pl: ab ? "دولية · " + ab.ar : x[7] ? rname(x[7]) : "على مستوى الدولة", ple: ab ? "International · " + (ab.en || ab.ar) : "", pub: isoD(x[1]), close: isoD(x[6]) }); }
});
RIN.forEach(function (t, i) { if (t && catOf(t) === KIND) add(real(t, i, true)); });

function stOf(o) {
  if (!o.close) return KIND === "t" && o.k === "old" && o.x[2] === "منتهية" ? "منتهية" : "الموعد غير منشور";
  /* the one rule (site.py MIGOPEN = functions/_lib/open.js): open only while the closing date is after today's Qatar date */
  var open = window.MIGOPEN ? MIGOPEN(o.close) : ddays(o.close) > 0, n = ddays(o.close);
  return KIND === "t" ? (!open ? "منتهية" : n <= 7 ? "تنتهي قريباً" : "سارية") : (!open ? "مغلق" : "مفتوح");
}
D.forEach(function (o) { o.st = stOf(o); });
function isOpen(s) { return s === "سارية" || s === "تنتهي قريباً" || s === "مفتوح"; }
function stc(s) { return s === "سارية" || s === "مفتوح" ? "ok" : s === "تنتهي قريباً" ? "soon" : "end"; }
function mkName(m) { return MKN[m] || ""; }

/* ---------- counters, filters ---------- */
var NOPEN = D.filter(function (o) { return isOpen(o.st); }).length;
(function () {
  var secs = {}; D.forEach(function (o) { if (o.sec) secs[o.sec] = (secs[o.sec] || 0) + 1; });
  $("#olSec").innerHTML += Object.keys(secs).sort(function (a, b) { return secs[b] - secs[a]; }).map(function (s) { return '<option value="' + esc(s) + '">' + esc(s) + "</option>"; }).join("");
  var mks = {}; D.forEach(function (o) { mks[o.mk] = (mks[o.mk] || 0) + 1; });
  $("#olM").innerHTML += MKO.filter(function (m) { return mks[m]; }).map(function (m) { return '<option value="' + m + '">' + mkName(m) + " · " + fmt(mks[m]) + "</option>"; }).join("");
  if (KIND === "t") {
    var soon = D.filter(function (o) { return o.st === "تنتهي قريباً"; }).length, au = {};
    D.forEach(function (o) { if (o.ent) au[o.ent] = 1; });
    $("#olK").innerHTML = '<div class="k"><b>' + fmt(D.length) + '</b><small>مناقصة منشورة</small></div><div class="k"><b>' + fmt(NOPEN) + '</b><small>مناقصة مفتوحة</small></div><div class="k"><b>' + fmt(soon) + '</b><small>تنتهي قريباً</small></div>' + (Object.keys(au).length ? '<div class="k"><b>' + fmt(Object.keys(au).length) + '</b><small>جهة طارحة</small></div>' : '<div class="k"><b>' + fmt(Object.keys(secs).length) + '</b><small>نشاطاً صناعياً</small></div>');
  } else {
    var m30 = D.filter(function (o) { return o.pub && -ddays(o.pub) <= 30; }).length, yr = D.filter(function (o) { return o.pub && o.pub.slice(0, 4) === today.slice(0, 4); }).length;
    $("#olK").innerHTML = '<div class="k"><b>' + fmt(D.length) + '</b><small>طلب عرض سعر منشور</small></div><div class="k"><b>' + fmt(NOPEN) + '</b><small>طلب مفتوح الآن</small></div><div class="k"><b>' + fmt(m30) + '</b><small>نُشر خلال آخر 30 يوماً</small></div><div class="k"><b>' + fmt(yr) + '</b><small>طلب هذا العام</small></div>';
  }
  /* nothing open: the archive is shown at once, with the notice that it is for reference only */
  if (!NOPEN && D.length) { $("#olS").value = "all"; $("#olClosed").hidden = false; }
})();
function keep(o, noRg) {
  var s = $("#olS").value, sec = $("#olSec").value, per = $("#olPer").value, q = $("#olQ").value.trim().toLowerCase();
  if (!noRg && RG && (o.mk !== "local" || (o.rg || "-") !== RG)) return false;
  if (MKF && o.mk !== MKF) return false;
  if (s === "open") { if (!isOpen(o.st)) return false; } else if (s && s !== "all" && o.st !== s) return false;
  if (sec && o.sec !== sec) return false;
  if (per && (!o.pub || -ddays(o.pub) > +per)) return false;
  return !q || o.txt.indexOf(q) > -1;
}
/* «الأحدث»: by publish date; a notice of an official dashboard that publishes no date (null) is a current one, listed first in the
   order of the data; the old site's tenders have no publish date and come last. «أقرب موعد»: the open ones by closing date. */
function nk(o) { return o.pub || (o.k === "old" ? "" : "9999"); }
function list() {
  var l = D.filter(function (o) { return keep(o, false); }), o = $("#olO").value;
  l = l.map(function (x, i) { return [x, i]; });
  if (o === "dl") l.sort(function (a, b) { var da = a[0].close && isOpen(a[0].st) ? a[0].close : "9999", db = b[0].close && isOpen(b[0].st) ? b[0].close : "9999"; return da < db ? -1 : da > db ? 1 : a[1] - b[1]; });
  else l.sort(function (a, b) { var da = nk(a[0]), db = nk(b[0]); return da > db ? -1 : da < db ? 1 : a[1] - b[1]; });
  return l.map(function (a) { return a[0]; });
}
function chips() {
  var cnt = {}, all = 0, loc = 0; D.forEach(function (o) { if (!keep(o, true)) return; all++; if (o.mk !== "local") return; loc++; var k = o.rg || "-"; cnt[k] = (cnt[k] || 0) + 1; });
  var codes = R ? R.list.map(function (r) { return r[0]; }) : [];
  $("#olRg").hidden = MKF && MKF !== "local";
  $("#olRg").innerHTML = '<button type="button" data-rg=""' + (RG ? "" : ' class="on"') + '>الكل<small>' + fmt(all) + '</small></button>' + codes.map(function (c) { return '<button type="button" data-rg="' + c + '"' + (RG === c ? ' class="on"' : "") + '>' + rname(c) + '<small>' + fmt(cnt[c] || 0) + '</small></button>'; }).join("") + '<button type="button" data-rg="-"' + (RG === "-" ? ' class="on"' : "") + '>على مستوى الدولة<small>' + fmt(cnt["-"] || 0) + '</small></button>';
}
function card(o, i) {
  var m = (o.ent ? '<span>🏛️ ' + bi(o.ent, o.ente) + '</span>' : '') + (o.kd ? '<span class="kd kd-' + o.kd + '">' + KD[o.kd] + '</span>' : '') + '<span>📍 ' + bi(o.pl, o.ple) + '</span>' + (o.mk !== "local" ? '<span>🌍 ' + mkName(o.mk) + '</span>' : '') + (o.sec ? '<span>🏷️ ' + bi(o.sec, o.sece) + '</span>' : '') + (o.pub ? '<span>📅 ' + o.pub + '</span>' : '') + (FULL && o.ref ? '<span># <bdi dir="ltr">' + esc(o.ref) + '</bdi></span>' : '');
  return '<button type="button" class="ol-it" data-i="' + i + '"><h3>' + bi(o.ti, o.te) + '</h3><span class="m">' + m + '</span><span class="s"><span class="st2 ' + stc(o.st) + '">' + esc(o.st) + '</span>' + (o.close ? '<small class="muted">⏳ ' + o.close + '</small>' : '') + LKB + '</span></button>';
}
function render() {
  chips();
  var l = list(), pages = Math.max(1, Math.ceil(l.length / PER)); if (PAGE > pages) PAGE = pages;
  $("#olC").textContent = fmt(l.length) + (KIND === "t" ? " مناقصة مطابقة" : " طلباً مطابقاً") + (RG ? " · " + (RG === "-" ? "على مستوى الدولة" : rname(RG)) : "") + (MKF ? " · " + mkName(MKF) : "");
  var part = l.slice((PAGE - 1) * PER, PAGE * PER);
  $("#olL").innerHTML = part.length ? part.map(function (o) { return card(o, D.indexOf(o)); }).join("") : '<div class="card2" style="text-align:center">' + ($("#olS").value === "open" && !NOPEN ? "لا توجد حالياً طلبات مفتوحة. اختر «الأرشيف» لتطّلع على المنتهية." : "لا توجد نتائج بهذه الفلاتر.") + '</div>';
  var pg = [], a = Math.max(1, PAGE - 3), b = Math.min(pages, a + 6); for (var p = a; p <= b; p++) pg.push(p);
  $("#olP").innerHTML = (PAGE > 1 ? '<button type="button" data-p="' + (PAGE - 1) + '">‹</button>' : '') + pg.map(function (p) { return '<button type="button" data-p="' + p + '"' + (p === PAGE ? ' class="on"' : '') + '>' + fmt(p) + '</button>'; }).join("") + (PAGE < pages ? '<button type="button" data-p="' + (PAGE + 1) + '">›</button>' : '');
}

/* ---------- one notice (members: MIGOPP.go lets them through; a visitor goes to the registration page) ---------- */
function open1(o, e) {
  if (window.MIGLOCK) { if (!MIGLOCK.open(FEAT, e)) return; }
  else if (window.MIGOPP && !MIGOPP.go(FEAT, (KIND === "t" ? "تفاصيل المناقصة: " : "تفاصيل الطلب: ") + o.ti)) return;
  detail(o);
}
/* an old request's details, delivery place and quantity in the visitor's language: column 10 of data/oldrfq.js holds their English when
   the import had it (members only, like columns 3-5: tools/opps_split.mjs); translate="no" keeps the engine away from English text */
function RV(x, c) { var e = EN && Array.isArray(x[10]) ? x[10][{ 3: 0, 4: 1, 5: 2 }[c]] : ""; return e || x[c] || ""; }
function RX(c) { return EN ? ' translate="no"' : ""; }
function dlRow(dt, dd) { return dd ? "<dt>" + dt + "</dt><dd>" + dd + "</dd>" : ""; }
function detail(o) {
  var x = o.x, ov = document.createElement("div"); ov.className = "pdov";
  var lock = '<div class="lock">🔒 ' + (KIND === "t" ? "متابعة المناقصة وتنبيهات المواعيد ومطابقة المنتجات" : "بيانات التواصل مع صاحب الطلب وتقديم العرض") + ' متاحة للأعضاء المشتركين. <a href="register.html#plans" style="font-weight:800;color:var(--green)">اشترك الآن ←</a></div>';
  var closedBox = '<div class="lock" style="background:#F1F5F9;border-color:#E2E8F0">⏹ ' + (KIND === "t" ? "انتهى الموعد النهائي لهذه المناقصة." : "انتهى الموعد النهائي لهذا الطلب، ولم يعد يستقبل عروضاً.") + '</div>';
  var act = !isOpen(o.st) && o.close ? closedBox : can ? (KIND === "t" ? '<a class="btn btn-green" href="dashboard.html#tenders" style="align-self:flex-start">متابعة من لوحة المصنع</a>' : '<a class="btn btn-green" href="dashboard.html#rfq" style="align-self:flex-start">📝 قدّم عرض سعر</a>') : lock;
  var head = '<h2 style="margin:0;font-size:1.15rem;line-height:1.7">' + bi(o.ti, o.te) + '</h2><span class="st2 ' + stc(o.st) + '" style="align-self:flex-start">' + esc(o.st) + '</span>', body;
  if (o.k !== "old") {
    var v = x.estimated_value != null ? x.estimated_value : x.estimated_value_aed != null ? x.estimated_value_aed : x.estimated_value_sar, cur = x.currency || (o.mk === "local" ? "QAR" : "");
    var link = /^https:\/\//.test(x.detail_url || "") ? x.detail_url : /^https:\/\//.test(x.source_url || "") ? x.source_url : "";
    if (link && window.MIGOWN && MIGOWN(link)) link = "";
    body = head + '<dl>' + dlRow(KIND === "t" ? "رقم المنافسة" : "رقم الطلب", o.ref ? '<bdi dir="ltr" class="num">' + esc(o.ref) + '</bdi>' : "") + dlRow("نوع الطرح", x.procurement_type ? '<span translate="no">' + esc(x.procurement_type) + '</span>' : "") +
      dlRow("الجهة", o.ent ? bi(o.ent, o.ente) : "") + dlRow("نوع الجهة", o.kd ? KD[o.kd] : "") + dlRow("السوق", mkName(o.mk)) + dlRow(o.mk === "local" ? "البلدية" : "البلد", bi(o.pl, o.ple)) + dlRow("النشاط", o.sec ? bi(o.sec, o.sece) : "") +
      dlRow("تاريخ النشر", o.pub) + dlRow("آخر موعد", o.close || "—") + dlRow("القيمة التقديرية", v ? '<bdi dir="ltr">' + fmt(v) + (cur ? " " + esc(cur) : "") + '</bdi>' : "") +
      dlRow("المصدر", x.source_name ? '<span translate="no">' + esc(x.source_name) + '</span>' : "") + '</dl>' + (o.to && o.to !== o.ti && o.to !== o.te ? '<p class="muted" translate="no" dir="auto" style="margin:0;font-size:.86rem">' + esc(o.to) + '</p>' : '') + act +
      (link ? '<a class="btn btn-line btn-sm" href="' + esc(link) + '" target="_blank" rel="noopener" style="align-self:flex-start">' + (KIND === "t" ? "إعلان المناقصة الرسمي ↗" : "إعلان الطلب الرسمي ↗") + '</a>' : '') +
      (o.oid && FULL ? '<a class="btn btn-line btn-sm" href="opportunity.html#' + esc(o.oid) + '" style="align-self:flex-start">صفحة الفرصة على المنصة</a>' : '') +
      '<small class="muted">المرجع لشروط الطرح ومواعيده هو الجهة المالكة وبوابتها الرسمية.</small>';
  } else if (KIND === "t") {
    body = head + '<dl><dt>رقم المنافسة</dt><dd class="num">' + esc(x[0]) + '</dd><dt>النوع</dt><dd>' + esc(x[1]) + '</dd><dt>الجهة</dt><dd>' + esc(x[4]) + '</dd><dt>العنوان</dt><dd>' + esc(x[5] || "—") + '</dd><dt>البلدية</dt><dd>' + rname(x[10]) + '</dd><dt>النشاط</dt><dd>' + esc(x[6] || "—") + '</dd><dt>رسوم وثائق المناقصة</dt><dd>' + (x[7] ? fmt(+x[7]) + " ريال قطري" : "—") + '</dd><dt>ضمان العطاء الابتدائي</dt><dd>' + (x[8] ? esc(x[8]) + (/^[0-9.]+$/.test(x[8]) ? "%" : "") : "—") + '</dd><dt>آخر موعد للعطاءات</dt><dd>' + (x[9] || "—") + '</dd></dl>' + act + (/^https?:/.test(x[11] || "") && !(window.MIGOWN && MIGOWN(x[11])) ? '<a class="btn btn-line btn-sm" href="' + esc(x[11]) + '" target="_blank" rel="noopener" style="align-self:flex-start">بوابة الشراء الرسمية للجهة ↗</a>' : '') + '<small class="muted">المرجع لشروط المنافسة ومواعيدها هو الجهة المالكة وبوابة الشراء الرسمية التابعة لها.</small>';
  } else {
    body = head + '<dl><dt>رقم الطلب</dt><dd class="num">' + esc(x[0]) + '</dd><dt>تاريخ النشر</dt><dd>' + (x[1] || "—") + '</dd><dt>مكان التسليم</dt><dd' + RX(4) + '>' + esc(RV(x, 4) || rname(x[7])) + '</dd><dt>الكمية</dt><dd' + RX(5) + '>' + esc(RV(x, 5) || "—") + '</dd><dt>الموعد النهائي</dt><dd>' + esc(x[6] || "—") + '</dd></dl>' + (RV(x, 3) ? '<p' + RX(3) + ' style="margin:0;font-size:.9rem;line-height:1.9;max-height:220px;overflow:auto;background:var(--sunken, #F8FAFC);padding:10px;border-radius:10px">' + esc(RV(x, 3)) + (String(x[3] || "").length >= 600 ? "…" : "") + '</p>' : '') + act;
  }
  if (!FULL && window.MIGOPP) body += MIGOPP.box(FEAT);
  ov.innerHTML = '<div class="box oldv" role="dialog" aria-modal="true" style="position:relative;max-width:640px;max-height:90vh;overflow:auto"><button class="x" type="button" aria-label="إغلاق">✕</button><div class="bd" style="padding:22px;display:flex;flex-direction:column;gap:12px">' + body + '</div></div>';
  document.body.appendChild(ov); ov.addEventListener("click", function (ev) { if (ev.target === ov || ev.target.closest(".x")) ov.remove(); });
}

/* ---------- events ---------- */
$("#olL").addEventListener("click", function (e) { var b = e.target.closest("[data-i]"); if (b) open1(D[+b.dataset.i], e); });
if (window.MIGLOCK && MIGLOCK.note) $("#olC").insertAdjacentHTML("beforebegin", MIGLOCK.note(FEAT));
$("#olP").addEventListener("click", function (e) { var b = e.target.closest("[data-p]"); if (!b) return; PAGE = +b.dataset.p; render(); window.scrollTo({ top: $("#olK").getBoundingClientRect().bottom + window.scrollY - 90, behavior: "smooth" }); });
$("#olRg").addEventListener("click", function (e) { var b = e.target.closest("[data-rg]"); if (!b) return; RG = b.dataset.rg; PAGE = 1; if (RG && MKF && MKF !== "local") { MKF = ""; $("#olM").value = ""; } history.replaceState(null, "", RG && RG !== "-" ? "#" + RG : location.pathname); render(); });
$("#olM").addEventListener("change", function () { MKF = $("#olM").value; if (MKF && MKF !== "local") RG = ""; PAGE = 1; render(); });
$("#olQ").addEventListener("input", function () { PAGE = 1; render(); });
["#olS", "#olSec", "#olPer", "#olO"].forEach(function (i) { $(i).addEventListener("change", function () { PAGE = 1; render(); }); });
var h = location.hash.slice(1), hx = null;
if (/^archive$/i.test(h)) $("#olS").value = KIND === "t" ? "منتهية" : "مغلق";
else if (h && R && R.list.some(function (r) { return r[0] === h; })) RG = h;
/* #no-<number>: one tender / request opens (dashboard links; the old site's /tenders/<slug>/ URLs land here) */
else if (/^no-/i.test(h)) { var hk = key(h.slice(3)); hx = D.filter(function (o) { return key(o.ref) === hk; })[0];
  /* a removed duplicate tender (data/oldtend.js MIGTEND_ALIAS): its #no-<ref> opens the copy that was kept */
  if (!hx && KIND === "t" && window.MIGTEND_ALIAS && MIGTEND_ALIAS[hk]) { hk = key(MIGTEND_ALIAS[hk]); hx = D.filter(function (o) { return key(o.ref) === hk; })[0]; }
  if (hx) { $("#olS").value = "all"; setTimeout(function () { open1(hx); }, 300); } }
document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var o = document.querySelector(".pdov"); if (o) o.remove(); } });
render();
'''
PAGES['tenders'] = ('المناقصات الحكومية – صنع في قطر', 'rfq', OL_CSS, _ol_body('t'), OL_JS.replace('%KIND%', 't'))
HEROS['tenders'] = ('m1.jpg', '<a href="dashboard.html#tenders">طلبات الأسعار</a> › المناقصات الحكومية', 'المناقصات الحكومية', 'المناقصات الحكومية وشبه الحكومية المنشورة على المنصة من المصادر الرسمية المفتوحة: منصة المناقصات والمزايدات الحكومية «مناقصات» (وزارة المالية)، ومواقع الجهات والشركات الحكومية وشبه الحكومية؛ مقسّمة على البلديات الثماني، مع النشاط والمواعيد، إلى جانب مناقصات الأسواق الخليجية والعربية والدولية من مصادرها الرسمية.', '<a class="btn btn-gold" href="register.html#plans">🔔 فعّل تنبيهات المناقصات</a><a class="btn btn-line" style="background:#fff" href="agencies.html">الجهات الحكومية</a>')
PAGES['rfqs'] = ('طلبات عروض الأسعار – صنع في قطر', 'rfq', OL_CSS, _ol_body('r'), OL_JS.replace('%KIND%', 'r'))
HEROS['rfqs'] = ('m3.jpg', '<a href="dashboard.html#rfq">طلبات الأسعار</a> › طلبات عروض الأسعار', 'طلبات عروض الأسعار (RFQs)', 'طلبات الشراء الفعلية التي وصلت إلى المنصة من الشركات والمقاولين والجهات، مقسّمة حسب بلدية التسليم، إلى جانب طلبات عروض الأسعار المنشورة في الأسواق الخليجية والدولية من مصادرها الرسمية.', '<a class="btn btn-gold" href="register.html#plans">📝 اشترك لتقديم العروض</a><a class="btn btn-line" style="background:#fff" href="contact.html#rfq-form">أرسل طلبك</a>')
