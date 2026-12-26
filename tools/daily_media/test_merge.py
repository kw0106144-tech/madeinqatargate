"""Tests of tools/daily_media/merge.py on a throw-away copy (never the repository's data): python3 -I tools/daily_media/test_merge.py
Each case builds minimal data files in a temporary folder, writes the new-*.json inputs, runs merge.py there and checks what it wrote.
The inputs are test fixtures (example.org pages), never site data. No network: the video picture is placed in img/yt/ beforehand."""
import datetime, json, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
MERGE = os.path.join(HERE, 'merge.py')
SRC = open(MERGE, encoding='utf-8').read()
REGS = re.findall(r"'([A-Z]{3})'", re.search(r'^REGS = \(([^)]*)\)', SRC, re.M).group(1))
EXCHANGE = re.search(r"^EXCHANGE, STOCK_CCY = '([^']+)', \('([^']+)'", SRC, re.M).groups()
UNDATED = re.search(r"^UNDATED_HOSTS = \('([^']+)'", SRC, re.M).group(1)
HOURS = int(re.search(r'^TODAY = .*timedelta\(hours=(\d+)\)', SRC, re.M).group(1))   # the country's UTC offset, as merge.py has it
TODAY = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=HOURS)).date()
D = lambda n: (TODAY + datetime.timedelta(days=n)).isoformat()
FAILS = []

def files(root):
    os.makedirs(os.path.join(root, 'data'))
    w = lambda n, t: open(os.path.join(root, 'data', n), 'w', encoding='utf-8').write(t)
    w('real.js', '/* line 1 of the header\n   line 2\n   line 3\n   line 4 */\nwindow.REAL={"news":[],"events":[],"market":[],"awards":[],"tenders":[],"tenders_intl":[]};\n'
                 '/* removed duplicates */\nwindow.REAL_OPPALIAS={};\n')
    w('videos.js', '/* videos: line 1\n   line 2 */\nwindow.MIGVIDS=[];\n')
    w('projects.js', '/* projects */\nwindow.MIG = window.MIG || {};\nMIG.SECTORS = ["صناعي", "بنية تحتية"];\nMIG.PROJECTS_REAL = [];\n')
    w('i18n-en.js', '/* dictionary */\nwindow.I18N_EN={};\n')

def run(inputs, pre=None):
    root = tempfile.mkdtemp(prefix='merge-test-')
    repo, inp = os.path.join(root, 'repo'), os.path.join(root, 'in')
    files(repo); os.makedirs(inp)
    if pre: pre(repo)
    for name, items in inputs.items():
        json.dump(items, open(os.path.join(inp, name), 'w', encoding='utf-8'), ensure_ascii=False)
    p = subprocess.run([sys.executable, '-I', MERGE, repo, inp], capture_output=True, text=True)
    out = {'rc': p.returncode, 'stdout': p.stdout + p.stderr, 'repo': repo}
    def load(name, var):
        s = open(os.path.join(repo, 'data', name), encoding='utf-8').read()
        line = [l for l in s.split('\n') if l.startswith(var)][0]
        return s, json.loads(line[len(var):].rstrip().rstrip(';'))
    if p.returncode == 0:
        out['real_src'], out['R'] = load('real.js', 'window.REAL=')
        out['videos_src'], out['V'] = load('videos.js', 'window.MIGVIDS=')
        out['P'] = load('projects.js', 'MIG.PROJECTS_REAL = ')[1]
        out['D'] = load('i18n-en.js', 'window.I18N_EN=')[1]
    vp = os.path.join(repo, 'data', 'sources-vault.jsonl')   # the locked sources (tools/sources/sealing.py)
    out['vault'] = [json.loads(l) for l in open(vp, encoding='utf-8')] if os.path.exists(vp) else []
    shutil.rmtree(root)
    return out

def check(name, ok, info=''):
    print(('ok    ' if ok else 'FAIL  ') + name)
    if not ok: FAILS.append(name); print('      ' + str(info)[:1500])

# 1. empty inputs: no crash, every file written back unchanged (the multi-line headers and the later lines too)
def same(repo):
    global ORIG
    ORIG = {n: open(os.path.join(repo, 'data', n), encoding='utf-8').read() for n in ('real.js', 'videos.js', 'projects.js', 'i18n-en.js')}
r = run({}, same)
check('empty inputs: runs', r['rc'] == 0, r['stdout'])
check('empty inputs: real.js (4-line header, later lines) unchanged', r.get('real_src') == ORIG['real.js'], r.get('real_src', '')[:300])
check('empty inputs: videos.js (2-line header) unchanged', r.get('videos_src') == ORIG['videos.js'], r.get('videos_src'))

# 2. the first project of an empty MIG.PROJECTS_REAL gets r001
pj = {'name_ar': 'مشروع اختبار صناعي', 'name_en': 'Test industrial project', 'region_code': REGS[0], 'city': '', 'city_en': '', 'sector_ar': 'صناعي',
      'stage': 1, 'value_aed_million': None, 'owner_ar': '', 'owner_en': '', 'contractor_ar': '', 'contractor_en': '', 'consultant_ar': '',
      'consultant_en': '', 'start': '', 'end': '', 'update_date': D(-1), 'update_ar': 'أُعلن المشروع', 'update_en': 'The project was announced',
      'source_url': 'https://example.org/project-1'}
r = run({'new-projects.json': [pj]})
check('first project into an empty list: r001', r['rc'] == 0 and [p[0] for p in r['P']] == ['r001'], r['stdout'])
check('project source locked: no link in the row, one line in the vault', r['rc'] == 0 and r['P'][0][15] == '' and len(r['vault']) == 1, r['stdout'])

# 3. videos: the fixed categories are allowed although MIGVIDS is empty; another category is refused
def pic(repo):
    os.makedirs(os.path.join(repo, 'img', 'yt')); open(os.path.join(repo, 'img', 'yt', 'abcdefghijk.jpg'), 'wb').write(b'x' * 2000)
vid = {'id': 'abcdefghijk', 'title_original': 'Test', 'title_ar': 'فيديو اختبار', 'title_en': 'Test video', 'channel': 'Test', 'date': D(-2),
       'duration': '03:10', 'category_ar': 'مصانع وجولات'}
r = run({'new-videos.json': [vid, dict(vid, id='bbbbbbbbbbb', category_ar='فئة أخرى')]}, pic)
check('video with a PLAYBOOK category into an empty list', r['rc'] == 0 and [v['id'] for v in r['V']] == ['abcdefghijk'], r['stdout'])
check('video with an unknown category refused', 'DROP video bbbbbbbbbbb category' in r['stdout'], r['stdout'])

# 4. new market rows: added once, with every field; an existing symbol, another exchange, a future or old date are refused
row = {'symbol': 'TEST', 'type': 'stock', 'name_ar': 'شركة اختبار', 'name_en': 'Test Company', 'sector_ar': 'مواد البناء', 'sector_en': 'Building materials',
       'exchange': EXCHANGE[0], 'currency': EXCHANGE[1], 'close': 1.25, 'change_pct': -0.5, 'as_of_date': D(-1),
       'source_url': 'https://example.org/quote/TEST', 'cross_check_url': None}
r = run({'new-market.json': [row, dict(row), dict(row, symbol='OTHER', exchange='XXX'), dict(row, symbol='FUT', as_of_date=D(1)),
                             dict(row, symbol='OLD', as_of_date=D(-30)), dict(row, symbol='IDX', type='index', currency=None, name_ar='مؤشر اختبار', name_en='Test Index')]})
syms = [m['symbol'] for m in r.get('R', {}).get('market', [])]
check('new market rows added (stock + index)', r['rc'] == 0 and syms == ['TEST', 'IDX'], r['stdout'])
check('new market row keeps its fields', r['rc'] == 0 and r['R']['market'][0]['exchange'] == EXCHANGE[0] and r['R']['market'][0]['close'] == 1.25
      and r['R']['market'][0]['name_en'] == 'Test Company', r.get('R', {}).get('market'))
check('new market rows refused: existing / other exchange / future / old', all(x in r['stdout'] for x in ('the row exists', "exchange 'XXX'", 'in the future', 'older than 14 days')), r['stdout'])
r2 = run({'new-market.json': [row], 'market.json': [{'symbol': 'TEST', 'close': 1.3, 'change_pct': 4.0, 'as_of_date': D(0), 'source_url': 'https://example.org/quote/TEST'}]})
check('a new row and its update in one run', r2['rc'] == 0 and r2['R']['market'][0]['close'] == 1.25, r2['stdout'])  # new-market runs after market.json

# 5. a tender without a publish date: only from an official dashboard that publishes none, with a future closing date
t = {'ref': 'T-1', 'category': 'tender', 'kind': 'gov', 'title_ar': 'توريد مواد اختبار', 'title_en': 'Supply of test materials', 'title_original': 'Supply of test materials',
     'entity_ar': 'جهة اختبار', 'entity_en': 'Test entity', 'region_code': None, 'city': '', 'city_en': '', 'sector_ar': 'مواد البناء', 'sector_en': 'Building materials',
     'publish_date': '', 'closing_date': D(10), 'procurement_type': 'General tender', 'source_url': 'https://%s/product/publicDash?viewFlag=NewTenders' % UNDATED,
     'detail_url': '', 'via': 'test'}
r = run({'new-tenders.json': [t, dict(t, ref='T-2', title_ar='توريد مواد اختبار ثانية', source_url='https://example.org/tenders'),
                              dict(t, ref='T-3', title_ar='توريد مواد اختبار ثالثة', closing_date=D(0))]})
tl = r.get('R', {}).get('tenders', [])
check('undated tender of the official dashboard kept, publish_date null', r['rc'] == 0 and [x['ref'] for x in tl] == ['T-1'] and tl[0]['publish_date'] is None, r['stdout'])
check('undated tender of another site refused', 'publish_date is missing' in r['stdout'], r['stdout'])
check('undated tender closing today refused', 'is not after today' in r['stdout'], r['stdout'])
r = run({'new-tenders.json': [dict(t, publish_date=D(-3), source_url='https://example.org/tenders')]})
check('dated tender stored with its date', r['rc'] == 0 and r['R']['tenders'][0]['publish_date'] == D(-3), r['stdout'])

# 5a. the source of a tender / award is never written readable (owner 2026-12-17); an RFQ keeps its source; a locked row's duplicate
#     is still dropped (its `source_key` holds the hash of its source page)
sys.path.insert(0, os.path.join(HERE, '..', 'sources'))
import sealing
SRCF = ('source_url', 'detail_url', 'via', 'source_name')
rq = dict(t, ref='Q-1', title_ar='طلب عرض سعر اختبار', category='rfq', publish_date=D(-2), source_url='https://example.org/rfq', detail_url='https://example.org/rfq/1')
td = dict(t, ref='S-1', title_ar='مناقصة مقفلة المصدر', publish_date=D(-2), source_url='https://example.org/t', detail_url='https://example.org/t/1', source_name='Example')
r = run({'new-tenders.json': [td, rq]})
by = dict((x['ref'], x) for x in r.get('R', {}).get('tenders', []))
check('tender source locked, RFQ source kept',
      r['rc'] == 0 and not any(k in by['S-1'] for k in SRCF) and by['S-1'].get('source_key') == [sealing.hkey('https://example.org/t/1')]
      and by['Q-1'].get('source_url') == 'https://example.org/rfq' and 'source_key' not in by['Q-1'] and len(r['vault']) == 1 and r['vault'][0]['n'] == 1
      and 'example.org' not in r['real_src'].replace('https://example.org/rfq', ''), r['stdout'])
locked = dict(t, ref='OLD', title_ar='مناقصة قديمة', entity_ar='جهة قديمة', publish_date=D(-5), source_key=[sealing.hkey('https://example.org/t/1')])
for k in SRCF: locked.pop(k, None)
def pre_locked(repo):
    p = os.path.join(repo, 'data', 'real.js'); s = open(p, encoding='utf-8').read()
    open(p, 'w', encoding='utf-8').write(s.replace('"tenders":[]', '"tenders":' + json.dumps([locked], ensure_ascii=False)))
r = run({'new-tenders.json': [dict(td, ref='S-9', title_ar='عنوان آخر للصفحة نفسها', entity_ar='جهة أخرى', entity_en='Another entity')]}, pre=pre_locked)
check('a tender of a locked row\'s source page dropped as duplicate', r['rc'] == 0 and [x['ref'] for x in r['R']['tenders']] == ['OLD'] and 'duplicate' in r['stdout']
      and r['vault'] == [], r['stdout'])

# 5c. «شيلهم» (owner 2026-12-17): a tender's entity or reference never names the portal or publisher it was read on; the original
#     is locked with the row's sources; an RFQ keeps its label
tl = dict(td, ref='K-Tendering event 777', title_ar='مناقصة بوسم بوابة', entity_ar='جهة اختبار (بوابة K-Tendering)', entity_en='Test entity (K-Tendering portal)',
          source_url='https://example.org/t5c', detail_url='https://example.org/t5c/1')
rl = dict(rq, ref='Q-5c', title_ar='طلب عرض بوسم بوابة', entity_ar='جهة طلب (بوابة K-Tendering)', entity_en='RFQ entity (K-Tendering portal)',
          source_url='https://example.org/rfq5c', detail_url='https://example.org/rfq5c/1')
r = run({'new-tenders.json': [tl, rl]})
by = dict((x['title_ar'], x) for x in r.get('R', {}).get('tenders', []))
x, q = by.get('مناقصة بوسم بوابة', {}), by.get('طلب عرض بوسم بوابة', {})
check('portal label out of a tender (locked), kept on an RFQ',
      r['rc'] == 0 and x.get('entity_ar') == 'جهة اختبار' and x.get('entity_en') == 'Test entity' and x.get('ref') == '777' and 'source_labels' not in x
      and q.get('entity_ar') == 'جهة طلب (بوابة K-Tendering)' and len(r['vault']) == 1 and sealing.labelled(r['R']) == []
      and r['real_src'].count('K-Tendering') == 2, r['stdout'])  # the RFQ's Arabic and English entity

# 5b. the official dashboard (UNDATED_HOSTS) lists every notice under ONE URL: its notices are told apart by reference number + title
#     (the same ref + title again is a duplicate); on any other site the same source page is still a duplicate
dash = 'https://%s/product/publicDash?viewFlag=NewTenders' % UNDATED
ti = dict(t, market='gulf', country_ar='البحرين', country_en='Bahrain', region_code=None, source_name='Test', source_url=dash, entity_ar='جهة اختبار', ref='D-1')
r = run({'new-tenders-intl.json': [ti, dict(ti, ref='D-2', title_ar='توريد مواد اختبار ثانية', title_en='Supply of second test materials', entity_ar='جهة ثانية', entity_en='Second entity'),
                                   dict(ti, entity_ar='جهة ثالثة', entity_en='Third entity'),
                                   dict(ti, ref='W-1', title_ar='توريد مواد من موقع آخر', source_url='https://example.org/tender-page', publish_date=D(-3), entity_ar='جهة رابعة', entity_en='Fourth entity'),
                                   dict(ti, ref='W-2', title_ar='توريد مواد أخرى من الموقع نفسه', source_url='https://example.org/tender-page', publish_date=D(-3), entity_ar='جهة خامسة', entity_en='Fifth entity')]})
il = r.get('R', {}).get('tenders_intl', [])
check('dashboard notices with one URL: each ref + title kept', r['rc'] == 0 and [x['ref'] for x in il] == ['D-1', 'D-2', 'W-1'], r['stdout'])
check('dashboard notice with the same ref + title dropped as duplicate', r['stdout'].count('duplicate') == 2, r['stdout'])
r = run({'new-tenders.json': [dict(t, ref='L-1', detail_url=dash), dict(t, ref='L-2', title_ar='توريد مواد اختبار ثانية', entity_ar='جهة ثانية', entity_en='Second entity', detail_url=dash)]})
check('local dashboard notices sharing the detail URL both kept', r['rc'] == 0 and [x['ref'] for x in r['R']['tenders']] == ['L-2', 'L-1'], r['stdout'])
r = run({'new-awards.json': [dict(aw, source_url=dash, ref='A-1') for aw in [{'market': 'local', 'kind': 'gov', 'title_ar': 'ترسية عقد لوحة', 'title_en': 'Dashboard award',
         'winner_ar': 'شركة فائزة', 'winner_en': 'Winning company', 'awarding_entity_ar': 'جهة مرسية', 'awarding_entity_en': 'Awarding entity', 'sector_ar': 'مواد البناء',
         'sector_en': 'Building materials', 'region_code': '', 'city': '', 'city_en': '', 'date': D(-1)}]]
         + [{'market': 'local', 'kind': 'gov', 'ref': 'A-2', 'title_ar': 'ترسية عقد لوحة ثان', 'title_en': 'Second dashboard award', 'winner_ar': 'شركة فائزة',
             'winner_en': 'Winning company', 'awarding_entity_ar': 'جهة مرسية', 'awarding_entity_en': 'Awarding entity', 'sector_ar': 'مواد البناء',
             'sector_en': 'Building materials', 'region_code': '', 'city': '', 'city_en': '', 'date': D(-1), 'source_url': dash}]})
check('dashboard awards sharing one URL both kept', r['rc'] == 0 and len(r['R']['awards']) == 2, r['stdout'])

# 6. a nation-wide local award (region "") is accepted; an unknown region is not
aw = {'market': 'local', 'kind': 'gov', 'ref': '', 'title_ar': 'ترسية عقد اختبار', 'title_en': 'Test contract award', 'winner_ar': 'شركة فائزة',
      'winner_en': 'Winning company', 'awarding_entity_ar': 'جهة مرسية', 'awarding_entity_en': 'Awarding entity', 'sector_ar': 'مواد البناء',
      'sector_en': 'Building materials', 'region_code': '', 'city': '', 'city_en': '', 'date': D(-1), 'source_url': 'https://example.org/award-1'}
r = run({'new-awards.json': [aw, dict(aw, title_ar='ترسية عقد اختبار ثان', source_url='https://example.org/award-2', region_code='XXX')]})
al = r.get('R', {}).get('awards', [])
check('nation-wide local award kept (region_code null)', r['rc'] == 0 and len(al) == 1 and al[0]['region_code'] is None, r['stdout'])
check('award with an unknown region refused', "region_code 'XXX'" in r['stdout'], r['stdout'])

# 7. news: the outlet's English name is stored and goes into the dictionary
nw = {'title_ar': 'خبر صناعي للاختبار', 'summary_ar': 'ملخص الخبر للاختبار', 'title_en': 'Test industry news', 'summary_en': 'Summary of the test news',
      'source_name': 'صحيفة الاختبار', 'source_name_en': 'The Test Paper', 'date': D(-1), 'category_ar': 'مشتريات', 'region_code': '',
      'url': 'https://example.org/news-1', 'image_source_url': ''}
r = run({'new-news.json': [nw]})
check('news source_name_en stored and translated', r['rc'] == 0 and r['R']['news'][0].get('source_name_en') == 'The Test Paper'
      and r['D'].get('صحيفة الاختبار') == 'The Test Paper', r['stdout'])

print('%d failed' % len(FAILS) if FAILS else 'all passed')
sys.exit(1 if FAILS else 0)
