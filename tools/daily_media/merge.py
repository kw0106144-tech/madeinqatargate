"""«التحديث اليومي»: merge researched news, procurement / award news, project news, events and videos into
data/real.js (news, awards, events, tenders and RFQs), data/projects.js, data/videos.js and the English dictionary data/i18n-en.js.
With market.json it also updates the last closes of REAL.market (the exchange's stocks and indices), and new-market.json adds a new
row (a stock or an index of the exchange, with its first close read from its own page: PLAYBOOK «Market prices»).
With new-offers.json it adds / re-checks the retail offers of data/offers.js, and on EVERY run it removes the offers that have ended
(section «offers» below; PLAYBOOK «العروض / Offers»).
Every input item must be real and verified (see tools/daily_media/PLAYBOOK.md); this script only validates, de-duplicates
and writes. Usage (repo root): python3 -I tools/daily_media/merge.py . <dir with new-*.json and / or market.json>"""
import json, re, sys, os, datetime, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sources'))
import sealing  # tools/sources/sealing.py: a tender's / award's source is locked, never written readable (owner 2026-12-17)
REPO, M = sys.argv[1], sys.argv[2]
TODAY = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=3)).strftime('%Y-%m-%d')  # Qatar date (UTC+3, as the pages' MIGTODAY and functions/_lib/open.js)
AR = re.compile(r'[\u0600-\u06FF]')
PHONE = re.compile(r'(\+?\d[\d \-]{8,}\d)')
MAIL = re.compile(r'[\w.+-]+@[\w-]+\.[\w.]+')

TAILS = {}
def load_js(path, var):
    """the file = a header comment of ANY number of lines (data/real.js: 4 lines, data/videos.js: 2), then the one line
    window.VAR=<JSON>; and any later lines (data/real.js: REAL_OPPALIAS). The header and the later lines are written back unchanged."""
    s = open(path, encoding='utf-8').read()
    pre = 'window.%s=' % var
    lines = s.split('\n')
    i = next((k for k, l in enumerate(lines) if l.startswith(pre)), None)
    if i is None: sys.exit('%s: no line starts with %s' % (path, pre))
    head, line, tail = '\n'.join(lines[:i]), lines[i], '\n'.join(lines[i + 1:])
    TAILS[path] = tail
    return head, json.loads(line[len(pre):].rstrip().rstrip(';'))

def dump_js(path, head, var, obj):
    open(path, 'w', encoding='utf-8').write((head + '\n' if head else '') + 'window.%s=' % var + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + ';\n' + TAILS.get(path, ''))

def read(name):
    p = os.path.join(M, name)
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else []

def clean(t):
    return re.sub(r'\s+', ' ', re.sub('[\u200e\u200f\u202a-\u202e\u2066-\u2069]', '', t or '')).strip()  # bidi marks dropped

def safe(*texts):
    for t in texts:
        if MAIL.search(t or ''):
            return False
    return True

dhead, D = load_js(REPO + '/data/i18n-en.js', 'I18N_EN')
rhead, R = load_js(REPO + '/data/real.js', 'REAL')
vhead, V = load_js(REPO + '/data/videos.js', 'MIGVIDS')
added = {'news': 0, 'awards': 0, 'projects': 0, 'events': 0, 'videos': 0, 'dict': 0}
drop = []
MISS = []
REGS = ('DOH', 'RAY', 'WAK', 'KHO', 'SHA', 'USL', 'DAA', 'SHH')

NUM = re.compile(r'[0-9\u0660-\u0669][0-9\u0660-\u0669,.:%/\-]*')
def tr(ar, en):
    ar, en = clean(ar), clean(en)
    if not (ar and en and AR.search(ar)) or AR.search(en): return
    na, ne = NUM.findall(ar), NUM.findall(en)
    if na:  # the browser looks numbers up as {n}, in order
        if na != ne:  # the English keeps its own numbers as written
            k = NUM.sub('{n}', ar)
            if k not in D: D[k] = en; added['dict'] += 1
            return
        ar, en = NUM.sub('{n}', ar), NUM.sub('{n}', en)
    if ar not in D:
        D[ar] = en; added['dict'] += 1

CUR, CUR_CODE, AWARD_KEY = 'estimated_value_aed', 'QAR', 'value_aed_million'  # the template's key names; the amounts are in QAR
AWARD_EXTRA = lambda v, vm, cur, a: {'value_sar_million': v}   # the old field name some page code still reads
KIND_STORE = {'gov': 'gov', 'semi-gov': 'semi-gov', 'private': 'pvt'}   # «pvt» = private buyer (the dashboard's private / RFQ tab)
COUNTRY_EN = 'Qatar'
GCC = ('Qatar', 'Saudi Arabia', 'Kuwait', 'United Arab Emirates', 'Bahrain', 'Oman')
EN_RULE = lambda t: None
# ---- REAL.market: the exchange of this country (its stocks and indices; PLAYBOOK «Market prices») and the currencies its stock prices
# are quoted in (an index has none)
EXCHANGE, STOCK_CCY = 'QSE', ('QAR',)
# ---- official tender dashboards whose PUBLIC list gives each notice's closing date but no publish date (the notice itself needs a
# login): Oman's Tender Board eTendering «المناقصات المطروحة» (2026-11-28: about 2,000 open tenders, none with a publish date). A tender /
# RFQ whose source_url is such a dashboard may come with publish_date "" (never a guessed date) when its closing date is in the future;
# it is stored as null and the pages show no publish date. Every other notice needs its publish date. The same list in every platform.
UNDATED_HOSTS = ('etendering.tenderboard.gov.om',)
# ---- procurement (owner 2026-11-28): every day, tenders (government / semi-government), RFQs and procurement requests (public and
# private) and contract awards (public and private), for three markets: local (this country), Gulf (the other GCC countries) and
# international (Africa, Asia, Europe). PLAYBOOK «Procurement». One rule set for every item:
#   - required fields (below), dates YYYY-MM-DD, the source page https (an official or reputable page opened on the day of the update);
#   - publish date not in the future; a tender / RFQ still open (its closing date AFTER today: one that closes today is closed, the
#     one rule of functions/_lib/open.js and site.py MIGOPEN) and closing after it was published;
#   - no duplicate: the same reference number + entity, the same title + entity, or the same notice / source page (on an official
#     dashboard of UNDATED_HOSTS, whose one URL lists every notice, the same reference number + title instead: page_key);
#   - no e-mail, phone number or person's name / contact line in any text;
#   - no «status» field: the pages derive open / closing soon / closed from closing_date, so a status is never stored as text.
DAY = re.compile(r'^\d{4}-\d{2}-\d{2}$')
HTTPS = re.compile(r'^https://[^\s/]+\.[^\s/]+')
PHONE2 = re.compile(r'(?:\+|00)\d[\d \-]{7,}\d|(?<![\w/.\-])0\d{8,10}(?![\w/.\-])')
PERSON_AR = re.compile(r'(?:^|[\s(،,:؛])(?:(?:الأستاذ|الأستاذة|المهندس|المهندسة|الدكتور|الدكتورة|السيد/|السيدة/)\s+|د\.\s*|م/\s*)[ء-ي]{2,}|للتواصل|للاستفسار|ضابط الاتصال|مسؤول الاتصال|مسئول الاتصال|الشخص المسؤول')
PERSON_EN = re.compile(r'\b(?:Mr|Mrs|Ms|Miss|Dr|Eng)\.?\s+[A-Z][a-z]+|\bcontact person\b|\battn\b|\battention:', re.I)
KINDS = ('gov', 'semi-gov', 'private')            # who buys: a government body, a government-owned / semi-government company, a private company
CATS = ('tender', 'rfq')                         # a tender (open / limited / practice) or a request for quotation / procurement request
INTL_MARKETS = ('gulf', 'africa', 'asia', 'europe')   # the markets the pages and plans know (Arab countries go to their continent)
CURRENCY = re.compile(r'^[A-Z]{3}$')

def bad_text(*texts):
    for t in texts:
        t = clean(t) if isinstance(t, str) else ''
        if MAIL.search(t): return 'e-mail in text'
        if PHONE2.search(t): return 'phone number in text'
        if PERSON_AR.search(t) or PERSON_EN.search(t): return "a person's name or contact line in text"
    return None

def dk(*parts):
    return '|'.join(re.sub(r'[\sـ]+', ' ', clean(p if isinstance(p, str) else '')).lower() for p in parts)

def money(v):
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0 else None

def host_of(u):
    m = re.match(r'^https://([^/\s:?#]+)', clean(u) if isinstance(u, str) else '')
    return m.group(1).lower() if m else ''

def undated_ok(t):
    """a notice of an official dashboard that publishes no date (UNDATED_HOSTS)"""
    h = host_of(t.get('source_url'))
    return any(h == x or h.endswith('.' + x) for x in UNDATED_HOSTS)

def page_key(t, url):
    """the «same notice / source page» key of a tender / RFQ / award: its page's URL, except on an official dashboard (UNDATED_HOSTS)
    whose ONE URL lists every notice (every row of Oman's Tender Board «المناقصات المطروحة» has the same source_url): there the notice
    is told apart by its reference number + title, so different notices of the dashboard are never dropped as duplicates"""
    url = clean(url) if isinstance(url, str) else ''
    if not url: return ''
    h = host_of(url)
    # hashed (tools/sources/sealing.py): a locked row keeps only these hashes in `source_key`, so its duplicate is still dropped
    return sealing.page_key(t, url, UNDATED_HOSTS)

def proc_common(t, closing=True):
    """the checks every tender / RFQ / award shares; returns the reason to drop it, or None"""
    if not isinstance(t, dict): return 'not an object'
    if 'status' in t: return 'status is never an input (the pages derive it from closing_date)'
    if t.get('kind') not in KINDS: return 'kind %r (gov|semi-gov|private)' % (t.get('kind'),)
    if not HTTPS.match(clean(t.get('source_url'))): return 'source_url is not https'
    if t.get('detail_url') and not HTTPS.match(clean(t['detail_url'])): return 'detail_url is not https'
    if not (clean(t.get('title_ar')) and AR.search(clean(t.get('title_ar'))) and clean(t.get('title_en')) and not AR.search(clean(t.get('title_en')))): return 'title_ar / title_en'
    if not (clean(t.get('sector_ar')) and clean(t.get('sector_en'))): return 'sector_ar / sector_en'
    if closing:
        pd, cd = clean(t.get('publish_date')), clean(t.get('closing_date'))
        if not DAY.match(cd): return 'closing_date not YYYY-MM-DD'
        if not pd:
            if not undated_ok(t): return 'publish_date is missing (only a notice of a dashboard that publishes no date may have none: %s)' % ' '.join(UNDATED_HOSTS)
        elif not DAY.match(pd): return 'publish_date not YYYY-MM-DD'
        elif pd > TODAY: return 'publish_date %s is in the future (today %s)' % (pd, TODAY)
        if cd <= TODAY: return 'closing_date %s is not after today (%s): the pages count it as closed' % (cd, TODAY)
        if pd and cd < pd: return 'closing_date before publish_date'
        if t.get('category') not in CATS: return 'category %r (tender|rfq)' % (t.get('category'),)
        if not clean(t.get('ref')): return 'ref (the notice number) is missing'
        if not clean(t.get('procurement_type')) and t.get('category') == 'rfq': return 'procurement_type (as published) is missing'
    v = t.get('estimated_value', t.get('value_million'))
    if v is not None and money(v) is None: return 'value is not a positive number'
    if money(v) is not None and not CURRENCY.match(clean(t.get('currency'))): return 'currency (ISO code, e.g. %s, USD) is missing' % CUR_CODE
    why = EN_RULE(t)
    if why: return why
    return bad_text(t.get('title_ar'), t.get('title_en'), t.get('title_original'), t.get('entity_ar'), t.get('entity_en'), t.get('winner_ar'),
                    t.get('winner_en'), t.get('awarding_entity_ar'), t.get('awarding_entity_en'), t.get('city'), t.get('summary_ar'), t.get('summary_en'))

def market_of(t):
    """local / gulf / africa / asia / europe, with the country checked against the market"""
    mk = t.get('market') or 'local'
    if mk == 'local':
        if t.get('region_code') not in REGS + (None, ''): return mk, 'region_code %r' % (t.get('region_code'),)
        return mk, None
    if mk not in INTL_MARKETS: return mk, 'market %r (local|%s)' % (mk, '|'.join(INTL_MARKETS))
    ce = clean(t.get('country_en'))
    if not (clean(t.get('country_ar')) and ce): return mk, 'country_ar / country_en'
    if ce.lower() == COUNTRY_EN.lower(): return mk, 'this country is market «local», not %s' % mk
    if mk == 'gulf' and ce not in GCC: return mk, '%s is not a GCC country (market gulf)' % ce
    if mk != 'gulf' and ce in GCC: return mk, '%s is a GCC country: market gulf' % ce
    if t.get('region_code'): return mk, 'region_code is for local items only'
    return mk, None

# ---- news (industry news; «مشتريات» = procurement news and requests, public and private; «مشروعات» = project news of the Gulf and
# abroad — projects of this country go to new-projects.json). Optional market (local|gulf|africa|asia|europe) + country_ar / country_en.
NEWS_CATS = set(n['category_ar'] for n in R['news']) | {'مشتريات', 'مشروعات'}
seen_url = set(n['url'] for n in R['news'])
seen_title = set(clean(n['title_ar']) for n in R['news'])
for n in read('new-news.json'):
    ta, sa, te, se = clean(n.get('title_ar')), clean(n.get('summary_ar')), clean(n.get('title_en')), clean(n.get('summary_en'))
    url, date = clean(n.get('url')), clean(n.get('date'))
    mk, mwhy = market_of(n) if n.get('market') not in (None, '', 'local') else ('local', None)
    why = None
    if not (ta and sa and te and se and HTTPS.match(url) and DAY.match(date)): why = 'missing field (or the url is not https)'
    elif date > TODAY: why = 'future date'
    elif url in seen_url or ta in seen_title: why = 'duplicate'
    elif n.get('category_ar') not in NEWS_CATS: why = 'category ' + str(n.get('category_ar'))
    elif n.get('category_ar') == 'مشروعات' and mk == 'local': why = 'a local project goes into new-projects.json'
    elif mwhy: why = mwhy
    elif 'status' in n: why = 'status is never an input'
    elif not safe(ta, sa) or PHONE2.search(ta + ' ' + sa): why = 'contact in text'
    elif EN_RULE({'title_ar': ta, 'title_en': te}): why = EN_RULE({'title_ar': ta, 'title_en': te})
    if why: drop.append(('news', ta[:60], why)); continue
    seen_url.add(url); seen_title.add(ta)
    item = {'title_ar': ta, 'summary_ar': sa, 'source_name': clean(n.get('source_name')), 'date': date,
            'category_ar': n['category_ar'], 'region_code': n.get('region_code') or '', 'url': url,
            'image_file': '', 'image_source_url': clean(n.get('image_source_url'))}
    sne = clean(n.get('source_name_en'))
    if sne and not AR.search(sne):  # the outlet's English name: shown on the English pages, and the dictionary pair for the Arabic one
        item['source_name_en'] = sne; tr(item['source_name'], sne)
    if mk != 'local':
        item.update({'market': mk, 'country_ar': clean(n['country_ar']), 'country_en': clean(n['country_en']), 'region_code': ''})
        tr(n['country_ar'], n['country_en'])
    R['news'].append(item)
    tr(ta, te); tr(sa, se); added['news'] += 1
    if n['category_ar'] == 'مشروعات': tr('مشروعات', 'Projects')
R['news'].sort(key=lambda n: n['date'], reverse=True)
tr('مشتريات', 'Procurement')

# ---- project news: new projects (data/projects.js MIG.PROJECTS_REAL)
PJ = REPO + '/data/projects.js'
pj_lines = open(PJ, encoding='utf-8').read().split('\n')
PJI = [i for i, l in enumerate(pj_lines) if l.startswith('MIG.PROJECTS_REAL = ')][0]
P = json.loads(pj_lines[PJI][len('MIG.PROJECTS_REAL = '):].rstrip().rstrip(';'))
REGNAME = {'DOH': 'الدوحة', 'RAY': 'الريان', 'WAK': 'الوكرة', 'KHO': 'الخور والذخيرة', 'SHA': 'الشمال', 'USL': 'أم صلال', 'DAA': 'الضعاين', 'SHH': 'الشحانية'}
SECT = ["سكني", "تجاري", "بنية تحتية", "صناعي", "صحي", "تعليمي", "ضيافة وسياحة", "طاقة ومرافق"]
for l in pj_lines:
    if l.startswith('MIG.SECTORS = '): SECT = json.loads(l[len('MIG.SECTORS = '):].rstrip().rstrip(';'))
seen_p = set(p[15] for p in P if p[15]) | set(clean(p[1]) for p in P) | sealing.project_keys(REPO)
def next_pid():
    """the next free project id rNNN (r001 when MIG.PROJECTS_REAL is empty)"""
    return max([int(m.group(1)) for m in (re.match(r'^r(\d+)$', str(p[0])) for p in P if p) if m] or [0]) + 1
nxt = None   # computed when the first new project is accepted
for p in read('new-projects.json'):
    name, url, date, upd = clean(p.get('name_ar')), clean(p.get('source_url')), clean(p.get('update_date')), clean(p.get('update_ar'))
    why = None
    if not (name and HTTPS.match(url) and re.match(r'^\d{4}-\d{2}-\d{2}$', date) and upd): why = 'missing field (or the source is not https)'
    elif date > TODAY: why = 'future date'
    elif url in seen_p or sealing.hkey(url) in seen_p or name in seen_p: why = 'duplicate'
    elif p.get('region_code') not in REGS: why = 'region'
    elif p.get('sector_ar') not in SECT: why = 'sector ' + str(p.get('sector_ar'))
    elif not isinstance(p.get('stage'), int) or not 0 <= p['stage'] <= 6: why = 'stage'
    elif bad_text(name, upd, p.get('name_en'), p.get('update_en')): why = bad_text(name, upd, p.get('name_en'), p.get('update_en'))
    if why: drop.append(('project', name[:60], why)); continue
    seen_p.add(url); seen_p.add(name)
    v = p.get('value_aed_million'); v = v if isinstance(v, (int, float)) and v > 0 else None
    na = 'لم يُعلن'
    if nxt is None: nxt = next_pid()
    pid = 'r%03d' % nxt; nxt += 1
    P.append([pid, name, REGNAME[p['region_code']], clean(p.get('city')), p['sector_ar'], p['stage'], v, clean(p.get('owner_ar')) or na,
              clean(p.get('contractor_ar')) or na, clean(p.get('consultant_ar')) or na, clean(p.get('start')), clean(p.get('end')), 0, [],
              [[date, upd]], url, 'img/rg-%s.jpg' % p['region_code']])
    tr(name, p.get('name_en')); tr(upd, p.get('update_en')); tr(p.get('city'), p.get('city_en'))
    for k in ('owner', 'contractor', 'consultant'): tr(p.get(k + '_ar'), p.get(k + '_en'))
    added['projects'] += 1
pj_lines[PJI] = 'MIG.PROJECTS_REAL = ' + json.dumps(P, ensure_ascii=False, separators=(',', ':')) + ';'

# ---- events (appended: event ids are positional)
seen_ev = set((e['name_en'] or '').lower() for e in R['events']) | set(e['id'] for e in R['events'])
for e in sorted(read('new-events.json'), key=lambda e: e.get('start_date', '')):
    sd, ed = clean(e.get('start_date')), clean(e.get('end_date')) or clean(e.get('start_date'))
    why = None
    if not (e.get('name_ar') and e.get('name_en') and re.match(r'^\d{4}-\d{2}-\d{2}$', sd) and clean(e.get('url')).startswith('http')): why = 'missing field'
    elif sd <= TODAY: why = 'past/today'
    elif ed < sd: why = 'end before start'
    elif e['id'] in seen_ev or e['name_en'].lower() in seen_ev: why = 'duplicate'
    elif e.get('region_code') not in ('DOH', 'RAY', 'WAK', 'KHO', 'SHA', 'USL', 'DAA', 'SHH'): why = 'region'
    elif not safe(e.get('about_ar', ''), e.get('about_en', '')): why = 'contact in text'
    if why: drop.append(('event', e.get('name_en', '')[:60], why)); continue
    seen_ev.add(e['id']); seen_ev.add(e['name_en'].lower())
    ag_ar = [clean(a) for a in (e.get('agenda_ar') or []) if clean(a)]
    ag_en = [clean(a) for a in (e.get('agenda_en') or []) if clean(a)]
    R['events'].append({'id': e['id'], 'name_ar': clean(e['name_ar']), 'name_en': clean(e['name_en']), 'start_date': sd, 'end_date': ed,
                        'city': clean(e.get('city')), 'region_code': e['region_code'], 'venue': clean(e.get('venue')),
                        'organizer': clean(e.get('organizer')), 'sector_ar': clean(e.get('sector_ar')), 'url': clean(e['url']),
                        'about_ar': clean(e.get('about_ar')), 'agenda_ar': ag_ar, 'agenda_generic': False,
                        'source_url': clean(e.get('source_url')) or clean(e['url']), 'image_file': '', 'notes': None})
    tr(e['name_ar'], e['name_en']); tr(e.get('city'), e.get('city_en')); tr(e.get('venue'), e.get('venue_en'))
    tr(e.get('sector_ar'), e.get('sector_en')); tr(e.get('about_ar'), e.get('about_en'))
    for a, b in zip(ag_ar, ag_en): tr(a, b)
    added['events'] += 1

# ---- videos
# the categories of the /videos/ page (PLAYBOOK «new-videos.json»), plus any category already in the data
VIDEO_CATS = ('تقارير اقتصادية', 'مؤتمرات وفعاليات', 'مصانع وجولات', 'تقنية وصناعة متقدمة', 'استثمار وتصدير', 'لقاءات صناعية')
VCATS = set(VIDEO_CATS) | set(v.get('category_ar') for v in V if v.get('category_ar'))
seen_v = set(v['id'] for v in V)
new_v = []
def thumb(vid):
    """img/yt/<id>.jpg from YouTube (kept when it is there); returns the reason it failed, or None"""
    f = os.path.join(REPO, 'img', 'yt', vid + '.jpg')
    if os.path.exists(f) and os.path.getsize(f) > 0: return None
    try:
        with urllib.request.urlopen('https://i.ytimg.com/vi/%s/hqdefault.jpg' % vid, timeout=20) as r: b = r.read()
    except Exception as e: return 'thumbnail: ' + str(e)[:60]
    if len(b) < 1000: return 'thumbnail: empty picture'
    os.makedirs(os.path.dirname(f), exist_ok=True)   # img/yt/ may not exist yet
    open(f, 'wb').write(b)
    return None
for v in read('new-videos.json'):
    vid = clean(v.get('id'))
    why = None
    if not re.match(r'^[A-Za-z0-9_-]{11}$', vid) or not v.get('title_ar') or not v.get('title_en'): why = 'missing field'
    elif vid in seen_v: why = 'duplicate'
    elif v.get('category_ar') not in VCATS: why = 'category %s (%s)' % (v.get('category_ar'), '|'.join(VIDEO_CATS))
    else: why = thumb(vid)   # no picture → no video (the page would show an empty frame)
    if why: drop.append(('video', vid, why)); continue
    seen_v.add(vid)
    new_v.append({'id': vid, 'url': 'https://www.youtube.com/watch?v=' + vid, 'title_original': clean(v.get('title_original')),
                  'title_ar': clean(v['title_ar']), 'title_en': clean(v['title_en']), 'channel': clean(v.get('channel')),
                  'date': clean(v.get('date')), 'duration': clean(v.get('duration')), 'category_ar': v['category_ar'],
                  'municipality': v.get('municipality') or '', 'thumb': 'img/yt/%s.jpg' % vid})
    tr(v['title_ar'], v['title_en']); added['videos'] += 1
V = sorted(V + new_v, key=lambda v: v.get('date') or '', reverse=True)

# -- tenders, RFQs and procurement requests of this country (REAL.tenders; new ones first, their ids come from the ref)
seen_t = set()
for t in R['tenders']:
    if t:
        seen_t.update([dk(t.get('ref'), t.get('entity_ar')), dk(t.get('title_ar'), t.get('entity_ar'))])
        if t.get('detail_url'): seen_t.add(page_key(t, t['detail_url']))
        seen_t.update(t.get('source_key') or [])
for t in sealing.unlabel_all(read('new-tenders.json')):
    why = proc_common(t)
    if not why:
        mk, why = market_of(dict(t, market='local'))
    ent = clean(t.get('entity_ar')) if isinstance(t, dict) else ''
    if not why and not (ent and clean(t.get('entity_en'))): why = 'entity_ar / entity_en'
    if not why and (dk(t.get('ref'), ent) in seen_t or dk(t.get('title_ar'), ent) in seen_t or (t.get('detail_url') and page_key(t, t['detail_url']) in seen_t)): why = 'duplicate'
    if why: drop.append(('tender', clean(t.get('title_ar') if isinstance(t, dict) else '')[:60], why)); continue
    seen_t.update([dk(t.get('ref'), ent), dk(t.get('title_ar'), ent)]); t.get('detail_url') and seen_t.add(page_key(t, t['detail_url']))
    ta, cur = clean(t['title_ar']), clean(t.get('currency'))
    v = money(t.get('estimated_value')) if cur in ('', CUR_CODE) else None
    v = v if v is not None else money(t.get(CUR))
    row = {'ref': clean(t['ref']), 'kind': KIND_STORE[t['kind']], 'title_ar': ta, 'title_original': clean(t.get('title_original')) or clean(t['title_en']),
           'entity_ar': ent, 'entity_en': clean(t['entity_en']), 'region_code': t.get('region_code') or None, 'city': clean(t.get('city')) or None,
           'sector_ar': clean(t['sector_ar']), 'publish_date': clean(t.get('publish_date')) or None, 'closing_date': clean(t['closing_date']),
           'procurement_type': clean(t.get('procurement_type')) or ('RFQ' if t['category'] == 'rfq' else 'Tender'), CUR: v,
           'source_url': clean(t['source_url']), 'detail_url': clean(t.get('detail_url')), 'via': clean(t.get('via')), 'category': t['category']}
    if cur and cur != CUR_CODE and money(t.get('estimated_value')) is not None: row.update({'estimated_value': money(t['estimated_value']), 'currency': cur})
    R['tenders'].insert(0, row)
    tr(ta, t['title_en']); tr(ent, t['entity_en']); tr(t['sector_ar'], t['sector_en']); tr(t.get('city'), t.get('city_en'))
    for k in ('tenders' if t['category'] == 'tender' else 'rfqs', 'local'):
        added[k] = added.get(k, 0) + 1

# -- Gulf and international tenders / RFQs (REAL.tenders_intl; appended: their page ids «IN<n>» are positional)
seen_ti = set()
for t in R.get('tenders_intl', []):
    if t: seen_ti.update([dk(t.get('ref'), t.get('entity_ar')), dk(t.get('title_ar'), t.get('entity_ar')), page_key(t, t.get('source_url'))])
    if t: seen_ti.update(t.get('source_key') or [])
for t in sealing.unlabel_all(read('new-tenders-intl.json')):
    why = proc_common(t)
    mk = None
    if not why:
        mk, why = market_of(t)
        if not why and mk == 'local': why = 'a local tender goes into new-tenders.json'
    ent = clean(t.get('entity_ar')) if isinstance(t, dict) else ''
    if not why and not (ent and clean(t.get('entity_en'))): why = 'entity_ar / entity_en'
    if not why and (dk(t.get('ref'), ent) in seen_ti or dk(t.get('title_ar'), ent) in seen_ti or page_key(t, t.get('source_url')) in seen_ti): why = 'duplicate'
    if why: drop.append(('tender-intl', clean(t.get('title_ar') if isinstance(t, dict) else '')[:60], why)); continue
    seen_ti.update([dk(t.get('ref'), ent), dk(t.get('title_ar'), ent), page_key(t, t['source_url'])])
    v = money(t.get('estimated_value'))
    R.setdefault('tenders_intl', []).append({'ref': clean(t['ref']), 'market': mk, 'country_ar': clean(t['country_ar']), 'country_en': clean(t['country_en']),
        'city': clean(t.get('city')), 'kind': KIND_STORE[t['kind']], 'title_ar': clean(t['title_ar']), 'title_en': clean(t['title_en']), 'entity_ar': ent,
        'entity_en': clean(t['entity_en']), 'sector_ar': clean(t['sector_ar']), 'publish_date': clean(t.get('publish_date')) or None, 'closing_date': clean(t['closing_date']),
        'estimated_value': v, 'currency': clean(t.get('currency')) if v else None, 'source_name': clean(t.get('source_name')), 'source_url': clean(t['source_url']),
        'procurement_type': clean(t.get('procurement_type')), 'category': t['category']})
    tr(t['title_ar'], t['title_en']); tr(ent, t['entity_en']); tr(t['sector_ar'], t['sector_en']); tr(t['country_ar'], t['country_en']); tr(t.get('city'), t.get('city_en'))
    for k in ('tenders' if t['category'] == 'tender' else 'rfqs', 'gulf' if mk == 'gulf' else 'intl'):
        added[k] = added.get(k, 0) + 1

# -- contract awards, public and private, local / Gulf / international (REAL.awards, newest first)
seen_aw = set()
for a in R['awards']:
    if a:
        seen_aw.update([page_key(a, a.get('source_url')), dk(a.get('title_ar')), dk(a.get('title_ar'), a.get('awarding_entity_ar'))])
        if a.get('ref'): seen_aw.add(dk(a['ref'], a.get('awarding_entity_ar')))
        seen_aw.update(a.get('source_key') or [])
for a in sealing.unlabel_all(read('new-awards.json')):
    why = proc_common(a, closing=False)
    mk = None
    if not why:
        mk, why = market_of(a)
    t, w, ent, url, date = [clean(a.get(k)) if isinstance(a, dict) else '' for k in ('title_ar', 'winner_ar', 'awarding_entity_ar', 'source_url', 'date')]
    if not why and not (w and clean(a.get('winner_en')) and ent and clean(a.get('awarding_entity_en'))): why = 'winner_ar/en and awarding_entity_ar/en (an award names its winner)'
    elif not why and not DAY.match(date): why = 'date (the day the award was published) not YYYY-MM-DD'
    elif not why and date > TODAY: why = 'future date'
    elif not why and mk == 'local' and a.get('region_code') not in REGS + ('', None): why = 'region_code (one of %s, or "" for a nation-wide award)' % ' '.join(REGS)
    elif not why and (page_key(a, url) in seen_aw or dk(t) in seen_aw or dk(t, ent) in seen_aw or (a.get('ref') and dk(a['ref'], ent) in seen_aw)): why = 'duplicate'
    if why: drop.append(('award', t[:60], why)); continue
    seen_aw.update([page_key(a, url), dk(t), dk(t, ent)]); a.get('ref') and seen_aw.add(dk(a['ref'], ent))
    vm, cur = money(a.get('value_million')), clean(a.get('currency'))
    v = vm if cur == CUR_CODE else money(a.get(AWARD_KEY))
    row = {'title_ar': t, 'winner_ar': w, 'awarding_entity_ar': ent, AWARD_KEY: v, 'region_code': (a.get('region_code') or None) if mk == 'local' else None,
           'city': clean(a.get('city')), 'date': date, 'source_url': url}
    row.update(AWARD_EXTRA(v, vm, cur, a))
    row.update({'market': mk, 'kind': KIND_STORE[a['kind']], 'ref': clean(a.get('ref')), 'sector_ar': clean(a['sector_ar'])})
    if vm is not None: row.update({'value_million': vm, 'currency': cur})
    if mk != 'local': row.update({'country_ar': clean(a['country_ar']), 'country_en': clean(a['country_en'])})
    R['awards'].insert(0, row)
    tr(t, a['title_en']); tr(w, a['winner_en']); tr(ent, a['awarding_entity_en']); tr(a['sector_ar'], a['sector_en']); tr(a.get('city'), a.get('city_en'))
    if mk != 'local': tr(a['country_ar'], a['country_en'])
    for k in ('awards', 'local' if mk == 'local' else 'gulf' if mk == 'gulf' else 'intl'):
        added[k] = added.get(k, 0) + 1

# ---- retail offers (data/offers.js MIGOFFERS; owner 2026-11-29: «العروض» are part of the daily update). PLAYBOOK «العروض / Offers».
#   new-offers.json = [{id, product_ar, product_en, brand, made_in_qatar, category_ar, category_en, size_unit, price_aed, old_price_aed,
#     store_en, cities_ar, region_codes (cities_ar ["المتجر الإلكتروني"] + region_codes [] = an online-store price), branch_example, valid_from, valid_to, source_url, source_checked, note}], each read TODAY on
#     the retailer's OWN page (prices in QAR: the keys keep the template's names price_aed / old_price_aed) (its offers page, its leaflet on its own site, or the product's page in its own online store).
#   Rules:
#   - the store is one of OFFER_STORES and source_url is https on THAT retailer's own domain (never a leaflet aggregator, a deals site,
#     a marketplace or social media): a new retailer is added to OFFER_STORES with the domain of its own official site, in a commit;
#   - the price is a positive number read on the page (never typed from memory, never converted); old_price_aed is the «was» price the
#     page shows (greater than the price) or null; discount_pct is COMPUTED here, never an input;
#   - dates: valid_to = the last day of the offer as the retailer publishes it (YYYY-MM-DD; today or later), or null ONLY when the page
#     publishes no end date (a standing online price); valid_from (optional) not after today and not after valid_to; source_checked =
#     the day the page was opened: today (yesterday is accepted around midnight);
#   - no e-mail, phone number or person's name in any text; made_in_qatar is true only when the page / label states the origin;
#   - the same offer again (same id, or same store + product + size) is a RE-CHECK: price, dates, source and source_checked are
#     updated (never a second row); the same offer twice in one input is refused;
#   - PRUNING, on every run, with or without new-offers.json: an offer whose valid_to is before today is removed, and an offer with no
#     end date is removed when its source_checked is more than OFFER_FRESH_DAYS days old (a price nobody re-checked is not «current»).
#     ended-offers.json = [ids] removes an offer the store ended before its date (its page was opened today and the offer is gone).
#     The pages apply the same two rules in the browser by today's date (site.py MIGOFFOK), so an ended offer never shows even when a
#     day's update is missed. The picture of a removed offer (img/offers/<id>.jpg) is removed with it.
#   The stores themselves stay listed on the outlets page (window.MIGOUTLETS, written here): a store whose offers all ended says so.
OFFER_FRESH_DAYS = 7          # the same number as site.py MIGOFFOK (functions/_tests/offers.test.mjs holds the two together)
OFFER_STORES = {              # store_en: (store_ar, the retailer's own domains, its own site) — each site opened and read 2026-12-05
    # Qatar's own online store of Danube Home (/qa/en/…): the product page shows the price, the «was» price and the offer period
    'Danube Home Qatar': ('دانوب هوم قطر', ('danubehome.com',), 'https://www.danubehome.com/qa/en'),
}
OFFER_ONLINE = 'المتجر الإلكتروني'   # cities_ar = [OFFER_ONLINE] with region_codes [] = an online-store price whose branches were not read
OFFER_PRICE, OFFER_OLD, OFFER_MADE = 'price_aed', 'old_price_aed', 'made_in_qatar'
OFFER_ID = re.compile(r'^[a-z0-9][a-z0-9-]{2,80}$')
OFF_PATH = REPO + '/data/offers.js'
def on_domain(url, domains):
    h = host_of(url); return bool(h) and any(h == d or h.endswith('.' + d) for d in domains)
def days_ago(d):
    return (datetime.date.fromisoformat(TODAY) - datetime.date.fromisoformat(d)).days
def offer_current(o):
    """the pages' own rule (site.py MIGOFFOK): not ended, and a price without an end date was re-checked in the last OFFER_FRESH_DAYS days"""
    vt, chk = clean(o.get('valid_to') or ''), clean(o.get('source_checked') or '')
    if vt: return bool(DAY.match(vt)) and vt >= TODAY
    return bool(DAY.match(chk)) and days_ago(chk) <= OFFER_FRESH_DAYS
def offer_key(o):
    return dk(o.get('store_en'), o.get('product_ar'), o.get('size_unit'))
def offer_check(o):
    """→ the reason to refuse an input offer, or None"""
    if not isinstance(o, dict): return 'not an object'
    if not OFFER_ID.match(clean(o.get('id')) if isinstance(o.get('id'), str) else ''): return 'id (lower-case letters, digits and "-": store-product-size)'
    pa, pe = clean(o.get('product_ar')), clean(o.get('product_en'))
    if not (pa and AR.search(pa) and pe and not AR.search(pe)): return 'product_ar / product_en'
    st = OFFER_STORES.get(clean(o.get('store_en')))
    if not st: return 'store_en %r is not in OFFER_STORES (add the retailer with the domain of its own official site first)' % (o.get('store_en'),)
    if not HTTPS.match(clean(o.get('source_url'))): return 'source_url is not https'
    if not on_domain(o['source_url'], st[1]): return "source_url is not on the retailer's own domain (%s): an aggregator or another site is never a source" % ', '.join(st[1])
    p, old = o.get(OFFER_PRICE), o.get(OFFER_OLD)
    if money(p) is None: return '%s is not a positive number' % OFFER_PRICE
    if old is not None and (money(old) is None or old <= p): return '%s must be the «was» price shown on the page (greater than the price) or null' % OFFER_OLD
    if 'discount_pct' in o and o['discount_pct'] is not None and (money(old) is None or o['discount_pct'] != round((1 - p / old) * 100)): return 'discount_pct is computed from the two prices: leave it out'
    if not (clean(o.get('category_ar')) and AR.search(clean(o.get('category_ar'))) and clean(o.get('category_en')) and not AR.search(clean(o.get('category_en')))): return 'category_ar / category_en'
    cities, regs = o.get('cities_ar'), o.get('region_codes')
    if not (isinstance(cities, list) and cities and all(isinstance(c, str) and AR.search(c) for c in cities)): return 'cities_ar (a list of Arabic city names)'
    online = cities == [OFFER_ONLINE] and regs == []
    if not online and not (isinstance(regs, list) and regs and all(r in REGS for r in regs)): return 'region_codes (a list out of %s; [] only with cities_ar ["%s"])' % (' '.join(REGS), OFFER_ONLINE)
    if not isinstance(o.get(OFFER_MADE), bool): return '%s must be true or false (true only when the page or the label states the origin)' % OFFER_MADE
    vf, vt, chk = clean(o.get('valid_from') or ''), clean(o.get('valid_to') or ''), clean(o.get('source_checked') or '')
    if not DAY.match(chk): return 'source_checked (the day the page was opened) not YYYY-MM-DD'
    if chk > TODAY: return 'source_checked %s is in the future (today %s)' % (chk, TODAY)
    if days_ago(chk) > 1: return 'source_checked %s is not today (%s): open the page again today' % (chk, TODAY)
    if vt and not DAY.match(vt): return 'valid_to not YYYY-MM-DD (or null when the page publishes no end date)'
    if vf and not DAY.match(vf): return 'valid_from not YYYY-MM-DD (or null)'
    if vt and vt < TODAY: return 'valid_to %s is before today (%s): the offer has ended' % (vt, TODAY)
    if vf and vf > TODAY: return 'valid_from %s is after today (%s): the offer has not started' % (vf, TODAY)
    if vf and vt and vt < vf: return 'valid_to before valid_from'
    for k in ('lat', 'lon'):
        if o.get(k) is not None and not (isinstance(o[k], (int, float)) and not isinstance(o[k], bool)): return '%s is not a number' % k
    return bad_text(pa, pe, o.get('brand'), o.get('size_unit'), o.get('branch_example'), o.get('note'), o.get('category_ar'), *cities)

if os.path.exists(OFF_PATH):
    off_src = open(OFF_PATH, encoding='utf-8').read()
    off_lines = off_src.split('\n')
    OI = [i for i, l in enumerate(off_lines) if l.startswith('window.MIGOFFERS=')][0]
    OFFERS = json.loads(off_lines[OI][len('window.MIGOFFERS='):].rstrip().rstrip(';'))
    OUI = [i for i, l in enumerate(off_lines) if l.startswith('window.MIGOUTLETS=')]
    OUTLETS = json.loads(off_lines[OUI[0]][len('window.MIGOUTLETS='):].rstrip().rstrip(';')) if OUI else []
    by_id = dict((o.get('id'), o) for o in OFFERS)
    by_key = dict((offer_key(o), o) for o in OFFERS)
    seen_in = set()
    added.update({'offers': 0, 'offers_refreshed': 0, 'offers_pruned': 0})
    for o in read('new-offers.json'):
        why = offer_check(o)
        oid = clean(o.get('id')) if isinstance(o, dict) and isinstance(o.get('id'), str) else ''
        if not why and (oid in seen_in or offer_key(o) in seen_in): why = 'the same offer twice in new-offers.json'
        if why: drop.append(('offer', (oid or '?')[:60], why)); continue
        seen_in.update([oid, offer_key(o)])
        st = OFFER_STORES[clean(o['store_en'])]
        p, old = o[OFFER_PRICE], o.get(OFFER_OLD)
        img = 'img/offers/%s.jpg' % oid
        row = {'id': oid, 'product_ar': clean(o['product_ar']), 'product_en': clean(o['product_en']), 'brand': clean(o.get('brand')), OFFER_MADE: o[OFFER_MADE],
               'category_ar': clean(o['category_ar']), 'category_en': clean(o['category_en']), 'size_unit': clean(o.get('size_unit')), OFFER_PRICE: p, OFFER_OLD: old,
               'discount_pct': round((1 - p / old) * 100) if old else None, 'store_ar': st[0], 'store_en': clean(o['store_en']),
               'cities_ar': [clean(c) for c in o['cities_ar']], 'region_codes': list(o['region_codes']), 'branch_example': clean(o.get('branch_example')),
               'lat': o.get('lat'), 'lon': o.get('lon'), 'approx': True, 'valid_from': clean(o.get('valid_from') or '') or None, 'valid_to': clean(o.get('valid_to') or '') or None,
               'source_url': clean(o['source_url']), 'source_checked': clean(o['source_checked']), 'note': clean(o.get('note'))}
        have = by_id.get(oid) or by_key.get(offer_key(row))
        if have:   # a re-check of an offer the data has: the same row, its facts as read today (its id and picture stay)
            keep = dict((k, have[k]) for k in ('id', 'image_file', 'img') if k in have)
            if row['lat'] is None: row['lat'], row['lon'] = have.get('lat'), have.get('lon')
            have.clear(); have.update(row); have.update(keep)
            added['offers_refreshed'] = added.get('offers_refreshed', 0) + 1
        else:
            row['image_file'] = row['img'] = img if os.path.exists(os.path.join(REPO, img)) else ''
            OFFERS.append(row); by_id[oid] = row; by_key[offer_key(row)] = row
            added['offers'] = added.get('offers', 0) + 1
        tr(st[0], row['store_en']); tr(row['category_ar'], o['category_en']); tr(row['branch_example'], o.get('branch_example_en')); tr(row['size_unit'], o.get('size_unit_en'))
        for a, b in zip(o['cities_ar'], o.get('cities_en') or []): tr(a, b)
    # the stores stay on the outlets page whatever happens to their offers
    out_by = dict((x.get('store_en'), x) for x in OUTLETS)
    for o in OFFERS:
        x = out_by.get(o.get('store_en'))
        if not x:
            x = {'store_ar': o.get('store_ar'), 'store_en': o.get('store_en'), 'cities_ar': [], 'region_codes': [], 'site': ''}
            OUTLETS.append(x); out_by[o.get('store_en')] = x
        for c in o.get('cities_ar') or []:
            if c not in x['cities_ar']: x['cities_ar'].append(c)
        for c in o.get('region_codes') or []:
            if c not in x['region_codes']: x['region_codes'].append(c)
    for x in OUTLETS:
        st = OFFER_STORES.get(x.get('store_en'))
        x['site'] = st[2] if st else ''          # the retailer's own site only (never the page of an aggregator)
    # ended at the store before its date: ended-offers.json = [ids] (the page was opened today and the offer is no longer there)
    ended = set()
    for x in read('ended-offers.json'):
        x = clean(x) if isinstance(x, str) else ''
        if x in by_id and x not in seen_in: ended.add(x)
        else: drop.append(('offer-ended', (x or '?')[:60], 'not removed: ' + ('re-checked in the same run' if x in seen_in else 'no such id in data/offers.js')))
    # pruning by date
    kept = [o for o in OFFERS if offer_current(o) and o.get('id') not in ended]
    gone = [o for o in OFFERS if not (offer_current(o) and o.get('id') not in ended)]
    if gone:
        added['offers_pruned'] = len(gone)
        used = set(o.get('img') or o.get('image_file') for o in kept)
        for o in gone:
            drop.append(('offer-ended', (o.get('id') or '')[:60], 'ended at the store (ended-offers.json)' if o.get('id') in ended and offer_current(o) else 'valid_to %s' % o['valid_to'] if o.get('valid_to') else 'no end date, last checked %s' % o.get('source_checked')))
            f = o.get('img') or o.get('image_file') or ''
            if re.match(r'^img/offers/[A-Za-z0-9._-]+$', f) and f not in used and os.path.exists(os.path.join(REPO, f)): os.remove(os.path.join(REPO, f))
    new_lines = list(off_lines)
    new_lines[OI] = 'window.MIGOFFERS=' + json.dumps(kept, ensure_ascii=False, separators=(',', ':')) + ';'
    outl = 'window.MIGOUTLETS=' + json.dumps(OUTLETS, ensure_ascii=False, separators=(',', ':')) + ';'
    if OUI: new_lines[OUI[0]] = outl
    else: new_lines.insert(OI + 1, outl)
    new_src = '\n'.join(new_lines)
    if new_src != off_src and (gone or added.get('offers') or added.get('offers_refreshed') or not OUI):
        open(OFF_PATH, 'w', encoding='utf-8').write(new_src)
elif read('new-offers.json'):
    for o in read('new-offers.json'): drop.append(('offer', str(o.get('id') if isinstance(o, dict) else '?')[:60], 'this repository has no data/offers.js'))


# ---- market closes (REAL.market): market.json = [{symbol, close, change_pct, as_of_date, source_url}], read from each row's
# source page on the day of the update (PLAYBOOK «Market prices»). market.json only updates rows that exist (a new row comes from
# new-market.json, below; a row is never removed); names, units and every other field stay. Optional per item: cross_check_url (https or null; a row's old cross-check is
# cleared otherwise, because it checked the old reading), and change_basis / note (required when the row has them).
MDAY = re.compile(r'^\d{4}-\d{2}-\d{2}$')
def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and v == v and abs(v) != float('inf')
mrep, mseen = [], set()
MROWS = dict((m.get('symbol'), m) for m in R.get('market', []))
for q in read('market.json'):
    q = q if isinstance(q, dict) else {}
    sym = clean(q.get('symbol')) if isinstance(q.get('symbol'), str) else ''
    c, p, d, u = q.get('close'), q.get('change_pct'), clean(str(q.get('as_of_date') or '')), clean(str(q.get('source_url') or ''))
    row = MROWS.get(sym)
    why = None
    if not row: why = 'unknown symbol'
    elif sym in mseen: why = 'symbol twice in market.json'
    elif not (num(c) and c > 0): why = 'close %r is not a positive number' % (c,)
    elif not (num(p) and -30 <= p <= 30): why = 'change_pct %r is not a number between -30 and 30' % (p,)
    elif not MDAY.match(d): why = 'as_of_date %r is not YYYY-MM-DD' % d
    elif d > TODAY: why = 'as_of_date %s is in the future (today %s)' % (d, TODAY)
    elif d < (row.get('as_of_date') or ''): why = 'as_of_date %s is older than the stored %s' % (d, row.get('as_of_date'))
    elif not re.match(r'^https://[^\s/]+\.[^\s/]+', u): why = 'source_url is not https'
    elif q.get('cross_check_url') is not None and not re.match(r'^https://[^\s/]+\.[^\s/]+', clean(str(q.get('cross_check_url')))): why = 'cross_check_url is not https'
    else:
        for k in ('change_basis', 'note'):
            if k in row and row[k] and not clean(str(q.get(k) or '')): why = 'the row has %s: give the new one for this reading' % k
            elif q.get(k) is not None and not safe(str(q.get(k))): why = 'contact in %s' % k
    if why: drop.append(('market', sym or '?', why)); mrep.append('DROP  %-14s %s' % (sym or '?', why)); continue
    mseen.add(sym)
    old = (row.get('close'), row.get('change_pct'), row.get('as_of_date'))
    row['close'], row['change_pct'], row['as_of_date'], row['source_url'] = c, p, d, u
    if q.get('cross_check_url') is not None: row['cross_check_url'] = clean(q['cross_check_url'])
    elif row.get('cross_check_url'): row['cross_check_url'] = None
    for k in ('change_basis', 'note'):
        if q.get(k) is not None and clean(str(q[k])): row[k] = clean(str(q[k]))
    added['market'] = added.get('market', 0) + 1
    mrep.append('OK    %-14s %s %s%% (%s)  ->  %s %s%% (%s)  %s' % (sym, old[0], old[1], old[2], c, p, d, u))
# ---- new rows (new-market.json): a stock or an index of EXCHANGE that REAL.market does not have yet, with its first close read
# from its own page TODAY, exactly like market.json: [{symbol, type (stock|index), name_ar, name_en, sector_ar, sector_en, exchange
# (= EXCHANGE), currency (a stock: one of STOCK_CCY, as the page quotes it; an index: none), close, change_pct, as_of_date (the date
# of that close), source_url (https: the page the numbers were read on), cross_check_url (https or null)}]. Nothing is typed: a row
# without its page, its numbers or its names is refused, and so is a close older than 14 days (a new row starts with a current close).
SYM = re.compile(r'^[A-Z0-9][A-Z0-9 .&-]{0,15}$')
def cs(x): return clean(x) if isinstance(x, str) else ''
OLDEST = (datetime.date.fromisoformat(TODAY) - datetime.timedelta(days=14)).isoformat()
mnew = []
for q in read('new-market.json'):
    q = q if isinstance(q, dict) else {}
    sym, ty, na, ne, cur = cs(q.get('symbol')), q.get('type'), cs(q.get('name_ar')), cs(q.get('name_en')), cs(q.get('currency'))
    c, p, d, u, x = q.get('close'), q.get('change_pct'), cs(q.get('as_of_date')), cs(q.get('source_url')), q.get('cross_check_url')
    why = None
    if not SYM.match(sym): why = 'symbol %r (capital letters, digits)' % sym
    elif sym in MROWS: why = 'the row exists: its new close goes into market.json'
    elif cs(q.get('exchange')) != EXCHANGE: why = 'exchange %r (this platform lists %s only)' % (q.get('exchange'), EXCHANGE)
    elif ty not in ('stock', 'index'): why = 'type %r (stock|index)' % (ty,)
    elif not (na and AR.search(na) and ne and not AR.search(ne)): why = 'name_ar / name_en (as the exchange lists them)'
    elif ty == 'stock' and cur not in STOCK_CCY: why = 'currency %r (the quote currency of the page: %s)' % (cur, '|'.join(STOCK_CCY))
    elif ty == 'index' and cur: why = 'an index has no currency'
    elif cs(q.get('sector_ar')) and not cs(q.get('sector_en')): why = 'sector_en (the English of sector_ar)'
    elif not (num(c) and c > 0): why = 'close %r is not a positive number' % (c,)
    elif not (num(p) and -30 <= p <= 30): why = 'change_pct %r is not a number between -30 and 30' % (p,)
    elif not MDAY.match(d): why = 'as_of_date %r is not YYYY-MM-DD' % d
    elif d > TODAY: why = 'as_of_date %s is in the future (today %s)' % (d, TODAY)
    elif d < OLDEST: why = 'as_of_date %s is older than 14 days: a new row starts with a current close' % d
    elif not HTTPS.match(u): why = 'source_url is not https'
    elif x is not None and not HTTPS.match(cs(x)): why = 'cross_check_url is not https'
    elif bad_text(na, ne, q.get('sector_ar'), q.get('sector_en')): why = bad_text(na, ne, q.get('sector_ar'), q.get('sector_en'))
    if why: drop.append(('market-new', sym or '?', why)); mrep.append('DROP  %-14s %s' % (sym or '?', why)); continue
    row = {'symbol': sym, 'exchange': EXCHANGE, 'type': ty, 'name_ar': na, 'name_en': ne, 'sector_ar': cs(q.get('sector_ar')),
           'close': c, 'change_pct': p, 'currency': cur or None, 'as_of_date': d, 'source_url': u, 'cross_check_url': cs(x) or None}
    R.setdefault('market', []).append(row); MROWS[sym] = row; mnew.append(sym)
    tr(na, ne); tr(q.get('sector_ar'), q.get('sector_en'))
    added['market_new'] = added.get('market_new', 0) + 1
    mrep.append('NEW   %-14s %s %s%% (%s)  %s' % (sym, c, p, d, u))
if mrep:
    for m in R.get('market', []):
        if m.get('symbol') not in mseen and m.get('symbol') not in mnew: mrep.append('SAME  %-14s %s %s%% (%s)  not updated' % (m.get('symbol'), m.get('close'), m.get('change_pct'), m.get('as_of_date')))
    rep = 'Market update %s (today %s): %d of %d rows updated, %d added\n' % (REPO, TODAY, len(mseen), len(R.get('market', [])), len(mnew)) + '\n'.join(mrep) + '\n'
    open(os.path.join(M, 'market-report.txt'), 'w', encoding='utf-8').write(rep)
    print(rep, end='')

# the sources of the tenders / awards (not RFQs) go into data/sources-vault.jsonl, locked; data/real.js keeps none readable.
# Raises (and writes nothing) when they could not be locked.
sealing.unlabel_real(R)  # no portal / publisher name in a tender's entity or reference (owner 2026-12-17)
added['sources_locked'] = sealing.seal_real(R, REPO, UNDATED_HOSTS)
dump_js(REPO + '/data/real.js', rhead, 'REAL', R)
added['project_sources_locked'] = sealing.seal_projects(P, REPO)  # raises (and writes nothing below) when they could not be locked
pj_lines[PJI] = 'MIG.PROJECTS_REAL = ' + json.dumps(P, ensure_ascii=False, separators=(',', ':')) + ';'
open(PJ, 'w', encoding='utf-8').write('\n'.join(pj_lines))
dump_js(REPO + '/data/videos.js', vhead, 'MIGVIDS', V)
dump_js(REPO + '/data/i18n-en.js', dhead, 'I18N_EN', D)
print(added)
for d in drop: print('DROP', *d)
