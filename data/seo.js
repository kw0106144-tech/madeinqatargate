/* SEO toolkit loaded on every page.
   1) MIGSEOCFG: analytics / tag managers / webmaster verification — fill the IDs on the live site; nothing loads while an ID is empty.
   2) Section structured data (JSON-LD) built from what each page shows: ItemList, Product, Organization, GovernmentService/Tender,
      Project, NewsArticle, VideoObject, Event, FAQPage, Place … so every section is understood by search engines. */
window.MIGSEOCFG = {
  google_site_verification: "",   // Google Search Console
  bing_verification: "",          // Bing Webmaster Tools (msvalidate.01)
  yandex_verification: "",        // Yandex Webmaster
  facebook_domain_verification: "",
  pinterest_verification: "",
  gtm: "",                        // Google Tag Manager  GTM-XXXXXXX
  ga4: "",                        // Google Analytics 4  G-XXXXXXXXXX
  google_ads: "",                 // AW-XXXXXXXXX
  clarity: "",                    // Microsoft Clarity
  meta_pixel: "",                 // Meta (Facebook/Instagram) Pixel
  snap_pixel: "",                 // Snapchat Pixel (Qatar / GCC)
  tiktok_pixel: "",               // TikTok Pixel
  linkedin_partner: "",           // LinkedIn Insight Tag
  x_pixel: "",                    // X (Twitter) Pixel
  hotjar: ""                      // Hotjar site id
};
(function () {
  var C = window.MIGSEOCFG, H = document.head;
  function meta(n, v, prop) { if (!v) return; var m = document.createElement("meta"); m.setAttribute(prop ? "property" : "name", n); m.content = v; H.appendChild(m); }
  meta("google-site-verification", C.google_site_verification); meta("msvalidate.01", C.bing_verification); meta("yandex-verification", C.yandex_verification);
  meta("facebook-domain-verification", C.facebook_domain_verification); meta("p:domain_verify", C.pinterest_verification);
  function js(src) { var s = document.createElement("script"); s.async = true; s.src = src; H.appendChild(s); }
  /* Tags only load when an ID is set (the live site). Track key events with MIGTRACK(name, params). */
  if (C.gtm) { window.dataLayer = window.dataLayer || []; dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" }); js("https://www.googletagmanager.com/gtm.js?id=" + C.gtm); }
  if (C.ga4 || C.google_ads) { window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); }; gtag("js", new Date()); if (C.ga4) gtag("config", C.ga4); if (C.google_ads) gtag("config", C.google_ads); js("https://www.googletagmanager.com/gtag/js?id=" + (C.ga4 || C.google_ads)); }
  if (C.clarity) { window.clarity = window.clarity || function () { (clarity.q = clarity.q || []).push(arguments); }; js("https://www.clarity.ms/tag/" + C.clarity); }
  if (C.meta_pixel) { window.fbq = window.fbq || function () { (fbq.q = fbq.q || []).push(arguments); }; fbq("init", C.meta_pixel); fbq("track", "PageView"); js("https://connect.facebook.net/en_US/fbevents.js"); }
  if (C.snap_pixel) { window.snaptr = window.snaptr || function () { (snaptr.q = snaptr.q || []).push(arguments); }; snaptr("init", C.snap_pixel); snaptr("track", "PAGE_VIEW"); js("https://sc-static.net/scevent.min.js"); }
  if (C.tiktok_pixel) { js("https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=" + C.tiktok_pixel); }
  if (C.linkedin_partner) { window._linkedin_partner_id = C.linkedin_partner; js("https://snap.licdn.com/li.lms-analytics/insight.min.js"); }
  if (C.x_pixel) { js("https://static.ads-twitter.com/uwt.js"); }
  if (C.hotjar) { window.hj = window.hj || function () { (hj.q = hj.q || []).push(arguments); }; window._hjSettings = { hjid: C.hotjar, hjsv: 6 }; js("https://static.hotjar.com/c/hotjar-" + C.hotjar + ".js?sv=6"); }
  window.MIGTRACK = function (name, params) { try { if (window.gtag) gtag("event", name, params || {}); if (window.dataLayer) dataLayer.push(Object.assign({ event: name }, params || {})); if (window.fbq) fbq("trackCustom", name, params || {}); if (window.snaptr) snaptr("track", "CUSTOM_EVENT_1"); } catch (e) {} };
  document.addEventListener("click", function (e) { var a = e.target.closest("a,button"); if (!a) return; var t = (a.textContent || "").trim().slice(0, 40), h = a.getAttribute("href") || ""; if (/(^|\/)register(\.html)?([#?]|$)/.test(h) || /سجّل|التسجيل/.test(t)) MIGTRACK("sign_up_click", { label: t }); else if (/wa\.me/.test(h)) MIGTRACK("whatsapp_click"); else if (/طلب سعر|عرض سعر|RFQ/.test(t)) MIGTRACK("rfq_click", { label: t }); else if (/tender|procure|esupply/i.test(h)) MIGTRACK("tender_source_click"); });

  /* ---- section structured data ---- */
  var SITE = "https://madeinqatar.qa/", page = (location.pathname.split("/").pop() || "home").replace(".html", ""), LD = [];
  function abs(u) { return !u ? undefined : /^https?:/.test(u) ? u : SITE + u.replace(/^\.?\//, ""); }
  function txt(el, s) { var x = el.querySelector(s); return x ? x.textContent.trim() : ""; }
  function list(name, items) { if (items.length) LD.push({ "@context": "https://schema.org", "@type": "ItemList", "name": name, "numberOfItems": items.length, "itemListElement": items.slice(0, 50).map(function (it, i) { it.position = i + 1; return it; }) }); }
  function li(type, name, url, extra) { var o = { "@type": "ListItem", "url": abs(url), "item": Object.assign({ "@type": type, "name": name, "url": abs(url) }, extra || {}) }; return o; }
  function build() {
    LD = [];
    var q = function (s) { return [].slice.call(document.querySelectorAll(s)); };
    /* [2026-12-18] market cards have no price, stock or rating, so a nested Product is an invalid Product snippet in Search
       Console («Either offers, review, or aggregateRating should be specified»). A summary list of names is what this page is. */
    if (page === "market") list("منتجات السوق الإلكتروني", q(".pc").map(function (c) { var img = c.querySelector("img"); return { "@type": "ListItem", "name": txt(c, "h3, .t, b") || txt(c, "a"), "url": abs("market.html"), "image": img ? abs(img.getAttribute("src")) : undefined }; }));
    if (page === "offers") list("آخر العروض", (window.MIGOFFERS || []).filter(function (o) { return !window.MIGOFFOK || MIGOFFOK(o); }).map(function (o) { return li("Product", o.product_ar, "offer.html#" + o.id, { image: abs(o.img), brand: o.brand ? { "@type": "Brand", "name": o.brand } : undefined, offers: { "@type": "Offer", price: o.price_aed != null ? o.price_aed : o.price_sar, priceCurrency: "QAR", priceValidUntil: o.valid_to || undefined, seller: { "@type": "Organization", name: o.store_ar } } }); }));
    if (page === "factories") list("دليل المصانع في قطر", q("#grid .fc").map(function (c) { return li("Organization", txt(c, "h3"), "factory.html", { address: { "@type": "PostalAddress", addressCountry: "QA", addressLocality: (txt(c, "small") || "").replace("📍", "").trim() } }); }));
    if (page === "home" || page === "index") { list("مصانع وطنية موثّقة", q("#members .mem").map(function (c) { return li("Organization", txt(c, "h3"), "factory.html"); })); list("آخر العروض", (window.MIGOFFERS || []).slice(0, 12).map(function (o) { return li("Product", o.product_ar, "offer.html#" + o.id, { image: abs(o.img), offers: { "@type": "Offer", price: o.price_aed != null ? o.price_aed : o.price_sar, priceCurrency: "QAR" } }); })); }
    if (page === "dashboard" || page === "region" || page === "radar" || page === "map") { var T = (window.REAL && REAL.tenders) || []; list("المناقصات وطلبات الأسعار", T.slice(0, 50).map(function (t, i) { return li("GovernmentService", t.title_ar, "opportunity.html#" + (window.MIGOPPID ? MIGOPPID(i) : t.ref ? "ET" + t.ref : "MD" + (i + 1)), { provider: t.entity_ar ? { "@type": "GovernmentOrganization", name: t.entity_ar } : undefined, areaServed: t.city || "QA" }); })); }
    if (page === "projects" || page === "project-news") list("مشاريع قطر", ((window.MIG && MIG.PROJECTS) || []).map(function (p) { return li("Project", p[1], "project.html#" + p[0], { location: { "@type": "Place", name: p[3] } }); }));
    if (page === "contractor-leads" || page === "consultant-leads" || page === "leads") list("طلبات المواد", ((window.MIG && MIG.LEADS) || []).map(function (l) { return li("Demand", l[4], "lead.html#" + l[0], { areaServed: l[7] }); }));
    if (page === "winners") list("الشركات الفائزة", ((window.REG && REG.awards) || []).map(function (w) { var c = REG.c(w[3]) || []; return li("Organization", c[1] || w[1], "entity.html#" + (c[0] || "")); }));
    if (page === "cities" || page === "region") list("المناطق الصناعية والحرة", (window.MIGZONES || []).map(function (z) { return li("Place", z.name_ar, "cities.html", { geo: z.lat ? { "@type": "GeoCoordinates", latitude: z.lat, longitude: z.lon } : undefined, containedInPlace: { "@type": "Country", name: "QA" } }); }));
    if (page === "media-center" || page === "news") { var N = (window.REAL && REAL.news) || []; N.slice(0, 20).forEach(function (n) { LD.push({ "@context": "https://schema.org", "@type": "NewsArticle", headline: n.title_ar, description: n.summary_ar, datePublished: n.date, inLanguage: "ar", isBasedOn: n.url, publisher: { "@id": SITE + "#org" } }); }); }
    if (page === "events") ((window.REAL && REAL.events) || []).forEach(function (e) { LD.push({ "@context": "https://schema.org", "@type": "Event", name: e.name_ar, alternateName: e.name_en, description: e.about_ar || undefined, startDate: e.start_date, endDate: e.end_date || e.start_date, eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", eventStatus: "https://schema.org/EventScheduled", location: { "@type": "Place", name: e.venue || e.city, address: { "@type": "PostalAddress", addressLocality: e.city, addressCountry: "QA" } }, organizer: e.organizer ? (function () { var o = { "@type": "Organization", name: e.organizer }, u = e.url || e.source_url; if (u) o.url = u; return o; })() : undefined, url: e.url || e.source_url || undefined, image: SITE + "img/og-cover.jpg" }); });
    var faq = q(".faq details"); if (faq.length) LD.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(function (d) { return { "@type": "Question", name: txt(d, "summary"), acceptedAnswer: { "@type": "Answer", text: txt(d, "p") } }; }) });
    if (page === "register") LD.push({ "@context": "https://schema.org", "@type": "OfferCatalog", name: "باقات التسجيل السنوية", itemListElement: [["تسجيل بيانات الشركة فقط", 4000], ["الباقة الأساسية", 10000], ["الباقة المميزة", 25000], ["الشريك الأساسي", 50000], ["الشريك الاستراتيجي", 100000]].map(function (p) { return { "@type": "Offer", name: p[0], price: p[1], priceCurrency: "QAR", eligibleDuration: { "@type": "QuantitativeValue", value: 1, unitCode: "ANN" }, seller: { "@id": SITE + "#org" } }; }) });
    if (page === "bourse") ((window.REAL && REAL.market) || []).forEach(function (m) { if (m.type === "stock" && m.symbol) LD.push({ "@context": "https://schema.org", "@type": "Corporation", name: m.name_ar, alternateName: m.name_en, tickerSymbol: (m.exchange || "ADX") + ":" + m.symbol }); });
    if (page === "factory") { var fh = document.querySelector("main h1"), fn = fh ? ((fh.childNodes[0] && fh.childNodes[0].nodeType === 3 ? fh.childNodes[0].textContent : fh.textContent) || "").trim() : "", fe = fh && fh.querySelector("small") ? fh.querySelector("small").textContent.trim() : ""; if (fn) LD.push({ "@context": "https://schema.org", "@type": "Organization", name: fn, alternateName: fe || undefined, url: SITE + "factory.html", address: { "@type": "PostalAddress", addressCountry: "QA" }, makesOffer: q("#prods .prod h3").map(function (h) { return { "@type": "Offer", itemOffered: { "@type": "Product", name: h.textContent.trim(), countryOfOrigin: "QA" } }; }) }); }
    q("script[data-sec-ld]").forEach(function (s) { s.remove(); });
    LD.forEach(function (o) { var s = document.createElement("script"); s.type = "application/ld+json"; s.setAttribute("data-sec-ld", "1"); s.textContent = JSON.stringify(o); H.appendChild(s); });
    window.MIGSEC_LD = LD.length;
  }
  if (document.readyState === "complete") setTimeout(build, 1200); else window.addEventListener("load", function () { setTimeout(build, 1200); });
  window.addEventListener("hashchange", function () { setTimeout(build, 1200); });
})();
