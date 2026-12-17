# «التحديث اليومي» — the daily content update of madeinqatar.qa

Every day a scheduled Claude session adds the NEW real items of the last days to the site, then pushes to `main`
(`deploy-site` publishes it). Seven kinds of content and the retail offers (section «العروض / Offers») (procurement every day for the local, Gulf and international markets: section «Procurement»), plus the daily market closes (section «Market prices» below):

| Kind | File the merge script writes | Shown on |
|---|---|---|
| Industry news | `data/real.js` → `REAL.news` | `/news/`, home page, Maryam / Jassim search |
| Procurement news (contract awards) | `data/real.js` → `REAL.awards` (and news items with category «مشتريات») | `/winners/`, `/news/` |
| Project news (new projects with their latest news) | `data/projects.js` → `MIG.PROJECTS_REAL` | `/projects/`, `/project-news/` |
| Exhibitions & events in Qatar | `data/real.js` → `REAL.events` | `/events/`, `/event.html#evN` |
| Videos | `data/videos.js` → `MIGVIDS` (+ `img/yt/<id>.jpg`) | `/videos/` |
| Tenders & RFQs open now (this country) | `data/real.js` → `REAL.tenders` | `/tenders/`, `/rfqs/`, home «المرصد الصناعي» (tenders by municipality, open opportunities by sector), Maryam / Jassim search |
| International tenders (GCC, Arab, Africa, Asia, Europe) | `data/real.js` → `REAL.tenders_intl` | `/tenders/` (markets), home counters |

## The rules (owner's decisions — never break them)
1. **Only real, verified items.** Open every article / page yourself (curl or WebFetch) and take the date and every number from
   it. Never invent, never "sample", never guess a date. Can't verify → drop it.
2. Every item keeps its **source URL**. Never a phone number or a personal e-mail in any text.
   For a TENDER or a CONTRACT AWARD (not an RFQ) the merge script locks that source (owner 2026-12-17 «شيل المصادر من الملفات»): it goes
   into `data/sources-vault.jsonl`, readable only with the owner's private key, and `data/real.js` keeps only `source_key` (a hash used to
   drop duplicates). Give the sources in the input files as always; never copy a tender's or award's source into any other file, text or
   commit message. RFQs keep their source in `data/real.js` as before. `deploy/check.py` refuses a tender / award source left readable.
3. **No duplicates**: the merge script drops a URL or title already in the data; also do not add a second article about a story
   already covered (read the latest items first).
4. Arabic is Modern Standard Arabic; every Arabic text gets a faithful English twin (`*_en` fields). The script writes the English
   into `data/i18n-en.js` (numbers become `{n}`).
5. Nothing political or unrelated to industry, trade, energy, construction, procurement and the industrial economy of Qatar.
6. Never touch anything else (legal text, plan prices, plans, Maryam / Jassim, the site code).

## Steps
1. `cd` to the repository root (`kw0106144-tech/madeinqatargate`), `git pull --ff-only origin main`.
2. Read what is there: the newest 30 `REAL.news`, the newest 15 `REAL.awards`, all `MIG.PROJECTS_REAL` names, all `REAL.events`
   (name_en + start_date), all `MIGVIDS` ids. Note today's Qatar date.
3. Research (WebSearch + open each page). Targets per day — fewer is fine, **zero is fine** when nothing new is real:
   - **news** (up to 15): Qatar manufacturing, industrial investment, the Ministry of Commerce and Industry, Qatar Development Bank /
     Tasdeer, Manateq and the free zones, exports and non-oil trade, the energy industry, construction materials, food manufacturing;
     published in the last 3 days. Sources: the Qatar News Agency (qna.org.qa, it opened from the build machine on 2026-11-28), the
     Government Communications Office (gco.gov.qa), the ministries' and companies' own news pages, Al Raya, Al Sharq, The Peninsula,
     Gulf Times, zawya.com. Procurement / tender news can use category «مشتريات».
   - **procurement, every day** (tenders, RFQs and procurement requests, contract awards, procurement and project news — local,
     Gulf and international): section «Procurement» below, with its sources, targets and fields.
   - **projects** (up to 6): newly announced or newly awarded Qatar projects (construction, infrastructure, industrial, energy,
     health, education, hospitality), last 7 days, each with one news line.
   - **events** (up to 5): Qatar industrial exhibitions / conferences whose next edition's dates are now published on the official
     site or venue calendar (the Doha Exhibition and Convention Center decc.qa, Qatar National Convention Centre qncc.qa, Qatar Chamber). Start date after today.
   - **videos** (up to 8): YouTube videos from official / reputable channels about Qatar industry, last 14 days. Verify each with
     `curl -s "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<ID>&format=json"` (must be 200), title and
     channel from oEmbed, upload date from the watch page.
4. Write the verified items as JSON arrays in a NEW scratch directory (outside the repo), file names and fields exactly:
   - `new-news.json`: `title_ar, summary_ar, title_en, summary_en, source_name (Arabic outlet name as in the data, e.g.
     «وكالة الأنباء القطرية (قنا)», «الراية», «الشرق», «ذا بينينسولا», «جلف تايمز», «زاوية»), source_name_en (the outlet's own English name, e.g. «The Peninsula», «Gulf Times»: the English pages
     show it; give it for every item), date (YYYY-MM-DD), category_ar
     (استثمار|صناعة|صادرات|طاقة|معارض|شؤون حكومية|تقنية|اقتصاد|مشتريات|مشروعات), region_code (DOH RAY WAK KHO SHA USL DAA SHH or ""), url,
     image_source_url`
   - `new-awards.json`, `new-tenders.json`, `new-tenders-intl.json`: section «Procurement» below.
   - `new-projects.json`: `name_ar, name_en, region_code, city, city_en, sector_ar (سكني|تجاري|بنية تحتية|صناعي|صحي|تعليمي|ضيافة
     وسياحة|طاقة ومرافق — use the values of MIG.SECTORS in data/projects.js), stage (0 التخطيط … 6, as MIG.STAGES), value_aed_million (millions of QAR; the key keeps the template's name)
     (number or null), owner_ar/en, contractor_ar/en, consultant_ar/en ("" when not published), start, end, update_date,
     update_ar, update_en, source_url`
   - `new-events.json`: `id (kebab-slug-year), name_ar, name_en, start_date, end_date, city, city_en, region_code, venue, venue_en,
     organizer, sector_ar, sector_en, url, about_ar, about_en, agenda_ar[], agenda_en[], source_url, image_source_url`
   - `new-videos.json`: `id, title_original, title_ar, title_en, channel, date, duration (MM:SS), category_ar (تقارير اقتصادية|مؤتمرات
     وفعاليات|مصانع وجولات|تقنية وصناعة متقدمة|استثمار وتصدير|لقاءات صناعية), municipality` — these six categories are always accepted (also while
     `data/videos.js` is empty); the script saves each new video's picture as `img/yt/<id>.jpg` (it creates the folder) and drops a
     video whose picture does not download
5. `python3 -I tools/daily_media/merge.py . <scratch dir>` — it prints what it added and what it dropped (and why).
6. Checks (all must pass): `node --check data/real.js data/projects.js data/videos.js data/i18n-en.js`;
   `node --test functions/_tests/*.test.mjs`; `bash deploy/build.sh <new empty dir>` ends with `check: OK`.
7. Nothing added → stop, commit nothing. Otherwise `git add data img/yt && git commit` with a message like
   «Daily update: N news, N awards, N projects, N events, N videos, N tenders, N RFQs» (section «Procurement») and
   `git push origin main`.
8. Wait for the `deploy-site` run of that commit to succeed (`gh api "repos/kw0106144-tech/madeinqatargate/actions/runs?head_sha=<sha>"`).
   Then open https://madeinqatar.qa/news/ and the same with `?lang=en` (Playwright): the newest item is there and the English
   page shows no Arabic line except the «العربية» button. If an English line shows Arabic, add its pair to `data/i18n-en.js`
   (load / dump the JSON after `window.I18N_EN=`) and push again.
9. Final report: what was added (counts + titles) and what was dropped.

## Procurement (every day — owner decision 2026-11-28)
Every daily update covers, every day: **government tenders, semi-government tenders, requests for quotations (RFQs) and
procurement requests (public and private), contract awards (public and private), procurement news and project news**, each for
three markets: **local** (Qatar, the eight municipalities), **Gulf** (Saudi Arabia, Kuwait, Qatar, Oman, Bahrain) and **international** (Africa, Asia, Europe — an Arab country goes to its
continent: Egypt / Morocco → `africa`, Jordan / Iraq → `asia`). Market prices, industry news, videos and events stay as above.

| Category | Local | Gulf | International | Input file → data |
|---|---|---|---|---|
| Government tenders (`kind` gov, `category` tender) | up to 20 | up to 6 | up to 6 | local: `new-tenders.json` → `REAL.tenders`; Gulf / intl: `new-tenders-intl.json` → `REAL.tenders_intl` |
| Semi-government tenders (`kind` semi-gov: state-owned / government-linked companies) | up to 10 | up to 4 | up to 4 | same files |
| RFQs and procurement requests (`category` rfq; `kind` gov / semi-gov / private) | up to 15 | up to 5 | up to 5 | same files |
| Contract awards, public and private (`kind`) | up to 8 | up to 4 | up to 4 | `new-awards.json` (`market`) → `REAL.awards` |
| Procurement news and requests (public and private) | up to 5 | up to 3 | up to 3 | `new-news.json`, `category_ar` «مشتريات» (+ `market`, `country_*` abroad) → `REAL.news` |
| Project news | up to 6 (`new-projects.json` → `MIG.PROJECTS_REAL`) | up to 3 | up to 3 | Gulf / intl: `new-news.json`, `category_ar` «مشروعات», `market`, `country_*` |

The targets are ceilings: **up to N new verified items per day, never pad**. Zero is a correct answer for a category on a day when
nothing new and real was published. An item counts only when its own page was **opened that day** and every field below was read
on it (no item from a search snippet, a mirror alone, memory or an older list). A mirror or aggregator may only lead you to the
notice: open the official notice and take the reference number and the dates from it.

**Sources, local (Qatar, the eight municipalities)**
- Government: Monaqasat, the government tenders and auctions platform of the Ministry of Finance (monaqasat.mof.gov.qa: tenders,
  auctions and their award results), Ashghal (Public Works Authority) tenders, the Ministry of Municipality, Hamad Medical Corporation
  and the ministries' own tender pages.
- Semi-government: QatarEnergy (supplier registration and tenders), Kahramaa, Qatar Development Bank, Manateq, the Qatar Free Zones
  Authority, Mwani Qatar, Qatar Airways / Hamad International Airport, and the QatarEnergy affiliates (QAFCO, QAPCO, Qatar Steel …).
- Private (`kind` private): RFQs / EOIs that developers, contractors and manufacturers publish on their own procurement pages.
- Procurement news: the Qatar News Agency (QNA, qna.org.qa), the Government Communications Office (gco.gov.qa), the outlets of «news»
  above. Never an item from a search snippet: open the notice itself.
- Sources that worked from the build machine on 2026-11-28 (the first load: 20 Ashghal tenders, 2 awards, 9 projects, 1 procurement news):
  - **Ashghal e-Tendering list** `https://www.ashghal.gov.qa/en/Tenders/pages/erPTenders.aspx` and its Arabic twin
    `https://www.ashghal.gov.qa/ar/Tenders/pages/erPTenders.aspx`: one table row per notice (reference `PWA/STC|GTC/N/YYYY`, title,
    publish date, closing date, `ERPTenderDetailes.aspx?TenderID=…` link). The Arabic page gives the official Arabic title. The host
    drops connections now and then: retry with `curl --http1.1 -m 90` a few times. The detail pages often fail; the list is enough
    (`source_url` = the list, `detail_url` = the row's link). Works and supply only; skip pure consultancy / supervision / cleaning /
    insurance / events (the platform serves factories and suppliers).
  - **Ashghal news** (`/en/MediaHub/News/Pages/…`) for award and tender announcements; **The Peninsula** (thepeninsulaqatar.com) and
    **Gulf Times** (gulf-times.com) articles for QatarEnergy and Kahramaa awards with the winners' names; QNA (qna.org.qa) opens too.
  - Ooredoo `https://www.ooredoo.qa/web/en/e-procurement/tenders-auctions/` and Nakilat `https://www.nakilat.com/tenders/` open, but
    their lists are filled by script / newspaper adverts (nothing to read on 2026-11-28).
- Did NOT open from the build machine on 2026-11-28 (connection reset or 403): Monaqasat (monaqasat.mof.gov.qa), QatarEnergy
  (qatarenergy.qa, its Tawteen pages), Kahramaa (km.qa), Qatar Airways, QDB (qdb.qa, its exporters directory), MOCI's manufacturers guide
  (industrialnationalproduct.moci.gov.qa), Qatar University, Qatar Rail, QAFCO tenders, Mwani, UDC, Qatar Museums, web.archive.org.
  The MEED pages (guest.meed.com) open but the articles are behind the paywall: use them only to find the official announcement.

**Sources, Gulf** (official portals of the other GCC states; their national oil, power and water companies)
- Saudi Arabia — Etimad (tenders.etimad.sa, also its award results «نتائج الترسية»), Saudi Aramco, SABIC, Ma'aden, NEOM, SEC, NWC
- Kuwait — the Central Agency for Public Tenders (capt.gov.kw) and its notices in the official gazette Kuwait Al-Youm, KNPC / KOC / KIPIC tenders
- United Arab Emirates — the federal Digital Procurement Platform (procurement.gov.ae), Abu Dhabi ADGPG, Dubai eSupply, ADNOC, DEWA
- Oman — the Tender Board / Esnad (etendering.tenderboard.gov.om), OQ, Nama, Oman LNG
- Bahrain — the Tender Board (tenderboard.gov.bh), Bapco Energies, EWA, Alba

**Sources, international**: World Bank procurement notices (projects.worldbank.org → «Procurement notices», Invitation for Bids /
Request for Bids / Request for Quotations; awards: «Contract award» notices), African Development Bank (afdb.org → «Project-related
procurement» and «Corporate procurement»), UNGM (ungm.org/Public/Notice: UN agencies' tenders and RFQs), UNDP (procurement-notices.undp.org),
UNICEF Supply Division, UNOPS (esourcing.unops.org), EU TED (ted.europa.eu: contract notices and contract award notices; goods of
industrial sectors), Islamic Development Bank (isdb.org project procurement), EBRD (ecepp.ebrd.com), Asian Development Bank (adb.org
tenders / CSRN). Goods, equipment, materials, supply & installation and works that factories and suppliers can bid on; skip pure
consultancy, staffing, cleaning and catering.

**Awards**: the result pages of the same portals (Monaqasat award results, QatarEnergy / Ashghal / Kahramaa announcements; World Bank «Contract award», TED «Contract award notice»), the
awarding entity's or the winner's own announcement, and reputable business press (MEED, Zawya Projects, QNA and the national news agencies).
An award names its winner and its awarding entity; the value only when the source publishes it (`value_million` + `currency`).

**Fields** (the merge script refuses an item without its required fields, with a reason):
- `new-tenders.json` (local) and `new-tenders-intl.json` (Gulf, international), one object per notice: `ref` (the notice number),
  `category` (tender|rfq), `kind` (gov|semi-gov|private), `title_ar`, `title_en`, `title_original` (as published), `entity_ar`,
  `entity_en`, `region_code` (DOH RAY WAK KHO SHA USL DAA SHH, or null for a country-wide notice), `city`, `city_en`, `sector_ar`, `sector_en`, `publish_date`, `closing_date` (YYYY-MM-DD, from the notice), `publish_date` may be "" ONLY for a notice of an
  official dashboard whose public list shows no publish date (`UNDATED_HOSTS` in merge.py, the same in every platform: today the Oman
  Tender Board's eTendering public dashboard `etendering.tenderboard.gov.om`, whose «المناقصات المطروحة» list gives the closing date
  but no publish date), with `source_url` on that dashboard and its closing date read there and in the future: it is stored as null and
  the pages show no publish date. Never guess or copy a publish date,
  `procurement_type` (as published, e.g. «Open tender», «RFQ», «مناقصة عامة»; required for an RFQ), `estimated_value` + `currency`
  (ISO code, only when published — never a guess), `source_url` (https: the official notice or its portal page), `detail_url` (https,
  the notice itself, when it has its own address), `via` (where you found it). Gulf / intl also: `market` (gulf|africa|asia|europe),
  `country_ar`, `country_en`, `source_name` (e.g. «World Bank – Procurement Notices»).
- `new-awards.json`: `market` (local|gulf|africa|asia|europe), `kind` (gov|semi-gov|private: who awarded), `ref` (the tender /
  contract number when published, else ""), `title_ar`, `title_en`, `winner_ar`, `winner_en`, `awarding_entity_ar`,
  `awarding_entity_en`, `sector_ar`, `sector_en`, `region_code` (local: DOH RAY WAK KHO SHA USL DAA SHH) — `""` for a nation-wide award (no municipality / governorate named; the pages show the
  country) — or `country_ar` + `country_en` (Gulf / intl), `city`,
  `city_en`, `date` (the day the award was published), `value_million` + `currency` (when published), `source_url` (https).
- Procurement and project news abroad: `new-news.json` as above, plus `market` and `country_ar` / `country_en`.

**What the script refuses** (and prints with its reason): a missing required field; a source that is not https; a publish date in
the future, or a missing one (except the dashboards of `UNDATED_HOSTS` above); a tender / RFQ whose closing date is today or earlier (the pages count it as closed) or before its publish date; a
duplicate (same reference number + entity, same title + entity, same notice / source page — also against everything already in the
data); an e-mail address, a phone number, or a person's name / contact line («المهندس …», «للتواصل», «Mr …», «contact person») in any
text; a Gulf item from a non-GCC country or an international item from a GCC country; an unknown market, kind or category; a
`status` field. **The status is never stored as text**: the pages derive open / closing soon / closed from `closing_date` every day.

Commit message: «Daily update: N news, N awards (local / Gulf / intl), N projects, N events, N videos, N tenders, N RFQs (local /
Gulf / intl), N market closes»; the merge script prints these counts (`tenders`, `rfqs`, `awards`, `local`, `gulf`, `intl`).

**Counts on the pages**: never type a number. Every count a page shows (home «المرصد الصناعي», the directory, products, tenders,
RFQs, awards, projects, news) is computed from the data at build time (`site.py` `COUNTS` → `{{N_…}}`; `deploy/check.py` «counts»); the build refuses a number in front of one of those
words that is not computed (or an approved figure on the check's allow-list; none for Qatar today) and the same words with two different numbers
on two pages.

## Project contacts (owner's review 2026-12-05: «الأرقام الرسمية لكل مشروع وشركة»)
`data/projects.js` PROJECTS_REAL column 17 = the official contacts of the project's owner / contractor / consultant, MEMBERS ONLY
(`tools/opps_split.mjs` LOCK.pr: the public file carries `[]`; the project page shows them to a member whose plan opens the projects):
`[{"role": "owner", "name_ar", "name_en", "tel", "tel_label_ar", "email", "website", "sources": [the entity's own contact page], "checked": "YYYY-MM-DD"}]`.
Only what the entity's OWN website prints on its contact page: a switchboard / landline (+974 4…), a toll-free (800…) or an official
3-digit service number (Ashghal 188), a generic mailbox on the site's own domain (info@, customerservice@ …). Never a mobile, a WhatsApp
number, a person's name or address. `deploy/check.py` check_project_contacts refuses anything else. A new project row gets `[]` when its
contacts were not verified. 2026-12-05: Ashghal (https://www.ashghal.gov.qa/en/Pages/ContactUs.aspx: Contact Center 188,
customerservice@ashghal.gov.qa) on r003–r013; QatarEnergy (contact pages 404), Kahramaa (km.qa answers a WAF page; its home page shows
only the WhatsApp service number 30303991, a mobile-type number: not allowed) and Taameer (no connection) not verified.

### Semi-government issuers (owner's review 2026-12-05) — what each official page gave
`kind: "semi-gov"` (shown «جهة شبه حكومية» / "Semi-government entity"; the member report has its own section). Only the entity's own
tenders / suppliers page or Monaqasat, open items with a closing date and the source URL. 2026-12-05: QAFCO https://www.qafco.qa (suppliers
page, PDF notices: 2 added); QAPCO (image tables, only a design service open); QatarEnergy (SAP Ariba, sign-in); Kahramaa, Mwani, Ooredoo,
Nakilat, Woqod, Qatar Rail (lists filled by a script, unread); Qatar Steel (page empty); Qatar Foundation / QSTP (qf.org.qa/tenders → Oracle
sourcing, needs JavaScript); Supreme Committee (sc.qa/en/tenders: empty shell); Ministry of Transport (says its tenders are on Monaqasat);
Monaqasat / tender.www.gov.qa, Qatar Airways, Hamad Port, HMC, QCB, PSA, MEHE, MoJ, MoL, MCS (no connection); QDB, GCO, MoF (403); MoPH, MoI,
Kahramaa (a short WAF page); Awqaf (script shell); no public tenders page: Hassad, Manateq, QIA, QFC, QFZ, IPA Qatar, QNA, QMC, Aspire Zone,
MoCI, MoFA, Visit Qatar, QLC, Silatech, Qatar Chamber (an e-tender submission form only).

## Market prices (every day): `REAL.market` → home ticker and `/bourse/`
Owner decision 2026-11-28: the prices on the site are REAL closes, refreshed every day; the browser never moves a price and never
shows a typed fallback (no `REAL.market` closes → the ticker is hidden; `/bourse/` lists the names without a price). Exchange:
**Qatar Stock Exchange (QSE, qe.com.qa)** — the QE Index (GNRI) and the industrial stocks IQCD, MPHC, QAMC, QNCD, QIMD, BLDN, WDAM (`REAL.market` in `data/real.js`; the English pages show each row's `name_en`).
The rows were added on 2026-11-28 with `new-market.json` (step 6), closes of 2026-11-26 (the last session). qe.com.qa did not
open from the build machine on 2026-11-28 (connection refused), so each row's page is its TradingView QSE symbol page with its quote
feed, checked against Yahoo Finance (`<symbol>.QA`, the row's `cross_check_url`; the index has none). QEWS (in `bourse.part.py`) was
left out: its quote page names it «Nebras Energy» and its Arabic name could not be checked on the exchange's own page; add it with
step 6 once qe.com.qa opens.
1. List the rows: `symbol`, `exchange`, `as_of_date`, `source_url`, `cross_check_url` of every `REAL.market` row in `data/real.js`.
2. Open each row's source page TODAY: the TradingView symbol page `https://www.tradingview.com/symbols/QSE-<symbol>/`, or
   the exchange's official page (qe.com.qa) when it opens. Careful: the page's server-rendered `daily_bar` can be a day old
   while its «change» is already today's; read the page's own quote feed for the same symbol,
   `https://scanner.tradingview.com/symbol?symbol=QSE:<symbol>&fields=close,change,time&no_404=true` (`close`, `change` = the
   day's %, `time` = the date of that daily bar), and check it against the row's `cross_check_url` when it has one (Yahoo chart
   `…/v8/finance/chart/<symbol>.QA`: `close`, the day's change, the date).
   A stock that did not trade keeps the date of its last trade (that is the date you write).
3. Write `market.json` in the scratch directory: `[{"symbol", "close", "change_pct", "as_of_date" (YYYY-MM-DD of that close),
   "source_url" (https, the page you read)}]`; pass the row's `cross_check_url` again only when it agreed today (otherwise the
   script clears it).
4. Rules: only numbers read on a page opened today. A page that does not open, does not show the number, disagrees with its
   cross-check, or shows a date older than the stored one → leave that symbol out (it stays as it is, with its own date): never
   estimate, never copy another day. On Fridays, Saturdays and holidays there is no new close: the date simply stays the last
   trading day (re-running is harmless).
5. `python3 -I tools/daily_media/merge.py . <scratch dir>` (with or without `new-*.json`). `market.json` updates only `close`,
   `change_pct`, `as_of_date`, `source_url` (and `cross_check_url`) of rows that exist, keeps the names, and refuses an unknown symbol,
   a close that is not a positive number, a change outside −30…30 %, a date in the future or older than the stored one, a non-https
   source. It prints and writes `<scratch dir>/market-report.txt` (OK / NEW / DROP / SAME per symbol).
6. A NEW row (a stock or an index of QSE that `REAL.market` does not have yet, e.g. a newly listed industrial company): add it with
   `new-market.json` in the same scratch directory, `[{"symbol", "type" ("stock"|"index"), "name_ar", "name_en" (the company's name as
   the exchange lists it), "sector_ar", "sector_en" (one of the sectors of `bourse.part.py`, e.g. «مواد البناء» / Building materials;
   "" for an index), "exchange": "QSE", "currency" (a stock: "QAR", the quote currency of its page; an index: null), "close",
   "change_pct", "as_of_date", "source_url", "cross_check_url"}]`, every number read on the symbol's own page TODAY exactly as in
   step 2. The script refuses a symbol that exists (its close goes into `market.json`), another exchange, a missing Arabic or English
   name, another currency, a close older than 14 days and everything step 5 refuses. Never add a row whose page does not open, and
   never remove one (a delisted company: tell the owner).
7. Commit `data/real.js` with the rest of the daily update («Daily update: … N market closes (as of YYYY-MM-DD)»); the checks of
   step 6 above apply. After the deploy, look at the home ticker and `/bourse/` (and `?lang=en`): the date shown is the new one.

## العروض / Offers (every day — the owner's review of 2026-12-05: «آخر عروض التجزئة: احذف المنتهي وأضف الحالي الموثّق»)
The retail offers of the stores (`data/offers.js` → `/offers.html`, `/offer.html#id`, `/outlets.html`, home «آخر العروض») go stale within
days: a leaflet runs one or two weeks, and an online price changes without notice. Every daily update therefore (1) re-checks every
offer the data still holds, (2) adds the stores' new offers, and (3) lets the script remove what has ended. **Never invent or
estimate a price, a «was» price, a discount or a date; never keep an offer you could not open today.** Prices are in QAR (the keys keep
the template's names `price_aed` / `old_price_aed`).

**Sources — the retailers' OWN pages only.** A leaflet aggregator, a deals site, a marketplace or social media may lead you to an
offer, but the price, the dates and `source_url` come from the retailer's own page, opened today. The stores the data cites (each is an
entry of `OFFER_STORES` in `merge.py`, with its own domain):

| Store (`store_en`) | The retailer's own site | Where its offers are |
|---|---|---|
| Danube Home Qatar (دانوب هوم قطر) — furniture, outdoor, home appliances, bath | `danubehome.com` (`/qa/en/…` only) | the product pages of its Qatar online store (`/qa/en/p/<url_key>`): the JSON-LD price, and in the page data the product's `selectedPrice` (the offer price) with its `offerPeriod` (`startDate` / `endDate`, UTC: write them as Qatar dates) and `defaultPrice` (the «was» price). The home page `/qa/en` lists the discounted products (`defaultPrice` above `selectedPrice`) |

Sites that did not serve their offers to a reader on 2026-12-05: LuLu (403), Home Centre (403), Virgin Megastore (403), Jumbo, Sharaf DG,
Ansar Gallery, Family Food Centre, Blueberry, Emax, Al Anees, Life Pharmacy (no connection); Al Meera, Carrefour Qatar, Monoprix, Megamart and
Safari answer with a script shell whose prices are not in the page; IKEA Qatar's product pages have no price in the page. Try them again another day; a retailer is
added by adding its entry to `OFFER_STORES` — `store_en: (store_ar, (its own domain,), its site)` — after opening its official site, in the
same commit. When a store's branches could not be read, an online-store price is placed as `cities_ar` `["المتجر الإلكتروني"]` (+ `cities_en`
`["Online store"]`) with `region_codes` `[]` — never a guessed municipality.

**What to collect** — offers on every kind of product (food and groceries, detergents, electronics, home appliances, furniture and home,
tools / DIY / building materials, garden and outdoor, fashion, pharmacy, beauty and baby), the Qatar-made ones first (`made_in_qatar`
true only when the page or the label states the origin), up to 15 new offers a day; fewer is fine, **zero is fine**. For each offer, read on
the page itself: the product as the store names it (`product_en`) and its faithful Arabic name (`product_ar`), the brand, the size / pack
(`size_unit`); the price now (`price_aed`) and, only when the page shows it, the price before (`old_price_aed`; the script computes the
discount); `valid_from` / `valid_to` exactly as the page publishes them (YYYY-MM-DD), `valid_to` `null` ONLY when the page publishes no end
date (such an offer stays only while it is re-checked: 7 days, `OFFER_FRESH_DAYS`); where it is valid (`cities_ar` + `cities_en`,
`region_codes` DOH RAY WAK KHO SHA USL DAA SHH, `branch_example`); `source_url` (https, the retailer's own page of THIS offer) and
`source_checked` (today); the product's picture, saved by you as `img/offers/<id>.jpg` (from the retailer's own page, about 400 px).

**Re-check (every day, before adding)**: list the offers of `data/offers.js` (`id`, `store_en`, `source_url`, `valid_to`, `source_checked`).
Open each `source_url`. Still offered → put it in `new-offers.json` again with today's `source_checked` (same `id`): the script updates the
row instead of adding one. Page gone or the product back at its normal price → write its `id` in `ended-offers.json` (a JSON array of ids)
and the script removes it in this run; a page that does not open → leave it out (it ends by its `valid_to`, or 7 days after its last check).

**`new-offers.json`** — one object per offer: `id` (lower-case slug `store-product-size`), `product_ar`, `product_en`, `brand`,
`made_in_qatar` (true|false), `category_ar` + `category_en` (the categories of the data: «أثاث», «أثاث خارجي وحدائق», «أجهزة منزلية»,
«مواد بناء وتشطيب», «إلكترونيات», «منظفات», «ألبان وأجبان» …), `size_unit` (+ `size_unit_en`), `price_aed`, `old_price_aed` (or null),
`store_en` (exactly as in `OFFER_STORES`), `cities_ar` (+ `cities_en`), `region_codes`, `branch_example` (+ `branch_example_en`), `lat` /
`lon` (optional), `valid_from` (or null), `valid_to` (or null), `source_url`, `source_checked`, `note` (what the page says: the offer period,
«origin not stated» …).

**What the script does** (`python3 -I tools/daily_media/merge.py . <scratch dir>`, with or without `new-offers.json`): refuses, with its
reason, a missing field; a store that is not in `OFFER_STORES`; a `source_url` that is not https or not on that retailer's own domain; a price
that is not a positive number; a «was» price not above the price; a typed `discount_pct`; a `valid_to` before today, a `valid_from` after
today or after `valid_to`; a `source_checked` that is not today (yesterday is accepted) or in the future; an e-mail, a phone number or a
person's name in a text; the same offer twice in the input. The same `id`, or the same store + product + size, is a re-check of the row
(`offers_refreshed`). **On every run** it removes every offer whose `valid_to` is before today, every offer without an end date whose
`source_checked` is more than 7 days old, and the ids of `ended-offers.json`, each with its picture (`DROP offer-ended <id> <why>`); keeps
the stores in `MIGOUTLETS`; and prints `offers` (new), `offers_refreshed`, `offers_pruned` in its summary line. The pages never show an
ended offer even when a day is missed: `MIGOFFOK` (site.py) applies the same date rules in the browser.

After the deploy: open `/offers.html` and `/outlets.html` (and `?lang=en`): the new offers are there with their dates, and no ended offer.

## The factory directory (data/factories.js MIGFAC) — sources that worked (2026-11-28, 325 researched rows)
Not part of the daily update; recorded here so a later research run can reuse them. Every row keeps its source URL and the label
«بيانات من مصادر عامة – غير مسجّل في المنصة»; contacts only as the company's own site publishes them (switchboard 4…, generic mailbox).
- Gulfood exhibitor pages, country filter Qatar: POST `https://exhibitors.gulfood.com/gulfood-2026/Exhibitors/ajaxPaginationData/0` with
  `event_id` and `event_slug` from the list page and `selectedCountries=Qatar` (15 Qatari food factories in 2026, each page with its profile
  and website).
- Qatar Industrial Manufacturing Company: `https://www.qimc.com.qa/subsidiaries/` and `/associated-company/` (products, plant location, start year).
- Group pages: Al Malki Holding (almalkiholding.com), Seashore Group (seashoregroup.com.qa), Dar Al Sharq (daralsharq.net).
- News of factory openings: The Peninsula, Gulf Times, Qatar Tribune (search «factory inaugurated New Industrial Area»).
- Qatar Online Directory company pages `https://www.qataronlinedirectory.com/companies/<slug>` found through its category pages
  (`/categories/<slug>?page=N`, 10 per page): name and listed product categories only (no description): such rows say so
  («listed in the Qatar Online Directory for …»). Its phone numbers are the directory's, never copied.
- Reachable but useless for names: GOIC's Gulf Industrial Platform (reports only), data.gov.qa (counts only), Qatar Free Zones' featured
  investors (logos only). Blocked: QDB, MOCI guides, Tawteen, D&B (challenge page), Kompass, Yellow Pages Qatar, Qatar Living.
