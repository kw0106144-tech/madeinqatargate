#!/usr/bin/env bash
# Builds the site into a self-contained folder for Cloudflare Pages.
#   bash deploy/build.sh <out-dir>      (default: _stage)
# Read-only for the repository: it writes only into <out-dir>.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$ROOT/_stage}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

rm -rf "$OUT"
# The owner's published site edits (/admin «تعديلات الموقع», functions/_lib/content.js): GET /api/overlay (read-only; MIG_OVERLAY_PULL=0
# skips it, MIG_OVERLAY_URL names another copy); when it came, the generator reads a shadow of the repository whose data files carry the
# edits (tools/overlay_bake.py), so the generated pages have them too. A failed pull changes nothing: the data as committed is built.
SRC="$ROOT"
if [ "${MIG_OVERLAY_PULL:-1}" != "0" ]; then python3 -I "$ROOT/tools/overlay_bake.py" pull "${MIG_OVERLAY_URL:-https://madeinqatargate.pages.dev/api/overlay}" "$TMP/overlay.json" || true; fi
if [ -s "$TMP/overlay.json" ]; then
  SRC="$TMP/src"; mkdir -p "$SRC/data"
  for e in "$ROOT"/*; do [ "$(basename "$e")" = data ] || ln -s "$e" "$SRC/"; done
  for e in "$ROOT"/data/*; do ln -s "$e" "$SRC/data/"; done
  python3 -I "$ROOT/tools/overlay_bake.py" data "$TMP/overlay.json" "$SRC/data"
fi
MIG_OUT="$TMP/site/" python3 "$SRC/site.py"
# the generator links data/ img/ media/ into its output; Pages needs real files
cp -RL "$TMP/site" "$OUT"
# build-only and private files never go online
rm -f "$OUT"/data/*.py "$OUT"/data/*.md 2>/dev/null || true
# the locked sources of the tenders / awards (tools/sources/sealing.py, owner 2026-12-17): kept in the repository only
rm -f "$OUT"/data/*.jsonl
# the translation sources of the import scripts (tools/gen_*): no page loads them
rm -f "$OUT"/data/i18n-old.json "$OUT"/data/i18n-real.json "$OUT"/data/i18n-news.json
# the old site's URLs: one 301 each (_redirects + data/legacy-urls.json for functions/_middleware.js)
python3 "$ROOT/deploy/old_urls.py" "$OUT"
mv "$OUT/_legacy.json" "$OUT/data/legacy-urls.json"

# Headers. The temporary *.pages.dev address must never be indexed by search engines
# (until the owner points madeinqatar.qa at the project the old site stays live there); the security headers apply everywhere.
cat > "$OUT/_headers" <<'H'
https://:project.pages.dev/*
  X-Robots-Tag: noindex, nofollow

/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), midi=(), browsing-topics=()
  Strict-Transport-Security: max-age=15552000
  Content-Security-Policy: frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests
  X-Permitted-Cross-Domain-Policies: none

/data/*
  Cache-Control: public, max-age=3600
  Cross-Origin-Resource-Policy: same-origin

/pay*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
  Referrer-Policy: no-referrer

/advisor*
  X-Robots-Tag: noindex, nofollow

/admin*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
  Referrer-Policy: no-referrer

/llms.txt
  Content-Type: text/plain; charset=utf-8

/en/llms.txt
  Content-Type: text/plain; charset=utf-8

/seo-en.json
  X-Robots-Tag: noindex
H
# functions/_middleware.js (the gate: copiers, exploit probes, security headers) runs on pages and functions only; pictures, media and
# data files are served directly with the _headers above
cat > "$OUT/_routes.json" <<'R'
{"version": 1, "include": ["/*"], "exclude": ["/data/*", "/img/*", "/media/*", "/favicon.ico", "/robots.txt", "/sitemap.xml", "/manifest.webmanifest", "/llms.txt", "/en/llms.txt", "/seo-en.json"]}
R
# the invoice payment page is private (its link carries the invoice's secret): not in the sitemap
python3 - "$OUT" <<'PY'
import os, re, sys
p = os.path.join(sys.argv[1], 'sitemap.xml')
if os.path.exists(p):
    s = open(p, encoding='utf-8').read()
    open(p, 'w', encoding='utf-8').write(re.sub(r'<url><loc>[^<]*/pay(-admin)?\.html</loc>.*?</url>\n?', '', s))
PY

# Members only (owner decision 2026-11-28): the public data files keep each tender's, RFQ's, award's, project's and procurement news
# item's teaser only; the details go to functions/_gen/opps.js (bundled into the Functions, never a file on the site), served by
# /api/opps to a member whose plan includes them (functions/_lib/opps.js). Maryam's search index holds the details too, so it is
# written there as well, never under data/ (functions/_lib/lookup.js gives a visitor the teaser only). Both read the repository's
# full data/*.js (tools/daily_media/merge.py writes them as before).
node --preserve-symlinks --preserve-symlinks-main "$SRC/tools/opps_split.mjs" "$OUT" "$ROOT/functions/_gen"
node --preserve-symlinks --preserve-symlinks-main "$SRC/tools/build_index.mjs" "$ROOT/functions/_gen/maryam-index.js"
# the site settings of the overlay (phones, e-mail, WhatsApp, address, hours, social links) in the built pages
if [ -s "$TMP/overlay.json" ]; then python3 -I "$ROOT/tools/overlay_bake.py" html "$TMP/overlay.json" "$OUT"; fi
rm -f "$OUT/data/maryam-index.json"

# the assistants' names (config/assistants.mjs) into the pages, the data files and the Functions' generated data
python3 "$ROOT/deploy/names.py" "$OUT" "$ROOT/functions/_gen"

# no page address shows a file extension (khaled 2026-12-22): every internal link of the pages, the scripts and the Functions' data
python3 "$ROOT/deploy/clean_urls.py" "$OUT" "$ROOT/functions/_gen"

# a changed script or stylesheet reaches visitors at once
python3 "$ROOT/deploy/bust.py" "$OUT"

python3 "$ROOT/deploy/check.py" "$OUT"
# the computed counts were for the check only
rm -f "$OUT/_counts.json"
