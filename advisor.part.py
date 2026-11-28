# -*- coding: utf-8 -*-
# advisor.html — «@@ADVISOR_AR@@», the business-development advisor of the paying partner members (the way «باسم» works for the partner members of
# Made in Egypt Gate, advisor.part.py there). noindex (seo.part.py, deploy/build.sh _headers), not in the sitemap.
#   signed-in member whose plan in force is partner / strategic → his name, plan and end date, «🎥 ابدأ المكالمة مع @@ADVISOR_AR@@»: the live call
#     opens here (data/maryam-call.js persona "jassim": @@ADVISOR_EN@@ seated at his desk, no chroma key, the shared screen like @@ASSISTANT_EN@@'s), and
#     what @@ADVISOR_EN@@ saved of his company profile (GET /api/jassim/profile)
#   anybody else → an honest explanation and the way in: sign in (data/mig-api.js), or the plans (register.html#partner); an expired
#     partner plan is told so. The server decides again at every call (POST /api/jassim/session: 401 / 403).
# @@ADVISOR_EN@@'s client tools (company profile, e-mail drafts and approval-bound sends): data/jassim-tools.js, loaded by this page only.
# @@ASSISTANT_EN@@'s standing figure stays away from this page (MARYAM_EMBED). Every visible string Arabic + English (T), containers translate="no".
PAGES['advisor'] = ('@@ADVISOR_AR@@ – مستشار تطوير الأعمال – صنع في قطر', '', COMMON_CSS + '''
.advh { background: linear-gradient(120deg, #3F0A1A 0%, var(--green-deep) 55%, var(--green) 100%); color: #fff; }
.advh .wrap { padding-block: 26px 26px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 420px); gap: 24px; align-items: center; }
.advh .crumb { font-size: .8rem; opacity: .85; } .advh .crumb a { color: #fff; }
.advh h1 { font-size: clamp(1.4rem, 3.4vw, 2.1rem); font-weight: 800; color: #fff; margin: 6px 0 8px; }
.advh p { opacity: .92; margin: 0; line-height: 1.85; max-width: 44em; }
.advh .pic { position: relative; border-radius: 18px; overflow: hidden; aspect-ratio: 3 / 2; background: #2A0A14; box-shadow: 0 20px 44px -18px rgba(0,0,0,.6); border: 1px solid rgba(233,196,106,.5); }
.advh .pic img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 30%; display: block; }
.advh .pic video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 30%; display: block; }
@media (prefers-reduced-motion: reduce) { .advh .pic video { display: none; } }
.advh .pic b { position: absolute; bottom: 10px; inset-inline-start: 10px; background: rgba(4,18,26,.82); color: #fff; border-radius: 999px; padding: 4px 12px; font-size: .8rem; font-weight: 800; display: inline-flex; gap: 7px; align-items: center; }
.advh .pic b i { width: 8px; height: 8px; border-radius: 50%; background: #e9c46a; }
.advw { padding-block: 24px 70px; display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
.advc { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 20px; display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.advc h2 { font-size: 1.15rem; font-weight: 800; margin: 0; } .advc h3 { font-size: 1rem; font-weight: 800; margin: 0; }
.advc p { margin: 0; line-height: 1.85; }
.advst { border-radius: 14px; padding: 12px 14px; font-weight: 700; line-height: 1.8; }
.advst.warn { background: #FFF4D6; color: #6B4E00; } .advst.ok { background: #E3F7EA; color: #0B6B35; } .advst.info { background: #E8F1FB; color: #0B3B66; }
.advgo { font: inherit; font-weight: 800; font-size: 1.1rem; border: 0; border-radius: 14px; padding: 15px 26px; background: var(--green); color: #fff; cursor: pointer; display: inline-flex; gap: 10px; align-items: center; justify-content: center; }
.advgo:hover { background: var(--green-deep); } .advgo i { width: 10px; height: 10px; border-radius: 50%; background: #ff3b5c; }
.adva { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.advdl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px 16px; margin: 0; }
.advdl dt { color: var(--muted); } .advdl dd { margin: 0; font-weight: 700; overflow-wrap: anywhere; }
.advl { margin: 0; padding-inline-start: 20px; display: flex; flex-direction: column; gap: 8px; line-height: 1.75; }
.advnote { margin: 0; font-size: .84rem; color: var(--muted); line-height: 1.8; }
.advs { display: flex; flex-direction: column; gap: 14px; }
.advsk { height: 18px; border-radius: 8px; background: linear-gradient(90deg, var(--line), transparent, var(--line)); background-size: 200% 100%; animation: advsk 1.2s linear infinite; }
@keyframes advsk { to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) { .advsk { animation: none; } }
@media (max-width: 900px) { .advh .wrap, .advw { grid-template-columns: minmax(0, 1fr); } .advh .pic { max-width: 460px; } }
@media (max-width: 520px) { .advgo { width: 100%; } .adva .btn { flex: 1 1 auto; text-align: center; } .advdl { grid-template-columns: minmax(0, 1fr); gap: 2px; } .advdl dd { margin-bottom: 6px; } }
''', '''
<section class="advh" translate="no"><div class="wrap"><div><nav class="crumb" id="advCr"><a href="home.html">الرئيسية</a> › @@ADVISOR_AR@@</nav><h1 id="advH">@@ADVISOR_AR@@، مستشارك لتطوير الأعمال</h1><p id="advP"></p></div>
<div class="pic"><img src="img/jassim-desk.webp" width="1152" height="768" alt="" decoding="async"><video src="media/jassim/jassim-idle.mp4" poster="img/jassim-desk.webp" muted loop playsinline autoplay preload="auto" aria-hidden="true" tabindex="-1"></video><b><i aria-hidden="true"></i><span id="advTag"></span></b></div></div></section>
<main class="wrap advw" id="top" translate="no"><section class="advc" id="advBox" aria-live="polite"><div class="advsk"></div><div class="advsk" style="width:60%"></div></section><aside class="advs" id="advSide"></aside></main>
<script src="data/jassim-tools.js" defer></script>
''', r'''
var W = window, EN = W.MIGLANG === "en", T = function (a, e) { return EN ? e : a; };
W.MARYAM_EMBED = 1; /* @@ASSISTANT_EN@@'s standing figure stays off this page: @@ADVISOR_EN@@'s call opens here */
var ELIG = { partner: 1, strategic: 1 };
var PLAN_N = { visitor: ["زائر", "Visitor"], profile: ["باقة بيانات الشركة", "Company profile"], basic: ["الباقة الأساسية", "Basic"], premium: ["الباقة المميزة", "Premium"], partner: ["باقة الشريك الأساسي", "Core Partner"], strategic: ["باقة الشريك الاستراتيجي", "Strategic Partner"] };
var LAB = { products: ["المنتجات", "Products"], specs: ["المواصفات", "Specifications"], capacity: ["الطاقة الإنتاجية", "Production capacity"], target_markets: ["الأسواق المستهدفة", "Target markets"], certifications: ["الشهادات", "Certifications"], export_experience: ["خبرة التصدير", "Export experience"], notes: ["ملاحظات", "Notes"] };
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"'`]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" }[c]; }); }
function day(s) { if (!s) return ""; try { return new Intl.DateTimeFormat(EN ? "en-GB" : "ar-QA-u-ca-gregory-nu-latn", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Qatar" }).format(new Date(s)); } catch (e) { return String(s).slice(0, 10); } }
function planName(p) { var n = PLAN_N[p] || PLAN_N.visitor; return T(n[0], n[1]); }
function box(h) { $("#advBox").innerHTML = h; }
function st(kind, title, text) { return '<div class="advst ' + kind + '" role="status"><b>' + esc(title) + "</b>" + (text ? '<br><span style="font-weight:600">' + esc(text) + "</span>" : "") + "</div>"; }
function first(n) { var w = String(n || "").replace(/^\s*(?:(?:ال)?(?:دكتورة?|مهندسة?|أستاذة?|استاذة?|سيدة?|@@ASSISTANT_AR@@?)|dr|eng|mr|mrs|ms|prof)\.?\s+/i, "").split(/\s+/); return w[0] || ""; }
function frame() {
  document.title = T("@@ADVISOR_AR@@ – مستشار تطوير الأعمال – صنع في قطر", "@@ADVISOR_EN@@ – business-development advisor – Made in Qatar Gate");
  $("#advCr").innerHTML = '<a href="home.html">' + T("الرئيسية", "Home") + "</a> › " + T("@@ADVISOR_AR@@، مستشار تطوير الأعمال", "@@ADVISOR_EN@@, business-development advisor");
  $("#advH").textContent = T("@@ADVISOR_AR@@، مستشارك لتطوير الأعمال", "@@ADVISOR_EN@@, your business-development advisor");
  $("#advP").textContent = T("مستشار بالذكاء الاصطناعي لأعضاء باقتي الشريك الأساسي والشريك الاستراتيجي: يتكلم معك بالفيديو، يدوّر لك في بيانات المنصة، يسجّل ملف شركتك، ويكتب لك الإيميلات وما يرسلها إلا بموافقتك.",
    "An AI advisor for the Core Partner and Strategic Partner members: he talks with you on video, searches the platform's data for you, keeps your company profile, and writes your e-mails — sending them only with your approval.");
  $("#advTag").textContent = T("@@ADVISOR_AR@@ · مستشار بالذكاء الاصطناعي", "@@ADVISOR_EN@@ · AI advisor");
  $("#advSide").innerHTML = '<div class="advc"><h3>🧭 ' + T("وش يسوي لك @@ADVISOR_AR@@", "What @@ADVISOR_EN@@ does for you") + '</h3><ol class="advl"><li>'
    + T("يدوّر في بيانات المنصة: المناقصات وطلبات عروض الأسعار والمصانع والموردين والمشاريع، ويفتحها لك على شاشته.", "Searches the platform's data — tenders, RFQs, factories, suppliers, projects — and opens them on his screen.") + "</li><li>"
    + T("يسجّل ملف شركتك (منتجاتك وطاقتك وأسواقك وشهاداتك) عشان المكالمة الجاية تبدأ منه.", "Keeps your company profile (products, capacity, markets, certificates) so the next call starts from it.") + "</li><li>"
    + T("يكتب لك الإيميل على الشاشة، وما يرسله إلا إذا وافقت أنت: بكلامك أو بضغطة «أرسل». حتى 10 إيميلات في اليوم.", "Writes your e-mail on the screen and sends it only once you approve — in your own words or with «Send». Up to 10 e-mails a day.") + "</li></ol></div>"
    + '<div class="advc"><h3>🔒 ' + T("الخصوصية والأمانة", "Privacy and honesty") + '</h3><p class="advnote">' + T("@@ADVISOR_AR@@ مساعد بالذكاء الاصطناعي. يقول لك اللي عنده فقط، وما يضمن ترسية ولا عقد؛ الشروط والمواعيد النهائية عند الجهة نفسها. ملف شركتك يشوفه @@ADVISOR_AR@@ وأنت فقط.", "@@ADVISOR_EN@@ is an AI assistant. He tells you only what he has and guarantees no award or contract; the terms and deadlines are with the issuing body itself. Your company profile is seen only by @@ADVISOR_EN@@ and you.") + "</p></div>";
}
function call() {
  var C = W.MARYAM_CALL;
  if (C && C.open) { C.open({ persona: "jassim", start: true, screen: "tenders.html" }); return; }
  box(st("warn", T("ما قدرنا نحمّل المكالمة", "The call could not load"), T("حدّث الصفحة وجرّب مرة ثانية.", "Refresh the page and try again.")));
}
function signIn() { if (W.MIGAPI && MIGAPI.open) MIGAPI.open({ why: "jassim" }).then(function (m) { render(m); }, function () {}); }
function profile() {
  var el = $("#advProf"); if (!el || !W.MIGAPI) return;
  MIGAPI.request("/jassim/profile").then(function (j) {
    var p = (j && j.profile) || {}, rows = "";
    for (var k in LAB) if (LAB.hasOwnProperty(k) && p[k] != null) rows += "<dt>" + esc(T(LAB[k][0], LAB[k][1])) + "</dt><dd>" + esc(Object.prototype.toString.call(p[k]) === "[object Array]" ? p[k].join(T("، ", ", ")) : p[k]) + "</dd>";
    el.innerHTML = "<h3>🏭 " + T("ملف شركتك عند @@ADVISOR_AR@@", "Your company profile with @@ADVISOR_EN@@") + "</h3>" + (rows ? '<dl class="advdl">' + rows + "</dl>" + (j.updated_at ? '<p class="advnote">' + T("آخر تحديث: ", "Last updated: ") + esc(day(j.updated_at)) + "</p>" : "")
      : '<p class="advnote">' + T("ما في بيانات بعد. قل ل@@ADVISOR_AR@@ في المكالمة عن منتجاتك وطاقتك وأسواقك، ويسجّلها لك.", "Nothing yet. Tell @@ADVISOR_EN@@ in the call about your products, capacity and markets, and he saves them for you.") + "</p>");
  }, function (e) {
    var c = String((e && e.code) || "");
    el.innerHTML = "<h3>🏭 " + T("ملف شركتك عند @@ADVISOR_AR@@", "Your company profile with @@ADVISOR_EN@@") + '</h3><p class="advnote">' + (c === "profile_store_off" ? T("حفظ ملف الشركة يتفعّل قريباً.", "Saving the company profile is switched on soon.") : T("ما قدرنا نقرأ الملف الحين.", "We couldn't read the profile right now.")) + "</p>";
  });
}
function render(m) {
  var plan = m && m.plan ? String(m.plan) : "visitor", saved = m && m.plan_saved ? String(m.plan_saved) : plan;
  var plans = '<a class="btn btn-gold" href="register.html#partner">' + T("باقات الشريك والتسجيل", "Partner plans & registration") + "</a>";
  if (!m) {
    box("<h2>" + T("@@ADVISOR_AR@@ لأعضاء باقات الشريك", "@@ADVISOR_EN@@ is for the partner members") + "</h2><p>" + T("@@ADVISOR_AR@@ مستشار تطوير الأعمال لأعضاء باقة الشريك الأساسي وباقة الشريك الاستراتيجي طول مدة الباقة. إذا عندك حساب بإحدى الباقتين، سجّل دخولك بإيميلك وتبدأ المكالمة معه من هنا.",
      "@@ADVISOR_EN@@ is the business-development advisor of the Core Partner and Strategic Partner members for as long as their plan runs. If your account has one of these plans, sign in with your e-mail and start the call with him here.") + "</p>"
      + '<div class="adva"><button type="button" class="advgo" id="advIn">🔐 ' + T("تسجيل الدخول", "Sign in") + "</button>" + plans + "</div>");
    $("#advIn").onclick = signIn; return;
  }
  if (!ELIG[plan]) {
    var exp = !!ELIG[saved];
    box("<h2>" + (exp ? T("انتهت مدة باقتك", "Your plan has ended") : T("@@ADVISOR_AR@@ متاح في باقات الشريك", "@@ADVISOR_EN@@ comes with the partner plans")) + "</h2>"
      + st(exp ? "warn" : "info", T("باقتك الحالية: ", "Your current plan: ") + planName(exp ? saved : plan), exp ? (m.plan_until ? T("انتهت في ", "It ended on ") + day(m.plan_until) + ". " : "") + T("جدّد الباقة ويرجع لك @@ADVISOR_AR@@.", "Renew it and @@ADVISOR_EN@@ is back with you.")
        : T("@@ADVISOR_AR@@ مستشار أعضاء باقة الشريك الأساسي وباقة الشريك الاستراتيجي. رقّ باقتك لتعمل معه كل يوم.", "@@ADVISOR_EN@@ advises the Core Partner and Strategic Partner members. Upgrade your plan to work with him every day."))
      + '<div class="adva">' + plans + '<a class="btn btn-line" href="dashboard.html">' + T("لوحة المصنع", "Factory dashboard") + "</a></div>");
    return;
  }
  var nm = first(m.name);
  box("<h2>" + esc(nm ? T("حياك الله يا ", "Welcome, ") + nm : T("حياك الله", "Welcome")) + "</h2>"
    + '<dl class="advdl"><dt>' + T("الباقة", "Plan") + "</dt><dd>" + esc(planName(plan)) + "</dd>" + (m.plan_until ? "<dt>" + T("سارية حتى", "Valid until") + "</dt><dd>" + esc(day(m.plan_until)) + "</dd>" : "") + (m.company ? "<dt>" + T("الشركة", "Company") + "</dt><dd>" + esc(m.company) + "</dd>" : "") + "</dl>"
    + '<div class="adva"><button type="button" class="advgo" id="advGo"><i aria-hidden="true"></i>🎥 ' + T("ابدأ المكالمة مع @@ADVISOR_AR@@", "Start the call with @@ADVISOR_EN@@") + "</button></div>"
    + '<p class="advnote">' + T("تنفتح المكالمة على هذي الصفحة: @@ADVISOR_AR@@ على مكتبه، وجنبه شاشته اللي يفتح لك عليها المنصة. اسمح للمتصفح باستخدام المايكروفون، أو اكتب له.", "The call opens on this page: @@ADVISOR_EN@@ at his desk, with his screen beside him where he opens the platform for you. Allow the microphone, or type to him.") + "</p>"
    + '<div class="advc" id="advProf" style="padding:16px;background:var(--sunken)"><div class="advsk"></div></div>');
  $("#advGo").onclick = call;
  profile();
}
frame();
if (W.MIGAPI && MIGAPI.me) MIGAPI.me(true).then(render, function () { render(MIGAPI.member ? MIGAPI.member() : null); });
else render(null);
W.addEventListener("mig:login", function (e) { render(e && e.detail && e.detail.member); });
W.addEventListener("mig:logout", function () { render(null); });
''')
