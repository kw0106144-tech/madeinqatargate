# -*- coding: utf-8 -*-
RCSS = COMMON_CSS + '''
.rk { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.rk a { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 16px; color: var(--fg); display: flex; flex-direction: column; gap: 6px; position: relative; transition: transform .2s ease, box-shadow .2s ease; }
.rk a:hover { transform: translateY(-4px); box-shadow: 0 16px 30px -18px rgba(0,0,0,.4); }
.rk .pos { position: absolute; top: 12px; inset-inline-end: 12px; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; background: var(--gold); color: #fff; }
.rk b.v { font-size: 1.4rem; font-weight: 800; color: var(--green); }
.tw2 { overflow-x: auto; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; }
.tw2 table { width: 100%; min-width: 760px; border-collapse: collapse; font-size: .88rem; }
.tw2 th { text-align: start; background: var(--sunken); color: var(--muted); font-weight: 700; font-size: .78rem; padding: 10px 12px; white-space: nowrap; cursor: pointer; }
.tw2 td { padding: 11px 12px; border-top: 1px solid var(--line); }
.tw2 tr:hover td { background: var(--green-soft); }
.tw2 a { color: var(--green); font-weight: 700; }
.ent { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 20px; align-items: start; }
.ent-side { display: flex; flex-direction: column; gap: 16px; position: sticky; top: calc(env(safe-area-inset-top, 0px) + 84px); }
.kv2 { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; font-size: .88rem; }
.kv2 dt { color: var(--muted); } .kv2 dd { margin: 0; font-weight: 600; }
.bars3 { display: flex; flex-direction: column; gap: 8px; }
.bars3 div { display: grid; grid-template-columns: 150px 1fr 90px; gap: 10px; align-items: center; font-size: .86rem; }
.bars3 .t { height: 12px; border-radius: 99px; background: var(--sunken); overflow: hidden; }
.bars3 .t i { display: block; height: 100%; width: 0; background: linear-gradient(270deg, var(--gold), var(--green)); border-radius: 99px; transition: width 1.1s cubic-bezier(.2,.8,.2,1); }
.cgrid2 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.cc { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 16px; color: var(--fg); display: flex; flex-direction: column; gap: 6px; transition: transform .2s ease, border-color .2s ease; }
.cc:hover { transform: translateY(-4px); border-color: var(--green); }
.cc .top { display: flex; gap: 10px; align-items: center; }
.cc .av { width: 46px; height: 46px; border-radius: 12px; background: var(--green-soft); color: var(--green); display: grid; place-items: center; font-weight: 800; font-size: 1.1rem; flex: none; }
@media (max-width: 900px) { .rk, .cgrid2 { grid-template-columns: 1fr 1fr; } .ent { grid-template-columns: 1fr; } .ent-side { position: static; } }
@media (max-width: 520px) { .rk, .cgrid2 { grid-template-columns: 1fr; } .bars3 div { grid-template-columns: 100px 1fr 70px; } }
/* phones (visitor audit 2026-12-13: the winners table was cut at the side): a table wider than the screen shows a shadow on the side that
   scrolls; under 640 px the winners table (.wst) becomes one card per award, every column kept with its name (data-l, set by the page) */
@media (max-width: 900px) { .tw2 { -webkit-overflow-scrolling: touch; background: linear-gradient(to right, var(--surface) 30%, rgba(255,255,255,0)) left center / 40px 100% no-repeat local, linear-gradient(to left, var(--surface) 30%, rgba(255,255,255,0)) right center / 40px 100% no-repeat local, radial-gradient(farthest-side at 0 50%, rgba(0,0,0,.2), rgba(0,0,0,0)) left center / 14px 100% no-repeat scroll, radial-gradient(farthest-side at 100% 50%, rgba(0,0,0,.2), rgba(0,0,0,0)) right center / 14px 100% no-repeat scroll, var(--surface); } }
@media (max-width: 640px) {
  .tw2.wst { overflow: visible; background: var(--surface); }
  .wst table { display: block; width: 100%; min-width: 0; }
  .wst thead { display: none; }
  .wst tbody, .wst tr { display: block; width: 100%; }
  .wst tr + tr { border-top: 1px solid var(--line); }
  .wst tr { padding: 10px 12px; }
  .wst td { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; border: 0; padding: 4px 0; min-width: 0; overflow-wrap: anywhere; text-align: end; }
  .wst td::before { content: attr(data-l); flex: none; color: var(--muted); font-size: .78rem; font-weight: 700; text-align: start; }
  .wst td:first-child { display: block; text-align: start; padding-bottom: 6px; }
  .wst td:first-child::before, .wst td[colspan]::before, .wst td[data-l=""]::before { content: none; }
}
'''
HELP = '''
function cTotals() { var t = {}; REG.awards.forEach(function (w) { var x = t[w[3]] || (t[w[3]] = { n: 0, v: 0 }); x.n++; x.v += w[4]; }); return t; }
function aTotals() { var t = {}; REG.awards.forEach(function (w) { var x = t[w[2]] || (t[w[2]] = { n: 0, v: 0 }); x.n++; x.v += w[4]; }); return t; }
function dAr(s) { var p = String(s || "").split("-"); if (p.length < 2) return String(s || ""); return new Intl.DateTimeFormat("ar-QA-u-ca-gregory-nu-latn", p.length > 2 ? { day: "numeric", month: "short", year: "numeric" } : { month: "short", year: "numeric" }).format(new Date(+p[0], +p[1] - 1, +(p[2] || 1))); }
function opts(sel, arr) { var u = []; arr.forEach(function (x) { if (u.indexOf(x) < 0) u.push(x); }); $(sel).innerHTML += u.map(function (x) { return "<option>" + x + "</option>"; }).join(""); }
function esc(s) { return String(s).replace(/[<>&"]/g, ""); }
/* an award abroad (data/registry.js column 9, data/regions.js MIGREG.intlLabel): «🌍 دولية · <country>» under its title, where the
   municipality of a local award would be (owner 2026-12-13 «بدل محلية اكتب دولية»); a local row is unchanged */
function intlTag(w) { return w[9] ? '<br><small class="muted wi-intl">🌍 ' + esc(w[9]) + '</small>' : ""; }
function aed(v) { return v ? REG.money(v) + " ريال قطري" : REG.money(v); }
/* a name kept for members (data/opps.js) is never called «غير معلنة»: only a member's own copy fills in the blanks */
if (!window.MIGOPP || MIGOPP.full("awards")) { REG.agencies.forEach(function (a) { if (!a[1]) a[1] = "جهة غير معلنة"; }); REG.companies.forEach(function (c) { if (!c[1]) c[1] = "شركة غير معلنة"; }); }
'''

PAGES['winners'] = ('الشركات الفائزة – صنع في قطر', 'rfq', RCSS, '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="card2"><h2>🏆 الأعلى ترسيةً</h2><div class="rk" id="rk"></div></div>
  <div class="tools2"><input type="search" id="q" placeholder="ابحث بالشركة أو المنافسة أو الجهة…" aria-label="بحث"><select id="ag" aria-label="الجهة"><option value="">كل الجهات</option></select><select id="sc" aria-label="القطاع"><option value="">كل القطاعات</option></select><select id="rg" aria-label="البلدية"></select></div>
  <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span id="cnt" class="muted"></span><span class="note2">ترسيات معلنة من مصادرها الرسمية (رابط المصدر مع كل ترسية).</span></div>
  <div class="tw2 wst"><table><thead><tr><th>المنافسة</th><th>الشركة الفائزة</th><th>الجهة</th><th>القطاع</th><th>القيمة (ريال قطري)</th><th>المتقدمون</th><th>التاريخ</th></tr></thead><tbody id="tb"></tbody></table></div>
</main>
''', HELP + '''
/* members only (owner 2026-11-28): a visitor's data holds each award's teaser (title, municipality, date); the winning company, the awarding
   entity, the value and the source are a member's (data/opps.js). A click on a row opens the registration page. */
var FULL = !(window.MIGOPP && !MIGOPP.full("awards"));
if (!FULL) {
  $("#rk").innerHTML = '<div style="grid-column:1/-1">' + MIGOPP.box("awards") + '</div>'; $("#ag").hidden = true;
  $("thead tr").innerHTML = '<th>الترسية</th><th>البلدية</th><th>التاريخ</th><th></th>';
}
var T = cTotals(), top = FULL ? Object.keys(T).sort(function (a, b) { return T[b].v - T[a].v; }).slice(0, 6) : [];
if (FULL) $("#rk").innerHTML = top.map(function (id, i) { var c = REG.c(id); return '<a href="entity.html#' + id + '"><span class="pos num">' + (i + 1) + '</span><b>' + c[1] + '</b><small class="muted">' + c[2] + ' · 📍 ' + c[3] + '</small><b class="v">' + aed(T[id].v) + '</b><small class="muted"><b class="num">' + T[id].n + '</b> ترسية</small></a>'; }).join("");
opts("#ag", REG.awards.map(function (w) { return REG.a(w[2])[1]; })); opts("#sc", REG.awards.map(function (w) { return w[6]; })); $("#rg").innerHTML = MIGREG.opts(MIGREG.take()) + (REG.awards.some(function (w) { return w[9]; }) ? '<option value="INTL">دولية</option>' : "");
try { var q0 = sessionStorage.getItem("mig-q"); if (q0) { $("#q").value = q0; sessionStorage.removeItem("mig-q"); } } catch (x) {}
function render() {
  var q = $("#q").value.trim(), ag = $("#ag").value, sc = $("#sc").value, rg = $("#rg").value;
  var l = REG.awards.filter(function (w) { var c = REG.c(w[3]), a = REG.a(w[2]); return (!ag || a[1] === ag) && (!sc || w[6] === sc) && (!rg || (rg === "INTL" ? !!w[9] : !w[9] && MIGREG.of(c[3]) === rg)) && (!q || (w[1] + c[1] + a[1] + w[0]).indexOf(q) > -1); });
  $("#cnt").textContent = l.length + " ترسية" + (FULL ? " · إجمالي " + aed(l.reduce(function (s, w) { return s + w[4]; }, 0)) : "");
  if (!FULL) { $("#tb").innerHTML = l.map(function (w, i) { var c = REG.c(w[3]) || []; return '<tr data-lk="' + i + '" style="cursor:pointer"><td><b>' + w[1] + '</b></td><td>' + (c[3] || "—") + '</td><td>' + dAr(w[5]) + '</td><td><span class="mig-lk">🔒 التفاصيل للأعضاء</span></td></tr>'; }).join("") || '<tr><td colspan="4" style="text-align:center;padding:24px" class="muted">لا توجد نتائج.</td></tr>'; return; }
  $("#tb").innerHTML = l.map(function (w) { var c = REG.c(w[3]), a = REG.a(w[2]); return '<tr><td><b>' + w[1] + '</b>' + intlTag(w) + '<br><small class="muted" dir="ltr">' + w[0] + '</small>' + (/^https?:/.test(w[8] || "") ? ' <small><a href="' + w[8] + '" target="_blank" rel="noopener">المصدر ↗</a></small>' : '') + '</td><td><a href="entity.html#' + c[0] + '">' + c[1] + '</a></td><td><a href="entity.html#' + a[0] + '">' + a[1] + '</a></td><td>' + w[6] + '</td><td class="num"><b>' + (w[4] ? w[4].toLocaleString("en-US") : "غير معلنة") + '</b></td><td class="num">' + w[7] + '</td><td>' + dAr(w[5]) + '</td></tr>'; }).join("") || '<tr><td colspan="7" style="text-align:center;padding:24px" class="muted">لا توجد نتائج.</td></tr>';
}
/* every cell carries its column's name (data-l): the card of an award on a phone (CSS .wst) shows it before the value */
var WCOL = !FULL ? (window.MIGLANG === "en" ? ["Award", "Municipality", "Date", ""] : ["الترسية", "البلدية", "التاريخ", ""])
  : window.MIGLANG === "en" ? ["Tender", "Winning company", "Awarding body", "Sector", "Value (QAR)", "Bidders", "Date"] : ["المنافسة", "الشركة الفائزة", "الجهة", "القطاع", "القيمة (ريال قطري)", "المتقدمون", "التاريخ"];
function wlab() { $$("#tb tr").forEach(function (tr) { for (var i = 0; i < tr.children.length; i++) if (!tr.children[i].hasAttribute("colspan")) tr.children[i].setAttribute("data-l", WCOL[i] || ""); }); }
var render0 = render; render = function () { render0(); wlab(); };
$("#tb").addEventListener("click", function (e) { var r = e.target.closest("[data-lk]"); if (r) MIGOPP.go("awards", "تفاصيل الترسية: " + ((r.querySelector("b") || {}).textContent || "")); });
$("#q").addEventListener("input", render); ["#ag", "#sc", "#rg"].forEach(function (id) { $(id).addEventListener("change", render); });
render();
''')

PAGES['agencies'] = ('الجهات الحكومية – صنع في قطر', 'rfq', RCSS, '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="tools2"><input type="search" id="q" placeholder="ابحث باسم الجهة أو القطاع…" aria-label="بحث"><select id="sc" aria-label="القطاع"><option value="">كل القطاعات</option></select><select id="rg" aria-label="البلدية"></select></div>
  <div class="cgrid2" id="grid"></div>
  <span class="note2">الجهات مستخلصة من المناقصات المنشورة على المنصة ومن الترسيات الرسمية المعلنة.</span>
</main>
''', HELP + '''
var A = aTotals();
opts("#sc", REG.agencies.map(function (a) { return a[2]; })); $("#rg").innerHTML = MIGREG.opts(MIGREG.take());
function render() {
  var q = $("#q").value.trim(), sc = $("#sc").value, rg = $("#rg").value;
  var l = REG.agencies.filter(function (a) { return (!sc || a[2] === sc) && (!rg || MIGREG.of(a[3]) === rg) && (!q || (a[1] + a[2]).indexOf(q) > -1); });
  l = l.filter(function (a) { return a[5]; }).concat(l.filter(function (a) { return !a[5]; }));  /* entities with a supplier registration note first */
  $("#grid").innerHTML = l.map(function (a, i) { var t = A[a[0]] || { n: 0, v: 0 }; return '<a class="cc cin" style="animation-delay:' + i * 50 + 'ms" href="entity.html#' + a[0] + '"><div class="top"><span class="av">🏛️</span><div><b>' + a[1] + '</b><br><small class="muted">' + a[4] + ' · 📍 ' + a[3] + '</small></div></div><span class="chip chip-gray" style="align-self:flex-start">' + a[2] + '</span><small class="muted">' + (t.n ? '<b class="num">' + t.n + '</b> ترسية · ' + aed(t.v) : 'لا ترسيات مسجلة بعد') + '</small>' + (a[5] ? '<span class="chip chip-green" style="align-self:flex-start">' + (a[5][2] ? '🤝 برنامج شراكة' : '📝 تسجيل الموردين') + '</span>' : '') + '<span style="color:var(--green);font-weight:700;font-size:.86rem">منافسات وترسيات الجهة ←</span></a>'; }).join("") || '<div class="card2">لا توجد نتائج.</div>';
}
$("#q").addEventListener("input", render); ["#sc", "#rg"].forEach(function (id) { $(id).addEventListener("change", render); });
render();
''')

PAGES['contractors'] = ('دليل المقاولين والموردين – صنع في قطر', 'projects', RCSS, '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="seg2" id="tp"><button class="on" data-k="">الكل</button><button data-k="مقاولات">🏗️ مقاولون</button><button data-k="توريد">📦 مصنّعون وموردون</button><button data-k="خدمات">🛠️ خدمات</button></div>
  <div class="tools2"><input type="search" id="q" placeholder="ابحث بالاسم أو التخصص…" aria-label="بحث"><select id="rg" aria-label="البلدية"></select><select id="cl" aria-label="التصنيف"><option value="">كل التصنيفات</option></select></div>
  <div class="cgrid2" id="grid"></div>
  <span class="note2">شركات قطرية من مصادرها الرسمية، والشركات الفائزة بالترسيات المعلنة.</span>
</main>
''', HELP + '''
var T = cTotals(), K = "";
$("#rg").innerHTML = MIGREG.opts(MIGREG.take()); opts("#cl", REG.companies.map(function (c) { return c[4]; }).filter(function (x) { return x !== "—"; }));
var h = (location.hash || "").slice(1); if (h === "contractors") K = "مقاولات"; if (h === "suppliers") K = "توريد";
$$("#tp button").forEach(function (b) { b.classList.toggle("on", b.dataset.k === K); });
function render() {
  var q = $("#q").value.trim(), rg = $("#rg").value, cl = $("#cl").value;
  var l = REG.companies.filter(function (c) { return (!K || String(c[2]).indexOf(K) > -1) && (!rg || MIGREG.of(c[3]) === rg) && (!cl || c[4] === cl) && (!q || (c[1] + c[5]).indexOf(q) > -1); });
  l.sort(function (a, b) { return ((T[b[0]] || {}).v || 0) - ((T[a[0]] || {}).v || 0); });
  $("#grid").innerHTML = l.map(function (c, i) { var t = T[c[0]] || { n: 0, v: 0 }; return '<a class="cc cin" style="animation-delay:' + i * 50 + 'ms" href="entity.html#' + c[0] + '"><div class="top"><span class="av">' + (c[2] === "مقاولات" ? "🏗️" : String(c[2]).indexOf("توريد") > -1 ? "📦" : "🛠️") + '</span><div><b>' + c[1] + '</b><br><small class="muted">📍 ' + c[3] + (c[4] !== "—" ? ' · تصنيف ' + c[4] : '') + '</small></div></div><small class="muted">' + c[5] + '</small><div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap">' + (t.n ? '<span class="chip chip-green">🏆 ' + t.n + ' ترسية</span><span class="chip chip-gold">' + aed(t.v) + '</span>' : '<span class="chip chip-gray">لا ترسيات مسجلة بعد</span>') + '</div></a>'; }).join("") || '<div class="card2">لا توجد نتائج.</div>';
}
$("#tp").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; K = b.dataset.k; $$("#tp button").forEach(function (x) { x.classList.toggle("on", x === b); }); render(); });
$("#q").addEventListener("input", render); ["#rg", "#cl"].forEach(function (id) { $(id).addEventListener("change", render); });
render();
''')

PAGES['entity'] = ('ملف الجهة / الشركة – صنع في قطر', 'rfq', RCSS, '''
<div id="ehero"></div>
<main class="wrap pbody2" id="top"><div class="ent" id="ent"></div></main>
''', HELP + '''
function show() {
  var id = (location.hash || "").slice(1), isA = /^r?a[0-9]/.test(id), e = isA ? REG.a(id) : REG.c(id);
  if (!e) { location.replace("winners.html"); return; }
  var aw = REG.awards.filter(function (w) { return isA ? w[2] === id : w[3] === id; }).sort(function (a, b) { return a[5] < b[5] ? 1 : -1; });
  var tot = aw.reduce(function (s, w) { return s + w[4]; }, 0);
  $("#ehero").innerHTML = HERO(isA ? "m1.jpg" : "m3.jpg", '<a href="' + (isA ? "agencies.html" : "winners.html") + '">' + (isA ? "الجهات الحكومية" : "الشركات الفائزة") + '</a> › ' + e[1], e[1], (isA ? e[4] + " · " + e[2] : e[2] + (e[4] !== "—" ? " · تصنيف " + e[4] : "")) + " · 📍 " + e[3], isA ? '<a class="btn btn-gold" href="dashboard.html#tenders">منافسات الجهة المفتوحة</a>' : '<a class="btn btn-gold" href="contact.html">تواصل مع فريق المنصة</a>');
  var by = {}; aw.forEach(function (w) { var k = isA ? REG.c(w[3])[1] : REG.a(w[2])[1]; by[k] = (by[k] || 0) + w[4]; });
  var keys = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }), mx = keys.length ? by[keys[0]] : 1;
  /* a[5] of an agency: [title, how to register, 1 = a partnership programme] (data/registry.js), a standing channel, never a tender */
  var sup = isA && e[5] ? '<div class="card2 cin"><h2>' + (e[5][2] ? "برنامج الشراكة" : "كيف تسجل مورداً لدى الجهة") + '</h2><p><b>' + e[5][0] + '</b></p><p>' + e[5][1] + '</p></div>' : '';
  $("#ent").innerHTML = '<div style="display:flex;flex-direction:column;gap:18px;min-width:0">' + sup + '<div class="card2 cin"><h2>' + (isA ? "ترسيات الجهة" : "ترسيات الشركة") + '</h2><div class="tw2"><table><thead><tr><th>المنافسة</th><th>' + (isA ? "الفائز" : "الجهة") + '</th><th>القيمة (ريال قطري)</th><th>المتقدمون</th><th>التاريخ</th></tr></thead><tbody>' + aw.map(function (w) { var o = isA ? REG.c(w[3]) : REG.a(w[2]); return '<tr><td><b>' + w[1] + '</b>' + intlTag(w) + '<br><small class="muted" dir="ltr">' + w[0] + '</small></td><td><a href="#' + o[0] + '">' + o[1] + '</a></td><td class="num"><b>' + (w[4] ? w[4].toLocaleString("en-US") : "غير معلنة") + '</b></td><td class="num">' + w[7] + '</td><td>' + dAr(w[5]) + '</td></tr>'; }).join("") + (aw.length ? '' : '<tr><td colspan="5" class="muted" style="text-align:center">لا توجد ترسيات مسجلة بعد.</td></tr>') + '</tbody></table></div></div>' +
    '<div class="card2 cin" style="animation-delay:.1s"><h2>' + (isA ? "أكبر الشركات الفائزة لدى الجهة" : "أكبر الجهات المتعاملة مع الشركة") + '</h2><div class="bars3">' + keys.map(function (k) { return '<div><span>' + k + '</span><span class="t"><i data-w="' + (by[k] / mx * 100) + '"></i></span><b class="num">' + REG.money(by[k]) + '</b></div>'; }).join("") + '</div></div></div>' +
    '<aside class="ent-side"><div class="card2"><h2>ملخص</h2><dl class="kv2"><dt>عدد الترسيات</dt><dd class="num">' + aw.length + '</dd><dt>إجمالي القيمة</dt><dd>' + (aw.length ? aed(tot) : '—') + '</dd><dt>متوسط المتقدمين</dt><dd class="num">' + (function () { var n = aw.filter(function (w) { return typeof w[7] === "number"; }); return n.length ? Math.round(n.reduce(function (s, w) { return s + w[7]; }, 0) / n.length) : "—"; })() + '</dd><dt>البلدية</dt><dd>' + e[3] + '</dd>' + (isA ? '<dt>القطاع</dt><dd>' + e[2] + '</dd>' : '<dt>التخصص</dt><dd>' + (e[5] || "—") + '</dd>') + (!isA && /^https?:/.test(e[6] || "") ? '<dt>المصدر</dt><dd><a href="' + e[6] + '" target="_blank" rel="noopener">الموقع / المصدر ↗</a></dd>' : '') + '</dl><span class="note2">المصدر: الترسيات والمناقصات المعلنة رسمياً.</span></div>' +
    '<div class="card2"><h2>روابط</h2><a class="btn btn-line" href="winners.html">كل الترسيات</a><a class="btn btn-line" href="agencies.html">الجهات الحكومية</a><a class="btn btn-line" href="contractors.html">دليل المقاولين</a></div></aside>';
  setTimeout(function () { $$(".bars3 i").forEach(function (i) { i.style.width = i.dataset.w + "%"; }); }, 120);
  window.scrollTo(0, 0);
}
show(); window.addEventListener("hashchange", show);
''')
HEROS['winners'] = ('m3.jpg', '<a href="dashboard.html#tenders">طلبات الأسعار</a> › الشركات الفائزة', 'الشركات الفائزة ونتائج الترسية', 'من فاز بكل منافسة، وبكم، ولدى أي جهة. اقرأ السوق قبل تسعير عرضك القادم.', '<a class="btn btn-gold" href="agencies.html">الجهات الحكومية</a><a class="btn" style="background:rgba(255,255,255,.14);color:#fff" href="contractors.html">دليل المقاولين</a>')
HEROS['agencies'] = ('m1.jpg', '<a href="dashboard.html#tenders">طلبات الأسعار</a> › الجهات الحكومية', 'الجهات الحكومية', 'الجهات الحكومية وشبه الحكومية الطارحة للمنافسات في البلديات الثماني، وترسياتها، وأكبر الشركات الفائزة لديها.', '<a class="btn btn-gold" href="winners.html">الشركات الفائزة</a>')
HEROS['contractors'] = ('m0.jpg', '<a href="projects.html">المشاريع</a> › دليل المقاولين', 'دليل المقاولين والموردين', 'المقاولون والمصنّعون والموردون في قطر، والفائزون بالمنافسات، وتخصصاتهم وبلدياتهم، لتعرف لمن تورّد منتجاتك.', '<a class="btn btn-gold" href="leads.html">طلبات المواد من المقاولين</a>')
