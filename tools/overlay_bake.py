"""The owner's published site edits (functions/_lib/content.js, GET /api/overlay) baked into a build, so the generated pages (company
profiles, sitemap, counts, the data files themselves) carry them from the next deploy on — the same operations as data/mig-overlay.js
does in the browser. Read-only for the repository; no downloaded code is ever executed (the file must be exactly
`window.MIGOVL_DATA=<JSON>;`, and only the JSON is read).
  python3 -I tools/overlay_bake.py pull <url> <out.json>          GET the overlay (a failure leaves no file: the build goes on without it)
  python3 -I tools/overlay_bake.py data <overlay.json> <data dir>   rewrite the data files there (replaces the symlinks it changes)
  python3 -I tools/overlay_bake.py html <overlay.json> <built dir>  the site settings in the built pages' text and links
Rows that other data address by their index (member listings, products, tenders, RFQs) are never removed here: the browser hides them
(a hole); public-source companies and news items are removed."""
import json, os, re, sys, urllib.request

PRE = 'window.MIGOVL_DATA='
FILES = {'MIGFAC': 'factories.js', 'MIGOLDFAC': 'oldfac.js', 'MIGOLDP': 'oldprod.js', 'REAL.news': 'real.js', 'MIGTEND': 'oldtend.js', 'MIGRFQ': 'oldrfq.js'}
NEUTRAL = {'<': '‹', '>': '›', '"': '”', '`': 'ˋ'}

def neutral(v):
    if isinstance(v, str): return re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '', ''.join(NEUTRAL.get(c, c) for c in v))
    if isinstance(v, list): return [neutral(x) for x in v]
    if isinstance(v, dict): return {k: neutral(x) for k, x in v.items()}
    return v

def parse(txt):
    txt = txt.strip()
    if not txt.startswith(PRE) or not txt.endswith(';'): raise ValueError('not an overlay file')
    o = json.loads(txt[len(PRE):-1])
    if not isinstance(o, dict) or not isinstance(o.get('t', {}), dict): raise ValueError('bad overlay')
    return o

def patch(arr, op, remove_ok):
    by = op.get('by'); idx = {}
    for i, r in enumerate(arr):
        try: k = r[by] if isinstance(r, dict) else r[int(by)]
        except (KeyError, IndexError, TypeError, ValueError): continue
        idx.setdefault(str(k), i)
    for k, s in (op.get('set') or {}).items():
        if k not in idx: continue
        row = arr[idx[k]]
        for f, v in s.items():
            if isinstance(row, dict): row[f] = neutral(v)
            elif re.fullmatch(r'\d+', str(f)) and int(f) < len(row): row[int(f)] = neutral(v)
    if remove_ok and not op.get('hole'):
        for j in sorted((idx[str(h)] for h in op.get('hide') or [] if str(h) in idx), reverse=True): del arr[j]
    for r in op.get('add') or []: arr.append(neutral(r))
    return arr

def rewrite(path, var, fn):
    s = open(path, encoding='utf-8').read()
    i = s.index('window.%s=' % var) + len('window.%s=' % var)
    v, end = json.JSONDecoder().raw_decode(s, i)
    v = fn(v)
    out = s[:i] + json.dumps(v, ensure_ascii=False, separators=(',', ':')) + s[end:]
    if os.path.islink(path): os.unlink(path)
    open(path, 'w', encoding='utf-8').write(out)

def data(o, d):
    n = 0
    for g, op in (o.get('t') or {}).items():
        f = FILES.get(g)
        if not f or not os.path.exists(os.path.join(d, f)): continue
        if g == 'REAL.news': rewrite(os.path.join(d, f), 'REAL', lambda R: (R.update(news=patch(R.get('news') or [], op, True)) or R))
        else: rewrite(os.path.join(d, f), g, lambda A, op=op: patch(A, op, True))
        n += 1
    tr = o.get('tr') or {}
    p = os.path.join(d, 'i18n-en.js')
    if tr and os.path.exists(p):
        s = open(p, encoding='utf-8').read(); head, rest = s.split('\n', 1)
        D = json.loads(rest[len('window.I18N_EN='):].rstrip().rstrip(';'))
        for a, e in tr.items():
            if isinstance(a, str) and isinstance(e, str) and a not in D: D[a] = neutral(e)
        if os.path.islink(p): os.unlink(p)
        open(p, 'w', encoding='utf-8').write(head + '\nwindow.I18N_EN=' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('overlay: v%s baked into %d data file(s), %d translation(s)' % (o.get('v', 0), n, len(tr)))

def html(o, out):
    S, seeds, rep = o.get('settings') or {}, o.get('seeds') or {}, []
    for k, v in S.items():
        sd = seeds.get(k)
        if sd is None or not isinstance(v, dict): continue
        if isinstance(sd, dict):
            if v.get('ar') and sd.get('ar'): rep.append((sd['ar'], neutral(v['ar'])))
            continue
        nv = neutral(str(v.get('value', '')))
        if k.startswith('social_'):
            if nv != '-': rep.append(('href="%s"' % sd, 'href="%s"' % nv))
        elif k == 'whatsapp': rep.append(('wa.me/' + sd, 'wa.me/' + nv))
        elif k == 'email': rep.append((sd, nv))
        else:
            dg = lambda x: re.sub(r'^00', '', re.sub(r'\D', '', x))
            rep.append(('tel:+' + dg(sd), 'tel:+' + dg(nv))); rep.append((sd, nv))
    if not rep: print('overlay: no site setting to bake'); return
    n = 0
    for root, _, fs in os.walk(out):
        for f in fs:
            if not f.endswith('.html'): continue
            p = os.path.join(root, f); s = open(p, encoding='utf-8').read(); t = s
            for a, b in rep: t = t.replace(a, b)
            if t != s: open(p, 'w', encoding='utf-8').write(t); n += 1
    print('overlay: site settings baked into %d page(s)' % n)

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'pull':
        try:
            with urllib.request.urlopen(urllib.request.Request(sys.argv[2], headers={'User-Agent': 'site-build'}), timeout=20) as r:
                o = parse(r.read(2_000_000).decode('utf-8'))
            json.dump(o, open(sys.argv[3], 'w', encoding='utf-8'), ensure_ascii=False)
            print('overlay: pulled v%s' % o.get('v', 0))
        except Exception as e:
            print('overlay: not pulled (%s): the build goes on with the data as committed' % (type(e).__name__,))
    else:
        o = json.load(open(sys.argv[2], encoding='utf-8'))
        (data if cmd == 'data' else html)(o, sys.argv[3])
