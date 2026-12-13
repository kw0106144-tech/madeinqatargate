/* Contractors/suppliers, purchasing entities and contract awards — Qatar. Companies: the directory's public-source manufacturers
   (data/factories.js, each with its source); agencies: official purchasing entities with public procurement channels; awards: researched
   official awards (prepended at runtime; none yet). */
window.REG = {
 companies: [["c1","قطر للأسمدة الكيماوية (قافكو)","تصنيع وتوريد","بلدية الوكرة","—","اليوريا، الأمونيا، الميلامين","https://www.qafco.qa/en/"],["c2","قطر للبتروكيماويات (قابكو)","تصنيع وتوريد","بلدية الوكرة","—","البولي إيثيلين منخفض الكثافة (LDPE)، الإيثيلين","https://qapco.com/"],["c3","قطر للصلب","تصنيع وتوريد","بلدية الوكرة","—","الحديد المختزل مباشرة والمكورات الحديدية (DRI/HBI)، منتجات الصلب المدرفلة","https://en.wikipedia.org/wiki/Qatar_Steel"],["c4","قطر لطلاء المعادن (كيو كوت)","تصنيع وتوريد","قطر","—","حديد التسليح المطلي بالإيبوكسي","https://www.qcoat.com.qa/"],["c5","شركة قطر الوطنية لصناعة الأسمنت","تصنيع وتوريد","بلدية الشحانية","—","الأسمنت البورتلاندي العادي، الأسمنت البورتلاندي المقاوم للكبريتات، الجير","https://www.qatarcement.com/"],["c6","قطر للألمنيوم (قطلوم)","تصنيع وتوريد","بلدية الوكرة","—","الألمنيوم الأولي","https://en.wikipedia.org/wiki/Qatalum"],["c7","قطر للكيماويات (كيوكيم)","تصنيع وتوريد","بلدية الوكرة","—","","https://en.wikipedia.org/wiki/Mesaieed_Industrial_City"],["c8","قطر للفينيل","تصنيع وتوريد","بلدية الوكرة","—","","https://en.wikipedia.org/wiki/Mesaieed_Industrial_City"],["c9","قطر لإضافات الوقود (قافاك)","تصنيع وتوريد","بلدية الوكرة","—","","https://en.wikipedia.org/wiki/Mesaieed_Industrial_City"],["c10","أوريكس جي تي إل","تصنيع وتوريد","بلدية الخور والذخيرة","—","الوقود والمنتجات البترولية السائلة المحولة من الغاز (GTL)","https://en.wikipedia.org/wiki/Oryx_GTL"],["c11","اللؤلؤة جي تي إل","تصنيع وتوريد","بلدية الخور والذخيرة","—","النافثا، الكيروسين، البارافينات العادية","https://en.wikipedia.org/wiki/Pearl_GTL"],["c12","قطر للطاقة للغاز الطبيعي المسال","تصنيع وتوريد","بلدية الخور والذخيرة","—","الغاز الطبيعي المسال","https://en.wikipedia.org/wiki/Ras_Laffan"],["c13","مصفاة لفان","تصنيع وتوريد","بلدية الخور والذخيرة","—","","https://en.wikipedia.org/wiki/Ras_Laffan"],["c14","بلدنا","تصنيع وتوريد","بلدية الخور والذخيرة","—","الحليب الطازج، الأجبان، العصائر المبردة","https://en.wikipedia.org/wiki/Baladna_(company)"],["c15","ودام للأغذية","تصنيع وتوريد","قطر","—","اللحوم الطازجة والمبردة والمجمدة، لحم الإبل المحلي","https://www.widam.com.qa/"],["c16","الدوحة للكابلات","تصنيع وتوريد","بلدية الوكرة","—","الكابلات الكهربائية","https://www.dohacables.com/"],["c17","قطر للتصنيع (كيو فاب)","تصنيع وتوريد","بلدية الخور والذخيرة","—","أعمال التصنيع والإنشاء والتحميل للمشاريع البحرية","https://www.qatarfab.com/"],["c18","بي إس آي ستيل لأنظمة المباني","تصنيع وتوريد","بلدية الريان","—","المباني الفولاذية سابقة الهندسة","https://en.wikipedia.org/wiki/BSI_Steel"],["c19","المتقدمة للأنابيب والمسبوكات","تصنيع وتوريد","قطر","—","","https://www.aamal.com.qa/en"]],
 agencies: [["a1","وزارة المالية – منصة المناقصات والمزايدات الحكومية (مناقصات)","جهة طارحة","بلدية الدوحة","جهة"],["a2","هيئة الأشغال العامة (أشغال)","جهة طارحة","بلدية الدوحة","جهة"],["a3","المؤسسة العامة القطرية للكهرباء والماء (كهرماء)","جهة طارحة","بلدية الدوحة","جهة"],["a4","قطر للطاقة","جهة طارحة","بلدية الدوحة","جهة"],["a5","مؤسسة حمد الطبية","جهة طارحة","بلدية الدوحة","جهة"]],
 awards: []
};
/* removed duplicate entities (owner 2026-11-28): REG.alias[removed id] = the id kept (entity.html#<id> links) */
REG.alias = {};
REG.c = function (id) { for (var i = 0; i < REG.companies.length; i++) if (REG.companies[i][0] === id) return REG.companies[i]; return null; };
REG.a = function (id) { id = REG.alias[id] || id; for (var i = 0; i < REG.agencies.length; i++) if (REG.agencies[i][0] === id) return REG.agencies[i]; return null; };
REG.money = function (v) { if (!v) return "غير معلنة";  return v >= 1e6 ? (Math.round(v / 1e5) / 10) + " مليون" : Math.round(v / 1e3) + " ألف"; };

/* Real contract awards (researched, each with its source) are listed first. */
if (window.REAL && REAL.awards && REAL.awards.length) {
  REAL.awards.slice().reverse().forEach(function (a, k) {
    /* an award abroad (data/regions.js MIGREG.intl: no Qatar municipality and a country that is not Qatar) is labelled «دولية · <country>»
       where a local award shows its municipality (owner 2026-12-13 «بدل محلية اكتب دولية»); the label is also kept as the award's column 9 */
    var i = REAL.awards.length - k, il = window.MIGREG && MIGREG.intlLabel ? MIGREG.intlLabel(a) : "";
    var rg = il || (a.market && a.market !== "local" ? (a.country_ar || "") : !window.MIGREG ? "" : a.region_code ? MIGREG.name(a.region_code) : MIGREG.country);  /* no region: a nation-wide award */
    REG.companies.unshift(["rc" + i, a.winner_ar, "مقاولات", rg, "—", "", a.source_url]);
    REG.agencies.unshift(["ra" + i, a.awarding_entity_ar, "جهة مُرسية", rg, "جهة"]);
    REG.awards.unshift(["RW-" + i, a.title_ar, "ra" + i, "rc" + i, (a.value_qar_million || a.value_aed_million || 0) * 1e6, a.date, "مقاولات", "—", a.source_url, il]);
  });
}
