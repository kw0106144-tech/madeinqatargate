# /tax-records.js: the platform's own published records linked to the master taxonomy (khaled 2026-12-12 22:20: «اي ضغطه علي اي قطاع
# يظهر كل حاجه فيه شركات او مناقصات او طلبيات»). Built at deploy time from the data files the public pages already show, matched to a node
# through the existing legacy map (schema-taxonomy/seed-master-taxonomy.sql, tax_legacy_map: the record's own category → node_id).
# Links only: nothing is written to D1, no record and no category is changed, and a removed file removes the links.
#   - companies: only the ones that have their own public page (profiles.part.py fac-paths.js), so the platform's own country, once each
#   - tenders / RFQs: the platform's local lists (data/oldtend.js MIGTEND, data/oldrfq.js MIGRFQ), the same rows tenders.html / rfqs.html
#     show, linked to their own #no-<ref>; the international notices (REAL.tenders_intl) are not here
#   - projects: data/projects.js MIG.PROJECTS, linked to project.html#<id>
# Only what those pages publish: a name or title, a place, a date. No contact detail, no buyer, no RFQ body.
# Format (read by data/master-taxonomy.js, ES5): window.MIGTAXREC = { v, r: [[type, node, title, place, date, status, href], ...] }
#   type c company / t tender / r RFQ / p project; date: a tender's or RFQ's closing date (ISO) when published, else its publish date;
#   status: "x" the row itself says ended (old tender list «منتهية»), else ""; the page works out open / ended from the date (MIGOPEN).
#   An 8th field "e" marks an estimated link (khaled 2026-12-13 09:48 «اربطها تقديري», 11:11 «حاول انجز»): an RFQ or tender whose own
#   row has no category, or only one the legacy map ties to no sector, filed under a level-1 sector from its own title by
#   tools/rfq_sector_estimate.py (REC_RFQ_EST: 'rows' RFQs, 'tend' tenders). The page shows it as «تقديري». A row that has its own
#   mapped category never uses the estimate.
import sqlite3 as _rsql, json as _rjson, subprocess as _rsub, glob as _rglob

REC_PLATFORM = 'QA'
REC_COMPANY_PAGES = 'fac-paths'  # how this platform addresses a company page (_rec_companies)
REC_LISTS = {'c_old': 'data/oldfac.js:MIGOLDFAC[i][1] (sector)', 'c_dir': 'data/factories.js:MIGFAC[].sector_ar / sector_en',
             't': 'data/oldtend.js:MIGTEND[i][6] (tender sector)', 'r': 'data/oldrfq.js:MIGRFQ[i][9] (RFQ category)',
             'p': 'data/projects.js:MIG.SECTORS'}
REC_RFQ_EST = 'tools/qa_data/rfq-sector-est.json'  # estimated RFQ and tender links (tools/rfq_sector_estimate.py); absent → none


def _rec_map():
    """(list, category) → node id, from the legacy map; a deprecated node goes to its replacement, an unknown one is dropped"""
    db = _rsql.connect(':memory:')
    first = [B + 'schema-taxonomy/master-taxonomy.sql', B + 'schema-taxonomy/seed-master-taxonomy.sql']
    for f in first + sorted(x for x in _rglob.glob(B + 'schema-taxonomy/*.sql') if x not in first):
        db.executescript(open(f, encoding='utf-8').read())
    nodes = {i: (st, rb) for i, st, rb in db.execute('SELECT id, status, replaced_by FROM tax_nodes')}
    def live(n):
        seen = 0
        while n and n in nodes and nodes[n][0] == 'deprecated' and seen < 10: n = nodes[n][1]; seen += 1
        return n if n in nodes and nodes[n][0] != 'deprecated' else None
    ws = lambda s: re.sub(r'\s+', ' ', s or '').strip()
    m = {}
    for lst, k, en, nid in db.execute("SELECT list, legacy_key, legacy_label_en, node_id FROM tax_legacy_map WHERE platform = ? AND node_id IS NOT NULL AND node_id != '' AND match NOT IN ('none', 'excluded')", (REC_PLATFORM,)):
        n = live(nid)
        if not n: continue
        for key in (k, en):
            if key: m.setdefault((lst, key), n); m.setdefault((lst, ws(key)), n)
    groups = {}
    for i, g in db.execute("SELECT id, group_id FROM tax_nodes WHERE level = 1 AND status != 'deprecated'"): groups.setdefault(g, []).append(i)
    return m, ws, groups


def _rec_rows():
    js = ("var vm=require('vm'),fs=require('fs'),c={};c.window=c;c.MIG={};c.document={addEventListener:function(){},querySelector:function(){return null}};vm.createContext(c);"
          "['regions','oldfac','factories','oldtend','oldrfq','projects','lists'].forEach(function(f){var p=process.argv[1]+'data/'+f+'.js';if(fs.existsSync(p))vm.runInContext(fs.readFileSync(p,'utf8'),c)});"
          "var rf=c.MIGLIST&&c.MIGLIST.rfqs?c.MIGLIST.rfqs().map(function(a){return a[0]}):(c.MIGRFQ||[]);"
          "process.stdout.write(JSON.stringify({old:c.MIGOLDFAC||[],dir:(c.MIGFAC||[]).map(function(f){return f&&{slug:f.slug,ar:f.name_ar,en:f.name_en,sec:f.sector_ar,sece:f.sector_en,rg:f.region_code||''}}),"
          "tend:c.MIGTEND||[],rfq:rf,proj:(c.MIG&&c.MIG.PROJECTS)||[],reg:c.REGIONS||c.MIGREG||null}))")
    r = _rsub.run(['node', '-e', js, B], capture_output=True, text=True)
    if r.returncode: raise SystemExit('records index: reading the data files failed:\n' + r.stderr[-1500:])
    return _rjson.loads(r.stdout)


def _rec_iso(s):
    s = str(s or '').strip()
    if re.match(r'^\d{4}-\d\d-\d\d$', s): return s
    m = re.match(r'^(\d{1,2})/(\d{1,2})/(\d{4})$', s)
    return '%s-%02d-%02d' % (m.group(3), int(m.group(2)), int(m.group(1))) if m else ''


def _rec_key(s):
    """the same key as site.py MIGOPPKEY, so tenders.html / rfqs.html #no-<key> opens the row"""
    return re.sub(r'^-+|-+$', '', re.sub(r'[^a-z0-9_-]+', '-', str(s if s is not None else '').lower()))


def _rec_company_paths(OUT):
    """profiles.part.py fac-paths.js: the public page of every directory company (MIGFACURL x: slug → page, m: row → page)"""
    s = open(OUT + 'fac-paths.js', encoding='utf-8').read()
    i = s.index('window.MIGFACURL=') + len('window.MIGFACURL=')
    return _rjson.JSONDecoder().raw_decode(s[i:])[0]


def _rec_companies(OUT, d):
    """[(list, category, its other-language label, name, page)]: one row per company page, so each company once and only the ones the
    platform publishes a page for (the platform's own country)"""
    out = []
    if REC_COMPANY_PAGES == 'fac-paths':
        # the directory's public-source rows first, then the members' rows; fac-paths aliases a member row to the public-source page of the
        # same company, and the page dedupe in build_tax_records keeps it once
        fp = _rec_company_paths(OUT)
        for f in d['dir']:
            if f and f.get('slug') and fp.get('x', {}).get(f['slug']):
                out.append(('c_dir', f.get('sec'), f.get('sece'), f.get('ar') or f.get('en'), fp['x'][f['slug']] + '.html'))
        for i, o in enumerate(d['old']):
            if o and fp.get('m', {}).get(str(i)):
                out.append(('c_old', o[1] if len(o) > 1 else None, None, o[0], fp['m'][str(i)] + '.html'))
    elif REC_COMPANY_PAGES == 'companies/':
        # profiles.part.py PROFILE_MAP: the directory's entries (MIGLIST.dir(), duplicates already merged) → companies/<slug>.html
        ents, M = PROFILE_MAP
        for e in ents:
            kind, i, row = e[0], e[1], e[2]
            sl = M.get(kind, {}).get(str(i))
            if not sl: continue
            if kind == 'f': out.append(('c_dir', row.get('sector_ar'), row.get('sector_en'), row.get('name_ar'), 'companies/' + sl + '.html'))
            else: out.append(('c_old', row[1] if len(row) > 1 else None, None, row[0], 'companies/' + sl + '.html'))
    return out


def build_tax_records(OUT):
    m, ws, groups = _rec_map()
    d = _rec_rows()
    def node(lst, cat):
        if cat is None: return None
        return m.get((lst, cat)) or m.get((lst, ws(str(cat))))
    out, seen, miss = [], set(), {}
    est, test, live1 = {}, {}, set(i for g in groups.values() for i in g)
    if REC_RFQ_EST and os.path.exists(B + REC_RFQ_EST):
        _e = _rjson.load(open(B + REC_RFQ_EST, encoding='utf-8'))
        est, test = _e.get('rows', {}), _e.get('tend', {})
    nest = [0]
    def add(t, n, title, place, date, st, href, lst, cat, e=''):
        if not n: miss[t] = miss.get(t, 0) + 1; return
        k = (t, href, n)
        if not title or not href or k in seen: return
        seen.add(k); out.append([t, n, title, place or '', date or '', st, href] + (['e'] if e else []))
        if e: nest[0] += 1
    for lst, cat, cat2, name, href in _rec_companies(OUT, d):
        add('c', node(REC_LISTS[lst], cat) or node(REC_LISTS[lst], cat2), name, '', '', '', href, lst, cat)
    for x in d['tend']:
        if not x or not x[0]: continue
        k = _rec_key(x[0])
        if not k: continue
        cl = _rec_iso(x[9] if len(x) > 9 else '')
        n0 = node(REC_LISTS['t'], x[6] if len(x) > 6 else None)
        g = test.get(str(x[0])) if not n0 else None
        ne = g[0] if g and g[0] in live1 else None
        add('t', n0 or ne, x[3], x[5] if len(x) > 5 else '', cl, 'x' if (not cl and len(x) > 2 and x[2] == 'منتهية') else '', 'tenders.html#no-' + k, 't', x[6] if len(x) > 6 else None, 'e' if ne else '')
    for x in d['rfq']:
        if not x or not x[0]: continue
        k = _rec_key(x[0])
        if not k: continue
        cl = _rec_iso(x[6] if len(x) > 6 else '')
        n0 = node(REC_LISTS['r'], x[9] if len(x) > 9 else None)
        g = est.get(str(x[0])) if not n0 else None
        ne = g[0] if g and g[0] in live1 else None
        add('r', n0 or ne, x[2], x[4] if len(x) > 4 else '', cl or _rec_iso(x[1]), '' if cl else 'p', 'rfqs.html#no-' + k, 'r', x[9] if len(x) > 9 else None, 'e' if ne else '')
    for p in d['proj']:
        if not p or not p[0]: continue
        add('p', node(REC_LISTS['p'], p[4] if len(p) > 4 else None), p[1], p[2] if len(p) > 2 else '', '', '', 'project.html#' + str(p[0]), 'p', p[4] if len(p) > 4 else None)
    n = {}
    for r in out: n[r[0]] = n.get(r[0], 0) + 1
    if not n.get('c'): raise SystemExit('records index: no company was linked (check fac-paths.js and the legacy map)')
    body = {'v': 1, 'p': REC_PLATFORM, 'g': groups, 'n': n, 'e': nest[0], 'r': out}
    open(OUT + 'tax-records.js', 'w', encoding='utf-8').write(
        '/* the platform\'s published records by master-taxonomy node (records-index.part.py; links only, built at deploy) */\n'
        'window.MIGTAXREC=' + _rjson.dumps(body, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('records index:', n, 'estimated RFQ / tender links:', nest[0], 'not linked (no mapped category):', miss)
