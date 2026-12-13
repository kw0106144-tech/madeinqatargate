/* The 8 municipalities of Qatar (since 2014/2015: Doha, Al Rayyan, Al Wakrah, Al Khor and Al Thakhira, Al Shamal, Umm Salal, Al Daayen,
   Al Shahaniya), shared by every page for the geographic split. code, name, short profile, places in it (used to map any city text to
   its municipality; the places were checked on OpenStreetMap, 2026-11-28). */
(function () {
  var L = [
    ["DOH", "الدوحة", "العاصمة ومركز الأعمال والخدمات، وفيها المقار الرئيسية للشركات والجهات الحكومية ومطار حمد الدولي.", ["الدوحة", "الدوحه", "Doha", "الخليج الغربي", "West Bay", "مشيرب", "Msheireb", "السد", "Al Sadd", "مطار حمد", "Hamad International Airport", "Industrial Area", "المنطقة الصناعية بالدوحة"]],
    ["RAY", "الريان", "ثانية البلديات من حيث عدد السكان غرب الدوحة، وتضم المدينة التعليمية وواحة العلوم والتكنولوجيا والمنطقة الصناعية الجديدة.", ["الريان", "Rayyan", "المدينة التعليمية", "Education City", "واحة العلوم", "QSTP", "معيذر", "Muaither", "المنطقة الصناعية الجديدة", "New Industrial Area"]],
    ["WAK", "الوكرة", "قاعدة الصناعات الثقيلة والموانئ جنوب الدوحة: مدينة مسيعيد الصناعية وميناء حمد والمنطقتان الحرتان رأس بوفنطاس وأم الحول ومناطق «مناطق» اللوجستية.", ["الوكرة", "الوكره", "Wakrah", "Wakra", "مسيعيد", "Mesaieed", "ميناء حمد", "Hamad Port", "أم الحول", "Umm Alhoul", "رأس بوفنطاس", "Ras Bufontas", "الوكير", "Wukair", "بركة العوامر", "Birkat Al Awamer", "بوصلبة", "Bu Sulba", "أبا الصليل", "Aba Saleel"]],
    ["KHO", "الخور والذخيرة", "الساحل الشمالي الشرقي، وفيها مدينة رأس لفان الصناعية، مركز إنتاج الغاز الطبيعي المسال وتصديره.", ["الخور", "Al Khor", "الذخيرة", "Thakhira", "رأس لفان", "راس لفان", "Ras Laffan"]],
    ["SHA", "الشمال", "أقصى شمال البلاد، ومركزها مدينة الشمال.", ["الشمال", "Al Shamal", "Madinat ash Shamal", "مدينة الشمال", "الرويس", "Al Ruwais"]],
    ["USL", "أم صلال", "شمال الدوحة، وتضم المناطق اللوجستية في جري السمر وأم شهرين وبو فسيلة.", ["أم صلال", "ام صلال", "Umm Salal", "جري السمر", "Jery Al Samur", "أم شهرين", "Umm Shaharaine", "بو فسيلة", "Bu Fesseela"]],
    ["DAA", "الضعاين", "شمال الدوحة على الساحل الشرقي، وتضم مدينة لوسيل.", ["الضعاين", "Daayen", "لوسيل", "Lusail", "أم قرن", "Umm Qarn", "سميسمة", "Simaisma"]],
    ["SHH", "الشحانية", "أكبر البلديات مساحة غرب البلاد، وتضم منطقة امتياز دخان وأم باب.", ["الشحانية", "Shahaniya", "دخان", "Dukhan", "أم باب", "Umm Bab"]]
  ];
  var BY = {}; L.forEach(function (r) { BY[r[0]] = r; });
  function of(t) {
    t = String(t || "");
    if (BY[t]) return t;
    for (var i = 0; i < L.length; i++) { if (t.indexOf(L[i][1]) > -1) return L[i][0]; }
    for (i = 0; i < L.length; i++) { for (var j = 0; j < L[i][3].length; j++) if (t.indexOf(L[i][3][j]) > -1) return L[i][0]; }
    return "";
  }
  /* the municipality of a seller from its address (or its name, e.g. «… – الوكرة»); unknown stays unknown ("") — never guessed */
  function seller(name, city) {
    return of(city) || of(name) || "";
  }
  function opts(sel, all) { return '<option value="">' + (all || "كل البلديات") + '</option>' + L.map(function (r) { return '<option value="' + r[0] + '"' + (r[0] === sel ? " selected" : "") + '>' + r[1] + '</option>'; }).join(""); }
  var IMG = {"DOH": ["img/rg-DOH.jpg", "https://commons.wikimedia.org/wiki/File:Souq_Waqif%2C_Doha%2C_Catar%2C_2013-08-05%2C_DD_75.JPG"], "RAY": ["img/rg-RAY.jpg", "https://commons.wikimedia.org/wiki/File:View_from_Education_City_Mosque_Qatar.jpg"], "WAK": ["img/rg-WAK.jpg", "https://commons.wikimedia.org/wiki/File:Al_Wakrah_Souq_path_and_buildings.jpg"], "KHO": ["img/rg-KHO.jpg", "https://commons.wikimedia.org/wiki/File:Qatar_-_Al_Thakira_Mangrove.jpg"], "SHA": ["img/rg-SHA.jpg", "https://commons.wikimedia.org/wiki/File:Qatar_-_Al_Zubarah_Fort_01.jpg"], "USL": ["img/rg-USL.jpg", "https://commons.wikimedia.org/wiki/File:Umm_Salal_Barzan_Towers_Western_Tower_7.jpg"], "DAA": ["img/rg-DAA.jpg", "https://commons.wikimedia.org/wiki/File:Lusail_City.jpg"], "SHH": ["img/rg-SHH.jpg", "https://commons.wikimedia.org/wiki/File:Camels_racing_down_the_Al_Shahaniya_Camel_Racetrack_in_Qatar.jpg"]};
  /* International records (owner 2026-12-13 «بدل محلية اكتب دولية»): a record is international only when its own fields say so —
     no Qatar municipality (region_code) and a country (country_ar / country_en) that is not Qatar, or, without a country, a market of
     its own other than the local one (market: gulf, arab, africa, asia, europe; "local" / "qa" are Qatar). Never guessed from a title.
     intl(r) gives {ar, en} (the country's names, "" when the record has none) or null; intlLabel(r, lang) the label shown where a local
     record shows its municipality: «دولية · مصر» / "International · Egypt" ("" for a local record; lang defaults to the page's language).
     abroad(place, placeEn) reads a place text of its own (an old RFQ's delivery place, data/oldrfq.js column 4) for a record with no
     municipality: {ar, en} when its last part («…، الأردن») is the name of another country (the list below), else null. */
  var QA = /^(دولة )?قطر$|^(state of )?qatar$|^qa$/i;
  function intl(r) {
    if (!r || typeof r !== "object" || BY[r.region_code]) return null;
    var ca = String(r.country_ar || "").trim(), ce = String(r.country_en || "").trim(), mk = String(r.market || "").trim().toLowerCase();
    if (ca || ce) return QA.test(ca) || QA.test(ce) ? null : { ar: ca, en: ce };
    return mk && mk !== "local" && mk !== "qa" ? { ar: "", en: "" } : null;
  }
  function intlLabel(r, lang) {
    var x = intl(r); if (!x) return "";
    if ((lang || window.MIGLANG) === "en") return "International" + (x.en || x.ar ? " · " + (x.en || x.ar) : "");
    return "دولية" + (x.ar || x.en ? " · " + (x.ar || x.en) : "");
  }
  var CTRY = ["السعودية", "المملكة العربية السعودية", "الإمارات", "الإمارات العربية المتحدة", "الكويت", "البحرين", "عُمان", "سلطنة عمان", "سلطنة عُمان",
    "الأردن", "مصر", "العراق", "لبنان", "سوريا", "فلسطين", "اليمن", "ليبيا", "السودان", "تونس", "الجزائر", "المغرب", "موريتانيا", "الصومال", "جيبوتي",
    "تركيا", "إيران", "الهند", "باكستان", "بنغلاديش", "الصين", "اليابان", "كوريا الجنوبية", "ماليزيا", "إندونيسيا", "سنغافورة", "ألمانيا", "إيطاليا",
    "فرنسا", "إسبانيا", "بريطانيا", "المملكة المتحدة", "هولندا", "بلجيكا", "سويسرا", "روسيا", "الولايات المتحدة", "الولايات المتحدة الأمريكية", "كندا",
    "أستراليا", "نيجيريا", "كينيا", "إثيوبيا", "جنوب أفريقيا"];
  function last(t) { var p = String(t || "").split(/[،,–\-]/); return p[p.length - 1].replace(/\s+/g, " ").trim(); }
  function abroad(place, placeEn) {
    var a = last(place); if (!a || CTRY.indexOf(a) < 0) return null;
    var e = last(placeEn); return { ar: a, en: /[؀-ۿ]/.test(e) ? "" : e };
  }
  window.MIGREG = {
    list: L, by: BY, of: of, seller: seller, opts: opts, intl: intl, intlLabel: intlLabel, abroad: abroad, country: "قطر",  /* a nation-wide item (no region) */
    img: function (c) { return (IMG[c] || ["img/hero.jpg", ""])[0]; }, credit: function (c) { return (IMG[c] || ["", ""])[1]; },
    name: function (c) { return BY[c] ? BY[c][1] : "غير محددة"; },
    url: function (c) { return "region.html#" + c; },
    /* remember the visitor's chosen region across pages */
    /* one-time hand-off: the next page opens already filtered on this region */
    set: function (c) { try { if (c) sessionStorage.setItem("mig-reg1", c); else sessionStorage.removeItem("mig-reg1"); } catch (e) {} },
    take: function (hash) { var h = (hash || location.hash || "").replace("#", ""), c = ""; if (h.indexOf("reg-") === 0 && BY[h.slice(4).toUpperCase()]) c = h.slice(4).toUpperCase(); try { c = c || sessionStorage.getItem("mig-reg1") || ""; sessionStorage.removeItem("mig-reg1"); } catch (e) {} return BY[c] ? c : ""; },
    get: function () { return ""; }
  };
})();
