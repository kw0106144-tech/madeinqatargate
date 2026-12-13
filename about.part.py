# About page (replaces the earlier simple version in pages.part.py)
PAGES['about'] = ('عن المنصة – صنع في قطر', 'home', COMMON_CSS + '''
.ahero { position: relative; min-height: 560px; display: flex; align-items: flex-end; color: #fff; overflow: hidden; background: #3F0A1A; }
.ahero video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.ahero::after { content: ""; position: absolute; inset: 0; background: linear-gradient(270deg, rgba(3,30,16,.92) 0%, rgba(3,30,16,.65) 45%, rgba(3,30,16,.2) 100%), linear-gradient(0deg, rgba(3,30,16,.7), transparent 50%); }
.ahero .wrap { position: relative; z-index: 1; padding-block: 60px 48px; display: flex; flex-direction: column; gap: 14px; width: 100%; }
.ahero .crumb { font-size: .82rem; opacity: .8; } .ahero .crumb a { color: #fff; }
.ahero .since { align-self: flex-start; background: var(--gold); color: #fff; font-weight: 800; border-radius: 99px; padding: 3px 14px; font-size: .86rem; }
.ahero h1 { font-size: clamp(1.9rem, 4.4vw, 3.2rem); font-weight: 900; line-height: 1.3; max-width: 16em; }
.ahero h1 em { font-style: normal; color: #E2BE72; }
.ahero p { max-width: 44em; opacity: .92; font-size: 1.05rem; }
.ahero .acts { display: flex; gap: 10px; flex-wrap: wrap; }
.days { display: inline-flex; align-items: baseline; gap: 10px; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.25); border-radius: 14px; padding: 8px 16px; align-self: flex-start; backdrop-filter: blur(6px); }
.days b { font-size: 2rem; font-weight: 900; color: #E2BE72; font-variant-numeric: tabular-nums; }
.anav { position: sticky; top: calc(env(safe-area-inset-top, 0px) + 74px); z-index: 20; background: var(--surface); border-bottom: 1px solid var(--line); box-shadow: 0 10px 20px -18px rgba(0,0,0,.35); }
.anav .wrap { display: flex; gap: 4px; overflow-x: auto; padding-block: 8px; scrollbar-width: none; }
.anav a { flex: none; padding: 6px 14px; border-radius: 99px; font-size: .86rem; font-weight: 700; color: var(--fg); white-space: nowrap; }
.anav a.on { background: var(--green); color: #fff; }
.asec { padding-block: 54px; scroll-margin-top: 130px; }
.asec.alt { background: var(--sunken); }
.ahead { display: flex; flex-direction: column; gap: 6px; margin-bottom: 22px; }
.ahead .eb { color: var(--gold-deep); font-weight: 800; font-size: .85rem; }
.ahead h2 { font-size: clamp(1.4rem, 3vw, 2.1rem); font-weight: 900; }
.ahead p { color: var(--muted); max-width: 52em; }
.who { display: grid; grid-template-columns: 1.05fr 1fr; gap: 28px; align-items: center; }
.who .txt { display: flex; flex-direction: column; gap: 12px; font-size: 1.02rem; line-height: 1.95; }
.who .txt b { color: var(--green); }
.apic { position: relative; margin: 0; border-radius: 20px; overflow: hidden; aspect-ratio: 16 / 9; background: #0B1F14; box-shadow: 0 24px 50px -30px rgba(0,0,0,.6); }
.apic img { width: 100%; height: 100%; object-fit: cover; display: block; }
.apic figcaption { position: absolute; bottom: 0; inset-inline: 0; padding: 14px 18px; background: linear-gradient(0deg, rgba(0,0,0,.75), transparent); color: #fff; font-weight: 800; }
.apic figcaption small { display: block; font-weight: 600; opacity: .85; }
.astats { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; margin-top: 30px; }
.astats div { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 16px; text-align: center; border-top: 4px solid var(--green); }
.astats b { display: block; font-size: 1.9rem; font-weight: 900; color: var(--green); font-variant-numeric: tabular-nums; }
.astats span { font-size: .82rem; color: var(--muted); font-weight: 700; }
.org { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 22px; align-items: start; }
.tiers { display: flex; flex-direction: column; align-items: stretch; gap: 0; }
.tier { position: relative; text-align: start; font: inherit; color: var(--fg); background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 14px 16px; cursor: pointer; display: grid; grid-template-columns: 52px 1fr; gap: 12px; align-items: center; transition: transform .2s ease, border-color .2s ease, box-shadow .2s ease; }
.tier:hover { transform: translateX(-4px); }
.tier.on { border-color: var(--green); box-shadow: 0 14px 28px -20px rgba(94,15,39,.6); background: var(--green-soft); }
.tier .lg { width: 52px; height: 52px; border-radius: 12px; background: #fff; border: 1px solid var(--line); display: grid; place-items: center; overflow: hidden; font-size: 1.5rem; }
.tier .lg img { max-width: 92%; max-height: 92%; }
.tier small { display: block; color: var(--gold-deep); font-weight: 800; font-size: .72rem; }
.tier b { font-size: .95rem; line-height: 1.45; }
.link { height: 26px; width: 2px; margin-inline-start: 41px; background: repeating-linear-gradient(180deg, var(--green) 0 5px, transparent 5px 9px); }
.odet { background: var(--surface); border: 1px solid var(--line); border-radius: 20px; padding: 24px; display: flex; flex-direction: column; gap: 12px; min-height: 100%; }
.odet h3 { font-size: 1.3rem; font-weight: 900; }
.odet .role { align-self: flex-start; }
.odet ul { margin: 0; padding-inline-start: 18px; display: flex; flex-direction: column; gap: 6px; }
.odet .ofacts { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.odet .ofacts div { background: var(--sunken); border-radius: 12px; padding: 10px 12px; font-size: .84rem; }
.odet .ofacts b { display: block; font-size: .74rem; color: var(--muted); }
.avm { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 22px; }
.vmtabs { display: flex; flex-direction: column; gap: 8px; }
.vmtabs button { font: inherit; text-align: start; border: 1px solid var(--line); background: var(--surface); border-radius: 14px; padding: 14px 16px; cursor: pointer; font-weight: 800; color: var(--fg); display: flex; align-items: center; gap: 10px; transition: all .2s ease; }
.vmtabs button span { font-size: 1.4rem; }
.vmtabs button.on { background: #8A1538; color: #fff; border-color: #8A1538; transform: translateX(-6px); }
.vmbody { position: relative; background: linear-gradient(135deg, #8A1538, #A3204A); color: #fff; border-radius: 22px; padding: 34px; min-height: 260px; overflow: hidden; display: flex; flex-direction: column; justify-content: center; gap: 12px; }
.vmbody::before { content: "”"; position: absolute; top: -40px; inset-inline-end: 20px; font-size: 14rem; line-height: 1; color: rgba(255,255,255,.08); font-family: Georgia, serif; }
.vmbody small { color: #E2BE72; font-weight: 800; }
.vmbody p { font-size: clamp(1.15rem, 2.2vw, 1.55rem); font-weight: 800; line-height: 1.75; position: relative; }
.vmbody .vals { display: flex; flex-wrap: wrap; gap: 8px; }
.vmbody .vals span { display: inline-block; background: rgba(255,255,255,.14); border: 1px solid rgba(255,255,255,.3); border-radius: 12px; padding: 8px 14px; font-weight: 700; font-size: .92rem; }
.vmbody .vals span b { display: block; font-size: .78rem; opacity: .8; font-weight: 600; }
.swap2 { animation: swap2 .45s ease both; } @keyframes swap2 { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.goals { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.goal { position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 20px; display: flex; flex-direction: column; gap: 8px; overflow: hidden; transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease; }
.goal:hover { transform: translateY(-5px); box-shadow: 0 20px 34px -24px rgba(94,15,39,.55); border-color: var(--green); }
.goal .n { position: absolute; top: 10px; inset-inline-end: 16px; font-size: 3rem; font-weight: 900; color: var(--green-soft); line-height: 1; }
.goal .ic { width: 50px; height: 50px; border-radius: 14px; background: var(--green-soft); display: grid; place-items: center; font-size: 1.5rem; position: relative; }
.goal h3 { font-size: 1.05rem; font-weight: 800; position: relative; }
.goal p { color: var(--muted); font-size: .88rem; position: relative; }
.rail { position: relative; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; padding-bottom: 8px; scroll-behavior: smooth; }
.rail-in { position: relative; min-width: 100%; }
.rail .trk { position: absolute; top: 58px; inset-inline: 0; height: 18px; background: repeating-linear-gradient(90deg, #8B6B3E 0 6px, transparent 6px 22px); opacity: .55; border-radius: 4px; }
.rail .trk::before, .rail .trk::after { content: ""; position: absolute; inset-inline: 0; height: 3px; background: #6B7280; border-radius: 2px; }
.rail .trk::before { top: 2px; } .rail .trk::after { bottom: 2px; }
.rail .done { position: absolute; top: 64px; inset-inline-start: 0; height: 6px; width: 0; border-radius: 3px; background: linear-gradient(270deg, var(--green), var(--gold)); opacity: .9; }
.rail .sts { position: relative; display: grid; gap: 14px; padding-top: 96px; }
.rail .st { position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 5px; transition: transform .35s ease, border-color .35s ease, box-shadow .35s ease; }
.rail .st::before { content: ""; position: absolute; top: -40px; left: 50%; transform: translateX(-50%); width: 18px; height: 18px; border-radius: 50%; background: var(--surface); border: 4px solid #9CA3AF; transition: all .35s ease; z-index: 1; }
.rail .st::after { content: ""; position: absolute; top: -22px; left: 50%; width: 2px; height: 22px; background: var(--line); }
.rail .st.past::before { border-color: var(--green); }
.rail .st.on { transform: translateY(-6px); border-color: var(--gold); box-shadow: 0 18px 30px -22px rgba(163,129,65,.8); }
.rail .st.on::before { background: var(--gold); border-color: var(--gold); box-shadow: 0 0 0 7px rgba(156,111,36,.28); }
.rail .st.future { border-style: dashed; }
.rail .y { font-weight: 900; color: var(--green); font-size: 1.05rem; } .rail .y small { font-size: .7rem; color: var(--gold-deep); font-weight: 800; margin-inline-start: 6px; }
.rail .st b { font-size: .92rem; line-height: 1.45; } .rail .st p { color: var(--muted); font-size: .8rem; }
.rail .st .ic { font-size: 1.3rem; }
.train { position: absolute; top: 4px; left: 0; right: auto; width: 230px; height: 70px; z-index: 3; pointer-events: none; will-change: transform; }
.train svg { width: 100%; height: 100%; overflow: visible; }
.train .wh { transform-box: fill-box; transform-origin: center; animation: whl .6s linear infinite; }
.train.stop .wh { animation-play-state: paused; }
.train .smk { animation: smk 1.4s ease-out infinite; transform-box: fill-box; transform-origin: center; }
.train.stop .smk { animation-duration: 2.6s; }
@keyframes whl { to { transform: rotate(-360deg); } }
@keyframes smk { 0% { opacity: .7; transform: translate(0,0) scale(.6); } 100% { opacity: 0; transform: translate(18px,-16px) scale(1.6); } }
.rail-ctl { display: flex; gap: 8px; justify-content: center; margin-top: 10px; }
.rail-ctl button { font: inherit; font-size: .8rem; font-weight: 700; border: 1px solid var(--line); background: var(--surface); color: var(--fg); border-radius: 99px; padding: 4px 14px; cursor: pointer; }
.acc { display: flex; flex-direction: column; gap: 10px; }
.acc details { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; }
.acc summary { cursor: pointer; list-style: none; padding: 16px 18px; font-weight: 800; display: flex; align-items: center; gap: 12px; }
.acc summary::-webkit-details-marker { display: none; }
.acc summary span.i { width: 38px; height: 38px; border-radius: 10px; background: var(--green-soft); display: grid; place-items: center; flex: none; }
.acc summary::after { content: "+"; margin-inline-start: auto; font-size: 1.3rem; color: var(--green); transition: transform .2s ease; }
.acc details[open] summary::after { transform: rotate(45deg); }
.acc details[open] { border-color: var(--green); }
.acc .bd { padding: 0 18px 18px 18px; padding-inline-start: 68px; color: var(--muted); display: flex; flex-direction: column; gap: 8px; font-size: .92rem; }
.acc .bd b { color: var(--fg); }
.tbd { background: var(--gold-soft); color: var(--gold-deep); border-radius: 6px; padding: 0 6px; font-weight: 700; font-size: .8rem; }
.acta { background: linear-gradient(135deg, var(--green-deep), var(--green)); color: #fff; border-radius: 22px; padding: 30px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
.acta h2 { font-size: 1.5rem; font-weight: 900; }
@media (max-width: 1000px) { .who, .org, .avm { grid-template-columns: 1fr; } .astats { grid-template-columns: repeat(3, 1fr); } .goals { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 560px) { .astats { grid-template-columns: repeat(2, 1fr); } .goals { grid-template-columns: 1fr; } .ahero { min-height: 520px; } .acc .bd { padding-inline-start: 18px; } }
''', '''
<section class="ahero" id="top">
  <img src="img/about-poster.jpg" alt="" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
  <div class="wrap">
    <nav class="crumb"><a href="home.html">الرئيسية</a> › عن المنصة</nav>
    <span class="since">منذ عام 2020</span>
    <h1>اليد التي تساند <em>المصنع القطري</em> ليستمر وينتشر</h1>
    <p>منصة صنع في قطر هي منظومة رقمية متكاملة للصناعة والتوريدات والمشتريات والتصدير، تعمل تحت مظلة اتحاد الصناعات لدول مجلس التعاون الخليجي، أُطلقت في عام 2020، وتُعد المنصة الأولى التي تساعد المصانع القطرية في التوسع محلياً وخليجياً وعالمياً، ووصول المنتجات القطرية إلى حصة سوقية متطورة.</p>
    <span class="days"><b class="num" id="days">0</b><span>سنوات في خدمة المصانع القطرية منذ 2020</span></span>
    <div class="acts"><a class="btn btn-gold" href="register.html">سجّل مصنعك</a><a class="btn" style="background:rgba(255,255,255,.14);color:#fff" href="#journey">رحلتنا منذ 2020</a></div>
  </div>
</section>
<nav class="anav" aria-label="أقسام الصفحة"><div class="wrap" id="anav"><a href="#who">من نحن</a><a href="#structure">المظلة والتشغيل</a><a href="#vision">الرؤية والرسالة والقيم</a><a href="#goals">الأهداف</a><a href="#journey">رحلتنا</a><a href="#map">خريطة المناطق الصناعية</a><a href="#legal">المرجعية القانونية والخدمية</a></div></nav>

<section class="asec" id="who"><div class="wrap">
  <div class="who">
    <div class="txt">
      <div class="ahead" style="margin:0"><span class="eb">من نحن</span><h2>منذ 2020 بجانب المصنع القطري… ومستمرون</h2></div>
      <p><b>انطلقت منصة صنع في قطر عام 2020</b> بهدف واحد: أن يجد كل مصنع قطري طريقاً أقصر إلى المشتري. ومنذ ذلك الحين نعمل على تعريف السوق بالمنتج الوطني، وربط المصانع بالمشترين والموزعين والمقاولين والاستشاريين والجهات الحكومية وشبه الحكومية.</p>
      <p>نقدّم لكل مصنع ملفاً رقمياً متكاملاً، وسوقاً إلكترونية لمنتجاته، ومتابعة للمناقصات وطلبات عروض الأسعار والمشاريع في <b>البلديات الثماني</b>، ونفتح له مسارات إلى خمسة أسواق: المحلي والخليجي والأفريقي والآسيوي والأوروبي، دعماً للمنتج الوطني وعلامة «صنع في قطر».</p>
      <p>واليوم نواصل المسيرة تحت مظلة <b>اتحاد الصناعات لدول مجلس التعاون الخليجي</b>، ضمن منظومة المنصات الوطنية التي تربط الصناعة الخليجية بالأسواق الإقليمية والعالمية.</p>
    </div>
    <figure class="apic"><img src="img/about-poster.jpg" alt="منشآت النفط في دخان" loading="lazy"><figcaption>منصة صنع في قطر · Made in Qatar Gate<small>بوابة المنتج الصناعي القطري إلى الأسواق منذ 2020</small></figcaption></figure>
  </div>
  <div class="astats" id="astats"><div><b data-n="6" data-s="+" id="stY">0</b><span>سنوات في الخدمة</span></div><div><b data-n="{{N_DIR}}">0</b><span>مصنع وشركة في الدليل</span></div><div><b data-n="{{N_SEC}}">0</b><span>قطاعاً صناعياً</span></div><div><b data-n="{{N_ZONES}}" id="stZ">0</b><span>منطقة صناعية وحرة</span></div><div><b data-n="{{N_GOV}}">0</b><span>بلديات</span></div><div><b data-n="5">0</b><span>أسواق مستهدفة</span></div></div>
</div></section>

<section class="asec alt" id="structure"><div class="wrap">
  <div class="ahead"><span class="eb">المظلة والتشغيل</span><h2>من يقف خلف المنصة؟</h2><p>اضغط على أي مستوى لعرض دوره ومسؤولياته.</p></div>
  <div class="org">
    <div class="tiers" id="tiers">
      <button class="tier on" type="button" data-t="0"><span class="lg"><img src="img/fgcci.svg" alt=""></span><span><small>المظلة</small><b>اتحاد الصناعات لدول مجلس التعاون الخليجي</b></span></button>
      <span class="link"></span>
      <button class="tier" type="button" data-t="1"><span class="lg">🏢</span><span><small>المشغّل الرسمي</small><b>المركز الاتحادي للخدمات والتنظيم</b></span></button>
      <span class="link"></span>
      <button class="tier" type="button" data-t="2"><span class="lg"><img src="img/logo-site.png" alt=""></span><span><small>المنصة</small><b>منصة صنع في قطر</b></span></button>
      <span class="link"></span>
      <button class="tier" type="button" data-t="3"><span class="lg">🤝</span><span><small>المستفيدون</small><b>المصانع والمشترون والجهات والمستثمرون</b></span></button>
    </div>
    <div class="odet" id="odet"></div>
  </div>
</div></section>

<section class="asec" id="vision"><div class="wrap">
  <div class="ahead"><span class="eb">الرؤية والرسالة والقيم</span><h2>ما الذي نسعى إليه؟</h2></div>
  <div class="avm"><div class="vmtabs" id="vmtabs"><button class="on" type="button" data-k="0"><span>👁️</span>الرؤية</button><button type="button" data-k="1"><span>🎯</span>الرسالة</button><button type="button" data-k="2"><span>💎</span>القيم</button></div><div class="vmbody" id="vmbody"></div></div>
</div></section>

<section class="asec alt" id="goals"><div class="wrap">
  <div class="ahead"><span class="eb">الأهداف</span><h2>ستة أهداف نعمل عليها كل يوم</h2><p>أهداف تنسجم مع رؤية قطر الوطنية 2030 واستراتيجية التنمية الوطنية الثالثة 2024–2030 في تنويع الاقتصاد وتنمية القطاع الصناعي.</p></div>
  <div class="goals" id="goalsG"></div>
</div></section>

<section class="asec" id="journey"><div class="wrap">
  <div class="ahead"><span class="eb">رحلتنا</span><h2>قطار المنصة: من 2020 إلى اليوم… وما بعده</h2><p>تابع القطار وهو يمر على محطات رحلتنا.</p></div>
  <div class="rail" id="rail"><div class="rail-in" id="railIn"><span class="trk"></span><span class="done" id="tlp"></span><div class="train" id="train" aria-hidden="true"></div><div class="sts" id="tl"></div></div></div><div class="rail-ctl"><button type="button" id="trainBtn">⏸ إيقاف القطار</button><button type="button" id="trainRe">↺ من البداية</button></div>
</div></section>

<section class="asec alt" id="map"><div class="wrap">
  <div class="ahead"><span class="eb">خريطة المناطق الصناعية</span><h2>المناطق الصناعية والحرة والموانئ في دولة قطر</h2><p>خريطة تفاعلية ثلاثية الأبعاد: صفِّ حسب النوع، واضغط على أي موقع لعرض تفاصيله والانتقال إلى صفحة بلديته.</p></div>
  <div id="aboutMap"></div>
</div></section>

<section class="asec" id="legal"><div class="wrap">
  <div class="ahead"><span class="eb">المرجعية القانونية والخدمية</span><h2>إطار واضح لخدمة موثوقة</h2></div>
  <div class="acc">
    <details open><summary><span class="i">🏛️</span>الإطار المؤسسي</summary><div class="bd"><p>تعمل المنصة ضمن منظومة المنصات الوطنية لـ<b>اتحاد الصناعات لدول مجلس التعاون الخليجي (Federation of GCC Industries)</b>، وهو كيان إقليمي غير هادف للربح نطاقه الجغرافي دول مجلس التعاون الست، يجمع المصانع والشركات والمؤسسات الصناعية تحت مظلة واحدة لتعزيز التكامل الصناعي وفتح أسواق جديدة للمنتجات الوطنية.</p><p><a href="https://fgccci.org" target="_blank" rel="noopener">الموقع الرسمي للاتحاد ↗</a></p></div></details>
    <details><summary><span class="i">🏢</span>المشغّل الرسمي</summary><div class="bd"><p><b>المركز الاتحادي للخدمات والتنظيم</b> هو المشغّل الرسمي للمنصة: يتولى إدارتها التقنية والتشغيلية، والتعاقد مع المنشآت المسجّلة، وخدمة العملاء.</p><p>العنوان: جلوبل بيزنس سنتر، قرية الهتمي، مبنى 36، الدور الرابع، شارع 230، منطقة 27، طريق الكورنيش، الدوحة، قطر · البريد: info@madeinqatar.qa · الهاتف: <span class="num" dir="ltr">+974 4402 3000</span></p><p>ساعات العمل: من الأحد للخميس، من 8 صباحاً حتى 4 عصراً؛ الجمعة والسبت إجازة.</p></div></details>
    <details><summary><span class="i">🛠️</span>نطاق الخدمات</summary><div class="bd"><p>ملف تعريفي رقمي للمنشأة · سوق إلكترونية لعرض المنتجات · متابعة المناقصات وطلبات عروض الأسعار والمشاريع حسب البلدية والقطاع · دليل المقاولين والاستشاريين · دليل جهات التمويل والشحن والتأمين · فتح مسارات التصدير إلى خمسة أسواق · فعاليات الاتحاد وشهادات الشراكة وفق الباقة.</p></div></details>
    <details><summary><span class="i">⚖️</span>حدود المسؤولية</summary><div class="bd"><p>المنصة منصة معلومات أعمال وخدمات تجارية. يتم التقديم على المناقصات الحكومية عبر بواباتها الرسمية، مثل منصة المناقصات والمزايدات الحكومية «مناقصات» لوزارة المالية، وبوابات الموردين لدى الجهات والشركات الحكومية وشبه الحكومية.</p><p>دليل التمويل والشحن والتأمين للتعريف بالجهات وبيانات التواصل معها فقط؛ <b>المنصة لا تقدم التمويل ولا تتوسط فيه</b>.</p></div></details>
    <details><summary><span class="i">🔒</span>حماية البيانات والسياسات</summary><div class="bd"><p>تُعالَج بيانات المنشآت والمستخدمين وفق القانون رقم (13) لسنة 2016 بشأن حماية خصوصية البيانات الشخصية في دولة قطر، ولا تُعرض بيانات التواصل التفصيلية إلا للمشتركين وفق باقاتهم.</p><p><a href="legal.html#privacy">سياسة الخصوصية</a> · <a href="legal.html#terms">الشروط والأحكام</a> · <a href="legal.html#refund">سياسة الإلغاء والاسترداد</a> · <a href="legal.html">المركز القانوني</a></p></div></details>
  </div>
  <div class="acta" style="margin-top:28px"><div><h2>انضم إلى {{N_DIR}} منشأة في دليل المصانع</h2><p style="opacity:.9">سجّل مصنعك اليوم، ودع منتجك يصل إلى السوق المحلي والخليجي والعالمي.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-gold" href="register.html">سجّل مصنعك</a><a class="btn" style="background:rgba(255,255,255,.14);color:#fff" href="contact.html">تواصل معنا</a></div></div>
</div></section>
''', '''
var now = new Date(), D = Math.max(1, now.getFullYear() - 2020), ZN = (window.MIGZONES || []).length;
$("#stY").dataset.n = D; if (ZN) $("#stZ").dataset.n = ZN;
function count(el, n, s) { var red = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, t0 = performance.now(); if (red) { el.textContent = n.toLocaleString("en-US") + (s || ""); return; } (function f(t) { var k = Math.max(0, Math.min(1, (t - t0) / 1600)), e = 1 - Math.pow(1 - k, 3); /* a frame's time can come before t0: never below 0 (audit 2026-12-13: a count-up seen starting from a negative number) */ el.textContent = Math.round(n * e).toLocaleString("en-US") + (k === 1 ? (s || "") : ""); if (k < 1) requestAnimationFrame(f); })(t0); }
count($("#days"), D);
var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; io.unobserve(e.target); if (e.target.id === "astats") $$("#astats b").forEach(function (b) { count(b, +b.dataset.n, b.dataset.s); }); }); }, { threshold: .3 });
/* structure */
var ORG = [
 ["المظلة", "اتحاد الصناعات لدول مجلس التعاون الخليجي", "كيان إقليمي غير هادف للربح يجمع المصانع والشركات والمؤسسات الصناعية في دول مجلس التعاون الست تحت مظلة واحدة.", ["تعزيز التكامل الصناعي الخليجي وتطوير الاستثمارات المشتركة", "فتح أسواق جديدة للمنتجات الوطنية", "منظومة رقمية من المنصات الوطنية ومنصة صنع في الخليج", "فعاليات ومعارض ومجالس صناعية متخصصة"], [["النطاق", "دول مجلس التعاون الست"], ["الشعار", "صناعة خليجية واحدة… ومستقبل اقتصادي مشترك"], ["الموقع", "fgccci.org"]]],
 ["المشغّل الرسمي", "المركز الاتحادي للخدمات والتنظيم", "الجهة المسؤولة عن تشغيل المنصة وإدارتها يومياً وتقديم خدماتها للمنشآت المسجّلة.", ["الإدارة التقنية والتشغيلية للمنصة", "التعاقد مع المنشآت المسجّلة", "استقبال الطلبات وتسجيل الشركاء", "خدمة العملاء ومتابعة الطلبات"], [["المقر", "جلوبل بيزنس سنتر، قرية الهتمي، الدوحة"], ["الهاتف", "+974 4402 3000"], ["البريد", "info@madeinqatar.qa"]]],
 ["المنصة", "منصة صنع في قطر · Made in Qatar Gate", "البوابة الرقمية للمنتج الصناعي القطري منذ عام 2020.", ["ملف رقمي متكامل لكل مصنع", "سوق إلكترونية للمنتجات الوطنية", "المناقصات وطلبات الأسعار والمشاريع حسب البلدية", "مسارات التصدير إلى خمسة أسواق"], [["الانطلاق", "2020"], ["التغطية", "البلديات الثماني"], ["المنشآت", "{{N_DIR}}+ منشأة"], ["الموقع", "madeinqatar.qa"]]],
 ["المستفيدون", "المصانع والمشترون والجهات والمستثمرون", "كل من يبحث عن منتج قطري أو يريد إيصال منتجه إلى السوق.", ["المصانع والموردون ومنافذ البيع", "المشترون والموزعون والمقاولون والاستشاريون", "الجهات الحكومية وشبه الحكومية والقطاع الخاص", "المستثمرون والمصدّرون والشركاء الدوليون"], [["القطاعات", "{{N_SEC}} قطاعاً"], ["المناطق الصناعية والحرة", (ZN || {{N_ZONES}}) + " منطقة"], ["الأسواق", "5 أسواق"], ["الباقات", "5 باقات سنوية"]]]
];
function org(i) { var o = ORG[i]; $$("#tiers .tier").forEach(function (b) { b.classList.toggle("on", +b.dataset.t === i); }); $("#odet").innerHTML = '<div class="swap2" style="display:flex;flex-direction:column;gap:12px"><span class="chip chip-gold role">' + o[0] + '</span><h3>' + o[1] + '</h3><p class="muted">' + o[2] + '</p><ul>' + o[3].map(function (x) { return "<li>" + x + "</li>"; }).join("") + '</ul><div class="ofacts">' + o[4].map(function (f) { return '<div><b>' + f[0] + '</b>' + (f[1] === "يُضاف" ? '<span class="tbd">يُضاف من المستندات الرسمية</span>' : f[1]) + '</div>'; }).join("") + '</div></div>'; }
$("#tiers").addEventListener("click", function (e) { var b = e.target.closest(".tier"); if (b) org(+b.dataset.t); }); org(0);
/* vision / mission / values */
var VM = [
 ["الرؤية", '<p>أن تكون منصة صنع في قطر البوابة الرقمية الأولى للمنتج الصناعي القطري، وجسره الموثوق إلى الأسواق المحلية والخليجية والعالمية، إسهاماً في رؤية قطر الوطنية 2030.</p>'],
 ["الرسالة", '<p>تمكين المصانع القطرية من الوصول إلى المشترين والفرص عبر ملف رقمي موثوق، وسوق إلكترونية، وبيانات محدّثة عن المناقصات والمشاريع، وشراكات تفتح لها أسواقاً جديدة، دعماً لاستراتيجية التنمية الوطنية الثالثة 2024–2030 والمنتج الوطني.</p>'],
 ["القيم", '<div class="vals"><span><b>01</b>الموثوقية</span><span><b>02</b>الشفافية</span><span><b>03</b>الشراكة</span><span><b>04</b>خدمة المصنع أولاً</span><span><b>05</b>الاستدامة</span><span><b>06</b>الابتكار</span></div>']
];
function vm(k) { $$("#vmtabs button").forEach(function (b) { b.classList.toggle("on", +b.dataset.k === k); }); $("#vmbody").innerHTML = '<div class="swap2" style="display:flex;flex-direction:column;gap:12px"><small>' + VM[k][0] + '</small>' + VM[k][1] + '</div>'; }
$("#vmtabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) vm(+b.dataset.k); }); vm(0);
/* goals */
var GOALS = [["🏭", "حضور أقوى للمنتج الوطني", "رفع الطلب على المنتجات القطرية وتعريف المشترين بها في البلديات الثماني، دعماً لعلامة «صنع في قطر»."], ["🌍", "أسواق تصدير جديدة", "فتح مسارات إلى الأسواق الخليجية والأفريقية والآسيوية والأوروبية."], ["📑", "فرص أقرب للمصنع", "ربط المصانع بالمناقصات وطلبات الأسعار والمشاريع حسب القطاع والبلدية."], ["🤝", "تكامل صناعي خليجي", "بناء الشراكات بين المصانع الخليجية تحت مظلة اتحاد الصناعات."], ["💡", "تحول رقمي للمصانع", "مساعدة المنشآت الصغيرة والمتوسطة على الظهور والبيع رقمياً."], ["📊", "بيانات تدعم القرار", "مؤشرات عن الطلب والقطاعات والأسواق تساعد المصنع على التخطيط."]];
$("#goalsG").innerHTML = GOALS.map(function (g, i) { return '<div class="goal cin" style="animation-delay:' + i * 70 + 'ms"><span class="n num">0' + (i + 1) + '</span><span class="ic">' + g[0] + '</span><h3>' + g[1] + '</h3><p>' + g[2] + '</p></div>'; }).join("");
/* journey */
var TL = [
 ["🚉", "2020", "", "الانطلاق", "إطلاق منصة صنع في قطر لخدمة المصانع الوطنية وربطها بالمشترين.", "past"],
 ["🏭", "المحطة 2", "", "دليل المصانع القطرية", "ملف رقمي لكل مصنع، و{{N_DIR}} مصنعاً وشركة في الدليل ضمن {{N_SEC}} قطاعاً.", "past"],
 ["🛒", "المحطة 3", "", "السوق الإلكتروني", "سوق إلكتروني يعرض منتجات المصانع القطرية المسجّلة للمشترين داخل الدولة وخارجها.", "past"],
 ["📑", "المحطة 4", "", "طلبات الأسعار والمناقصات", "طلبات عروض الأسعار والمناقصات الصناعية المنشورة للمصانع أولاً بأول.", "past"],
 ["🗺️", "المحطة 5", "", "البلديات الثماني", "تغطية البلديات الثماني ومناطقها الصناعية والحرة وموانئها، لكل بلدية صفحة وفرص.", "past"],
 ["🤝", "2026", "", "تحت مظلة اتحاد الصناعات", "العمل ضمن منظومة المنصات الوطنية لاتحاد الصناعات لدول مجلس التعاون الخليجي.", "now"],
 ["📡", "2026", "", "المنصة الجديدة", "رادار الفرص القطاعي، وخريطة الفرص في البلديات الثماني، والمساعد الذكي «@@ADVISOR_AR@@».", "now"],
 ["🌍", "2027", "", "خمسة أسواق", "توسيع مسارات التصدير إلى الأسواق الخليجية والأفريقية والآسيوية والأوروبية.", "future"],
 ["🚀", "نحو 2030", "", "المحطة القادمة", "شراكات صناعية أوسع وخدمات رقمية جديدة للمصانع الوطنية، مواكبةً لمستهدفات رؤية قطر الوطنية 2030.", "future"]
];
var COLW = 230;
$("#tl").style.gridTemplateColumns = "repeat(" + TL.length + ", " + (COLW - 14) + "px)";
$("#railIn").style.width = (TL.length * COLW) + "px";
$("#tl").innerHTML = TL.map(function (t) { return '<div class="st ' + (t[5] === "future" ? "future" : "") + '"><span class="ic">' + t[0] + '</span><span class="y num"><bdi>' + t[1] + '</bdi>' + (t[2] ? '<small>' + t[2] + '</small>' : '') + '</span><b>' + t[3] + '</b><p>' + t[4] + '</p></div>'; }).join("");
$("#train").innerHTML = '<svg viewBox="0 0 170 52"><g class="smk"><circle cx="14" cy="6" r="5" fill="#CBD5E1"/></g><path d="M8 14 Q8 10 14 10 H58 Q66 10 66 18 V38 H8 Z" fill="#8A1538"/><path d="M8 14 Q2 16 2 26 V38 H8 Z" fill="#5E0F27"/><rect x="14" y="15" width="14" height="9" rx="2" fill="#E0F2FE"/><rect x="32" y="15" width="12" height="9" rx="2" fill="#E0F2FE"/><rect x="48" y="15" width="12" height="9" rx="2" fill="#E0F2FE"/><rect x="2" y="28" width="64" height="4" fill="#9C6F24"/><rect x="70" y="12" width="46" height="26" rx="4" fill="#8A1538"/><rect x="74" y="16" width="10" height="8" rx="2" fill="#E0F2FE"/><rect x="88" y="16" width="10" height="8" rx="2" fill="#E0F2FE"/><rect x="102" y="16" width="10" height="8" rx="2" fill="#E0F2FE"/><rect x="70" y="28" width="46" height="4" fill="#9C6F24"/><rect x="120" y="12" width="46" height="26" rx="4" fill="#8A1538"/><rect x="124" y="16" width="10" height="8" rx="2" fill="#E0F2FE"/><rect x="138" y="16" width="10" height="8" rx="2" fill="#E0F2FE"/><rect x="152" y="16" width="10" height="8" rx="2" fill="#E0F2FE"/><rect x="120" y="28" width="46" height="4" fill="#9C6F24"/><rect x="66" y="30" width="4" height="3" fill="#374151"/><rect x="116" y="30" width="4" height="3" fill="#374151"/><g fill="#1F2937">' + [14, 30, 52, 80, 106, 130, 156].map(function (x) { return '<g class="wh"><circle cx="' + x + '" cy="42" r="6"/><circle cx="' + x + '" cy="42" r="2" fill="#9CA3AF"/><rect x="' + (x - .8) + '" y="37" width="1.6" height="10" fill="#9CA3AF"/></g>'; }).join("") + '</g><text x="37" y="35.5" font-size="5" font-weight="800" fill="#fff" text-anchor="middle">صنع في قطر</text></svg>';
var tr = { i: 0, x: 0, run: true, t0: 0, phase: "dwell", from: 0, to: 0, raf: 0 }, RTL = getComputedStyle($("#rail")).direction === "rtl";
function stX(i) { return i * COLW + COLW / 2; }
function place(x) { var w = TL.length * COLW, px = (RTL ? (w - x) : x) - 115; $("#train").style.transform = "translateX(" + px + "px)" + (RTL ? "" : " scaleX(-1)"); $("#tlp").style.width = Math.max(0, x) + "px"; var r = $("#rail"); if (tr.run && !r.matches(":hover")) { var target = (RTL ? -(x - r.clientWidth / 2) : x - r.clientWidth / 2); r.scrollLeft = RTL ? Math.min(0, target) : Math.max(0, target); } }
function mark(i) { $$("#tl .st").forEach(function (el, k) { el.classList.toggle("on", k === i); el.classList.toggle("past", k < i); }); }
function step(ts) {
  if (!tr.run) { tr.raf = 0; return; }
  if (!tr.t0) tr.t0 = ts;
  var el = ts - tr.t0;
  if (tr.phase === "dwell") { $("#train").classList.add("stop"); if (el > 1500) { if (tr.i >= TL.length - 1) { tr.phase = "end"; tr.t0 = ts; } else { tr.phase = "move"; tr.from = stX(tr.i); tr.to = stX(tr.i + 1); tr.t0 = ts; $("#train").classList.remove("stop"); } } }
  else if (tr.phase === "move") { var k = Math.min(1, el / 1600), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; tr.x = tr.from + (tr.to - tr.from) * e; place(tr.x); if (k >= 1) { tr.i++; mark(tr.i); tr.phase = "dwell"; tr.t0 = ts; } }
  else if (tr.phase === "end") { if (el > 3500) { tr.i = 0; tr.x = stX(0); place(tr.x); mark(0); tr.phase = "dwell"; tr.t0 = ts; } }
  tr.raf = requestAnimationFrame(step);
}
function startTrain() { if (tr.raf) return; tr.run = true; tr.t0 = 0; $("#trainBtn").textContent = "⏸ إيقاف القطار"; tr.raf = requestAnimationFrame(step); }
function stopTrain() { tr.run = false; $("#train").classList.add("stop"); $("#trainBtn").textContent = "▶ تشغيل القطار"; }
$("#trainBtn").onclick = function () { if (tr.run) stopTrain(); else startTrain(); };
$("#trainRe").onclick = function () { tr.i = 0; tr.x = stX(0); tr.phase = "dwell"; tr.t0 = 0; place(tr.x); mark(0); startTrain(); };
tr.x = stX(0); place(tr.x); mark(0);
var reducedT = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reducedT) { tr.run = false; tr.i = 6; tr.x = stX(6); place(tr.x); mark(6); $("#trainBtn").hidden = true; }
else { var tio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) startTrain(); else if (tr.raf) { cancelAnimationFrame(tr.raf); tr.raf = 0; } }); }, { threshold: .25 }); tio.observe($("#rail")); }
io.observe($("#astats"));
/* map */
if (window.MIGSAMap) MIGSAMap.mount($("#aboutMap"));
/* section nav highlight */
var secs = $$(".asec"), links = $$("#anav a");
var so = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id); }); }); }, { rootMargin: "-45% 0px -50% 0px" });
secs.forEach(function (s) { so.observe(s); });
function hg() { var h = location.hash.slice(1); if (h && document.getElementById(h)) setTimeout(function () { document.getElementById(h).scrollIntoView({ block: "start" }); }, 200); }
hg();
''')
HEROS.pop('about', None)
