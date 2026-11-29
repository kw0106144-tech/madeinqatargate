/* The words of a lookup (owner 2026-11-29, «المساعدين اغبيه مش عارفين يقنعوا اي عميل بالتسجيل»: the same rules as Made in Egypt Gate's
   janna_lookup, its PR #39 — the calls report of 2026-11-28 showed searches that returned nothing for words the platform does hold):
   - foreign place names (English / French / other spellings: «Doha», «Dubaï», «Mascate») → the Arabic the platform's data writes;
   - «free zone» / «zone franche» / «المنطقة الحرة» is read (the directory has no free-zone mark of its own: lookup.js says so);
   - foreign product names (English, French, Spanish, Italian, Portuguese, German, Turkish, Russian, Chinese) → their Arabic words, ADDED
     to the visitor's words (an English company name still matches its own words);
   - request filler words in those languages («je cherche des fabricants de …», "I'm looking for suppliers of …», «أبي موردين …») no
     longer count as words of the search;
   - a city → its municipality, a municipality → its cities, «قطر» itself → no place at all.
   PURE: no I/O. Used by lookup.js only. */
import { norm, tokens } from "./text.js";

export const COUNTRY = Object.freeze({ ar: "قطر", en: "Qatar" });
const REGIONS = ["الدوحة", "الريان", "الوكرة", "الخور والذخيرة", "الشمال", "أم صلال", "الضعاين", "الشحانية"];
const REGION_ALIAS = {"الخور": "الخور والذخيرة"};
const CITY_REGION = {"مسيعيد": "الوكرة", "أم سعيد": "الوكرة", "رأس بوفنطاس": "الوكرة", "أم الحول": "الوكرة", "بركة العوامر": "الوكرة", "الوكير": "الوكرة", "أبا الصليل": "الوكرة", "ميناء حمد": "الوكرة", "رأس لفان": "الخور والذخيرة", "الذخيرة": "الخور والذخيرة", "أم الحوايا": "الخور والذخيرة", "لوسيل": "الضعاين", "سميسمة": "الضعاين", "دخان": "الشحانية", "أم باب": "الشحانية", "مكينيس": "الشحانية", "السيلية": "الريان", "المدينة التعليمية": "الريان", "الغرافة": "الريان", "واحة العلوم والتكنولوجيا": "الريان", "الثمامة": "الدوحة", "مشيرب": "الدوحة", "السد": "الدوحة", "أم شهرين": "أم صلال", "بو فسيلة": "أم صلال", "الرويس": "الشمال", "مدينة الشمال": "الشمال"};
const PLACES_FOREIGN = {"الدوحة": "doha|ad dawhah|ad-dawhah|al dawhah|doha city", "الريان": "al rayyan|al-rayyan|rayyan|ar rayyan|ar-rayyan", "الوكرة": "al wakrah|al-wakrah|al wakra|wakrah|wakra", "الخور والذخيرة": "al khor and al thakhira|al khor|al-khor|alkhor", "الذخيرة": "al thakhira|al dhakhira|thakhira", "الشمال": "al shamal|al-shamal|madinat ash shamal|ash shamal", "أم صلال": "umm salal|umm slal|umm salal ali", "الضعاين": "al daayen|al-daayen|daayen|al daayan", "الشحانية": "al shahaniya|al-shahaniya|shahaniya|al sheehaniya|sheehaniya", "مسيعيد": "mesaieed|messaieed|mesaied|musay'id|umm said|umm sa'id", "رأس لفان": "ras laffan|ras-laffan", "لوسيل": "lusail|lusail city", "دخان": "dukhan", "ميناء حمد": "hamad port", "رأس بوفنطاس": "ras bufontas|ras bu fontas", "أم الحول": "umm al houl|umm alhoul|um alhoul", "قطر": "qatar|state of qatar|katar|catar|كطر"};
const COUNTRY_WORDS = ["قطر", "دولة قطر", "كل قطر", "قطر كلها", "دولة قطر كلها"];
/* common product names in other languages → the Arabic words the platform's data uses (both spellings where the data has two) */
const PRODUCTS_FOREIGN = {
  "حديد صلب": "steel|iron|rebar|rebars|steel bars|acier|fer|stahl|eisen|acero|hierro|acciaio|ferro|aço|çelik|celik|demir|сталь|железо|钢铁|钢材",
  "ألمنيوم ألومنيوم": "aluminium|aluminum|aluminio|alluminio|alüminyum|aluminyum|алюминий|铝材|铝",
  "بلاستيك": "plastic|plastics|plastique|plastiques|kunststoff|plástico|plastico|plastik|пластик|塑料",
  "زجاج": "glass|verre|glas|vidrio|vetro|vidro|стекло|玻璃",
  "ورق": "paper|papier|papel|carta|kağıt|kagit|бумага|纸张",
  "أخشاب خشب": "wood|timber|lumber|bois|holz|madera|legno|madeira|ahşap|ahsap|древесина|木材",
  "أثاث": "furniture|meubles|meuble|mobilier|möbel|moebel|mueble|muebles|mobili|móveis|moveis|mobilya|мебель|家具",
  "قماش أقمشة منسوجات": "fabric|fabrics|textile|textiles|cloth|tissu|tissus|stoff|stoffe|textilien|tela|telas|tejido|tejidos|tessuto|tessuti|tecido|tecidos|kumaş|kumas|ткань|ткани|текстиль|面料|布料|纺织",
  "ملابس": "clothes|clothing|garments|apparel|vêtements|vetements|kleidung|ropa|abbigliamento|roupas|giyim|одежда|服装",
  "أغذية مواد غذائية": "food|foods|foodstuff|foodstuffs|alimentaire|alimentaires|alimentation|lebensmittel|alimentos|alimentari|gıda|gida|продукты питания|食品",
  "تمور": "dattes|datteln|dátiles|datteri|tâmaras|hurma|финики|椰枣",
  "كيماويات": "chemicals|chemical|chimiques|produits chimiques|chemikalien|químicos|quimicos|chimici|kimyasal|химикаты|化工",
  "دهانات": "paint|paints|coatings|peinture|peintures|farbe|farben|pintura|pinturas|vernici|boya|краска|油漆",
  "أسمنت إسمنت": "cement|ciment|zement|cemento|cimento|çimento|цемент|水泥",
  "خرسانة": "concrete|béton|beton|hormigón|calcestruzzo|бетон|混凝土",
  "رخام": "marble|marbre|marmor|mármol|marmol|marmo|mármore|mermer|мрамор|大理石",
  "سيراميك بلاط": "ceramic|ceramics|tiles|céramique|carrelage|keramik|fliesen|cerámica|ceramica|azulejos|piastrelle|seramik|fayans|керамика|陶瓷",
  "تغليف": "packaging|emballage|emballages|verpackung|embalaje|embalajes|imballaggio|embalagem|ambalaj|упаковка|包装",
  "كابلات": "cable|cables|câble|câbles|kabel|cavi|kablo|кабель|电缆",
  "أنابيب": "pipe|pipes|tubes|tuyaux|tuyau|rohre|tuberías|tubi|tubos|boru|трубы|管道",
  "مياه": "water|eau|wasser|agua|acqua|água|вода|水",
  "ألبان": "dairy|milk|lait|laitiers|milch|lácteos|leche|latte|leite|süt|молоко|乳制品",
  "أدوية": "medicine|medicines|pharmaceutical|pharmaceuticals|médicaments|medicaments|medikamente|arzneimittel|medicamentos|farmaci|ilaç|ilac|лекарства|药品",
  "أسمدة": "fertilizer|fertilizers|fertiliser|fertilisers|engrais|dünger|fertilizantes|fertilizzanti|gübre|удобрения|化肥",
  "زيوت": "oil|oils|lubricants|huile|huiles|öl|aceite|aceites|olio|óleo|oleo|yağ|масло|油",
  "مطاط": "rubber|caoutchouc|gummi|caucho|gomma|borracha|kauçuk|резина|橡胶",
  "جلود": "leather|cuir|leder|cuero|pelle|couro|deri|кожа|皮革",
  "أحذية": "shoes|footwear|chaussures|schuhe|zapatos|calzado|scarpe|sapatos|ayakkabı|ayakkabi|обувь|鞋",
  "عطور": "perfume|perfumes|fragrances|parfum|parfums|perfumes|profumi|parfüm|духи|香水",
  "منظفات": "detergents|detergent|cleaning products|détergents|lessive|waschmittel|detergentes|detersivi|deterjan|моющие средства|洗涤剂",
  "طباعة": "printing|imprimerie|impression|druckerei|imprenta|stampa|gráfica|matbaa|печать|印刷",
  "إنارة": "lighting|éclairage|beleuchtung|iluminación|illuminazione|iluminação|aydınlatma|освещение|照明",
  "معدات آلات": "machinery|machines|equipment|équipement|équipements|maschinen|maquinaria|macchinari|máquinas|makine|оборудование|机械|设备",
  "قطع غيار": "spare parts|pièces détachées|pieces detachees|ersatzteile|repuestos|ricambi|peças|yedek parça|запчасти|配件",
  "أبواب": "doors|door|portes|türen|puertas|porte|portas|kapı|kapi|двери|门",
  "نوافذ": "windows|fenêtres|fenetres|fenster|ventanas|finestre|janelas|pencere|окна|窗户",
  "عوازل عزل": "insulation|isolation|dämmung|aislamiento|isolamento|yalıtım|изоляция|保温",
  "صمامات": "valves|valve|vannes|ventile|válvulas|valvole|vana|клапаны|阀门",
  "مضخات": "pumps|pump|pompes|pumpen|bombas|pompe|pompa|насосы|泵",
  "تكييف": "air conditioning|hvac|climatisation|klimaanlage|aire acondicionado|condizionatori|klima|кондиционеры|空调",
  "مولدات": "generators|générateurs|generatoren|generadores|generatori|jeneratör|генераторы|发电机",
  "أعلاف": "animal feed|feed|fourrage|aliments pour animaux|futtermittel|piensos|mangimi|yem|корма|饲料",
  "مستحضرات تجميل": "cosmetics|cosmétiques|kosmetik|cosméticos|cosmetici|kozmetik|косметика|化妆品",
  "إلكترونيات": "electronics|électronique|elektronik|electrónica|elettronica|eletrônicos|электроника|电子",
  "أجهزة كهربائية": "electrical|electrical equipment|électrique|électriques|elektrisch|eléctrico|elettrico|elektrik|электрооборудование|电气",
  "حلويات": "sweets|confectionery|chocolate|chocolat|confiserie|süßwaren|dulces|dolciumi|şekerleme|сладости|糖果",
  "عصائر": "juice|juices|jus|saft|zumo|jugo|succo|suco|meyve suyu|сок|果汁",
  "لحوم دواجن": "meat|poultry|chicken|viande|volaille|fleisch|carne|pollo|tavuk|мясо|肉类",
  "أسماك": "fish|seafood|poisson|fisch|pescado|pesce|peixe|balık|рыба|海鲜",
  "مقاولات": "contracting|construction|bâtiment|bau|construcción|costruzioni|inşaat|строительство|建筑",
};
/* the words of a request in other languages and the Gulf ones that say nothing about WHAT is searched (the visitor's product words stay) */
const FILLER_RAW = "je cherche cherchons recherche recherchons voudrais veux besoin non oui bonjour merci svp des du de la le les un une en dans pour avec au aux sur " +
  "fabricant fabricants fournisseur fournisseurs usine usines entreprise entreprises société sociétés societe societes producteur producteurs " +
  "distributeur distributeurs grossiste grossistes importateur importateurs exportateur exportateurs " +
  "i im am looking look search searching find need want some any me my can could would like help there located based please hello hi who where which what " +
  "is are we our us you your from near best good cheap top list supplier suppliers manufacturer manufacturers manufacturing maker makers producer producers " +
  "factory factories company companies firm firms distributor distributors wholesaler wholesalers dealer dealers vendor vendors trader traders " +
  "exporter exporters importer importers agent agents product products industrial industry services service " +
  "busco buscamos necesito fabricantes proveedores empresas cerco produttori fornitori aziende ich suche hersteller lieferanten firmen " +
  "arıyorum ariyorum üretici uretici tedarikçi tedarikci firmalar " +
  "ابا ابى ابغي ابغى ودي تبي تبا نبي ندور ادور دوري دورولي دورلي عندكم عندك موجود فيه شي اي وين منو مين " +
  "مورد موردين موردي موزع موزعين موزعي وكيل وكلاء مستورد مستوردين مصنعين منتجين تاجر تجار";
const lower = s => String(s == null ? "" : s).toLowerCase();
export const FILLER = new Set(tokens(FILLER_RAW));
const COUNTRY_SET = new Set(COUNTRY_WORDS.map(w => norm(w)));
const COUNTRY_TOK = new Set(COUNTRY_WORDS.flatMap(w => tokens(w)));
/* foreign word → [kind, arabic]: places and «free zone» are replaced, products are added */
const FOREIGN = new Map();
for (const [ar, ws] of Object.entries(PLACES_FOREIGN)) for (const w of ws.split("|")) FOREIGN.set(lower(w), ["place", ar]);
for (const w of "zone franche|zones franches|free zone|free zones|freezone|free trade zone|zona franca|zona franka|serbest bölge|freihandelszone|freizone|свободная зона|自由区|自贸区|فري زون".split("|")) FOREIGN.set(w, ["fz", "المنطقة الحرة"]);
for (const [ar, ws] of Object.entries(PRODUCTS_FOREIGN)) for (const w of ws.split("|")) if (!FOREIGN.has(lower(w))) FOREIGN.set(lower(w), ["product", ar]);
const escRx = a => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const FOREIGN_RX = new RegExp("(^|[^\\p{L}\\p{M}\\p{N}])(" + [...FOREIGN.keys()].sort((a, b) => b.length - a.length).map(escRx).join("|") + ")(?=[^\\p{L}\\p{M}\\p{N}]|$)", "giu");
/* the query: places and «free zone» in Arabic, product names with their Arabic words added */
export function toArabic(q, { products = true } = {}) {
  return lower(q).replace(FOREIGN_RX, (m, pre, w) => {
    const f = FOREIGN.get(lower(w)); if (!f) return m;
    return pre + " " + (f[0] === "product" ? (products ? w + " " + f[1] : w) : f[1]) + " ";
  }).replace(/\s+/g, " ").trim();
}
/* «المنطقة الحرة» / «منطقة حرة» / «المناطق الحرة» (normalised) */
const FZ_SRC = "(?:^| )[وبلف]?(?:ال)?(?:منطقه|مناطق) (?:ال)?حره(?= |$)";
const FZ_ONE = new RegExp(FZ_SRC), FZ_ALL = new RegExp(FZ_SRC, "g");
const cutFz = s => s.replace(FZ_ALL, " ").replace(/\s+/g, " ").trim();
/* places, normalised: a municipality and its cities; a city and its municipality */
const N_REGION = new Map(REGIONS.map(r => [norm(r), r]));
for (const [a, r] of Object.entries(REGION_ALIAS)) N_REGION.set(norm(a), r);
const N_CITY = new Map(Object.entries(CITY_REGION).map(([c, r]) => [norm(c), r]));
const CITIES_OF = new Map(); for (const [c, r] of Object.entries(CITY_REGION)) { if (!CITIES_OF.has(r)) CITIES_OF.set(r, []); CITIES_OF.get(r).push(c); }
const placeToks = s => tokens(s).filter(t => !COUNTRY_TOK.has(t));
const hasWords = (n, name) => (" " + n + " ").includes(" " + name + " ");
/* a place as the tool was given it → {label, alts (each: tokens that must all be in a row's place), region, regionAlts, known, fz} or
   {country: true} when it names the whole country (no filter) */
export function resolvePlace(raw) {
  let label = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim().slice(0, 40);
  let n = norm(toArabic(label, { products: false })), fz = false;
  if (FZ_ONE.test(n)) { fz = true; n = cutFz(n); }
  n = n.replace(/^(?:في|فى|من|in|at|en|dans|a|à)\s+/, "").trim();
  if (!n || COUNTRY_SET.has(n) || !placeToks(n).length) return { label, country: true, alts: [], fz };
  /* «Jebel Ali free zone» is said as «جبل علي»: the free-zone words are said apart (lookup.js) */
  if (fz) label = toArabic(label, { products: false }).replace(/(?:^|\s)[وبلف]?(?:ال)?(?:منطقة|منطقه|مناطق) (?:ال)?(?:حرة|حره)(?=\s|$)/g, " ").replace(/^[\s,،\-–]+|[\s,،\-–]+$/g, "").replace(/\s+/g, " ").trim() || label;
  const reg = N_REGION.get(n) || "";
  let city = "", region = "";
  if (!reg) for (const [c, r] of N_CITY) if (hasWords(n, c)) { city = c; region = r; break; }
  if (!reg && !region) for (const [r0, r] of N_REGION) if (hasWords(n, r0)) { region = r; break; }
  const alts = [placeToks(reg || n)];
  if (reg) for (const c of CITIES_OF.get(reg) || []) alts.push(placeToks(c));
  const rawN = norm(label); if (rawN && rawN !== n && placeToks(rawN).length) alts.push(placeToks(rawN)); // «Dubai» as the data writes it in English
  const regionAlts = region ? [placeToks(region), ...(CITIES_OF.get(region) || []).filter(c => norm(c) !== city).map(placeToks)] : [];
  return { label, alts: alts.filter(a => a.length), region: reg ? "" : region, regionAlts, known: !!(reg || region), fz };
}
/* a place named inside the words («مصانع ألمنيوم في الدوحة», «fabric makers in Doha» → after toArabic): only after «في» / «من» / «in» or
   with an attached ب / ل («بالوكرة»), so a company that carries a city's name keeps it as a word of its name */
const PREP = new Set(["في", "فى", "من", "in", "at", "en", "dans", "a", "à"]);
const NAMES = [...new Set([...N_REGION.keys(), ...N_CITY.keys()])].map(k => k.split(" ")).sort((a, b) => b.length - a.length);
const firstOk = (w, c) => w === "ب" + c || w === "ل" + c || (c.startsWith("ال") && w === "لل" + c.slice(2));
export function placeInQuery(nq) {
  const w = String(nq || "").split(" ").filter(Boolean);
  for (const cw of NAMES) {
    for (let i = 0; i + cw.length <= w.length; i++) {
      let ok = true; for (let k = 1; k < cw.length; k++) if (w[i + k] !== cw[k]) { ok = false; break; }
      if (!ok) continue;
      const exact = w[i] === cw[0], attached = !exact && firstOk(w[i], cw[0]);
      if (!exact && !attached) continue;
      const prep = i > 0 && PREP.has(w[i - 1]);
      if (!attached && !prep) continue;
      const from = prep ? i - 1 : i, rest = w.slice(0, from).concat(w.slice(i + cw.length)).join(" ").trim();
      if (!rest) continue; // the place alone is the whole query: its words stay words
      return { place: cw.join(" "), rest };
    }
  }
  return null;
}
/* the whole query → {q (normalised), toks, place (resolvePlace or null), fz, fromQuery} */
export function readQuery(query, placeRaw, { persona = false } = {}) {
  let nq = norm(toArabic(String(query == null ? "" : query).slice(0, 200))), fz = false;
  if (FZ_ONE.test(nq)) { fz = true; nq = cutFz(nq); }
  let praw = String(placeRaw == null ? "" : placeRaw).trim(), fromQuery = "";
  if (!praw && persona) { const m = placeInQuery(nq); if (m) { praw = fromQuery = m.place; nq = m.rest; } }
  const P = praw ? resolvePlace(praw) : null;
  if (P && P.fz) fz = true;
  let toks = tokens(nq);
  const kept = toks.filter(t => !FILLER.has(t) && !COUNTRY_TOK.has(t)); if (kept.length) toks = kept; // never fewer than the words given
  return { q: nq, toks, place: P && !P.country && P.alts.length ? P : null, fz, fromQuery };
}
