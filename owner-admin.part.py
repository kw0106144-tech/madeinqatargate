# admin.html (/admin): the owner's management panel (owner 2026-11-29: «madeinqatar.qa/admin — هل ده موجود؟» … «عاوزه متاح فيها التعديل
# عشان اضيف اعضاء»). Standalone in the site's frame, noindex, no-store (functions/_middleware.js, _headers). The page is a shell: data/admin.js
# signs the owner in with the usual e-mail code (data/mig-api.js) and draws every section from /api/me/admin/* (functions/_lib/admin.js),
# which checks the session AND the admin mailbox (ADMIN_EMAILS / TEAM_EMAIL) on every call. NOT the old admin.part.py (a design copy with
# another operator's name: never exec'd).
PAGES['admin'] = ('لوحة الإدارة – صنع في قطر', '', COMMON_CSS + '''
.adm { padding-block: 22px 70px; display: flex; flex-direction: column; gap: 14px; }
.ad-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; background: linear-gradient(135deg, #5E0F27, #9C6F24); color: #fff; border-radius: 18px; padding: 14px 18px; }
.ad-top h1 { margin: 0; font-size: 1.3rem; } .ad-top small { opacity: .85; } .ad-top .btn { background: #fff; color: #B42318; border-color: #fff; }
.ad-n { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; -webkit-overflow-scrolling: touch; }
.ad-n button { font: inherit; font-weight: 700; white-space: nowrap; border: 1px solid var(--line); background: var(--surface); color: var(--fg, #1F2937); border-radius: 99px; padding: 8px 14px; cursor: pointer; }
.ad-n button.on { background: var(--green, #5E0F27); color: #fff; border-color: var(--green, #5E0F27); }
.ad-s { display: flex; flex-direction: column; gap: 12px; } .ad-s h2 { font-size: 1.08rem; margin: 8px 0 0; } .ad-s h3 { margin: 0; font-size: 1rem; }
.ad-g { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.ad-t { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 2px; }
.ad-t b { font-size: 1.5rem; color: var(--green, #5E0F27); } .ad-t span { font-size: .85rem; color: var(--muted); } .ad-t small { font-size: .75rem; color: var(--muted); }
.ad-pipe { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; } .ad-pipe div { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 10px 6px; text-align: center; display: flex; flex-direction: column; gap: 2px; }
.ad-pipe b { font-size: 1.3rem; color: var(--green, #5E0F27); } .ad-pipe span { font-size: .75rem; color: var(--muted); }
.ad-w { overflow-x: auto; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); }
.ad-tb { width: 100%; border-collapse: collapse; font-size: .86rem; } .ad-tb th, .ad-tb td { padding: 8px 10px; border-bottom: 1px solid var(--line); text-align: start; vertical-align: top; overflow-wrap: anywhere; }
.ad-tb th { background: var(--sunken); font-weight: 800; white-space: nowrap; } .ad-tb small { color: var(--muted); } .ad-j { font-family: ui-monospace, monospace; font-size: .72rem; direction: ltr; display: block; max-width: 260px; }
.ad-c { display: inline-block; border-radius: 99px; padding: 1px 9px; font-size: .74rem; font-weight: 800; background: var(--sunken); color: var(--muted); }
.ad-c.ok { background: #E3F6EA; color: #9C6F24; } .ad-c.w { background: #FFF4DB; color: #A16207; } .ad-c.x { background: #FDECEC; color: #B42318; }
.ad-bar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; } .ad-bar input, .ad-bar select { font: inherit; border: 1px solid var(--line); border-radius: 10px; padding: 7px 10px; min-width: 0; flex: 1 1 200px; max-width: 340px; }
.ad-m { color: var(--muted); margin: 0; } .ad-er { color: #B42318; font-weight: 700; margin: 0; }
.ad-form { background: var(--surface); border: 2px solid var(--green, #5E0F27); border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
.ad-fg { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
.ad-f { display: flex; flex-direction: column; gap: 4px; font-weight: 700; font-size: .86rem; } .ad-f input, .ad-f select, .ad-f textarea { font: inherit; font-weight: 400; border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; width: 100%; box-sizing: border-box; }
.ad-d { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 8px 12px; } .ad-d summary { cursor: pointer; font-weight: 700; }
.ad-in { max-width: 460px; }
.ad-n button[data-tab="content"] { border: 2px solid var(--green, #5E0F27); color: var(--green, #5E0F27); } .ad-n button[data-tab="content"].on { color: #fff; }
.ad-qa { display: flex; flex-wrap: wrap; gap: 8px; } .ad-qa .btn { flex: 1 1 150px; justify-content: center; font-weight: 800; }
@media (max-width: 720px) { .ad-pipe { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ad-g { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
''', '''
<main class="wrap adm" id="top" translate="no"><div id="admBox" aria-live="polite"><p class="ad-m">…</p></div></main>
<script src="data/admin.js" defer></script>
''', '')
