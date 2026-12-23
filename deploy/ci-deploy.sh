#!/usr/bin/env bash
# The remote part of .github/workflows/deploy-site.yml (runs in CI only, with CLOUDFLARE_API_TOKEN):
#   1. the Pages project exists (created once);
#   2. D1 mqa-db: found with `wrangler d1 list --json`, or created; its id is written into the runner's copy of wrangler.toml
#      (the id is not secret; it is printed in the job summary so it can be committed); every schema/*.sql is applied
#      (deploy/check_schema.py already refused anything but CREATE … IF NOT EXISTS / INSERT OR IGNORE);
#   3. Pages secrets copied from GitHub secrets (only those that are set; never printed);
#   4. the upload of _stage/ + functions/ with wrangler.toml (binding DB, NGENIUS_ENV from the GitHub variable when it is valid).
# Fail soft: when D1 cannot be reached, the D1 block is taken out of the runner's wrangler.toml, the site deploys anyway and the
# APIs answer 503 db_off.
set -uo pipefail
cd "$(dirname "$0")/.."
WR="npx --yes wrangler@4.164.0"
SUM="${GITHUB_STEP_SUMMARY:-/dev/stdout}"
D1_NAME="${D1_NAME:-mqa-db}"
PAGES_PROJECT="${PAGES_PROJECT:-madeinqatargate}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT

strip_d1() { python3 - <<'PY'
import re
s = open('wrangler.toml', encoding='utf-8').read()
s = re.sub(r'\n\[\[d1_databases\]\]\n(?:[^\[\n][^\n]*\n?)*', '\n', s)
open('wrangler.toml', 'w', encoding='utf-8').write(s)
PY
}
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

set -e
if ! $WR pages project list 2>/dev/null | grep -qw "$PAGES_PROJECT"; then
  $WR pages project create "$PAGES_PROJECT" --production-branch main
fi
set +e

# ---- D1 ----
echo "### D1 \`$D1_NAME\`" >> "$SUM"
DBID=""; D1_OK=0
if DBID="$(find_id)"; then
  if [ -z "$DBID" ]; then
    echo "D1 $D1_NAME not found: creating it"
    if $WR d1 create "$D1_NAME" --location eeur > "$TMP/d1create.log" 2>&1; then DBID="$(find_id || true)"; else echo "d1 create failed:"; tail -5 "$TMP/d1create.log"; fi
  fi
else
  echo "d1 list failed:"; tail -5 "$TMP/d1list.err"
fi
if printf '%s' "$DBID" | grep -Eq '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'; then
  set_id "$DBID"
  echo "D1 $D1_NAME database id: $DBID"; echo "- database id: \`$DBID\`" >> "$SUM"
  D1_OK=1
  # a backup before any schema or seed is applied (owner 2026-12-12): D1 Time Travel's restore point is printed in the summary, and when
  # D1_BACKUP_DIR is set (the production workflow) a full SQL export is written there, locked, for the workflow to keep
  if $WR d1 time-travel info "$D1_NAME" > "$TMP/tt.log" 2>&1; then
    BM="$(grep -Eo '[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{5}-[0-9a-f]{32}' "$TMP/tt.log" | head -1)"
    echo "- restore point before this deploy (D1 Time Travel bookmark): \`${BM:-see the log}\`" >> "$SUM"
  else echo "- D1 Time Travel info failed (the export below is the backup)" >> "$SUM"; fi
  if [ -n "${D1_BACKUP_DIR:-}" ]; then
    mkdir -p "$D1_BACKUP_DIR"
    # the export itself stays in $TMP; only the copy locked with the owner's public key is kept (khaled 2026-12-23, deploy/backup_lock.mjs)
    if $WR d1 export "$D1_NAME" --remote --output "$TMP/backup.sql" > "$TMP/export.log" 2>&1; then
      WR="$WR" python3 -I deploy/backup_check.py "$TMP/backup.sql" "$D1_NAME" || echo "backup check: NOT whole, look at the export"
      if ! node deploy/backup_lock.mjs lock "$TMP/backup.sql" "$D1_BACKUP_DIR/$D1_NAME-$(date -u +%Y%m%dT%H%M%SZ).sql.locked" tools/sources/lock.pub; then
        rm -f "$TMP/backup.sql"; echo "the backup could not be locked: stopping before the schema step"
        echo "- **backup not locked**: nothing was applied or uploaded" >> "$SUM"; exit 1
      fi
      echo "- full SQL backup exported and locked before the schema step" >> "$SUM"
    else
      echo "D1 export FAILED: stopping before the schema step"; tail -8 "$TMP/export.log"
      echo "- **backup failed**: nothing was applied or uploaded" >> "$SUM"; exit 1
    fi
  fi
  for f in schema/*.sql; do
    [ -f "$f" ] || continue
    if $WR d1 execute "$D1_NAME" --remote --yes --file "$f" > "$TMP/exec.log" 2>&1; then
      echo "schema $f: applied"; echo "- schema \`$f\`: applied" >> "$SUM"
    else
      echo "schema $f: FAILED"; tail -8 "$TMP/exec.log"; echo "- schema \`$f\`: **failed** (see the log; the APIs answer 503 db_off until it is applied)" >> "$SUM"
    fi
  done
  # schema-taxonomy/*.sql (the master taxonomy v0.3 with the owner's decisions): staging and, since khaled's approval of 2026-12-12 23:39
  # Cairo («كده نفذ وارفع كل حاجه علي المواقع حية»), live too. Applied after schema/ and after the backup above; additive only.
  for f in schema-taxonomy/*.sql; do
    [ -f "$f" ] || continue
    if $WR d1 execute "$D1_NAME" --remote --yes --file "$f" > "$TMP/exec.log" 2>&1; then
      echo "taxonomy schema $f: applied"; echo "- taxonomy schema \`$f\`: applied" >> "$SUM"
    else
      echo "taxonomy schema $f: FAILED"; tail -8 "$TMP/exec.log"; echo "- taxonomy schema \`$f\`: **failed**" >> "$SUM"
    fi
  done
else
  strip_d1
  echo "- **not reachable**: the site deploys without the binding DB; the APIs answer 503 \`db_off\` (does the API token have D1 edit rights?)" >> "$SUM"
fi

# ---- N-Genius mode (GitHub repository variable NGENIUS_ENV = sandbox | live; default sandbox) ----
MODE="$(printf '%s' "${NGENIUS_ENV:-}" | tr 'A-Z' 'a-z' | tr -d '[:space:]')"
if [ "$MODE" = "live" ] || [ "$MODE" = "sandbox" ]; then printf '\n[vars]\nNGENIUS_ENV = "%s"\n' "$MODE" >> wrangler.toml; else MODE="sandbox (default)"; fi
echo "- N-Genius mode: $MODE" >> "$SUM"

# ---- secrets the owner never has to make: generated here, never printed, never stored anywhere else ----
#   AUTH_SECRET (signs sign-in tokens): made once when neither GitHub nor the Pages project has it, then kept on Pages.
#   MARYAM_CONNECT_CODE: a fresh one-time code at every deploy, used below to connect Maryam's web tools, so nobody holds it.
HAVE="$($WR pages secret list --project-name "$PAGES_PROJECT" 2>/dev/null || true)"
if [ -z "${AUTH_SECRET:-}" ] && ! printf '%s' "$HAVE" | grep -qw AUTH_SECRET; then
  if openssl rand -hex 32 | tr -d '\n' | $WR pages secret put AUTH_SECRET --project-name "$PAGES_PROJECT" >/dev/null 2>&1; then echo "- AUTH_SECRET: generated once (kept on Cloudflare)" >> "$SUM"; fi
fi
if [ -z "${MARYAM_CONNECT_CODE:-}" ]; then MARYAM_CONNECT_CODE="$(openssl rand -hex 24)"; export MARYAM_CONNECT_CODE; fi
echo "::add-mask::$MARYAM_CONNECT_CODE"
printf '%s' "$MARYAM_CONNECT_CODE" | $WR pages secret put MARYAM_CONNECT_CODE --project-name "$PAGES_PROJECT" >/dev/null 2>&1 || true
unset HAVE

# ---- Pages secrets kept in this repository's GitHub secrets (never printed; set before the upload so this deployment uses them) ----
echo "### Pages secrets" >> "$SUM"
for NAME in ANAM_API_KEY NGENIUS_API_KEY NGENIUS_OUTLET_REF NGENIUS_WEBHOOK_SECRET WEBSEARCH_KEY RESEND_API_KEY AUTH_SECRET; do
  VAL="${!NAME:-}"
  if [ -n "$VAL" ]; then
    if printf '%s' "$VAL" | $WR pages secret put "$NAME" --project-name "$PAGES_PROJECT" >/dev/null 2>"$TMP/secret.err"; then echo "secret $NAME: set"; echo "- $NAME: set" >> "$SUM"; else echo "secret $NAME: FAILED"; echo "- $NAME: **could not be set**" >> "$SUM"; fi
  else
    echo "secret $NAME: not in GitHub secrets (kept as it is on Cloudflare)"; echo "- $NAME: not in GitHub secrets (kept as it is on Cloudflare)" >> "$SUM"
  fi
done
unset VAL

# ---- upload ----
deploy() { $WR pages deploy _stage --project-name "$PAGES_PROJECT" --branch main --commit-dirty=true 2>&1 | tee "$TMP/deploy.log"; return "${PIPESTATUS[0]}"; }
if ! deploy; then
  if [ "$D1_OK" = 1 ]; then
    echo "upload failed with the D1 binding: retrying without it (the APIs answer 503 db_off)"
    strip_d1
    echo "- **the upload with the D1 binding failed**; deployed without it" >> "$SUM"
    deploy || exit 1
  else
    exit 1
  fi
fi
URL="$(grep -oE 'https://[a-z0-9.-]+\.pages\.dev' "$TMP/deploy.log" | tail -1 || true)"
echo "### Deployed" >> "$SUM"
echo "${URL:-see log}" >> "$SUM"

# ---- Maryam's internet-search tools in Anam (with this deploy's one-time connect code) ----
# /api/maryam/web/connect creates or updates the two Anam tools server to server; the tool secret never passes through CI.
# It answers only tool names and ids (printed for the owner's record); the persona is not changed here.
# Off until the owner has created Maryam's persona in Anam (after go-live) and sets the repository variable ANAM_CONNECT=1: before that,
# nothing in Anam is created or changed by a deploy.
if [ "${ANAM_CONNECT:-0}" != "1" ]; then
  echo "- Maryam web tools: not connected (repository variable ANAM_CONNECT is not 1; nothing is created in Anam)" >> "$SUM"
elif [ -n "${MARYAM_CONNECT_CODE:-}" ]; then
  sleep 15
  OUT="$(curl -s -m 40 -X POST "https://$PAGES_PROJECT.pages.dev/api/maryam/web/connect" -H "X-Connect-Code: $MARYAM_CONNECT_CODE" || true)"
  TOOLS="$(printf '%s' "$OUT" | python3 -c 'import sys,json
try:
  j=json.load(sys.stdin); print(", ".join("%s=%s" % (t.get("name"), t.get("id")) for t in j.get("tools",[])) if j.get("ok") else "not connected: %s %s %s" % (j.get("code") or j.get("error") or "?", j.get("step") or "", j.get("anam_status") or ""))
except Exception: print("not connected: no JSON answer")' 2>/dev/null)"
  echo "Maryam web tools: $TOOLS"; echo "- Maryam web tools: $TOOLS" >> "$SUM"
fi
