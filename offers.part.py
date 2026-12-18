# Retail offers: offers.html (all, filter by city/chain/category) and offer.html#id (one offer: store, branch, city, map, image, validity, source)
OCSS = COMMON_CSS + '''
.oftools { display: flex; gap: 8px; flex-wrap: wrap; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 10px; }
.oftools select, .oftools input { font: inherit; font-size: .88rem; border: 1px solid var(--line); border-radius: 10px; padding: 7px 10px; background: var(--surface); color: var(--fg); }
.oftools input { flex: 1 1 200px; }
.ofgrid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
.of { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; color: var(--fg); position: relative; transition: transform .2s ease, border-color .2s ease; }
.of:hover { transform: translateY(-3px); border-color: var(--gold); }
.of .im { aspect-ratio: 1; background: #fff; display: block; } .of .im img { width: 100%; height: 100%; object-fit: contain; }
.of .off { position: absolute; top: 8px; inset-inline-start: 8px; background: #B42318; color: #fff; font-size: .72rem; font-weight: 800; border-radius: 6px; padding: 0 7px; z-index: 1; }
.of .sa { position: absolute; top: 8px; inset-inline-end: 8px; background: var(--green); color: #fff; font-size: .66rem; font-weight: 800; border-radius: 6px; padding: 0 6px; z-index: 1; }
.of .tx { padding: 8px 10px 10px; display: flex; flex-direction: column; gap: 3px; border-top: 1px solid var(--line); }
.of b.n { font-size: .8rem; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.8em; }
.of .pr { display: flex; gap: 6px; align-items: baseline; } .of .pr b { color: #B42318; } .of .pr s { color: var(--muted); font-size: .74rem; }
.of .st { font-size: .7rem; color: var(--green); font-weight: 700; } .of .dt { font-size: .68rem; color: var(--muted); }
.od { display: grid; grid-template-columns: 380px minmax(0, 1fr); gap: 20px; align-items: start; }
.od .pic { background: #fff; border: 1px solid var(--line); border-radius: 18px; overflow: hidden; position: relative; } .od .pic img { width: 100%; display: block; }
.od dl { display: grid; grid-template-columns: auto 1fr; gap: 8px 16px; margin: 0; font-size: .9rem; } .od dt { color: var(--muted); } .od dd { margin: 0; font-weight: 700; }
.od .big { display: flex; gap: 12px; align-items: baseline; } .od .big b { font-size: 2rem; color: #B42318; font-weight: 900; } .od .big s { color: var(--muted); }
.cities2 { display: flex; flex-wrap: wrap; gap: 6px; } .cities2 a { font-size: .78rem; background: var(--sunken); border-radius: 99px; padding: 2px 10px; color: var(--fg); }
.omap { position: relative; height: 260px; border-radius: 16px; overflow: hidden; border: 1px solid var(--line); background: #e8f0ec; }
.omap canvas { width: 100%; height: 100%; display: block; }
@media (max-width: 1100px) { .ofgrid { grid-template-columns: repeat(3, 1fr); } .od { grid-template-columns: 1fr; } }
@media (max-width: 560px) { .ofgrid { grid-template-columns: repeat(2, 1fr); } }
'''
# approximate city centres in Qatar ([lon, lat]) for the small offer map
_GEO = '{"الدوحة": [51.53, 25.29], "الريان": [51.42, 25.29], "الوكرة": [51.6, 25.17], "مسيعيد": [51.56, 24.99], "الخور": [51.5, 25.68], "رأس لفان": [51.54, 25.9], "الشمال": [51.21, 26.13], "أم صلال": [51.4, 25.47], "الضعاين": [51.46, 25.58], "لوسيل": [51.52, 25.42], "الشحانية": [51.21, 25.37], "دخان": [50.79, 25.42]}'
OFF_JS = 'window.GEOC = ' + _GEO + ';\n' + r'''
function sz(o) { return o.size_unit && o.product_ar.indexOf(o.size_unit) < 0 ? ' – ' + o.size_unit : ''; }
function offCard(o) { return '<a class="of" href="offer.html#' + o.id + '">' + (o.discount_pct ? '<span class="off">خصم ' + o.discount_pct + '%</span>' : '') + (o.made_in_qatar ? '<span class="sa">🇶🇦 صنع في قطر</span>' : '') + '<span class="im">' + (o.img ? '<img src="' + o.img + '" alt="" loading="lazy">' : '') + '</span><span class="tx"><b class="n">' + o.product_ar + sz(o) + '</b><span class="pr"><b class="num">' + o.price_aed + ' ر.ق</b>' + (o.old_price_aed ? '<s class="num">' + o.old_price_aed + '</s>' : '') + '</span><span class="st">🏪 ' + o.store_ar + '</span><span class="dt">' + (o.valid_to ? 'حتى ' + o.valid_to : 'سعر المتجر الإلكتروني') + '</span></span></a>'; }
'''
PAGES['offers'] = ('آخر عروض المنتجات القطرية في المتاجر – صنع في قطر', 'market', OCSS, '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="oftools"><input type="search" id="oq" placeholder="ابحث عن منتج أو علامة…" aria-label="بحث"><select id="ocity" aria-label="المدينة"><option value="">كل المدن</option></select><select id="ostore" aria-label="المتجر"><option value="">كل المتاجر</option></select><select id="ocat" aria-label="القسم"><option value="">كل الأقسام</option></select><label class="chip chip-gray" style="cursor:pointer"><input type="checkbox" id="osa"> صنع في قطر فقط</label><span class="chip chip-green" id="ocnt"></span></div>
  <div class="ofgrid" id="ogrid"></div>
  <span class="note2" id="onote"></span>
</main>
''', OFF_JS + r'''
var O = (window.MIGOFFERS || []).filter(function (o) { return !window.MIGOFFOK || MIGOFFOK(o); }).map(function (o) { if (window.MIGLANG === "en" && o.product_en && !o._en) { o._en = 1; o.product_ar = o.product_en; } return o; });  /* ended offers are not listed */
function uniq(f) { var u = []; O.forEach(function (o) { [].concat(f(o)).forEach(function (x) { if (x && u.indexOf(x) < 0) u.push(x); }); }); return u.sort(function (a, b) { return a.localeCompare(b, "ar"); }); }
$("#ocity").innerHTML += uniq(function (o) { return o.cities_ar.filter(function (c) { return c !== "جميع الفروع"; }); }).map(function (c) { return "<option>" + c + "</option>"; }).join("");
$("#ostore").innerHTML += uniq(function (o) { return o.store_ar; }).map(function (c) { return "<option>" + c + "</option>"; }).join("");
$("#ocat").innerHTML += uniq(function (o) { return o.category_ar; }).map(function (c) { return "<option>" + c + "</option>"; }).join("");
try { var c0 = sessionStorage.getItem("mig-ocity"); if (c0) { $("#ocity").value = c0; sessionStorage.removeItem("mig-ocity"); } } catch (e) {}
function render() { if (!O.length) { $(".oftools").style.display = "none"; $("#onote").style.display = "none"; $("#ogrid").innerHTML = '<div class="card2 emp" style="grid-column:1/-1;text-align:center;padding:28px 18px;display:flex;flex-direction:column;gap:10px;align-items:center"><b style="font-size:1.05rem">🏷️ لا توجد عروض سارية حالياً</b><p class="muted" style="margin:0;max-width:600px;line-height:1.8">تظهر هنا عروض منافذ البيع والمصانع على المنتجات الوطنية فور نشرها، ولكل عرض مصدره. لا نعرض عروضاً غير حقيقية.</p><span style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><a class="btn btn-green" href="register.html">سجّل شركتك لتظهر هنا ←</a><a class="btn btn-line" href="market.html">تصفّح السوق</a></span></div>'; return; }  /* no current offer: say so, never a «no results» line */
  var q = $("#oq").value.trim(), c = $("#ocity").value, s = $("#ostore").value, k = $("#ocat").value, sa = $("#osa").checked;
  var l = O.filter(function (o) { return (!q || (o.product_ar + o.brand + (o.product_en || "")).indexOf(q) > -1) && (!c || o.cities_ar.indexOf(c) > -1 || (o.cities_ar.indexOf("جميع الفروع") > -1 && o.cities_ar.length === 1)) && (!s || o.store_ar === s) && (!k || o.category_ar === k) && (!sa || o.made_in_qatar); }).sort(function (a, b) { return (b.made_in_qatar === true) - (a.made_in_qatar === true) || (b.discount_pct || 0) - (a.discount_pct || 0); });
  $("#ocnt").textContent = l.length + " عرض"; $("#ogrid").innerHTML = l.map(offCard).join("") || '<div class="card2" style="grid-column:1/-1">لا توجد عروض بهذا البحث.</div>'; }
["#oq"].forEach(function (i) { $(i).addEventListener("input", render); }); ["#ocity", "#ostore", "#ocat", "#osa"].forEach(function (i) { $(i).addEventListener("change", render); });
var chk = O.map(function (o) { return o.source_checked || ""; }).sort().pop() || "";
if (O.length) $("#onote").textContent = "العروض من نشرات ومواقع المتاجر الرسمية" + (chk ? "، تحقّقنا منها لدى المتاجر في " + chk : "") + ". تظهر هنا العروض السارية فقط، والأسعار والتواريخ كما نشرها المتجر، وقد تختلف بين الفروع.";
render();
''')
HEROS['offers'] = ('m2.jpg', '<a href="market.html">السوق</a> › آخر العروض', 'آخر العروض في منافذ البيع', 'عروض حقيقية من منافذ البيع في مدن البلديات الثماني، والأولوية للمنتجات المصنوعة في قطر. اختر مدينتك أو متجرك، واضغط على العرض لمعرفة مكانه وتفاصيله.', '<a class="btn btn-gold" href="#ogrid">تصفّح العروض</a>')

PAGES['offer'] = ('تفاصيل العرض – صنع في قطر', 'market', OCSS, '''
<section class="phero"><span class="bg" style="background-image:url(img/m2.jpg)"></span><div class="wrap"><nav class="crumb"><a href="home.html">الرئيسية</a> › <a href="offers.html">آخر العروض</a></nav><h1 id="oT">عرض</h1><p id="oS"></p></div></section>
<main class="wrap pbody2" id="top"><div id="od"></div><div><h2 style="font-size:1.1rem;margin-bottom:10px">عروض أخرى في نفس المتجر</h2><div class="ofgrid" id="omore"></div></div></main>
''', OFF_JS + r'''
var O = (window.MIGOFFERS || []).map(function (o) { if (window.MIGLANG === "en" && o.product_en && !o._en) { o._en = 1; o.product_ar = o.product_en; } return o; }), id = decodeURIComponent((location.hash || "").slice(1)), o = O.filter(function (x) { return x.id === id; })[0];
if (!o) $("#od").innerHTML = '<div class="card2">لم يُعثر على العرض. <a href="offers.html">كل العروض ←</a></div>';
else if (window.MIGOFFOK && !MIGOFFOK(o)) { /* an ended offer is not shown as current */
  $("#oT").textContent = "انتهى هذا العرض"; $("#oS").textContent = o.store_ar + " · " + o.valid_to;
  $("#od").innerHTML = '<div class="card2"><b>⏹ انتهت صلاحية هذا العرض في ' + o.valid_to + '.</b><span class="muted">العروض تتغيّر لدى المتاجر باستمرار؛ تصفّح العروض السارية الآن.</span><a class="btn btn-green" style="align-self:flex-start" href="offers.html">العروض السارية ←</a></div>';
  $("#omore").innerHTML = O.filter(function (x) { return x.store_ar === o.store_ar && x.id !== o.id && MIGOFFOK(x); }).slice(0, 5).map(offCard).join("");
  document.title = "انتهى العرض – " + o.store_ar;
}
else {
  document.title = o.product_ar + " – عرض " + o.store_ar; window.__seoDone = 1; setTimeout(function () { MIGSEO(document.title, "عرض " + o.product_ar + sz(o) + " بسعر " + o.price_aed + " ريال قطري" + (o.old_price_aed ? " بدلاً من " + o.old_price_aed : "") + " في " + o.store_ar + (o.valid_to ? " حتى " + o.valid_to : "") + ".", { "@context": "https://schema.org", "@type": "Product", "name": o.product_ar, "brand": o.brand ? { "@type": "Brand", "name": o.brand } : undefined, "image": o.img ? "https://madeinqatar.qa/" + o.img : undefined, "countryOfOrigin": o.made_in_qatar ? "QA" : undefined, "offers": { "@type": "Offer", "price": o.price_aed, "priceCurrency": "QAR", "availability": "https://schema.org/InStock", "validFrom": o.valid_from || undefined, "priceValidUntil": o.valid_to || undefined, "seller": { "@type": "Organization", "name": o.store_ar } } }); }, 0); $("#oT").textContent = o.product_ar; $("#oS").textContent = o.store_ar + " · " + (o.branch_example || "جميع الفروع");
  var cs = o.cities_ar.filter(function (c) { return c !== "جميع الفروع"; });
  $("#od").innerHTML = '<div class="od"><div class="pic">' + (o.discount_pct ? '<span class="off" style="position:absolute;top:12px;inset-inline-start:12px;background:#B42318;color:#fff;border-radius:8px;padding:2px 10px;font-weight:800">خصم ' + o.discount_pct + '%</span>' : '') + (o.img ? '<img src="' + o.img + '" alt="' + o.product_ar + '">' : '') + '</div>'
    + '<div style="display:flex;flex-direction:column;gap:14px;min-width:0"><div class="card2">' + (o.made_in_qatar ? '<span class="chip chip-green" style="align-self:flex-start">🇶🇦 صنع في قطر</span>' : '') + '<h2>' + o.product_ar + sz(o) + '</h2>' + (o.product_en ? '<small class="muted" dir="ltr" style="text-align:right">' + o.product_en + '</small>' : '') + '<div class="big"><b class="num">' + o.price_aed + ' ر.ق</b>' + (o.old_price_aed ? '<s class="num">' + o.old_price_aed + ' ر.ق</s>' : '') + '</div>'
    + '<dl><dt>العلامة</dt><dd>' + (o.brand || "—") + '</dd><dt>القسم</dt><dd>' + o.category_ar + '</dd><dt>المتجر</dt><dd>' + o.store_ar + ' <small class="muted">(' + o.store_en + ')</small></dd><dt>الفرع</dt><dd>' + (o.branch_example || "جميع الفروع / المتجر الإلكتروني") + '</dd><dt>صلاحية العرض</dt><dd>' + (o.valid_from ? o.valid_from + ' إلى ' + o.valid_to : 'غير محددة من المتجر (سعر المتجر الإلكتروني)') + '</dd>' + '<dt>المصدر</dt><dd><a href="' + o.source_url + '" target="_blank" rel="noopener">نشرة / صفحة العرض الرسمية ↗</a> <small class="muted">· تم التحقق ' + o.source_checked + '</small></dd></dl></div>'
    + '<div class="card2"><h2>📍 أين يتوفر العرض؟</h2><div class="omap"><canvas id="omap"></canvas></div><div class="cities2">' + (cs.length ? cs.map(function (c) { return '<a href="offers.html" data-oc="' + c + '">' + c + '</a>'; }).join("") : '<span class="muted">جميع الفروع / التوصيل داخل الدولة</span>') + '</div>' + (o.lat ? '<a class="btn btn-line btn-sm" style="align-self:flex-start" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(o.store_ar + " " + (o.branch_example || cs[0] || "")) + '">افتح الفرع في خرائط Google ↗</a>' : '') + '<span class="note2">الموقع على الخريطة تقريبي (مركز المدينة أو الحي).</span></div></div></div>';
  $("#omore").innerHTML = O.filter(function (x) { return x.store_ar === o.store_ar && x.id !== o.id && (!window.MIGOFFOK || MIGOFFOK(x)); }).slice(0, 5).map(offCard).join("");
  document.addEventListener("click", function (e) { var a = e.target.closest("[data-oc]"); if (a) { try { sessionStorage.setItem("mig-oc" + "ity", a.dataset.oc); } catch (x) {} } });
  /* small map: Qatar outline + offer location */
  (function () { var c = $("#omap"); if (!c || !window.WORLD) return; var r = c.getBoundingClientRect(), d = devicePixelRatio || 1; c.width = r.width * d; c.height = r.height * d; var x = c.getContext("2d"); x.scale(d, d); var W = r.width, H = r.height, B = [50.6, 24.4, 51.8, 26.25];
    function m(lat) { return Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)); } var y0 = m(B[1]), y1 = m(B[3]), sc = Math.min(W / (B[2] - B[0]), H / ((y1 - y0) * 180 / Math.PI)) * .92, ox = (W - (B[2] - B[0]) * sc) / 2, oy = (H - (y1 - y0) * 180 / Math.PI * sc) / 2;
    function P(lo, la) { return [W - (ox + (lo - B[0]) * sc) - 0, oy + (y1 - m(la)) * 180 / Math.PI * sc]; }
    function Pm(lo, la) { var p = P(lo, la); return [W - p[0], p[1]]; }
    WORLD.forEach(function (f) { x.beginPath(); f.c.forEach(function (poly) { poly.forEach(function (ring) { ring.forEach(function (pt, i) { var p = Pm(pt[0], pt[1]); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.closePath(); }); }); x.fillStyle = f.id === "634" ? "#8A1538" : "#dcd0d4"; x.fill(); x.strokeStyle = "#fff"; x.lineWidth = .6; x.stroke(); });
    var GEO = window.GEOC || {}; cs.forEach(function (cn) { var g = GEO[cn]; if (!g) return; var p = Pm(g[0], g[1]); x.beginPath(); x.arc(p[0], p[1], 4, 0, 7); x.fillStyle = "rgba(156,111,36,.6)"; x.fill(); });
    if (o.lat) { var p = Pm(o.lon, o.lat); x.beginPath(); x.arc(p[0], p[1], 9, 0, 7); x.fillStyle = "rgba(180,35,24,.25)"; x.fill(); x.beginPath(); x.arc(p[0], p[1], 5, 0, 7); x.fillStyle = "#B42318"; x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 2; x.stroke(); x.font = "700 12px Cairo"; x.fillStyle = "#0F172A"; x.textAlign = "center"; x.fillText(o.branch_example || "", p[0], p[1] - 14); }
  })();
}
(function () { var om = $("#omore"); if (om && !om.innerHTML) om.parentNode.hidden = true; })();  /* no «other offers» heading over an empty row */
window.addEventListener("hashchange", function () { location.reload(); });
''')
