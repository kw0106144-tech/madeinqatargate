# Suppliers directory (suppliers.html) and retail outlets (outlets.html)
SEL_CSS = COMMON_CSS + '''
.sgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 14px; }
.sc { display: flex; flex-direction: column; gap: 6px; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 16px; color: var(--fg); transition: transform .2s ease, border-color .2s ease, box-shadow .2s ease; }
.sc:hover { transform: translateY(-3px); border-color: var(--green); box-shadow: 0 16px 28px -22px rgba(0,0,0,.5); }
.sc .top { display: flex; gap: 12px; align-items: center; }
.sc .l { width: 60px; height: 60px; border-radius: 12px; flex: none; background: #fff center / contain no-repeat; border: 1px solid var(--line); display: grid; place-items: center; font-weight: 900; color: var(--green); font-size: 1.4rem; }
.sc .l.sp { background-size: 1000% 1000%; }
.sc h3 { font-size: .98rem; line-height: 1.45; margin: 0; }
.sc small { color: var(--muted); font-size: .8rem; }
.sc p { font-size: .84rem; color: var(--muted); line-height: 1.7; margin: 0; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.sc .go { margin-top: auto; font-weight: 800; color: var(--green); font-size: .86rem; }
.stools { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
.stools input, .stools select { font: inherit; border: 1px solid var(--line); border-radius: 10px; padding: 9px 12px; background: var(--surface); color: var(--fg); min-width: 180px; }
.stools input { flex: 1; }
.ostore { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
.os { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; overflow: hidden; display: flex; flex-direction: column; }
.os .hd { padding: 16px 18px; background: linear-gradient(135deg, var(--green), #0b5a31); color: #fff; }
.os .hd h3 { margin: 0; font-size: 1.1rem; } .os .hd small { opacity: .85; }
.os .pr { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; padding: 14px; }
.os .pr a { display: block; aspect-ratio: 1; border-radius: 10px; border: 1px solid var(--line); background: #fff center / contain no-repeat; }
.os .ft { padding: 0 16px 16px; display: flex; gap: 8px; flex-wrap: wrap; margin-top: auto; }
.os .ft .btn { flex: 1; justify-content: center; }
.os .stat { display: flex; gap: 14px; padding: 0 18px; font-size: .84rem; color: var(--muted); } .os .stat b { color: var(--fg); }
'''
PAGES['suppliers'] = ('الموردون والموزعون في قطر – صنع في قطر', 'factories', SEL_CSS, '''%HERO%
<main class="wrap pbody2" id="top">
  <div class="stools"><input type="search" id="sq" placeholder="ابحث باسم المورد أو المنتج…" aria-label="بحث"><select id="ss" aria-label="القطاع"><option value="">كل القطاعات</option></select><select id="se" aria-label="البلدية"><option value="">كل البلديات</option></select></div>
  <p class="muted" id="scnt" style="margin-bottom:12px"></p>
  <div class="sgrid" id="sgrid"></div>
</main>
''', r'''
var EMN = { DOH: "الدوحة", RAY: "الريان", WAK: "الوكرة", KHO: "الخور والذخيرة", SHA: "الشمال", USL: "أم صلال", DAA: "الضعاين", SHH: "الشحانية" };
var L = (window.MIGOLDFAC || []).map(function (o, i) { return [o, i]; }).filter(function (a) { return a[0][3] !== "مصنع"; });
function pos(c) { return (c % 10) * 100 / 9 + "% " + Math.floor(c / 10) * 100 / 9 + "%"; }
function esc(t) { return String(t || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
var secs = []; L.forEach(function (a) { if (secs.indexOf(a[0][1]) < 0) secs.push(a[0][1]); });
$("#ss").innerHTML += secs.sort().map(function (x) { return "<option>" + esc(x) + "</option>"; }).join("");
$("#se").innerHTML += Object.keys(EMN).map(function (k) { return '<option value="' + k + '">' + EMN[k] + '</option>'; }).join("");
function render() {
  var q = $("#sq").value.trim().toLowerCase(), s = $("#ss").value, e = $("#se").value;
  var l = L.filter(function (a) { var o = a[0]; return (!s || o[1] === s) && (!e || o[10] === e) && (!q || (o[0] + " " + o[1] + " " + (o[9] || []).join(" ") + " " + o[8]).toLowerCase().indexOf(q) > -1); });
  if (!L.length) { $(".stools").style.display = "none"; $("#scnt").textContent = ""; $("#sgrid").innerHTML = '<div class="card2 emp" style="grid-column:1/-1;text-align:center;padding:28px 18px;display:flex;flex-direction:column;gap:10px;align-items:center"><b style="font-size:1.05rem">🏢 لا يوجد موردون مسجّلون في المنصة بعد</b><p class="muted" style="margin:0;max-width:600px;line-height:1.8">الموردون والشركات التجارية وشركات الخدمات الصناعية يظهرون هنا فور تسجيلهم في المنصة، أمام المصانع والمشترين.</p><span style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><a class="btn btn-green" href="register.html">سجّل شركتك لتظهر هنا ←</a><a class="btn btn-line" href="factories.html">تصفّح دليل المصانع</a></span></div>'; return; }  /* nobody registered yet: say so, with the way in */
  $("#scnt").textContent = l.length + " مورداً";
  $("#sgrid").innerHTML = l.map(function (a) { var o = a[0]; return '<a class="sc" href="' + (window.MIGPROF ? MIGPROF("m", a[1]) : "company.html#" + a[1]) + '"><span class="top"><span class="l' + (o[5] >= 0 ? ' sp" style="background-image:url(img/old/lg' + o[5] + '.jpg);background-position:' + pos(o[6]) + '">' : '">' + esc(o[0].charAt(0))) + '</span><span style="min-width:0"><h3>' + esc(o[0]) + '</h3><small>🏷️ ' + esc(o[1]) + ' · 📍 ' + esc(EMN[o[10]] || o[2]) + '</small></span></span><p>' + esc(o[8] || "") + '</p><span class="go">ملف المورد ←</span></a>'; }).join("") || '<div class="card2">لا توجد نتائج مطابقة.</div>';
}
["#sq", "#ss", "#se"].forEach(function (id) { $(id).addEventListener(id === "#sq" ? "input" : "change", render); });
render();
''')
HEROS['suppliers'] = ('m3.jpg', '<a href="factories.html">دليل المصانع</a> › الموردون', 'الموردون', 'الموردون والشركات التجارية المسجّلة في منصة صنع في قطر: مواد خام ومعدات وخدمات صناعية من البلديات الثماني.', '<a class="btn btn-gold" href="register.html">سجّل كمورد ←</a>')

PAGES['outlets'] = ('منافذ بيع المنتجات القطرية – صنع في قطر', 'market', SEL_CSS, '''%HERO%
<main class="wrap pbody2" id="top">
  <p class="muted" style="margin-bottom:14px">منافذ البيع بالتجزئة والجمعيات التعاونية التي تعرض منتجات مصنوعة في قطر، مع أحدث العروض المرصودة على منتجات المصانع الوطنية.</p>
  <div class="ostore" id="ost"></div>
</main>
''', r'''
var O = window.MIGOFFERS || [], G = {}, OUT = window.MIGOUTLETS || null;
/* the stores (data/offers.js MIGOUTLETS, kept by tools/daily_media/merge.py): a store stays listed when its offers have all ended and
   been removed from the data; its link is the retailer's OWN site, never the page an offer was read on */
(OUT || []).forEach(function (s) { var k = s.store_ar || s.store_en; if (k && !G[k]) G[k] = { n: k, en: s.store_en, c: (s.cities_ar || []).slice(), items: [], site: s.site || "" }; });
O.forEach(function (o) { var k = o.store_ar || o.store_en; if (!G[k]) G[k] = { n: k, en: o.store_en, c: [], items: [], site: "" }; var g = G[k]; if (!window.MIGOFFOK || MIGOFFOK(o)) g.items.push(o);  /* only the offers still valid */ (o.cities_ar || []).forEach(function (c) { if (g.c.indexOf(c) < 0) g.c.push(c); }); if (!OUT && !g.site && o.source_url) { try { g.site = new URL(o.source_url).origin; } catch (x) {} } });
function esc(t) { return String(t || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
var S = Object.keys(G).map(function (k) { return G[k]; }).sort(function (a, b) { return b.items.length - a.items.length; });
$("#ost").innerHTML = S.map(function (g) { var made = g.items.filter(function (o) { return o.made_in_qatar; }).length, best = Math.max.apply(null, g.items.map(function (o) { return o.discount_pct || 0; }));
  return '<div class="os"><div class="hd"><h3>🏬 ' + esc(g.n) + '</h3><small>' + esc(g.en || "") + (g.c.length ? ' · 📍 ' + esc(g.c.join("، ")) : '') + '</small></div>'
    + '<div class="pr">' + g.items.slice(0, 8).map(function (o) { return '<a href="offer.html#' + esc(o.id) + '" title="' + esc(o.product_ar) + '" style="background-image:url(' + esc(o.img || o.image_file) + ')"></a>'; }).join("") + '</div>'
    /* an outlet whose recorded offers have all ended says so: no «0 عرضاً · 0 منتج قطري» */
    + (g.items.length ? '<div class="stat"><span><b>' + g.items.length + '</b> عرضاً</span>' + (made ? '<span><b>' + made + '</b> منتج قطري</span>' : '') + (best > 0 ? '<span>خصم حتى <b>' + best + '%</b></span>' : '') + '</div>' : '<div class="stat"><span>لا توجد عروض سارية مرصودة حالياً</span></div>')
    + '<div class="ft" style="margin-top:12px"><a class="btn btn-green" href="offers.html">عروض المنفذ ←</a>' + (g.site ? '<a class="btn btn-line" href="' + esc(g.site) + '" target="_blank" rel="noopener">موقع المنفذ ↗</a>' : '') + '</div></div>'; }).join("") || '<div class="card2 emp" style="grid-column:1/-1;text-align:center;padding:28px 18px;display:flex;flex-direction:column;gap:10px;align-items:center"><b style="font-size:1.05rem">🏬 لا توجد منافذ بيع مسجّلة في المنصة بعد</b><p class="muted" style="margin:0;max-width:600px;line-height:1.8">منافذ البيع والجمعيات التعاونية تظهر هنا مع عروضها على المنتجات الوطنية فور تسجيلها في المنصة.</p><span style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><a class="btn btn-green" href="register.html">سجّل منفذ البيع ليظهر هنا ←</a><a class="btn btn-line" href="market.html">تصفّح السوق</a></span></div>';
''')
HEROS['outlets'] = ('m2.jpg', '<a href="market.html">السوق</a> › منافذ البيع', 'منافذ البيع', 'الهايبر ماركت والجمعيات التعاونية التي تبيع المنتج القطري، وعروضها الحالية على منتجات المصانع الوطنية.', '<a class="btn btn-gold" href="register.html">سجّل منفذ البيع ←</a>')
