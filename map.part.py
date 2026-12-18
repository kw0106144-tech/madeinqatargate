# Opportunities map: map.html — every opportunity per city on the 3D map + compact charts + informative tables
PAGES['map'] = ('خريطة الفرص والمناقصات في قطر – صنع في قطر', 'cities', COMMON_CSS + '''
.mk2 { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
.mk2 div { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 10px 12px; border-top: 3px solid var(--green); }
.mk2 b { display: block; font-size: 1.35rem; font-weight: 900; color: var(--green); font-variant-numeric: tabular-nums; }
.mk2 span { font-size: .74rem; color: var(--muted); font-weight: 700; }
.ch3 { display: grid; grid-template-columns: 1.2fr 1fr 1fr; gap: 12px; }
.cc { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.cc h3 { font-size: .88rem; font-weight: 800; } .cc h3 small { font-weight: 600; color: var(--muted); font-size: .7rem; }
.hb3 { display: grid; grid-template-columns: 96px 1fr 28px; gap: 6px; align-items: center; font-size: .74rem; }
.hb3 .t { height: 8px; background: var(--sunken); border-radius: 4px; overflow: hidden; } .hb3 .t i { display: block; height: 100%; border-radius: 4px; background: linear-gradient(270deg, var(--green), #D4587C); }
.hb3 button { all: unset; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .hb3 button:hover { color: var(--green); }
.stk { display: flex; height: 14px; border-radius: 7px; overflow: hidden; background: var(--sunken); }
.stk i { display: block; height: 100%; }
.lg3 { display: flex; flex-direction: column; gap: 4px; font-size: .74rem; }
.lg3 span { display: flex; align-items: center; gap: 6px; } .lg3 i { width: 9px; height: 9px; border-radius: 2px; } .lg3 b { margin-inline-start: auto; }
.natw { background: var(--surface); border: 1px dashed var(--green); border-radius: 14px; padding: 10px 14px; display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; }
.natw h3 { font-size: .9rem; font-weight: 800; margin: 0; } .natw h3 small { display: block; font-weight: 600; color: var(--muted); font-size: .72rem; }
.natw a { display: inline-flex; gap: 6px; align-items: baseline; color: var(--fg); font-size: .8rem; font-weight: 700; } .natw a b { color: var(--green); font-size: 1.15rem; font-weight: 900; }
.tb-tools { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.tb-tools input, .tb-tools select { font: inherit; font-size: .85rem; border: 1px solid var(--line); border-radius: 10px; padding: 6px 10px; background: var(--surface); color: var(--fg); }
.tb-tools input { flex: 1 1 200px; }
.tw4 { overflow: auto; max-height: 560px; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); }
.tw4 table { width: 100%; min-width: 900px; border-collapse: separate; border-spacing: 0; font-size: .82rem; }
.tw4 th, .tw4 td { padding: 8px 10px; border-bottom: 1px solid var(--line); text-align: start; white-space: nowrap; }
.tw4 thead th { position: sticky; top: 0; background: var(--sunken); font-size: .74rem; color: var(--muted); cursor: pointer; z-index: 1; user-select: none; }
.tw4 thead th.on { color: var(--green); }
.tw4 tbody tr { cursor: pointer; } .tw4 tbody tr:hover td, .tw4 tbody tr.sel td { background: var(--green-soft); }
.tw4 td.n { font-variant-numeric: tabular-nums; font-weight: 800; }
.tw4 .z { color: var(--muted); font-weight: 600; }
.tw4 .mini { display: inline-block; height: 6px; border-radius: 3px; background: var(--gold); vertical-align: middle; margin-inline-start: 6px; }
.cdet { background: var(--surface); border: 1px solid var(--green); border-radius: 16px; padding: 14px 16px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.cdet > h3 { grid-column: 1 / -1; font-size: 1.05rem; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.cdet > h3 a { font-size: .8rem; font-weight: 700; }
.cdet section { min-width: 0; } .cdet section h4 { font-size: .8rem; color: var(--muted); margin-bottom: 6px; }
.cdet ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; max-height: 220px; overflow: auto; }
.cdet li { font-size: .78rem; line-height: 1.5; background: var(--sunken); border-radius: 8px; padding: 5px 8px; }
.cdet li a { color: var(--fg); } .cdet li a:hover { color: var(--green); } .cdet li small { display: block; color: var(--muted); font-size: .7rem; }
@media (max-width: 1000px) { .mk2 { grid-template-columns: repeat(3, 1fr); } .ch3 { grid-template-columns: 1fr; } .cdet { grid-template-columns: 1fr 1fr; } }
@media (max-width: 560px) { .mk2, .cdet { grid-template-columns: 1fr 1fr; } }
''', '''
%HERO%
<script src="data/oldrfq.js"></script>
<main class="wrap pbody2" id="top">
  <div class="mk2" id="mk2"></div>
  <div id="natW"></div>
  <div id="mapX"></div>
  <div class="ch3">
    <div class="cc"><h3>أعلى المدن والمناطق فرصاً <small>· اضغط على أي موقع</small></h3><div id="chTop" style="display:flex;flex-direction:column;gap:5px"></div></div>
    <div class="cc"><h3>الفرص حسب البلدية</h3><div id="chReg" style="display:flex;flex-direction:column;gap:5px"></div></div>
    <div class="cc"><h3>تركيبة الفرص</h3><div class="stk" id="chMix"></div><div class="lg3" id="chMixL"></div><h3 style="margin-top:6px">أبرز القطاعات المطلوبة</h3><div class="stk" id="chSec"></div><div class="lg3" id="chSecL"></div></div>
  </div>
  <div id="cdetW"></div>
  <div class="card2">
    <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h2>📋 جدول الفرص حسب المدينة والمنطقة</h2><div class="tb-tools"><input type="search" id="tq" placeholder="ابحث عن مدينة أو منطقة…" aria-label="بحث"><select id="treg" aria-label="البلدية"></select><span class="chip chip-gray" id="tcnt"></span></div></div>
    <div class="tw4"><table><thead><tr><th data-k="name">المدينة / المنطقة</th><th data-k="reg">البلدية</th><th data-k="open" class="on">مناقصات مفتوحة ▼</th><th data-k="tend">كل المناقصات</th><th data-k="rfq">طلبات أسعار</th><th data-k="proj">مشاريع</th><th data-k="val">قيمة المشاريع</th><th data-k="fac">مصانع</th><th data-k="zon">مناطق صناعية وحرة</th><th data-k="total">الإجمالي</th><th>أبرز القطاعات</th></tr></thead><tbody id="tb"></tbody></table></div>
  </div>
  <span class="note2">يُجمع الجدول من المناقصات المنشورة (بمصادرها الرسمية)، وطلبات عروض الأسعار، والمشاريع، والمصانع المسجّلة، والمناطق الصناعية والحرة والموانئ في البلديات الثماني. مواقع المدن والمناطق على الخريطة تقريبية.</span>
</main>
''', r'''
/* Qatar cities and industrial / free zones (approximate coordinates from public sources: zone operators, OpenStreetMap, Wikipedia).
   name: [lon, lat, municipality code, aliases matched inside any city/address text]. Specific areas first, municipality cities last. */
var GEO = {
  "مدينة رأس لفان الصناعية": [51.533, 25.898, "KHO", ["رأس لفان", "راس لفان", "Ras Laffan"]],
  "مدينة مسيعيد الصناعية": [51.556, 24.923, "WAK", ["مسيعيد", "Mesaieed"]],
  "ميناء حمد وأم الحول": [51.590, 25.022, "WAK", ["ميناء حمد", "Hamad Port", "أم الحول", "Umm Alhoul"]],
  "رأس بوفنطاس": [51.566, 25.182, "WAK", ["بوفنطاس", "Bufontas"]],
  "بركة العوامر": [51.452, 25.076, "WAK", ["بركة العوامر", "Birkat Al Awamer"]],
  "الوكير وبوصلبة": [51.544, 25.150, "WAK", ["الوكير", "Wukair", "بوصلبة", "Bu Sulba"]],
  "أبا الصليل": [51.416, 25.129, "WAK", ["أبا الصليل", "Aba Saleel"]],
  "جري السمر وأم شهرين وبو فسيلة": [51.357, 25.396, "USL", ["جري السمر", "Jery Al Samur", "أم شهرين", "Umm Shaharaine", "بو فسيلة", "Bu Fesseela"]],
  "المنطقة الصناعية الجديدة": [51.408, 25.155, "RAY", ["المنطقة الصناعية الجديدة", "New Industrial Area"]],
  "لوسيل": [51.520, 25.423, "DAA", ["لوسيل", "Lusail"]],
  "دخان": [50.788, 25.419, "SHH", ["دخان", "Dukhan"]],
  "أم باب": [50.801, 25.209, "SHH", ["أم باب", "Umm Bab"]],
  "أم الحوايا": [51.400, 25.600, "KHO", ["أم الحوايا", "Umm Al Hawaya"]],
  "الدوحة": [51.531, 25.286, "DOH", ["الدوحة", "Doha"]],
  "الريان": [51.424, 25.292, "RAY", ["الريان", "Rayyan"]],
  "الوكرة": [51.604, 25.172, "WAK", ["الوكرة", "Wakrah"]],
  "الخور والذخيرة": [51.497, 25.684, "KHO", ["الخور", "Al Khor", "الذخيرة"]],
  "الشمال": [51.207, 26.130, "SHA", ["الشمال", "Shamal"]],
  "أم صلال": [51.404, 25.470, "USL", ["أم صلال", "Umm Salal"]],
  "الضعاين": [51.459, 25.578, "DAA", ["الضعاين", "Daayen"]],
  "الشحانية": [51.205, 25.371, "SHH", ["الشحانية", "Shahaniya"]]
};
var R = MIGREG, C = {}, OK = {}; R.list.forEach(function (r) { OK[r[0]] = 1; });
/* when the record carries a municipality code, only aliases inside that municipality are matched (e.g. "مسيعيد، الوكرة" + WAK → مدينة مسيعيد الصناعية) */
function norm(c, reg) { c = String(c || ""); var keys = Object.keys(GEO); for (var i = 0; i < keys.length; i++) { if (reg && GEO[keys[i]][2] !== reg) continue; var a = GEO[keys[i]][3]; for (var j = 0; j < a.length; j++) if (c.indexOf(a[j]) > -1) return keys[i]; } return c.replace(/^(منطقة|مدينة|بلدية)\s+/, "").replace(/\s*[-–،,(].*$/, "").trim(); }
function city(name, reg) { if (reg && !OK[reg]) return null; var n = norm(name, reg), g = GEO[n]; if (g && reg && g[2] !== reg) g = null; if (!g) { var rg0 = reg || R.of(n); if (!OK[rg0]) return null; n = R.name(rg0); g = GEO[n]; } if (!g) return null; var k = n; if (!C[k]) { C[k] = { name: k, reg: g[2], open: 0, tend: 0, rfq: 0, proj: 0, val: 0, fac: 0, zon: 0, sec: {}, L: { t: [], p: [], f: [], z: [] }, lon: g[0], lat: g[1] }; } return C[k]; }
var now = new Date((window.MIGTODAY ? MIGTODAY() : new Date(Date.now() + 108e5).toISOString().slice(0, 10)) + "T00:00:00");  /* Qatar date */
var NAT = { tend: 0, open: 0, rfq: 0, proj: 0, fac: 0 };  /* no governorate / city in the source: «على مستوى الدولة» */
(window.REAL && REAL.tenders || []).forEach(function (t, i) { var c = city(t.city, t.region_code); if (!c) { NAT.tend++; if (window.MIGOPEN ? MIGOPEN(t.closing_date) : !!t.closing_date && new Date(t.closing_date + "T00:00:00") > now) NAT.open++; if (t.category === "rfq" || t.kind === "pvt") NAT.rfq++; return; } var open = window.MIGOPEN ? MIGOPEN(t.closing_date) : !!t.closing_date && new Date(t.closing_date + "T00:00:00") > now;  /* a tender that closes today is closed (site.py MIGOPEN) */ c.tend++; if (open) c.open++; if (t.kind === "pvt") c.rfq++; c.sec[t.sector_ar] = (c.sec[t.sector_ar] || 0) + 1; c.L.t.push([window.MIGOPPID ? MIGOPPID(i) : t.ref ? "ET" + t.ref : "MD" + (i + 1), t.title_ar, t.entity_ar || "🔒 للأعضاء", open ? "مفتوحة حتى " + t.closing_date : "مغلقة"]); });
(window.MIGRFQ || []).forEach(function (r) { if (Array.isArray(r)) r = { id: r[0], date: r[1], title: r[2], city: r[4], region: r[7], sector: r[9] }; var c = city(r.city, r.region); if (!c) { NAT.rfq++; return; } c.rfq++; c.sec[r.sector || "أخرى"] = (c.sec[r.sector || "أخرى"] || 0) + 1; c.L.t.push([r.id, r.title, r.buyer || "طلب عرض سعر", r.date || "", "rfqs.html"]); });
(window.MIG && MIG.PROJECTS || []).forEach(function (p) { var c = city(p[3], R.of(p[2])); if (!c) { NAT.proj++; return; } c.proj++; c.val += p[6] || 0; c.L.p.push([p[0], p[1], p[4], p[6]]); });
(window.MIGFAC || []).forEach(function (f) { var c = city(f.city, f.region_code); if (!c) { NAT.fac++; return; } c.fac++; c.L.f.push([f.name_ar, f.sector_ar]); });
(window.MIGZONES || []).forEach(function (z) { var c = city(z.city, z.region_code); if (!c) return; c.zon++; c.L.z.push([z.name_ar, z.status_ar || ""]); });
var CITIES = Object.keys(C).map(function (k) { var c = C[k]; c.total = c.tend + c.rfq + c.proj; return c; });
function fmtV(m) { return m ? (m >= 1000 ? (m / 1000).toFixed(1) + " مليار" : Math.round(m) + " مليون") : "—"; }
var T = CITIES.reduce(function (a, c) { a.open += c.open; a.tend += c.tend; a.rfq += c.rfq; a.proj += c.proj; a.val += c.val; a.fac += c.fac; return a; }, { open: 0, tend: 0, rfq: 0, proj: 0, val: 0, fac: 0 });
$("#mk2").innerHTML = [[CITIES.filter(function (c) { return c.total > 0; }).length, "مدينة ومنطقة عليها فرص"], [T.open, "مناقصة مفتوحة الآن"], [T.tend, "مناقصة منشورة"], [T.proj, "مشروع قائم"], (window.MIGOPP && !MIGOPP.full("projects") ? ["🔒", "قيمة المشاريع للأعضاء"] : [fmtV(T.val), "ريال قطري قيمة المشاريع"]), [T.fac, "مصنع من مصادر عامة"]].map(function (k) { return '<div><b class="num">' + k[0] + '</b><span>' + k[1] + '</span></div>'; }).join("");
$("#natW").innerHTML = NAT.tend + NAT.rfq + NAT.proj + NAT.fac ? '<div class="natw"><h3>🇶🇦 على مستوى الدولة<small>بلا بلدية أو مدينة محددة في مصدرها، فلا تظهر على الخريطة</small></h3>' + [[NAT.open, "مناقصة مفتوحة الآن", "tenders.html"], [NAT.tend, "مناقصة منشورة", "tenders.html"], [NAT.rfq, "طلب عرض سعر", "rfqs.html"], [NAT.proj, "مشروع", "projects.html"], [NAT.fac, "مصنع من مصادر عامة", "factories.html"]].filter(function (k) { return k[0] > 0; }).map(function (k) { return '<a href="' + k[2] + '"><b class="num">' + k[0] + '</b><span>' + k[1] + '</span></a>'; }).join("") + '</div>' : "";
/* charts */
var top = CITIES.slice().sort(function (a, b) { return b.total - a.total; }).slice(0, 10), tm = Math.max(1, top[0] ? top[0].total : 1);
$("#chTop").innerHTML = top.map(function (c) { return '<div class="hb3"><button type="button" data-c="' + c.name + '">' + c.name + '</button><span class="t"><i style="width:' + (c.total / tm * 100) + '%"></i></span><b class="num">' + c.total + '</b></div>'; }).join("");
var byR = R.list.map(function (r) { return [r, CITIES.filter(function (c) { return c.reg === r[0]; }).reduce(function (a, c) { return a + c.total; }, 0)]; }).sort(function (a, b) { return b[1] - a[1]; }), rm = Math.max(1, byR[0][1]);
$("#chReg").innerHTML = byR.map(function (x) { return '<div class="hb3"><a href="region.html#' + x[0][0] + '" style="color:inherit">' + x[0][1] + '</a><span class="t"><i style="width:' + (x[1] / rm * 100) + '%"></i></span><b class="num">' + x[1] + '</b></div>'; }).join("");
function stack(el, lg, parts) { var t = parts.reduce(function (a, p) { return a + p[1]; }, 0) || 1; $(el).innerHTML = parts.map(function (p) { return '<i style="width:' + (p[1] / t * 100) + '%;background:' + p[2] + '" title="' + p[0] + '"></i>'; }).join(""); $(lg).innerHTML = parts.map(function (p) { return '<span><i style="background:' + p[2] + '"></i>' + p[0] + '<b class="num">' + p[1] + '</b></span>'; }).join(""); }
stack("#chMix", "#chMixL", [["مناقصات مفتوحة", T.open, "#8A1538"], ["مناقصات مغلقة", T.tend - T.open, "#9FCBB0"], ["طلبات أسعار", T.rfq, "#9C6F24"], ["مشاريع", T.proj, "#1F4E6B"]]);
var SEC = {}; CITIES.forEach(function (c) { Object.keys(c.sec).forEach(function (k) { SEC[k] = (SEC[k] || 0) + c.sec[k]; }); });
var SC = ["#8A1538", "#9C6F24", "#1F4E6B", "#7FB8C9", "#8B2E2E", "#5FAE7E"];
stack("#chSec", "#chSecL", Object.keys(SEC).sort(function (a, b) { return SEC[b] - SEC[a]; }).slice(0, 6).map(function (k, i) { return [k, SEC[k], SC[i]]; }));
/* table */
$("#treg").innerHTML = R.opts("");
var sk = "open", sd = -1, sel = "";
function topSec(c) { return Object.keys(c.sec).sort(function (a, b) { return c.sec[b] - c.sec[a]; }).slice(0, 2).join("، ") || "—"; }
function table() {
  var q = $("#tq").value.trim(), rg = $("#treg").value;
  var l = CITIES.filter(function (c) { return (!q || c.name.indexOf(q) > -1) && (!rg || c.reg === rg); }).sort(function (a, b) { var x = sk === "name" ? a.name.localeCompare(b.name, "ar") : sk === "reg" ? R.name(a.reg).localeCompare(R.name(b.reg), "ar") : a[sk] - b[sk]; return x * (sk === "name" || sk === "reg" ? -sd : sd) || b.total - a.total; });
  var mx = Math.max(1, Math.max.apply(null, l.map(function (c) { return c.total; })));
  $("#tcnt").textContent = l.length + " موقعاً";
  $("#tb").innerHTML = l.map(function (c) { return '<tr data-c="' + c.name + '"' + (c.name === sel ? ' class="sel"' : '') + '><td><b>' + c.name + '</b></td><td><a href="region.html#' + c.reg + '" onclick="event.stopPropagation()">' + R.name(c.reg) + '</a></td><td class="n" style="color:var(--green)">' + c.open + '</td><td class="n">' + c.tend + '</td><td class="n">' + c.rfq + '</td><td class="n">' + c.proj + '</td><td class="n">' + fmtV(c.val) + '</td><td class="n">' + c.fac + '</td><td class="n">' + c.zon + '</td><td class="n">' + c.total + '<span class="mini" style="width:' + Math.round(c.total / mx * 60) + 'px"></span></td><td class="z">' + topSec(c) + '</td></tr>'; }).join("");
}
$$(".tw4 thead th[data-k]").forEach(function (th) { th.addEventListener("click", function () { var k = th.dataset.k; if (sk === k) sd = -sd; else { sk = k; sd = -1; } $$(".tw4 thead th").forEach(function (x) { x.classList.remove("on"); x.textContent = x.textContent.replace(/ [▲▼]$/, ""); }); th.classList.add("on"); th.textContent += sd < 0 ? " ▼" : " ▲"; table(); }); });
$("#tq").addEventListener("input", table); $("#treg").addEventListener("change", table);
function detail(name) {
  var c = C[name]; if (!c) return; sel = name; table();
  function list(a, f) { return a.length ? '<ul>' + a.slice(0, 40).map(f).join("") + '</ul>' : '<span class="muted" style="font-size:.78rem">لا يوجد.</span>'; }
  $("#cdetW").innerHTML = '<div class="cdet"><h3>📍 ' + c.name + ' <span class="chip chip-gray">' + R.name(c.reg) + '</span><span class="chip chip-green">' + c.total + ' فرصة ومشروع</span><a href="region.html#' + c.reg + '">صفحة البلدية ←</a></h3>'
    + '<section><h4>المناقصات وطلبات الأسعار (' + c.L.t.length + ')</h4>' + list(c.L.t, function (t) { return '<li><a href="' + (t[4] || "opportunity.html#" + t[0]) + '">' + t[1] + '</a><small>' + t[2] + ' · ' + t[3] + '</small></li>'; }) + '</section>'
    + '<section><h4>المشاريع (' + c.L.p.length + ')</h4>' + list(c.L.p, function (p) { return '<li><a href="project.html#' + p[0] + '">' + p[1] + '</a><small>' + p[2] + (p[3] ? ' · ' + fmtV(p[3]) + ' ريال قطري' : '') + '</small></li>'; }) + '</section>'
    + '<section><h4>المصانع (' + c.L.f.length + ')</h4>' + list(c.L.f, function (f) { return '<li><a href="factories.html" data-fq="' + f[0] + '">' + f[0] + '</a><small>' + f[1] + '</small></li>'; }) + '</section>'
    + '<section><h4>المناطق الصناعية والحرة والموانئ (' + c.L.z.length + ')</h4>' + list(c.L.z, function (z) { return '<li>' + z[0] + '<small>' + z[1] + '</small></li>'; }) + '</section></div>';
  $("#cdetW").scrollIntoView({ behavior: "smooth", block: "start" });
}
document.addEventListener("click", function (e) { var r = e.target.closest("#tb tr[data-c], #chTop button[data-c]"); if (r) detail(r.dataset.c); var f = e.target.closest("[data-fq]"); if (f) { try { sessionStorage.setItem("mig-q", f.dataset.fq); } catch (x) {} } });
table();
if (window.MIGSAMap) MIGSAMap.mount($("#mapX"), { bubbles: CITIES.map(function (c) { return { name: c.name, lat: c.lat, lon: c.lon, count: c.total }; }), onBubble: function (b) { detail(b.name); } });
var h0 = decodeURIComponent((location.hash || "").slice(1)); if (C[h0]) detail(h0);
''')
HEROS['map'] = ('hero.jpg', '<a href="region.html">البلديات والمدن</a> › خريطة الفرص', 'خريطة الفرص في البلديات الثماني', 'كل مدينة ومنطقة صناعية ودائرتها: كلما كبرت الدائرة زادت الفرص. اضغط على أي موقع لعرض مناقصاته وطلبات الأسعار ومشاريعه ومصانعه ومناطقه الصناعية والحرة.', '<a class="btn btn-gold" href="#tb">جدول المدن والمناطق</a><a class="btn" style="background:rgba(255,255,255,.14);color:#fff" href="region.html">صفحات قطر</a>')
