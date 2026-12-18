# -*- coding: utf-8 -*-
# One static, indexable page per company of the directory (owner 2026-11-28: «كل مصنع يظهر في جوجل»), written at build time:
#   /company-<slug>   for every public-source company of data/factories.js MIGFAC (slug = its own `slug`) and every member of
#                     data/oldfac.js MIGOLDFAC that the directory lists (Qatar, not a removed duplicate, not already a MIGFAC row;
#                     slug = the member's address on the old site, /factories/<slug>/ — so the old address lands on its page).
# The page holds the profile itself (description, products, facts, the official contact block of a public-source company exactly as
# company.part.py shows it, its sources), Arabic and English (two blocks; data/i18n.js shows the visitor's language), the
# Organization JSON-LD with official values only, breadcrumbs, links to its municipality and sector hubs and to companies of its sector.
# A thin row (description under 10 words and fewer than 2 products) is noindex, follow and stays out of the sitemap.
# The hash profiles (company.html#N, company.html#x-<slug>) keep working and point their canonical and a link at this page;
# every card of the site links here through window.MIGPROF (/fac-paths.js, written below). No opportunity field is read here.
import json as _pjson, html as _ph

def _pjs(name, var):
    s = open(B + 'data/' + name, encoding='utf-8').read()
    i = s.index('window.%s=' % var) + len('window.%s=' % var)
    return _pjson.JSONDecoder().raw_decode(s[i:])[0]

_PEM = {'DOH': ('الدوحة', 'Doha'), 'RAY': ('الريان', 'Al Rayyan'), 'WAK': ('الوكرة', 'Al Wakrah'), 'KHO': ('الخور والذخيرة', 'Al Khor and Al Thakhira'), 'SHA': ('الشمال', 'Al Shamal'), 'USL': ('أم صلال', 'Umm Salal'), 'DAA': ('الضعاين', 'Al Daayen'), 'SHH': ('الشحانية', 'Al Shahaniya')}
_PCOVER = [('الغذائية', 'm2'), ('الأغذية', 'm2'), ('مواد البناء', 'm3'), ('الأسمنت', 'm3'), ('الحديد', 'm4'), ('الألمنيوم', 'm4'), ('المعادن', 'm4'), ('البتروكيماويات', 'm1'), ('الكيماويات', 'm1'), ('النفط', 'm1'), ('الأدوية', 'e1'), ('الطبية', 'e1'), ('الكهرباء', 'e2'), ('التكييف', 'e2'), ('الإلكترونيات', 'e2'), ('البلاستيك', 'm3'), ('الأثاث', 'm0'), ('الزجاج', 'm0'), ('الخرسانة', 'm3'), ('الرخام', 'm3'), ('المياه', 'm2'), ('المخابز', 'm2'), ('الزراعة', 'm2')]
_PCERT = {"Kitemark": ["علامة كايت مارك من BSI", "BSI Kitemark"], "Halal": ["شهادة حلال", "Halal certified"],
          "GMP": ["ممارسات التصنيع الجيد (GMP)", "Good Manufacturing Practice (GMP)"], "Municipalities Quality Mark": ["علامة الجودة القطرية", "Municipalities Quality Mark"], "FM Approved": ["اعتماد FM", "FM Approved"], "CE": ["علامة CE", "CE marking"],
          "Kosher": ["شهادة كوشر", "Kosher"], 
          "UL": ["مدرجة لدى UL", "UL listed"]}
def _pcover(s):
    for k, v in _PCOVER:
        if k in (s or ''): return v
    return 'e3'
def _ppos(c): return '%s%% %s%%' % ((c % 10) * 100 / 9, (c // 10) * 100 / 9)
_pe = lambda t: _ph.escape(str(t if t is not None else ''), quote=True)
def _pnn(t):
    t = re.sub(r'[ةه]', 'ه', str(t)); t = re.sub(r'[ىي]', 'ي', t); t = re.sub(r'[أإآ]', 'ا', t)
    return re.sub(r'^(مصنع|شركة|الشركة)\s+', '', re.sub(r'\s+', ' ', t)).strip().lower()
def _ptr(s):
    """English of an Arabic text from the dictionary (seo.part.py _en), or None"""
    if not s: return ''
    try: return _en(s)
    except Exception: return None

PAGE_SEO = globals().get('PAGE_SEO') or {}
PROFILE_KEYS = []

def build_profiles(OUT):
    MIGFAC = [f for f in _pjs('factories.js', 'MIGFAC') if f and f.get('slug')]
    OLD = _pjs('oldfac.js', 'MIGOLDFAC'); OLD_TO = _pjs('oldfac.js', 'MIGOLDFAC_TO') or {}
    OLDP = _pjs('oldprod.js', 'MIGOLDP'); P2F = _pjs('oldprod.js', 'MIGP2F')
    PCAT = {'food': ('الصناعات الغذائية', 'Food industries'), 'build': ('مواد البناء', 'Building materials'), 'plastic': ('البلاستيك والتغليف', 'Plastics & packaging'),
            'elec': ('الكهرباء والتكييف', 'Electrical & air conditioning'), 'glass': ('الزجاج', 'Glass'), 'metal': ('المعادن والألمنيوم', 'Metals & aluminium'),
            'petro': ('البتروكيماويات', 'Petrochemicals'), 'med': ('الطبي والأدوية', 'Medical & pharmaceuticals'), 'furn': ('الأثاث', 'Furniture'),
            'cosm': ('التجميل والعناية الشخصية', 'Cosmetics & personal care'), 'other': ('منتجات صناعية متنوعة', 'Other industrial products')}
    def member_prods(o):
        """the products a member listed (data/oldprod.js, linked by MIGP2F = its old URL): (ar, en, (sheet, cell) or None, market link, category ar/en)"""
        out = []
        for i, p in enumerate(OLDP):
            if not p or i >= len(P2F) or not P2F[i] or P2F[i] != o[7]: continue
            ex = p[6] if len(p) > 6 and isinstance(p[6], dict) else {}
            c = PCAT.get(p[2], PCAT['other'])
            out.append((p[0], ex.get('en') or _ptr(p[0]), (p[3], p[4]) if isinstance(p[3], int) and p[3] >= 0 else None, 'market.html#p%d' % (1000 + i), c))
        return out
    def em_of(txt):
        for c, (a, e) in _PEM.items():
            if a in (txt or ''): return c
        return ''
    # ---- the pages: MIGFAC first (the directory's order), then the members the directory lists
    rows, taken, names, xname, alias, xmem = [], {}, set(), {}, {}, {}
    for f in MIGFAC:
        s = re.sub(r'[^a-z0-9-]+', '-', f['slug'].lower()).strip('-')
        if not s or s in taken: continue
        taken[s] = 1; names.add(_pnn(f['name_ar'])); xname.setdefault(_pnn(f['name_ar']), 'company-' + s)
        rows.append(('x', f['slug'], s, f))
    for oi, o in enumerate(OLD):
        if not o or not o[0] or str(oi) in OLD_TO or re.search(r'obeikan|العبيكان', o[0], re.I): continue
        if not (o[2] in ('دولة قطر', 'دولة قطر') or em_of(o[2]) or (len(o) > 10 and o[10] in _PEM)): continue
        if _pnn(o[0]) in names:
            if _pnn(o[0]) in xname: alias[str(oi)] = xname[_pnn(o[0])]; xmem.setdefault(xname[_pnn(o[0])], []).append(o)  # the same company as a public-source row: its page (and its listed products)
            continue
        m = re.search(r'/(?:factories|supporting-facilitie)/([^/?#]+)/?$', o[7] or '')   # its old address (a factory or a supporting facility)
        s = re.sub(r'[^a-z0-9-]+', '-', (m.group(1) if m else '').lower()).strip('-') or 'member-%d' % oi
        if s in taken: s += '-member'
        if s in taken: continue
        taken[s] = 1; names.add(_pnn(o[0]))
        rows.append(('m', oi, s, o))
    path = {}
    for kind, k, s, r in rows: path[(kind, k)] = 'company-' + s
    # /fac-paths.js: every card's link (window.MIGPROF), read by the pages that list companies
    mp = {'x': {r[1]: 'company-' + r[2] for r in rows if r[0] == 'x'}, 'm': dict(alias, **{str(r[1]): 'company-' + r[2] for r in rows if r[0] == 'm'})}
    open(OUT + 'fac-paths.js', 'w', encoding='utf-8').write(
        '/* the static page of every directory company (profiles.part.py): MIGPROF("x", slug) / MIGPROF("m", row) → its address */\n'
        'window.MIGFACURL=' + _pjson.dumps(mp, ensure_ascii=False, separators=(',', ':')) + ';\n'
        'window.MIGPROF=function(k,v){var p=window.MIGFACURL&&MIGFACURL[k]&&MIGFACURL[k][String(v)];return p||(k==="x"?"company.html#x-"+encodeURIComponent(v):"company.html#"+v)};\n')
    # ---- the sector neighbours (same sector label, both kinds)
    def sector(kind, r): return r['sector_ar'] if kind == 'x' else r[1]
    by_sec = {}
    for kind, k, s, r in rows: by_sec.setdefault(sector(kind, r), []).append((kind, k, s, r))
    css = pages['company'][2] + '''
.cph .lgx i { background-size: 1000% 1000%; }
.plinks { display: flex; flex-wrap: wrap; gap: 8px; } .plinks a { background: var(--green-soft); color: var(--green); border-radius: 999px; padding: 5px 12px; font-weight: 700; font-size: .84rem; }
.pchips { display: flex; flex-wrap: wrap; gap: 6px; }
'''
    js = ('<script>(function(){if(window.MIGLANG!=="en")return;var a=document.querySelectorAll("[data-l]");for(var i=0;i<a.length;i++)a[i].hidden=a[i].getAttribute("data-l")!=="en";'
          '})();</script>')
    n_idx = n_thin = n_en = 0
    for kind, k, s, r in rows:
        key = 'company-' + s
        mprods = []
        if kind == 'x':
            ox = {}
            f = r; name_ar, name_en = f['name_ar'], f.get('name_en') or ''
            code = f.get('region_code') or em_of(f.get('city'))
            desc_ar = f.get('description_ar') or ''; desc_en = f.get('description_en') or _ptr(desc_ar) or ''
            mprods = [x for o in xmem.get('company-' + s, []) for x in member_prods(o)]
            prods = mprods or [(p, _ptr(p), None, None) for p in (f.get('main_products_ar') or [])]
            city_ar = f.get('city') or ''; city_en = _ptr(city_ar) or ''
            sec_ar = f.get('sector_ar') or ''; sec_en = _ptr(sec_ar) or ''
            logo = ''
            label_ar, label_en = 'بيانات من مصادر عامة – غير مسجّل في المنصة', 'Public-source data – not registered on the platform'
            hashu = 'company.html#x-' + f['slug']
        else:
            o = r; ox = o[11] if len(o) > 11 and isinstance(o[11], dict) else {}; name_ar = o[0]; name_en = ox.get('en') or _ptr(name_ar) or ''
            code = (o[10] if len(o) > 10 and o[10] in _PEM else '') or em_of(o[2])
            desc_ar = o[8] or ''; desc_en = ox.get('d_en') or _ptr(desc_ar) or ''
            own = member_prods(o)
            if own: prods = own
            else: prods = [(p, _ptr(p), None, None) for p in (o[9] or [])]
            city_ar = o[2] if code else 'قطر (البلدية غير محددة)'; city_en = (_ptr(city_ar) or '') if code else 'Qatar (municipality not stated)'
            sec_ar = o[1] or ''; sec_en = _ptr(sec_ar) or ''
            logo = ('<i role="img" aria-label="%s" style="background-image:url(img/old/lg%d.jpg);background-position:%s"></i>' % (_pe(name_ar), o[5], _ppos(o[6]))) if isinstance(o[5], int) and o[5] >= 0 else ''
            label_ar, label_en = 'منشأة في الدليل', 'Listed in the directory'   # imported from the old site: DATA, not a paying member (owner 2026-12-04)
            hashu = 'company.html#%d' % k
        em_ar, em_en = _PEM.get(code, ('', ''))
        thin = len(desc_ar.split()) < 10 and len(prods) < 2
        en_ok = bool(name_en and desc_en and not _AR.search(name_en + desc_en))
        url = PURL(key)
        # ---- the two language blocks
        def block(L):
            EN = L == 'en'
            T = (lambda a, e: e) if EN else (lambda a, e: a)
            nm = (name_en or name_ar) if EN else name_ar
            dsc = (desc_en or '') if EN else desc_ar
            city = (city_en or city_ar) if EN else city_ar
            em = em_en if EN else em_ar
            sec = (sec_en or sec_ar) if EN else sec_ar
            pl = []
            for pr in prods:
                pa, pe, img, href = pr[:4]
                t = (pe or '') if EN else pa
                if not t or (EN and _AR.search(t)): continue
                cat = (pr[4][1] if EN else pr[4][0]) if len(pr) > 4 and pr[4] else ''
                pl.append((t, img, href, pa, cat))
            # each listed product: its photo (img/old sprite), name and market category, linked to its market card
            cs = lambda c: ('<small class="muted" style="padding:0 10px 10px;margin-top:-6px;font-size:.74rem">%s</small>' % _pe(c)) if c else ''
            if prods and any(x[1] for x in pl):
                ph = '<div class="pgrid">' + ''.join('<a class="pi" href="%s" data-q="%s"><span class="im sp" role="img" aria-label="%s" style="background-image:url(img/old/pr%d.jpg);background-position:%s"></span><b>%s</b>%s</a>' % (_pe(h or 'market.html'), _pe(pa), _pe(t), im[0], _ppos(im[1]), _pe(t), cs(c)) if im else '<a class="pi" href="%s" data-q="%s"><span class="im" style="background-image:url(img/%s.jpg)"></span><b>%s</b>%s</a>' % (_pe(h or 'market.html'), _pe(pa), _pcover(sec_ar), _pe(t), cs(c)) for t, im, h, pa, c in pl) + '</div>'
            else:
                ph = '<div class="pchips">' + (''.join('<a class="chip chip-gray" href="%s" data-q="%s">%s</a>' % (_pe(h or 'market.html'), _pe(pa), _pe(t)) for t, im, h, pa, c in pl) or '<span class="muted">—</span>') + '</div>'
            facts = ''
            if kind == 'x' and r.get('founded'): facts += '<dt>%s</dt><dd>%s</dd>' % (T('سنة التأسيس', 'Founded'), _pe(r['founded']))
            facts += '<dt>%s</dt><dd>%s</dd>' % (T('القطاع', 'Sector'), _pe(sec))
            if kind == 'm' and r[3]: facts += '<dt>%s</dt><dd>%s</dd>' % (T('النوع', 'Type'), _pe({'مصنع': T('مصنع', 'Factory'), 'شركة ومورد': T('شركة ومورد', 'Company & supplier')}.get(r[3], r[3])))
            facts += '<dt>%s</dt><dd>%s%s</dd>' % (T('الموقع', 'Location'), _pe(city), (' · ' + _pe(em)) if em and em not in city else '')
            if kind == 'x':
                addr = r.get('address_en' if EN else 'address_ar') or ''
                if addr: facts += '<dt>%s</dt><dd>%s</dd>' % (T('العنوان', 'Address'), _pe(addr))
                if r.get('certifications'): facts += '<dt>%s</dt><dd>%s</dd>' % (T('الشهادات والاعتمادات', 'Certifications'), T('، ', ', ').join(_pe(_PCERT[c][1 if EN else 0] if c in _PCERT else c) for c in r['certifications']))
                mk = r.get('export_markets_en' if EN else 'export_markets_ar') or []
                if mk: facts += '<dt>%s</dt><dd>%s</dd>' % (T('أسواق التصدير', 'Export markets'), T('، ', ', ').join(_pe(x) for x in mk))
            side = ''
            if kind == 'x':
                tel, mail = r.get('official_tel') or '', r.get('official_email') or ''
                web = ('https://' + re.sub(r'^https?://', '', r['website'])) if r.get('website') else ''
                oc = ''
                if tel: oc += '<dt>%s</dt><dd><a href="tel:%s" dir="ltr">%s</a></dd>' % (T('الهاتف', 'Phone'), _pe(re.sub(r'[^\d+]', '', tel)), _pe(tel))
                if mail: oc += '<dt>%s</dt><dd><a href="mailto:%s" dir="ltr">%s</a></dd>' % (T('البريد', 'E-mail'), _pe(mail), _pe(mail))
                if web: oc += '<dt>%s</dt><dd><a href="%s" target="_blank" rel="nofollow noopener" dir="ltr" style="word-break:break-all">%s</a></dd>' % (T('الموقع', 'Website'), _pe(web), _pe(re.sub(r'^https?://', '', r['website']).rstrip('/')))
                side += '<div class="card2"><h2>%s</h2>%s</div>' % (T('بيانات التواصل الرسمية', 'Official contact details'),
                        ('<dl class="cpf">%s</dl><p class="muted" style="font-size:.78rem;margin-top:8px">%s</p>' % (oc, T('كما تنشرها الشركة على موقعها الرسمي (هاتف المقسم والبريد العام للشركة فقط).', 'As the company publishes them on its official website (switchboard and general company e-mail only).'))) if oc else
                        '<p class="muted" style="font-size:.88rem">%s</p>' % T('لم نجد بيانات تواصل رسمية منشورة نستطيع تأكيدها. تواصل عبر المنصة.', 'No published official contact details we could confirm. Contact through the platform.'))
                srcs = [u for u in (r.get('sources') or [r.get('source_url')]) if u and re.match(r'^https?://', u)]
                src_html = '<div class="card2"><h2>%s</h2><p class="muted" style="font-size:.82rem;margin-bottom:6px">%s</p><ul style="margin:0;padding-inline-start:18px;display:flex;flex-direction:column;gap:4px;font-size:.84rem">%s</ul></div>' % (
                    T('المصادر', 'Sources'), T('كل معلومة في هذا الملف من هذه الصفحات العامة.', 'Every item on this profile comes from these public pages.'),
                    ''.join('<li><a href="%s" target="_blank" rel="nofollow noopener" dir="ltr" style="word-break:break-all">%s</a></li>' % (_pe(u), _pe(re.sub(r'^https?://(www\.)?', '', u).rstrip('/'))) for u in srcs)
                    + ('<li>%s</li>' % T('المنتجات وصورها: من ملف الشركة على الموقع السابق للمنصة (madeinqatar.qa).', "Products and photos: from the company's listing on the platform's previous site (madeinqatar.qa).") if mprods else '')) if srcs else ''
            else:
                src_html = ''
                # a member imported from the old site (tools/gen_old_qa.py): its official contact is its company website only, when it has one
                web = ox.get('web') or ''
                side += '<div class="card2"><h2>%s</h2>%s</div>' % (T('بيانات التواصل الرسمية', 'Official contact details'),
                        ('<dl class="cpf"><dt>%s</dt><dd><a href="%s" target="_blank" rel="nofollow noopener" dir="ltr" style="word-break:break-all">%s</a></dd></dl><p class="muted" style="font-size:.78rem;margin-top:8px">%s</p>' % (
                            T('الموقع', 'Website'), _pe(web), _pe(re.sub(r'^https?://(www\.)?', '', web).rstrip('/')), T('الموقع الإلكتروني الرسمي للشركة. للتواصل والطلبات استخدم المنصة.', "The company's official website. For contact and requests, use the platform."))) if web else
                        '<p class="muted" style="font-size:.88rem">%s</p>' % T('للتواصل مع المنشأة وإرسال الطلبات استخدم المنصة.', 'To contact the company and send requests, use the platform.'))
            side += ('<div class="card2"><span class="vbadge"%s>%s</span><div class="cpa"><a class="btn btn-green" href="contact.html#rfq-form" data-rfq="%s">📝 %s</a></div></div>'
                     % (' style="background:var(--sunken);color:var(--muted)"', T(label_ar, label_en), _pe(name_ar), T('اطلب عرض سعر عبر المنصة', 'Request a quote through the platform')))
            # «هل هذه منشأتك؟» (owner 2026-12-04 «مفيش حساب من غير دفع»): every directory company — imported or public-source — is claimed
            # at registration: the profile's path and name go with the request; the account opens after payment; the team verifies the claim
            claim_href = 'register.html?claim=%s&n=%s#form' % (_up.quote('/' + key, safe=''), _up.quote(nm[:160], safe=''))
            side += '<div class="card2"><h2>%s</h2><p class="muted" style="font-size:.88rem">%s</p><a class="btn btn-gold" style="width:100%%;justify-content:center;margin-top:8px" href="%s" rel="nofollow">%s</a></div>' % (
                T('هل هذه منشأتك؟', 'Is this your company?'),
                T('سجّل شركتك واختر باقتك وادفع الرسوم؛ يُفتح حسابك بعد الدفع، ويتحقق فريق المنصة من ملكيتك للملف، ثم تحدّث بياناتك وتضيف منتجاتك وشهاداتك وصورك حسب باقتك.', 'Register your company, choose a package and pay; your account opens after payment and the platform team verifies that the profile is yours, then you update your data and add products, certificates and photos as your package allows.'),
                _pe(claim_href), T('سجّل منشأتك', 'Register your company'))
            # hubs: the municipality, the sector, the directory
            hubs = '<div class="plinks">'
            if em: hubs += '<a href="region.html#%s">📍 %s</a>' % (code, _pe(T('مصانع ' + em_ar, 'Factories in ' + em_en)))
            if sec: hubs += '<a href="factories.html#q=%s">🏷️ %s</a>' % (_pe(_up.quote(sec_ar)), _pe(T('منشآت قطاع ' + sec_ar, (sec_en or sec_ar) + ' companies')))
            hubs += '<a href="factories.html">🏭 %s</a></div>' % T('دليل المصانع', 'Factory directory')
            sim = [x for x in by_sec.get(sector(kind, r), []) if x[2] != s][:8]
            simh = ''
            if sim:
                def snm(x):
                    if x[0] == 'x': return (x[3].get('name_en') or x[3]['name_ar']) if EN else x[3]['name_ar']
                    return ((_ptr(x[3][0]) or x[3][0]) if EN else x[3][0])
                def sem(x):
                    c = x[3].get('region_code') if x[0] == 'x' else (x[3][10] if len(x[3]) > 10 else '')
                    return _PEM.get(c, ('', ''))[1 if EN else 0]
                simh = '<div class="card2"><h2>%s</h2><div class="sim">%s</div></div>' % (T('منشآت في نفس القطاع', 'Companies in the same sector'), ''.join(
                    '<a href="%s"><span class="l">%s</span><span style="min-width:0"><b>%s</b><small>%s</small></span></a>' % ('company-' + x[2], _pe(re.sub(r'^(مصنع|شركة|الشركة|مؤسسة)\s+', '', snm(x))[:1]), _pe(snm(x)), _pe(sem(x))) for x in sim))
            chips = '<span>🏷️ %s</span><span>📍 %s</span><span>%s</span>' % (_pe(sec), _pe(em or city), _pe(T(label_ar, label_en)))
            hero = ('<section class="phero cph"><span class="bg" style="background-image:url(img/%s.jpg)"></span><div class="wrap"><nav class="crumb"><a href="home.html">%s</a> › <a href="factories.html">%s</a>%s › %s</nav>'
                    '<div class="row"><span class="lgx">%s</span><div style="min-width:0">' + ('<p role="heading" aria-level="1" style="margin:0;font-size:clamp(1.7rem,4vw,2.7rem);font-weight:800;line-height:1.35;text-wrap:balance">%s</p>' if EN else '<h1 style="margin:0">%s</h1>') + '<div class="chips">%s</div></div></div></div></section>') % (
                _pcover(sec_ar), T('الرئيسية', 'Home'), T('دليل المصانع', 'Factory directory'), (' › <a href="region.html#%s">%s</a>' % (code, _pe(em))) if em else '', _pe(nm),
                logo or '<b>%s</b>' % _pe(re.sub(r'^(مصنع|شركة|الشركة|مؤسسة)\s+', '', nm)[:1]), _pe(nm), chips)
            main = ('<main class="wrap pbody2"><div class="cpg"><div style="display:flex;flex-direction:column;gap:16px;min-width:0">'
                    '<div class="card2"><h2>%s</h2><p class="desc">%s</p></div><div class="card2"><h2>%s</h2>%s</div><div class="card2"><h2>%s</h2><dl class="cpf">%s</dl></div>%s'
                    '<div class="card2"><h2>%s</h2>%s</div>%s</div><aside style="display:flex;flex-direction:column;gap:14px">%s</aside></div></main>') % (
                T('عن المنشأة', 'About the company'), _pe(dsc or T('منشأة في دليل منصة صنع في قطر.', 'A company in the Made in Qatar Gate directory.')),
                T('المنتجات والخدمات', 'Products and services'), ph, T('معلومات المنشأة', 'Company facts'), facts, src_html,
                T('روابط ذات صلة', 'Related pages'), hubs, simh, side)
            return '<div data-l="%s"%s%s>%s%s</div>' % (L, ' hidden translate="no"' if EN else '', '', hero, main)
        body = block('ar') + block('en')
        # ---- JSON-LD: the company with official values only
        org = {"@type": "Organization", "@id": url + "#org", "name": name_en or name_ar, "alternateName": name_ar if name_en else None,
               "description": (desc_en or desc_ar) or None, "url": url,
               "address": {"@type": "PostalAddress", "addressLocality": city_en or city_ar, "addressRegion": em_en or None, "addressCountry": "QA"}}
        if kind == 'x':
            if r.get('address_en'): org['address']['streetAddress'] = r['address_en']
            if r.get('website'): org['url'] = 'https://' + re.sub(r'^https?://', '', r['website'])  # its own official site; this page is the WebPage about it
            if r.get('official_tel'): org['telephone'] = r['official_tel']
            if r.get('official_email'): org['email'] = r['official_email']
            if r.get('founded'): org['foundingDate'] = str(r['founded'])
            if r.get('certifications'): org['hasCredential'] = [{"@type": "EducationalOccupationalCredential", "credentialCategory": "certification", "name": _PCERT[c][1] if c in _PCERT else c} for c in r['certifications']]
        else:
            org['memberOf'] = {"@id": SITE + "#org"}
            if ox.get('web'): org['url'] = ox['web']  # its own official site; this page is the WebPage about it
        kn = [x[1] for x in prods if x[1] and not _AR.search(x[1])]
        if kn: org['knowsAbout'] = kn[:20]
        org = {a: b for a, b in org.items() if b is not None}
        org['address'] = {a: b for a, b in org['address'].items() if b is not None}
        # [2026-12-18] SEO audit: keep <title> within ~65 characters and the meta description within ~160 (Google cuts the rest)
        def _fit(t, n):
            t = re.sub(r'\s+', ' ', t or '').strip()
            if len(t) <= n: return t
            c = t[:n - 1].rsplit(' ', 1)[0].rstrip(' ،,:;–—-')
            return (c or t[:n - 1]) + '…'
        def _ttl(nm, mid, tail):
            for t in (nm + mid + tail, nm + tail): 
                if len(t) <= 65: return t
            return _fit(nm, 65 - len(tail)) + tail
        title = _ttl(name_ar, ' – دليل المصانع', ' | صنع في قطر')
        d_ar = (desc_ar or ('%s: منشأة في دليل منصة صنع في قطر' % name_ar))
        d_ar = '%s — %s%s' % (name_ar, d_ar, (' (%s)' % em_ar) if em_ar else '') if name_ar not in d_ar else d_ar
        if len(d_ar) < 70: d_ar = d_ar.rstrip('. ') + ' — منشأة في دليل منصة صنع في قطر، اطلب عرض سعر عبر المنصة.'
        PAGE_SEO[key] = {"desc": _fit(d_ar, 160), "kw": ', '.join(x for x in (name_ar, name_en, sec_ar, em_ar, 'مصانع ' + em_ar if em_ar else '') if x),
                         "parents": [('دليل المصانع', 'factories.html')] + ([(em_ar, 'region.html')] if em_ar else []),
                         "ld": [org], "main": url + "#org", "noindex": thin, "en": en_ok,
                         "t_en": _ttl(name_en, ' – Factory directory', ' | Made in Qatar Gate') if en_ok else '', "d_en": (_fit(desc_en, 160) if en_ok else ''),
                         "src": ['data/factories.js' if kind == 'x' else 'data/oldfac.js', 'profiles.part.py']}
        h = page(title, 'factories', css, body, js, main=False, key=key)
        open(OUT + key + '.html', 'w', encoding='utf-8').write(fill_counts(h, key))
        PROFILE_KEYS.append(key)
        n_thin += thin; n_idx += not thin; n_en += en_ok
    print('profiles: %d company pages (%d public-source, %d members), %d indexed, %d thin (noindex), %d with an English pair' % (len(rows), sum(1 for x in rows if x[0] == 'x'), sum(1 for x in rows if x[0] == 'm'), n_idx, n_thin, n_en))
    return path
