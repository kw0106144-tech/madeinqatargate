#!/usr/bin/env bash
# The remote part of .github/workflows/deploy-inbox.yml (runs in CI only, with CLOUDFLARE_API_TOKEN): deploys the e-mail Worker
# worker-inbox/ («الرد التلقائي على بريد المنصة», docs/inbox-auto-reply.md).
#   1. the site's D1 database is found by name (`wrangler d1 list --json`, like deploy/ci-deploy.sh) and its id is written into the
#      runner's copy of worker-inbox/wrangler.toml; when the list cannot be read, the id committed there is used if it is a real one;
#   2. schema/inbox.sql is applied (CREATE … IF NOT EXISTS only; deploy-site applies it too — whichever workflow runs first);
#   3. `wrangler deploy`. No secret is set: the Worker has none.
# A token without the Workers permission fails here with one clear line (Arabic + English) in the job summary.
set -uo pipefail
cd "$(dirname "$0")"
WR="npx --yes wrangler@4.164.0"
SUM="${GITHUB_STEP_SUMMARY:-/dev/stdout}"
D1_NAME="${D1_NAME:-mqa-db}"
INBOX_ADDRESS="${INBOX_ADDRESS:-inbox@reply.madeinqatar.qa}"
WORKER="$(sed -n 's/^name = "\(.*\)"$/\1/p' wrangler.toml | head -1)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
UUID='^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
PERM_AR="توكن Cloudflare (السر CLOUDFLARE_API_TOKEN) لا يملك صلاحية Workers: أضف إلى التوكن الصلاحية «Workers Scripts: Edit» (Cloudflare ← My Profile ← API Tokens ← التوكن ← Edit ← Account ← Workers Scripts ← Edit) ثم أعد تشغيل deploy-inbox."
PERM_EN="The Cloudflare API token (secret CLOUDFLARE_API_TOKEN) lacks the Workers permission: add «Workers Scripts: Edit» to the token (Cloudflare → My Profile → API Tokens → the token → Edit → Account → Workers Scripts → Edit), then run deploy-inbox again."

echo "### Worker \`$WORKER\`" >> "$SUM"
if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then
  echo "- **لم يُنشر / NOT deployed**: السر CLOUDFLARE_API_TOKEN غير موجود في المستودع. / the repository secret CLOUDFLARE_API_TOKEN is missing." >> "$SUM"
  echo "CLOUDFLARE_API_TOKEN is missing"; exit 1
fi

set_id() { python3 - "$1" <<'PY'
import re, sys
s = open('wrangler.toml', encoding='utf-8').read()
s = re.sub(r'(?m)^database_id = "[^"]*"', 'database_id = "%s"' % sys.argv[1], s, count=1)
open('wrangler.toml', 'w', encoding='utf-8').write(s)
PY
}
find_id() { # prints the uuid of $D1_NAME, or nothing
  $WR d1 list --json 2>"$TMP/d1list.err" > "$TMP/d1list.json" || return 1
  python3 - "$TMP/d1list.json" "$D1_NAME" <<'PY'
import json, sys
t = open(sys.argv[1], encoding='utf-8').read(); i = t.find('[')
d = json.loads(t[i:]) if i >= 0 else []
print(next((x.get('uuid') or x.get('id') or '' for x in d if isinstance(x, dict) and x.get('name') == sys.argv[2]), ''))
PY
}

# ---- 1. the site's D1 database, by name ----
HAVE="$(sed -n 's/^database_id = "\(.*\)"$/\1/p' wrangler.toml | head -1)"
DBID=""
if DBID="$(find_id)"; then :; else echo "d1 list failed:"; tail -5 "$TMP/d1list.err"; DBID=""; fi
if printf '%s' "$DBID" | grep -Eq "$UUID"; then
  set_id "$DBID"; echo "D1 $D1_NAME database id: $DBID"; echo "- D1 \`$D1_NAME\`: \`$DBID\`" >> "$SUM"
elif printf '%s' "$HAVE" | grep -Eq "$UUID" && [ "$HAVE" != "00000000-0000-0000-0000-000000000000" ]; then
  echo "D1 $D1_NAME: not found by name, using the id committed in worker-inbox/wrangler.toml"; echo "- D1 \`$D1_NAME\`: the id committed in worker-inbox/wrangler.toml" >> "$SUM"
else
  echo "- **لم يُنشر / NOT deployed**: قاعدة البيانات \`$D1_NAME\` غير موجودة بعد؛ شغّل deploy-site أولاً (هو الذي ينشئها) ثم أعد تشغيل deploy-inbox. / the D1 database \`$D1_NAME\` does not exist yet: run deploy-site first (it creates it), then run deploy-inbox again. (If the token cannot list D1 databases, it needs «D1: Edit».)" >> "$SUM"
  echo "D1 $D1_NAME not found"; exit 1
fi

# ---- 2. the queue table (additive; best effort: the Worker drops quietly until it exists) ----
if $WR d1 execute "$D1_NAME" --remote --yes --file ../schema/inbox.sql > "$TMP/exec.log" 2>&1; then
  echo "schema/inbox.sql: applied"; echo "- schema \`schema/inbox.sql\`: applied" >> "$SUM"
else
  echo "schema/inbox.sql: not applied here (deploy-site applies it)"; tail -5 "$TMP/exec.log"; echo "- schema \`schema/inbox.sql\`: not applied here (deploy-site applies every schema file)" >> "$SUM"
fi

# ---- 3. the Worker ----
if $WR deploy > "$TMP/deploy.log" 2>&1; then
  tail -15 "$TMP/deploy.log"
  {
    echo "- **نُشر / deployed** ✓"
    echo "- الخطوة التالية (مرة واحدة، من المالك) / Next step (once, by the owner): Cloudflare → Email → Email Routing → العنوان / custom address \`$INBOX_ADDRESS\` → «Send to a Worker» → \`$WORKER\`، ثم تحويل نسخة من بريد المنصة إليه / then forward a copy of the platform mailbox to it — \`docs/inbox-auto-reply.md\`"
  } >> "$SUM"
  exit 0
fi
echo "wrangler deploy failed:"; tail -30 "$TMP/deploy.log"
if grep -Eqi 'authentication error|code: 10000|code: 9109|code: 10023|not authorized|unauthorized|permission|forbidden|\b403\b' "$TMP/deploy.log"; then
  echo "- **لم يُنشر / NOT deployed** — $PERM_AR / $PERM_EN" >> "$SUM"
  echo "::error::$PERM_EN"
else
  echo "- **لم يُنشر / NOT deployed** — فشل wrangler deploy (السجل في خطوة النشر). إن كان السبب خطأ صلاحيات: $PERM_AR / wrangler deploy failed (see the log of this step). If the cause is a permission error: $PERM_EN" >> "$SUM"
  echo "::error::wrangler deploy failed (see the log)"
fi
exit 1
