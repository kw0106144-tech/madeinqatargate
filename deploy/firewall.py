#!/usr/bin/env python3
"""Cloudflare firewall for madeinqatar.qa, the same layers as Made in Egypt Gate (docs there: the Egypt security notes; owner approval
   2026-11-26 «موافق»). MODE=check (default) reads and prints only; MODE=apply sets; MODE=remove takes OUR rules away again; MODE=lint (offline).
   - zone settings: Always Use HTTPS on, minimum TLS 1.2, TLS 1.3 on (the site already sends HSTS itself);
   - WAF managed rules: the Cloudflare Free Managed Ruleset (updated by Cloudflare);
   - WAF custom rules (ours start with "MQA-"; the owner's own rules are kept as they are; 5 = the Free plan's limit, so each rule holds
     several conditions; owner 2026-11-29 «وزود الحماية في كل المنصات»):
       MQA-1 block the IPs of the list mqa_blocklist (Spamhaus DROP, abuse.ch Feodo, Emerging Threats compromised — public IPv4 only);
       MQA-2 block exploit scanners and secret-file probes (wp-login, xmlrpc, .env, .git, *.php / *.asp, phpmyadmin, cgi-bin, backups …);
       MQA-3 block unusual HTTP methods, and site copiers / scraping libraries / headless browsers / unwanted SEO crawlers on the pages and
            the data files (never /api/, never a crawler Cloudflare verifies: cf.client.bot);
       MQA-4 block form / payment API requests without a User-Agent (never the payment webhooks) and other sites hot-linking /data/;
       MQA-5 managed challenge on the owner panel (/admin) and review page (pay-admin) for cloud networks, and on pages / data files asked from a
            hosting network without Accept-Language (a script, not a person), never for verified crawlers, the welcome AI crawlers, link
            previews or the owner's app;
     every rule keeps its narrower 2026-11-26 expression as a fallback (sent when Cloudflare refuses the new set); MODE=lint checks the
     set offline (rule count, expression length);
   - rate limiting (the Free plan's one rule): at most 15 POST requests per 10 s per IP on /api/auth, /api/inquiries, /api/pay (not the
     webhooks), /api/opps, /api/me/ and /api/ev/ (blocked 10 s);
   - the IP list mqa_blocklist is (re)filled from the public feeds at every apply (the weekly schedule of firewall.yml keeps it current);
     never emptied when the feeds fail or return fewer than 50 entries.
   Token: CLOUDFLARE_API_TOKEN (never printed): Zone WAF / Zone Settings: Edit on the zone, Account Filter Lists: Edit."""
import ipaddress, json, os, re, sys, urllib.request, urllib.error

ZONE_NAME = "madeinqatar.qa"
ACCOUNT = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "88c77c2b7595dd0ce510270175f69143")
TOKEN = os.environ.get("CLOUDFLARE_API_TOKEN", "").strip()
MODE = os.environ.get("MODE", "check").strip().lower()
SUM = os.environ.get("GITHUB_STEP_SUMMARY") or ""
LIST = "mqa_blocklist"
SHARED = "migate_blocklist"   # the account already has this list (Made in Egypt Gate): one list on the Free plan, so it is reused
FREE_MANAGED = "efb7b8c949ac4650a09736fc376e9aee"   # Cloudflare Free Managed Ruleset
FEEDS = ["https://www.spamhaus.org/drop/drop.txt", "https://feodotracker.abuse.ch/downloads/ipblocklist.txt",
         "https://rules.emergingthreats.net/blockrules/compromised-ips.txt"]
out = []
failed = []   # (step, result) of every apply / remove step that did not succeed: the run then ends red


def say(s=""):
    print(s, flush=True)
    out.append(s)


def fail(step, res):
    failed.append((step, res))


def _gh(v, prop=False):
    v = str(v).replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
    return v.replace(":", "%3A").replace(",", "%2C") if prop else v


def finish(rc=1):
    """0 when every step succeeded; else one GitHub ::error:: line per failed step (shown on the run) and exit code rc"""
    if not failed:
        return 0
    say("")
    say("#### %d step(s) FAILED: the run is red" % len(failed))
    for step, res in failed:
        say("- %s: %s" % (step, res))
        print("::error title=%s::%s" % (_gh("firewall " + ZONE_NAME + ": " + step, True), _gh(res)), flush=True)
    return rc


def cf(method, path, body=None):
    req = urllib.request.Request("https://api.cloudflare.com/client/v4" + path, method=method,
                                 data=None if body is None else json.dumps(body).encode(),
                                 headers={"Authorization": "Bearer " + TOKEN, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            return json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return json.loads(e.read().decode() or "{}")
        except Exception:
            return {"success": False, "errors": [{"code": e.code, "message": str(e)}]}


def errs(j):
    return "; ".join("%s %s" % (x.get("code"), x.get("message")) for x in (j.get("errors") or [])) or "?"


# ---- the rules (owner 2026-11-29 «وزود الحماية في كل المنصات»): the Free plan allows 5 custom rules and 1 rate-limit rule, so each rule
# holds several conditions. Every rule has a "fallback": the narrower expression of 2026-11-26 that the zone already accepted; when
# Cloudflare refuses the new set (a field the plan does not allow), apply sends the fallbacks instead, so a refusal never leaves the zone
# with less than before. Search engines and AI search crawlers are never touched: cf.client.bot is Cloudflare's own verification of the
# known crawlers (Googlebot, Bingbot, Applebot, DuckDuckBot, YandexBot, GPTBot, ClaudeBot, PerplexityBot …), and the welcome names of the
# robots.txt and the link previews are exempt from the challenge by name as well. /api/ is never screened by User-Agent (Anam's tool
# calls, the payment webhooks, the daily GitHub runs).
PATH = "http.request.uri.path"
LPATH = "lower(http.request.uri.path)"
LUA = "lower(http.user_agent)"
NOT_API = 'not starts_with(%s, "/api/")' % PATH


def any_of(field, words, op="contains"):
    return "(" + " or ".join(('%s %s "%s"' % (field, op, w)) if op == "contains" else ('%s(%s, "%s")' % (op, field, w)) for w in words) + ")"


# secret files and exploit scanners (this site has no PHP / ASP, no dot-folders, no backups); the old WordPress uploads (/wp-content/)
# are NOT here: functions/_middleware.js answers them 410 Gone, so search engines drop them
PROBE_IN = ["/wp-login", "/xmlrpc.php", "/wp-admin", "/wp-config", "/.env", "/.git", "/.svn", "/.hg", "/.aws", "/.ssh", "/.docker", "/.ds_store",
            "/.vscode", "/.idea", "/.htaccess", "/.htpasswd", "/phpmyadmin", "/pma/", "/adminer", "/phpunit", "/phpinfo", "/cgi-bin", "/server-status",
            "/server-info", "/vendor/", "/actuator", "/boaform", "/hnap1", "/id_rsa", "/composer.", "/package.json", "/.npmrc", "/web.config", "/telescope"]
PROBE_END = [".php", ".php5", ".phtml", ".asp", ".aspx", ".jsp", ".cgi", ".sql", ".sqlite", ".bak", ".old", ".orig", ".swp", ".tar", ".tgz", ".7z", ".rar",
             ".log", ".ini", ".pem", ".key"]
PROBE = (any_of(LPATH, PROBE_IN) + " or " + any_of(LPATH, PROBE_END, "ends_with")
         + ' or (ends_with(%s, ".zip") and not starts_with(%s, "/media/"))' % (LPATH, PATH))
PROBE_OLD = ('(http.request.uri.path contains "/wp-login.php") or (http.request.uri.path contains "/xmlrpc.php") or '
             '(http.request.uri.path contains "/wp-admin") or (http.request.uri.path contains "/wp-content") or '
             '(http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git") or '
             '(http.request.uri.path contains "/phpmyadmin") or (http.request.uri.path contains "/phpunit") or '
             '(http.request.uri.path contains "/cgi-bin") or (http.request.uri.path contains "/.aws") or '
             '(http.request.uri.path contains "/server-status") or (http.request.uri.path contains "/.ssh") or '
             '(http.request.uri.path contains "/.htaccess") or (http.request.uri.path contains "/vendor/") or '
             '(ends_with(http.request.uri.path, ".sql")) or (ends_with(http.request.uri.path, ".bak")) or '
             '(ends_with(http.request.uri.path, ".zip") and not starts_with(http.request.uri.path, "/media/"))')
# site copiers, scraping libraries, headless browsers and the SEO crawlers this platform never wanted (= functions/_lib/shield.js COPIER):
# on the pages AND the data files (/data/*.js holds the directories: the Functions do not run there)
COPIERS = ["httrack", "webcopier", "webcopy", "sitesucker", "wget", "webzip", "offline explorer", "offline downloader", "teleport pro", "webreaper",
           "webstripper", "sitesnagger", "webwhacker", "website extractor", "website downloader", "grab-site", "wpull", "scrapy", "python-requests",
           "python-urllib", "aiohttp", "python-httpx", "pycurl", "go-http-client", "colly", "libwww-perl", "java/", "apache-httpclient", "okhttp",
           "guzzlehttp", "node-fetch", "axios/", "undici", "phantomjs", "slimerjs", "headlesschrome", "puppeteer", "playwright", "selenium",
           "ahrefsbot", "semrushbot", "mj12bot", "dotbot", "petalbot", "megaindex", "blexbot", "bytespider", "dataforseobot", "seekportbot",
           "barkrowler", "screaming frog"]
METHODS = 'not (http.request.method in {"GET" "HEAD" "POST" "OPTIONS" "PUT" "PATCH" "DELETE"})'
# the welcome crawlers and link previews by name (= shield.js WELCOME), for the challenge of rule 5
WELCOME = ["googlebot", "google-inspectiontool", "googleother", "google-extended", "storebot-google", "adsbot-google", "apis-google",
           "feedfetcher-google", "chrome-lighthouse", "bingbot", "bingpreview", "applebot", "duckduckbot", "duckassistbot", "yandex", "gptbot",
           "oai-searchbot", "chatgpt-user", "perplexitybot", "perplexity-user", "claudebot", "claude-searchbot", "claude-user", "ccbot",
           "facebookexternalhit", "facebot", "whatsapp", "twitterbot", "linkedinbot", "slackbot", "telegrambot", "discordbot", "skypeuripreview",
           "pinterestbot", "redditbot", "uptimerobot", "pingdom", "statuscake", "migapp"]
CLOUD_ASN = "{16509 14618 8075 15169 396982 14061 16276 24940 63949 20473 51167 45102 132203 9009 212238 36352 200019}"
# hosting / cloud networks where scrapers run (AWS, Azure, GCP, DigitalOcean, OVH, Hetzner, Linode, Vultr, Contabo, Alibaba, Tencent, Huawei,
# Oracle, Scaleway, Leaseweb, M247, Datacamp, ColoCrossing …). Google's own AS15169 is NOT here (Translate, Gmail's image proxy).
HOSTING_ASN = "{16509 14618 8075 396982 14061 16276 24940 213230 63949 20473 51167 45102 37963 132203 45090 136907 55990 31898 12876 60781 9009 212238 36352 200019 197540}"
NO_AL = 'not any(http.request.headers.names[*] == "accept-language")'
STATIC = '{"/robots.txt" "/sitemap.xml" "/llms.txt" "/en/llms.txt" "/favicon.ico" "/manifest.webmanifest" "/seo-en.json"}'
FORMS = ('(starts_with(%(p)s, "/api/auth") or starts_with(%(p)s, "/api/inquiries") or starts_with(%(p)s, "/api/opps") or starts_with(%(p)s, "/api/me/") '
         'or starts_with(%(p)s, "/api/ev/") or (starts_with(%(p)s, "/api/pay") and not starts_with(%(p)s, "/api/pay/webhook/")))') % {"p": PATH}
HOTLINK = ('(starts_with(%s, "/data/") and len(http.referer) gt 0 and not http.referer contains "%s" and not http.referer contains "translate.goog" '
           'and not cf.client.bot)') % (PATH, "@ZONE@")
RULES = [
    {"description": "@P@-1 block the IPs of the list " + LIST, "action": "block", "expression": "(ip.src in $" + LIST + ")"},
    {"description": "@P@-2 block exploit scanners and secret-file probes (.env, .git, *.php, backups …)", "action": "block", "expression": PROBE,
     "fallback": PROBE_OLD},
    {"description": "@P@-3 block unusual HTTP methods, site copiers, scraping tools and headless browsers (pages and data files, never /api/)",
     "action": "block",
     "expression": METHODS + " or (" + NOT_API + ' and not cf.client.bot and not ' + LUA + ' contains "linkedinbot" and ' + any_of(LUA, COPIERS) + ")",
     "fallback": METHODS},
    {"description": "@P@-4 block form / payment API requests without a User-Agent (never the webhooks) and other sites hot-linking the data files",
     "action": "block",
     "expression": "((len(http.user_agent) eq 0) and " + FORMS + ") or " + HOTLINK,
     "fallback": '(len(http.user_agent) eq 0) and (starts_with(http.request.uri.path, "/api/auth") or starts_with(http.request.uri.path, "/api/inquiries") or starts_with(http.request.uri.path, "/api/pay"))'},
    {"description": "@P@-5 managed challenge on the owner panels (/admin, /pay-admin) for cloud networks, and on pages / data files asked from hosting networks without Accept-Language",
     "action": "managed_challenge",
     "expression": ('((starts_with(%s, "/pay-admin") or %s in {"/admin" "/admin.html"} or starts_with(%s, "/admin/")) and ip.src.asnum in %s) '
                    'or (ip.src.asnum in %s and not cf.client.bot and %s '
                    'and not starts_with(%s, "/img/") and not starts_with(%s, "/media/") and not starts_with(%s, "/.well-known/") and not %s in %s '
                    'and %s and not %s)') % (PATH, PATH, PATH, CLOUD_ASN, HOSTING_ASN, NOT_API, PATH, PATH, PATH, PATH, STATIC, NO_AL, any_of(LUA, WELCOME)),
     "fallback": ('(starts_with(http.request.uri.path, "/pay-admin") or http.request.uri.path in {"/admin" "/admin.html"} '
                  'or starts_with(http.request.uri.path, "/admin/")) and (ip.src.asnum in ' + CLOUD_ASN + ')')},
]
for _r in RULES:
    _r["description"] = _r["description"].replace("@P@", "MQA")
    _r["expression"] = _r["expression"].replace("@ZONE@", ZONE_NAME)
RATE = {"description": "MQA-RL at most 15 POST per 10 s per IP on sign-in, forms, payments, opportunities and the member APIs (never the payment webhooks)",
        "action": "block", "expression": '(http.request.method eq "POST") and ' + FORMS,
        "ratelimit": {"characteristics": ["ip.src", "cf.colo.id"], "period": 10, "requests_per_period": 15, "mitigation_timeout": 10},
        "fallback": '(http.request.method eq "POST") and (starts_with(http.request.uri.path, "/api/auth/") or starts_with(http.request.uri.path, "/api/inquiries") or starts_with(http.request.uri.path, "/api/pay/"))'}
MAX_EXPR = 4096   # Cloudflare's limit for one rule expression


def lint():
    """offline (MODE=lint): the rule set fits the Free plan — at most 5 custom rules, 1 rate-limit rule, every expression within MAX_EXPR"""
    bad = 0
    say("### rules of %s (offline lint, nothing sent)" % ZONE_NAME)
    for r in RULES + [RATE]:
        for k in ("expression", "fallback"):
            if k in r:
                n = len(r[k])
                ok = n <= MAX_EXPR and r[k].count("(") == r[k].count(")") and r[k].count('"') % 2 == 0
                bad += 0 if ok else 1
                say("- %s [%s]: %d characters%s" % (r["description"][:48], k, n, "" if ok else "  <-- TOO LONG / UNBALANCED"))
    if len(RULES) > 5:
        bad += 1
        say("- more than 5 custom rules")
    return 1 if bad else 0


def entry(zid, phase):
    j = cf("GET", "/zones/%s/rulesets/phases/%s/entrypoint" % (zid, phase))
    if j.get("success"):
        return j["result"].get("rules") or []
    return None if any(e.get("code") in (10003,) for e in j.get("errors") or []) else ("ERR", errs(j))


def strip_ids(rules):
    keep = ("action", "expression", "description", "enabled", "action_parameters", "ratelimit", "logging")
    return [{k: v for k, v in r.items() if k in keep} for r in rules]


def put_phase(zid, phase, rules):
    j = cf("PUT", "/zones/%s/rulesets/phases/%s/entrypoint" % (zid, phase), {"rules": rules})
    return "ok" if j.get("success") else "FAILED " + errs(j)


def feed_ips():
    ips = set()
    for u in FEEDS:
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "mqa-firewall/1"}), timeout=40) as r:
                txt = r.read().decode("utf-8", "replace")
        except Exception as e:
            say("- feed %s: unreachable" % u.split("/")[2])
            continue
        n0 = len(ips)
        for line in txt.splitlines():
            m = re.match(r"\s*(\d{1,3}(?:\.\d{1,3}){3}(?:/\d{1,2})?)", line)
            if not m:
                continue
            try:
                net = ipaddress.ip_network(m.group(1), strict=False)
            except ValueError:
                continue
            if net.version == 4 and net.is_global and 8 <= net.prefixlen <= 32:
                ips.add(str(net) if net.prefixlen < 32 else str(net.network_address))
        say("- feed %s: %d entries" % (u.split("/")[2], len(ips) - n0))
    return sorted(ips)[:9500]


def main():
    if MODE == "lint":
        return lint()
    if not TOKEN:
        say("no CLOUDFLARE_API_TOKEN (main branch only)")
        return 3
    z = cf("GET", "/zones?name=" + ZONE_NAME)
    if not z.get("success") or not z.get("result"):
        say("zone not reachable: " + errs(z))
        fail("read zone " + ZONE_NAME, errs(z))
        return finish(2)
    zid = z["result"][0]["id"]
    say("### firewall of %s (mode %s)" % (ZONE_NAME, MODE))
    for s in ("always_use_https", "min_tls_version", "tls_1_3", "security_level"):
        j = cf("GET", "/zones/%s/settings/%s" % (zid, s))
        say("- setting %s = %s" % (s, j["result"].get("value") if j.get("success") else "cannot read (" + errs(j) + ")"))
    lists = cf("GET", "/accounts/%s/rules/lists" % ACCOUNT)
    all_lists = (lists.get("result") or []) if lists.get("success") else []
    shared = next((l for l in all_lists if l.get("name") == SHARED), None)
    lst = shared or next((l for l in all_lists if l.get("name") == LIST), None)
    say("- IP list %s: %s" % (lst["name"] if lst else LIST, ("%d items%s" % (lst.get("num_items", 0), " (the account's shared list, refreshed by the weekly firewall run of madeinuaegate: used, never rewritten here)" if shared else "")) if lst else ("not created yet" if lists.get("success") else "cannot read (" + errs(lists) + ")")))
    phases = {}
    for ph in ("http_request_firewall_custom", "http_ratelimit", "http_request_firewall_managed"):
        r = entry(zid, ph)
        if isinstance(r, tuple):
            say("- %s: cannot read (%s)" % (ph, r[1]))
            fail("read " + ph, r[1])
            return finish(2)
        phases[ph] = r or []
        say("- %s: %d rule(s)%s" % (ph, len(phases[ph]), "".join("\n  · " + (x.get("description") or x.get("action", "")) for x in phases[ph])))
    if MODE == "check":
        say("")
        say("(check only: nothing was changed)")
        return 0
    ours = lambda r: str(r.get("description") or "").startswith("MQA-")
    if MODE == "remove":
        for ph in ("http_request_firewall_custom", "http_ratelimit"):
            res = put_phase(zid, ph, strip_ids([r for r in phases[ph] if not ours(r)]))
            say("- %s without our rules: %s" % (ph, res))
            if res != "ok":
                fail("remove our rules from " + ph, res)
        say("- managed ruleset and zone settings left as they are")
        return finish()
    say("")
    say("#### apply")
    for s, v in (("always_use_https", "on"), ("min_tls_version", "1.2"), ("tls_1_3", "on")):
        j = cf("PATCH", "/zones/%s/settings/%s" % (zid, s), {"value": v})
        res = "ok" if j.get("success") else "FAILED " + errs(j)
        say("- %s = %s: %s" % (s, v, res))
        if res != "ok":
            fail("zone setting %s = %s" % (s, v), res)
    if not lists.get("success"):
        fail("read the account's IP lists", "FAILED " + errs(lists) + " (rule 1, the IP block list, is left out of the custom rules)")
    if not lst and lists.get("success"):
        j = cf("POST", "/accounts/%s/rules/lists" % ACCOUNT, {"name": LIST, "kind": "ip", "description": "Made in Qatar Gate: public block lists (deploy/firewall.py)"})
        lst = j.get("result") if j.get("success") else None
        say("- create list %s: %s" % (LIST, "ok" if lst else "FAILED " + errs(j)))
        if not lst:
            fail("create IP list " + LIST, "FAILED " + errs(j) + " (rule 1, the IP block list, is left out of the custom rules)")
    if lst and not shared:
        ips = feed_ips()
        if len(ips) >= 50:
            j = cf("PUT", "/accounts/%s/rules/lists/%s/items" % (ACCOUNT, lst["id"]), [{"ip": ip} for ip in ips])
            say("- list %s: %d entries %s" % (LIST, len(ips), "sent" if j.get("success") else "FAILED " + errs(j)))
            if not j.get("success"):
                fail("IP list %s entries" % LIST, "FAILED " + errs(j))
        else:
            say("- list %s: feeds gave %d entries, list kept as it is" % (LIST, len(ips)))
    rules = [dict(r, expression=r["expression"].replace("$" + LIST, "$" + lst["name"]), description=r["description"].replace(LIST, lst["name"])) for r in RULES] if lst else RULES[1:]
    keep = strip_ids([r for r in phases["http_request_firewall_custom"] if not ours(r)])
    res = put_phase(zid, "http_request_firewall_custom", keep + strip_ids(rules))
    say("- custom rules (%d, ours first-in-name MQA-): %s" % (len(keep) + len(rules), res))
    if res != "ok":
        fb = [dict(r, expression=r.get("fallback", r["expression"])) for r in rules]
        fres = put_phase(zid, "http_request_firewall_custom", keep + strip_ids(fb))
        say("- custom rules, the narrower fallback set: %s" % fres)
        fail("custom rules", res + " (the narrower fallback set: " + fres + ")")
    rate = strip_ids([r for r in phases["http_ratelimit"] if not ours(r)])
    if rate:
        say("- rate limiting: kept (the zone already has its own rate-limit rule)")
    else:
        res = put_phase(zid, "http_ratelimit", strip_ids([RATE]))
        say("- rate limiting: %s" % res)
        if res != "ok":
            fres = put_phase(zid, "http_ratelimit", strip_ids([dict(RATE, expression=RATE["fallback"])]))
            say("- rate limiting, the narrower fallback: %s" % fres)
            fail("rate limiting", res + " (the narrower fallback: " + fres + ")")
    rs = cf("GET", "/zones/%s/rulesets" % zid)
    avail = [r for r in (rs.get("result") or []) if r.get("kind") == "managed" and r.get("phase") == "http_request_firewall_managed"]
    say("- managed rulesets this zone may run: " + (", ".join("%s (%s)" % (r.get("name"), r.get("id")) for r in avail) or "none listed"))
    free = next((r["id"] for r in avail if "free" in str(r.get("name", "")).lower()), None) or (avail[0]["id"] if len(avail) == 1 else FREE_MANAGED)
    if not any((r.get("action_parameters") or {}).get("id") == free for r in phases["http_request_firewall_managed"]):
        managed = strip_ids(phases["http_request_firewall_managed"]) + [{"action": "execute", "expression": "true", "description": "MQA-M Cloudflare Free Managed Ruleset", "action_parameters": {"id": free}}]
        res = put_phase(zid, "http_request_firewall_managed", managed)
        say("- managed rules: %s" % res)
        if res != "ok":
            fail("managed rules", res)
    else:
        say("- managed rules: already deployed")
    return finish()


rc = main()
if SUM:
    try:
        with open(SUM, "a", encoding="utf-8") as f:
            f.write("\n".join(out) + "\n")
    except Exception:
        pass
sys.exit(rc)
