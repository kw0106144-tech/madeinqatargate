# -*- coding: utf-8 -*-
"""Builds the old madeinqatar.qa data for Made in Qatar Gate, the way tools/gen_old_uae.py did for the UAE platform (owner decision
2026-11-28: «شوف انت بياناتهم واهم حاجه يلقوا كاملين بالمنتجات», «المهم تجمع كل الداتا وتحطها زي ماعملنا»).

Reads (outside the repository, read-only):
  <S>/qatar-old/*.json   the export of the old site (README.md there: contacts were removed from it; the contacts file was deleted)
  <S>/qimp/tr/*.json     the Arabic translations (names, descriptions, products, tender / RFQ titles, RFQ details, news), each a
                         faithful translation of the English text kept beside it (no new facts; personal names left out)
  <S>/qimp/raw/          the logos and product photos the import uses, downloaded once from the old site (GET, >= 0.6 s apart)
  <S>/qimp/work/         plan.json (kept / merged / left-out companies), web.json (company websites that answered), tend_all.json,
                         tend_titles.json, rfq.json, news_keep.json (prepared from the export by the scripts beside them)
Writes (repository):
  data/oldfac.js   MIGOLDFAC  members (factories, suppliers and supporting entities): name, sector, location, type, verified (0), logo
                              sheet, logo cell, old URL, description, products, municipality, {id, en, d_en, web, logo_src, dups}
  data/oldprod.js  MIGOLDP    products: name, description, category, photo sheet, photo cell, old URL, {id, en, d_en, img_src}
                   MIGP2F     the old URL of each product's company (MIGOLDFAC[i][7]): how a product is linked to its profile
  data/oldtend.js  MIGTEND    tenders: ref, type, status, title, entity, municipality, sector, booklet fee, bond, deadline, code, source
  data/oldrfq.js   MIGRFQ     RFQs (no personal field): no, date, title, details, delivery, qty, deadline, code, url, sector,
                              [details, delivery, qty in English] (column 10 is members-only like 3-5: tools/opps_split.mjs)
  data/real.js     REAL.news  + the old site's news about Qatar / GCC industry and trade; REAL.events + its 3 past events
  data/i18n-old.json          Arabic -> English pairs of the public texts (merged into data/i18n-en.js by tools/i18n_add.py)
  img/old/lg<N>.jpg, pr<N>.jpg 10 x 10 sprite sheets (96 px logos, 160 px photos) as on the UAE platform; each row keeps its source URL
  deploy/legacy/madeinqatar-old-items.json   every old item URL -> its new page (deploy/old_urls.py)
Usage (repo root): python3 -I tools/gen_old_qa.py [<scratchpad dir>]"""
import json, os, re, sys, collections, datetime, html
from PIL import Image

B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
S = (sys.argv[1] if len(sys.argv) > 1 else '/tmp/claude-0/-home-user/16f6faf5-3188-59a6-a3eb-9f56f306beda/scratchpad').rstrip('/') + '/'
X, Q, W, TR = S + 'qatar-old/', S + 'qimp/', S + 'qimp/work/', S + 'qimp/tr/'
TODAY = '2026-11-28'
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
load = lambda p: json.load(open(p, encoding='utf-8'))
def merged(prefix):
    out = {}
    for f in sorted(os.listdir(TR)):
        if f.startswith(prefix) and f.endswith('.json'): out.update(load(TR + f))
    return out
EN = collections.OrderedDict()   # Arabic -> English (public texts only)
def pair(ar, en):
    ar, en = (ar or '').strip(), (en or '').strip()
    if ar and en and ar != en: EN.setdefault(ar, en)
PRIV = re.compile(r'[\w.+-]+@[\w-]+\.[\w.]+|\[(?:email|phone|name) removed\]|(?<![\d/.-])(?:\+?974[\s-]?)?[3-7]\d{3}[\s-]?\d{4}(?![\d/])')
def clean(s):
    """one line; no contact left by the export's placeholders"""
    s = re.sub(r'\s+', ' ', html.unescape(s or '')).strip()
    return s
def okpriv(s, where):
    if PRIV.search(s or ''): raise SystemExit('privacy: %s holds a contact-like value: %r' % (where, PRIV.search(s).group(0)))
    return s

# ---------------------------------------------------------------- places (the municipality only when the text names it; never guessed)
PLACES = [  # (pattern on the English address / text, Arabic location, code, English location)
    (r'mesaieed|messaieed|mesaied|mesajeed|\bmic\b|\bmiz\b', 'مسيعيد، الوكرة', 'WAK', 'Mesaieed, Al Wakrah'),
    (r'ras ?laffan|\brlic\b', 'رأس لفان، الخور والذخيرة', 'KHO', 'Ras Laffan, Al Khor and Al Thakhira'),
    (r'ras bu ?fontas|ras bufontas', 'رأس بوفنطاس، الوكرة', 'WAK', 'Ras Bufontas, Al Wakrah'),
    (r'hamad port', 'ميناء حمد، الوكرة', 'WAK', 'Hamad Port, Al Wakrah'),
    (r'al ?khor', 'الخور', 'KHO', 'Al Khor'),
    (r'lusail', 'لوسيل، الضعاين', 'DAA', 'Lusail, Al Daayen'),
    (r'umm salal', 'أم صلال', 'USL', 'Umm Salal'),
    (r'umm bab', 'أم باب، الشحانية', 'SHH', 'Umm Bab, Al Shahaniya'),
    (r'dukhan', 'دخان، الشحانية', 'SHH', 'Dukhan, Al Shahaniya'),
    (r'shahaniya', 'الشحانية', 'SHH', 'Al Shahaniya'),
    (r'ruwais|al shamal', 'الشمال', 'SHA', 'Al Shamal'),
    (r'birkat|barkath|awamer|awameer', 'بركة العوامر، الوكرة', 'WAK', 'Birkat Al Awamer, Al Wakrah'),
    (r'wukair', 'الوكير، الوكرة', 'WAK', 'Al Wukair, Al Wakrah'),
    (r'aba ?(?:al ?)?sa(?:l|le)e?l|abu salil|wadi aba', 'أبا الصليل، الوكرة', 'WAK', 'Aba Al Saleel, Al Wakrah'),
    (r'wakra', 'الوكرة', 'WAK', 'Al Wakrah'),
    (r'new ind[ru]*strial|zone[ .:no]*81|area[ #]*81|small (?:and|&) medium ind|jahiz|green zone|pink (?:zone|area)|plastic zone', 'المنطقة الصناعية الجديدة، الريان', 'RAY', 'New Industrial Area, Al Rayyan'),
    (r'\b(?:al|ar)[- ]?ray?yan\b|\bal rayan\b|muaither', 'الريان', 'RAY', 'Al Rayyan'),
    (r'industrial area|salwa industrial|zone[ .:no]*57|wakalat', 'المنطقة الصناعية، الدوحة', 'DOH', 'Industrial Area, Doha'),
    (r'doha|west ?bay|al sadd|al saad|m[ou]?sh[e]?ireb|gharrafa|old airport|[bcd][- ]ring|salwa road|souq|najma|al nasr|mirqab|dafna|jasra|muntazah|munthaza|mumthaza|ain khal[ie]d|aziziy?a|salatha|abu hamour|abhu hamur|umm gh?arn|mamoura|najada|ishat|furousiya|difaaf|rawabi|old salata', 'الدوحة', 'DOH', 'Doha'),
]
SPECIAL_LOC = {1329: 'doha'}   # "Al Rayan Complex … Al Musheireb" is a building in Doha, not the municipality
def place(text, wid=None):
    t = (SPECIAL_LOC.get(wid) or text or '').lower()
    for rx, ar, code, en in PLACES:
        if re.search(rx, t): return ar, code, en
    return 'دولة قطر', '', 'State of Qatar'
for _rx, _ar, _c, _en in PLACES: pair(_ar, _en)
pair('دولة قطر', 'State of Qatar')

SECT = {'food': ('الصناعات الغذائية', 'Food industries'), 'chem': ('الكيماويات', 'Chemicals'), 'petro': ('البتروكيماويات', 'Petrochemicals'),
        'oil': ('النفط والغاز', 'Oil & gas'), 'paper': ('الورق والطباعة', 'Paper & printing'), 'pack': ('التعبئة والتغليف', 'Packaging'),
        'wood': ('الأخشاب ومنتجاتها', 'Wood & wood products'), 'furn': ('الأثاث', 'Furniture'), 'mach': ('الآلات والمعدات', 'Machinery & equipment'),
        'metal': ('المعادن والألمنيوم', 'Metals & aluminium'), 'steel': ('الحديد والصلب', 'Iron & steel'), 'elec': ('الكهرباء والتكييف', 'Electrical & air conditioning'),
        'light': ('الكهرباء والإنارة', 'Electrical & lighting'), 'apparel': ('الملابس والمنسوجات', 'Apparel & textiles'), 'plastic': ('البلاستيك والمطاط', 'Plastics & rubber'),
        'pharma': ('الأدوية', 'Pharmaceuticals'), 'medical': ('الأجهزة والمستلزمات الطبية', 'Medical devices & supplies'), 'build': ('مواد البناء', 'Building materials'),
        'glass': ('الزجاج', 'Glass'), 'marble': ('الرخام والسيراميك', 'Marble & ceramics'), 'safety': ('معدات السلامة الصناعية', 'Industrial safety equipment'),
        'security': ('أنظمة المراقبة والأمن', 'Surveillance & security systems'), 'fire': ('معدات الحماية من الحريق', 'Fire protection equipment'),
        'weld': ('معدات اللحام', 'Welding equipment'), 'lab': ('معدات المختبرات', 'Laboratory equipment'), 'sports': ('المعدات الرياضية', 'Sports equipment'),
        'paint': ('الدهانات والطلاءات', 'Paints & coatings'), 'toys': ('الألعاب', 'Toys'), 'jewel': ('المجوهرات والإكسسوارات', 'Jewellery & accessories'),
        'waste': ('إدارة النفايات وإعادة التدوير', 'Waste management & recycling'), 'cosm': ('مستحضرات التجميل', 'Cosmetics'), 'agri': ('الزراعة والأعلاف', 'Agriculture & animal feed'),
        'logistics': ('الخدمات اللوجستية', 'Logistics'), 'telecom': ('معدات الاتصالات', 'Telecom equipment'), 'electronics': ('الإلكترونيات', 'Electronics'),
        'energy': ('الطاقة', 'Energy'), 'water': ('المياه ومعالجتها', 'Water & water treatment'), 'coldchain': ('التبريد وسلاسل التبريد', 'Refrigeration & cold chain'),
        'bank': ('الخدمات المصرفية والمالية', 'Banking & finance'), 'insur': ('التأمين', 'Insurance'), 'realestate': ('العقارات', 'Real estate'),
        'trade': ('التجارة والتوريد', 'Trading & supply'), 'office': ('القرطاسية واللوازم المكتبية', 'Stationery & office supplies')}
for _a, _e in SECT.values(): pair(_a, _e)
TYPE = {'f': ('مصنع', 'Factory'), 's': ('شركة ومورد', 'Company & supplier')}
for _a, _e in TYPE.values(): pair(_a, _e)

# ---------------------------------------------------------------- the sprite sheets (10 x 10 cells, like the UAE's img/old)
def sheets(items, cell, prefix, pad):
    """items: [(key, path)] → {key: (sheet, cell index)}; writes img/old/<prefix><n>.jpg"""
    pos, cur, n = {}, None, -1
    os.makedirs(B + 'img/old', exist_ok=True)
    for f in os.listdir(B + 'img/old'):
        if re.match(prefix + r'\d+\.jpg$', f): os.remove(B + 'img/old/' + f)
    ok = []
    for k, p in items:
        try:
            im = Image.open(p); im.load()
        except Exception:
            continue
        ok.append((k, im))
    for i, (k, im) in enumerate(ok):
        if i % 100 == 0:
            if cur is not None: cur.save(B + 'img/old/%s%d.jpg' % (prefix, n), 'JPEG', quality=80, optimize=True, progressive=True)
            n += 1; cur = Image.new('RGB', (cell * 10, cell * 10), (255, 255, 255))
        if im.mode in ('P', 'LA', 'RGBA') or 'transparency' in im.info:
            im = im.convert('RGBA'); bg = Image.new('RGBA', im.size, (255, 255, 255, 255)); bg.alpha_composite(im); im = bg
        im = im.convert('RGB')
        box = cell - 2 * pad
        im.thumbnail((box, box), Image.LANCZOS)
        c = i % 100
        cur.paste(im, ((c % 10) * cell + (cell - im.width) // 2, (c // 10) * cell + (cell - im.height) // 2))
        pos[k] = (n, c)
    if cur is not None: cur.save(B + 'img/old/%s%d.jpg' % (prefix, n), 'JPEG', quality=80, optimize=True, progressive=True)
    return pos
RAW = {os.path.splitext(f)[0]: Q + 'raw/' + f for f in os.listdir(Q + 'raw') if not f.startswith('_')}

# ---------------------------------------------------------------- companies
plan = load(W + 'plan.json'); prim = {int(k): v for k, v in plan['prim'].items()}; KEEP = plan['keep']; XDUP = plan['migfac_dup']
ALLF = {f['id']: f for f in load(X + 'factories.json') + load(X + 'suppliers.json')}
FT = merged('fac'); WEB = {int(k): v for k, v in load(W + 'web.json').items()}
MIGFAC = json.loads(re.search(r'window\.MIGFAC=(\[.*\]);', open(B + 'data/factories.js', encoding='utf-8').read()).group(1))
XNAME = {f['slug']: f['name_ar'] for f in MIGFAC if f}
P = load(X + 'products.json'); PT = merged('prod')
logo_pos = sheets([(i, RAW.get('lg%d' % i)) for i in KEEP if RAW.get('lg%d' % i)], 96, 'lg', 6)
fac, fidx = [], {}
for i in KEEP:
    f, t = ALLF[i], FT[str(i)]
    name_ar = XNAME.get(XDUP.get(str(i)) or XDUP.get(i)) or t['n']   # the same company as a researched row: its exact name (one card, one page)
    loc_ar, code, loc_en = place((f.get('address') or '') + ' ' + (f.get('description_text') or '')[:300], i)
    if code == '' and re.search(r'qatar|doha', (f.get('address') or '') + (f.get('description_text') or ''), re.I): loc_ar, loc_en = 'دولة قطر', 'State of Qatar'
    sec_ar, sec_en = SECT[t['s']]
    web = ''
    if i in WEB and WEB[i][1]:
        web = 'https://' + WEB[i][0] + '/'
    lp = logo_pos.get(i)
    extra = {'id': i, 'en': t.get('ne') or clean(f['title']), 'd_en': okpriv(t['e'], 'fac %d' % i)}
    if web: extra['web'] = web
    if lp and f.get('logo'): extra['logo_src'] = f['logo']['url']
    dups = [ALLF[k]['url'] for k, v in prim.items() if v == i and k != i]
    if dups: extra['dups'] = dups
    fidx[i] = len(fac)
    fac.append([name_ar, sec_ar, loc_ar, TYPE[t['t']][0], 0, lp[0] if lp else -1, lp[1] if lp else -1, f['url'], okpriv(t['a'], 'fac %d' % i), [], code, extra])
    pair(t['n'], extra['en']); pair(name_ar, extra['en']); pair(t['a'], t['e'])

# ---------------------------------------------------------------- products (each linked to its company's row)
CATS = {'food': ('الصناعات الغذائية', 'Food industries'), 'build': ('مواد البناء', 'Building materials'), 'plastic': ('البلاستيك والتغليف', 'Plastics & packaging'),
        'elec': ('الكهرباء والتكييف', 'Electrical & air conditioning'), 'glass': ('الزجاج', 'Glass'), 'metal': ('المعادن والألمنيوم', 'Metals & aluminium'),
        'petro': ('البتروكيماويات', 'Petrochemicals'), 'med': ('الطبي والأدوية', 'Medical & pharmaceuticals'), 'furn': ('الأثاث', 'Furniture'),
        'cosm': ('التجميل والعناية الشخصية', 'Cosmetics & personal care'), 'other': ('منتجات صناعية متنوعة', 'Other industrial products')}
plist, seenp, pdrop, prod_alias = [], {}, collections.Counter(), {}
for p in P:
    v = (p['vendor'] or {}).get('factory_id')
    if not v: pdrop['no company on the old site'] += 1; continue
    v = prim.get(v, v)
    if v not in fidx: pdrop['company left out (not in Qatar)'] += 1; continue
    t = PT.get(str(p['id']))
    if not t: pdrop['no translation'] += 1; continue
    k = (v, re.sub(r'[^a-z0-9]', '', t[1].lower()))
    if k in seenp: prod_alias[p['id']] = seenp[k]; pdrop['listed twice by the same company'] += 1; continue
    seenp[k] = p['id']; plist.append((p, v, t))
photo_pos = sheets([(p['id'], RAW.get('pr%d' % p['id'])) for p, v, t in plist if RAW.get('pr%d' % p['id'])], 160, 'pr', 4)
prod, p2f, pidx = [], [], {}
for p, v, t in plist:
    name_ar, name_en, cat, d_en, d_ar = t
    pp = photo_pos.get(p['id'])
    extra = {'id': p['id'], 'en': name_en}
    if d_en: extra['d_en'] = okpriv(d_en, 'prod %d' % p['id'])
    if pp: extra['img_src'] = (p.get('image') or {}).get('url') or (p.get('gallery_images') or [''])[0]
    pidx[p['id']] = len(prod)
    prod.append([name_ar, okpriv(d_ar, 'prod %d' % p['id']), cat, pp[0] if pp else -1, pp[1] if pp else -1, p['url'], extra])
    p2f.append(fac[fidx[v]][7])
    if len(fac[fidx[v]][9]) < 6: fac[fidx[v]][9].append(name_ar)
    pair(name_ar, name_en); pair(d_ar, d_en)
for row in fac:   # a company without listed products: its sector as its line of work
    if not row[9]: row[9] = [row[1]]

open(B + 'data/oldfac.js', 'w', encoding='utf-8').write(
    "/* Members of Made in Qatar Gate imported from the platform's old site madeinqatar.qa (tools/gen_old_qa.py, owner 2026-11-28): name, sector,\n"
    "   location, type, verified, logo sheet, logo cell, old url, description, products, municipality, {id, en, d_en, web, logo_src, dups}.\n"
    "   Arabic = faithful translation of the old English text (kept as en / d_en). Official contact: the company website only; no person. */\n"
    "window.MIGOLDFAC=" + J(fac) + ";\nwindow.MIGOLDFAC_TO={};\nwindow.MIGOLDFAC_URLMAP={};\n")
open(B + 'data/oldprod.js', 'w', encoding='utf-8').write(
    "/* Products listed by the members on the old site (tools/gen_old_qa.py): Arabic name, description, category, photo sheet, photo cell,\n"
    "   old url, {id, en, d_en, img_src}. Each is linked to its company through MIGP2F (= the company's MIGOLDFAC[i][7]). */\n"
    "window.MIGOLDP=" + J(prod) + ";\nwindow.MIGOLDP_TO={};\nwindow.MIGOLDP_URLMAP={};\n"
    "/* factory page of each product, same order as MIGOLDP */\nwindow.MIGP2F=" + J(p2f) + ";\n")

# ---------------------------------------------------------------- tenders
TS = [(r'Medical|Pharma', 'المستلزمات الطبية والأدوية', 'Medical & pharmaceutical'), (r'Electrical Power|Cable', 'الكهرباء والكابلات', 'Electrical & cables'),
      (r'Electronic|Automation|Smart Tech', 'الإلكترونيات والأتمتة', 'Electronics & automation'), (r'Automotive', 'السيارات وقطع الغيار', 'Automotive & spare parts'),
      (r'Oil|Gas|Petro|Coke', 'النفط والغاز والبتروكيماويات', 'Oil, gas & petrochemicals'), (r'Chemical', 'الكيماويات', 'Chemicals'),
      (r'Alumin|Metal|Steel', 'المعادن والألمنيوم', 'Metals & aluminium'), (r'Safety|Security', 'معدات السلامة والأمن', 'Safety & security equipment'),
      (r'Glass', 'الزجاج', 'Glass'), (r'Textile|Clothing', 'المنسوجات والملابس', 'Textiles & clothing'), (r'Wood|Furniture', 'الأثاث والأخشاب', 'Furniture & wood'),
      (r'Air Cond', 'التكييف والتبريد', 'HVAC'), (r'Plastic|Pvc', 'البلاستيك', 'Plastics'), (r'Paper|Stationary|Printing|Office', 'الورق والقرطاسية', 'Paper & stationery'),
      (r'Food|Water', 'الأغذية والمياه', 'Food & water'), (r'Energy|Renewable', 'الطاقة', 'Energy'),
      (r'Construction|Building|Heavy|Mining|Road|Stone|Gypsum', 'مواد البناء والصناعات الثقيلة', 'Construction & heavy industry'),
      (r'Equipment|Mechanical', 'الآلات والمعدات', 'Machinery & equipment'), (r'.', 'المواد والمنتجات الصناعية', 'Industrial materials & products')]
for _rx, _a, _e in TS: pair(_a, _e)
def tsector(cats):
    s = ' '.join(c for c in cats if c != 'RFQs')
    for rx, a, e in TS:
        if re.search(rx, s, re.I): return a
    return 'المواد والمنتجات الصناعية'
ENT = load(TR + 'ent.json')
for _rx, _a, _e in ENT: pair(_a, _e)
def entity(pur):
    p = re.sub(r'\s+', ' ', re.sub(r'[^a-z ]', ' ', (pur or '').lower().replace('electicity', 'electricity'))).strip()
    if not p or 'announces' in p: return ''
    for rx, a, e in ENT:
        if re.search(rx, p): return a
    raise SystemExit('tender entity without an Arabic name: %r' % pur)
def mkey(s):  # the same rule as MIGOPPKEY in site.py
    return re.sub(r'^-+|-+$', '', re.sub(r'[^a-z0-9_-]+', '-', str(s).lower()))
def money(s):
    m = re.search(r'([\d][\d,]*(?:\.\d+)?)', s or '')
    if not m: return ''
    v = float(m.group(1).replace(',', ''))
    return ('%d' % v) if v == int(v) else ('%.2f' % v)
SMALLW = set('a an and as at by for from in into of on or per the to with via'.split())
def en_title(t):
    """the old site's English title, readable: «SIC of» = Supply, Installation and Commissioning of (as the Arabic says); small words in
    lower case"""
    t = re.sub(r'^S\.?I\.?C\.?\s+(?:of|for|and)\b', 'Supply, Installation and Commissioning of', t, flags=re.I)
    w = t.split(' ')
    return ' '.join(x.lower() if i and x.lower() in SMALLW and x[:1].isupper() and x[1:].islower() else x for i, x in enumerate(w))
TTL = load(W + 'tend_titles.json'); TT = merged('tend')
TIDX = {t.lower(): i for i, t in enumerate(TTL)}
NONQA_T = re.compile(r'petronas carigali iraq|quetta electric', re.I)
tend, tdrop, tkeys, told = [], collections.Counter(), set(), {}
def nr(s): return re.sub(r'[^a-z0-9]', '', (s or '').lower())
seen = {}
for r in load(W + 'tend_all.json'):
    if NONQA_T.search(r['pur'] or ''): tdrop['not a Qatar purchaser'] += 1; continue
    k1 = (nr(r['ref']), nr(entity(r['pur'])), r['dl'] or r['date'])
    k2 = (nr(r['title']), nr(entity(r['pur'])), r['dl'] or r['date'])
    dup = (k1 in seen) if len(nr(r['ref'])) > 3 else (k2 in seen)   # a tender with its own reference is a copy only of the same reference
    if dup:
        tdrop['the same tender published twice'] += 1; told[r['url']] = seen.get(k1) or seen.get(k2); continue
    ti = TIDX[r['title_en'].lower()]; tr_ = TT[str(ti)]
    t_ar, t_en = (tr_[0], tr_[1]) if isinstance(tr_, list) else (tr_, r['title_en'])
    t_en = re.sub(r'\s*Interested Tenderers.*$', '', t_en)
    t_en = en_title(t_en)
    ref = re.sub(r'\s+', ' ', r['ref'] or '').strip(' .:') or r['tot'] or ''
    if ref.lower().startswith('competition'): ref = r['tot'] or ''
    rid = ref or 'MQ-%d' % r['id']
    if mkey(rid) in tkeys or not mkey(rid): rid = (ref + ' – ' if ref else 'MQ-') + str(r['id'])
    tkeys.add(mkey(rid))
    seen[k1] = rid; seen[k2] = rid
    low = r['title'].lower()
    typ = 'إعادة طرح مناقصة' if re.search(r're-?tender', low) else 'تعديل على مناقصة' if 'corrigendum' in low else 'مزايدة بيع' if re.match(r'(sale|selling)\b', low) else 'طلب معلومات' if re.search(r'\brfi\b|request for information', low) else 'طلب عروض أسعار' if re.search(r'\brfq\b|quotation', low) else 'مناقصة'
    dl = r['dl']
    if dl: st = 'منتهية' if dl < TODAY else ('تنتهي قريباً' if (datetime.date.fromisoformat(dl) - datetime.date.fromisoformat(TODAY)).days <= 7 else 'سارية')
    else: st = 'منتهية' if (datetime.date.fromisoformat(TODAY) - datetime.date.fromisoformat(r['date'])).days > 60 else ''
    loc_ar, code, loc_en = place(r['title'] + ' ' + (r['brief'] or '') + ' ' + (r['text'] or '')[:400])
    src = r['src'] if re.match(r'^https?://', r['src'] or '') and not re.search(r'madeinqatar', r['src']) else ''
    if re.match(r'^https?://www\.[^/]+/?$', src): src = src.replace('://www.', '://', 1)   # a site's home page, as the notice cites it
    bond = money(r['bond']); fee = money(r['fee'])
    tend.append([rid, typ, st, okpriv(t_ar, 'tender %d' % r['id']), entity(r['pur']), (loc_ar.split('، ')[-1] if code else ''), tsector(r['cats']), fee,
                 ('{:,}'.format(int(float(bond))) + ' ريال قطري') if bond else '', dl, code, ''])   # the source is never written (owner 2026-12-17)
    told[r['url']] = rid
    pair(t_ar, t_en)
    if bond: pair('{:,}'.format(int(float(bond))) + ' ريال قطري', 'QAR ' + '{:,}'.format(int(float(bond))))
for _a, _e in [('إعادة طرح مناقصة', 'Re-tender'), ('تعديل على مناقصة', 'Corrigendum'), ('مزايدة بيع', 'Sale (auction)'), ('طلب معلومات', 'Request for information'),
               ('طلب عروض أسعار', 'Request for quotation'), ('مناقصة', 'Tender'), ('سارية', 'Open'), ('تنتهي قريباً', 'Closing soon'), ('منتهية', 'Closed')]: pair(_a, _e)
tend.sort(key=lambda x: (x[9] or '0000', x[0]), reverse=True)
open(B + 'data/oldtend.js', 'w', encoding='utf-8').write(
    "/* Industrial tenders published on the platform's old site madeinqatar.qa, 2024-2026 (tools/gen_old_qa.py; official purchaser sources):\n"
    "   ref,type,status,title,entity,municipality name,sector,booklet fee (QAR),bond,deadline,municipality code,source url (empty: locked in data/sources-vault.jsonl, owner 2026-12-17). The status is computed\n"
    "   from the deadline (a past or unknown old deadline is «منتهية»: the archive); the pages compute it again on the visitor's day. */\n"
    "window.MIGTEND=" + J(tend) + ";\nwindow.MIGTEND_ALIAS={};\nwindow.MIGTEND_URLMAP={};\n")

# ---------------------------------------------------------------- RFQs (no personal field: name, mobile, e-mail, job title were never kept)
RT = merged('rfq')
NA = re.compile(r'^(not (provided|specified|mentioned|available|stated|explicitly)|to be (specified|confirmed|advised)|supplier|lead time|payment|prices to|submit|incoterm|delivery (or|and) |include|country of origin|shipment|freight|urgent lead|delivery/installation|supply,? installation)', re.I)
def deliv_en(s):
    s = re.sub(r'\s+', ' ', s or '').strip()
    if not s or NA.match(s): return ''
    s = re.split(r'\s+[–-]\s+exact|;\s*exact|\.\s*Exact|\s+\(|Qatar presumed|\.\s*Incoterm|\.\s*Installation|; Payment|\. Buyer|\. Supplier', s)[0]
    return s.strip(' .;,')
NOTCO = re.compile(r'^loft a\.?$', re.I)
RFQ_EN = {9213: 'Supply of cast iron centrifugal pumps', 9206: 'Request for quotation – urgent purchase of filtration materials',
          9202: 'Office supplies order – Qatar Polymer Industrial Company'}   # the old site gave these three titles in Arabic only
rfq, rkeys, rold, rdrop = [], set(), {}, collections.Counter()
for r in load(W + 'rfq.json'):
    t = RT.get(str(r['id']))
    if t is None: rdrop['not a request (an offer to sell or to rent)'] += 1; continue
    t_ar, d_ar, q_ar, l_ar = t
    no = re.sub(r'\s+', ' ', r['no'] or '').strip(' .') or 'Q%d' % r['id']
    if mkey(no) in rkeys or not mkey(no): no = '%s-%d' % (no, r['id'])
    rkeys.add(mkey(no))
    d_en = re.sub(r'\s+([,.;:])', r'\1', r['desc'] or '').strip()
    m = re.match(r'(.{20,320}?[.!?])(\s+[A-Z(]|$)', d_en); d_en = (m.group(1) if m else d_en[:320]).strip() if d_ar else ''
    co = '' if (not r['company'] or NOTCO.match(r['company'])) else r['company'].strip(' .')
    extra_ar, extra_en = [], []
    if r['project'] and d_ar: extra_ar.append('المشروع: ' + r['project'].strip(' .')); extra_en.append('Project: ' + r['project'].strip(' .'))
    if r['client'] and d_ar: extra_ar.append('العميل: ' + r['client'].strip(' .')); extra_en.append('Client: ' + r['client'].strip(' .'))
    if co: extra_ar.append('الجهة الطالبة: ' + co); extra_en.append('Requesting company: ' + co)
    det_ar = ' '.join([d_ar] + [x + '.' for x in extra_ar]).strip()
    det_en = ' '.join([d_en] + [x + '.' for x in extra_en]).strip()
    q_en = (r['qty'] or '').strip() if q_ar else ''
    l_en = deliv_en(r['deliv']) if l_ar else ''
    if l_ar and not l_en: l_en = deliv_en(r['loc'])
    loc_ar, code, _ = place(' '.join([r['deliv'] or '', r['loc'] or '', r['title'] or '', r['desc'] or '']))
    if re.search(r'jordan|aqaba|riyadh|saudi|yemen|egypt', (r['deliv'] or '') + (r['desc'] or ''), re.I): code = ''
    for s, w in ((det_ar, 'rfq'), (det_en, 'rfq'), (q_ar, 'rfq'), (l_ar, 'rfq')): okpriv(s, '%s %d' % (w, r['id']))
    rfq.append([no, r['date'], t_ar, det_ar, l_ar, q_ar, r['dl'], code, '', tsector(r['cats']), [det_en, l_en, q_en]])
    rold[r['url']] = no
    pair(t_ar, RFQ_EN.get(r['id']) or re.sub(r'\s+', ' ', r['title']).strip())
rfq.sort(key=lambda x: (x[1] or '', x[0]), reverse=True)
open(B + 'data/oldrfq.js', 'w', encoding='utf-8').write(
    "/* RFQs received on the platform's old site madeinqatar.qa, 2024-2026 (tools/gen_old_qa.py; the requester's name, mobile, e-mail and job\n"
    "   title were never kept): no,date,title,details,delivery,qty,deadline,municipality code,url,sector,[details, delivery, qty in English]. */\n"
    "window.MIGRFQ=" + J(rfq) + ";\n")

# ---------------------------------------------------------------- news (about Qatar / GCC industry, trade and the economy) and events
NT = load(TR + 'news.json'); NK = load(W + 'news_keep.json')
NALL = {n['id']: n for n in load(X + 'news.json')}
rs = open(B + 'data/real.js', encoding='utf-8').read()
i0 = rs.index('window.REAL=') + len('window.REAL=')
REAL, end = json.JSONDecoder().raw_decode(rs[i0:])
REAL['news'] = [n for n in REAL['news'] if not str(n.get('oid', '')).startswith('mq')]
REAL['events'] = [e for e in REAL['events'] if not str(e.get('id', '')).endswith('-2024-mq')]
nold = {}
for i in NK:
    n, t = NALL[i], NT[str(i)]
    links = n.get('source_links') or []
    body = n['content_text'] or ''
    if links and 'qna.org.qa' in links[0]: sn, url = 'وكالة الأنباء القطرية (قنا)', links[0]
    elif links and 'qatar-tribune' in links[0]: sn, url = 'قطر تريبيون', links[0]
    elif re.search(r'\bQNA\s*$', body.strip()): sn, url = 'وكالة الأنباء القطرية (قنا)', n['url']
    elif re.search(r'qatar ?tribune\s*$', body.strip(), re.I): sn, url = 'قطر تريبيون', n['url']
    else: sn, url = 'منصة صنع في قطر', n['url']
    REAL['news'].append({'title_ar': okpriv(t[0], 'news'), 'summary_ar': okpriv(t[1], 'news'), 'source_name': sn, 'date': n['date'][:10], 'category_ar': t[3],
                         'region_code': 'DOH' if re.search(r'\bdoha\b', body, re.I) else None, 'url': url, 'image_file': '', 'oid': 'mq%d' % i})
    nold[n['url']] = 'mq%d' % i
    pair(t[0], clean(n['title'])); pair(t[1], t[2])
pair('وكالة الأنباء القطرية (قنا)', 'Qatar News Agency (QNA)'); pair('قطر تريبيون', 'Qatar Tribune'); pair('منصة صنع في قطر', 'Made in Qatar Gate')
for _c, _e in [('اقتصاد', 'Economy'), ('استثمار', 'Investment'), ('طاقة', 'Energy'), ('صناعة', 'Industry'), ('تجارة', 'Trade'), ('تقنية', 'Technology'), ('معارض', 'Exhibitions')]: pair(_c, _e)
REAL['news'].sort(key=lambda x: x.get('date') or '', reverse=True)
EVS = [  # the old site's 3 events (all real, all past: 2024); dates as the old site gave them, MotoGP's end date corrected to the race weekend
    {'id': 'djwe-2024-mq', 'name_ar': 'معرض الدوحة للمجوهرات والساعات 2024', 'name_en': 'Doha Jewellery and Watches Exhibition 2024', 'start_date': '2024-02-05', 'end_date': '2024-02-11',
     'city': 'الدوحة', 'region_code': 'DOH', 'venue': 'مركز الدوحة للمعارض والمؤتمرات', 'organizer': '', 'sector_ar': 'المجوهرات والساعات', 'url': '', 'past': True,
     'about_ar': 'يحتفي معرض الدوحة للمجوهرات والساعات بدورته العشرين في 2024، ويعود إلى مركز الدوحة للمعارض والمؤتمرات، ويعرض مجوهرات حصرية وحرفية متقنة.',
     'about_en': 'The Doha Jewellery and Watches Exhibition celebrates its 20th edition in 2024, returning to the Doha Exhibition and Convention Centre, with exclusive jewellery and exquisite craftsmanship.',
     'source_url': '', 'image_file': '', 'old': 'https://madeinqatar.qa/event/doha-jewellery-and-watches-exhibition-2024/'},
    {'id': 'qiff-2024-mq', 'name_ar': 'مهرجان قطر الدولي للأغذية 2024', 'name_en': 'Qatar International Food Festival 2024', 'start_date': '2024-02-07', 'end_date': '2024-02-17',
     'city': 'الدوحة', 'region_code': 'DOH', 'venue': 'إكسبو، منطقة العائلة في حديقة البدع', 'organizer': 'قطر للسياحة (زوروا قطر)', 'sector_ar': 'الأغذية والضيافة', 'url': '', 'past': True,
     'about_ar': 'أكبر مهرجان للأغذية في قطر وأطولها عمراً، يقدّمه «زوروا قطر» في منطقة العائلة بإكسبو في حديقة البدع، احتفاءً بالعام الثقافي المغربي 2024، بمطاعم وطهاة وتجارب طهي وعروض حية.',
     'about_en': "Qatar's longest-running food festival, brought by Visit Qatar to the EXPO family zone in Al Bidda Park, celebrating the Morocco Year of Culture 2024 with restaurants, chefs, cooking theatre and live entertainment.",
     'source_url': '', 'image_file': '', 'old': 'https://madeinqatar.qa/event/qatar-international-food-festival-2024/'},
    {'id': 'motogp-qatar-2024-mq', 'name_ar': 'جائزة قطر الكبرى للدراجات النارية (موتو جي بي) 2024', 'name_en': 'MotoGP Qatar Airways Grand Prix of Qatar 2024', 'start_date': '2024-03-08', 'end_date': '2024-03-10',
     'city': 'لوسيل', 'region_code': 'DAA', 'venue': 'حلبة لوسيل الدولية', 'organizer': '', 'sector_ar': 'الرياضة والفعاليات', 'url': '', 'past': True,
     'about_ar': 'جولة بطولة العالم للدراجات النارية «موتو جي بي» على حلبة لوسيل الدولية، ضمن مهرجان لوسيل للسرعة 2024 الذي جمع سباق موتو جي بي وسباق قطر 1812 كم لبطولة العالم للتحمل.',
     'about_en': 'The MotoGP world championship round at Lusail International Circuit, part of Lusail Speed Fest 2024, which combined the MotoGP Grand Prix and the Qatar 1812 km round of the FIA World Endurance Championship.',
     'source_url': '', 'image_file': '', 'old': 'https://madeinqatar.qa/event/motogp-qatar-airways-grand-prix-2024/'}]
eold = {}
EVX = {e['url']: e for e in load(X + 'events.json')}
for e in EVS:
    o = e.pop('old')
    if o not in EVX: raise SystemExit('event url not in the export: ' + o)
    eold[o] = e['id']
    REAL['events'].append(e)
    for a, b in [(e['name_ar'], e['name_en']), (e['about_ar'], e['about_en']), (e['venue'], ''), (e['sector_ar'], '')]: pair(a, b)
for a, b in [('مركز الدوحة للمعارض والمؤتمرات', 'Doha Exhibition and Convention Centre'), ('إكسبو، منطقة العائلة في حديقة البدع', 'EXPO family zone, Al Bidda Park'),
             ('حلبة لوسيل الدولية', 'Lusail International Circuit'), ('قطر للسياحة (زوروا قطر)', 'Qatar Tourism (Visit Qatar)'), ('المجوهرات والساعات', 'Jewellery and watches'),
             ('الأغذية والضيافة', 'Food and hospitality'), ('الرياضة والفعاليات', 'Sports and events'), ('لوسيل', 'Lusail')]: pair(a, b)
REAL['events'].sort(key=lambda x: x.get('start_date') or '')
for a, b in [('لا توجد فعاليات قادمة مسجّلة حالياً.', 'No upcoming events are listed at the moment.'), ('أرشيف الفعاليات ←', 'Events archive →'), ('⏹ حدث سابق (أرشيف)', '⏹ Past event (archive)'), ('اليوم 2 من أيام الحدث', 'Day 2 of the event'), ('عرض المزيد (527 منشأة أخرى)', 'Show more (527 more companies)')]: pair(a, b)
open(B + 'data/real.js', 'w', encoding='utf-8').write(rs[:i0] + J(REAL) + rs[i0 + end:])

# ---------------------------------------------------------------- the old item URLs → their new pages (deploy/old_urls.py)
from urllib.parse import urlparse, unquote
def path(u): return unquote(urlparse(u).path) or '/'
OLD = {}
for row_i, row in enumerate(fac):
    OLD[path(row[7])] = '@m%d' % row_i
    for d in row[11].get('dups', []): OLD[path(d)] = '@m%d' % row_i
for p in P:
    k = pidx.get(p['id']) if p['id'] in pidx else pidx.get(prod_alias.get(p['id']))
    if k is not None: OLD[path(p['url'])] = '/market#p%d' % (1000 + k)
for u, rid in told.items():
    if rid: OLD[path(u)] = '/tenders#no-' + mkey(rid)
for u, no in rold.items(): OLD[path(u)] = '/rfqs#no-' + mkey(no)
for u, oid in nold.items(): OLD[path(u)] = '/news#n-' + oid
for u, eid in eold.items(): OLD[path(u)] = '/event#' + eid
json.dump(dict(sorted(OLD.items())), open(B + 'deploy/legacy/madeinqatar-old-items.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)

# ---------------------------------------------------------------- the English pairs (public texts only; the RFQs' members-only details are not here)
for a, e in EN.items(): okpriv(a, 'i18n'); okpriv(e, 'i18n')
json.dump(EN, open(B + 'data/i18n-old.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)

nf = sum(1 for r in fac if r[3] == 'مصنع')
print('companies %d (%d factories, %d companies/suppliers; %d with a logo, %d with a website), products %d (%d with a photo), tenders %d %s, rfqs %d, news +%d, events +%d, old urls %d, en pairs %d' % (
    len(fac), nf, len(fac) - nf, sum(1 for r in fac if r[5] >= 0), sum(1 for r in fac if r[11].get('web')), len(prod), sum(1 for r in prod if r[3] >= 0),
    len(tend), dict(collections.Counter(t[2] or '-' for t in tend)), len(rfq), len(NK), len(EVS), len(OLD), len(EN)))
print('left out: companies %s; products %s; tenders %s; rfqs %s; news %d off-topic of %d' % (
    len(plan['nonqa']), dict(pdrop), dict(tdrop), dict(rdrop), len(NALL) - len(NK), len(NALL)))
