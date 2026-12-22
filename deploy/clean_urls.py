#!/usr/bin/env python3
"""No page address of the platform shows a file extension (khaled 2026-12-22, a standing rule for every platform):
/tenders.html -> /tenders, /home.html and /index.html -> /.
  python3 deploy/clean_urls.py <built site> [<functions/_gen>]     rewrites every internal link of the build
  python3 deploy/clean_urls.py --source <file> ...                  the same on source files (the Functions, once)
The generator's sources may go on naming a page by its file (href="tenders.html"): this step cleans what is published, so a page added
later is clean too, and deploy/check.py refuses a build that still links a page with its extension. The old addresses keep working:
functions/_middleware.js answers them with one 301. Links to other sites are never touched."""
import os, re, sys
DOM = 'madeinqatar.qa/'

def cleaner(pages):
    names = set(pages) | {'home', 'index'}
    # found from the extension backwards: with thousands of pages one pattern of all their names took minutes
    ext = re.compile(r'\.html(?=\?\w|(?![\w.*?\\]))'); nm = re.compile(r'[a-zA-Z0-9-]+\Z')
    def fix(t):
        out, last = [], 0
        for e in ext.finditer(t):
            end = e.start(); w = nm.search(t, max(last, end - 160), end)
            if not w: continue
            name, a = w.group(0), w.start()
            c = t[a - 1] if a else ''
            if name not in names or (c and (c == '_' or c in '.%' or c.isalnum())): continue
            slash = c == '/'
            if slash:
                before = t[max(0, a - 61):a - 1]
                own = before.endswith(DOM[:-1]) or before.endswith('.pages.dev') or before.endswith('SITE}') or before.endswith('origin}')
                # a path of another site («https://x.com/contact.html», «…/en/contact.html»): not ours
                if not own and before and (before[-1].isalnum() or before[-1] in '-_~/%.'): continue
            if name in ('home', 'index'): out.append(t[last:a - 1 if slash else a]); out.append('/')
            else: out.append(t[last:end])
            last = e.end()
        out.append(t[last:]); return ''.join(out)
    return lambda t: fix(t) if '.html' in t else t

def page_names(out):
    return [f[:-5] for f in os.listdir(out) if f.endswith('.html')]

if __name__ == '__main__':
    if sys.argv[1] == '--source':
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
        names = set(re.findall(r"^PAGES\['([a-z0-9-]+)'\]", '\n'.join(open(os.path.join(root, f), encoding='utf-8').read() for f in os.listdir(root) if f.endswith('.py')), re.M)) | {'company', 'market', 'dashboard', 'pay', 'pay-admin', 'admin', 'advisor', 'opportunity', 'news', 'videos', 'event', 'events'}
        fn = cleaner(names); files = sys.argv[2:]
    else:
        out = sys.argv[1]; fn = cleaner(page_names(out)); files = []
        for d in sys.argv[1:]:
            for r, _, fs in os.walk(d):
                files += [os.path.join(r, f) for f in fs if f.endswith(('.html', '.js', '.json', '.txt', '.xml', '.webmanifest')) or f == '_redirects']
    n = 0
    for p in files:
        t = open(p, encoding='utf-8').read(); u = fn(t)
        if u != t: open(p, 'w', encoding='utf-8').write(u); n += 1
    print('clean addresses: %d files of %d' % (n, len(files)))
