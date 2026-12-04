# Company profile page: company.html#<index in MIGOLDFAC> (companies imported from the old site's directory: DATA, not members) and company.html#x-<slug> (the
# public-source directory companies of data/factories.js MIGFAC, with their official contacts: owner decision 2026-11-28)
PAGES['company'] = ('ملف المصنع – صنع في قطر', 'factories', COMMON_CSS + '''
.cph .lgx { width: 112px; height: 112px; border-radius: 22px; background: #fff; box-shadow: 0 14px 30px -14px rgba(0,0,0,.6); display: grid; place-items: center; overflow: hidden; flex: none; border: 3px solid #fff; }
.cph .lgx i { display: block; width: 100%; height: 100%; background-size: 1000% 1000%; background-repeat: no-repeat; }
.cph .lgx b { font-size: 2.6rem; color: var(--green); }
.cph .row { display: flex; gap: 18px; align-items: center; flex-wrap: wrap; }
.cph .chips { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
.cph .chips span { background: rgba(255,255,255,.16); color: #fff; border-radius: 999px; padding: 4px 12px; font-size: .82rem; font-weight: 700; }
.cpg { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 18px; align-items: start; }
.cpg .card2 h2 { font-size: 1.12rem; margin-bottom: 10px; }
.cpg .desc { line-height: 1.95; font-size: .98rem; }
.pgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.pgrid .pi { border: 1px solid var(--line); border-radius: 14px; overflow: hidden; background: var(--surface); display: flex; flex-direction: column; color: var(--fg); }
.pgrid .pi .im { aspect-ratio: 1; background-size: cover; background-position: center; background-color: #fff; }
.pgrid .pi .im.sp { background-size: 1000% 1000%; background-repeat: no-repeat; }
.pgrid .pi .im.lgf { display: grid; place-items: center; background: #fff; border-bottom: 1px solid var(--line); }
.pgrid .pi .im.lgf i { display: block; width: 58%; aspect-ratio: 1; background-size: 1000% 1000%; background-repeat: no-repeat; }
.pgrid .pi b { padding: 8px 10px 10px; font-size: .84rem; line-height: 1.5; }
.cpf { display: grid; grid-template-columns: auto 1fr; gap: 8px 14px; margin: 0; font-size: .9rem; }
.cpf dt { color: var(--muted); } .cpf dd { margin: 0; font-weight: 700; }
.cpa { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
.cpa .btn { width: 100%; justify-content: center; }
.sim { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
.sim a { display: flex; gap: 10px; align-items: center; border: 1px solid var(--line); border-radius: 14px; padding: 10px; background: var(--surface); color: var(--fg); transition: border-color .2s ease, transform .2s ease; }
.sim a:hover { border-color: var(--green); transform: translateY(-2px); }
.sim .l { width: 52px; height: 52px; border-radius: 10px; flex: none; background-size: 1000% 1000%; background-repeat: no-repeat; background-color: #fff; border: 1px solid var(--line); display: grid; place-items: center; font-weight: 900; color: var(--green); }
.sim b { font-size: .86rem; line-height: 1.45; display: block; } .sim small { color: var(--muted); font-size: .76rem; }
.vbadge { display: inline-flex; gap: 6px; align-items: center; background: var(--green-soft, #e8f5ee); color: var(--green); border-radius: 999px; padding: 4px 12px; font-weight: 800; font-size: .82rem; }
@media (max-width: 900px) { .cpg { grid-template-columns: 1fr; } .cph .lgx { width: 84px; height: 84px; } }
''', '''
<section class="phero cph"><span class="bg" id="cpBg" style="background-image:url(img/m0.jpg)"></span><div class="wrap"><nav class="crumb"><a href="home.html">الرئيسية</a> › <a href="factories.html">دليل المصانع</a></nav>
  <div class="row"><span class="lgx" id="cpLg"><b>م</b></span><div style="min-width:0"><h1 id="cpT" style="margin:0">ملف المصنع</h1><div class="chips" id="cpC"></div></div></div>
</div></section>
<main class="wrap pbody2" id="top"><div id="cpD"></div></main>
''', r'''
var F = window.MIGOLDFAC || [], id = parseInt((location.hash || "").slice(1), 10), TO_ = window.MIGOLDFAC_TO || {};
/* a removed duplicate listing (data/oldfac.js MIGOLDFAC_TO): its old company#N opens the record that was kept */
if (!F[id] && TO_[id] != null) { id = TO_[id]; try { history.replaceState(null, "", "#" + id); } catch (e) {} }
var o = F[id];
var EMN = { DOH: "الدوحة", RAY: "الريان", WAK: "الوكرة", KHO: "الخور والذخيرة", SHA: "الشمال", USL: "أم صلال", DAA: "الضعاين", SHH: "الشحانية" };
var COVER = [["الغذائية", "m2"], ["الأغذية", "m2"], ["مواد البناء", "m3"], ["الأسمنت", "m3"], ["الحديد", "m4"], ["الألمنيوم", "m4"], ["المعادن", "m4"], ["البتروكيماويات", "m1"], ["الكيماويات", "m1"], ["النفط", "m1"], ["الأدوية", "e1"], ["الطبية", "e1"], ["الكهرباء", "e2"], ["التكييف", "e2"], ["الإلكترونيات", "e2"], ["البلاستيك", "m3"], ["الأثاث", "m0"], ["الزجاج", "m0"], ["الخرسانة", "m3"], ["الرخام", "m3"], ["المياه", "m2"], ["المخابز", "m2"], ["الزراعة", "m2"]];
function cover(s) { for (var i = 0; i < COVER.length; i++) if ((s || "").indexOf(COVER[i][0]) > -1) return COVER[i][1]; return "e3"; }
function pos(c) { return (c % 10) * 100 / 9 + "% " + Math.floor(c / 10) * 100 / 9 + "%"; }
function lgStyle(x) { return x[5] >= 0 ? "background-image:url(img/old/lg" + x[5] + ".jpg);background-position:" + pos(x[6]) : ""; }
function esc(t) { return String(t || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
/* a public-source directory company (data/factories.js MIGFAC): company.html#x-<slug>. Its OFFICIAL contacts only (owner decision
   2026-11-28): the switchboard phone, the generic company e-mail on its own domain and the website, as its own pages publish them,
   with the pages they come from. Never a person's name, mobile or e-mail. */
var XS = /^#x-/.test(location.hash || "") ? decodeURIComponent(location.hash.slice(3)) : "", XF = null;
if (XS) (window.MIGFAC || []).forEach(function (f) { if (f && f.slug === XS) XF = f; });
/* «هل هذه منشأتك؟» (owner 2026-12-04 «مفيش حساب من غير دفع»): the company claims its profile AT REGISTRATION — register.html with the
   profile's path and name; the account opens after payment and the team verifies the claim */
function CLAIMURL(k, v, nm) {
  var p = window.MIGFACURL && MIGFACURL[k] && MIGFACURL[k][String(v)];
  var ref = "/" + (p || (k === "x" ? "company.html#x-" + v : "company.html#" + v));
  return "register.html?claim=" + encodeURIComponent(ref) + "&n=" + encodeURIComponent(String(nm || "").slice(0, 160)) + "#form";
}
var ENP = window.MIGLANG === "en";
function TP(a, e) { return ENP ? e : a; }
function CLAIMBOX(k, v, nm) {
  return '<div class="card2"><h2>' + TP("هل هذه منشأتك؟", "Is this your company?") + '</h2><p class="muted" style="font-size:.88rem">' + TP("سجّل شركتك واختر باقتك وادفع الرسوم؛ يُفتح حسابك بعد الدفع، ويتحقق فريق المنصة من ملكيتك للملف، ثم تحدّث بياناتك وتضيف منتجاتك وشهاداتك وصورك حسب باقتك.", "Register your company, choose a package and pay; your account opens after payment and the platform team verifies that the profile is yours, then you update your data and add products, certificates and photos as your package allows.") + '</p><a class="btn btn-gold" style="width:100%;justify-content:center;margin-top:8px" href="' + CLAIMURL(k, v, nm).replace(/"/g, "&quot;") + '">' + TP("سجّل منشأتك", "Register your company") + "</a></div>";
}
function XPROF(f) {
  var EN = window.MIGLANG === "en";
  function T(a, e) { return EN ? e : a; }
  function TR(a) { var r = EN && window.MIGTR ? MIGTR(a) : null; return r == null ? a : r; }
  var EMN_EN = { DOH: "Doha", RAY: "Al Rayyan", WAK: "Al Wakrah", KHO: "Al Khor and Al Thakhira", SHA: "Al Shamal", USL: "Umm Salal", DAA: "Al Daayen", SHH: "Al Shahaniya" };
  var CN = { "Kitemark": ["علامة كايت مارك من BSI", "BSI Kitemark"], "Halal": ["شهادة حلال", "Halal certified"],
    "GMP": ["ممارسات التصنيع الجيد (GMP)", "Good Manufacturing Practice (GMP)"], "Municipalities Quality Mark": ["علامة الجودة القطرية", "Municipalities Quality Mark"], "FM Approved": ["اعتماد FM", "FM Approved"], "CE": ["علامة CE", "CE marking"],
    "Kosher": ["شهادة كوشر", "Kosher"], 
    "UL": ["مدرجة لدى UL", "UL listed"] };
  function CL(c) { return CN[c] ? CN[c][EN ? 1 : 0] : c; }
  var name = EN ? (f.name_en || f.name_ar) : f.name_ar, em = EN ? EMN_EN[f.region_code] : EMN[f.region_code];
  var city = TR(f.city || ""), sector = TR(f.sector_ar || ""), desc = EN ? (f.description_en || TR(f.description_ar || "")) : (f.description_ar || "");
  var addr = EN ? (f.address_en || "") : (f.address_ar || ""), mk = (EN ? f.export_markets_en : f.export_markets_ar) || [];
  var web = f.website ? "https://" + String(f.website).replace(/^https?:\/\//, "") : "", webT = String(f.website || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
  var tel = f.official_tel || "", mail = f.official_email || "";
  document.title = name + T(" – دليل المصانع | صنع في قطر", " – Factory directory | Made in Qatar Gate");
  $("#cpT").textContent = name;
  $("#cpBg").style.backgroundImage = "url(img/" + cover(f.sector_ar) + ".jpg)";
  $("#cpLg").innerHTML = "<b>" + esc((EN && f.name_en ? f.name_en : f.name_ar.replace(/^(مصنع|شركة|الشركة|مؤسسة)\s+/, "")).charAt(0)) + "</b>";
  $("#cpC").setAttribute("translate", "no");
  $("#cpC").innerHTML = "<span>🏷️ " + esc(sector) + "</span><span>🏭 " + T("مصنع", "Factory") + "</span><span>📍 " + esc(em || city) + "</span><span>" + T("بيانات من مصادر عامة – غير مسجّل في المنصة", "Public-source data – not registered on the platform") + "</span>";
  var prods = (f.main_products_ar || []).map(function (p) { return '<a class="chip chip-gray" href="market.html" data-q="' + esc(p) + '">' + esc(TR(p)) + "</a>"; }).join(" ");
  var facts = "";
  if (f.founded) facts += "<dt>" + T("سنة التأسيس", "Founded") + "</dt><dd>" + esc(f.founded) + "</dd>";
  facts += "<dt>" + T("الموقع", "Location") + "</dt><dd>" + esc(city) + (em && city.indexOf(em) < 0 ? " · " + esc(em) : "") + "</dd>";
  if (addr) facts += "<dt>" + T("العنوان", "Address") + "</dt><dd>" + esc(addr) + "</dd>";
  if (f.certifications && f.certifications.length) facts += "<dt>" + T("الشهادات والاعتمادات", "Certifications") + "</dt><dd>" + f.certifications.map(function (c) { return esc(CL(c)); }).join(T("، ", ", ")) + "</dd>";
  if (mk.length) facts += "<dt>" + T("أسواق التصدير", "Export markets") + "</dt><dd>" + mk.map(esc).join(T("، ", ", ")) + "</dd>";
  var srcs = (f.sources && f.sources.length ? f.sources : [f.source_url]).filter(function (u) { return /^https?:\/\//.test(u || ""); });
  var sHtml = '<ul style="margin:0;padding-inline-start:18px;display:flex;flex-direction:column;gap:4px;font-size:.84rem">' + srcs.map(function (u) { return '<li><a href="' + esc(u) + '" target="_blank" rel="nofollow noopener" dir="ltr" style="word-break:break-all">' + esc(u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")) + "</a></li>"; }).join("") + "</ul>";
  var oc = "";
  if (tel) oc += "<dt>" + T("الهاتف", "Phone") + '</dt><dd><a href="tel:' + esc(tel.replace(/[^\d+]/g, "")) + '" dir="ltr">' + esc(tel) + "</a></dd>";
  if (mail) oc += "<dt>" + T("البريد", "E-mail") + '</dt><dd><a href="mailto:' + esc(mail) + '" dir="ltr">' + esc(mail) + "</a></dd>";
  if (web) oc += "<dt>" + T("الموقع", "Website") + '</dt><dd><a href="' + esc(web) + '" target="_blank" rel="nofollow noopener" dir="ltr" style="word-break:break-all">' + esc(webT) + "</a></dd>";
  var ocHtml = '<div class="card2" id="cpOfficial"><h2>' + T("بيانات التواصل الرسمية", "Official contact details") + "</h2>" + (oc ? '<dl class="cpf">' + oc + "</dl>" + '<p class="muted" style="font-size:.78rem;margin-top:8px">' + T("كما تنشرها الشركة على موقعها الرسمي (هاتف المقسم والبريد العام للشركة فقط).", "As the company publishes them on its official website (switchboard and general company e-mail only).") + "</p>" : '<p class="muted" style="font-size:.88rem">' + T("لم نجد بيانات تواصل رسمية منشورة نستطيع تأكيدها. تواصل عبر المنصة.", "No published official contact details could be confirmed. Contact through the platform.") + "</p>") + "</div>";
  var sim = (window.MIGFAC || []).filter(function (x) { return x && x !== f && x.slug && x.sector_ar === f.sector_ar; }).slice(0, 8);
  var simHtml = sim.length ? '<div class="sim">' + sim.map(function (x) { return '<a href="company.html#x-' + encodeURIComponent(x.slug) + '"><span class="l">' + esc((EN && x.name_en ? x.name_en : x.name_ar).charAt(0)) + '</span><span style="min-width:0"><b>' + esc(EN && x.name_en ? x.name_en : x.name_ar) + "</b><small>" + esc(EN ? EMN_EN[x.region_code] || "" : EMN[x.region_code] || x.city) + "</small></span></a>"; }).join("") + "</div>" : "";
  $("#cpD").setAttribute("translate", "no");
  $("#cpD").innerHTML = '<div class="cpg"><div style="display:flex;flex-direction:column;gap:16px;min-width:0">'
    + '<div class="card2"><h2>' + T("عن المنشأة", "About the company") + '</h2><p class="desc">' + esc(desc) + "</p></div>"
    + '<div class="card2"><h2>' + T("المنتجات", "Products") + '</h2><div style="display:flex;flex-wrap:wrap;gap:6px">' + (prods || '<span class="muted">—</span>') + "</div></div>"
    + '<div class="card2"><h2>' + T("معلومات المنشأة", "Company facts") + '</h2><dl class="cpf">' + facts + "</dl></div>"
    + '<div class="card2"><h2>' + T("المصادر", "Sources") + '</h2><p class="muted" style="font-size:.82rem;margin-bottom:6px">' + T("كل معلومة في هذا الملف من هذه الصفحات العامة.", "Every item on this profile comes from these public pages.") + "</p>" + sHtml + "</div>"
    + (simHtml ? '<div class="card2"><h2>' + T("منشآت في نفس القطاع", "Companies in the same sector") + "</h2>" + simHtml + "</div>" : "")
    + '</div><aside style="display:flex;flex-direction:column;gap:14px">' + ocHtml
    + '<div class="card2"><span class="vbadge" style="background:var(--sunken);color:var(--muted)">' + T("بيانات من مصادر عامة – غير مسجّل في المنصة", "Public-source data – not registered on the platform") + '</span><div class="cpa"><a class="btn btn-green" href="contact.html#rfq-form" id="cpRfq">📝 ' + T("اطلب عرض سعر عبر المنصة", "Request a quote through the platform") + '</a><button class="btn btn-line" type="button" id="cpShare">🔗 ' + T("نسخ رابط الملف", "Copy the profile link") + "</button></div></div>"
    + CLAIMBOX("x", f.slug, f.name_ar)
    + "</aside></div>";
  $("#cpRfq").addEventListener("click", function () { try { sessionStorage.setItem("mig-rfq-to", f.name_ar); } catch (x) {} });
  $("#cpShare").addEventListener("click", function () { var u = location.href; try { navigator.clipboard.writeText(u); } catch (x) {} this.textContent = T("✓ تم نسخ الرابط", "✓ Link copied"); });
  document.addEventListener("click", function (e) { var a = e.target.closest(".chip[data-q]"); if (a) try { sessionStorage.setItem("mig-mq", a.dataset.q); } catch (x) {} });
  var ld = { "@context": "https://schema.org", "@type": "Organization", name: f.name_en || f.name_ar, alternateName: f.name_ar, description: f.description_en || f.description_ar,
    address: { "@type": "PostalAddress", addressLocality: TR(f.city || ""), addressRegion: EMN_EN[f.region_code] || "", addressCountry: "QA" } };
  if (f.address_en) ld.address.streetAddress = f.address_en;
  if (web) ld.url = web;
  if (tel) ld.telephone = tel;
  if (mail) ld.email = mail;
  if (f.founded) ld.foundingDate = f.founded;
  if (f.certifications && f.certifications.length) ld.hasCredential = f.certifications.map(function (c) { return { "@type": "EducationalOccupationalCredential", credentialCategory: "certification", name: CN[c] ? CN[c][1] : c }; });
  if (f.main_products_ar && f.main_products_ar.length) ld.knowsAbout = f.main_products_ar.map(function (p) { var r = window.MIGTR ? MIGTR(p) : null; return r || p; });
  window.__seoDone = 1; setTimeout(function () { if (window.MIGSEO) MIGSEO(document.title, desc.slice(0, 155), ld); }, 0);
}
/* the static page of this company (profiles.part.py → /fac-paths.js): the canonical address and a link to it */
function PERMA(k, v) {
  var p = window.MIGFACURL && MIGFACURL[k] && MIGFACURL[k][String(v)]; if (!p) return;
  var u = "https://madeinqatar.qa/" + p;
  setTimeout(function () { var c = document.querySelector('link[rel="canonical"]'); if (c) c.setAttribute("href", u); var m = document.querySelector('meta[property="og:url"]'); if (m) m.setAttribute("content", u); }, 60);
  var cpa = document.querySelector(".cpa"); if (cpa) cpa.insertAdjacentHTML("beforeend", '<a class="btn btn-line" href="' + p + '">📄 ' + (window.MIGLANG === "en" ? "The company's page" : "صفحة المنشأة") + '</a>');
}
if (XF) { XPROF(XF); PERMA("x", XF.slug); }
else if (!o) { $("#cpD").innerHTML = '<div class="card2">لم يُعثر على المنشأة. <a href="factories.html">ارجع إلى دليل المصانع ←</a></div>'; }
else {
  var em = EMN[o[10]] || "", city = o[2] || "دولة قطر";
  document.title = o[0] + " – دليل المصانع | صنع في قطر";
  $("#cpT").textContent = o[0];
  $("#cpBg").style.backgroundImage = "url(img/" + cover(o[1]) + ".jpg)";
  $("#cpLg").innerHTML = o[5] >= 0 ? '<i role="img" aria-label="شعار ' + esc(o[0]) + '" style="' + lgStyle(o) + '"></i>' : '<b>' + esc(o[0].replace(/^(مصنع|شركة|الشركة|مؤسسة)\s+/, "").charAt(0)) + '</b>';
  $("#cpC").innerHTML = '<span>🏷️ ' + esc(o[1]) + '</span><span>' + (o[3] === "مصنع" ? "🏭 مصنع" : "🏢 " + esc(o[3])) + '</span><span>📍 ' + esc(em || city) + '</span><span>' + TP("منشأة في الدليل", "Listed in the directory") + '</span>';
  /* product photos: match the member's product names with the platform's product listings */
  var PIMG = {}; (window.MIGOLDP || []).forEach(function (p) { if (p[3] >= 0 && !PIMG[p[0]]) PIMG[p[0]] = p; });
  var own = (window.MIGOLDP || []).map(function (p, i) { return [p, i]; }).filter(function (a) { return window.MIGP2F && MIGP2F[a[1]] && MIGP2F[a[1]] === o[7] && a[0][3] >= 0; });
  var prods = own.length ? own.map(function (a) { return [a[0][0], a[0]]; }) : (o[9] || []).map(function (n) { var p = PIMG[n], k; if (!p) for (k in PIMG) { if (k.indexOf(n) > -1 || n.indexOf(k) > -1) { p = PIMG[k]; break; } } return [n, p]; });
  var cv = cover(o[1]);
  var pHtml = prods.length ? '<div class="pgrid">' + prods.map(function (x) { var p = x[1]; return '<a class="pi" href="market.html" data-q="' + esc(x[0]) + '"><span class="im' + (p ? ' sp" style="background-image:url(img/old/pr' + p[3] + '.jpg);background-position:' + pos(p[4]) + '"' : o[5] >= 0 ? ' lgf"><i style="' + lgStyle(o) + '"></i' : '" style="background-image:url(img/' + cv + '.jpg)"') + '></span><b>' + esc(x[0]) + '</b></a>'; }).join("") + '</div>' : '<p class="muted">تُضاف منتجات المنشأة من لوحة المصنع.</p>';
  var sim = F.map(function (x, i) { return [x, i]; }).filter(function (a) { return a[1] !== id && a[0][1] === o[1]; }).sort(function (a, b) { return (b[0][5] >= 0) - (a[0][5] >= 0); }).slice(0, 8);
  var sHtml = sim.length ? '<div class="sim">' + sim.map(function (a) { var x = a[0]; return '<a href="company.html#' + a[1] + '"><span class="l" style="' + lgStyle(x) + '">' + (x[5] >= 0 ? "" : esc(x[0].charAt(0))) + '</span><span style="min-width:0"><b>' + esc(x[0]) + '</b><small>' + esc(EMN[x[10]] || x[2]) + '</small></span></a>'; }).join("") + '</div>' : '';
  $("#cpD").innerHTML = '<div class="cpg"><div style="display:flex;flex-direction:column;gap:16px;min-width:0">'
    + '<div class="card2"><h2>عن المنشأة</h2><p class="desc">' + esc(o[8] || TP("منشأة في دليل منصة صنع في قطر.", "A company listed in the Made in Qatar Gate directory.")) + '</p></div>'
    + '<div class="card2"><h2>المنتجات والخدمات</h2>' + pHtml + '</div>'
    + (sHtml ? '<div class="card2"><h2>منشآت في نفس القطاع</h2>' + sHtml + '</div>' : '')
    + '</div><aside style="display:flex;flex-direction:column;gap:14px">'
    + '<div class="card2"><span class="vbadge" style="background:var(--sunken);color:var(--muted)">' + TP("منشأة في الدليل", "Listed in the directory") + '</span><dl class="cpf" style="margin-top:12px"><dt>القطاع</dt><dd>' + esc(o[1]) + '</dd><dt>النوع</dt><dd>' + esc(o[3]) + '</dd><dt>الموقع</dt><dd>' + esc(city) + '</dd>' + (em ? '<dt>البلدية</dt><dd>' + em + '</dd>' : '') + '<dt>المنتجات</dt><dd>' + (o[9] || []).length + '</dd></dl>'
    + '<div class="cpa"><a class="btn btn-green" href="contact.html#rfq-form" id="cpRfq">📝 اطلب عرض سعر من المنشأة</a>' + (o[7] && !(window.MIGOWN && MIGOWN(o[7])) ? '<a class="btn btn-line" href="' + esc(o[7]) + '" target="_blank" rel="noopener">الصفحة على موقع المنصة ↗</a>' : '') + '<button class="btn btn-line" type="button" id="cpShare">🔗 نسخ رابط الملف</button></div></div>'
    + CLAIMBOX("m", id, o[0])
    + '</aside></div>';
  $("#cpRfq").addEventListener("click", function () { try { sessionStorage.setItem("mig-rfq-to", o[0]); } catch (x) {} });
  $("#cpShare").addEventListener("click", function () { var u = location.href; try { navigator.clipboard.writeText(u); } catch (x) {} this.textContent = "✓ تم نسخ الرابط"; });
  document.addEventListener("click", function (e) { var a = e.target.closest(".pi[data-q]"); if (a) try { sessionStorage.setItem("mig-mq", a.dataset.q); } catch (x) {} });
  window.__seoDone = 1; setTimeout(function () { if (window.MIGSEO) MIGSEO(document.title, (o[8] || o[0]).slice(0, 155), { "@context": "https://schema.org", "@type": "Organization", name: o[0], address: { "@type": "PostalAddress", addressLocality: city, addressCountry: "QA" } }); }, 0);
}
if (!XF && o) PERMA("m", id);
window.addEventListener("hashchange", function () { location.reload(); window.scrollTo(0, 0); });
''')
