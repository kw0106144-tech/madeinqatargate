"""The OLD madeinqatar.qa site's URLs keep working: every address Google knows gets ONE 301 (owner 2026-11-28). Its members, products,
tenders, RFQs, news and events were imported (tools/gen_old_qa.py, owner 2026-11-28: «المهم تجمع كل الداتا وتحطها زي ماعملنا»): each of
those old item addresses goes to ITS new page (deploy/legacy/madeinqatar-old-items.json: a company → its profile company-<slug>, a product
→ market#p<id>, a tender → tenders#no-<ref>, an RFQ → rfqs#no-<no>, a news post → news#n-<id>, an event → event#<id>); every other
old address goes to the closest section of the new site.
The list: deploy/legacy/madeinqatar-old-urls.txt (the public URLs found on the old site: REST item links, taxonomy archives, Yoast
sitemaps). Each also existed under /ar/ (TranslatePress), which maps to the same target.
  /factories/<slug>/ · /sectors/… · /sector-classification/      → /factories
  /products/<slug>/ · /products-category/…                          → /market
  /tenders/<slug>/ · /tender-category/…                             → /tenders
  /supporting-facilitie/<slug>/ · /supporting-facilities-category/  → /suppliers
  /event/… · /events/…                                              → /events
  /category/… · /tag/… · every other one-segment page (old news)    → /news
  the old site's own pages (about-us, contact-us, register-as-vendor …) → their page here (PAGES below)
Data-driven additions (a member listing of data/oldfac.js, data/oldprod.js … carrying an old URL) still go to the exact item.
Writes <out>/_redirects (Cloudflare Pages format: the prefix fallbacks; at most 2,000 static and 100 dynamic rules) and
<out>/_legacy.json ({decoded path: target}), which functions/_middleware.js reads: Pages does not apply _redirects to paths that run
Functions, and every page path does (the middleware is the site's gate). A path the new site has itself is never redirected.
Usage: python3 deploy/old_urls.py <out-dir>"""
import json, os, re, sys
from urllib.parse import unquote, quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1]
OWN = re.compile(r'^https?://(www\.)?madeinqatar\.qa(/[^?#]*)', re.I)
LIST = os.path.join(ROOT, 'deploy', 'legacy', 'madeinqatar-old-urls.txt')

# the old site's pages → the new site's page
PAGES = {'/': '/', '/about-us/': '/about', '/contact-us/': '/contact', '/advertise-with-us/': '/contact', '/register-as-vendor/': '/register',
         '/register-as-customer/': '/register', '/strategic-partners/': '/register#strategic', '/media-center/': '/media-center',
         '/privacy-policy/': '/legal#privacy', '/how-it-works/': '/about', '/sample-page/': '/', '/account/': '/dashboard',
         '/account-2/': '/dashboard', '/user/': '/dashboard', '/login/': '/dashboard', '/sector-classification/': '/factories',
         '/factories/': '/factories', '/products/': '/market', '/tenders/': '/tenders', '/events/': '/events', '/supporting-facilitie/': '/suppliers'}
PREFIX = [('/factories/', '/factories'), ('/sectors/', '/factories'), ('/products/', '/market'), ('/products-category/', '/market'),
          ('/tenders/', '/tenders'), ('/tender-category/', '/tenders'), ('/supporting-facilitie/', '/suppliers'),
          ('/supporting-facilities-category/', '/suppliers'), ('/event/', '/events'), ('/events/', '/events'), ('/category/', '/news'), ('/tag/', '/news')]


def load(fn, var):
    p = os.path.join(ROOT, 'data', fn)
    if not os.path.exists(p):
        return []
    for ln in open(p, encoding='utf-8'):
        if ln.startswith('window.' + var + '='):
            return json.loads(ln[len('window.' + var) + 1:].strip().rstrip(';'))
    return []


def key(s):  # the same rule as MIGOPPKEY in site.py: lower case, letters/digits/_/- only
    return re.sub(r'^-+|-+$', '', re.sub(r'[^a-z0-9_-]+', '-', str(s).lower()))


def norm(p):
    p = unquote(p)
    if not p.startswith('/'):
        p = '/' + p
    return p if p.endswith('/') else p + '/'


def target(p):
    if p in PAGES:
        return PAGES[p]
    for a, b in PREFIX:
        if p.startswith(a):
            return b
    if p.count('/') == 2:  # /<slug>/ = an old news post
        return '/news'
    return '/'


# pages the new site has itself (built files and clean addresses): never redirected
OWN_PAGES = set()
for f in os.listdir(OUT):
    if f.endswith('.html'):
        OWN_PAGES.add('/' + f[:-5] + '/')
M = {}


def add(p, to):
    if not p or p in M or p in OWN_PAGES or p.startswith('/wp-') or p.startswith('/data/') or p.startswith('/img/'):
        return
    M[p] = to


# every imported old item → its own page (tools/gen_old_qa.py writes the map; "@m<i>" = the profile of MIGOLDFAC[i], whose address
# profiles.part.py wrote into <out>/fac-paths.js: a member that is the same company as a researched row lands on that row's page)
FACURL = {}
_fp = os.path.join(OUT, 'fac-paths.js')
if os.path.exists(_fp):
    _m = re.search(r'window\.MIGFACURL=(\{.*\});\n', open(_fp, encoding='utf-8').read())
    if _m: FACURL = json.loads(_m.group(1)).get('m', {})
def prof(i):
    return '/' + FACURL[str(i)] if str(i) in FACURL else '/company#%d' % i
_items = os.path.join(ROOT, 'deploy', 'legacy', 'madeinqatar-old-items.json')
n_items = 0
if os.path.exists(_items):
    for p, to in json.load(open(_items, encoding='utf-8')).items():
        to = prof(int(to[2:])) if to.startswith('@m') else to
        p = norm(p)
        add(p, to); add('/ar' + p, to); n_items += 1
# the rows of the data files that still carry an old address of their own
for i, f in enumerate(load('oldfac.js', 'MIGOLDFAC')):
    m = OWN.match((f[7] if f and len(f) > 7 else '') or '')
    if m: add(norm(m.group(2)), prof(i))
for i, p in enumerate(load('oldprod.js', 'MIGOLDP')):
    m = OWN.match((p[5] if p and len(p) > 5 else '') or '')
    if m: add(norm(m.group(2)), '/market#p%d' % (1000 + i))
for t in load('oldtend.js', 'MIGTEND'):
    m = OWN.match((t[11] if len(t) > 11 else '') or '')
    if m: add(norm(m.group(2)), '/tenders#no-' + key(t[0]))

n_list = 0
for ln in open(LIST, encoding='utf-8'):
    ln = ln.strip()
    if not ln or ln.startswith('#'):
        continue
    n_list += 1
    p = norm(ln)
    t = target(p)
    add(p, t)
    add('/ar' + p if p != '/' else '/ar/', t)
    # the Arabic slugs: the encoded form a browser or the old sitemap sends (the middleware decodes, the _redirects file does not)

lines = ['%s* %s 301' % (a, b) for a, b in PREFIX] + ['/ar%s* %s 301' % (a, b) for a, b in PREFIX]
if len(lines) > 100:
    sys.exit('old_urls: too many dynamic redirects for Cloudflare Pages (%d)' % len(lines))
with open(os.path.join(OUT, '_redirects'), 'w', encoding='utf-8') as fh:
    fh.write('# The old madeinqatar.qa site (deploy/old_urls.py): its sections, one 301 each; every exact old address is in\n'
             '# /data/legacy-urls.json, applied by functions/_middleware.js.\n' + '\n'.join(lines) + '\n')
with open(os.path.join(OUT, '_legacy.json'), 'w', encoding='utf-8') as fh:
    json.dump({'map': M, 'prefix': PREFIX + [('/ar' + a, b) for a, b in PREFIX]}, fh, ensure_ascii=False, separators=(',', ':'))
print('old_urls: %d old addresses in the list, %d imported items with their own page → %d 301 paths (with /ar/), %d prefix fallbacks' % (n_list, n_items, len(M), len(lines)))
