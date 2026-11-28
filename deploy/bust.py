"""Adds ?v=<md5[:8]> to every local data/*.js and data/*.css reference in the built pages, so a changed file
reaches visitors at once (the files are cached for an hour by _headers).
Pictures and clips (img/, media/) are cached for 4 hours by Cloudflare's default and are sometimes replaced under the same name (the
assistant's cut-out img/<name>-cut.webp was a boxed photo first, 2026-11-28: an iPhone kept showing the old one): their references in
the pages (src=, poster=) and the string literals of the assistants' scripts (data/*-live.js, data/*-call.js) are versioned the same
way. The scripts are versioned first, so a changed picture also gives its script a new version."""
import hashlib, os, re, sys

out = sys.argv[1]
memo = {}
def ver(rel):
    if rel not in memo:
        p = os.path.join(out, rel)
        memo[rel] = hashlib.md5(open(p, 'rb').read()).hexdigest()[:8] if os.path.isfile(p) else ''
    return memo[rel]
MEDIA = r'(?:img|media)/[\w./-]+\.(?:webp|png|jpe?g|svg|mp4)'
# 1) the assistants' scripts: "img/…" / "media/…" string literals
rj = re.compile(r'(["\'])(' + MEDIA + r')(["\'])')
nj = 0
dd = os.path.join(out, 'data')
for f in sorted(os.listdir(dd)) if os.path.isdir(dd) else []:
    if not (f.endswith('-live.js') or f.endswith('-call.js')):
        continue
    p = os.path.join(dd, f)
    s = open(p, encoding='utf-8').read()
    def subj(m):
        v = ver(m.group(2))
        return m.group(1) + m.group(2) + ('?v=' + v if v else '') + m.group(3)
    s2 = rj.sub(subj, s)
    if s2 != s:
        open(p, 'w', encoding='utf-8').write(s2); nj += 1
# 2) the pages: data/*.js|css (src=, href=) and pictures / clips (src=, poster=)
rx = re.compile(r'((?:src|href)=["\'])/?(data/[\w.-]+\.(?:js|css))(["\'])')
rm = re.compile(r'((?:src|poster)=["\'])(/?)(' + MEDIA + r')(["\'])')
n = 0
for d, _, fs in os.walk(out):
    for f in fs:
        if not f.endswith('.html'):
            continue
        p = os.path.join(d, f)
        s = open(p, encoding='utf-8').read()
        def sub(m):
            v = ver(m.group(2))
            return m.group(1) + m.group(2) + ('?v=' + v if v else '') + m.group(3)
        def subm(m):
            v = ver(m.group(3))
            return m.group(1) + m.group(2) + m.group(3) + ('?v=' + v if v else '') + m.group(4)
        s2 = rm.sub(subm, rx.sub(sub, s))
        if s2 != s:
            open(p, 'w', encoding='utf-8').write(s2); n += 1
print('bust: %d pages, %d scripts, %d files versioned' % (n, nj, sum(1 for v in memo.values() if v)))
