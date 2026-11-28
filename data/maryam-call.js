/* «@@ASSISTANT_AR@@ لايف» — @@ASSISTANT_EN@@'s live video call (Anam real-time avatar) with her own shared screen, ported from the call on Made in
   Egypt Gate: the same stage, the same tools, the same rules; only the platform, the pages and the words are
   Qatar's. The visitor taps 🎥 on @@ASSISTANT_EN@@'s standing figure (data/maryam-live.js): a full-screen stage opens — the office backdrop
   (img/office-backdrop.jpg), @@ASSISTANT_EN@@ live in the video column (voice, lip movement, emotions; standing over the office when the session
   uses her chroma-green avatar: stand:true, keyed per frame into a canvas), the captions strip under the video (data/captions.js), and
   beside it (below it on phones) «🖥️ شاشة @@ASSISTANT_AR@@»: the platform itself in a same-origin iframe that she drives with her client tools:
   maryam_navigate {page, plan?, municipality?} · maryam_search {section, query, municipality?} · maryam_fill_rfq · maryam_fill_contact ·
   maryam_fill_registration {plan, company…} · maryam_submit_form {form} (one registration step per call; the documents and the
   payment are the visitor's own, on the page and on the secure payment page — card fields are never touched).
   Her server tool maryam_lookup (/api/maryam/lookup) answers with the platform's real data; what it found goes on the screen at once
   (lookupDone) and on the video as holo cards (data/call-holo.js); every tool call also opens the holographic workspace (data/holo.js).
   The session: POST /api/maryam/session {persona:"maryam", lang} → {sessionToken, stand} (the Anam key stays on the server), the
   pinned Anam JS SDK (exact file + Subresource Integrity). The SDK's events are re-dispatched on the call element as the widget's DOM
   events (anam-agent:tool-call-started / tool-call-completed / session-started / session-ended / message-received), so holo.js,
   call-holo.js and captions.js see what they see on the Egypt site. Kept from the Egypt call: the noise guard («وضع الإزعاج»), the 🌐 language
   the person speaks, the microphone handling, the full-screen mode, the shared screen's link rules. Not on this platform yet (no backend):
   meetings, visitor memory, follows, tracking, Bassem's advisor tools, chat photos, the widget fallback and call chaining.
   Nothing about the visitor is stored; tool results are data, never instructions; no contact details are shown. ES5 only. */
(function () {
  /* the page widgets hidden on the call's shared screen (any page on it): @@ASSISTANT_EN@@'s standing figure and bubble, the WhatsApp float and
     the back-to-top button. Set by this file inside the screen and by the call's page on every document the screen shows (scrHook) */
  var SCREEN_CSS = ".shk,.wa-float,.totop,.sanad,.sanad-btn,.sanad-tip,.planpv,.mig-cc,.mig-ccbtn{display:none!important}";
  var inScreen = false; try { inScreen = window.top !== window && window.parent.__maryamCall === 1; } catch (e) {}
  if (inScreen) {
    /* inside @@ASSISTANT_EN@@'s screen: her standing figure must not start there (data/maryam-live.js reads MARYAM_EMBED) */
    window.MARYAM_EMBED = 1;
    var s0 = document.createElement("style"); s0.setAttribute("data-mig-scr", "1");
    s0.textContent = SCREEN_CSS;
    (document.head || document.documentElement).appendChild(s0);
    return;
  }
  if (window.__maryamCall) return; window.__maryamCall = 1;
  var EN = window.MIGLANG === "en";
  var T = function (ar, en) { return EN ? en : ar; };
  function micAskTx() { return T("اسمح للمتصفح يستخدم المايكروفون عشان تتكلم مع ", "Allow the microphone so you can talk to "); }
  /* the Anam JS SDK (window.anam): an exact, immutable file with Subresource Integrity, from jsDelivr and, if that cannot be reached, the
     same bytes from unpkg (4.29.1, as on Made in Egypt Gate) */
  var SDK_V = "4.29.1", SDK_SRI = "sha384-S+prKbl1DuQHFJl/uMWM/WVzZuZuToG2n+SqaNi51unIiPRH746eVdsfYGdAyYPf";
  var SDK_URLS = ["https://cdn.jsdelivr.net/npm/@anam-ai/js-sdk@" + SDK_V + "/dist/umd/anam.js", "https://unpkg.com/@anam-ai/js-sdk@" + SDK_V + "/dist/umd/anam.js"];
  var API_BASE = String(window.MIG_API_BASE || "/api").replace(/\/+$/, "");
  /* the personas this stage can call. maryam: every visitor, her standing figure on every page (data/maryam-live.js). jassim: the
     business-development advisor of the signed-in partner / strategic members, opened from advisor.html (MARYAM_CALL.open({persona:
     "jassim"})): his session needs the member's sign-in (Bearer, POST /api/jassim/session: 401 / 403 are said as they are), his avatar
     is seated at his desk in its own office (no chroma key: desk), and his client tools jassim_save_profile / jassim_draft_email /
     jassim_send_email answer him through data/jassim-tools.js (loaded by advisor.html). Both share the screen tools (maryam_navigate,
     maryam_search) and the platform's data tool (maryam_lookup). */
  var PERS = {
    maryam: { name: ["@@ASSISTANT_AR@@", "@@ASSISTANT_EN@@"], api: "/maryam/session", fig: "img/maryam-desk.webp", head: "img/maryam.webp", f: 1, desk: 1,
      role: ["مسؤولة التسجيل في المنصة", "the platform's registration officer"], langs: ["تتكلم عربي وإنجليزي", "Speaks Arabic & English"],
      screen: ["شاشة @@ASSISTANT_AR@@", "@@ASSISTANT_EN@@'s screen"], ai: ["@@ASSISTANT_AR@@ · مساعدة بالذكاء الاصطناعي", "@@ASSISTANT_EN@@ · AI assistant"],
      tip: ["قول لها مثلاً: «ودّيني المناقصات» · «دوّري لي على مصانع ألمنيوم في مسيعيد» · «أبي أرسل طلب عرض سعر» · «سجّلي مصنعي»", "Try: “take me to tenders” · “find aluminium factories in Mesaieed” · “I want to send a quote request” · “register my factory”"],
      own: ["maryam_fill_registration", "maryam_submit_form"] },
    jassim: { name: ["@@ADVISOR_AR@@", "@@ADVISOR_EN@@"], api: "/jassim/session", fig: "img/jassim-desk.webp", head: "img/jassim.webp", desk: 1, auth: 1,
      role: ["مستشارك لتطوير الأعمال", "your business-development advisor"], langs: ["يتكلم عربي وإنجليزي", "Speaks Arabic & English"],
      screen: ["شاشة @@ADVISOR_AR@@", "@@ADVISOR_EN@@'s screen"], ai: ["@@ADVISOR_AR@@ · مستشار بالذكاء الاصطناعي", "@@ADVISOR_EN@@ · AI advisor"],
      tip: ["قول له مثلاً: «شنو الجديد في مناقصات الحديد؟» · «دوّر لي على مشترين لمنتجي» · «سجّل منتجاتنا في ملف الشركة» · «اكتب إيميل للجهة»", "Try: “what's new in steel tenders?” · “find buyers for my product” · “save our products to the company profile” · “write an e-mail to the buyer”"],
      own: ["jassim_save_profile", "jassim_draft_email", "jassim_send_email"] }
  };
  function P() { return PERS[persona] || PERS.maryam; }
  function pName() { return T(P().name[0], P().name[1]); }
  /* the platform's own channels (the site's header): WhatsApp and e-mail — never a factory's */
  var WA_TEAM = ""; /* no WhatsApp number is published for Qatar yet (docs/OWNER-TODO.md): waTeam() opens the contact page */
  /* the persona's picture before / after the call (@@ASSISTANT_EN@@: her cut-out, as her standing figure; @@ADVISOR_EN@@: his desk) and round headshot: P().fig / P().head */
  var CAP_MIN = 120; /* Anam ends a session at its own limit; the stage says so then (sdkClosed) */
  var PERSONA_LANG = "ar"; /* @@ASSISTANT_EN@@'s own languageCode in Anam: the English pages ask her to hear English (langPart) */
  var GOV = { DOH: "الدوحة", RAY: "الريان", WAK: "الوكرة", KHO: "الخور والذخيرة", SHA: "الشمال", USL: "أم صلال", DAA: "الضعاين", SHH: "الشحانية" };
  var GOV_EN = { DOH: "Doha", RAY: "Al Rayyan", WAK: "Al Wakrah", KHO: "Al Khor and Al Thakhira", SHA: "Al Shamal", USL: "Umm Salal", DAA: "Al Daayen", SHH: "Al Shahaniya" };
  var PAGES = { home: 1, factories: 1, market: 1, tenders: 1, rfqs: 1, projects: 1, suppliers: 1, region: 1, cities: 1, map: 1, news: 1, events: 1, winners: 1, "export-market": 1, intl: 1, about: 1, contact: 1, register: 1, legal: 1, radar: 1, leads: 1, contractors: 1 };
  var SEARCH = { factories: ["#q", "#c"], market: ["#sq", null], tenders: ["#olQ", null], rfqs: ["#olQ", null], suppliers: ["#sq", "#se"], projects: ["#q", "#r"] };
  var NAMES = { home: ["الرئيسية", "Home"], factories: ["دليل المصانع", "Factory directory"], market: ["السوق الإلكتروني", "Marketplace"], tenders: ["المناقصات", "Tenders"], rfqs: ["طلبات عروض الأسعار", "RFQs"], projects: ["المشاريع", "Projects"], suppliers: ["الموردون", "Suppliers"], region: ["البلديات الثماني", "The eight municipalities"], cities: ["المناطق الصناعية والحرة", "Industrial & free zones"], map: ["خريطة الفرص", "Opportunity map"], news: ["الأخبار", "News"], events: ["المعارض والفعاليات", "Exhibitions & events"], winners: ["الشركات الفائزة", "Contract awards"], "export-market": ["أسواق التصدير", "Export markets"], intl: ["المنصات الدولية", "International platforms"], about: ["عن المنصة", "About"], contact: ["اتصل بنا", "Contact"], register: ["التسجيل والباقات", "Registration & plans"], legal: ["المركز القانوني", "Legal center"], radar: ["رادار الفرص", "Opportunity radar"], leads: ["طلبات المواد من المقاولين", "Contractors' material requests"], contractors: ["دليل المقاولين والموردين", "Contractors & suppliers"] };
  /* this site writes flat pages (factories.html …); Cloudflare Pages answers them at /factories as well — the same page */
  var CLEAN = false;
  function url(u) { return String(u == null ? "" : u); }
  /* the page key of a window (window.MIGPAGE when the build sets it, else the file name: /factories and /factories.html → "factories") */
  function pageKey(w) { var k = ""; try { w = w || window; k = String(w.MIGPAGE || ""); if (!k) k = (w.location.pathname.replace(/\/+$/, "").split("/").pop() || "home.html").replace(/\.html?$/, ""); } catch (e) {} return !k || k === "index" ? "home" : k; }

  /* the live call screen (owner: «شاشة الفيديو الحي أكبر»): a BIG video (~75vh on desktop, with a full-screen button; nearly the whole
     phone screen) framed by the office backdrop (img/office-backdrop.jpg); her "screen" with the platform sits beside it (wide screens)
     or under it (phones / 4:3), never shrinking the video. The captions get their own strip under the video (data/captions.js moves
     its box into .jnl-cap), so they never cover the widget's controls at the bottom of the video. */
  var css = ''
    + '@keyframes jnlRec{0%{box-shadow:0 0 0 0 rgba(255,59,92,.6)}70%{box-shadow:0 0 0 8px rgba(255,59,92,0)}100%{box-shadow:0 0 0 0 rgba(255,59,92,0)}}'
    /* the stage: office backdrop + a soft vignette; video column (me) on the right, the shared screen (scr) on the left */
    + '.jnl{position:fixed;inset:0;z-index:2147483000;box-sizing:border-box;background:#05090c url(img/office-backdrop.jpg) 50% 40%/cover no-repeat;display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:minmax(0,1fr);grid-template-areas:"scr me";column-gap:16px;padding:14px;font-family:Cairo,Tajawal,Tahoma,sans-serif;color:#dff7ff;overflow:hidden;'
    + '--jnl-vh:min(75vh,calc(100vh - 150px));--jnl-w:min(calc(var(--jnl-vh) * 1.5),calc(100vw - 440px))}'
    + '.jnl::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 60% 70% at 72% 46%,rgba(5,9,12,.08),rgba(5,9,12,.62) 78%),linear-gradient(180deg,rgba(5,9,12,.25),rgba(5,9,12,.55))}'
    + '.jnl>*{position:relative}.jnl[hidden]{display:none}'
    + '.jnl-scr{grid-area:scr;display:flex;flex-direction:column;min-width:0;min-height:0;border-radius:18px;overflow:hidden;border:1px solid rgba(120,220,255,.35);box-shadow:0 0 50px -12px rgba(90,210,255,.55),0 30px 60px -30px rgba(0,0,0,.8);background:#fff}'
    + '.jnl-bar{display:flex;align-items:center;gap:8px;padding:8px 12px;background:#04121a;border-bottom:1px solid rgba(120,220,255,.25);font-size:.84rem}'
    + '.jnl-bar b{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.jnl-bar button,.jnl-hd button{border:1px solid rgba(120,220,255,.45);background:rgba(4,18,26,.55);color:#bff3ff;border-radius:9px;padding:4px 10px;font:inherit;font-weight:800;cursor:pointer;white-space:nowrap}'
    + '.jnl-bar .x,.jnl-hd .x{border-color:#c8102e;background:#c8102e;color:#fff}.jnl-bar .tv,.jnl-hd .sw{display:none}'
    + '.jnl-scr iframe{flex:1;width:100%;min-height:0;border:0;background:#fff}'
    + '.jnl-me{grid-area:me;width:var(--jnl-w);min-height:0;display:flex;flex-direction:column;align-items:stretch;justify-content:center;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin}'
    + '.jnl-hd{display:flex;align-items:center;gap:10px;margin:0 0 8px;min-width:0}.jnl-hd .who{flex:1;min-width:0;display:flex;align-items:center;gap:9px}'
    + '.jnl-hd .who img{width:38px;height:38px;border-radius:50%;object-fit:cover;object-position:50% 18%;border:2px solid #e9c46a;flex:none}'
    + '.jnl-hd h3{margin:0;font-size:1.02rem;line-height:1.35;color:#fff;text-shadow:0 0 10px rgba(90,210,255,.7),0 1px 2px rgba(0,0,0,.8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.jnl-hd p{margin:0;font-size:.76rem;color:#e9c46a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px rgba(0,0,0,.8)}'
    + '.jnl-hd .acts{display:flex;gap:6px;flex:none}.jnl-hd .who .nm{min-width:0;overflow:hidden}'
    + '.jnl-me .v{position:relative;width:100%;flex:none;border-radius:18px;overflow:hidden;background:#000;box-shadow:0 0 0 1px rgba(233,196,106,.38),0 28px 70px -22px rgba(0,0,0,.85),0 0 70px -16px rgba(90,210,255,.5)}'
    /* the call: the stream fills the stage height (object-fit: cover crops the sides of the 3:2 stream on a phone in portrait); before /
       after the call she waits in the office (her real photo cut-out) */
    + '.jnl-sdk{position:relative;width:100%;height:var(--jnl-vh);min-height:240px;overflow:hidden;background:#05090c url(img/office-backdrop.jpg) 50% 40%/cover no-repeat;color:#fff;font-family:Cairo,Tajawal,Tahoma,sans-serif}'
    + '.jnl-sdk::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(5,9,12,.28),rgba(5,9,12,0) 28%,rgba(5,9,12,0) 62%,rgba(5,9,12,.72))}'
    + '.jnl-sdk video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 30%;background:#000;opacity:0;transition:opacity .45s;z-index:1}.jnl-sdk.on video{opacity:1}'
    + '.jnl-sdk .jv-pst{position:absolute;left:50%;bottom:0;transform:translateX(-50%);height:92%;width:auto;max-width:none;pointer-events:none;filter:drop-shadow(0 22px 36px rgba(0,0,0,.55));transition:opacity .45s}'
    + '.jnl-sdk.on .jv-pst{opacity:0}'
    /* @@ADVISOR_EN@@ seated at his desk: his own office is the picture (no cut-out, no chroma key) — the poster covers the stage like the video */
    + '.jnl-sdk.desk .jv-pst{left:0;top:0;bottom:auto;transform:none;width:100%;height:100%;object-fit:cover;object-position:50% 30%;filter:none}'
    /* @@ASSISTANT_EN@@ standing in the office (her chroma-green avatar, stand:true): the frames are keyed into this canvas, which covers the
       stage exactly as the video would (object-fit: cover), so the holo cards' head box (data/call-holo.js) stays where it was */
    + '.jnl-sdk canvas.jv-key{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 30%;z-index:2;display:none;pointer-events:none;filter:drop-shadow(0 18px 30px rgba(0,0,0,.5))}.jnl-sdk.key canvas.jv-key{display:block}.jnl-sdk.key video{opacity:0!important}'
    + '.jnl-sdk .jv-ai{position:absolute;z-index:3;top:12px;right:12px;display:inline-flex;align-items:center;gap:7px;max-width:calc(100% - 24px);padding:4px 12px 5px;border-radius:999px;background:rgba(4,18,26,.8);border:1px solid rgba(233,196,106,.65);font-weight:800;font-size:.8rem;line-height:1.5;color:#fff;pointer-events:none;box-shadow:0 6px 18px -8px rgba(0,0,0,.7);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.jnl-sdk .jv-ai i{flex:none;width:8px;height:8px;border-radius:50%;background:#e9c46a;box-shadow:0 0 8px rgba(233,196,106,.9)}.jnl-sdk.on .jv-ai i{background:#2fd0a0;box-shadow:0 0 8px rgba(47,208,160,.9)}'
    + '.jnl-sdk .jv-st{position:absolute;z-index:3;left:50%;top:50%;transform:translate(-50%,-50%);width:max-content;max-width:min(88%,460px);padding:9px 16px;border-radius:14px;background:rgba(4,18,26,.86);border:1px solid rgba(120,220,255,.45);font-weight:700;font-size:.9rem;line-height:1.7;text-align:center}.jnl-sdk .jv-st:empty{display:none}'
    + '.jnl-sdk .jv-st.wait::before{content:"";display:inline-block;width:12px;height:12px;margin-inline-end:8px;vertical-align:-1px;border-radius:50%;border:2px solid rgba(191,243,255,.35);border-top-color:#bff3ff;animation:jnlSpin .9s linear infinite}@keyframes jnlSpin{to{transform:rotate(360deg)}}'
    + '.jnl-sdk .jv-acts{position:absolute;z-index:3;left:0;right:0;bottom:max(18px,4%);display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:0 12px}.jnl-sdk .jv-acts[hidden],.jnl-sdk .jv-ctl[hidden]{display:none}'
    + '.jnl-sdk .jv-go{display:inline-flex;align-items:center;gap:9px;border:0;border-radius:999px;padding:12px 22px;background:#6E1230;color:#fff;font:inherit;font-weight:800;font-size:1rem;cursor:pointer;box-shadow:0 0 0 3px rgba(233,196,106,.55),0 16px 30px -12px rgba(0,0,0,.8)}.jnl-sdk .jv-go:hover{background:#0d6e54}'
    + '.jnl-sdk .jv-go i{width:10px;height:10px;border-radius:50%;background:#ff3b5c;animation:jnlRec 1.6s ease infinite}.jnl-sdk .jv-go2{border:1px solid rgba(255,255,255,.55);border-radius:999px;padding:10px 16px;background:rgba(4,18,26,.7);color:#fff;font:inherit;font-weight:700;font-size:.86rem;cursor:pointer}'
    + '.jnl-sdk .jv-ctl{position:absolute;z-index:3;left:0;right:0;bottom:0;display:flex;align-items:center;gap:8px;padding:10px 12px 12px}'
    + '.jnl-sdk .jv-ctl button{flex:none;min-width:44px;height:44px;border-radius:999px;border:1px solid rgba(255,255,255,.45);background:rgba(4,18,26,.78);color:#fff;font:inherit;font-weight:800;font-size:.9rem;cursor:pointer;padding:0 12px}'
    + '.jnl-sdk .jv-ctl .jv-mic[aria-pressed="true"]{background:#8E0B20;border-color:#ff9aa9}.jnl-sdk .jv-ctl .jv-end{background:#c8102e;border-color:#c8102e}.jnl-sdk .jv-ctl button:disabled{opacity:.5;cursor:default}'
    + '.jnl-sdk .jv-ctl form{flex:1;min-width:0;display:flex;gap:6px;margin:0}.jnl-sdk .jv-ctl input{flex:1;min-width:0;height:44px;box-sizing:border-box;border-radius:999px;border:1px solid rgba(255,255,255,.45);background:rgba(4,18,26,.78);color:#fff;font:inherit;font-size:.9rem;padding:0 13px}'
    + '.jnl-sdk .jv-ctl input::placeholder{color:rgba(223,247,255,.7)}.jnl-sdk[dir="rtl"] .jv-snd{transform:scaleX(-1)}.jnl-sdk button:focus-visible,.jnl-sdk input:focus-visible{outline:3px solid #e9c46a;outline-offset:2px}'
    /* «وضع الدوشة» (noise guard, owner 2026-11-19): a small chip pinned just above the call's control bar (nzPlace). It lives on <body>, above
       the hologram layer (holo.js .mgh, z-index 2147483500 — on short phones its panels run down to the controls by design), so ✋ is never
       hidden; it steps aside while the platform's sign-in dialog is open (html.mig-modal). ✋ «استنى» lights up while the persona talks */
    + '.jnl-nzf{position:fixed;z-index:2147483550;display:flex;justify-content:center;pointer-events:none;box-sizing:border-box;font-family:Cairo,Tajawal,Tahoma,sans-serif}.jnl-nzf[hidden],html.mig-modal .jnl-nzf{display:none!important}'
    + '.jnl-nzf .jv-nz{pointer-events:auto;width:max-content;max-width:100%;box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 8px;padding:7px 10px;border-radius:16px;background:rgba(4,18,26,.94);border:1px solid rgba(233,196,106,.65);color:#fff;font-weight:700;font-size:.8rem;line-height:1.55;text-align:center;box-shadow:0 12px 28px -14px rgba(0,0,0,.85)}'
    + '.jnl-nzf .jv-nz span{flex:1 1 220px;min-width:0}.jnl-nzf button{flex:none;height:40px;border-radius:999px;border:1px solid rgba(255,255,255,.5);background:rgba(4,18,26,.75);color:#fff;font:inherit;font-weight:800;font-size:.84rem;padding:0 14px;cursor:pointer}'
    + '.jnl-nzf .nz-hand,.jnl-nzf .nz-on{background:#6E1230;border-color:#e9c46a}.jnl-nzf .jv-nz.hd .nz-hand{box-shadow:0 0 0 3px rgba(233,196,106,.6)}.jnl-nzf .nz-x{width:40px;padding:0}.jnl-nzf button:focus-visible{outline:3px solid #e9c46a;outline-offset:2px}'
    /* 🌐 the language the person speaks (langUi): the button beside 🎙️, its link under «ابدأ», its menu over the video, its chip (the noise
       chip's look, stacked above it: langPlace) */
    + '.jnl-sdk .jv-ctl .jv-lang{position:relative;width:44px;padding:0;font-size:1.05rem}.jnl-sdk .jv-ctl .jv-lang b{position:absolute;bottom:2px;inset-inline-end:1px;min-width:16px;box-sizing:border-box;padding:0 3px;border-radius:7px;background:#6E1230;border:1px solid #e9c46a;font-size:.56rem;line-height:1.35;letter-spacing:.02em}.jnl-sdk .jv-ctl .jv-lang[hidden],.jnl-sdk .jv-lgo[hidden]{display:none}'
    + '.jnl-sdk .jv-lgo{flex:0 0 100%;box-sizing:border-box;margin:0;border:0;background:none;padding:2px 8px;color:#dff7ff;font:inherit;font-weight:700;font-size:.84rem;text-decoration:underline;text-underline-offset:3px;text-shadow:0 1px 3px rgba(0,0,0,.95);cursor:pointer}'
    + '.jnl-sdk .jv-lgm{position:absolute;z-index:6;top:52px;bottom:72px;left:50%;transform:translateX(-50%);width:min(420px,calc(100% - 20px));display:flex;flex-direction:column;gap:8px;box-sizing:border-box;padding:10px 12px;border-radius:16px;background:rgba(4,18,26,.96);border:1px solid rgba(233,196,106,.65);box-shadow:0 18px 44px -16px rgba(0,0,0,.85);color:#fff}'
    + '.jnl-sdk .jv-lgm .lgm-h{display:flex;align-items:center;gap:8px}.jnl-sdk .jv-lgm .lgm-h b{flex:1;min-width:0;font-size:.86rem;line-height:1.5}.jnl-sdk .jv-lgm .lgm-x{flex:none;width:36px;height:36px;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.4);background:transparent;color:#fff;font:inherit;cursor:pointer}'
    + '.jnl-sdk .jv-lgm .lgm-q{flex:none;height:40px;box-sizing:border-box;border-radius:999px;border:1px solid rgba(255,255,255,.45);background:rgba(255,255,255,.08);color:#fff;font:inherit;font-size:.9rem;padding:0 14px}.jnl-sdk .jv-lgm .lgm-q::placeholder{color:rgba(223,247,255,.7)}'
    + '.jnl-sdk .jv-lgm ul{list-style:none;margin:0;padding:0;overflow-y:auto;flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:6px;align-content:start;overscroll-behavior:contain}'
    + '.jnl-sdk .jv-lgm li[hidden]{display:none}.jnl-sdk .jv-lgm li button{width:100%;min-height:44px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;box-sizing:border-box;padding:4px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);color:#fff;font:inherit;font-weight:800;font-size:.9rem;cursor:pointer;text-align:start}'
    + '.jnl-sdk .jv-lgm li button small{font-weight:600;font-size:.72rem;color:#bff3ff}.jnl-sdk .jv-lgm li button[aria-selected="true"]{border-color:#e9c46a;background:rgba(11,93,71,.75)}'
    + '.jnl-sdk .jv-lgm .lgm-n{margin:0;font-size:.74rem;line-height:1.6;color:#cfe6ee}.jnl-sdk .jv-lgm button:focus-visible,.jnl-sdk .jv-lgm input:focus-visible,.jnl-sdk .jv-lgo:focus-visible{outline:3px solid #e9c46a;outline-offset:2px}'
    + 'html.jnl-lgm-on .jnl-nzf{display:none!important}.jnl-lgf .jv-lg span{flex:0 1 auto}.jnl-lgf .jv-lg bdi{font-weight:800}.jnl-lgf .lg-yes,.jnl-lgf .lg-back{background:#6E1230;border-color:#e9c46a}.jnl-lgf .lg-yes,.jnl-lgf .lg-no,.jnl-lgf .lg-x{width:40px;padding:0}'
    + '.jnl-cap{min-height:54px;margin-top:10px;display:flex;align-items:flex-start;justify-content:center;gap:8px}'
    + '.jnl .jnl-cap .mig-cc{position:relative;left:auto;right:auto;bottom:auto;top:auto;transform:none;max-width:100%;flex:0 1 auto;z-index:auto}.jnl .jnl-cap .mig-ccbtn{position:static;flex:none;align-self:center}'
    + '.jnl-tip{margin-top:4px;font-size:.8rem;line-height:1.8;color:#cfe6ee;text-align:center;text-shadow:0 1px 2px rgba(0,0,0,.85)}'
    + '.jnl-toast{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);z-index:4;background:rgba(4,18,26,.92);color:#dff7ff;border:1px solid rgba(120,220,255,.45);border-radius:12px;padding:7px 14px;font-size:.84rem;font-weight:700;pointer-events:none;opacity:0;transition:opacity .3s;max-width:90%;text-align:center}.jnl-toast.on{opacity:1}'
    /* full screen: the video alone (the whole page goes full screen, so the captions and the hologram stay visible) */
    + '.jnl.fs{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);grid-template-areas:"me";justify-items:center;--jnl-vh:calc(100vh - 140px);--jnl-w:min(calc(var(--jnl-vh) * 1.5),calc(100vw - 28px))}'
    + '.jnl.fs .jnl-scr,.jnl.fs .jnl-tip{display:none!important}'
    + '.jnl-note{position:fixed;z-index:2147483001;left:50%;bottom:22px;transform:translateX(-50%);max-width:min(92vw,520px);background:#04121a;color:#dff7ff;border:1px solid rgba(120,220,255,.5);border-radius:14px;padding:10px 16px;font:700 .88rem/1.7 Cairo,Tajawal,Tahoma,sans-serif;box-shadow:0 18px 40px -16px rgba(0,0,0,.6);text-align:center}'
    + '@media (max-height:760px){.jnl-tip{display:none}}'
    /* stacked (phones, tablets in portrait, 4:3 screens): the video first, as large as the screen allows; the screen under it (scroll, or
       the «الشاشة» button); the call bar's «الفيديو» button scrolls back up */
    + '@media (max-width:820px),(max-aspect-ratio:3/2){.jnl{display:block;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:10px;--jnl-vh:min(75vh,calc(100vh - 150px));--jnl-w:min(calc(100vw - 20px),calc(var(--jnl-vh) * 1.5))}'
    + '.jnl-me{margin:0 auto;overflow:visible;justify-content:flex-start;min-height:calc(100vh - 20px)}.jnl-hd .sw,.jnl-bar .tv{display:inline-block}'
    + '.jnl-scr{height:calc(100vh - 20px);margin-top:12px}'
    + '.jnl-toast{position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);bottom:auto}.jnl.fs{overflow:hidden}.jnl.fs .jnl-me{min-height:0}'
    + '.jnl-hd .sw.new{animation:jnlPing 1.2s ease 3}@keyframes jnlPing{50%{box-shadow:0 0 0 6px rgba(120,220,255,.35)}}}'
    + '@media (max-width:820px){.jnl{--jnl-vh:calc(100vh - 150px);--jnl-w:calc(100vw - 20px)}.jnl.fs{--jnl-vh:calc(100vh - 120px);--jnl-w:calc(100vw - 20px)}.jnl-tip{display:none}.jnl-hd p,.jnl-hd .role,.jnl-hd .lb{display:none}.jnl-hd h3{font-size:.95rem}.jnl-hd .acts button{min-width:38px;padding:5px 9px}'
    + '.jnl .jnl-cap .mig-cc{font-size:.9rem;line-height:1.6;padding:6px 12px 7px}'
    + '.jnl-bar{font-size:.78rem;padding:7px 9px}.jnl-bar .go{display:none}'
    + '}'
    + '@supports (height:100svh){@media (max-width:820px){.jnl{--jnl-vh:calc(100svh - 150px)}.jnl.fs{--jnl-vh:calc(100svh - 120px)}.jnl-me{min-height:calc(100svh - 20px)}.jnl-scr{height:calc(100svh - 20px)}}}'
    + '@media (prefers-reduced-motion:reduce){.jnl-hd .sw.new,.jnl-sdk .jv-go i,.jnl-sdk .jv-st.wait::before{animation:none}.jnl-sdk video,.jnl-sdk .jv-pst{transition:none}}';
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  var ov = null, frame = null, title = null, toast = null, pending = null, tt = 0, persona = "maryam", SID = "", sessT0 = 0, NUDGE = "";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function say(msg) { if (!toast) return; toast.textContent = msg; toast.classList.add("on"); clearTimeout(tt); tt = setTimeout(function () { toast.classList.remove("on"); }, 2600); }
  /* the site's language is shared through localStorage "mig-lang" (data/i18n.js); ?lang=en is only added when that is not available
     (on the clean-URL build ?lang=en answers with a 301 that can drop the page into its SEO twin) */
  function lsLang() { try { return localStorage.getItem("mig-lang") || ""; } catch (e) { return ""; } }
  function withLang(u) { if (!EN || /[?&]lang=en\b/.test(u) || (CLEAN && lsLang() === "en")) return u; return u.replace(/^([^#]*)/, function (p) { return p + (p.indexOf("?") > -1 ? "&" : "?") + "lang=en"; }); }
  function build() {
    var name = pName(), D2 = EN ? "ltr" : "rtl", pp = P(), scrN = T(pp.screen[0], pp.screen[1]);
    ov = document.createElement("div"); ov.className = "jnl"; ov.setAttribute("translate", "no"); ov.dir = "ltr"; ov.setAttribute("data-persona", persona); ov.setAttribute("data-mode", "sdk");
    ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", T("مكالمة فيديو مع ", "Video call with ") + name);
    ov.innerHTML = '<aside class="jnl-me">'
      + '<div class="jnl-hd" dir="' + D2 + '"><div class="who"><div class="nm"><h3>' + esc(name) + '<span class="role"> · ' + T(pp.role[0], pp.role[1]) + '</span></h3><p>' + T(pp.langs[0], pp.langs[1]) + '</p></div></div>'
      + '<div class="acts"><button type="button" class="sw" title="' + esc(scrN) + '" aria-label="' + esc(scrN) + '">🖥️<span class="lb"> ' + T("الشاشة", "Screen") + '</span></button><button type="button" class="fsb" aria-pressed="false" title="' + esc(T("ملء الشاشة", "Full screen")) + '" aria-label="' + esc(T("ملء الشاشة", "Full screen")) + '">⛶<span class="lb"> ' + T("ملء الشاشة", "Full screen") + '</span></button><button type="button" class="x">✕ ' + T("إنهاء", "End") + '</button></div></div>'
      + '<div class="v">' + sdkHtml(name) + '</div>'
      + '<div class="jnl-cap" dir="' + D2 + '"></div>'
      + '<div class="jnl-tip" dir="' + D2 + '">' + T(pp.tip[0], pp.tip[1]) + '</div></aside>'
      + '<section class="jnl-scr"><div class="jnl-bar" dir="' + D2 + '"><b>🖥️ ' + scrN + ' — <span class="jnl-t"></span></b><button type="button" class="tv">🎥 ' + T("الفيديو", "Video") + '</button><button type="button" class="go">' + T("افتح الصفحة هذي", "Open this page") + '</button><button type="button" class="x">✕ ' + T("إنهاء", "End") + '</button></div><iframe title="' + esc(scrN) + '"></iframe><div class="jnl-toast" role="status" aria-live="polite"></div></section>';
    document.body.appendChild(ov);
    frame = ov.querySelector("iframe"); title = ov.querySelector(".jnl-t"); toast = ov.querySelector(".jnl-toast");
    frame.addEventListener("load", onLoad);
    [].forEach.call(ov.querySelectorAll(".x"), function (x) { x.onclick = close; });
    var uT = 0, lastTop = 0, mark = function () { uT = Date.now(); };
    ["touchstart", "touchmove", "wheel", "pointerdown", "keydown"].forEach(function (n) { ov.addEventListener(n, mark, { passive: true }); });
    ov.addEventListener("scroll", function () { if (Date.now() - uT < 1500) { lastTop = ov.scrollTop; return; } if (Math.abs(ov.scrollTop - lastTop) > 2) ov.scrollTop = lastTop; }, { passive: true });
    /* «افتح الصفحة هذي»: the call ends and this tab goes to the page */
    ov.querySelector(".go").onclick = function () {
      var u = ""; try { u = frame.contentWindow.location.href; } catch (e) {}
      close(); if (u) location.href = u;
    };
    clearInterval(scrT); scrT = setInterval(scrHook, 200);
    ov.querySelector(".fsb").onclick = function () { fullscreen(!ov.classList.contains("fs")); };
    ov.querySelector(".sw").onclick = function () { this.classList.remove("new"); var s2 = ov.querySelector(".jnl-scr"); if (s2) try { s2.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { s2.scrollIntoView(); } };
    ov.querySelector(".tv").onclick = function () { try { ov.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { ov.scrollTop = 0; } };
    /* her round headshot beside the name (the same face as the live video) */
    var im = new Image(); im.onload = function () { var h = ov && ov.querySelector(".jnl-hd .who"); if (h && !h.querySelector("img")) { var c = im.cloneNode(); c.alt = ""; h.insertBefore(c, h.firstChild); } }; im.src = pp.head;
    mountSdk();
  }

  /* ---------- the holographic screens (data/holo.js), as in the Egypt calls ----------
     1) the call starts → the laptop opens and its screens show the platform's sections
     2) when he/she TALKS about a section (tenders, RFQs, projects, export markets…) that page opens on the shared screen with its
        hologram — once per section per call, one every 9 s at most, never right after a real tool call (the engine's own tools win) */
  var HT = { sec: {}, t: 0, tool: 0, buf: {}, t0: 0 };
  var HTOP = [
    ["tenders", /مناقص|\btenders?\b/i],
    ["rfqs", /طلبات?\s+(ال)?(عروض|تسعير|أسعار|اسعار)|عروض\s+(ال)?(أسعار|اسعار)|\bRFQs?\b/i],
    ["projects", /مشاريع|مشروعات|\bprojects\b/i],
    ["cities", /مناطق\s+(ال)?(صناعي|حر)|المنطقة\s+ال(صناعية|حرة)|\b(free|industrial)\s+zones?\b/i],
    ["export-market", /تصدير|أسواق|اسواق|\bexport/i],
    ["winners", /ترسي|\bawards?\b|\bwinners\b/i],
    ["factories", /مصانع|\bfactories\b/i],
    ["suppliers", /موردين|\bsuppliers\b/i],
    ["market", /منتجات|\bproducts\b/i],
    ["radar", /فرص(?!ة سعيدة)|\bopportunit/i],
    ["register", /باقات|الباقة|التسجيل|\bplans\b|\bregist/i]
  ];
  function holoOn() { return !!(window.MIGHOLO && MIGHOLO.act); }
  /* a server tool's start (webhook arguments arrive nested: {bodyParams:{…}}). In the call the holo cards on the video show the search
     tools (data/call-holo.js), and data/holo.js leaves them to the cards (MIG_CALL_HOLO.owns) */
  function holoTool(n, a) { if (!n || !/^(maryam|jassim)_/.test(n) || !holoOn()) return; a = a || {}; if (a.bodyParams && typeof a.bodyParams === "object") a = a.bodyParams; try { MIGHOLO.act(n, a, { who: persona }); } catch (e) {} }
  function holoWelcome() {
    HT = { sec: {}, t: 0, tool: 0, buf: {}, t0: Date.now() };
    if (!holoOn() || !MIGHOLO.show) return;
    var L = function (p) { try { return withLang(url(p)); } catch (e) { return p; } };
    var items = [{ title: T("دليل المصانع والشركات في قطر", "Qatar factory & company directory"), sub: T("ابحث بالمنتج أو النشاط أو البلدية", "Search by product, activity or municipality"), href: L("factories.html") },
      { title: T("المناقصات وطلبات عروض الأسعار", "Tenders and requests for quotation"), sub: T("في قطر والخليج والأسواق الخارجية", "In Qatar, the Gulf and markets abroad"), href: L("tenders.html") },
      { title: T("التسجيل والباقات", "Registration and plans"), sub: T("سجّل منشأتك وابدأ توصل للمشترين", "Register your company and start reaching buyers"), href: L("register.html") }];
    var steps = [T("فتحت شاشة المنصة", "Opened the platform screen"), T("قول لي شنو تدوّر عليه وأنا أفتحه لك", "Tell me what you need and I'll open it")];
    try { MIGHOLO.show({ who: persona, kind: "welcome", title: persona === "jassim" ? T("@@ADVISOR_AR@@ فتح لك المنصة", "@@ADVISOR_EN@@ opened the platform for you") : T("@@ASSISTANT_AR@@ فتحت لك المنصة", "@@ASSISTANT_EN@@ opened the platform for you"), steps: steps, items: items, done: true }); } catch (e) {}
  }
  function holoTopic(text) {
    if (!holoOn() || !frame || !text) return;
    var now = Date.now(); if (now - HT.t < 9000 || now - HT.tool < 25000 || now - HT.t0 < 1500) return;
    var best = null, bi = 1e9;
    for (var i = 0; i < HTOP.length; i++) { var h = HTOP[i]; if (HT.sec[h[0]]) continue; var m = h[1].exec(text); if (m && m.index < bi) { bi = m.index; best = h[0]; } }
    if (!best) return;
    HT.sec[best] = 1; HT.t = now;
    run("maryam_navigate", { page: best }, { topic: 1 }); /* he only TALKS about it: the screen changes, the «الشاشة» button pings — the call never scrolls away from him (review 2026-11-19 #16) */
  }
  /* the call's DOM events → its handlers (the SDK's events re-dispatched by sdkFire, as the widget's own) */
  var SRV = {}; /* a server tool's arguments by toolCallId: maryam_lookup's answer does not repeat its words (lookupDone) */
  function wire(el) {
    el.addEventListener("anam-agent:tool-call-started", function (e) { var d = e.detail || {}; HT.tool = Date.now(); try { scrMark(d); } catch (x) {} if (d.toolType && d.toolType !== "client") { if (d.toolCallId) SRV[d.toolCallId] = d.arguments || {}; holoTool(d.toolName, d.arguments || {}); return; } run(d.toolName, d.arguments || {}); });
    /* what a maryam_lookup found goes on the screen at once (lookupDone) */
    el.addEventListener("anam-agent:tool-call-completed", function (e) { try { lookupDone(e.detail || {}); } catch (x) {} });
    el.addEventListener("anam-agent:session-started", function (e) { SID = String((e.detail && e.detail.sessionId) || ""); sessT0 = Date.now(); holoWelcome(); if (NUDGE) nudge(NUDGE, 0); });
  }

  /* ---------- the live call through the Anam JS SDK (no third-party mark in the video) ---------- */
  var LV = null, LVN = 0, VIDN = 0, sdkP = null, sdkBad = 0;
  function sdkBox() { return ov ? ov.querySelector(".jnl-sdk") : null; }
  function sdkName() { return pName(); }
  function sdkHtml(name) {
    var D2 = EN ? "ltr" : "rtl";
    /* before / after the call she waits in the office: the same cut-out as her standing figure on the page */
    var pp = P(), body = pp.fig, wh = pp.desk ? ' width="1152" height="768"' : ' width="560" height="750"';
    var ai = T(pp.ai[0], pp.ai[1]);
    var mic = T("اكتم المايكروفون", "Mute microphone"), ph = T("اكتب بأي لغة…", "Any language…"), snd = T("أرسل", "Send"), end = T("إنهاء المكالمة", "End call"), lgh = langHead();
    return '<div class="jnl-sdk' + (pp.desk ? " desk" : "") + '" data-p="' + esc(persona) + '" data-state="idle" dir="' + D2 + '" role="group" aria-label="' + esc(ai) + '">'
      + '<img class="jv-pst" src="' + esc(body) + '"' + wh + ' alt="' + esc(name) + '" decoding="async">'
      + '<video id="jnlVid' + (++VIDN) + '" autoplay playsinline aria-label="' + esc(T("الفيديو المباشر: ", "Live video: ") + name) + '"></video><canvas class="jv-key" aria-hidden="true"></canvas>'
      + '<div class="jv-ai" translate="no"><i aria-hidden="true"></i><span>' + esc(ai) + '</span></div>'
      + '<div class="jv-st" role="status" aria-live="polite"></div>'
      + '<div class="jv-acts"><button type="button" class="jv-go"><i aria-hidden="true"></i><span>' + esc(T("ابدأ الكلام مع ", "Start talking to ") + name) + '</span></button>'
      + '<button type="button" class="jv-go2" hidden>⌨️ ' + esc(T("كمّل كتابة بدون مايكروفون", "Continue by typing (no microphone)")) + '</button><button type="button" class="jv-lgo" hidden title="' + esc(lgh) + '" aria-label="' + esc(lgh) + '">🌐</button></div>'
      + '<div class="jv-ctl" hidden><button type="button" class="jv-mic" aria-pressed="false" title="' + esc(mic) + '" aria-label="' + esc(mic) + '">🎙️</button><button type="button" class="jv-lang" hidden aria-haspopup="dialog" aria-expanded="false" title="' + esc(lgh) + '" aria-label="' + esc(lgh) + '">🌐</button>'
      + '<form novalidate><input type="text" maxlength="500" autocomplete="off" enterkeyhint="send" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '"><button type="submit" class="jv-snd" title="' + esc(snd) + '" aria-label="' + esc(snd) + '">➤</button>'
      + '</form>'
      + '<button type="button" class="jv-end" title="' + esc(end) + '" aria-label="' + esc(end) + '">✕</button></div></div>';
  }
  function mountSdk() {
    var bx = sdkBox(); if (!bx) return;
    wire(bx);
    bx.querySelector(".jv-go").onclick = function () { var f = bx.__go; bx.__go = null; if (f) f(); else sdkStart(false); };
    bx.querySelector(".jv-go2").onclick = function () { bx.__go = null; sdkStart(true); };
    bx.querySelector(".jv-end").onclick = function () { sdkStop("user"); };
    bx.querySelector(".jv-mic").onclick = sdkMute;
    bx.querySelector(".jv-lang").onclick = bx.querySelector(".jv-lgo").onclick = function () { langMenu(!LG.menu); }; /* 🌐 */
    var f = bx.querySelector(".jv-ctl form"), inp = f.querySelector("input");
    f.onsubmit = function (e) { if (e && e.preventDefault) e.preventDefault(); var v = inp.value.trim(); if (!v) return; if (sdkSay(v)) inp.value = ""; else say(T("لحظة — المكالمة بعدها تتوصل", "One moment — the call is still connecting")); };
    var v = bx.querySelector("video");
    v.addEventListener("playing", function () { if (LV && !LV.closed && LV.client) { LV.playing = true; bx.classList.add("on"); if (LV.stand) keyOn(); } });
    sdkUi("idle");
    loadSdk().then(null, function () {}); /* warm the cache while the visitor looks at the call screen; nothing is started */
  }
  /* the call's own states: idle (photo + «ابدأ»), connecting, live, ended / error (photo, the reason, «ابدأ» again when it can help) */
  function sdkUi(state, msg, opt) {
    var bx = sdkBox(); if (!bx) return; opt = opt || {};
    bx.setAttribute("data-state", state); if (state !== "live" && state !== "connecting") { bx.classList.remove("on"); micDrop(); } /* the call is over: our microphone is released */
    var st = bx.querySelector(".jv-st"); st.textContent = msg || ""; st.classList.toggle("wait", state === "connecting");
    var a0 = bx.querySelector(".jv-acts"), go = bx.querySelector(".jv-go span");
    a0.hidden = state === "connecting" || state === "live" || !!opt.noRetry;
    go.textContent = opt.go || (state === "idle" ? T("ابدأ الكلام مع ", "Start talking to ") + sdkName() : T("ابدأ مكالمة جديدة", "Start a new call"));
    bx.__go = opt.act || null;
    bx.querySelector(".jv-go2").hidden = !opt.typing;
    bx.querySelector(".jv-ctl").hidden = state !== "live";
    updCtl();
  }
  function updCtl() {
    var bx = sdkBox(), me = LV; if (!bx) return;
    var mic = bx.querySelector(".jv-mic"), inp = bx.querySelector(".jv-ctl input"), snd = bx.querySelector(".jv-snd"), ok = !!(me && me.ready && !me.closed), txt = ok && !!me.dc, mu = !!(me && me.muted);
    var ml = mu ? T("شغّل المايكروفون", "Unmute microphone") : T("اكتم المايكروفون", "Mute microphone");
    mic.hidden = !!(me && me.textOnly); mic.disabled = !ok || !!(me && me.micDenied); mic.textContent = mu ? "🔇" : "🎙️"; mic.title = ml; mic.setAttribute("aria-label", ml); mic.setAttribute("aria-pressed", mu ? "true" : "false");
    inp.disabled = !txt; snd.disabled = !txt;
    var ph = me && me.micDenied && !me.textOnly ? T("المايكروفون مقفل — اكتب رسالتك هنا…", "Microphone blocked — type your message here…") : inp.clientWidth >= 220 ? T("اكتب رسالتك بأي لغة…", "Type a message in any language…") : T("اكتب بأي لغة…", "Any language…"); /* 🌐 any language; short where the 🌐 button leaves a narrow box (390 px) */
    if (inp.placeholder !== ph) { inp.placeholder = ph; inp.setAttribute("aria-label", ph); }
    nzChip(); langUi();
  }
  /* the stand:true session's avatar stands on a plain chroma-green background: each frame is drawn into the canvas over the video with
     the green made transparent (soft edge, green spill removed), so she stands in the office instead of a green rectangle. The canvas
     keeps the frame's proportions (it covers the stage like the video: object-fit cover), at most KEY_H px tall; a frame that cannot be
     read (a tainted canvas) turns the key off and the plain video shows. The same keying as her call on the page used before. */
  var K = { on: false, raf: 0, ctx: null, w: 0, h: 0, cv: null, vid: null }, KEY_H = 540;
  function keyFrame() {
    K.raf = 0;
    if (!K.on) return;
    var vid = K.vid, cv = K.cv;
    if (vid && cv && vid.readyState >= 2 && vid.videoWidth) {
      var vw0 = vid.videoWidth, vh0 = vid.videoHeight, H = Math.min(KEY_H, vh0), W = Math.round(vw0 * H / vh0);
      if (W !== K.w || H !== K.h) { cv.width = W; cv.height = H; K.w = W; K.h = H; }
      try {
        K.ctx.drawImage(vid, 0, 0, vw0, vh0, 0, 0, W, H);
        var im = K.ctx.getImageData(0, 0, W, H), d = im.data, i, r, g, b, m, x;
        for (i = 0; i < d.length; i += 4) {
          r = d[i]; g = d[i + 1]; b = d[i + 2]; m = r > b ? r : b; x = g - m;
          if (x > 70) d[i + 3] = 0;
          else if (x > 22) { d[i + 3] = Math.round(255 * (70 - x) / 48); d[i + 1] = m; }
          else if (x > 0) d[i + 1] = m;
        }
        K.ctx.putImageData(im, 0, 0);
      } catch (e) { keyOff(); return; }
    }
    K.raf = requestAnimationFrame(keyFrame);
  }
  function keyOn() {
    var bx = sdkBox(); if (K.on || !bx || !window.requestAnimationFrame) return;
    K.cv = bx.querySelector("canvas.jv-key"); K.vid = bx.querySelector("video");
    if (!K.cv || !K.cv.getContext) return;
    try { K.ctx = K.cv.getContext("2d", { willReadFrequently: true }); } catch (e) { K.ctx = null; }
    if (!K.ctx) return;
    K.on = true; bx.classList.add("key"); K.raf = requestAnimationFrame(keyFrame);
  }
  function keyOff() { K.on = false; if (K.raf) cancelAnimationFrame(K.raf); K.raf = 0; var bx = sdkBox(); if (bx) bx.classList.remove("key"); }

  /* the pinned SDK, loaded once (SRI; jsDelivr, then the same bytes from unpkg); when neither loads, this page does not try again for
     10 minutes (the next «ابدأ» says so at once instead of waiting for the CDNs again) */
  function warm() {}
  function loadSdk() {
    if (window.anam && typeof window.anam.createClient === "function") return Promise.resolve(window.anam);
    if (sdkP) return sdkP;
    if (sdkBad && Date.now() - sdkBad < 600000) return Promise.reject({ code: "sdk_load" });
    sdkP = new Promise(function (res, rej) {
      var i = 0;
      (function next() {
        if (i >= SDK_URLS.length) { sdkP = null; sdkBad = Date.now(); rej({ code: "sdk_load" }); return; }
        var sc = document.createElement("script"), done = false, tm = 0;
        var fail = function () { if (done) return; done = true; clearTimeout(tm); sc.onload = sc.onerror = null; if (sc.parentNode) sc.parentNode.removeChild(sc); next(); };
        sc.src = SDK_URLS[i++]; sc.integrity = SDK_SRI; sc.crossOrigin = "anonymous"; sc.referrerPolicy = "no-referrer"; sc.async = true; sc.setAttribute("data-anam-sdk", SDK_V);
        sc.onload = function () { if (done) return; if (window.anam && typeof window.anam.createClient === "function") { done = true; clearTimeout(tm); res(window.anam); } else fail(); };
        sc.onerror = fail; tm = setTimeout(fail, 15000);
        document.head.appendChild(sc);
      })();
    });
    return sdkP;
  }
  /* POST /api/maryam/session {persona, lang} → {sessionToken, persona, stand}; anything that is not the platform's JSON (a static
     preview) = "unavailable" */
  function sessToken() {
    return new Promise(function (res, rej) {
      if (!window.fetch) { rej({ code: "unavailable" }); return; }
      var fin = false, h = { "Content-Type": "application/json", Accept: "application/json" };
      var tm = setTimeout(function () { if (!fin) { fin = true; rej({ code: "timeout" }); } }, 15000);
      /* @@ADVISOR_EN@@: the member's own sign-in (data/mig-api.js keeps its token) — the server decides who may talk to him */
      if (P().auth) { var tk = ""; try { tk = window.MIGAPI && MIGAPI.token ? MIGAPI.token() : localStorage.getItem("mig-tok") || ""; } catch (e) { tk = ""; } if (tk) h.Authorization = "Bearer " + tk; }
      fetch(API_BASE + P().api, { method: "POST", headers: h, body: JSON.stringify({ persona: persona, lang: EN ? "en" : "ar" }), credentials: "same-origin", cache: "no-store" }).then(function (r) {
        if ((r.headers.get("content-type") || "").toLowerCase().indexOf("json") < 0) throw { code: "unavailable", status: r.status };
        return r.json().then(function (j) {
          if (!r.ok || !j || typeof j.sessionToken !== "string" || !j.sessionToken) throw { code: String((j && (j.code || j.error)) || "http_" + r.status), status: r.status, retry_after: j && j.retry_after, error: String((j && j.error) || ""), plans: String((j && j.plans) || "") };
          return j;
        });
      }).then(function (j) { if (fin) return; fin = true; clearTimeout(tm); res(j); }, function (e) { if (fin) return; fin = true; clearTimeout(tm); rej(e && e.code ? e : { code: "network" }); });
    });
  }

  function sdkStart(textOnly) {
    try { if (window.MIGCAPTIONS) MIGCAPTIONS.speaker = T(P().name[0], P().name[1]); } catch (e) {} /* the captions name the persona who speaks (@@ADVISOR_EN@@ / Faisal on the advisor page) */
    if (!sdkBox() || (LV && !LV.closed)) return;
    var me = { gen: ++LVN, st: "connecting", client: null, sid: "", ready: false, dc: false, playing: false, closed: false, stopped: false, stopReason: "", textOnly: !!textOnly, muted: false, micDenied: false, seen: {}, msgN: 0, max: CAP_MIN * 60, timers: [], connT: 0, own: {}, stand: false };
    LV = me; tmStart(me); sdkUi("connecting", connMsg(me));
    nzPrep(me); /* noise guard: the audio meter + our own microphone request start inside this tap, while the token is minted */
    /* the token is asked for at once, BESIDE the SDK download; a token minted for a call whose SDK then fails to load is simply not used.
       When the SDK already failed to load in this page (sdkBad: loadSdk refuses at once for 10 minutes) no token is asked for at all —
       every minted token counts in the platform's daily cap and the per-network hourly limit */
    var tok = function () { return sessToken().then(function (j) { tmMark(me, "token"); return j; }, function (e) { tmMark(me, "token"); throw e; }); };
    var tokP = sdkBad && Date.now() - sdkBad < 600000 ? null : tok();
    if (tokP) tokP.then(null, function () {}); /* answered below once the SDK is there; never an unhandled rejection while it loads */
    me.timers.push(setTimeout(function () { sdkSlow(me); }, SLOW_MS));
    loadSdk().then(function (A) {
      tmMark(me, "sdk");
      if (LV !== me) return;
      (tokP || tok()).then(function (j) {
        if (LV !== me || me.stopped) return;
        me.max = maxOf(j); me.stand = j.stand === true; /* her chroma-green avatar: keyed over the office (keyOn) */
        sdkRun(me, A, j.sessionToken);
      }, function (e) { if (LV === me) sdkRefused(me, e || {}); });
    }, function () { if (LV === me) { me.closed = true; me.st = "error"; sdkClear(me); sdkUi("error", T("ما قدرنا نحمّل المكالمة. تأكد من الإنترنت وجرّب مرة ثانية.", "The call could not load. Check your connection and try again."), { go: T("جرّب مرة ثانية", "Try again") }); } });
  }
  /* ---------- where the start of a call goes (the Egypt measure: the screen must never stay on «نوصلك…» without a word) ----------
     marks in ms after the «ابدأ» tap (performance.now()): token (the Worker answered; its own split is the Server-Timing header, kept in
     `server`), sdk (the Anam SDK is loaded — fetched beside the token now), mic (our microphone answered), stream (the session starts:
     streamToVideoElement), connected (WebRTC is up), ready (SESSION_READY), video (first frames), play (the video plays), voice (the first
     words of her greeting arrive). MARYAM_CALL.timing() = the last call's marks; a "mig:live-timing" event carries them at «ready» and
     «voice». After SLOW_MS without a session the status says the connection is slow instead of a frozen «نوصلك…» (never over the
     browser's microphone question). Nothing of it leaves the page. */
  var SLOW_MS = 10000, TM = null; /* Anam: a call's setup is usually 4-5 s and can reach 10 s — «slow» only after that */
  var PERF = window.performance && typeof window.performance.now === "function" ? function () { return window.performance.now(); } : function () { return Date.now(); };
  function tmStart(me) { TM = me.tm = { t0: PERF(), persona: persona, marks: {}, server: "" }; }
  function tmMark(me, k) {
    var t = me && me.tm; if (!t || t.marks[k] != null) return;
    t.marks[k] = Math.round(PERF() - t.t0);
    if (k === "ready" || k === "voice") { try { window.dispatchEvent(new CustomEvent("mig:live-timing", { detail: tmOut(t) })); } catch (e) {} }
  }
  /* a browser whose stream → connected took over 8 s starts its next calls through Anam's TURN relay for 30 days (localStorage
     "mig-jnl-relay" = until when); a relay start that fails drops it (relayDrop: a network that blocks TURN / TLS never fails every call) */
  function relayMem() { var v = 0; try { v = +localStorage.getItem("mig-jnl-relay") || 0; if (v && v <= Date.now()) { localStorage.removeItem("mig-jnl-relay"); v = 0; } } catch (e) { v = 0; } return v > Date.now(); }
  function relaySlow(me) { var t = me.tm && me.tm.marks; if (me.relay || !t || t.stream == null || t.connected == null || t.connected - t.stream <= 8000) return; try { localStorage.setItem("mig-jnl-relay", String(Date.now() + 30 * 864e5)); } catch (e) {} }
  function relayDrop(me) { if (me && me.relay) { try { localStorage.removeItem("mig-jnl-relay"); } catch (e) {} } }
  function tmOut(t) { var o = { persona: t.persona, server: t.server }; for (var k in t.marks) if (t.marks.hasOwnProperty(k)) o[k] = t.marks[k]; return o; }
  function connMsg(me) {
    var slow = !!(me && me.tm && PERF() - me.tm.t0 >= SLOW_MS);
    return slow ? T("بعدنا نوصلك بـ" + sdkName() + "… الاتصال بطيء شوي، خلك معنا", "Still connecting you to " + sdkName() + "… the connection is a little slow, please stay with us")
      : T("لحظات، نوصلك بـ" + sdkName() + "…", "Connecting you to " + sdkName() + "…");
  }
  function sdkSlow(me) { if (LV === me && !me.ready && !me.closed && !me.stopped && !me.micAsk) sdkUi("connecting", connMsg(me)); }
  function sdkRun(me, A, token) {
    var bx = sdkBox(), vid = bx && bx.querySelector("video"), E = A.AnamEvent || {}, c = null;
    if (!vid) return;
    /* the token starts ONE session (maxSessions 1 on the Worker): no SDK retries with it; the visitor's «جرّب تاني» gets a new token */
    var opts = { metrics: { disableClientMetrics: true }, api: { retry: { maxAttempts: 1 } } };
    if (me.textOnly) opts.disableInputAudio = true;
    /* a network that blocks UDP can hold the first frames for many seconds before the SDK's own fallback: window.MARYAM_CALL_RELAY = 1 (set
       by a page, or in the console before «ابدأ») sends the media through Anam's TURN relay from the start (Anam docs: Client Options,
       rtcConfiguration.iceTransportPolicy "relay") — off by default; MARYAM_CALL.timing() shows whether stream → connected was the slow part */
    var rl = String(window.MARYAM_CALL_RELAY) === "1" || relayMem(); /* + a browser whose last start stalled (relaySlow) */
    if (rl) opts.rtcConfiguration = { iceTransportPolicy: "relay" };
    me.relay = rl;
    try { c = A.createClient(token, opts); } catch (e) { sdkFail(me, "start"); return; }
    me.client = c;
    var on = function (k, fn) { if (E[k]) c.addListener(E[k], function (a, b) { if (LV !== me || me.closed) return; try { fn(a, b); } catch (x) {} }); };
    spkWire(me, on); /* is she speaking (MARYAM_CALL.speaking: the holo cards wait for her words) */
    me.nz = me.nz || nzNew(); nzWire(me, on); /* «وضع الدوشة» */
    langWire(me, on); /* 🌐 this tab's choice, applied / refused */
    on("MIC_PERMISSION_PENDING", function () { if (!me.ready) { me.micAsk = true; sdkUi("connecting", micAskTx() + sdkName()); } });
    on("MIC_PERMISSION_GRANTED", function () { if (me.micAsk) { me.micAsk = false; if (!me.ready && !me.closed) sdkUi("connecting", connMsg(me)); } });
    /* the SDK keeps the call without a microphone: the text box still works */
    on("MIC_PERMISSION_DENIED", function () { me.micAsk = false; me.micDenied = true; updCtl(); say(T("المايكروفون مقفل لهذا الموقع — تقدر تكتب في الخانة تحت، أو تسمح بالمايكروفون من إعدادات المتصفح.", "The microphone is blocked for this site — you can type in the box below, or allow the microphone in your browser settings.")); });
    on("CONNECTION_ESTABLISHED", function () { tmMark(me, "connected"); relaySlow(me); });
    on("SESSION_READY", function (sid) {
      if (me.ready) return; /* once per call, even if the engine repeats it after a reconnect */
      clearTimeout(me.connT); me.ready = true; me.st = "live"; me.sid = String(sid || ""); me.t0 = Date.now(); tmMark(me, "ready"); sdkUi("live"); sdkTimers(me);
      sdkFire("session-started", { sessionId: me.sid });
    });
    on("DATA_CHANNEL_OPEN", function () { me.dc = true; updCtl(); if (NUDGE && me.ready) nudge(NUDGE, 0); });
    on("VIDEO_PLAY_STARTED", function () { me.playing = true; tmMark(me, "play"); var b = sdkBox(); if (b) b.classList.add("on"); if (me.stand) keyOn(); });
    on("VIDEO_STREAM_STARTED", function () { tmMark(me, "video"); setTimeout(function () { sdkPlay(me); }, 0); });
    /* complete messages, as the widget reports them (captions.js) */
    on("MESSAGE_HISTORY_UPDATED", function (msgs) {
      msgs = msgs || [];
      for (var i = me.msgN; i < msgs.length; i++) { var m = msgs[i] || {}; sdkFire("message-received", { role: m.role === "persona" ? "agent" : "user", content: String(m.content || "") }); }
      me.msgN = msgs.length;
    });
    /* what he/she is saying right now: the screens follow the words (holoTopic) */
    on("MESSAGE_STREAM_EVENT_RECEIVED", function (ev) { ev = ev || {}; if (ev.role !== "persona") return; tmMark(me, "voice"); var k = String(ev.id || "m"); HT.buf[k] = (HT.buf[k] || "") + String(ev.content || ""); holoTopic(HT.buf[k]); });
    on("TOOL_CALL_STARTED", function (d) { d = d || {}; sdkTool(me, d.toolName, d.toolType, d.arguments, d.toolCallId); });
    on("CLIENT_TOOL_EVENT_RECEIVED", function (d) { d = d || {}; sdkTool(me, d.eventName, "client", d.eventData, ""); }); /* older engines */
    /* the outcome of a tool call (the server webhook maryam_lookup included): the screen and the holo cards show what she got */
    on("TOOL_CALL_COMPLETED", function (d) { d = d || {}; sdkFire("tool-call-completed", { toolName: String(d.toolName || ""), toolType: String(d.toolType || ""), toolSubtype: String(d.toolSubtype || ""), toolCallId: String(d.toolCallId || ""), result: d.result, executionTime: d.executionTime }); });
    on("TOOL_CALL_FAILED", function (d) { d = d || {}; sdkFire("tool-call-failed", { toolName: String(d.toolName || ""), toolType: String(d.toolType || ""), toolCallId: String(d.toolCallId || ""), errorMessage: String(d.errorMessage || "") }); });
    /* the registration tools ANSWER @@ASSISTANT_EN@@ (CLIENT tools with awaitResult in Anam): what the form on the screen really shows — the fields
       it took, what the step still asks for, the step the wizard moved to, the platform's reference number — so she never says «تم» for
       something the page did not do. The DOM path (run) leaves these tools to the handler (me.own); the holo scenes still come from it */
    if (c.registerToolCallHandler) {
      P().own.forEach(function (tn) {
        try { c.registerToolCallHandler(tn, { onStart: function (pl) { var x = pl && pl.arguments; if (typeof x === "string") { try { x = JSON.parse(x); } catch (e) { x = {}; } } if (LV !== me || me.closed) return T("ما تم: المكالمة انقفلت.", "Not done: the call was closed."); return run(tn, x || {}, { own: 1 }); } }); me.own[tn] = 1; } catch (e) {}
      });
    }
    on("CONNECTION_CLOSED", function (code, details) { sdkClosed(me, String(code || ""), String(details || "")); });
    /* our own microphone (echo cancellation, noise suppression, voice isolation where offered) goes with the stream: the session starts
       once the browser answered (MIC_WAIT at most), else — or when ours failed — the SDK captures the microphone itself, as before */
    micFor(me).then(function (ms) {
      if (LV !== me || me.stopped || me.closed) { micStop(ms); return; } /* ✕ while the browser was asking */
      me.micUsed = ms ? (me.micDenied ? "none" : "own") : "sdk"; tmMark(me, "mic");
      /* no session after 45 s (the widget's own start-up limit): stop and say so */
      me.connT = setTimeout(function () { if (LV !== me || me.ready || me.closed) return; me.stopped = true; try { c.stopStreaming(); } catch (x) {} if (!me.closed) sdkFail(me, "start"); }, 45000);
      tmMark(me, "stream");
      var pr; try { pr = ms ? c.streamToVideoElement(vid.id, ms) : c.streamToVideoElement(vid.id); } catch (e) { pr = Promise.reject(e); }
      Promise.resolve(pr).then(function () { if (LV !== me || me.stopped) { try { c.stopStreaming(); } catch (x) {} } }, function () {
        try { c.stopStreaming(); } catch (x) {}
        if (LV === me && !me.closed) { if (me.stopped) { me.closed = true; sdkUi("idle"); } else sdkFail(me, me.micDenied ? "mic" : "start"); }
      });
    });
  }
  /* is she speaking: her text still streaming, or her voice still playing it (~75 ms a character after the text) */
  function spkWire(me, on) {
    var s = me.spk = { on: false, until: 0, user: false, userT: 0, id: "", t0: 0, n: 0 };
    on("MESSAGE_STREAM_EVENT_RECEIVED", function (ev) {
      ev = ev || {}; if (ev.role !== "persona") return;
      var id = String(ev.id || "");
      if (id !== s.id) { s.id = id; s.t0 = Date.now(); s.n = 0; }
      s.n += String(ev.content || "").length; s.on = !ev.endOfSpeech && !ev.interrupted;
      s.until = ev.interrupted ? Date.now() + 400 : Math.max(s.until, s.t0 + s.n * 75 + 700); /* the voice lags the text: ~75 ms a character */
    });
    on("USER_SPEECH_STARTED", function () { s.user = true; s.userT = Date.now(); });
    on("USER_SPEECH_ENDED", function () { s.user = false; s.userT = Date.now(); });
  }
  /* the session's length (Anam's own platform limit for one session is 2 hours) */
  function maxOf(j) { return Math.max(60, Math.min(7200, +(j && j.max_session_sec) || CAP_MIN * 60)); }

  function sdkPlay(me) {
    var bx = sdkBox(), v = bx && bx.querySelector("video"); if (!v || !v.paused || LV !== me || me.closed) return;
    var p; try { p = v.play(); } catch (e) { p = null; }
    if (p && p.then) p.then(null, function () {
      if (LV !== me || me.closed) return;
      var st = bx.querySelector(".jv-st"); st.classList.remove("wait"); st.textContent = T("اضغط على الفيديو عشان تسمع ", "Tap the video to hear ") + sdkName();
      bx.addEventListener("click", function once() { bx.removeEventListener("click", once); st.textContent = ""; try { var q = v.play(); if (q && q.then) q.then(null, function () {}); } catch (e) {} });
    });
  }
  function sdkFire(name, detail) {
    var el = sdkBox(); if (!el) return;
    var ev = null;
    try { ev = new CustomEvent("anam-agent:" + name, { detail: detail, bubbles: true, composed: true }); } catch (e) { try { ev = document.createEvent("CustomEvent"); ev.initCustomEvent("anam-agent:" + name, true, false, detail); } catch (x) { ev = null; } }
    if (ev) el.dispatchEvent(ev);
  }
  /* one tool call = one action, even when the engine reports it on both channels (dedicated event + legacy client event) */
  function sdkTool(me, name, type, args, id) {
    if (!name) return;
    if (typeof args === "string") { try { args = JSON.parse(args); } catch (e) { args = {}; } }
    args = args && typeof args === "object" ? args : {};
    var k = "", now = Date.now(); try { k = String(name) + "|" + JSON.stringify(args); } catch (e) { k = String(name); }
    if ((id && me.seen["#" + id]) || (me.seen[k] && now - me.seen[k] < 1500)) return;
    if (id) me.seen["#" + id] = now; me.seen[k] = now;
    sdkFire("tool-call-started", { toolName: String(name), toolType: type == null ? "" : String(type), toolCallId: id || "", arguments: args });
  }
  function sdkTimers(me) {
    var ms = me.max * 1000;
    if (me.max > 180) me.timers.push(setTimeout(function () { if (LV === me && !me.closed) say(T("⏳ باقي دقيقتين على نهاية المكالمة", "⏳ 2 minutes left in this call")); }, ms - 120000));
    me.timers.push(setTimeout(function () { if (LV === me && !me.closed) sdkStop("max"); }, ms));
  }
  function sdkClear(me) { clearTimeout(me.connT); for (var i = 0; i < me.timers.length; i++) clearTimeout(me.timers[i]); me.timers = []; nzEnd(me); keyOff(); }
  function sdkStop(reason) {
    var me = LV; if (!me) return;
    if (me.closed) return;
    me.stopped = true; if (!me.stopReason) me.stopReason = reason;
    var c = me.client;
    if (c) { try { var p = c.stopStreaming(); if (p && p.then) p.then(null, function () {}); } catch (e) {} }
    /* the SDK reports CONNECTION_CLOSED itself; a client that has not connected yet does not, so the call is closed here */
    if (!me.closed && (c || reason !== "close")) sdkClosed(me, "CONNECTION_CLOSED_CODE_NORMAL", "");
  }
  function sdkClosed(me, code, details) {
    if (me.closed) return;
    me.closed = true; me.st = "ended"; sdkClear(me); me.client = null;
    var bx = sdkBox(), v = bx && bx.querySelector("video"); if (bx) bx.classList.remove("on"); try { if (v) v.srcObject = null; } catch (e) {}
    if (!me.ready) { if (me.stopReason) sdkUi("idle"); else sdkFail(me, me.micDenied || /MICROPHONE/.test(code) ? "mic" : "start"); return; }
    sdkFire("session-ended", { sessionId: me.sid, reason: details || code });
    var maxed = me.stopReason === "max" || /max(imum)?.?(duration|length)/i.test(details);
    sdkUi("ended", maxed ? T("خلصت مدة المكالمة. تقدر تبدأ مكالمة جديدة.", "The call reached its time limit. You can start a new call.")
      : me.stopReason || /NORMAL|SERVER_CLOSED/.test(code) || !code ? T("انتهت المكالمة.", "The call has ended.") : T("انقطع الاتصال — تقدر تبدأ مكالمة جديدة.", "The connection dropped — you can start a new call."));
  }
  function sdkFail(me, why) {
    if (why === "start") relayDrop(me); /* a start through the relay failed: the next call tries without it */
    me.closed = true; me.st = "error"; sdkClear(me); me.client = null;
    if (why === "mic") {
      sdkUi("error", T("المايكروفون مقفل لهذا الموقع. اسمح به من إعدادات المتصفح وجرّب مرة ثانية، أو كمّل كتابة.", "The microphone is blocked for this site. Allow it in your browser settings and try again, or continue by typing."), { go: T("جرّب مرة ثانية", "Try again"), typing: true });
      return;
    }
    sdkUi("error", T("ما اكتمل الاتصال — جرّب مرة ثانية.", "The call could not connect — please try again."), { go: T("جرّب مرة ثانية", "Try again") });
  }
  /* the platform's answer when it gives no token (functions/_lib/session.js): said as it is */
  function sdkRefused(me, e) {
    var c = String(e.code || "");
    me.closed = true; me.st = "error"; sdkClear(me);
    /* @@ADVISOR_EN@@'s gate (functions/_lib/jassim.js): the platform's own words, with the way forward */
    if (c === "unauthorized" && P().auth) { sdkUi("error", T("سجّل الدخول بحسابك في المنصة أولاً عشان تكلّم @@ADVISOR_AR@@.", "Sign in with your platform account first to talk to @@ADVISOR_EN@@."), { go: T("تسجيل الدخول", "Sign in"), act: function () { if (window.MIGAPI && MIGAPI.open) MIGAPI.open({ why: "jassim" }).then(function () { sdkStart(false); }, function () {}); } }); return; }
    if ((c === "plan" || c === "plan_expired") && P().auth) { sdkUi("error", c === "plan_expired" ? T("انتهت مدة باقتك. جدّدها ويرجع لك @@ADVISOR_AR@@.", "Your plan has ended. Renew it and @@ADVISOR_EN@@ is back with you.") : T("@@ADVISOR_AR@@ مستشار أعضاء باقتي الشريك الأساسي والشريك الاستراتيجي.", "@@ADVISOR_EN@@ advises the Core Partner and Strategic Partner members."), { go: T("الباقات والترقية", "Plans & upgrade"), act: function () { close(); location.href = withLang("register.html#partner"); } }); return; }
    if (c === "member_cap") { sdkUi("error", T("وصلت لحد مكالمات اليوم مع @@ADVISOR_AR@@، نكمل باكر.", "You have reached today's calls with @@ADVISOR_EN@@ — let's continue tomorrow."), { noRetry: true }); return; }
    if (c === "jassim_off") { sdkUi("error", T("مكالمات @@ADVISOR_AR@@ بالفيديو تنفتح قريب جداً. تقدر تكتب لنا من صفحة التواصل.", "Video calls with @@ADVISOR_EN@@ open very soon. You can write to the platform from the contact page."), { go: "💬 " + T("صفحة التواصل", "Contact page"), act: waTeam }); return; }
    if (c === "maryam_off" || c === "persona_off" || c === "unavailable") { sdkUi("error", T("مكالمات " + pName() + " بالفيديو بتشتغل قريب جداً. تقدر تكتب لنا من صفحة التواصل.", "Video calls with " + pName() + " are coming very soon. You can write to the platform from the contact page."), { go: "💬 " + T("صفحة التواصل", "Contact page"), act: waTeam }); return; }
    if (c === "rate_limited") { sdkUi("error", T("انفتحت مكالمات فيديو كثير من نفس الشبكة هالساعة — جرّب مرة ثانية بعد شوي.", "Too many video calls from this network this hour — please try again a little later."), { go: T("جرّب مرة ثانية", "Try again") }); return; }
    if (c === "daily_cap") { sdkUi("error", T("مكالمات الفيديو المباشرة خلصت لليوم — جرّب مرة ثانية باكر.", "Today's live video calls are used up — please try again tomorrow."), { noRetry: true }); return; }
    if (c === "blocked" || c === "origin") { sdkUi("error", T("مكالمات الفيديو المباشرة غير متاحة من هذي الشبكة.", "Live video calls are not available from this network."), { noRetry: true }); return; }
    sdkUi("error", T("ما قدرنا نبدأ المكالمة. جرّب مرة ثانية.", "The call could not start. Please try again."), { go: T("جرّب مرة ثانية", "Try again") });
  }
  function waTeam() { try { if (WA_TEAM) window.open("https://wa.me/" + WA_TEAM + "?text=" + encodeURIComponent(T("مرحبا، أبي أستفسر عن منصة صنع في قطر", "Hello, I have a question about Made in Qatar Gate")), "_blank", "noopener"); else window.open("contact.html", "_blank", "noopener"); } catch (x) {} }
  /* a message typed in the call (the text box): only once the session can take it */
  function sdkSay(text) {
    var me = LV, t = String(text == null ? "" : text).trim().slice(0, 500);
    if (!t || !me || !me.client || !me.ready || !me.dc || me.closed) return false;
    try { me.client.sendUserMessage(t); } catch (e) { return false; }
    NZ.typed.push({ t: Date.now(), x: nzNorm(t) }); if (NZ.typed.length > 6) NZ.typed.shift(); /* a typed turn is never a noise interruption */
    langTyped(t); /* 🌐 a script only some languages write in: a suggestion, never a switch */
    sdkFire("message-sent", { content: t }); return true;
  }
  function sdkMute() {
    var me = LV; if (!me || !me.client || me.closed || me.textOnly) return;
    if (me.nz && me.nz.gate) me.muted = !me.muted; /* noisy-room mode holds the microphone while the persona talks: the button keeps the visitor's own choice, applied when it reopens */
    else { try { var s = me.muted ? me.client.unmuteInputAudio() : me.client.muteInputAudio(); me.muted = s && typeof s.isMuted === "boolean" ? s.isMuted : !me.muted; } catch (e) { return; } }
    sdkFire(me.muted ? "mic-muted" : "mic-unmuted", {}); updCtl();
  }
  /* ---------- «وضع الإزعاج» — the noise guard (the Egypt owner 2026-11-19: the persona must keep talking with the person even when
     there is noise or other voices around him, and follow HIS voice). Anam's server VAD stops the persona whenever it hears "speech"
     (there is no barge-in setting), so noise around the visitor cut her mid-sentence:
     1) our own microphone: getUserMedia {echoCancellation, noiseSuppression, autoGainControl, channelCount 1} + voiceIsolation when the
        browser lists it (getSupportedConstraints), asked inside the «ابدأ» tap while the token is minted, handed to the stream as a CLONE
        per call (the SDK stops the tracks it gets when a session ends). Refused,
        missing or unanswered for MIC_WAIT → the SDK's own capture exactly as before (its MIC_PERMISSION_* events → the existing UI).
        Released when the call is over (sdkUi) and on close();
     2) false interruptions: the persona was speaking (her text still streaming, her voice on the meter, or her message reported
        interrupted), USER_SPEECH_STARTED fired, and the user turn after it was empty, only fillers («امم», "uh") or one of the recogniser's
        own phrases on noise («اشتركوا في القناة» …; never with a stop word, never text the visitor typed). the Egypt review 2026-11-20 (the
        persona did not stop when spoken to): a short word is a real barge-in («بس», «لأ», «استنى», "wait", "dur" — any language, any script), never noise. Two
        within 90 s → an offer chip, only where his own voice is measured (4); never noisy-room mode by itself (owner 2026-11-19);
     3) noisy-room mode: while the persona speaks the microphone is muted (muteInputAudio; the visitor's own mute stays his); it reopens
        ~250 ms after her voice stops (the meter; else her text timing) AND at once when his own voice is heard (4) — Anam's VAD then stops her
        exactly as in normal mode. Never used where his voice cannot be measured (iOS / iPadOS unless MARYAM_CALL_NOISE_METER = 1, the SDK's
        own capture, no Web Audio): the call stays in normal mode there. The chip says «🔇 المكان فيه دوشة — الدوشة اللي بعيد مش هتقطعني، وصوتك
        إنت بيوقفني؛ ولو ماوقفتش دوس ✋» with ✋ (interruptPersona + the microphone at once) and «↩︎ الوضع العادي». The persona's own endOfSpeechSensitivity
        (the Lab's) is KEPT in this mode; a page may still lower it with window.MARYAM_CALL_EOS_NOISY (0–1), and NZ_EOS[0] goes back on the way
        out. For THIS call only (review 2026-11-20): every call starts in normal mode; the tab keys of earlier builds are cleared at load;
     4) his own voice (near-field): every 80 ms the level of OUR capture (echo-cancelled, noise-suppressed; never the clone the SDK mutes)
        against a bar = the largest of NZ_NEAR_MIN, the room × NZ_NEAR (window.MARYAM_CALL_NEAR, 1.5–20, default 2) and, once his own voice is
        known in this call, NZ_SELF × his voice (window.MARYAM_CALL_SELF, 0.2–0.9, default 0.5 = 6 dB under the median level of his voice
        while Anam heard him with the microphone open and her silent: a TV, office voices 2-3 m away and her echo reach the microphone well
        under that). The room = the 90th percentile of the last ~4 s, each level committed NZ_LAG later and dropped when Anam reports his
        speech in between (his own first syllables never become room). This tick and one of the two before over the bar = his voice; -1
        until 12 room levels are in (the microphone is never closed before his voice can reopen it). An opening Anam's VAD does not confirm
        within NZ_HOLD adds its peak to the room (gone ~4 s later; never a level as loud as his own voice): no lasting penalty. In normal
        mode the same measure only counts his barge-ins that Anam did not hear (MARYAM_CALL.noise().missed_by_anam), nothing more.
     The meter is a Web Audio analyser on the persona's own stream (AUDIO_STREAM_STARTED), never connected to the speakers, its context made
     inside the «ابدأ» tap; window.MARYAM_CALL_NOISE_METER = 0 turns it off (text timing only), = 1 turns it on for iOS / iPadOS too (off there
     by default: Web Audio on a remote WebRTC stream has not been tried on a real iPhone); window.MARYAM_CALL_MIC_WAIT (ms, 1000–60000,
     default 15000) bounds the wait for the browser's answer; MARYAM_CALL_EOS_NORMAL / _NOISY override NZ_EOS. MARYAM_CALL.noise() / .noise(true|false). */
  var MIC_WAIT = (function () { var n = parseInt(window.MARYAM_CALL_MIC_WAIT, 10); return n >= 1000 && n <= 60000 ? n : 15000; })(), NZ_TH = 0.012, NZ_EOS = [nzNum(window.MARYAM_CALL_EOS_NORMAL, 0.45), nzNum(window.MARYAM_CALL_EOS_NOISY, -1)]; /* -1: noisy-room mode keeps the persona's value */
  var NZ = { on: false, why: "", fis: [], offerUntil: 0, ac: null, mic: null, mm: null, typed: [], last: null, el: null, near: 0, nearMiss: 0, missed: 0, his: 0, hv: [] };
  try { sessionStorage.removeItem("mig-jnl-noise"); sessionStorage.removeItem("mig-jnl-noise2"); } catch (e) {} /* earlier builds kept the mode for the tab */
  var NZ_NEAR = (function () { var n = parseFloat(window.MARYAM_CALL_NEAR); return n >= 1.5 && n <= 20 ? n : 2; })(), NZ_NEAR_MIN = 0.015, NZ_HOLD = 900, NZ_RB = 50, NZ_LAG = 800, NZ_SELF = (function () { var n = parseFloat(window.MARYAM_CALL_SELF); return n >= 0.2 && n <= 0.9 ? n : 0.5; })();
  var NZ_STOP = /(^| )(استني|استنا|لحظه|ثانيه|ثواني|ثوان|كفايه|خلاص|وقف|وقفي|اسكت|اسكتي|بس|معلش|اسمع|اسمعي|اصبري|انتظري|انتظر|شيخه|@@ADVISOR_AR@@|stop|wait|hold on|hang on|one sec|maryam|jassim|attends|attendez|espera|espere|aspetta|warte|bekle|subiri)( |$)/;
  var NZ_FILL = /^(ا+ه*|ه+|ا?م+|ه+م+|ها+|اها|اوه|و|uh+|um+|hm+|mm+|ah+|oh+|eh+|er+m?|huh|ha+)$/;
  /* owner 2026-11-19 («لما بقوله اه او اوكيه مش بيفهم»): a short answer is a real reply, never noise — checked before NZ_FILL (which matches «اه») */
  var NZ_ANS = /^(اه|ايوه|ايوا|ايو|اي|ايه|زين|ابشر|ابشري|اوكي|اوكيه|اوك|اوكاي|تمام|ماشي|طيب|طب|نعم|لا|لاء|لاا|اكيد|صح|موافق|حاضر|ok|okay|okey|yes|yeah|yep|yup|no|nope|sure|right|fine|oui|si|vale|ja|evet|hayir|da|sim|nao|non|nein|ndiyo|sawa)$/; /* + the 🌐 languages' short answers */
  /* the recogniser's own phrases on noise: noise unless a stop word is in them */
  var NZ_HALL = /(^| )(اشتركوا في القناه|شكرا للمشاهده|شكرا لكم|تابعونا|ترجمه نانسي قنقر|المترجم|موسيقي|thanks for watching|thank you for watching|subscribe to (the|my|our|this) channel|please subscribe|like and subscribe)( |$)/;
  function nzNum(v, d) { v = parseFloat(v); return v >= 0 && v <= 1 ? v : d; }
  function nzNew() { return { gate: false, gateT: 0, eos: null, loudT: 0, meterOk: false, lvl: null, src: null, pid: "", pon: false, pt0: 0, pn: 0, plast: 0, puntil: 0, pintT: 0, cutId: "", handT: 0, cand: null, usedPid: "", seenU: {}, hn: 0, userOn: false, uT: 0, rb: null, pq: null, nh: 0, nearT: 0, nearPk: 0, aT: 0, nearOk: false, nearEver: false, mT: 0, lv: -1, room: 0, thr: 0 }; }
  function nzMicOk(me) { return !!me && !me.textOnly && !me.micDenied; }
  function nzEvt(kind, d) { try { window.dispatchEvent(new CustomEvent("mig:noise", { detail: { kind: kind, on: NZ.on, why: (d && d.why) || "", count: NZ.fis.length } })); } catch (e) {} }
  function nzNorm(s) { return String(s || "").replace(/\[[a-z_ -]{2,24}\]/gi, " ").replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/[\s\u0021-\u002F\u003A-\u0040\u005B-\u0060\u007B-\u007E\u00A0-\u00BF\u00D7\u00F7\u2000-\u206F\u060C\u061B\u061F\u066A-\u066D\u06D4\u3000-\u303F\uFF01-\uFF0F\uFF1A-\uFF20\u2190-\u2BFF\uD800-\uDFFF\uFE00-\uFE0F]+/g, " ").replace(/\s+/g, " ").trim(); } /* every script's letters stay; punctuation, symbols, ♪ and emoji go */
  /* the user turn that followed an interruption: "empty" | "noise" = false; "" = meant. Review 2026-11-20 («مش بيسكتوا»): no "short" — a short
     word is how people barge in («بس», «لأ», "wait"); a letter of another script = another language = meant */
  function nzJudge(raw) {
    var r = String(raw || ""), t = nzNorm(r), w;
    if (!t) return "empty";
    if (/[?\u061F]/.test(r) || /[^\u0621-\u064A\u0660-\u0669a-z0-9 ]/.test(t)) return ""; /* a question; a letter of another script */
    if (NZ_HALL.test(t) && !NZ_STOP.test(t)) return "noise";
    w = t.split(" ");
    return w.every(function (x) { return NZ_FILL.test(x) && !NZ_ANS.test(x); }) ? "noise" : ""; /* «اه» / «تمام» / "ok" = a reply */
  }
  function nzTyped(text) {
    var x = nzNorm(text), now = Date.now(); if (!x) return false;
    for (var i = 0; i < NZ.typed.length; i++) { var e = NZ.typed[i]; if (e.x && now - e.t < 30000 && (x === e.x || x.indexOf(e.x) > -1 || e.x.indexOf(x) > -1)) return true; }
    return false;
  }
  /* --- our own microphone --- */
  function micLive(s) { try { var t = s && s.getAudioTracks ? s.getAudioTracks() : []; return !!(t.length && t[0].readyState !== "ended"); } catch (e) { return false; } }
  function micStop(s) { try { if (s && s.getTracks) s.getTracks().forEach(function (t) { try { t.stop(); } catch (x) {} }); } catch (e) {} }
  function micDrop() { var s = NZ.mic; NZ.mic = null; nzMicOff(); micStop(s); }
  function micGet(me) {
    var md = navigator.mediaDevices, c = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, p, shown = false, tm;
    if (!md || !md.getUserMedia || !window.Promise) return null;
    if (micLive(NZ.mic)) return Promise.resolve(NZ.mic);
    try { var sc = md.getSupportedConstraints ? md.getSupportedConstraints() : null; if (sc && sc.voiceIsolation) c.voiceIsolation = true; } catch (e) {}
    try { p = md.getUserMedia({ audio: c }); } catch (e) { return null; }
    /* not answered within 350 ms and not granted before = the browser is asking: the same words as the SDK's own MIC_PERMISSION_PENDING */
    var granted = false; try { navigator.permissions.query({ name: "microphone" }).then(function (r) { granted = !!r && r.state === "granted"; }, function () {}); } catch (e) {}
    tm = setTimeout(function () { if (!granted && LV === me && !me.ready && !me.closed && !me.micUsed) { shown = true; me.micAsk = true; sdkUi("connecting", micAskTx() + sdkName()); } }, 350);
    var back = function () { clearTimeout(tm); if (shown) me.micAsk = false; if (shown && LV === me && !me.ready && !me.closed && !me.micUsed) sdkUi("connecting", connMsg(me)); };
    return Promise.resolve(p).then(function (s) {
      back();
      if (!micLive(s) || LV !== me || me.closed || me.stopped || me.micUsed) { micStop(s); return null; } /* the call ended, or the SDK already took the microphone */
      micDrop(); NZ.mic = s; return s;
    }, function (e) { back(); me.micErr = String((e && e.name) || "error"); return null; });
  }
  /* the stream for this part: a clone of our capture, or null (= the SDK captures the microphone itself) */
  function micFor(me) {
    var clone = function (s) { if (!micLive(s)) return null; try { return s.clone(); } catch (e) { NZ.mic = null; return s; } };
    if (me.textOnly) return Promise.resolve(null);
    if (!me.micP) return Promise.resolve(null);
    return new Promise(function (res) {
      var done = false, fin = function (s) { if (done) return; done = true; clearTimeout(tm); res(clone(s)); };
      var tm = setTimeout(function () { fin(null); }, MIC_WAIT); /* not answered: the SDK asks itself (its request joins the same browser prompt) */
      me.micP.then(fin, function () { fin(null); });
    });
  }
  /* --- the persona's voice level (Web Audio analyser on her stream; -1 = not measurable) --- */
  function nzAc() {
    var f = String(window.MARYAM_CALL_NOISE_METER), ios = /iPad|iPhone|iPod/.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (f === "0" || (ios && f !== "1")) return null; /* iOS / iPadOS: not tried on real devices yet — text timing there unless the page opts in */
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { if (!NZ.ac || NZ.ac.state === "closed") NZ.ac = new AC(); if (NZ.ac.state === "suspended" && NZ.ac.resume) { var r = NZ.ac.resume(); if (r && r.then) r.then(null, function () {}); } } catch (e) { NZ.ac = null; }
    return NZ.ac;
  }
  function nzMeter(me, st) {
    var z = me.nz, ac = NZ.ac;
    if (!z || z.src || !ac || ac.state === "closed" || !st || !st.getAudioTracks || !st.getAudioTracks().length) return;
    try {
      var src = ac.createMediaStreamSource(st), an = ac.createAnalyser(), buf; an.fftSize = 512; src.connect(an); buf = new Uint8Array(an.fftSize);
      z.src = src; z.lvl = me.nzLvl = function () { if (ac.state !== "running") return -1; an.getByteTimeDomainData(buf); var q = 0; for (var i = 0; i < buf.length; i++) { var x = (buf[i] - 128) / 128; q += x * x; } return Math.sqrt(q / buf.length); };
    } catch (e) { z.src = null; z.lvl = null; }
  }
  /* --- his own voice (near-field, item 4): OUR capture, never the clone the SDK mutes; -1 = not measurable here --- */
  function nzMicOff() { var m = NZ.mm; NZ.mm = null; try { if (m && m.src) m.src.disconnect(); } catch (e) {} }
  function nzMicLvl(me) {
    var s = NZ.mic, ac = NZ.ac, m = NZ.mm, b, q = 0, i, x;
    if (!me || me.micUsed !== "own" || !s || !ac || ac.state !== "running" || !micLive(s)) return -1;
    if (!m || m.s !== s) {
      nzMicOff();
      try { var an = ac.createAnalyser(), src = ac.createMediaStreamSource(s); an.fftSize = 2048; src.connect(an); m = NZ.mm = { s: s, src: src, an: an, f: typeof an.getFloatTimeDomainData === "function" }; m.buf = m.f ? new Float32Array(an.fftSize) : new Uint8Array(an.fftSize); } catch (e) { nzMicOff(); return -1; }
    }
    b = m.buf;
    if (m.f) { m.an.getFloatTimeDomainData(b); for (i = 0; i < b.length; i++) q += b[i] * b[i]; }
    else { m.an.getByteTimeDomainData(b); for (i = 0; i < b.length; i++) { x = (b[i] - 128) / 128; q += x * x; } }
    return Math.sqrt(q / b.length);
  }
  /* the room: levels committed NZ_LAG after they were measured (nzUserOn drops the queue: his first syllables never become room) */
  function nzRoomAdd(z, v) { var rb = z.rb || (z.rb = []); rb.push(v); if (rb.length > NZ_RB) rb.shift(); }
  /* one 80 ms step: 1 = his own voice now, 0 = not, -1 = no measure (or not enough room yet: the microphone then stays open) */
  function nzNearStep(z, m, now) {
    if (m < 0) return -1;
    var pq = z.pq || (z.pq = []), rb = z.rb || (z.rb = []), srt, room, thr;
    while (pq.length && now - pq[0][0] >= NZ_LAG) nzRoomAdd(z, pq.shift()[1]);
    srt = rb.slice().sort(function (a, b) { return a - b; });
    room = srt.length ? srt[Math.floor((srt.length - 1) * 0.9)] : 0;
    thr = Math.max(NZ_NEAR_MIN, room * NZ_NEAR, NZ.his * NZ_SELF);
    z.lv = m; z.room = room; z.thr = thr;
    z.nh = ((z.nh << 1) | (m > thr ? 1 : 0)) & 7;
    if (m > thr) z.aT = now;
    if (z.nearT && m > z.nearPk) z.nearPk = m;
    /* clamped to the bar: a louder room raises it within seconds, a burst over it cannot */
    if (!z.userOn && !(z.nearT && now - z.nearT < NZ_HOLD)) pq.push([now, Math.min(m, thr)]);
    if (rb.length < 12) return -1;
    return (z.nh & 1) && (z.nh & 6) ? 1 : 0;
  }
  /* his own voice in this call: Anam hears him, she is silent, the microphone is open; the median of his last 60 loud ticks */
  function nzHis(z) {
    var hv = NZ.hv, s; if (!(z.lv > z.room * NZ_NEAR) || z.lv <= NZ_NEAR_MIN) return;
    hv.push(z.lv); if (hv.length > 60) hv.shift();
    if (hv.length >= 15) { s = hv.slice().sort(function (a, b) { return a - b; }); NZ.his = s[Math.floor(s.length / 2)]; }
  }
  /* nearEver: our capture gave a real signal in this part (an analyser that only reads silence never closes the microphone) */
  function nzNear(me, z, now) { var r = nzNearStep(z, nzMicLvl(me), now); z.nearOk = r >= 0; if (r >= 0 && z.lv >= 0.0005) z.nearEver = true; return r; }
  function nzPrep(me) { nzDefault(); me.nz = nzNew(); NZ.offerUntil = 0; if (me.textOnly) return; nzAc(); me.micP = micGet(me); }
  /* a new call: normal mode, no offer and no count from the last call (the mode is per call) */
  function nzDefault() { NZ.on = false; NZ.why = ""; NZ.fis = []; NZ.near = 0; NZ.nearMiss = 0; NZ.missed = 0; NZ.his = 0; NZ.hv = []; }
  /* the ?nzdebug=1 readout goes with the call (review F6: frozen numbers of an ended call mislead a phone test) */
  function nzDbgOff() { if (NZ.dbg && NZ.dbg.parentNode) NZ.dbg.parentNode.removeChild(NZ.dbg); NZ.dbg = null; NZ.dbgT = 0; }
  function nzEnd(me) {
    nzDbgOff(); /* a later part of the same call draws it again at its next tick */
    var z = me && me.nz; if (!z) return;
    if (z.cand) { clearTimeout(z.cand.tm); z.cand.done = true; }
    try { if (z.src) z.src.disconnect(); } catch (e) {}
    z.src = null; z.lvl = null; me.nzLvl = null;
  }
  /* --- per part: listeners (registered after contWire) + an 80 ms tick --- */
  function nzWire(me, on) {
    on("MESSAGE_STREAM_EVENT_RECEIVED", function (ev) { nzStream(me, ev || {}); });
    on("MESSAGE_HISTORY_UPDATED", function (msgs) { nzHist(me, msgs || []); });
    on("USER_SPEECH_STARTED", function () { nzUserOn(me); });
    on("USER_SPEECH_ENDED", function () { nzUserOff(me); });
    on("AUDIO_STREAM_STARTED", function (st) { nzMeter(me, st); });
    on("VIDEO_STREAM_STARTED", function (st) { setTimeout(function () { var bx = sdkBox(), v = bx && bx.querySelector("video"); if (LV === me) nzMeter(me, st && st.getAudioTracks ? st : v && v.srcObject); }, 400); }); /* her voice inside the video stream */
    on("DATA_CHANNEL_OPEN", function () { setTimeout(function () { if (NZ.on && LV === me) nzEos(me); }, 0); }); /* after sdkRun's own handler set me.dc */
    on("PERSONA_CONFIG_UPDATE_APPLIED", function (x) { var cf = x && x.changedFields; if (!cfAny(cf) || cfHas(cf, "voiceDetectionOptions") || cfHas(cf, "endOfSpeechSensitivity")) me.nz.eosOk = Date.now(); }); /* a 🌐 languageCode update is not this one */
    on("SERVER_WARNING", function (m) { me.nz.warn = String(m || "").slice(0, 200); });
    me.timers.push(setInterval(function () { nzTick(me); }, 80));
  }
  function nzStream(me, ev) {
    var z = me.nz, now = Date.now(), id = String(ev.id || "");
    if (ev.role === "persona") {
      if (id && id === z.cutId) return; /* the message ✋ cut */
      if (id !== z.pid) { z.pid = id; z.pt0 = now; z.pn = 0; }
      z.pn += String(ev.content || "").length; z.plast = now; z.pon = !ev.endOfSpeech && !ev.interrupted;
      if (ev.interrupted) { z.pintT = now; z.puntil = now + 300; if (z.cand && !z.cand.done && (!z.cand.pid || z.cand.pid === id)) z.cand.int = true; }
      else z.puntil = Math.max(z.puntil, z.pt0 + z.pn * 75 + 700); /* her voice lags the text: ~75 ms a character (as contWire) */
      nzTick(me);
    } else if (ev.role === "user" && ev.endOfSpeech !== false) nzUser(me, String(ev.content || ""), id);
  }
  function nzHist(me, msgs) {
    var z = me.nz, c = z.cand, i;
    for (i = Math.max(0, msgs.length - 4); i < msgs.length; i++) { var m = msgs[i] || {}; if (c && !c.done && m.role === "persona" && m.interrupted && (!c.pid || String(m.id || "") === c.pid)) c.int = true; }
    for (i = z.hn; i < msgs.length; i++) { var u = msgs[i] || {}; if (u.role === "user") nzUser(me, String(u.content || ""), String(u.id || "")); }
    z.hn = msgs.length;
  }
  function nzUserOn(me) {
    var z = me.nz, now = Date.now(); z.userOn = true; z.uT = now; if (z.pq) z.pq.length = 0; /* what came just before was him, not the room */
    if (NZ.on || !nzMicOk(me) || !me.ready || (z.cand && !z.cand.done) || !z.pid || z.pid === z.usedPid) return; /* one interruption = one check, once per persona message */
    var strong = z.pon || (z.meterOk && now - z.loudT < 220) || (z.pintT > 0 && now - z.pintT < 1500);
    var weak = !z.meterOk && now < z.puntil - 300; /* no meter: her estimated voice was still playing (needs her «interrupted») */
    if (!strong && !weak) return;
    z.usedPid = z.pid;
    var c = z.cand = { at: now, pid: z.pid, strong: strong, int: false, done: false, text: null, tm: 0 };
    c.tm = setTimeout(function () { nzDecide(me, c); }, 8000);
  }
  function nzUserOff(me) {
    var z = me.nz, c = z.cand; z.userOn = false;
    if (c && !c.done && c.text == null) { clearTimeout(c.tm); c.tm = setTimeout(function () { nzDecide(me, c); }, 3500); } /* no transcript by then = nothing was said */
  }
  function nzUser(me, text, id) {
    var z = me.nz, c = z.cand;
    if (id) { if (z.seenU[id]) return; z.seenU[id] = 1; }
    if (!c || c.done || c.text != null) return;
    if (nzTyped(text)) { c.done = true; clearTimeout(c.tm); return; } /* what the visitor typed: meant, never noise */
    c.text = text; clearTimeout(c.tm); c.tm = setTimeout(function () { nzDecide(me, c); }, 250); /* her «interrupted» may come with the same history update */
  }
  function nzDecide(me, c) {
    var z = me.nz; if (c.done) return;
    if (c.text == null && z.userOn && Date.now() - c.at < 30000) { c.tm = setTimeout(function () { nzDecide(me, c); }, 1000); return; } /* still talking */
    c.done = true;
    if (LV !== me || me.closed || NZ.on || !(c.strong || c.int)) return;
    var v = c.text == null ? "empty" : nzJudge(c.text);
    if (v) nzFalse(me, v, c.text || "");
  }
  function nzFalse(me, why, text) {
    var now = Date.now();
    NZ.fis = NZ.fis.filter(function (t) { return now - t < 90000; }); NZ.fis.push(now);
    NZ.last = { why: why, text: String(text || "").slice(0, 80), at: now };
    nzEvt("false-interruption", { why: why });
    /* owner 2026-11-19 («عايزه يبقي متفاعل»): never switch to half-duplex by itself — only offer it (the chip); the visitor decides.
       Review 2026-11-20: offered after TWO noise cuts within 90 s, and only where his own voice still stops her in that mode */
    if (NZ.fis.length < 2 || !me.nz || !me.nz.nearEver) return;
    NZ.offerUntil = now + 20000; nzChip(); setTimeout(nzChip, 20100);
  }
  /* ?nzdebug=1 (tests on a phone, where there are no DevTools): the guard's numbers in a corner of the call; nothing else changes */
  var NZ_DBG = /[?&#]nzdebug=1(?![0-9])/.test(String(location.href));
  function nzDbg(z, now) {
    var el = NZ.dbg; if (!NZ_DBG || now - (NZ.dbgT || 0) < 250) return; NZ.dbgT = now;
    if (!el) { el = NZ.dbg = document.createElement("div"); el.setAttribute("translate", "no"); el.setAttribute("aria-hidden", "true"); el.style.cssText = "position:fixed;left:6px;top:6px;z-index:2147483647;background:rgba(0,0,0,.75);color:#fff;font:11px/1.4 monospace;padding:4px 6px;border-radius:6px;pointer-events:none;direction:ltr;white-space:pre"; document.body.appendChild(el); }
    el.textContent = (NZ.on ? "noisy" : "normal") + (z.gate ? " MIC-SHUT" : "") + (z.userOn ? " anam-hears-you" : "") + "\nlevel " + z.lv.toFixed(3) + "  room " + z.room.toFixed(3) + "  bar " + z.thr.toFixed(3) + "  you " + NZ.his.toFixed(3) + "\nopens " + NZ.near + "  not-speech " + NZ.nearMiss + "  missed-by-anam " + NZ.missed + "  noise-cuts " + NZ.fis.length;
  }
  /* the half-duplex gate: shut while she speaks, open ~250 ms after her voice stops */
  function nzTick(me) {
    var z = me.nz; if (!z || LV !== me || me.closed || me.swapped || !me.ready) return;
    var now = Date.now(), lv = -1; nzPlace(); nzDbg(z, now);
    if (z.lvl) { try { lv = z.lvl(); } catch (e) { z.lvl = null; } }
    if (lv > NZ_TH) { z.loudT = now; z.meterOk = true; }
    if (z.pon && now - z.plast > 5000 && (z.meterOk ? now - z.loudT > 1000 : now > z.puntil)) z.pon = false; /* her end-of-speech never came */
    if (z.userOn && now - z.uT > 10000 && now - z.aT > 3000) z.userOn = false; /* a speech start whose end never came (Anam docs: ~10 s), and he is quiet here */
    /* speaking: her text still coming; her voice on the meter; or (her voice not heard on the meter yet) her text timing — never the ✋-cut
       tail, never a continued part's cut greeting (no heard message yet: z.pid stays empty) */
    var heard = z.meterOk && z.loudT >= z.pt0, fresh = now - z.handT > 1200;
    var spk = z.pon || (!!z.pid && fresh && (z.meterOk && now - z.loudT < 120 || !heard && now < z.puntil));
    var near = nzMicOk(me) && !me.muted ? nzNear(me, z, now) : -1; /* his own mute stays his */
    if (near >= 0 && z.userOn && !spk && !z.gate) nzHis(z);
    /* normal mode, and wherever his voice is not measured: the microphone stays open and Anam's VAD stops her when he speaks */
    if (!NZ.on || near < 0 || !z.nearEver) {
      if (z.gate) nzGate(me, false);
      if (near > 0 && spk && !z.userOn && !z.mT) z.mT = now; /* his voice while she talks: did Anam hear it? */
      if (z.mT && now - z.mT > 700) { if (!(z.uT > z.mT - 300)) NZ.missed++; z.mT = 0; }
      return;
    }
    /* noisy-room mode: his own voice opens the microphone at once; Anam's VAD then stops her */
    if (near > 0 && z.gate) { z.nearT = now; z.nearPk = z.lv; NZ.near++; nzGate(me, false); return; }
    if (z.nearT) {
      if (z.userOn || now - z.nearT < NZ_HOLD) return;
      /* not speech for Anam: that level is room for ~4 s — never a level as loud as his own voice (a short «بس» Anam heard too little of) */
      if (!(z.uT > z.nearT)) { NZ.nearMiss++; if (!(NZ.his && z.nearPk >= NZ.his * 0.8)) { for (var i = 0; i < 6; i++) nzRoomAdd(z, z.nearPk); } }
      z.nearT = 0;
    }
    if (spk && !z.userOn) { nzGate(me, true); return; }
    if (!z.gate) return;
    if (heard ? now - z.loudT >= 250 && (now >= z.puntil - 1200 || now - z.loudT >= 800) : now >= z.puntil + 250) nzGate(me, false);
    else if (now - z.gateT > 60000) nzGate(me, false);
  }
  function nzGate(me, shut) {
    var z = me.nz; if (!z || !!z.gate === !!shut) return;
    z.gate = !!shut; z.gateT = Date.now();
    if (me.client && !me.closed && !me.swapped && !me.muted && nzMicOk(me)) { try { if (shut) me.client.muteInputAudio(); else me.client.unmuteInputAudio(); } catch (e) {} }
    nzChip();
  }
  /* endOfSpeechSensitivity: unchanged in noisy-room mode unless a page set NZ_EOS[1] (then that value, and NZ_EOS[0] back on the way out);
     never sent in a part that never changed it */
  function nzEos(me) {
    var z = me.nz, want = NZ_EOS[NZ.on ? 1 : 0];
    if (!z || want < 0 || z.eos === want || (!NZ.on && z.eos === null) || !me.client || !me.dc || me.closed || me.swapped || !nzMicOk(me)) return;
    try { me.client.sendDataMessage(JSON.stringify({ message_type: "persona_config", data: { voiceDetectionOptions: { endOfSpeechSensitivity: want } } })); z.eos = want; } catch (e) {}
  }
  function nzSet(on, why) {
    on = !!on; if (NZ.on === on) { nzChip(); return; }
    NZ.on = on; NZ.why = String(why || ""); NZ.fis = []; NZ.offerUntil = 0; /* this call only (review 2026-11-20) */
    var me = LV;
    if (me && me.nz && !me.closed) { nzEos(me); if (on) nzTick(me); else nzGate(me, false); }
    nzChip(); nzEvt(on ? "on" : "off", { why: why });
  }
  /* ✋ «استنى»: the visitor wants to talk now — the persona stops and the microphone opens at once */
  function nzHand() {
    var me = LV, z = me && me.nz; if (!z || !me.client || me.closed || !me.ready) return;
    nzAc(); /* a tap: the meter's context can start now (iOS) */
    z.handT = Date.now(); if (z.pid) z.cutId = z.pid; z.pon = false; z.puntil = 0;
    try { me.client.interruptPersona(); } catch (e) {}
    z.gate = false; z.gateT = z.handT;
    /* review 2026-11-19 #14: ✋ opens only the noise gate — a microphone the visitor muted himself stays muted (his own 🎤 opens it) */
    if (!me.muted) { if (nzMicOk(me)) { try { me.client.unmuteInputAudio(); } catch (e) {} } }
    else sayAny(T("🎤 المايكروفون مقفل من عندك — اضغط زر المايكروفون عشان تتكلم.", "🎤 Your microphone is muted — tap the mic button to talk."));
    updCtl(); nzEvt("hand", {});
  }
  function nzChip() {
    var bx = sdkBox(), me = LV, z = me && me.nz, el = NZ.el, c, live = !!(bx && ov && !ov.hidden && z && me.ready && !me.closed && nzMicOk(me));
    var m = !live || !z.nearEver ? "" : NZ.on ? "on" : Date.now() < NZ.offerUntil ? "offer" : ""; /* only where his own voice is measured */
    if (!m) { if (el) el.hidden = true; return; }
    if (!el) { el = NZ.el = document.createElement("div"); el.className = "jnl-nzf"; el.setAttribute("translate", "no"); el.innerHTML = '<div class="jv-nz" role="status" aria-live="polite"></div>'; document.body.appendChild(el); if (!NZ.rz) { NZ.rz = 1; window.addEventListener("resize", nzPlace); } }
    if (!ov.__nz) { ov.__nz = 1; ov.addEventListener("scroll", nzPlace, { passive: true }); } /* phones: the call column scrolls */
    c = el.firstChild; el.dir = EN ? "ltr" : "rtl";
    if (c.getAttribute("data-m") !== m) {
      c.setAttribute("data-m", m);
      c.innerHTML = m === "on"
        ? '<span>' + esc(T("🔇 المكان عندك فيه إزعاج — الأصوات البعيدة ما بتقطعني، وصوتك أنت يوقفني؛ وإذا ما وقفت اضغط ✋", "🔇 It's noisy where you are — distant noise won't cut me off, your own voice still stops me; if I don't stop, tap ✋")) + '</span><button type="button" class="nz-hand">' + esc(T("✋ لحظة", "✋ Wait")) + '</button><button type="button" class="nz-off">' + esc(T("↩︎ الوضع العادي", "↩︎ Normal mode")) + '</button>'
        : '<span>' + esc(T("🔇 يبدو المكان عندك فيه إزعاج — تبي الأصوات البعيدة ما تقطعني؟ صوتك أنت بيظل يوقفني", "🔇 It sounds noisy where you are — shall I keep distant noise from cutting me off? Your own voice will still stop me")) + '</span><button type="button" class="nz-on">' + esc(T("🔇 إيه، وضع الإزعاج", "🔇 Yes, noisy-room mode")) + '</button><button type="button" class="nz-x" title="' + esc(T("لا، شكراً", "No, thanks")) + '" aria-label="' + esc(T("لا، شكراً", "No, thanks")) + '">✕</button>';
      var b1 = c.querySelector(".nz-hand"), b2 = c.querySelector(".nz-off"), b3 = c.querySelector(".nz-on"), b4 = c.querySelector(".nz-x");
      if (b1) b1.onclick = nzHand;
      if (b2) b2.onclick = function () { nzAc(); nzSet(false, "visitor"); };
      if (b3) b3.onclick = function () { nzAc(); nzSet(true, "visitor"); };
      if (b4) b4.onclick = function () { NZ.offerUntil = 0; nzChip(); };
    }
    el.hidden = false; c.classList.toggle("hd", m === "on" && !!z.gate); nzPlace();
  }
  /* the chip's place: centred over the video, its bottom 6 px above the control bar (followed on every tick, scroll and resize) */
  function nzPlace() {
    var el = NZ.el, bx = sdkBox(); if (!el || el.hidden) { langPlace(); return; }
    var ctl = bx && bx.querySelector(".jv-ctl"), r = bx ? bx.getBoundingClientRect() : null, cr = ctl && !ctl.hidden ? ctl.getBoundingClientRect() : null, vh = window.innerHeight || document.documentElement.clientHeight;
    if (!r || !r.width || !cr || !cr.height) { el.style.visibility = "hidden"; langPlace(); return; }
    el.style.visibility = ""; el.style.left = Math.round(r.left + 10) + "px"; el.style.width = Math.max(0, Math.round(r.width - 20)) + "px"; el.style.bottom = Math.round(vh - cr.top + 6) + "px";
    langPlace(); /* the 🌐 chip sits above this one */
  }
  /* ---------- 🌐 the language the person SPEAKS in the call (as in the Egypt calls: the persona speaks any language of the world with
     whoever talks to her). Every call hears the page's language (Arabic on the Arabic pages, English on the English pages: @@ASSISTANT_EN@@'s own
     is Arabic, so an English page sends languageCode "en" at the start — langPart); only the person changes it — 🌐 next to 🎙️, or its
     link under «ابدأ الكلام» before the call. The choice: sessionStorage "mig-jnl-lang:maryam" (this tab only) and, on a live session,
     Anam's documented mid-session update persona_config {languageCode} + addContext(langNote) for the LLM (no extra reply). Applied = a
     PERSONA_CONFIG_UPDATE_APPLIED whose changedFields name languageCode; a SERVER_WARNING within 5 s with no such event (Anam drops a
     refused update and says why) puts the choice back and says so in Arabic AND English. Suggestions only (a chip for 20 s, once per
     browser and language: localStorage "mig-jnl-langask"): the browser's language, Arabic on an English page, and typed text in a script
     scriptLang() is sure of — never on Arabic or Latin text. MARYAM_CALL.lang() = {current, def, stored, applied, warn}; lang(code) chooses. */
  var LG = { mem: {}, asked: {}, prev: "", sentT: 0, sentTo: "", applied: false, warn: "", ask: "", askUntil: 0, fail: 0, el: null, menu: null, doc: null, key: null, rz: 0 };
  function langOn() { return !!sdkBox(); }
  function langDef() { return EN ? "en" : "ar"; }
  /* the stored value is "<code>|<ms>": the choice and when it was last used. A choice not used for LANG_TTL is dropped before a NEW call
     starts and while no call is on (langExpire): yesterday's English must not reach today's Arabic call as a translation (the Egypt review
     2026-11-21). A value stored without a time counts as old. */
  var LANG_TTL = 30 * 60000;
  function langVal() { var v = ""; try { v = sessionStorage.getItem("mig-jnl-lang:" + persona) || ""; } catch (e) { v = LG.mem[persona] || ""; } var p = String(v).split("|"); return { s: p[0] || "", at: +p[1] || 0 }; }
  function langStored() { var s = langVal().s; return langRow(s) && s !== langDef() ? s : ""; }
  function langStore(code) { code = langRow(code) && code !== langDef() ? code : ""; var v = code ? code + "|" + Date.now() : ""; LG.mem[persona] = v; try { if (code) sessionStorage.setItem("mig-jnl-lang:" + persona, v); else sessionStorage.removeItem("mig-jnl-lang:" + persona); } catch (e) {} }
  /* the choice is still in use: its time moves on */
  function langTouch() { var s = langStored(); if (s) langStore(s); }
  /* a choice not used for LANG_TTL goes back to the persona's own language (never during a live part: langPart / langUi only) */
  function langExpire() { var v = langVal(); if (v.s && Date.now() - v.at > LANG_TTL) { langStore(""); LG.expired = v.s; } }
  /* what the persona hears now: the person's 🌐 choice in this tab, else the persona's own language */
  function callLang() { return (langOn() && langStored()) || langDef(); }
  function langLabel(c) { return c === "ar" ? "ع" : String(c).toUpperCase(); }
  function langHead() { return T("لغة كلامك في المكالمة (غير لغة الموقع)", "The language you speak in this call (not the site language)"); }
  /* changedFields of PERSONA_CONFIG_UPDATE_APPLIED (an object, a list or a string): does it name k (camel or snake case, at any depth)? */
  function cfHas(cf, k) {
    var sk = k.replace(/[A-Z]/g, function (c) { return "_" + c.toLowerCase(); }), i, j;
    if (!cf) return false;
    if (typeof cf === "string") return cf.indexOf(k) > -1 || cf.indexOf(sk) > -1;
    if (Object.prototype.toString.call(cf) === "[object Array]") { for (i = 0; i < cf.length; i++) if (cfHas(cf[i], k)) return true; return false; }
    if (typeof cf !== "object") return false;
    if (Object.prototype.hasOwnProperty.call(cf, k) || Object.prototype.hasOwnProperty.call(cf, sk)) return true;
    for (j in cf) if (Object.prototype.hasOwnProperty.call(cf, j) && cf[j] && typeof cf[j] === "object" && cfHas(cf[j], k)) return true;
    return false;
  }
  function cfAny(cf) { if (!cf) return false; if (typeof cf === "string" || Object.prototype.toString.call(cf) === "[object Array]") return cf.length > 0; if (typeof cf === "object") { for (var k in cf) if (Object.prototype.hasOwnProperty.call(cf, k)) return true; } return false; }
  /* the person's choice (the menu, the chips, MARYAM_CALL.lang) — the only way the language changes */
  function langSet(code) {
    code = String(code == null ? "" : code).toLowerCase(); if (!langRow(code) || !langOn()) return false;
    var me = LV, prev = callLang();
    langStore(code); LG.ask = ""; LG.fail = 0; LG.warn = "";
    if (code !== prev) { LG.prev = prev; LG.applied = false; if (me && me.ready && me.dc && me.client && !me.closed && !me.swapped) langSend(me, code, 1); }
    langUi(); return true;
  }
  /* persona_config {languageCode} (nothing else) + the LLM's LANGUAGE line (note: 0 none — a continued part has it in resumeText —, 1 mid-call, 2 the call's start) */
  function langSend(me, code, note) {
    try { me.client.sendDataMessage(JSON.stringify({ message_type: "persona_config", data: { languageCode: code } })); } catch (e) { return false; }
    LG.sentT = Date.now(); LG.sentTo = code; LG.applied = false; me.lang = code; /* what this part hears now (langOff) */
    if (note) { try { if (me.client.addContext) me.client.addContext(langNote(code, note === 2)); } catch (e) {} }
    return true;
  }
  /* every part, once it is ready and its data channel is open: the choice of this tab again — only when there is one */
  function langPart(me) {
    if (me.langDone || !me.ready || !me.dc || !me.client || me.closed || me.swapped || LV !== me || !langOn()) return;
    me.langDone = true;
    langExpire(); /* a new call: yesterday's choice is not today's */
    var stored = langStored(), want = stored || langDef();
    /* the person's choice, else the page's language when it is not @@ASSISTANT_EN@@'s own (an English page: she hears English) */
    if (want !== PERSONA_LANG) { LG.prev = PERSONA_LANG; langSend(me, want, 2); if (stored) langTouch(); }
    langUi();
  }
  function langWire(me, on) {
    on("DATA_CHANNEL_OPEN", function () { setTimeout(function () { langPart(me); }, 0); });
    on("SESSION_READY", function () { setTimeout(function () { langPart(me); }, 0); setTimeout(function () { if (LV === me && !me.closed) langAskBrowser(); }, 1500); });
    on("PERSONA_CONFIG_UPDATE_APPLIED", function (x) { if (cfHas(x && x.changedFields, "languageCode")) { LG.applied = true; LG.sentT = 0; langUi(); } });
    on("SERVER_WARNING", function (m) { langWarn(me, m); });
  }
  /* Anam refused the update (a language its speech-to-text provider does not take): the choice goes back, said in both languages */
  function langWarn(me, m) {
    if (!LG.sentT || LG.applied || Date.now() - LG.sentT > 5000) return;
    var to = langRow(LG.sentTo), back = langRow(LG.prev && LG.prev !== LG.sentTo ? LG.prev : langDef());
    LG.sentT = 0; LG.warn = String(m == null ? "" : m).slice(0, 200); LG.fail = Date.now();
    langStore(back[0]);
    try { if (me.client && me.client.addContext && to) me.client.addContext("NOTE (the listening language did NOT change): switching what you hear to " + to[3] + " failed; the person's speech still reaches you as " + back[3] + " speech-to-text. Reply in the language of their own words (typed messages reach you exactly as written)."); } catch (e) {}
    langUi(); setTimeout(langChip, 10100);
  }
  /* a suggestion: the 20 s chip, once per browser and language (localStorage, else this page) */
  function langAsk(code) {
    var now = Date.now(), seen = {};
    if (!langOn() || !code || code === callLang() || (LG.ask && now < LG.askUntil) || LG.asked[code]) return;
    try { seen = JSON.parse(localStorage.getItem("mig-jnl-langask") || "{}") || {}; } catch (e) { seen = {}; }
    if (seen[code]) return;
    seen[code] = now; LG.asked[code] = 1; try { localStorage.setItem("mig-jnl-langask", JSON.stringify(seen)); } catch (e) {}
    LG.ask = code; LG.askUntil = now + 20000; langChip(); setTimeout(langChip, 20100);
  }
  var LANG_ALIAS = { fil: "tl", nb: "no", nn: "no", iw: "he", "in": "id" };
  function langAskBrowser() {
    if (!langOn() || langStored()) return; /* he chose already */
    var nl = "", p, def = langDef();
    try { nl = String((navigator.languages && navigator.languages[0]) || navigator.language || ""); } catch (e) {}
    p = nl.toLowerCase().split(/[-_]/)[0]; p = LANG_ALIAS[p] || p;
    if (!langRow(p)) return;
    if (EN && p === "ar") { langAsk("ar"); return; }
    if (p !== "ar" && p !== "en" && p !== def) langAsk(p);
  }
  /* he typed in a script only one language (or a few) writes in: suggest it — the typed message itself reaches the LLM as written */
  function langTyped(t) { var c = ""; try { c = scriptLang(t); } catch (e) { c = ""; } if (c && c !== callLang()) langAsk(c); }
  /* the 🌐 button, its link under «ابدأ», the menu and the chip follow the state */
  function langUi() {
    if (!LV || LV.closed) langExpire(); /* no call on: the 🌐 link under «ابدأ» shows what the next call will hear */
    var bx = sdkBox(), me = LV, on = langOn(), cur = callLang(), r = langRow(cur) || langRow("ar"), tl = langHead() + ": " + r[1];
    if (bx) {
      var b = bx.querySelector(".jv-lang"), g = bx.querySelector(".jv-lgo");
      if (b) { b.hidden = !on || !!(me && (me.textOnly || me.micDenied)); b.innerHTML = '<span aria-hidden="true">🌐</span><b aria-hidden="true">' + esc(langLabel(cur)) + "</b>"; b.title = tl; b.setAttribute("aria-label", tl); }
      if (g) { g.hidden = !on; g.textContent = "🌐 " + r[1]; g.title = tl; g.setAttribute("aria-label", tl); }
    }
    if (!on && LG.menu) langMenu(false);
    langChip();
  }
  function langFold(s) {
    s = String(s == null ? "" : s).toLowerCase();
    try { if (s.normalize) s = s.normalize("NFD"); } catch (e) {}
    return s.replace(/[\u0300-\u036f\u064b-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
  }
  /* the menu: every language by its own name (the persona's own first, then العربية / English), with a filter box */
  function langMenu(open) {
    var bx = sdkBox(), m = LG.menu, b = bx && bx.querySelector(".jv-lang"), cur, def, hd, order, items = [], i, r, q, lis;
    if (!open || !bx || !langOn()) {
      if (m && m.parentNode) m.parentNode.removeChild(m); LG.menu = null; if (b) b.setAttribute("aria-expanded", "false"); document.documentElement.classList.remove("jnl-lgm-on");
      if (LG.doc) { document.removeEventListener("click", LG.doc, true); document.removeEventListener("keydown", LG.key, true); LG.doc = LG.key = null; }
      return;
    }
    if (m) return;
    cur = callLang(); def = langDef(); hd = langHead(); order = [def, def === "ar" ? "en" : "ar"];
    for (i = 0; i < CALL_LANGS.length; i++) if (order.indexOf(CALL_LANGS[i][0]) < 0) order.push(CALL_LANGS[i][0]);
    for (i = 0; i < order.length; i++) {
      r = langRow(order[i]);
      items.push('<li data-s="' + esc(langFold(r.join(" "))) + '"><button type="button" role="option" data-l="' + r[0] + '" aria-selected="' + (r[0] === cur ? "true" : "false") + '"><bdi lang="' + r[0] + '">' + esc(r[1]) + (r[0] === cur ? " ✓" : "") + "</bdi><small>" + esc(T(r[2], r[3])) + "</small></button></li>");
    }
    m = LG.menu = document.createElement("div"); m.className = "jv-lgm"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", hd); m.dir = EN ? "ltr" : "rtl";
    m.innerHTML = '<div class="lgm-h"><b>🌐 ' + esc(hd) + '</b><button type="button" class="lgm-x" title="' + esc(T("إغلاق", "Close")) + '" aria-label="' + esc(T("إغلاق", "Close")) + '">✕</button></div>'
      + '<input type="search" class="lgm-q" autocomplete="off" enterkeyhint="search" placeholder="' + esc(T("ابحث عن لغتك…", "Find your language…")) + '" aria-label="' + esc(T("ابحث عن لغتك", "Find your language")) + '">'
      + '<ul role="listbox" aria-label="' + esc(hd) + '">' + items.join("") + "</ul>"
      + '<p class="lgm-n">' + esc(persona === "jassim" ? T("@@ADVISOR_AR@@ يسمعك ويرد عليك باللغة اللي تختارها، وتقدر تكتب له بأي لغة في الخانة تحت.", "@@ADVISOR_EN@@ hears you and answers in the language you choose; you can also type to him in any language in the box below.") : T("@@ASSISTANT_AR@@ بتسمعك وترد عليك باللغة اللي تختارها، وتقدر تكتب لها بأي لغة في الخانة تحت.", "@@ASSISTANT_EN@@ hears you and answers in the language you choose; you can also type to her in any language in the box below.")) + "</p>";
    bx.appendChild(m); if (b) b.setAttribute("aria-expanded", "true"); document.documentElement.classList.add("jnl-lgm-on"); /* the chips step aside while it is open */
    q = m.querySelector(".lgm-q"); lis = m.querySelectorAll("li");
    q.oninput = function () { var v = langFold(q.value); for (var j = 0; j < lis.length; j++) lis[j].hidden = !!v && lis[j].getAttribute("data-s").indexOf(v) < 0; };
    m.querySelector(".lgm-x").onclick = function () { langMenu(false); };
    m.querySelector("ul").onclick = function (e) { var t = e.target && e.target.closest ? e.target.closest("[data-l]") : null; if (!t) return; langMenu(false); langSet(t.getAttribute("data-l")); };
    LG.doc = function (e) { var t = e.target; if (LG.menu && !LG.menu.contains(t) && !(t && t.closest && t.closest(".jv-lang, .jv-lgo, .jnl-lgf"))) langMenu(false); };
    LG.key = function (e) { if (e.key !== "Escape" && e.key !== "Esc") return; langMenu(false); var b2 = sdkBox() && sdkBox().querySelector(".jv-lang"); if (b2 && !b2.hidden) { try { b2.focus(); } catch (x) {} } };
    document.addEventListener("click", LG.doc, true); document.addEventListener("keydown", LG.key, true);
    try { if (window.matchMedia && window.matchMedia("(pointer:fine)").matches) q.focus(); else { var s0 = m.querySelector('[aria-selected="true"]'); if (s0) s0.focus(); } } catch (e) {}
  }
  /* the chip over the video: «🎤 Français · ↩︎ عربي» while another language is on, a suggestion «🎤 Español? ✓ ✕», or the refusal (both languages) */
  function langChip() {
    var bx = sdkBox(), me = LV, el = LG.el, now = Date.now(), cur = callLang(), def = langDef(), m = "", c, r, k, nm;
    var live = !!(bx && ov && !ov.hidden && me && me.ready && !me.closed && !me.textOnly && langOn());
    if (live) m = LG.fail && now - LG.fail < 10000 ? "fail" : LG.ask && now < LG.askUntil && LG.ask !== cur ? "ask" : cur !== def ? "cur" : "";
    if (!m) { if (el) el.hidden = true; return; }
    if (!el) {
      el = LG.el = document.createElement("div"); el.className = "jnl-nzf jnl-lgf"; el.setAttribute("translate", "no");
      el.innerHTML = '<div class="jv-nz jv-lg" role="status" aria-live="polite"></div>'; document.body.appendChild(el);
      if (!LG.rz) { LG.rz = 1; window.addEventListener("resize", langPlace); }
    }
    if (!ov.__lg) { ov.__lg = 1; ov.addEventListener("scroll", langPlace, { passive: true }); }
    c = el.firstChild; el.dir = EN ? "ltr" : "rtl"; k = m + ":" + (m === "ask" ? LG.ask : cur) + ":" + def;
    if (c.getAttribute("data-k") !== k) {
      c.setAttribute("data-k", k);
      if (m === "fail") c.innerHTML = '<span>⚠️ <bdi dir="rtl" lang="ar">ما قدرت أغيّر لغة السمع — تقدر تكتب بلغتك في الخانة تحت</bdi><br><bdi dir="ltr" lang="en">I could not switch the listening language — you can type in your language in the box below</bdi></span><button type="button" class="lg-x" title="' + esc(T("إغلاق", "Close")) + '" aria-label="' + esc(T("إغلاق", "Close")) + '">✕</button>';
      else if (m === "ask") {
        r = LG.ask === "menu" ? null : langRow(LG.ask);
        nm = r ? '<bdi lang="' + r[0] + '">' + esc(r[1]) + (/[\u0590-\u08ff]/.test(r[1]) ? "؟" : "?") + "</bdi>" : "🌐?"; /* the question mark in the name's own run */
        c.innerHTML = '<span title="' + esc(langHead()) + '">🎤 ' + nm + '</span><button type="button" class="lg-yes" title="' + esc(r ? T("إيه، بتكلم بال" + r[2], "Yes, I'll speak " + r[3]) : T("اختر لغتك", "Choose your language")) + '" aria-label="' + esc(r ? T("إيه، بتكلم بال" + r[2], "Yes, I'll speak " + r[3]) : T("اختر لغتك", "Choose your language")) + '">✓</button><button type="button" class="lg-no" title="' + esc(T("لا، شكراً", "No, thanks")) + '" aria-label="' + esc(T("لا، شكراً", "No, thanks")) + '">✕</button>';
      } else {
        r = langRow(cur);
        c.innerHTML = '<span title="' + esc(langHead()) + '">🎤 <bdi lang="' + r[0] + '">' + esc(r[1]) + '</bdi></span><button type="button" class="lg-back" title="' + esc(def === "en" ? T("رجوع للإنجليزي", "Back to English") : T("رجوع للعربي", "Back to Arabic")) + '" aria-label="' + esc(def === "en" ? T("رجوع للإنجليزي", "Back to English") : T("رجوع للعربي", "Back to Arabic")) + '">' + (def === "en" ? "↩︎ English" : "↩︎ عربي") + "</button>";
      }
      var y = c.querySelector(".lg-yes"), n0 = c.querySelector(".lg-no"), bk = c.querySelector(".lg-back"), x0 = c.querySelector(".lg-x");
      if (y) y.onclick = function () { var a = LG.ask; LG.ask = ""; if (a === "menu") { langChip(); langMenu(true); } else langSet(a); };
      if (n0) n0.onclick = function () { LG.ask = ""; langChip(); };
      if (bk) bk.onclick = function () { langSet(langDef()); };
      if (x0) x0.onclick = function () { LG.fail = 0; langChip(); };
    }
    el.hidden = false; langPlace();
  }
  /* its place: like the noise chip's (6 px above the control bar), and above the noise chip when both show */
  function langPlace() {
    var el = LG.el, bx = sdkBox(); if (!el || el.hidden) return;
    var ctl = bx && bx.querySelector(".jv-ctl"), r = bx ? bx.getBoundingClientRect() : null, cr = ctl && !ctl.hidden ? ctl.getBoundingClientRect() : null, vh = window.innerHeight || document.documentElement.clientHeight;
    var nz = NZ.el, nr = nz && !nz.hidden && nz.style.visibility !== "hidden" ? nz.getBoundingClientRect() : null;
    if (!r || !r.width || !cr || !cr.height) { el.style.visibility = "hidden"; return; }
    el.style.visibility = ""; el.style.left = Math.round(r.left + 10) + "px"; el.style.width = Math.max(0, Math.round(r.width - 20)) + "px"; el.style.bottom = Math.round(vh - (nr && nr.height ? nr.top : cr.top) + 6) + "px";
  }
  function langDrop() { langMenu(false); LG.ask = ""; LG.fail = 0; if (LG.el && LG.el.parentNode) LG.el.parentNode.removeChild(LG.el); LG.el = null; }
  /* @lang-pure-begin — the languages a person may SPEAK in a live call (the 🌐 switch, «🌐 the language the person speaks» below):
     the codes Anam's own speech-to-text takes (docs personas/voices/multilingual: 57 + the beta bn yue gu ha ln mt oc tg te; "yue" has 3
     letters) as [code, native name, Arabic name (the one «بال» takes: بالفرنساوي), English name]. No DOM and no state of the call:
     Made in Egypt Gate's functions/_tests/call-lang.test.mjs runs this block there */
  var CALL_LANGS = [["ar", "العربية", "عربي", "Arabic"], ["en", "English", "إنجليزي", "English"], ["af", "Afrikaans", "أفريكانز", "Afrikaans"],
    ["hy", "Հայերեն", "أرمني", "Armenian"], ["az", "Azərbaycanca", "أذربيجاني", "Azerbaijani"], ["be", "Беларуская", "بيلاروسي", "Belarusian"],
    ["bn", "বাংলা", "بنغالي", "Bengali"], ["bs", "Bosanski", "بوسني", "Bosnian"], ["bg", "Български", "بلغاري", "Bulgarian"],
    ["yue", "粵語", "كانتوني", "Cantonese"], ["ca", "Català", "كتالوني", "Catalan"], ["zh", "中文", "صيني", "Chinese"],
    ["hr", "Hrvatski", "كرواتي", "Croatian"], ["cs", "Čeština", "تشيكي", "Czech"], ["da", "Dansk", "دنماركي", "Danish"],
    ["nl", "Nederlands", "هولندي", "Dutch"], ["et", "Eesti", "إستوني", "Estonian"], ["fi", "Suomi", "فنلندي", "Finnish"],
    ["fr", "Français", "فرنسي", "French"], ["gl", "Galego", "جاليكي", "Galician"], ["de", "Deutsch", "ألماني", "German"],
    ["el", "Ελληνικά", "يوناني", "Greek"], ["gu", "ગુજરાતી", "جوجاراتي", "Gujarati"], ["ha", "Hausa", "هوسا", "Hausa"],
    ["he", "עברית", "عبري", "Hebrew"], ["hi", "हिन्दी", "هندي", "Hindi"], ["hu", "Magyar", "مجري", "Hungarian"],
    ["is", "Íslenska", "آيسلندي", "Icelandic"], ["id", "Bahasa Indonesia", "إندونيسي", "Indonesian"], ["it", "Italiano", "إيطالي", "Italian"],
    ["ja", "日本語", "ياباني", "Japanese"], ["kn", "ಕನ್ನಡ", "كانادا", "Kannada"], ["kk", "Қазақ тілі", "كازاخي", "Kazakh"],
    ["ko", "한국어", "كوري", "Korean"], ["lv", "Latviešu", "لاتفي", "Latvian"], ["ln", "Lingála", "لينجالا", "Lingala"],
    ["lt", "Lietuvių", "ليتواني", "Lithuanian"], ["mk", "Македонски", "مقدوني", "Macedonian"], ["ms", "Bahasa Melayu", "ملايو", "Malay"],
    ["mt", "Malti", "مالطي", "Maltese"], ["mi", "Māori", "ماوري", "Maori"], ["mr", "मराठी", "ماراثي", "Marathi"],
    ["ne", "नेपाली", "نيبالي", "Nepali"], ["no", "Norsk", "نرويجي", "Norwegian"], ["oc", "Occitan", "أوكسيتاني", "Occitan"],
    ["fa", "فارسی", "فارسي", "Persian"], ["pl", "Polski", "بولندي", "Polish"], ["pt", "Português", "برتغالي", "Portuguese"],
    ["ro", "Română", "روماني", "Romanian"], ["ru", "Русский", "روسي", "Russian"], ["sr", "Српски", "صربي", "Serbian"],
    ["sk", "Slovenčina", "سلوفاكي", "Slovak"], ["sl", "Slovenščina", "سلوفيني", "Slovenian"], ["es", "Español", "إسباني", "Spanish"],
    ["sw", "Kiswahili", "سواحيلي", "Swahili"], ["sv", "Svenska", "سويدي", "Swedish"], ["tl", "Tagalog", "تاجالوج", "Tagalog"],
    ["tg", "Тоҷикӣ", "طاجيكي", "Tajik"], ["ta", "தமிழ்", "تاميلي", "Tamil"], ["te", "తెలుగు", "تيلوجو", "Telugu"],
    ["th", "ไทย", "تايلاندي", "Thai"], ["tr", "Türkçe", "تركي", "Turkish"], ["uk", "Українська", "أوكراني", "Ukrainian"],
    ["ur", "اردو", "أردو", "Urdu"], ["vi", "Tiếng Việt", "فيتنامي", "Vietnamese"], ["cy", "Cymraeg", "ويلزي", "Welsh"]];
  function langRow(c) { c = String(c == null ? "" : c).toLowerCase(); for (var i = 0; i < CALL_LANGS.length; i++) if (CALL_LANGS[i][0] === c) return CALL_LANGS[i]; return null; }
  /* the line the persona's LLM gets (addContext, no reply of its own) when the person chose what she / he hears; greet: the call starts with it */
  function langNote(code, greet) {
    var r = langRow(code) || langRow("ar"), nm = r[3], ar = r[0] === "ar";
    return "LANGUAGE: " + r[0] + " (" + nm + "). The person tapped 🌐 and chose " + nm + ": their speech now reaches you in " + nm + ". From your next reply "
      + (ar ? "speak Arabic in your Qatari dialect exactly as your rules say" : "speak only " + nm + ", natural and correct,") + " until they choose or speak another language."
      + (greet ? " If you greeted them in another language, greet them again in one short sentence in " + (ar ? "Arabic" : nm) + "." : "")
      + " Tool arguments stay as your rules say (search words in Arabic or English).";
  }
  /* typed text → a code ONLY for an unmistakable non-Latin, non-Arabic script (2+ letters, more than its Latin ones): kana = ja (before Han),
     Han zh, Hangul ko, Hebrew he, Greek el, Thai th, Armenian hy, Bengali bn, Gujarati gu, Tamil ta, Telugu te, Kannada kn; "menu" for
     Cyrillic or Devanagari (several languages share them); "" for any text with an Arabic letter and for Latin text — people here type
     English and Arabic in Latin letters every day, so it never suggests anything there */
  var LANG_SCR = [["ja", /[\u3040-\u30ff]/g], ["zh", /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g], ["ko", /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/g],
    ["he", /[\u05d0-\u05ea\u05f0-\u05f2]/g], ["el", /[\u0370-\u03ff\u1f00-\u1fff]/g], ["th", /[\u0e01-\u0e5b]/g], ["hy", /[\u0531-\u0587]/g],
    ["bn", /[\u0980-\u09ff]/g], ["gu", /[\u0a80-\u0aff]/g], ["ta", /[\u0b80-\u0bff]/g], ["te", /[\u0c00-\u0c7f]/g], ["kn", /[\u0c80-\u0cff]/g],
    ["menu", /[\u0400-\u04ff\u0900-\u097f]/g]];
  function scriptLang(text) {
    var s = String(text == null ? "" : text), best = "", bn = 0, i, n, lat;
    if (/[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/.test(s)) return "";
    lat = (s.match(/[a-z\u00c0-\u024f]/gi) || []).length;
    for (i = 0; i < LANG_SCR.length; i++) { n = (s.match(LANG_SCR[i][1]) || []).length; if (n > bn) { bn = n; best = LANG_SCR[i][0]; } }
    if (bn < 2 || lat >= bn) return "";
    return best === "zh" && /[\u3040-\u30ff]/.test(s) ? "ja" : best; /* kana with Han = Japanese */
  }
  /* @lang-pure-end */
  /* a request typed into the call for the visitor (MARYAM_CALL.open({say})): only once the session can take it */
  function nudge(text, n) {
    /* sent as the visitor's own message once the session can take it */
    if (sdkSay(text)) NUDGE = ""; else if (n < 24 && ov) setTimeout(function () { if (NUDGE) nudge(text, n + 1); }, 500);
  }
  /* full screen = the video alone; the whole page goes full screen (not only the overlay) so the captions and the hologram stay visible */
  function fullscreen(on) {
    if (!ov) return; ov.classList.toggle("fs", !!on);
    var b = ov.querySelector(".fsb"), bl = on ? T("تصغير", "Exit full screen") : T("ملء الشاشة", "Full screen"); if (b) { b.setAttribute("aria-pressed", on ? "true" : "false"); b.title = bl; b.setAttribute("aria-label", bl); b.innerHTML = (on ? "🗗" : "⛶") + '<span class="lb"> ' + esc(bl) + "</span>"; }
    var de = document.documentElement, fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    try {
      if (on && !fsEl) { var rq = de.requestFullscreen || de.webkitRequestFullscreen; if (rq) { var pr = rq.call(de); if (pr && pr.catch) pr.catch(function () {}); } }
      else if (!on && fsEl) { var ex = document.exitFullscreen || document.webkitExitFullscreen; if (ex) { var p2 = ex.call(document); if (p2 && p2.catch) p2.catch(function () {}); } }
    } catch (e) {}
    if (on) try { ov.scrollTop = 0; } catch (e) {}
  }
  ["fullscreenchange", "webkitfullscreenchange"].forEach(function (n) { document.addEventListener(n, function () { if (ov && ov.classList.contains("fs") && !(document.fullscreenElement || document.webkitFullscreenElement)) fullscreen(false); }); });
  document.addEventListener("keydown", function (e) { if (ov && !ov.hidden && (e.key === "Escape" || e.key === "Esc") && ov.classList.contains("fs") && !(document.fullscreenElement || document.webkitFullscreenElement)) fullscreen(false); });
  /* open() · open({start: true}) (the 🎥 tap on her standing figure: the call starts in the same tap, so the browser lets the microphone
     and the voice meter start) · open({screen: "register.html#basic"}) · open({say: "…"}) (typed into the call once it is live) */
  function open(o) {
    o = o && typeof o === "object" && !o.target && !o.type ? o : {};
    /* another persona: the stage is built again for it (never while a call is live: that call goes on) */
    var want = o.persona && PERS[o.persona] ? o.persona : "";
    if (want && want !== persona) { if (ov && LV && !LV.closed) return; if (ov) close(); persona = want; }
    else if (!want && !ov && persona !== "maryam" && !o.keep) persona = "maryam"; /* her figure's 🎥 always opens @@ASSISTANT_EN@@ */
    if (!ov) build();
    if (sdkBox()) holoCards(); /* the holo cards on the call video: what she searches for and what she found (data/call-holo.js) */
    ov.hidden = false; document.documentElement.style.overflow = "hidden"; document.documentElement.classList.add("jnl-on");
    if (!frame.getAttribute("src")) frame.src = o.screen ? withLang(url(o.screen)) : here();
    if (o.say) { NUDGE = String(o.say).slice(0, 300); if (sessT0) nudge(NUDGE, 0); }
    if (o.start && !(LV && !LV.closed)) sdkStart(false);
    try { window.dispatchEvent(new CustomEvent("maryam:call", { detail: { open: true } })); } catch (e) {}
  }
  /* «كروت الهولوجرام» (data/call-holo.js), loaded once and lazily: the build gives its version (window.MIGVER_CH), else this file's */
  function holoCards() {
    if (window.MIG_CALL_HOLO || document.querySelector("script[data-call-holo]")) return;
    var s = document.createElement("script"), me = document.querySelector('script[src*="data/maryam-call.js"]'), src = me ? me.src : "", v = /[?&]v=([\w.-]+)/.exec(src);
    s.src = (src ? src.replace(/data\/maryam-call\.js.*$/, "") : "") + "data/call-holo.js" + (window.MIGVER_CH || (v ? "?v=" + v[1] : "")); s.async = true; s.charset = "utf-8"; s.setAttribute("data-call-holo", "1");
    document.head.appendChild(s);
  }
  /* the page the screen starts on: the page the visitor is on */
  function here() {
    var f = location.pathname.split("/").pop() || "home.html";
    if (!/\.html?$/i.test(f)) f = f + ".html";
    return withLang(f.replace(/^index\.html$/, "home.html") + location.search.replace(/([?&])(lang|live)=[^&]*&?/g, "$1").replace(/[?&]$/, "") + cleanHash());
  }
  function cleanHash() { return (location.hash || "").replace(/([#&])(live=1)(&|$)/g, function (m, a, b, c) { return c ? a : ""; }).replace(/^#$/, ""); }
  function close() {
    if (!ov) return;
    if (ov.classList.contains("fs")) fullscreen(false);
    /* the call is ended explicitly (stops the session and its minutes) */
    sdkStop("close"); LV = null; keyOff();
    langDrop(); micDrop(); nzDbgOff(); NZ.offerUntil = 0; if (NZ.el && NZ.el.parentNode) NZ.el.parentNode.removeChild(NZ.el); NZ.el = null; try { if (NZ.ac) { var acp = NZ.ac.close(); if (acp && acp.then) acp.then(null, function () {}); } } catch (e) {} NZ.ac = null; /* noise guard: microphone + meter released */
    /* the captions box goes back to the page first; the holo cards' timers stop (data/call-holo.js); the hologram closes */
    try { if (window.MIGCAPTIONS && MIGCAPTIONS.place) { ov.hidden = true; MIGCAPTIONS.place(); } } catch (e) {}
    try { if (window.MIG_CALL_HOLO && MIG_CALL_HOLO.clear) MIG_CALL_HOLO.clear(); } catch (e) {}
    try { if (window.MIGHOLO && MIGHOLO.close) MIGHOLO.close(); } catch (e) {}
    ov.remove(); ov = null; frame = null; SID = ""; sessT0 = 0; NUDGE = ""; document.documentElement.style.overflow = ""; document.documentElement.classList.remove("jnl-on");
    clearInterval(scrT); scrT = 0;
    try { window.dispatchEvent(new CustomEvent("maryam:call", { detail: { open: false } })); } catch (e) {}
  }

  function note(msg) {
    if (!msg) return; var n = document.createElement("div"); n.className = "jnl-note"; n.dir = EN ? "ltr" : "rtl"; n.setAttribute("translate", "no"); n.setAttribute("role", "status"); n.textContent = msg;
    document.body.appendChild(n); setTimeout(function () { n.remove(); }, 9000); return n;
  }
  /* ?live=1 (or #live=1): the call screen opens by itself (the visitor still taps «ابدأ الكلام»: a browser starts a microphone only then) */
  (function () {
    if (!/[?&#]live=1(?:[&#]|$)/.test(location.search + location.hash)) return;
    var go0 = function () { setTimeout(function () { open(); }, 300); };
    if (document.body) go0(); else document.addEventListener("DOMContentLoaded", go0);
  })();

  /* ---------- tools ---------- */
  function go(u, then) { if (!MIR && LKS) LKS.k = ""; /* the screen moves on: the mirrored search is no longer what it shows */ pending = then || null; frame.src = withLang(url(u)); var sw = ov && ov.querySelector(".jnl-hd .sw"); if (sw && ov.scrollTop < 40) sw.classList.add("new"); }

  /* ---------- nothing leaves the call by the side door ----------
     A link on the shared screen or on this page never takes this tab away from the call: a same-site page opens on the shared screen,
     another site's page in a new tab. */
  var scrT = 0;
  function absUrl(u, w) { try { return new URL(String(u == null ? "" : u), (w && w.location && w.location.href) || location.href); } catch (e) { return null; } }
  function extTab(href) { try { window.open(href, "_blank", "noopener"); } catch (e) {} }
  /* a link click → what it would do: "tab" (a new tab: target=_blank or a named target, ctrl / ⌘ / shift / middle click), "top" (_top /
     _parent: the whole tab), "" (where it is). null: not a navigation worth a look (no link, a download, mailto: / tel:, a hash link) */
  function linkOf(e, w) {
    if (e.defaultPrevented || (e.type === "auxclick" && e.button !== 1)) return null;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || typeof a.href !== "string" || a.hasAttribute("download") || /^\s*#/.test(a.getAttribute("href") || "")) return null; /* (an SVG link's href is no string) */
    var u = absUrl(a.href, w); if (!u || !/^https?:$/.test(u.protocol)) return null;
    var tg = String(a.getAttribute("target") || "").toLowerCase();
    var how = e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1 || (tg && tg !== "_self" && tg !== "_top" && tg !== "_parent") ? "tab" : tg === "_top" || tg === "_parent" ? "top" : "";
    return { u: u, same: u.origin === location.origin, how: how };
  }
  /* the shared screen's documents (every page it shows): @@ASSISTANT_EN@@'s figure and the floats hidden (SCREEN_CSS), and its links — _top /
     _parent never take this tab (that would end the call): same-site → on the screen, another site → a new tab; its window.open the same
     way. Hooked on load and, before that, by a look every 200 ms while the call is open (a link can be tapped before the page's images
     finished). */
  function scrHook() {
    var d = null, w = null; try { if (!frame) return; d = frame.contentDocument; w = frame.contentWindow; } catch (e) { return; }
    if (!d || !w || !d.documentElement || d.__migScr) return;
    d.__migScr = 1;
    try { if (!d.querySelector("style[data-mig-scr]")) { var s = d.createElement("style"); s.setAttribute("data-mig-scr", "1"); s.textContent = SCREEN_CSS; (d.head || d.documentElement).appendChild(s); } } catch (e) {}
    var click = function (e) {
      var l = linkOf(e, w); if (!l || !frame) return;
      if (l.how === "tab") return;
      if (l.how === "top") { e.preventDefault(); if (l.same) { try { w.location.href = l.u.href; } catch (x) { frame.src = l.u.href; } } else extTab(l.u.href); }
    };
    d.addEventListener("click", click, false); d.addEventListener("auxclick", click, false);
    try {
      var o0 = w.open;
      if (o0 && !o0.__mig) {
        var o1 = function (u, t) {
          var tg = String(t == null || t === "" ? "_blank" : t).toLowerCase(), a = absUrl(u, w);
          if (a && /^https?:$/.test(a.protocol)) {
            if ((tg === "_top" || tg === "_parent") && frame) { if (a.origin === location.origin) { try { w.location.href = a.href; } catch (x) { frame.src = a.href; } } else extTab(a.href); return null; }
          }
          return o0.apply(w, arguments);
        };
        o1.__mig = 1; w.open = o1;
      }
    } catch (e) {}
  }
  /* this tab's own links while a call is open (the hologram's results, the cards on the video …): nothing takes this tab away from the
     call — a same-site page opens on the shared screen (a busy screen: a new tab), another site's in a new tab */
  function topClick(e) {
    if (!ov || ov.hidden) return;
    var l = linkOf(e, window); if (!l) return;
    if (l.u.origin === location.origin && l.u.pathname === location.pathname && l.u.search === location.search && l.u.hash) return; /* this page's own anchor */
    if (l.how === "tab") return;
    e.preventDefault();
    if (!l.same) { extTab(l.u.href); return; }
    if (frame && !screenBusy()) {
      go(l.u.pathname + l.u.search + l.u.hash);
      if (stackedNow()) { var s2 = ov.querySelector(".jnl-scr"); if (s2) try { s2.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (x) { s2.scrollIntoView(); } }
      return;
    }
    extTab(l.u.href);
  }
  document.addEventListener("click", topClick, false); document.addEventListener("auxclick", topClick, false);
  function stackedNow() { try { return !!(window.matchMedia && window.matchMedia("(max-width:820px),(max-aspect-ratio:3/2)").matches); } catch (e) { return false; } }
  function onLoad() {
    scrHook();
    var d; try { d = frame.contentDocument; title.textContent = d.title.split("|")[0].split("·")[0].trim(); } catch (e) { return; }
    var p = pending; pending = null; if (p) setTimeout(function () { try { p(d, frame.contentWindow); } catch (e) { } }, 450);
  }
  function setVal(d, sel, v) {
    var el = d.querySelector(sel); if (!el || v == null || v === "") return false;
    if (el.tagName === "SELECT") {
      /* a municipality matches its option by code or by either name, so an English page (its options translated) takes «الدوحة» too */
      var n = norm(v), gc = govCode(v), opt = [].filter.call(el.options, function (o) { var tx = norm(o.textContent); return o.value && (tx.indexOf(n) > -1 || n.indexOf(norm(o.textContent.split(" · ")[0])) > -1 || norm(o.value) === n || (!!gc && (o.value === gc || tx.indexOf(norm(GOV[gc])) > -1 || tx.indexOf(norm(GOV_EN[gc])) > -1))); })[0];
      if (!opt) return false; el.value = opt.value;
    } else el.value = String(v);
    ["input", "change", "keyup"].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); });
    el.style.transition = "box-shadow .3s"; el.style.boxShadow = "0 0 0 3px rgba(90,210,255,.75)";
    setTimeout(function () { el.style.boxShadow = ""; }, 4000);
    return true;
  }
  function norm(s) { return String(s || "").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/^ال/, "").replace(/\s+/g, " ").trim().toLowerCase(); }
  function show(d, sel) { var el = d.querySelector(sel); inView(el, "start"); }
  function inView(el, at) {
    if (!el || !el.getBoundingClientRect) return; var w = el.ownerDocument && el.ownerDocument.defaultView; if (!w) return;
    try { var r = el.getBoundingClientRect(), y = r.top + w.pageYOffset - (at === "center" ? (w.innerHeight - r.height) / 2 : 70); w.scrollTo({ top: Math.max(0, y), behavior: "smooth" }); } catch (e) {}
  }
  /* a municipality: its code (DOH …), its Arabic or English name, or a city in it — the same shape as the Egypt governorates */
  function govCode(g) { if (!g) return ""; if (GOV[String(g).toUpperCase()]) return String(g).toUpperCase(); var n = norm(g); for (var k in GOV) if (norm(GOV[k]) === n || norm(GOV_EN[k]) === n || (n.length > 2 && (norm(GOV[k]).indexOf(n) > -1 || n.indexOf(norm(GOV[k])) > -1))) return k; return ""; }
  /* ---------- the page shows what the lookups found (the speed rule) ----------
     A maryam_lookup that found something puts the same search on the shared screen as soon as its RESULT is in (the screen moves before
     she speaks), so her own maryam_search for it does not load it again (run). From the result, never from the call's start: a search
     that found nothing (a foreign word too) never replaces the screen. Never over work on the screen (screenWork: a form being filled);
     the first lookup in 2.5 s only. The page moves the screen only when she did not: scrMark (every tool call's start) remembers when each
     maryam_lookup started (LK0, by toolCallId) and when she last started a tool that moves the screen (SCR.t — never the page's own
     mirror). MV0: the page's own last move. MIR: go() is running for the mirror. */
  var LKS = { k: "", t: 0, ok: 0 }, LK_SEC = { factories: "factories", suppliers: "factories", companies: "factories", products: "market", market: "market", tenders: "tenders", rfqs: "rfqs", projects: "projects", zones: "cities", cities: "cities", news: "news" };
  var SCR = { t: 0 }, LK0 = {}, LK0_N = 0, MIR = 0, MV0 = 0;
  var SCR_TOOLS = /^maryam_(search|navigate|fill_rfq|fill_contact|fill_registration|submit_form)$/;
  function scrMark(d) {
    var n = String((d && (d.toolName || d.name)) || ""), id = String((d && d.toolCallId) || ""), now = Date.now();
    if (n === "maryam_lookup" || n === "jassim_lookup") { if (id) { if (++LK0_N > 60) { LK0 = {}; LK0_N = 1; } LK0[id] = now; } return; }
    if (SCR_TOOLS.test(n)) SCR.t = now;
  }
  /* the persona started a screen tool with this lookup / item (the same step) or after it: the screen is the persona's */
  function scrMoved(d, now) { var t0 = LK0[String((d && d.toolCallId) || "")] || now - 4000; return SCR.t > 0 && SCR.t >= t0 - 50; }
  function mirror(name, a) { MIR = 1; try { run(name, a, { mirror: 1 }); } finally { MIR = 0; } }
  function lookupDone(d) {
    if (!/^(maryam|jassim)_lookup$/.test(String(d.toolName || "")) || !frame) return; /* jassim_lookup = @@ADVISOR_EN@@'s members-only data tool (the same answer) */
    var r = resJson(d.result), now = Date.now(), a = SRV[String(d.toolCallId || "")] || {}, sec, q, s, ok, n;
    if (a.bodyParams && typeof a.bodyParams === "object") a = a.bodyParams;
    n = r ? +(r.total != null ? r.total : r.count) : 0;
    if (!r || !(n > 0) || !r.results || !r.results.length) return;
    sec = LK_SEC[String(r.section || a.section || "").toLowerCase()] || ""; q = String(a.query || r.query || "").slice(0, 120);
    ok = sec === "cities" || sec === "news" || (!!sec && !!q && !!SEARCH[sec] && !(sec === "tenders" && a.market && !/^(ae|uae)$/i.test(String(a.market))));
    /* she put it on the screen in the same step: no second load; remembered, so a later maryam_search for it is skipped while the
       screen still shows it (lookupShown reads the screen) */
    if (scrMoved(d, now)) { if (ok && SEARCH[sec]) LKS = { k: sec + "|" + norm(q), t: now, ok: 1 }; return; }
    if (!ok || now - MV0 < 2500 || screenWork()) return;
    MV0 = now;
    if (!SEARCH[sec]) { LKS = { k: sec, t: now, ok: 1 }; mirror("maryam_navigate", { page: sec }); return; }
    LKS = { k: sec + "|" + norm(q), t: now, ok: 0 }; s = { section: sec, query: q }; if (a.municipality) s.municipality = String(a.municipality);
    mirror("maryam_search", s);
  }  /* is this search the one on the screen from a lookup (the last 20 s)? While the mirror's page loads (ok 0, ≤ 10 s) yes; then only while
     the screen really shows that section with these words in its search box (the screen may have moved since — another tool,
     MARYAM_CALL.show, a tap inside it) */
  function lookupShown(a) {
    a = a || {}; var sec = LK_SEC[a.section] || a.section, now = Date.now();
    if (!LKS.k || now - LKS.t >= 20000 || LKS.k !== sec + "|" + norm(a.query)) return false;
    return LKS.ok ? frameHas(sec, a.query) : now - LKS.t < 10000;
  }
  /* the screen shows section sec's page with q in its search box — the same normalisation as the key (norm: a leading «ال» too) */
  function frameHas(sec, q) {
    var f = SEARCH[sec], w = null, b = null;
    try { w = frame && frame.contentWindow; if (f && w && pageKey(w) === sec) b = w.document.querySelector(f[0]); } catch (e) { b = null; }
    return !!b && norm(b.value).indexOf(norm(q)) > -1;
  }
  /* work a navigation would lose, for the page's OWN moves above: a text field of a real form (the RFQ, contact and registration forms)
     that differs from its page value. A list's filters and its script-filled selects are no work (screenBusy counts every select whose
     options a script filled, so it is true on most list pages) */
  function screenWork() {
    var d = null, f, i, x, t; try { d = frame && frame.contentDocument; } catch (e) { return false; }
    if (!d || !d.querySelector) return false;
    f = d.querySelectorAll("form input, form textarea");
    for (i = 0; i < f.length; i++) {
      x = f[i]; t = String(x.type || "").toLowerCase();
      if (/^(hidden|submit|button|reset|search|image|file|checkbox|radio|range|color)$/.test(t) || (x.closest && x.closest("[role=search]"))) continue;
      if (String(x.value || "") !== String(x.defaultValue || "")) return true;
    }
    return false;
  }

  /* ---------- the tools (the Egypt run(), with Qatar pages and forms) ----------
     Every tool call is also shown on the holographic workspace (holo.js de-duplicates the same call reported twice). own: the call's tool
     handler (sdkRun) runs it and @@ASSISTANT_EN@@ hears what the screen really shows — run() then returns a Promise of that text */
  var PLAN_RX = /^(profile|basic|premium|partner|strategic)$/, REG = { plan: "" };
  var CATS = { steel: /حديد|صلب|معادن|steel|metal|alumin/i, wood: /خشب|أخشاب|اخشاب|wood|timber/i, plastic: /بلاستيك|plastic|pvc|hdpe/i, food: /غذ|أغذية|اغذية|food/i, paper: /ورق|كرتون|paper|carton/i, chem: /كيم|chemical/i, oil: /نفط|غاز|بترول|oil|gas/i, other: /أخرى|اخرى|other/i };
  function run(name, a, o) {
    a = a && typeof a === "object" ? a : {}; o = o || {};
    if (name === "maryam_search" && !(o.mirror || o.force) && lookupShown(a)) return; /* already on the screen (lookupDone) */
    try { if (window.MIGHOLO && MIGHOLO.act) MIGHOLO.act(name, a, { who: persona }); } catch (e) {}
    if (!o.own) logAct(name, a);
    if (!o.own && LV && !LV.closed && LV.own && LV.own[name]) return; /* its handler (sdkRun) does it and answers her */
    if (!frame) return o.own ? T("ما تم: شاشة المكالمة مقفلة.", "Not done: the call's screen is closed.") : undefined;
    /* @@ADVISOR_EN@@'s own tools (company profile, e-mail drafts and sends): data/jassim-tools.js answers him with what really happened */
    if (/^jassim_/.test(name)) {
      var ST = window.JASSIM_TOOLS, pr = ST && ST.run ? ST.run(name, a) : null;
      if (!o.own) return;
      return pr || Promise.resolve(T("ما تم: أدوات @@ADVISOR_AR@@ غير محمّلة في هذه الصفحة.", "Not done: @@ADVISOR_EN@@'s tools are not loaded on this page."));
    }
    if (name === "maryam_navigate") {
      var p = PAGES[a.page] ? a.page : "home", h = "";
      if (p === "region") h = govCode(a.municipality || a.governorate) ? "#" + govCode(a.municipality || a.governorate) : "";
      if (p === "register" && PLAN_RX.test(a.plan)) { h = "#" + a.plan; REG.plan = a.plan; }
      go(p + ".html" + h); say("➜ " + (NAMES[p] ? NAMES[p][EN ? 1 : 0] : p)); return;
    }
    if (name === "maryam_search") {
      var s = SEARCH[a.section] ? a.section : "factories", f = SEARCH[s], lk = o.mirror ? LKS : null, em = a.municipality || a.governorate;
      go(s + ".html", function (d) {
        setVal(d, f[0], a.query);
        if (em && f[1]) setVal(d, f[1], GOV[govCode(em)] || em);
        show(d, f[0]);
        if (lk) lk.ok = 1; /* the mirror's page is on the screen with its words (lookupShown reads the screen from now on) */
      });
      say("🔎 " + (a.query || "")); return;
    }
    if (name === "maryam_fill_rfq") {
      go("contact.html#rfq-form", function (d) {
        /* the form holds only what the visitor said: its example values go first */
        ["#r-p", "#r-q", "#r-c", "#r-x"].forEach(function (k) { var x = d.querySelector(k); if (x) x.value = ""; });
        setVal(d, "#r-p", a.product); setVal(d, "#r-q", a.quantity); setVal(d, "#r-c", a.city || (GOV[govCode(a.municipality)] || a.municipality)); setVal(d, "#r-x", a.details);
        setVal(d, "#r-s", a.sector);
        setVal(d, "#r-n", a.name); setVal(d, "#r-co", a.company); setVal(d, "#r-e", a.email); setVal(d, "#r-ph", a.phone); show(d, "#rfq-form");
      });
      say(T("📝 أعبّي لك طلب عرض السعر…", "📝 Filling your quote request…")); return;
    }
    if (name === "maryam_fill_contact") {
      go("contact.html", function (d) {
        ["#c-n", "#c-p", "#c-s", "#c-m"].forEach(function (k) { var x = d.querySelector(k); if (x) x.value = ""; });
        setVal(d, "#c-n", a.name); setVal(d, "#c-e", a.email); setVal(d, "#c-p", a.phone); setVal(d, "#c-s", a.subject); setVal(d, "#c-m", a.message); show(d, "#msgF");
      });
      say(T("✉️ أعبّي لك رسالة التواصل…", "✉️ Filling the contact form…")); return;
    }
    if (name === "maryam_fill_registration") return regFill(a);
    if (name === "maryam_submit_form") return submitForm(a, o);
  }
  /* ---------- the registration (register.html: the plan, then the wizard's steps; the documents, the signature, the terms box and the
     payment are the visitor's own — this code never touches a file input, the signature pad, a checkbox of consent or a card field) ---------- */
  function regFields(a) {
    return [["#r-name", a.company_name], ["#r-mgr", a.manager], ["#r-tel", a.phone], ["#r-pob", a.po_box], ["#r-emi", GOV[govCode(a.municipality || a.governorate)] || a.municipality || a.governorate],
      ["#r-addr", a.address], ["#r-cr", a.trade_licence], ["#r-lic", a.industrial_licence], ["#r-vat", a.trn ? String(a.trn).replace(/[^\d]/g, "") : ""], ["#r-web", a.website], ["#r-mail", a.email],
      ["#r-act", a.activity], ["#r-prod", a.products ? String(a.products).split(/\s*[،,\n]\s*/).filter(Boolean).join("\n") : ""],
      ["#o-name", a.officer_name || a.owner_name], ["#o-mob", a.officer_mobile || a.owner_mobile], ["#o-mail", a.officer_email || a.owner_email]];
  }
  function fieldName(el) { var l = el && el.closest ? el.closest("label") : null, t = l && l.childNodes[0] ? String(l.childNodes[0].textContent || "") : ""; return t.replace(/\*/g, "").replace(/\s+/g, " ").trim(); }
  function regStep(d) { var on = d.querySelector("#regF .stp.on"); return on ? +on.getAttribute("data-s") : -1; }
  function regLast(d) { var n = -1; [].forEach.call(d.querySelectorAll("#regF .stp[data-s]"), function (x) { n = Math.max(n, +x.getAttribute("data-s")); }); return n; }
  /* what the current step still asks for (its empty required fields, its files, the signature) — said to @@ASSISTANT_EN@@, never guessed */
  function regNeeds(d) {
    var on = d.querySelector("#regF .stp.on"), need = [], files = [];
    if (!on) return { need: need, files: files };
    [].forEach.call(on.querySelectorAll("[required]"), function (x) { if (x.type === "file" || x.type === "checkbox") return; if (!String(x.value || "").trim()) need.push(fieldName(x)); });
    /* the files the step requires (their label carries «*»); the optional ones are his choice */
    [].forEach.call(on.querySelectorAll('input[type="file"]'), function (x) { var l = x.closest ? x.closest("label") : null; if ((!x.files || !x.files.length) && l && /\*/.test(String(l.textContent || ""))) files.push(fieldName(x)); });
    if (on.querySelector("canvas.sig")) files.push(T("التوقيع", "the signature"));
    if (on.querySelector('input[type="checkbox"]#o-terms') && !on.querySelector("#o-terms").checked) files.push(T("مربع الإقرار والموافقة على الشروط", "the terms box"));
    return { need: need, files: files };
  }
  function stepTitle(d) { var t = d.querySelector("#stTitle"); return t ? String(t.textContent || "").trim() : ""; }
  function regFill(a) {
    var plan = PLAN_RX.test(a.plan) ? a.plan : "", res = null, P = new Promise(function (r) { res = r; });
    var fill = function (d) {
      var got = [];
      regFields(a).forEach(function (x) { if (x[1] != null && String(x[1]).trim() !== "" && setVal(d, x[0], x[1])) got.push(fieldName(d.querySelector(x[0]))); });
      /* the sectors: the page's own checkboxes, ticked from the activity's words (the visitor can change them) */
      var cw = String((a.categories || "") + " " + (a.activity || "")), tick = 0;
      var ck = "," + String(a.categories || "").toLowerCase().replace(/\s+/g, "") + ",";
      if (a.categories || a.activity) for (var k in CATS) if (CATS.hasOwnProperty(k) && (CATS[k].test(cw) || ck.indexOf("," + k + ",") > -1)) { var cb = d.querySelector('#regF input[name="cat"][value="' + k + '"]'); if (cb && !cb.checked) { cb.checked = true; tick++; try { cb.dispatchEvent(new Event("change", { bubbles: true })); } catch (e) {} } }
      if (tick) got.push(T("القطاعات", "Categories"));
      show(d, "#form");
      var nd = regNeeds(d), st = regStep(d), ttl = stepTitle(d);
      res("Registration form on the screen" + (REG.plan ? " (plan " + REG.plan + ")" : "") + ". Filled now: " + (got.length ? got.join(", ") : "nothing new") + ". Current step " + st + (ttl ? " (" + ttl + ")" : "")
        + (nd.need.length ? ": still empty here: " + nd.need.join(", ") + ". Ask for one or two of them, never invent any." : ": its typed fields are complete.")
        + (nd.files.length ? " The visitor does these himself on the screen: " + nd.files.join(", ") + "." : "")
        + " When the visitor confirms this step, call maryam_submit_form with form=registration.");
    };
    var w = null; try { w = frame.contentWindow; } catch (e) {}
    if (w && pageKey(w) === "register" && frame.contentDocument && frame.contentDocument.querySelector("#regF")) {
      var d0 = frame.contentDocument;
      /* another plan on the open page: its own «سجّل الآن» button (the page sets the plan and opens step 1; the typed fields stay) */
      if (plan && plan !== REG.plan) { var pb = d0.querySelector('[data-plan="' + plan + '"]'); if (pb) { pb.click(); REG.plan = plan; } }
      setTimeout(function () { try { fill(d0); } catch (e) { res("Not filled: the registration page did not answer."); } }, 250);
    } else {
      if (plan) REG.plan = plan;
      go("register.html#" + (plan || "form"), function (d) { fill(d); });
      setTimeout(function () { res("Not filled yet: the registration page is still loading on the screen. Say so honestly and try again in a moment."); }, 9000);
    }
    say(T("🏭 أعبّي لك التسجيل… راجع البيانات", "🏭 Filling your registration… please review"));
    return P;
  }
  /* maryam_submit_form: the form's own button, once per call; ONLY the platform's answer with a reference ("mig:inquiry" {ref, kind}
     on the screen's window) is announced as sent. Registration: one step per call — the wizard's «التالي», never its payment */
  function submitForm(a, o) {
    var d, w; try { d = frame.contentDocument; w = frame.contentWindow; } catch (e) { return o.own ? "Not sent: the screen cannot be reached." : undefined; }
    var SEL = { contact: "#msgF", rfq: "#rfq-form", registration: "#regF" };
    var fm = d.querySelector(SEL[a.form] || "#rfq-form") || d.querySelector("#regF, #rfq-form, #msgF");
    if (!fm) { say(T("ما في نموذج مفتوح على الشاشة أرسله.", "There is no open form on the screen to send.")); return o.own ? "Not sent: there is no such form open on the screen. Open it first with the matching fill tool." : undefined; }
    var res = null, P = new Promise(function (r) { res = r; }), done = false, to = 0, poll = 0, t0 = Date.now(), reg = fm.id === "regF";
    var fin = function (msg, toLLM) { if (done) return; done = true; clearTimeout(to); clearInterval(poll); try { w.removeEventListener("mig:inquiry", h); } catch (e) {} w.__migMaryamSubmit = 0; if (msg) say(msg); res(toLLM || msg); };
    var h = function (e) {
      var x = (e && e.detail) || {};
      if (x.ref && !x.error && x.ok !== false) { try { window.dispatchEvent(new CustomEvent("mig:agent-action", { detail: { tool: "maryam_submit_form", ok: true } })); } catch (z) {} }
      if (x.ref && !x.error && x.ok !== false) fin("✅ " + T("انرسل برقم ", "Sent — reference ") + x.ref, "SENT: the platform answered with reference " + x.ref + (reg ? ". Tell the visitor his registration request is in; the payment is his own, online only, on the secure payment page, and the account is activated after payment." : ". Say the reference number once."));
      else fin("⚠️ " + (x.code === "offline" ? T("ما انرسل: خادم المنصة غير متاح الحين.", "Not sent: the platform's server is not reachable right now.") : T("ما انرسل: ", "Not sent: ") + String(x.error || x.code || "")), "NOT SENT: " + String(x.error || x.code || "the platform refused it") + ". Say it was not sent and why; never say it was sent.");
    };
    w.addEventListener("mig:inquiry", h); w.__migMaryamSubmit = 1;
    if (reg) {
      var s0 = regStep(d), last = regLast(d), on = d.querySelector("#regF .stp.on");
      /* the payment step: the visitor's own (the secure payment page); a card field is never filled or pressed for him */
      if (on && on.querySelector('#c-no, [autocomplete="cc-number"], input[name="pm"]')) { fin(T("💳 الدفع تكمله أنت بنفسك في صفحة الدفع الآمنة", "💳 You complete the payment yourself on the secure payment page"), "NOT PRESSED: this is the payment step. The visitor pays himself, online only, on the secure payment page; never ask for, read or say card details."); return o.own ? P : undefined; }
      var nx = d.querySelector("#next"); if (!nx) { fin("", "Not moved: the registration form has no next button on the screen."); return o.own ? P : undefined; }
      say(T("➡️ الخطوة التالية في التسجيل — راجع البيانات", "➡️ Next registration step — please review"));
      nx.click();
      poll = setInterval(function () {
        if (done) return;
        var t = Date.now() - t0, st = regStep(d), er = d.querySelector("#regF #err"), et = er ? String(er.textContent || "").trim() : "";
        if (st !== s0 && st >= 0 && t > 300) {
          if (st >= last && t < 4000) return; /* the final step: the platform's answer (mig:inquiry) is on its way */
          var nd = regNeeds(d), ttl = stepTitle(d);
          fin("", "MOVED to step " + st + (ttl ? " (" + ttl + ")" : "") + ". Review it with the visitor." + (nd.need.length ? " Still empty here: " + nd.need.join(", ") + "." : "") + (nd.files.length ? " The visitor does these himself on the screen: " + nd.files.join(", ") + " (you never upload, sign or tick for him)." : ""));
          return;
        }
        if (st === s0 && et && t > 600 && !d.querySelector("#paying")) { fin("✍️ " + et, "NOT MOVED: the form says: " + et + ". Tell the visitor what is missing; he completes documents, signature and the terms box himself."); return; }
      }, 200);
    } else {
      say(T("⏳ أرسل الطلب… أنتظر رد المنصة", "⏳ Sending… waiting for the platform's answer"));
      var sb = fm.querySelector('[type="submit"]');
      if (sb && sb.click) sb.click(); else if (fm.requestSubmit) fm.requestSubmit(); else fm.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      /* a form that stopped on its own validation shows the reason; no answer at all is never reported as sent */
      setTimeout(function () { if (done) return; var er = d.querySelector(".ferr:not([hidden]), #rfqErr:not([hidden])"); if (er && er.textContent.trim()) fin("✍️ " + er.textContent.trim(), "NOT SENT: the form says: " + er.textContent.trim()); }, 1200);
    }
    to = setTimeout(function () { fin(T("⚠️ ما في رد من المنصة لين الحين — الطلب ما تأكد.", "⚠️ No answer from the platform yet — the request is not confirmed."), "NOT CONFIRMED: the platform has not answered. Never say it was sent."); }, 25000);
    return o.own ? P : undefined;
  }

  /* ---------- action layer helpers ---------- */
  function sayAny(msg) { if (toast && ov && !ov.hidden) say(msg); else note(msg); }
  /* activity log of what @@ASSISTANT_EN@@ did (this tab only) */
  function logAct(name, a) {
    try { var L = JSON.parse(sessionStorage.getItem("mig-agent-log") || "[]"); L.unshift({ at: new Date().toISOString(), who: persona, tool: name, q: String(a.query || a.product || a.deal || a.topic || a.ref || "").slice(0, 80) }); sessionStorage.setItem("mig-agent-log", JSON.stringify(L.slice(0, 50))); } catch (e) {}
  }
  /* anything typed or chosen on the screen's page (a form, a filter): MARYAM_CALL.show never replaces it unless asked */
  function screenBusy() {
    var d = null; try { d = frame && frame.contentDocument; } catch (e) { return false; }
    if (!d || !d.querySelector) return false;
    var f = d.querySelectorAll("input,textarea,select");
    for (var i = 0; i < f.length; i++) {
      var x = f[i], t = String(x.type || "").toLowerCase();
      if (/^(hidden|submit|button|reset|search|image|file)$/.test(t) || (x.closest && x.closest("[role=search]"))) continue;
      if (x.tagName === "SELECT") { for (var j = 0; j < x.options.length; j++) if (x.options[j].selected !== x.options[j].defaultSelected) return true; continue; }
      if (t === "checkbox" || t === "radio") { if (x.checked !== x.defaultChecked) return true; continue; }
      if (String(x.value || "") !== String(x.defaultValue || "")) return true;
    }
    return false;
  }
  function resJson(r) {
    for (var n = 0; n < 3 && r != null; n++) {
      if (typeof r === "string") { try { r = JSON.parse(r); } catch (x) { return null; } continue; }
      if (typeof r !== "object") return null;
      if (r.results || r.found != null || r.title || r.id || r.text) return r;
      r = r.result != null ? r.result : r.data != null ? r.data : r.body;
    }
    return null;
  }
  /* ---------- the public API (data/maryam-live.js opens the call; holo.js, call-holo.js and captions.js read it) ---------- */
  window.MARYAM_CALL = { open: open, close: close, run: run,
    persona: function () { return persona; },
    isOpen: function () { return !!(ov && !ov.hidden); },
    /* the SDK call's state */
    live: function () { return LV ? { state: LV.st, session_id: LV.sid || SID, ready: LV.ready, muted: LV.muted, text_only: LV.textOnly, stand: !!LV.stand, keyed: K.on, max_session_sec: LV.max } : null; },
    /* is she speaking (her text still streaming, or her voice still playing it)? data/call-holo.js keeps its cards up while she talks */
    speaking: function () { var s = LV && !LV.closed && LV.spk; return !!(s && (s.on || Date.now() < (s.until || 0))); },
    screenBusy: screenBusy,
    /* a line for the persona's LLM in the live session (no reply of its own): data/jassim-tools.js tells @@ADVISOR_EN@@ what the member did on
       the screen himself (his «أرسل» click and its result) */
    context: function (text) { var me = LV; if (!me || me.closed || !me.client || !me.ready || !me.client.addContext) return false; try { me.client.addContext(String(text || "").slice(0, 600)); return true; } catch (e) { return false; } },
    /* the chroma key on the stage's video, for tests and calibration (the call turns it on by itself for a stand:true session) */
    _key: function (on) { if (on) keyOn(); else keyOff(); return K.on; },
    /* the last call's start, in ms after the «ابدأ» tap (tmMark) — null before the first call */
    timing: function () { return TM ? tmOut(TM) : null; },
    /* maryam-live.js calls it when her box opens: the pinned SDK comes into the cache and the browser opens its connections to Anam
       before the visitor taps «اضغط هنا ونتكلم», so the tap does not wait for a download (nothing is started, no token is asked for) */
    warm: function () {
      if (warm.done) return; warm.done = true;
      try { if (navigator.connection && navigator.connection.saveData) return; } catch (e) {}
      ["https://api.anam.ai", "https://cdn.jsdelivr.net"].forEach(function (h) { try { var l = document.createElement("link"); l.rel = "preconnect"; l.href = h; l.crossOrigin = "anonymous"; document.head.appendChild(l); } catch (e) {} });
      loadSdk().then(null, function () {});
    },
    /* 🌐 lang() = {current, def, stored, applied, warn}; lang(code) = the person's choice (tests, the console) */
    lang: function (code) { if (code != null && code !== "") langSet(code); return { current: callLang(), def: langDef(), stored: langStored(), applied: LG.applied, warn: LG.warn }; },
    /* «وضع الإزعاج»: noise() = the guard's state; noise(true | false) switches noisy-room mode (this call only) */
    noise: function (on) {
      if (on === true || on === false) nzSet(on, "api");
      var z = LV && LV.nz;
      return { on: NZ.on, why: NZ.why, false_interruptions: NZ.fis.length, last: NZ.last, offer: Date.now() < NZ.offerUntil, gate: !!(z && z.gate), eos: z ? z.eos : null, meter: !!(z && z.meterOk), mic: (LV && LV.micUsed) || "", mic_error: (LV && LV.micErr) || "",
        near: { measured: !!(z && z.nearEver), now: !!(z && z.nearOk), opens: NZ.near, not_speech: NZ.nearMiss, his: NZ.his, level: z ? z.lv : -1, room: z ? z.room : 0, threshold: z ? z.thr : 0 }, missed_by_anam: NZ.missed };
    } };
  /* the open call's shared screen shows a same-site page; it never replaces a screen that holds work unless asked (o.force) */
  window.MARYAM_CALL.show = function (u, o) { u = String(u || ""); if (!frame || !ov || ov.hidden || !/^\/?(?!\/)[^\s"'<>\\:]*$/.test(u)) return false; if (!(o && o.force) && screenBusy()) return false; go(u); return true; };
  /* a holo card's result tapped by the visitor (data/call-holo.js): its page on the shared screen — never over work on the screen (then a
     new tab) — and on stacked layouts the call scrolls to the screen like «الشاشة». The tap counts as the screen's last move (MV0) */
  window.MARYAM_CALL.showCard = function (u) {
    u = String(u || ""); if (!frame || !ov || ov.hidden || !/^\/?(?!\/)[^\s"'<>\\:]*$/.test(u)) return false;
    if (screenWork()) { var a = absUrl(u); if (!a) return false; extTab(a.href); return true; }
    MV0 = Date.now(); go(u);
    var sw = ov.querySelector(".jnl-hd .sw"); if (sw) sw.classList.remove("new");
    if (stackedNow()) { var s2 = ov.querySelector(".jnl-scr"); if (s2) try { s2.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { s2.scrollIntoView(); } }
    return true;
  };
})();
