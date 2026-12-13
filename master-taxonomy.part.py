# master-taxonomy.html (ported from madeinuaegate 98cc687): the Made in master taxonomy v0.3 (owner 2026-12-12, Command 4). Approved for staging (21:18 Cairo) and, with
# khaled's «كده نفذ وارفع كل حاجه علي المواقع حية» (23:39 Cairo), for the live platform. data/master-taxonomy.js reads /api/taxonomy/*
# (functions/_lib/master-taxonomy.js) and words itself by stats.env. noindex; linked from the site menu.
PAGES['master-taxonomy'] = ('التصنيف الموحد لمنصات Made in', '', COMMON_CSS + '''
.tx { padding-block: 22px 70px; display: flex; flex-direction: column; gap: 14px; }
.tx-top { background: linear-gradient(135deg, #005A2B, #00843D); color: #fff; border-radius: 18px; padding: 16px 18px; }
.tx-top h1 { margin: 0 0 4px; font-size: 1.3rem; } .tx-top p { margin: 0; opacity: .92; font-size: .9rem; }
.tx-warn { background: #FFF4DB; color: #7A4B00; border-radius: 12px; padding: 10px 12px; font-size: .88rem; font-weight: 700; }
.tx-ts { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; }
.tx-t { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 10px 12px; } .tx-t b { display: block; font-size: 1.3rem; color: #00843D; } .tx-t span { color: var(--muted); font-size: .82rem; }
.tx-tabs { display: flex; gap: 6px; flex-wrap: wrap; } .tx-tabs button { font: inherit; border: 1px solid var(--line); background: var(--surface); color: var(--fg); border-radius: 99px; padding: 6px 14px; cursor: pointer; }
.tx-tabs button[aria-selected="true"] { background: #00843D; color: #fff; border-color: #00843D; }
.tx-bar { display: flex; gap: 8px; flex-wrap: wrap; } .tx-bar input, .tx-bar select { font: inherit; border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; background: var(--surface); color: var(--fg); flex: 1 1 160px; }
.tx-n { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; display: flex; flex-direction: column; gap: 6px; }
.tx-n h3 { margin: 0; font-size: 1rem; } .tx-path { color: var(--muted); font-size: .82rem; } .tx-path a, .tx-l a { color: #00843D; cursor: pointer; text-decoration: underline; }
.tx-l { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; } .tx-l li { border-bottom: 1px dashed var(--line); padding-block: 4px; font-size: .9rem; }
.tx-k { display: inline-block; border-radius: 99px; padding: 0 8px; font-size: .74rem; font-weight: 800; background: var(--sunken); color: var(--muted); margin-inline-start: 4px; }
.tx-k.w { background: #FFF4DB; color: #A16207; } .tx-k.x { background: #FDECEC; color: #B42318; } .tx-k.ok { background: #E3F6EA; color: #00843D; }
.tx-tw { overflow-x: auto; } .tx-tb { border-collapse: collapse; width: 100%; font-size: .84rem; } .tx-tb th, .tx-tb td { border-bottom: 1px solid var(--line); padding: 6px; text-align: start; vertical-align: top; }
.tx-m { color: var(--muted); margin: 0; } .tx-er { color: #B42318; font-weight: 700; margin: 0; }
.tx-k { white-space: nowrap; margin-inline-start: 0; } .tx-bs { display: flex; flex-wrap: wrap; gap: 4px; margin-block: 4px; } .tx-sum { align-items: center; font-size: .88rem; }
.tx-sub { display: block; color: var(--muted); font-size: .8rem; margin-top: 2px; } .tx-tech { display: block; font-size: .74rem; color: #7A4B00; background: #FFF4DB; border-radius: 6px; padding: 1px 6px; margin-top: 3px; direction: ltr; text-align: left; }
.tx-code { display: inline-flex; flex-direction: column; gap: 1px; text-decoration: none; } .tx-code code, code.tx-id { direction: ltr; unicode-bidi: isolate; font-size: .8rem; background: var(--sunken); border-radius: 6px; padding: 0 6px; align-self: flex-start; color: var(--fg); }
.tx-code span { color: #00843D; text-decoration: underline; }
.tx-cards { display: flex; flex-direction: column; gap: 10px; } .tx-desk { display: none; }
.tx-rc { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 6px; min-width: 0; overflow-wrap: anywhere; }
.tx-rc h3 { margin: 0; font-size: .98rem; line-height: 1.5; } .tx-rh { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
.tx-dl { display: grid; grid-template-columns: 1fr; gap: 2px; margin: 0; font-size: .88rem; } .tx-dl dt { color: var(--muted); font-size: .78rem; font-weight: 700; margin-top: 6px; } .tx-dl dd { margin: 0; }
.tx-rc details, .tx-more details { font-size: .85rem; } .tx-rc summary, .tx-more summary { cursor: pointer; color: #00843D; font-weight: 700; } .tx-rc details p, .tx-more details p { margin: 6px 0 0; }
.tx-rt { table-layout: fixed; min-width: 1180px; } .tx-rt td { overflow-wrap: anywhere; } .tx-rt td .tx-sub { display: block; } .tx-more td { background: var(--sunken); padding-block: 2px; }
.tx-rt col.c-req { width: 17%; } .tx-rt col.c-st { width: 11%; } .tx-rt col.c-dt { width: 13%; } .tx-rt col.c-sec { width: 17%; } .tx-rt col.c-cf { width: 15%; } .tx-rt col.c-by { width: 14%; } .tx-rt col.c-src { width: 13%; }
.tx-tws { max-height: 78vh; overflow: auto; border: 1px solid var(--line); border-radius: 12px; } .tx-rt thead th { position: sticky; top: 0; z-index: 1; background: var(--surface); box-shadow: 0 1px 0 var(--line); font-size: .8rem; white-space: normal; }
.tx-filt { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; margin: 10px 0; padding: 10px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; }
.tx-fl { display: flex; flex-direction: column; gap: 2px; font-size: .78rem; color: var(--muted); min-width: 140px; flex: 1 1 140px; } .tx-fq { flex: 2 1 220px; }
.tx-fl select, .tx-fl input { font: inherit; font-size: .88rem; padding: 6px 8px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg, #fff); color: inherit; min-height: 36px; }
.tx-btn { font: inherit; font-size: .85rem; padding: 7px 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--sunken); cursor: pointer; min-height: 36px; }
.tx-wn { color: #9A5B00; } .tx-sc { font-variant-numeric: tabular-nums; } .tx-key { margin: 8px 0; font-size: .86rem; } .tx-key summary { cursor: pointer; color: #00843D; font-weight: 700; }
.tx-crit td, .tx-crit th { font-size: .8rem; } .tx-crit td:nth-child(3) { white-space: nowrap; }
@media (min-width: 960px) { .tx-cards { display: none; } .tx-desk { display: block; } }
/* the sector tree (owner 2026-12-12 22:45): deep industrial green, white, soft gray; light green for the selection, amber for pending, red only for errors */
.tt { display: flex; flex-direction: column; gap: 10px; }
.tt-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 8px; }
.tt-tile { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 8px 12px; min-width: 0; }
.tt-tile b { display: block; font-size: 1.15rem; color: var(--green-deep, #005A2B); font-variant-numeric: tabular-nums; } .tt-tile span { color: var(--muted); font-size: .8rem; }
.tt-tile.g b { color: var(--green); } .tt-tile.w { background: #FFF8E8; border-color: #F3DDA8; } .tt-tile.w b { color: #A16207; }
.tt-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; position: sticky; top: 0; z-index: 2; background: var(--bg); padding-block: 6px; }
.tt-q { flex: 1 1 260px; display: flex; } .tt-q input { font: inherit; width: 100%; min-height: 44px; border: 1px solid var(--line); border-radius: 12px; padding: 8px 14px; background: var(--surface); color: var(--fg); }
.tt-q input:focus { outline: 2px solid var(--green); outline-offset: 1px; border-color: var(--green); }
.tt-vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.tt-bar .tx-btn { min-height: 44px; border-radius: 12px; background: var(--surface); color: var(--fg); font-weight: 700; }
.tt-bar .tx-btn:hover { border-color: var(--green); color: var(--green); }
#ttMsg { margin: 0; font-size: .85rem; min-height: 1.2em; }
.tt-crumb { font-size: .85rem; } .tt-bc { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 2px 0; }
.tt-bc li { display: inline-flex; align-items: center; } .tt-bc li + li::before { content: "›"; color: var(--muted); padding-inline: 6px; }
html[dir="rtl"] .tt-bc li + li::before { content: "‹"; } .tt-bc a { color: var(--green); text-decoration: none; } .tt-bc a:hover { text-decoration: underline; } .tt-bc [aria-current] { font-weight: 800; }
.tt-main { display: block; }
.tt-tree { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; }
.tt-row { display: flex; align-items: flex-start; gap: 6px; padding: 8px 10px; padding-inline-start: calc(8px + var(--d, 0) * 14px); min-height: 48px; border-bottom: 1px solid var(--line);
  cursor: pointer; border-inline-start: 3px solid transparent; outline: none; flex-wrap: wrap; }
.tt-row:last-child { border-bottom: 0; } .tt-row:hover { background: var(--sunken); }
.tt-row:focus-visible { box-shadow: inset 0 0 0 2px var(--green); }
.tt-row[aria-selected="true"] { background: var(--green-soft); border-inline-start-color: var(--green); }
.tt-row[aria-level="1"] { background: var(--sunken); } .tt-row[aria-level="1"][aria-selected="true"] { background: var(--green-soft); }
.tt-row[aria-level="1"] .tt-ar { color: var(--green-deep, #005A2B); font-weight: 800; }
.tt-tog { flex: 0 0 32px; width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 8px; background: transparent; color: var(--green); cursor: pointer; padding: 0; margin-top: 0; }
.tt-tog:hover { background: var(--green-soft); } .tt-tog svg { transition: transform .15s ease; }
html[dir="rtl"] .tt-tog svg { transform: scaleX(-1); } .tt-row[aria-expanded="true"] > .tt-tog svg, html[dir="rtl"] .tt-row[aria-expanded="true"] > .tt-tog svg { transform: rotate(90deg); }
.tt-leaf::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--line); }
.tt-nm { flex: 1 1 180px; min-width: 0; display: flex; flex-direction: column; padding-top: 4px; overflow-wrap: anywhere; }
.tt-ar { font-weight: 700; line-height: 1.45; } .tt-en { color: var(--muted); font-size: .8rem; line-height: 1.4; unicode-bidi: isolate; }
html[dir="rtl"] .tt-en { text-align: right; }
.tt-meta { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; padding-top: 4px; margin-inline-start: auto; justify-content: flex-end; }
.tt-code, .tt-det code { direction: ltr; unicode-bidi: isolate; font-size: .76rem; background: var(--sunken); color: var(--fg); border: 1px solid var(--line); border-radius: 6px; padding: 0 6px; white-space: nowrap; }
.tt-c { font-size: .72rem; font-weight: 700; color: var(--muted); background: var(--sunken); border-radius: 99px; padding: 1px 8px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.tt-c.tt-g { color: var(--green); background: var(--green-soft); } .tt-c.tt-w { color: #A16207; background: #FFF4DB; }
.tt-c.tt-est { color: #A16207; background: #FFF4DB; border: 1px dashed #E8B04A; }
.tt-dep .tt-ar { text-decoration: line-through; color: var(--muted); }
mark.tt-hl { background: #CDEFD9; color: inherit; border-radius: 3px; padding: 0 1px; } .tt-hit { box-shadow: inset 0 -1px 0 var(--line); }
.tt-empty { padding: 14px; }
.tt-det { display: none; } .tt-back { display: none; }
.tt-det.open { display: block; position: fixed; inset-inline: 0; bottom: 0; z-index: 2147483000; max-height: 88vh; overflow: auto; background: var(--surface); color: var(--fg);
  border-radius: 20px 20px 0 0; box-shadow: 0 -10px 40px rgba(0, 40, 20, .25); padding: 0 16px calc(18px + env(safe-area-inset-bottom, 0px)); overscroll-behavior: contain; }
.tt-back.open { display: block; position: fixed; inset: 0; z-index: 2147482999; background: rgba(6, 25, 15, .45); }
html.tt-lock, html.tt-lock body { overflow: hidden; }
.tt-sh { position: sticky; top: 0; background: var(--surface); display: flex; justify-content: space-between; align-items: center; padding-block: 10px 6px; z-index: 1; }
.tt-grab { width: 44px; height: 5px; border-radius: 99px; background: var(--line); margin-inline: auto; }
.tt-close { min-height: 40px; }
.tt-dh { display: flex; flex-direction: column; gap: 4px; padding-bottom: 8px; border-bottom: 1px solid var(--line); margin-bottom: 10px; }
.tt-lv { margin: 0; color: var(--green); font-size: .78rem; font-weight: 800; } .tt-dt { margin: 0; font-size: 1.25rem; line-height: 1.45; color: var(--green-deep, #005A2B); overflow-wrap: anywhere; }
.tt-de { margin: 0; color: var(--muted); unicode-bidi: isolate; overflow-wrap: anywhere; } html[dir="rtl"] .tt-de { text-align: right; }
.tt-sec { padding-block: 10px; border-bottom: 1px dashed var(--line); } .tt-sec:last-child { border-bottom: 0; }
.tt-sec h3 { margin: 0 0 6px; font-size: .95rem; } .tt-sec p { margin: 0; }
.tt-ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; font-size: .88rem; } .tt-ul li { overflow-wrap: anywhere; }
.tt-rh { margin: 12px 0 6px; font-size: .88rem; color: var(--green-deep, #005A2B); } .tt-rec a { font-weight: 700; } .tt-rec .tt-c { margin-inline-start: 4px; }
.tt-more { margin-top: 6px; border: 1px solid var(--line); background: var(--surface); color: var(--green); border-radius: 99px; padding: 4px 14px; font: inherit; font-size: .8rem; font-weight: 700; cursor: pointer; }
.tt-det a { color: var(--green); text-decoration: none; } .tt-det a:hover { text-decoration: underline; }
.tt-adm { background: var(--sunken); border-radius: 12px; padding: 10px 12px; margin-top: 8px; border: 0; }
.tt-adm details { margin-block: 6px; } .tt-adm summary { cursor: pointer; color: var(--green); font-weight: 700; min-height: 32px; }
.tt-form form { display: flex; flex-direction: column; gap: 8px; margin-top: 6px; } .tt-form .tx-fl { flex: none; min-width: 0; } .tt-form textarea { font: inherit; font-size: .88rem; padding: 6px 8px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: inherit; }
.tt-fm { margin: 0; font-size: .85rem; color: var(--green); }
@media (min-width: 960px) {
  .tt-main { display: grid; grid-template-columns: minmax(420px, 1.05fr) minmax(380px, 1fr); gap: 16px; align-items: start; }
  .tt-tree { max-height: calc(100vh - 150px); overflow: auto; }
  .tt-det, .tt-det.open { display: block; position: sticky; top: 12px; inset: auto; z-index: auto; max-height: calc(100vh - 150px); overflow: auto; background: var(--surface);
    border: 1px solid var(--line); border-radius: 16px; box-shadow: 0 6px 24px rgba(0, 60, 30, .06); padding: 4px 18px 18px; }
  .tt-sh { display: none; } .tt-back.open { display: none; }
  .tt-row { flex-wrap: nowrap; } .tt-meta { flex: 0 1 auto; max-width: 46%; }
}
''', '''
<main class="wrap tx" id="top" translate="no"><div class="tx-top"><h1>التصنيف الموحد لمنصات Made in</h1><p>المرجع الواحد للقطاعات والأنشطة والمنتجات والخدمات.</p></div>
<div class="tx-warn" id="txVer" hidden></div>
<div id="txBox" aria-live="polite"><p class="tx-m">…</p></div></main>
<script src="data/master-taxonomy.js?v=r8" defer></script>
''', '')
