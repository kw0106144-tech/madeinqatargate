"""Checks a built folder before it is uploaded to Cloudflare Pages.
Refuses: too many files, a file over 25 MiB, a secret-looking value, an empty home page, a hand-typed or disagreeing count."""
import os, re, sys

out = sys.argv[1]
LIMIT_FILES, LIMIT_BYTES = 20000, 25 * 1024 * 1024
# (a key starts a token: «desk-grey-…» in a shop's product address is not one)
SECRET = re.compile(rb'((?<![A-Za-z0-9_-])sk-[A-Za-z0-9_-]{24,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|cfut_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)')
errors, n = [], 0
for d, _, fs in os.walk(out):
    for f in fs:
        p = os.path.join(d, f); n += 1
        size = os.path.getsize(p)
        if size > LIMIT_BYTES:
            errors.append('too big (%d MiB): %s' % (size // 1048576, os.path.relpath(p, out)))
        if f.endswith(('.html', '.js', '.json', '.txt', '.xml', '.css', '.webmanifest')):
            with open(p, 'rb') as fh:
                if SECRET.search(fh.read()):
                    errors.append('secret-looking value: ' + os.path.relpath(p, out))

# ---- counts (owner 2026-11-28): «every number on the home page and sub-pages is computed from the data and agrees across pages».
# site.py fills every count from the data files ({{N_<KEY>}}) and writes _counts.json; here every built page is read as a visitor
# sees it (a number animated by data-count / data-n is that number) and a number in front of a directory / product / tender /
# opportunity / RFQ / award / project / news word must be one of the computed counts of that kind, or an approved figure of
# COUNT_ALLOW (the owner's registered total, plan limits, a sourced fact about a zone or a programme). The same words with two
# different numbers on two pages is refused too.
import html as _html, json as _json
_COUNT_KIND = [  # (kind, the word after the number), first match wins
    ('rfq', r'طلبات? عروض? (?:ال)?أسعار|طلبات? عرض سعر|طلبات? سعر|طلباً'),
    ('tend', r'مناقصات|مناقصتان|مناقصة|فرصة(?! عمل| وظيف)|فرص(?! عمل| العمل| وظيف)'),
    ('award', r'ترسيات|ترسية'),
    ('proj', r'مشروعات|مشاريع|مشروعاً|مشروع(?! قانون)'),
    ('prod', r'منتجات|منتجاً|منتج'),
    ('news', r'أخبار|خبراً|خبر'),
    ('zones', r'منطقة صناعية وحرة|مناطق صناعية وحرة'),
    ('dir', r'منشآت|منشأة|مصانع|مصنعاً|مصنع|شركات|شركة'),
]
_COUNT_KEYS = {'dir': ('N_DIR', 'N_DIR_FLOOR', 'N_FAC', 'N_PUB'), 'prod': ('N_PROD', 'N_PROD_FLOOR', 'N_XPROD', 'N_MPROD'),
               'tend': ('N_TEND', 'N_TEND_FLOOR', 'N_ALL', 'N_OPEN'), 'rfq': ('N_RFQ', 'N_RFQ_FLOOR', 'N_RFQPUB', 'N_ALL', 'N_OPEN'),
               'award': ('N_AWARDS',), 'proj': ('N_PROJ',), 'news': ('N_NEWS',), 'zones': ('N_ZONES',)}
_CNUM = r'(?<![\w.,/:\-])([0-9٠-٩][0-9٠-٩,٬]*)(\s*ألف)?(\s*\+)?\s*'
_CRX = re.compile(_CNUM + '(' + '|'.join('(?:%s)' % w for _, w in _COUNT_KIND) + r')(?![\u0621-\u0652])((?:\s+(?![0-9\u0660-\u0669])[^\s<>|·،,.:;!؟?()«»"\'\[\]{}]+){0,3})')
_CKIND = [(k, re.compile('^(?:%s)' % w)) for k, w in _COUNT_KIND]
_ANIM = re.compile(r'(<(\w+)\b[^>]*?\bdata-(?:count|n)="([0-9,]+)"[^>]*>)[^<]*(</\2>)')

def _page_text(h):
    h = re.sub(r'<style\b[^>]*>.*?</style>', ' ', h, flags=re.S | re.I)
    h = _ANIM.sub(lambda m: m.group(1) + m.group(3) + m.group(4), h)   # the number the visitor sees once it has counted up
    h = re.sub(r'<[^>]+>', ' ', h)
    return re.sub(r'\s+', ' ', _html.unescape(h))

def check_counts(out, pages, allow, errors):
    """pages: [(relative path, Arabic page html)]; allow: [(page regex, text regex, why)]"""
    cp = os.path.join(out, '_counts.json')
    if not os.path.exists(cp):
        errors.append('counts: _counts.json is missing (site.py writes it: the counts were not computed)'); return
    C = _json.load(open(cp, encoding='utf-8'))
    ok = dict((k, set(C[x] for x in keys if isinstance(C.get(x), int))) for k, keys in _COUNT_KEYS.items())
    seen, used, found = {}, set(), 0
    for rel, h in pages:
        t = _page_text(h)
        for m in _CRX.finditer(t):
            num, thou, word = m.group(1), m.group(2), m.group(4)
            n = int(num.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')).replace(',', '').replace('٬', '') or 0) * (1000 if thou else 1)
            if n == 0 or (1990 <= n <= 2100 and not thou and ',' not in num):
                continue   # a placeholder the page's script fills, or a year
            kind = next(k for k, rx in _CKIND if rx.match(word))
            ctx = t[max(0, m.start() - 40):m.end()]
            found += 1
            hit = [i for i, (pg, rx, _) in enumerate(allow) if re.search(pg, rel) and re.search(rx, ctx)]
            if hit:
                used.update(hit); continue
            if n not in ok[kind]:
                errors.append('counts: %s shows «%s» — not a count computed from the data (%s: %s); compute it in site.py ({{N_…}}) or, for an '
                              'approved figure, add it to COUNT_ALLOW' % (rel, m.group(0).strip(), kind, ', '.join(str(x) for x in sorted(ok[kind])) or 'none'))
                continue
            label = re.sub(r'\s+', ' ', (word + m.group(5)).strip())
            seen.setdefault((kind, label), {}).setdefault(n, set()).add(rel)
    for (kind, label), vals in sorted(seen.items()):
        per = {}
        for v, ps in vals.items():
            for pg in ps: per.setdefault(pg, set()).add(v)
        if len(vals) > 1 and all(len(x) < 3 for x in per.values()):   # a label with 3+ numbers on one page is a table (per region, per sector)
            errors.append('counts: «%s» shows different numbers on different pages: %s' % (label, '; '.join('%s on %s' % (v, ', '.join(sorted(p)[:3])) for v, p in sorted(vals.items()))))
    for i, (pg, rx, why) in enumerate(allow):
        if i not in used:
            print('check: note: COUNT_ALLOW entry %r matches no page today (%s)' % (rx, why))
    print('check: counts: %d numbers next to count words, all computed or approved' % found if not [e for e in errors if e.startswith('counts:')] else 'check: counts: REFUSED')

# approved figures and words that are not platform counts (page regex, text regex, why); a stale entry is reported, never silently kept
COUNT_ALLOW = [
    (r'^(home|index|register)\.html$', r'(?:حتى |["«] *)\d+ منتج', 'plan limits of the plan cards (data/plan.js), not a count'),
    (r'^(cities|region)\.html$', r'(?:أكثر من|نحو|تستضيف أكثر من|عبر) [\d,]+(?: ألف)? (?:شركة|مصنع)', "a zone's or a municipality's own published figure, not a platform count"),
    (r'^company-[a-z0-9-]+\.html$', r'.', "a company's own figure in its profile (data/factories.js, data/oldfac.js: its description and products), not a platform count"),
]
check_counts(out, [(f, open(os.path.join(out, f), encoding='utf-8', errors='replace').read()) for f in sorted(os.listdir(out)) if f.endswith('.html')], COUNT_ALLOW, errors)
# ---- official contacts of the public-source directory companies (owner decision 2026-11-28): data/factories.js MIGFAC may carry
# official_tel (a switchboard / landline / toll-free number, never a mobile) and official_email (a generic company mailbox on the
# company's own website domain, never a person's address), each with the pages it comes from (sources). Anything else is refused.
_GEN = set("info sales contact contactus contact-us enquiry enquiries inquiry inquiries office export exports marketing procurement purchasing business bd trade orders order customerservice customer.service customercare cs support hello mail admin reception general qatar doha connect".split())
def _gcc_rows(out):
    """data/gccbranches.js MIGGCC («فروع المصانع الخليجية», gccbranches.part.py): the same official-contact rule as MIGFAC"""
    p = os.path.join(out, 'data', 'gccbranches.js')
    if not os.path.exists(p): return []
    s = open(p, encoding='utf-8').read()
    return _json.loads(s[s.index('window.MIGGCC=') + len('window.MIGGCC='):s.rindex(';')])
def check_contacts(out, errors):
    p = os.path.join(out, 'data', 'factories.js')
    if not os.path.exists(p):
        return
    s = open(p, encoding='utf-8').read()
    rows = _json.loads(s[s.index('window.MIGFAC=') + len('window.MIGFAC='):s.rindex(';')]) + _gcc_rows(out)
    n = 0
    for f in rows:
        if not f:
            continue
        nm = f.get('name_en') or f.get('name_ar')
        t, e = f.get('official_tel') or '', (f.get('official_email') or '').lower()
        if (t or e) and not [u for u in (f.get('sources') or []) if str(u).startswith('http')]:
            errors.append('contacts: %s has official contacts without the pages they come from (sources)' % nm)
        if t:
            n += 1
            d = re.sub(r'\D', '', t)
            if not re.match(r'^(9744\d{7}|800\d{4,8})$', d):
                errors.append('contacts: %s official_tel %r is not a Qatar landline (+974 4…), switchboard or toll-free number (mobiles never)' % (nm, t))
        if e:
            n += 1
            m = re.match(r'^([a-z0-9._-]+)@([a-z0-9.-]+\.[a-z]{2,})$', e)
            site = re.sub(r'^www\d*\.', '', re.sub(r'^[a-z]+://', '', (f.get('website') or '').lower())).split('/')[0]
            if not m or m.group(1) not in _GEN:
                errors.append('contacts: %s official_email %r is not a generic company mailbox' % (nm, e))
            elif not site or not (m.group(2) == site or m.group(2).endswith('.' + site) or site.endswith('.' + m.group(2))):
                errors.append("contacts: %s official_email %r is not on the company's own website domain (%s)" % (nm, e, site or 'none'))
    print('check: official contacts: %d values, all landline / generic company mailbox' % n if not [x for x in errors if x.startswith('contacts:')] else 'check: official contacts: REFUSED')
check_contacts(out, errors)
# ---- official contacts of the project owners / contractors (owner review 2026-12-05): data/projects.js PROJECTS_REAL column 17 =
# [{role, name_ar, name_en, tel, email, website, sources, checked}], members only (tools/opps_split.mjs LOCK.pr: the public file carries []).
# tel: a Qatar landline / switchboard, a toll-free number or an official 3-digit service number (Ashghal 188), never a mobile; email: a
# generic mailbox on the entity's own website domain; sources: the entity's own https pages. The public projects.js must hold none of it.
def _proj_rows(path):
    if not os.path.exists(path): return []
    for l in open(path, encoding='utf-8'):
        if l.startswith('MIG.PROJECTS_REAL = '): return _json.loads(l[len('MIG.PROJECTS_REAL = '):].strip().rstrip(';'))
    return []
def check_project_contacts(out, errors):
    src = _proj_rows(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'projects.js'))
    n = 0
    for r in src:
        for c in (r[17] if len(r) > 17 and isinstance(r[17], list) else []):
            nm = '%s %s' % (r[0], c.get('name_en') or c.get('name_ar'))
            site = re.sub(r'^www\d*\.', '', re.sub(r'^[a-z]+://', '', (c.get('website') or '').lower())).split('/')[0]
            srcs = [u for u in (c.get('sources') or []) if str(u).startswith('https://')]
            if not site or not srcs or not all(re.sub(r'^https://(www\d*\.)?', '', u).split('/')[0].lower().endswith(site) for u in srcs):
                errors.append("contacts: project %s: every contact needs the entity's website and https pages on that site (sources)" % nm)
            if c.get('role') not in ('owner', 'contractor', 'consultant') or not c.get('name_ar') or not c.get('name_en'):
                errors.append('contacts: project %s: role (owner/contractor/consultant) and both names are required' % nm)
            t, e = c.get('tel') or '', (c.get('email') or '').lower()
            if t:
                n += 1
                if not re.match(r'^(9744\d{7}|800\d{4,8}|1\d\d)$', re.sub(r'\D', '', t)):
                    errors.append('contacts: project %s tel %r is not a Qatar landline, toll-free or official short number (mobiles never)' % (nm, t))
            if e:
                n += 1
                m = re.match(r'^([a-z0-9._-]+)@([a-z0-9.-]+\.[a-z]{2,})$', e)
                if not m or m.group(1) not in _GEN:
                    errors.append('contacts: project %s email %r is not a generic mailbox' % (nm, e))
                elif not (m.group(2) == site or m.group(2).endswith('.' + site) or site.endswith('.' + m.group(2))):
                    errors.append("contacts: project %s email %r is not on the entity's own website domain (%s)" % (nm, e, site))
    for r in _proj_rows(os.path.join(out, 'data', 'projects.js')):
        if len(r) > 17 and r[17]:
            errors.append('contacts: project %s: the public data/projects.js carries the members-only contacts' % r[0])
    print('check: project contacts: %d values, all official, members only' % n if not [x for x in errors if x.startswith('contacts: project')] else 'check: project contacts: REFUSED')
check_project_contacts(out, errors)
# ---- privacy (owner 2026-11-28): no phone number or e-mail address of any person in a public file. The imported data of the old site
# (members, products, tenders, RFQs, news: tools/gen_old_qa.py), the dictionary and every company page are read as published; the only
# addresses allowed are the platform's own (docs/IDENTITY-APPROVED.md) and the official company contacts of data/factories.js MIGFAC that
# check_contacts accepted. The export's placeholders («[phone removed]» …) must not reach a page either.
_EMAIL = re.compile(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}')
_PHONE = re.compile(r'(?<![\w/.\-+])(?:\+?974[\s-]?)?[3-7]\d{3}[\s-]?\d{4}(?![\w/])|\+974[\s-]?\d[\d\s-]{6,}')
def _texts(rel, t):
    """every string value of a data file (window.X=… lines are JSON), except reference numbers: column 0 of the tender / RFQ rows,
    and the ref / id / url / *_url fields"""
    out = []
    def walk(v, key=None, col=None):
        if isinstance(v, str):
            if col == 0 or key in ('ref', 'id', 'oid', 'url', 'detail_url') or (key or '').endswith('_url'): return
            out.append(v)
        elif isinstance(v, dict):
            for k, x in v.items(): walk(x, k)
        elif isinstance(v, list):
            rows = all(isinstance(x, list) for x in v if x is not None) and rel.endswith(('oldtend.js', 'oldrfq.js'))
            for i, x in enumerate(v): walk(x, key, None) if not rows else [walk(y, key, j) for j, y in enumerate(x or [])]
    for m in re.finditer(r'^(?:window\.[A-Za-z0-9_]+|MIG\.[A-Za-z0-9_]+ ?)= ?(.*?);?\s*$', t, re.M):
        try: walk(_json.JSONDecoder().raw_decode(m.group(1))[0])
        except ValueError: out.append(m.group(1))
    if rel.endswith('.json'):
        try: walk(_json.loads(t))
        except ValueError: out.append(t)
    if not out and not rel.endswith('.json'): out.append(t)
    return out
def check_privacy(out, errors):
    allow_mail, allow_tel = {'info@madeinqatar.qa'}, {'44023000'}
    p = os.path.join(out, 'data', 'factories.js')
    if os.path.exists(p):
        s = open(p, encoding='utf-8').read()
        for f in _json.loads(s[s.index('window.MIGFAC=') + len('window.MIGFAC='):s.rindex(';')]):
            if f and f.get('official_email'): allow_mail.add(f['official_email'].lower())
            if f and f.get('official_tel'): allow_tel.add(re.sub(r'\D', '', f['official_tel'])[-8:])
    for f in _gcc_rows(out):
        if f and f.get('official_email'): allow_mail.add(f['official_email'].lower())
        if f and f.get('official_tel'): allow_tel.add(re.sub(r'\D', '', f['official_tel'])[-8:])
    files = [os.path.join('data', f) for f in ('oldfac.js', 'oldprod.js', 'oldtend.js', 'oldrfq.js', 'oldsup.js', 'real.js', 'i18n-en.js', 'legacy-urls.json', 'gccbranches.js')]
    files += [f for f in sorted(os.listdir(out)) if f.startswith('company') and f.endswith('.html')] + ['news.html', 'tenders.html', 'rfqs.html', 'market.html', 'suppliers.html', 'factories.html', 'events.html', 'gcc-branches.html']
    n = 0
    for rel in files:
        fp = os.path.join(out, rel)
        if not os.path.exists(fp): continue
        t = open(fp, encoding='utf-8', errors='replace').read(); n += 1
        t = re.sub(r'\?v=[0-9a-f]{8}\b', '', t)   # a file's cache-busting hash (all digits now and then) is not a phone
        if rel.endswith('.js') or rel.endswith('.json'):
            t = '\n'.join(_texts(rel, t))   # the texts of the data, without the reference numbers (a tender / RFQ number is not a phone)
        if '[phone removed]' in t or '[email removed]' in t or '[name removed]' in t:
            errors.append('privacy: %s holds a placeholder of a removed contact' % rel)
        for m in _EMAIL.findall(t):
            if m.lower() not in allow_mail and not re.search(r'\.(png|jpe?g|webp|svg|gif)$', m, re.I): errors.append('privacy: %s: e-mail address %s' % (rel, m))
        for m in _PHONE.findall(t):
            if re.sub(r'\D', '', m)[-8:] not in allow_tel: errors.append('privacy: %s: phone-like number %s' % (rel, m.strip()))
    print('check: privacy: %d public files read, no personal phone or e-mail' % n if not [x for x in errors if x.startswith('privacy:')] else 'check: privacy: REFUSED')
check_privacy(out, errors)
# ---- search engines (owner 2026-11-28: «تظهر في جوجل ونسق البيانات زي ما جوجل طالب»): every JSON-LD block parses and has a
# schema.org context, no rating / review is claimed, the sitemap lists each indexable page once at its clean address (never a
# redirecting .html address, a noindex page or a missing one), robots.txt names the sitemap, llms.txt exists.
def check_seo(out, errors):
    ld_rx = re.compile(r'<script type="application/ld\+json">(.*?)</script>', re.S)
    built = {}
    for f in sorted(os.listdir(out)):
        if not f.endswith('.html'): continue
        h = open(os.path.join(out, f), encoding='utf-8', errors='replace').read()
        built[f[:-5]] = h
        ti, he = h.find('<title>'), h.find('</head>')
        if ti < 0 or he < 0 or ti > he:   # the English head (functions/_middleware.js enHead) reads the <head> only
            errors.append('seo: %s: the <title> is not inside <head>' % f)
        for blk in ld_rx.findall(h):
            try:
                j = _json.loads(blk)
            except ValueError as e:
                errors.append('seo: %s: JSON-LD does not parse (%s)' % (f, e)); continue
            if 'schema.org' not in str(j.get('@context', '')):
                errors.append('seo: %s: JSON-LD without the schema.org @context' % f)
            if re.search(r'"(aggregateRating|reviewRating|review)"|"@type": ?"(Review|AggregateRating)"', blk):
                errors.append('seo: %s: a rating or review in JSON-LD (none exists)' % f)
    sm = os.path.join(out, 'sitemap.xml')
    locs = re.findall(r'<loc>([^<]+)</loc>', open(sm, encoding='utf-8').read()) if os.path.exists(sm) else []
    if not locs: errors.append('seo: the sitemap is missing or empty')
    if len(locs) != len(set(locs)): errors.append('seo: the sitemap lists an address twice')
    for u in locs:
        k = re.sub(r'^https://madeinqatar\.qa/', '', u) or 'home'
        if k.endswith('.html') or '#' in u or '?' in u: errors.append('seo: sitemap address that redirects or carries a fragment: ' + u); continue
        h = built.get(k)
        if h is None: errors.append('seo: sitemap address without a page: ' + u); continue
        if re.search(r'<meta name="robots" content="noindex', h): errors.append('seo: noindex page in the sitemap: ' + u)
        c = re.search(r'<link rel="canonical" href="([^"]+)"', h)
        if not c or c.group(1) != u: errors.append('seo: %s: canonical %s is not its sitemap address' % (k, c.group(1) if c else 'missing'))
    rb = os.path.join(out, 'robots.txt')
    if not os.path.exists(rb) or 'Sitemap: https://madeinqatar.qa/sitemap.xml' not in open(rb, encoding='utf-8').read(): errors.append('seo: robots.txt without the sitemap line')
    if not os.path.exists(os.path.join(out, 'llms.txt')): errors.append('seo: llms.txt is missing')
    print('check: seo: %d sitemap addresses, %d pages with JSON-LD' % (len(locs), sum(1 for h in built.values() if 'application/ld+json' in h)) if not [e for e in errors if e.startswith('seo:')] else 'check: seo: REFUSED')
check_seo(out, errors)
# ---- the platform's bank account (owner 2026-11-28): only on the invoice (a PDF made by the Functions, never a file here) and the
# payment page, which reads it from data/bank.js (generated by tools/invoice/build_assets.py). Any other page, data file, llms.txt or
# sitemap that carries the IBAN or the account number is refused.
def check_bank(out, errors):
    p = os.path.join(out, 'data', 'bank.js')
    if not os.path.exists(p):
        errors.append('bank: data/bank.js is missing (the payment page shows the account from it)'); return
    s = open(p, encoding='utf-8').read()
    vals = [v for v in re.findall(r'"(?:iban|account_no)": "([^"]+)"', s) if v]
    vals += [v.replace('-', '') for v in vals if '-' in v]
    hits = []
    for root, _, files in os.walk(out):
        for f in files:
            fp = os.path.join(root, f)
            if fp == p or not re.search(r'\.(html|js|json|txt|xml|css|md)$', f): continue
            t = open(fp, encoding='utf-8', errors='replace').read()
            if any(v in t for v in vals): hits.append(os.path.relpath(fp, out))
    if hits: errors.append('bank: the bank account is outside the payment page and the invoice: ' + ', '.join(sorted(hits)[:10]))
    print('check: bank account: only data/bank.js (the payment page)' if not hits else 'check: bank account: REFUSED')
check_bank(out, errors)
if n > LIMIT_FILES:
    errors.append('too many files: %d' % n)
# ---- the source of a tender / award (owner khaled 2026-12-17 «شيل المصادر من الملفات»): never readable in this public repository's data;
# tools/daily_media/merge.py locks it into data/sources-vault.jsonl (tools/sources/sealing.py). RFQs keep theirs.
def check_sources(out, errors):
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sys.path.insert(0, os.path.join(root, 'tools', 'sources'))
    import sealing, json as _j
    def val(rel, prefix):
        try:
            for l in open(os.path.join(root, rel), encoding='utf-8').read().split('\n'):
                if l.startswith(prefix): return _j.loads(l[len(prefix):].rstrip().rstrip(';'))
        except (OSError, ValueError):
            pass
        return None
    hits = sealing.readable(val('data/real.js', 'window.REAL=') or {})
    T = val('data/oldtend.js', 'window.MIGTEND=') or []
    hits += [('oldtend', r[0] if r else '', 'column 11') for r in T if isinstance(r, list) and len(r) > 11 and r[11]]
    if os.path.exists(os.path.join(out, 'data', 'sources-vault.jsonl')): errors.append('sources: data/sources-vault.jsonl is in the site (deploy/build.sh removes it)')
    if hits:
        errors.append('sources: a tender / award source is readable in the data (%d; lock it: python3 -I tools/sources/sealing.py .): %s'
                      % (len(hits), ' | '.join('%s %s %s' % h for h in hits[:10])))
    print('check: tender / award sources readable in the data: %d' % len(hits))
check_sources(out, errors)
# no page address shows a file extension (khaled 2026-12-22, a standing rule): deploy/clean_urls.py cleaned the links of this build
_pg = {f[:-5] for f in os.listdir(out) if f.endswith('.html')}
_ext = re.compile(r'(?:href|action)=\\?["\'](?:https://(?:www\.)?madeinqatar\.qa)?/?([a-z0-9-]+)\.html?(?=[#?"\'\\])')
for r, _, fs in os.walk(out):
    for f in fs:
        if f.endswith(('.html', '.js')):
            for m in _ext.finditer(open(os.path.join(r, f), encoding='utf-8', errors='replace').read()):
                if m.group(1) in _pg: errors.append('address with a file extension in %s: %s' % (f, m.group(0))); break
idx = os.path.join(out, 'index.html')
if not os.path.exists(idx) or os.path.getsize(idx) < 5000:
    errors.append('index.html is missing or empty')
if errors:
    print('check: REFUSED\n  ' + '\n  '.join(errors)); sys.exit(1)
print('check: OK, %d files' % n)
