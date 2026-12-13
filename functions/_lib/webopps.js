/* «فرص من الإنترنت» — opportunities the assistants find outside the platform, published on the platform AUTOMATICALLY (owner decision
   2026-11-28: «مفيش حاجة اسمها مش لاقي»: when the platform has nothing, Maryam / Jassim search outside, answer with what they found,
   and the opportunities they found are added to the platform).

   Published only when ALL of these hold (publishable):
     - the type is an opportunity: tender, RFQ, project or contract award (webclassify.js classify), or — owner decision 2026-11-28
       («النشر التلقائي للمشترين والأخبار بشرط المصدر الرسمي: اه») — a buyer or a news item (rules below; a list of companies never);
     - it comes from an OFFICIAL source page: a public procurement portal or a public body / development bank (webclassify.js PORTALS /
       ENTITIES, classify().official) or a government host (*.gov, *.gov.xx, gouv, gob) — never an aggregator, a directory or a B2B site;
     - tenders and RFQs carry a FUTURE closing date written in the page's title / summary (deadlineOf: «آخر موعد … 2026-12-15»,
       "closing date: 15 December 2026" …), at most 400 days ahead;
     - no personal contact anywhere in it (an e-mail address or a phone number in the title, the summary or the link → refused);
     - not a duplicate: the same link, or the same title of the same kind, is stored once (D1 keys), and a title the platform's own
       data already has is skipped (opts.known).
   Buyers (kind "buyers"): one company or body on its OWN official domain (its home / about page, the page's title naming a company)
   or a government / public-body page — never a directory, an aggregator, a B2B marketplace, a news site, social media or a free
   site host; never a person (a title such as «المهندس …», "Dr …", "CEO", a personal profile); no contact anywhere; not a company the
   platform's directory already lists (opts.known on the directory's names). The visitor's teaser is the sector and the place only;
   the company's name, its official link and the summary are a member's details.
   News (kind "news"): from an official source — a government or public body, an official news agency (NEWS_AGENCIES) or the
   company's own site (its newsroom path) — never a newspaper, a news aggregator or a blog host; published within the platform's
   news window (NEWS_DAYS: the days the daily update takes news from, tools/daily_media/PLAYBOOK.md), its date written on the result;
   no contact; not a title the platform's news already has. Teaser: the title and the date; members: the source, link, summary.
   At most 10 a hunt and DAILY_CAP a day (Qatar day). Nothing else is ever written; the hunt's spoken answer never carries the link.

   Where it lands (members only, like every opportunity of the platform, owner decision 2026-11-28):
     - D1 table web_opps (schema/web-opps.sql, applied by the deploy workflow; without it publish() does nothing and the readers
       return nothing — fail soft);
     - Maryam's / Jassim's search (lookup.js) merges the rows into tenders / rfqs / projects / news / buyers at request time: a visitor gets the teaser
       (title, sector, place, closing date, status) + the members-only hint, Jassim and a member's own Bearer get the issuing body;
     - GET /api/opps/web (public, the teaser lists of tenders.html / rfqs.html (+ buyers) / projects.html / news.html: data/webopps.js) and the members' details
       in GET /api/opps (`web` kind: the issuing body, the official link, the summary) for a plan that includes its market.
   The static data files change only with the daily commit; these rows appear at once. */
import { wnorm, canonUrl, bareHost, onHost, PORTALS, ENTITIES, AGGREGATORS, DIRECTORIES, MARKETS_B2B, NEWS, isAward, urlPII, personalLink } from "./webclassify.js";
import { maskPII, MASK_EMAIL, MASK_PHONE, plain, qaDay, sha256 } from "./websearch.js";
import { statusOf as openStatus } from "./open.js";

export const WO_KINDS = Object.freeze({ tender: "tenders", rfq: "rfqs", project: "projects", award: "awards", buyer: "buyers", news: "news" });
export const DAILY_CAP = 60, PER_HUNT = 10, MAX_AHEAD_DAYS = 400, PROJECT_DAYS = 180, AWARD_DAYS = 120, READ_TTL_MS = 60e3;
/* news: published at most NEWS_DAYS before the hunt (the daily update's news window) and shown NEWS_SHOW_DAYS; buyers shown BUYER_DAYS */
export const NEWS_DAYS = 3, NEWS_SHOW_DAYS = 30, BUYER_DAYS = 365;
export const TODAY = qaDay;
const GOV_HOST = /(^|\.)(gov|gouv|gob|govt)(\.[a-z]{2,3})?$/;

/* ---------- the closing date written on the page ---------- */
const AR_DIGITS = { "٠": 0, "١": 1, "٢": 2, "٣": 3, "٤": 4, "٥": 5, "٦": 6, "٧": 7, "٨": 8, "٩": 9, "۰": 0, "۱": 1, "۲": 2, "۳": 3, "۴": 4, "۵": 5, "۶": 6, "۷": 7, "۸": 8, "۹": 9 };
const asciiDigits = s => String(s || "").replace(/[٠-٩۰-۹]/g, d => String(AR_DIGITS[d]));
const MONTHS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
  "يناير": 1, "فبراير": 2, "مارس": 3, "ابريل": 4, "أبريل": 4, "إبريل": 4, "مايو": 5, "يونيو": 6, "يونيه": 6, "يوليو": 7, "يوليه": 7, "اغسطس": 8, "أغسطس": 8,
  "سبتمبر": 9, "اكتوبر": 10, "أكتوبر": 10, "نوفمبر": 11, "ديسمبر": 12 };
const MON = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
const DL_KEY = /(closing date|closing on|closes on|closes|closing|deadline|due date|due on|submission date|submission deadline|bid submission|last date|bids? due|offers? due|آخر موعد|اخر موعد|آخر يوم|اخر يوم|موعد الإغلاق|موعد الاغلاق|تاريخ الإغلاق|تاريخ الاغلاق|تاريخ الإقفال|تاريخ الاقفال|موعد التقديم|موعد تقديم|تقديم العروض|تقديم العطاءات|استلام العروض|ينتهي|تنتهي|تغلق|يغلق)/gi;
const RX = [
  [new RegExp("(\\d{4})[-/.](\\d{1,2})[-/.](\\d{1,2})"), m => [+m[1], +m[2], +m[3]]],
  [new RegExp("(\\d{1,2})[-/.](\\d{1,2})[-/.](\\d{4})"), m => [+m[3], +m[2], +m[1]]], // day / month / year (Gulf and Europe)
  [new RegExp("(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(" + MON + ")[\\s,]+(\\d{4})", "i"), m => [+m[3], MONTHS[m[2].toLowerCase()], +m[1]]],
  [new RegExp("(" + MON + ")\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})", "i"), m => [+m[3], MONTHS[m[1].toLowerCase()], +m[2]]],
];
const iso = (y, mo, d) => {
  if (!(y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return "";
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCMonth() === mo - 1 ? t.toISOString().slice(0, 10) : "";
};
/* → "YYYY-MM-DD" of the first date written right after a closing-date word, if it is after today and ≤ 400 days ahead; else "" */
export function deadlineOf(text, nowMs = Date.now()) {
  const s = asciiDigits(String(text || "")).replace(/\s+/g, " ");
  const today = TODAY(nowMs), max = TODAY(nowMs + MAX_AHEAD_DAYS * 864e5);
  DL_KEY.lastIndex = 0;
  for (let m; (m = DL_KEY.exec(s));) {
    const win = s.slice(m.index + m[0].length, m.index + m[0].length + 48);
    let best = "", at = Infinity;
    for (const [rx, f] of RX) { const x = rx.exec(win); if (x && x.index < at) { const d = iso(...f(x)); if (d) { best = d; at = x.index; } } }
    if (best) return best > today && best <= max ? best : "";
  }
  return "";
}

/* ---------- one search result → a record to publish, or null ---------- */
const hasPII = s => { const t = String(s || ""); const m = maskPII(t); return m !== t && (m.includes(MASK_EMAIL) || m.includes(MASK_PHONE)); };
export function officialHost(host) {
  const h = bareHost(host);
  if (!h || onHost(h, AGGREGATORS) || onHost(h, DIRECTORIES) || onHost(h, MARKETS_B2B)) return false;
  return onHost(h, PORTALS) || onHost(h, ENTITIES) || GOV_HOST.test(h);
}
/* official news agencies (national agencies and government media offices; *.gov hosts are official anyway) */
export const NEWS_AGENCIES = Object.freeze(["qna.org.qa", "gco.gov.qa", "wam.ae", "spa.gov.sa", "kuna.net.kw", "bna.bh", "omannews.gov.om",
  "mena.org.eg", "petra.gov.jo", "ina.iq", "aps.dz", "mapexpress.ma", "tap.info.tn", "xinhuanet.com", "aa.com.tr"]);
/* news aggregators, blog and free-site hosts, social media and encyclopedias: never a buyer's or a news item's own site */
const NOT_OWN = Object.freeze(["news.google.com", "google.com", "msn.com", "yahoo.com", "bing.com", "newsnow.co.uk", "flipboard.com", "ground.news", "allafrica.com", "newsbreak.com",
  "blogspot.com", "wordpress.com", "medium.com", "substack.com", "wixsite.com", "weebly.com", "tumblr.com", "github.io", "sites.google.com", "godaddysites.com", "webflow.io",
  "linkedin.com", "facebook.com", "instagram.com", "x.com", "twitter.com", "youtube.com", "tiktok.com", "wikipedia.org", "pinterest.com", "reddit.com", "quora.com"]);
export const notOwnSite = host => { const h = bareHost(host); return !h || onHost(h, NOT_OWN) || onHost(h, NEWS) || onHost(h, AGGREGATORS) || onHost(h, DIRECTORIES) || onHost(h, MARKETS_B2B); };
const OWN_HOME = /^\/?(?:|ar|en|ar-ae|en-ae|ar-sa|en-sa|home|index\.(?:html?|php|aspx?)|(?:ar|en)\/(?:home|about[^/]*|about-us|who-we-are|company|our-company|profile|overview))?\/?$|^\/?(?:about[^/]*|about-us|who-we-are|company|company-profile|our-company|profile|overview|من-نحن)\/?$/i;
const NEWSROOM = /^\/(?:(?:ar|en)(?:-[a-z]{2})?\/)?(?:news|newsroom|press|press-releases?|media|media-centre|media-center|media-room|latest-news|announcements?|المركز-الاعلامي|الأخبار|الاخبار|اخبار|أخبار)(?:\/|$)/i;
const COMPANY_RX = /(?:^| )(?:شركه|مصنع|مصانع|مجموعه|للصناعات|للصناعه|ذ م م|هيئه|مؤسسه|دائره|وزاره|بلديه|company|co|ltd|limited|inc|group|mill|mills|plant|factory|industries|llc|fze|fzco|fzc|corp|corporation|holding|holdings|gmbh|plc|manufacturing|authority|municipality|ministry|council|establishment)(?= |$)/u;
const PERSON_T = /(?:^|[\s(«"|:–—-])(?:(?:ال)?(?:مهندس[ةه]?|دكتور[ةه]?|أستاذ[ةه]?|استاذ[ةه]?)|السيد[ةه]?|م\.|د\.)\s*[\u0621-\u064a]{2,}|\b(?:mr|mrs|ms|miss|dr|eng|prof)\.?\s+[a-z]{2,}|\b(?:ceo|founder|co-founder|managing director|chairman|my profile|resume|cv|portfolio)\b|السيرة الذاتية|سيرتي|الرئيس التنفيذي|المؤسس/iu;
const GENERIC_SEG = /^(?:home|homepage|home page|welcome|about|about us|who we are|overview|company profile|official website|official site|the official website|الرئيسيه|الصفحه الرئيسيه|من نحن|نبذه عنا|عن الشركه|الموقع الرسمي|مرحبا بكم)$/;
/* the company's name from its own page's title: the segments between | – — : without the generic ones («Home», «من نحن») */
export function companyName(t) {
  const segs = plain(t, 200).split(/\s+[|–—:·•]\s+|\s+-\s+/).map(x => x.trim()).filter(x => x && !GENERIC_SEG.test(wnorm(x)));
  if (!segs.length) return "";
  const named = segs.find(x => COMPANY_RX.test(" " + wnorm(x) + " "));
  return (named || segs[0]).slice(0, 120);
}
/* a company's name as one key: normalised, without its legal form («ذ.م.م», "LLC", «شركة» …), for the "already in the directory" check */
const FORM_W = new Set(["شركه", "مصنع", "مجموعه", "ذ", "م", "ش", "و", "ال", "ذمم", "llc", "l", "c", "fze", "fzco", "fzc", "fz", "co", "ltd", "limited", "inc", "corp", "corporation", "company", "group", "the", "plc", "gmbh", "est", "establishment", "مؤسسه", "factory", "factories", "industries", "industry"]);
export const companyKey = s => wnorm(s).split(" ").filter(w => w && !FORM_W.has(w)).join(" ").slice(0, 120);
/* the age in days of a result's date ("YYYY-MM-DD…", "3 days ago", «منذ يومين»…); Infinity when it carries none */
export function ageOf(d, nowMs = Date.now()) {
  const s = String(d || "");
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(s); if (m) return (Date.parse(TODAY(nowMs)) - Date.parse(m[1])) / 864e5;
  if (/(?:^|\s)(?:today|yesterday|اليوم|امس|أمس)(?:\s|$)/i.test(s)) return /yesterday|امس|أمس/i.test(s) ? 1 : 0;
  if (/يومين/.test(s)) return 2;
  const r = /(\d+)\s*(minute|min|hour|hr|day|week|month|year|دقيق|ساع|يوم|أيام|ايام|اسبوع|أسبوع|شهر|سن)/i.exec(asciiDigits(s)); if (!r) return Infinity;
  const n = +r[1], u = r[2].toLowerCase();
  return /minute|min|hour|hr|دقيق|ساع/.test(u) ? 0 : /day|يوم|أيام|ايام/.test(u) ? n : /week|اسبوع|أسبوع/.test(u) ? n * 7 : /month|شهر/.test(u) ? n * 30 : n * 365;
}
const dayOf = (d, nowMs) => { const a = ageOf(d, nowMs); return Number.isFinite(a) && a >= 0 ? TODAY(Date.parse(TODAY(nowMs)) - Math.round(a) * 864e5 + 12 * 36e5) : ""; };

/* r = a cleanResults() row {title, raw_title, url, snippet, date}; c = classify(); o = {nowMs, market: {code, ar, en}, municipality, product, industries, by} */
export function publishable(r, c, o = {}) {
  if (!r || !c) return null;
  const nowMs = o.nowMs || Date.now();
  let u; try { u = new URL(String(r.url || "")); } catch (e) { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = bareHost(u.hostname);
  const text = [r.raw_title || r.title, r.snippet].join(" ");
  let type = c.type;
  if (type === "news" && c.official && isAward(" " + wnorm(text) + " ")) type = "award";
  const kind = WO_KINDS[type]; if (!kind) return null;
  if (c.aggregator || c.competitor) return null;
  if (personalLink(u) || urlPII(u) || hasPII(text) || hasPII(decodeURIComponentSafe(u.href))) return null;
  const mk = o.market || null, place = o.municipality ? o.municipality.ar : mk ? mk.ar : "", market = mk ? mk.code : "";
  if (kind === "buyers") {
    const pub = officialHost(host), path = decodeURIComponentSafe(u.pathname || "/");
    if (!pub && (notOwnSite(host) || !OWN_HOME.test(path))) return null; // its own domain's home / about page, or a public body's page
    if (PERSON_T.test(" " + plain(r.raw_title || r.title, 200) + " ")) return null; // never a person
    const name = companyName(r.raw_title || r.title);
    if (!name || Array.from(name.replace(/\s/g, "")).length < 3 || (!pub && !COMPANY_RX.test(" " + wnorm(name) + " ") && !hostNames(host, name))) return null;
    const url = canonUrl(u.origin + u.pathname); if (!url) return null;
    return { kind, title: name, tkey: companyKey(name) || wnorm(name).slice(0, 120), deadline: "", published: "", url, host, about: plain(r.snippet, 400), place, market,
      sector: plain(o.industries || o.product, 60), by: o.by || "maryam" };
  }
  if (kind === "news") {
    const off = officialHost(host) || onHost(host, NEWS_AGENCIES), path = decodeURIComponentSafe(u.pathname || "/");
    if (!off && (notOwnSite(host) || !NEWSROOM.test(path))) return null; // an official source, an official agency or the company's own newsroom
    const age = ageOf(r.date, nowMs);
    if (!(age >= 0 && age <= NEWS_DAYS)) return null; // no date, a future date or older than the news window: never published
    const title = plain(r.raw_title || r.title, 200).replace(/\s*[|–—]\s*[^|–—]{0,40}$/, "").trim();
    if (Array.from(title.replace(/\s/g, "")).length < 8) return null;
    const url = canonUrl(u.href); if (!url) return null;
    return { kind, title, tkey: wnorm(title).slice(0, 120), deadline: "", published: dayOf(r.date, nowMs), url, host, about: plain(r.snippet, 400), place, market,
      sector: plain(o.product, 60), by: o.by || "maryam" };
  }
  if (!officialHost(host)) return null; // a portal, a public body / development bank or a government host only
  const title = plain(r.raw_title || r.title, 200).replace(/\s*[|–—]\s*[^|–—]{0,40}$/, "").trim();
  if (Array.from(title.replace(/\s/g, "")).length < 8) return null;
  const deadline = deadlineOf(text, nowMs);
  if ((kind === "tenders" || kind === "rfqs") && !deadline) return null; // no future closing date written on the page: never published
  const url = canonUrl(u.href); if (!url) return null;
  return { kind, title, tkey: wnorm(title).slice(0, 120), deadline, published: /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || "")) ? r.date : "",
    url, host, about: plain(r.snippet, 400), place, market, sector: plain(o.product, 60), by: o.by || "maryam" };
}
function decodeURIComponentSafe(s) { try { return decodeURIComponent(s); } catch (e) { return String(s || ""); } }
/* the site's own name in the company's name ("municipalitiessteel.com" ↔ "Municipalities Steel"): a Latin word of 4+ letters of the name in the host's label */
function hostNames(host, name) {
  const label = bareHost(host).split(".")[0].replace(/[^a-z0-9]/g, "");
  return wnorm(name).split(" ").some(w => /^[a-z0-9]{4,}$/.test(w) && label.includes(w));
}

/* ---------- the store (D1 web_opps) ---------- */
const dbOf = env => (env && env.DB && typeof env.DB.prepare === "function" ? env.DB : null);
const noTable = e => /no such table|no such column/i.test(String((e && e.message) || e || ""));
let READ = { at: 0, rows: null, db: null };
export const forgetWebOpps = () => { READ = { at: 0, rows: null, db: null }; };

/* → {published: n, skipped: n} — never throws; nothing written without the table */
export async function publish(env, recs, { known = null, nowMs = Date.now() } = {}) {
  const db = dbOf(env), res = { published: 0, skipped: 0, ids: [], on: new Set() }; // on = the links that are on the platform now
  if (!db || !Array.isArray(recs) || !recs.length) return res;
  const day = TODAY(nowMs), at = new Date(nowMs).toISOString();
  try {
    let today = Number(await db.prepare("SELECT COUNT(*) AS n FROM web_opps WHERE created_day = ?").bind(day).first("n")) || 0;
    const seen = new Set();
    for (const x of recs.slice(0, PER_HUNT)) {
      if (!x) continue;
      if (seen.has(x.kind + "|" + x.tkey) || (known && known(x.kind, x.tkey, x.url))) { res.skipped++; res.on.add(x.url); continue; }
      seen.add(x.kind + "|" + x.tkey);
      if (today >= DAILY_CAP) { res.skipped++; continue; }
      const id = "w" + (await sha256(x.url)).slice(0, 14);
      if (await db.prepare("SELECT id FROM web_opps WHERE id = ? OR (kind = ? AND tkey = ?) LIMIT 1").bind(id, x.kind, x.tkey).first("id")) { res.skipped++; res.on.add(x.url); continue; }
      await db.prepare("INSERT OR IGNORE INTO web_opps (id, kind, tkey, title, place, market, sector, deadline, published, url, host, about, found_by, created_at, created_day) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, x.kind, x.tkey, x.title, x.place, x.market, x.sector, x.deadline, x.published, x.url, x.host, x.about, x.by, at, day).run();
      res.published++; res.ids.push(id); res.on.add(x.url); today++;
    }
    if (res.published) forgetWebOpps();
  } catch (e) { if (!noTable(e)) console.error("web-opps publish", (e && e.message) || e); }
  return res;
}

/* the rows still worth showing: tenders / RFQs while they are open (the closing date strictly after today: functions/_lib/open.js), projects 180 days, awards 120 days, news 30 days, buyers 365 days
   (cached a minute) */
export async function webOpps(env, nowMs = Date.now()) {
  const db = dbOf(env); if (!db) return [];
  if (READ.rows && READ.db === db && nowMs - READ.at < READ_TTL_MS) return READ.rows;
  const today = TODAY(nowMs), pj = TODAY(nowMs - PROJECT_DAYS * 864e5), aw = TODAY(nowMs - AWARD_DAYS * 864e5), nw = TODAY(nowMs - NEWS_SHOW_DAYS * 864e5), by = TODAY(nowMs - BUYER_DAYS * 864e5);
  let rows = [];
  try {
    rows = ((await db.prepare("SELECT id, kind, title, place, market, sector, deadline, published, url, host, about, created_day FROM web_opps WHERE hidden = 0 AND ((kind IN ('tenders','rfqs') AND deadline > ?) OR (kind = 'projects' AND created_day >= ?) OR (kind = 'awards' AND created_day >= ?) OR (kind = 'news' AND created_day >= ?) OR (kind = 'buyers' AND created_day >= ?)) ORDER BY created_at DESC LIMIT 400")
      .bind(today, pj, aw, nw, by).all()) || {}).results || [];
  } catch (e) { if (!noTable(e)) console.error("web-opps read", (e && e.message) || e); rows = []; }
  READ = { at: nowMs, rows, db };
  return rows;
}
/* the one rule of functions/_lib/open.js: a notice that closes today is closed */
export const statusOf = (deadline, nowMs = Date.now()) => openStatus(/^\d{4}-\d{2}-\d{2}$/.test(String(deadline || "")) ? deadline : "", nowMs);
/* a row found abroad: its market is a country other than Qatar, or Africa / Asia / Europe (the Gulf and Arab groups may hold Qatar
   rows: not marked). The page shows «دولية · <place>» for it (owner 2026-12-13 «بدل محلية اكتب دولية»; data/webopps.js) */
export const isIntl = r => { const m = String((r && r.market) || "").toLowerCase(); return !!m && m !== "qa" && m !== "local" && m !== "gulf" && m !== "gcc" && m !== "arab"; };
/* what a visitor may see of a row (the teaser): a buyer's teaser is its sector and place only (its name is a member's detail);
   a news item's is its title and date; a row abroad also carries intl: true */
export const teaser = (r, nowMs = Date.now()) => { const t = teaser0(r, nowMs); if (isIntl(r)) t.intl = true; return t; };
const teaser0 = (r, nowMs) => r.kind === "buyers"
  ? { id: r.id, kind: r.kind, title: "", place: r.place || "", sector: r.sector || "", deadline: "", added: r.created_day || "", status: "unknown" }
  : r.kind === "news"
    ? { id: r.id, kind: r.kind, title: r.title, place: r.place || "", sector: r.sector || "", deadline: "", date: r.published || r.created_day || "", added: r.created_day || "", status: "unknown" }
    : { id: r.id, kind: r.kind, title: r.title, place: r.place || "", sector: r.sector || "", deadline: r.deadline || "", added: r.created_day || "", status: statusOf(r.deadline, nowMs) };
/* a member's details of a row: the issuing site's name (a buyer: the company's name), the official link, the summary */
export const details = r => ({ entity: r.kind === "buyers" ? r.title || entityOf(r.host) : entityOf(r.host), url: r.url, about: r.about || "", published: r.published || "" });
export function entityOf(host) {
  const h = bareHost(host); return h || "";
}
/* the market group of a row for the plan rules (opps.js PLAN_MARKETS) */
const GULF = new Set(["sa", "kw", "ae", "om", "bh", "gulf", "gcc"]), ARAB = new Set(["eg", "jo", "iq", "ly", "sd", "ma", "dz", "tn", "lb", "sy", "ye", "arab"]);
const AFRICA = new Set(["ke", "ng", "et", "za", "tz", "gh", "africa"]), ASIA = new Set(["cn", "in", "pk", "tr", "bd", "id", "my", "asia"]), EUROPE = new Set(["de", "it", "fr", "es", "gb", "ru", "nl", "europe"]);
export function marketGroup(code) {
  const c = String(code || "").toLowerCase();
  return !c || c === "qa" ? "local" : GULF.has(c) ? "gulf" : ARAB.has(c) ? "arab" : AFRICA.has(c) ? "africa" : ASIA.has(c) ? "asia" : EUROPE.has(c) ? "europe" : "world";
}

/* the rows of one lookup section in the index's row shape (lookup.js), merged at request time */
export function asIndexRows(rows, section, nowMs = Date.now()) {
  const st = r => statusOf(r.deadline, nowMs);
  if (section === "news") return rows.filter(r => r.kind === "news").map(r => ({ id: r.id, title: r.title, about: r.about, date: r.published || r.created_day, cat: "", place: r.place, source: entityOf(r.host), url: "news.html", web: true }));
  if (section === "buyers") return rows.filter(r => r.kind === "buyers").map(r => ({ id: r.id, name: r.title, sector: r.sector, place: r.place, about: r.about, site: entityOf(r.host), url: "rfqs.html", web: true }));
  const page = section === "tenders" ? "tenders.html" : section === "rfqs" ? "rfqs.html" : "projects.html";
  return rows.filter(r => r.kind === section).map(r => section === "projects"
    ? { id: r.id, name: r.title, place: r.place, type: r.sector, owner: entityOf(r.host), materials: "", url: page, web: true }
    : { id: r.id, title: r.title, buyer: entityOf(r.host), sector: r.sector, place: r.place, municipality: r.place, country: r.market === "qa" ? "" : r.place, type: "",
        market: marketGroup(r.market) === "local" ? "qa" : marketGroup(r.market) === "gulf" ? "gcc" : marketGroup(r.market), deadline: r.deadline, status: st(r), about: r.about, qty: "", url: page, web: true });
}

/* ---------- HTTP: GET /api/opps/web — the public teaser list ---------- */
export async function handleWebList(request, env, nowMs = Date.now()) {
  const H = { "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" };
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(JSON.stringify({ error: "GET فقط / GET only", code: "method" }), { status: 405, headers: { ...H, "Cache-Control": "no-store" } });
  const url = new URL(request.url), k = String(url.searchParams.get("k") || "").split(",").filter(x => Object.values(WO_KINDS).includes(x));
  const rows = (await webOpps(env, nowMs)).filter(r => !k.length || k.includes(r.kind)).slice(0, 200);
  const body = { ok: true, today: TODAY(nowMs), items: rows.map(r => teaser(r, nowMs)), members_only: true, register: "register.html#basic" };
  return new Response(request.method === "HEAD" ? null : JSON.stringify(body), { status: 200, headers: { ...H, "Cache-Control": "public, max-age=120" } });
}
