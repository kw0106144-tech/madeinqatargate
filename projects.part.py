# -*- coding: utf-8 -*-
PCSS = COMMON_CSS + '''
.stg-bar { display: flex; gap: 3px; }
.stg-bar i { flex: 1; height: 6px; border-radius: 99px; background: var(--sunken); }
.stg-bar i.on { background: var(--green); }
.stg-bar i.now { background: var(--gold); animation: blink 1.4s ease-in-out infinite; }
@keyframes blink { 50% { opacity: .45; } }
.pgrid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.pj { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; color: var(--fg); transition: transform .25s ease, box-shadow .25s ease; }
.pj:hover { transform: translateY(-5px); box-shadow: 0 18px 34px -20px rgba(0,0,0,.4); }
.pj .top { min-height: 140px; justify-content: flex-end; padding: 14px 16px; background: linear-gradient(135deg, var(--green-deep), var(--green)); color: #fff; display: flex; flex-direction: column; gap: 4px; }
.pj .top b { font-size: 1.02rem; line-height: 1.5; }
.pj .top small { opacity: .85; }
.pj .b { padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; flex: 1; }
.pj .kv { display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; font-size: .84rem; }
.pj .kv dt { color: var(--muted); } .pj .kv dd { margin: 0; font-weight: 600; }
.pj .ft { display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: auto; padding-top: 6px; }
.big-val { font-size: 1.3rem; font-weight: 800; color: var(--gold-deep); }
.pstats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.pstats a { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 14px; color: var(--fg); border-inline-start: 4px solid var(--gold); transition: transform .2s ease; }
.pstats a:hover { transform: translateY(-3px); }
.pstats b { display: block; font-size: 1.6rem; font-weight: 800; color: var(--green); }
.pstats span { font-size: .82rem; color: var(--muted); }
.lk { display: grid; grid-template-columns: 54px minmax(0, 1fr) auto; gap: 14px; align-items: center; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 14px; transition: border-color .2s ease, transform .2s ease; }
.lk:hover { border-color: var(--gold); transform: translateX(-4px); }
.lk .av { width: 54px; height: 54px; border-radius: 14px; display: grid; place-items: center; font-size: 1.5rem; background: var(--green-soft); }
.lk .av.cs { background: var(--gold-soft); }
.lk h3 { font-size: 1rem; font-weight: 800; line-height: 1.5; }
.lk .meta { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: .8rem; color: var(--muted); }
.lk .act { display: flex; flex-direction: column; gap: 6px; align-items: stretch; }
.locked { display: inline-flex; align-items: center; gap: 6px; font-size: .78rem; color: var(--muted); background: var(--sunken); border-radius: 8px; padding: 3px 8px; filter: blur(.2px); }
.ov2 { position: fixed; inset: 0; background: rgba(4,15,9,.6); z-index: 70; display: grid; place-items: center; padding: 16px; }
.ov2 .box { background: var(--surface); border-radius: 18px; width: min(520px, 100%); padding: 22px; display: flex; flex-direction: column; gap: 12px; animation: cin .35s ease; max-height: 100%; overflow: auto; }
.pk { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 10px; align-items: center; padding: 10px 12px; border: 1px solid var(--line); border-radius: 12px; }
.pk b { font-size: .92rem; }
.tl2 { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0; }
.tl2 li { display: grid; grid-template-columns: 110px 18px 1fr; gap: 10px; align-items: start; }
.tl2 li .dot { width: 14px; height: 14px; border-radius: 50%; background: var(--green); margin-top: 5px; position: relative; }
.tl2 li .dot::after { content: ""; position: absolute; top: 14px; inset-inline-start: 6px; width: 2px; height: 40px; background: var(--line); }
.tl2 li:last-child .dot::after { display: none; }
.tl2 li small { color: var(--muted); font-size: .8rem; padding-top: 2px; }
.tl2 li p { padding-bottom: 16px; }
.stages { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
.stages li { text-align: center; font-size: .74rem; display: flex; flex-direction: column; align-items: center; gap: 6px; position: relative; }
.stages .d { width: 28px; height: 28px; border-radius: 50%; border: 3px solid var(--line); background: var(--surface); display: grid; place-items: center; font-size: .7rem; font-weight: 800; z-index: 1; }
.stages li.done .d { background: var(--green); border-color: var(--green); color: #fff; }
.stages li.now .d { background: var(--gold); border-color: var(--gold); box-shadow: 0 0 0 6px rgba(156,111,36,.25); }
.stages li::before { content: ""; position: absolute; top: 13px; inset-inline-start: -50%; width: 100%; height: 3px; background: var(--line); }
.stages li:first-child::before { display: none; }
.stages li.done::before, .stages li.now::before { background: var(--green); }
.pdet { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 20px; align-items: start; }
.pside { display: flex; flex-direction: column; gap: 16px; position: sticky; top: calc(env(safe-area-inset-top, 0px) + 84px); }
.ring { width: 130px; height: 130px; margin: 0 auto; }
@media (max-width: 1000px) { .pgrid { grid-template-columns: 1fr 1fr; } .pstats { grid-template-columns: 1fr 1fr; } }
@media (max-width: 900px) { .pdet { grid-template-columns: 1fr; } .pside { position: static; } }
@media (max-width: 600px) { .pgrid { grid-template-columns: 1fr; } .lk { grid-template-columns: 44px minmax(0,1fr); } .lk .act { grid-column: 1 / -1; flex-direction: row; } .lk .act .btn { flex: 1; } .stages { font-size: .62rem; } .stages li { font-size: .62rem; } .tl2 li { grid-template-columns: 84px 18px 1fr; } }
'''

LEAD_MODAL_JS = '''
function leadModal(id) {
  var l = MIG.LEADS.filter(function (x) { return x[0] === id; })[0]; if (!l) return;
  if (window.MIGPLAN && !MIGPLAN.can("projects")) { try { sessionStorage.setItem("mig-gate", "التواصل بخصوص طلب: " + l[4]); } catch (x) {} location.href = "register.html#partner"; return; }
  var o = document.createElement("div"); o.className = "ov2";
  o.innerHTML = '<div class="box" role="dialog" aria-modal="true"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h2 style="font-size:1.15rem;font-weight:800">طلب تواصل مع ' + (l[1] === "contractor" ? "المقاول" : "الاستشاري") + '</h2><button class="btn btn-sm btn-line" data-x>✕</button></div><p class="muted">بند توريد متوقع: <b>' + l[4] + '</b> (' + (l[5] + ' ' + l[6]).trim() + ') · الجهة المرتبطة بالمشروع: ' + l[2] + '.</p><p class="muted" style="font-size:.85rem">تحمي المنصة بيانات التواصل؛ يصل طلبك إلى فريق المنصة برقم مرجعي، ويتواصل معك بشأن هذا البند على بريدك أو هاتفك.</p><form class="fgrid2" novalidate><label class="f2">اسم المصنع / الشركة *<input data-f="company" maxlength="160" autocomplete="organization"></label><label class="f2">الاسم *<input data-f="name" maxlength="120" autocomplete="name"></label><label class="f2">البريد الإلكتروني *<input data-f="email" type="email" dir="ltr" maxlength="254" autocomplete="email"></label><label class="f2">الهاتف<input data-f="phone" type="tel" dir="ltr" maxlength="24" autocomplete="tel" placeholder="+974"></label><label class="f2 full">عرض مختصر<textarea data-f="message" maxlength="4000"></textarea></label><p class="ferr full" role="alert" hidden style="color:#B42318;font-weight:700;margin:0"></p><button class="btn btn-gold full" type="submit">إرسال طلب التواصل</button></form></div>';
  document.body.appendChild(o);
  o.addEventListener("click", function (e) { if (e.target === o || e.target.closest("[data-x]")) o.remove(); });
  var fm = o.querySelector("form"), key = window.MIGINQ ? MIGINQ.key() : "", busy = false, EN = window.MIGLANG === "en", T = function (a, b) { return EN ? b : a; };
  fm.addEventListener("submit", function (e) {
    e.preventDefault(); if (busy) return;
    var v = {}, er = fm.querySelector(".ferr"); [].forEach.call(fm.querySelectorAll("[data-f]"), function (x) { v[x.getAttribute("data-f")] = String(x.value || "").trim(); });
    var say = function (m) { er.textContent = m; er.hidden = !m; };
    if (!v.company || !v.name) { say(T("أكمل: اسم المصنع والاسم", "Please fill in: the factory and your name")); return; }
    if (!/^[^@ ]+@[^@ ]+[.][A-Za-z]{2,}$/.test(v.email)) { say(T("اكتب بريداً إلكترونياً صحيحاً.", "Enter a valid e-mail address.")); return; }
    if (!window.MIGINQ) { say(T("تعذّر تحميل الإرسال، حدّث الصفحة.", "Sending could not load, please reload the page.")); return; }
    busy = true; say("");
    MIGINQ.send("contact", { name: v.name, email: v.email, phone: v.phone, company: v.company, subject: (T("طلب تواصل بخصوص بند: ", "Contact request about: ") + l[4]).slice(0, 200), message: (v.message || T("أرغب في التواصل بخصوص هذا البند.", "I would like to be in touch about this item.")) + String.fromCharCode(10) + "lead.html#" + l[0] }, { key: key, page: "lead.html#" + l[0] }).then(function (r) {
      fm.outerHTML = '<div class="okbox2">✓ ' + T("وصل طلب التواصل إلى فريق المنصة، وسيتواصل معك بشأن هذا البند.", "Your contact request reached the platform's team; they will contact you about this item.") + ' ' + T("رقم الطلب", "Reference") + ': <b class="num"><bdi dir="ltr">' + String(r.ref).replace(/[<>&"]/g, "") + '</bdi></b></div>';
    }, function (x) { busy = false; say(x.error); });
  });
}
document.addEventListener("click", function (e) { var b = e.target.closest("[data-lead]"); if (b) { e.preventDefault(); leadModal(b.dataset.lead); } });
function leadRow(l, i) { var p = MIG.proj(l[3]); return '<article class="lk cin" style="animation-delay:' + Math.min(i || 0, 10) * 50 + 'ms"><span class="av' + (l[1] === "consultant" ? " cs" : "") + '">' + (l[1] === "contractor" ? "🏗️" : "📐") + '</span><div style="min-width:0;display:flex;flex-direction:column;gap:5px"><div style="display:flex;flex-wrap:wrap;gap:6px"><span class="chip ' + (l[1] === "contractor" ? "chip-green" : "chip-gold") + '">' + (l[1] === "contractor" ? "مقاول" : "استشاري") + '</span><span class="chip ' + (l[8] <= 5 ? "chip-red" : l[8] <= 10 ? "chip-amber" : "chip-gray") + '">يُغلق بعد ' + l[8] + ' يوم</span></div><h3><a href="lead.html#' + l[0] + '" style="color:inherit">' + l[4] + ' — ' + (l[5] + ' ' + l[6]).trim() + '</a></h3><div class="meta"><span>🏢 الجهة المرتبطة: ' + l[2] + '</span><span>📍 ' + l[7] + '</span>' + (p ? '<a href="project.html#' + p[0] + '">🏗️ ' + p[1] + '</a>' : '') + (l[9] !== "—" && l[9] !== "غير معلنة" ? '<span>💰 ' + l[9] + ' ريال قطري</span>' : '') + '</div><span class="muted" style="font-size:.82rem">' + l[10] + '</span><span class="locked">🔒 بيانات التواصل تظهر بعد موافقة الطرف الطالب</span></div><div class="act"><a class="btn btn-sm btn-green" href="lead.html#' + l[0] + '">التفاصيل</a><button class="btn btn-sm btn-gold" type="button" data-lead="' + l[0] + '">اطلب تواصل</button>' + (p ? '<a class="btn btn-sm btn-line" href="project.html#' + p[0] + '">المشروع</a>' : '') + '</div></article>'; }
'''

def stage_bar_js():
    return 'function stageBar(s) { var h = ""; for (var i = 0; i < 7; i++) h += \'<i class="\' + (i < s ? "on" : i === s ? "now" : "") + \'"></i>\'; return \'<span class="stg-bar" title="\' + MIG.STAGES[s] + \'">\' + h + "</span>"; }'

PAGES['projects'] = ('مشاريع قطر الحكومية والخاصة – صنع في قطر', 'projects', PCSS, '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="pstats" id="pstats"></div>
  <div class="tools2"><input type="search" id="q" placeholder="ابحث باسم المشروع أو المدينة أو المادة المطلوبة…" aria-label="بحث"><select id="r" aria-label="البلدية"><option value="">كل البلديات</option></select><select id="s" aria-label="القطاع"><option value="">كل القطاعات</option></select><select id="st" aria-label="المرحلة"><option value="">كل المراحل</option></select><select id="o" aria-label="الترتيب"><option value="v">الأعلى قيمة</option><option value="p">الأقرب للاكتمال</option><option value="n">الأحدث بدءاً</option></select></div>
  <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><span id="cnt" class="muted"></span><span class="note2">مشاريع معلنة من مصادرها الرسمية (رابط المصدر في صفحة كل مشروع)؛ المرحلة كما أُعلنت، وحزم المواد تقديرية.</span></div>
  <div id="migWeb" data-kind="projects" hidden translate="no"></div><script src="data/webopps.js" defer></script>
  <div class="pgrid" id="grid"></div>
</main>
''', LEAD_MODAL_JS + stage_bar_js() + '''
var P = MIG.PROJECTS;
$("#r").innerHTML = MIGREG.opts(MIGREG.take());
$("#s").innerHTML += MIG.SECTORS.map(function (x) { return "<option>" + x + "</option>"; }).join("");
$("#st").innerHTML += MIG.STAGES.map(function (x, i) { return '<option value="' + i + '">' + x + "</option>"; }).join("");
var tot = P.reduce(function (a, p) { return a + (p[6] || 0); }, 0), open = 0; P.forEach(function (p) { p[13].forEach(function (k) { if (k[3] === "مفتوح") open++; }); });
/* members only (owner 2026-11-28): a visitor's data holds each project's teaser (name, municipality, city, sector, stage); the value, owner,
   contractor, consultant, material packages and source are a member's (data/opps.js); a click opens the registration page */
var FULL = !!(window.MIGOPP && MIGOPP.full("projects"));
if (FULL) $("#pstats").innerHTML = '<a href="#top"><b class="num">' + P.length + '</b><span>مشروع قيد المتابعة</span></a><a href="#top"><b>' + MIG.fmtVal(tot) + '</b><span>ريال قطري قيمة المشاريع</span></a><a href="leads.html"><b class="num">' + open + '</b><span>حزمة مواد مفتوحة للتوريد</span></a><a href="leads.html"><b class="num">' + MIG.LEADS.length + '</b><span>طلب مواد من مقاولين واستشاريين</span></a>';
else { var nS = {}, nR = {}; P.forEach(function (p) { nS[p[4]] = 1; nR[MIGREG.of(p[2]) || p[2]] = 1; });
  $("#pstats").innerHTML = '<a href="#top"><b class="num">' + P.length + '</b><span>مشروع قيد المتابعة</span></a><a href="#top"><b class="num">' + Object.keys(nS).length + '</b><span>قطاعاً للمشاريع</span></a><a href="#top"><b class="num">' + Object.keys(nR).length + '</b><span>بلدية فيها مشاريع</span></a><a href="' + MIGOPP.href("projects") + '"><b>🔒</b><span>القيمة والمالك وحزم المواد للأعضاء</span></a>';
  $("#o").value = "n"; }
var h = (location.hash || "").slice(1); if (h.indexOf("sector-") === 0) { var si = +h.slice(7); if (MIG.SECTORS[si]) $("#s").value = MIG.SECTORS[si]; }
try { var q0 = sessionStorage.getItem("mig-pq"); if (q0) { $("#q").value = q0; sessionStorage.removeItem("mig-pq"); } } catch (x) {}
function render() {
  var q = $("#q").value.trim(), r = $("#r").value, s = $("#s").value, st = $("#st").value, o = $("#o").value;
  var l = P.filter(function (p) { return (!r || MIGREG.of(p[2]) === r) && (!s || p[4] === s) && (st === "" || p[5] === +st) && (!q || (p[1] + p[3] + p[13].map(function (k) { return k[0]; }).join(" ")).indexOf(q) > -1); });
  l.sort(function (a, b) { return o === "p" ? b[12] - a[12] : o === "n" ? (b[10] > a[10] ? 1 : -1) : b[6] - a[6]; });
  $("#cnt").textContent = l.length + " مشروع";
  $("#grid").innerHTML = l.length ? l.map(function (p, i) { var openK = p[13].filter(function (k) { return k[3] === "مفتوح"; }).length; return '<a class="pj cin" style="animation-delay:' + Math.min(i, 10) * 60 + 'ms" href="project.html#' + p[0] + '"><div class="top"' + (p[16] ? ' style="background-image:linear-gradient(180deg,rgba(0,40,20,.35),rgba(0,40,20,.88)),url(' + p[16] + ');background-size:cover;background-position:center"' : '') + '><span class="chip chip-gold" style="align-self:flex-start">' + p[4] + '</span><b>' + p[1] + '</b><small>📍 ' + p[3] + ' · ' + p[2] + '</small></div><div class="b"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' + (FULL ? '<span class="big-val">' + MIG.money(p[6]) + '</span>' : '<span class="mig-lk">🔒 التفاصيل للأعضاء</span>') + '<span class="chip chip-green">' + MIG.STAGES[p[5]] + '</span></div>' + stageBar(p[5]) + (FULL ? '<dl class="kv"><dt>المالك</dt><dd>' + p[7] + '</dd><dt>المقاول</dt><dd>' + p[8] + '</dd><dt>الاستشاري</dt><dd>' + p[9] + '</dd></dl>' : '') + '<div class="ft">' + (openK ? '<span class="chip chip-amber">📦 ' + openK + ' حزمة مواد مفتوحة</span>' : '<span></span>') + '<span style="color:var(--green);font-weight:700;font-size:.86rem">تفاصيل المشروع ←</span></div></div></a>'; }).join("") : '<div class="card2" style="grid-column:1/-1;text-align:center">لا توجد مشاريع بهذه الفلاتر.</div>';
}
$("#grid").addEventListener("click", function (e) { var a = e.target.closest("a.pj"); if (!a || FULL || !window.MIGOPP) return; if (!MIGOPP.go("projects", "تفاصيل المشروع: " + ((a.querySelector("b") || {}).textContent || ""))) e.preventDefault(); });
$("#q").addEventListener("input", render); ["#r", "#s", "#st", "#o"].forEach(function (id) { $(id).addEventListener("change", render); });
render();
''')

PAGES['project'] = ('تفاصيل المشروع – صنع في قطر', 'projects', PCSS, '''
<div id="phero"></div>
<main class="wrap pbody2" id="top"><div class="pdet" id="pdet"></div></main>
''', LEAD_MODAL_JS + '''
/* the official contacts of the project's owner / contractor (column 17, members only: tools/opps_split.mjs), each from that company's own
   website (deploy/check.py check_project_contacts: a switchboard, toll-free or official short number, a generic mailbox on the site's domain) */
function contactsCard(p) {
  var full = !!(window.MIGOPP && MIGOPP.full("projects")), c = Array.isArray(p[17]) ? p[17] : [];
  if (!full) return '<div class="card2"><h2>☎️ جهات التواصل الرسمية</h2><span class="mig-lk">🔒 أرقام وبريد الجهات الرسمية للمشروع للأعضاء</span> <a href="' + MIGOPP.href("projects") + '">اشترك</a></div>';
  if (!c.length) return '';
  var R = { owner: "المالك", contractor: "المقاول", consultant: "الاستشاري" };
  return '<div class="card2"><h2>☎️ جهات التواصل الرسمية</h2>' + c.map(function (x) {
    var host = String(x.website || "").replace(/^https?:\\/\\//, "").replace(/\\/.*$/, "");
    return '<div style="display:flex;flex-direction:column;gap:4px;font-size:.88rem;padding:8px 0;border-top:1px solid var(--line)"><b>' + (R[x.role] ? '<span>' + R[x.role] + '</span>: ' : '') + '<span>' + x.name_ar + '</span></b>' +
      (x.tel ? '<span>📞 ' + (x.tel_label_ar ? x.tel_label_ar + ' ' : '') + '<a href="tel:' + x.tel + '" dir="ltr">' + x.tel + '</a></span>' : '') +
      (x.email ? '<span>✉️ <a href="mailto:' + x.email + '" dir="ltr">' + x.email + '</a></span>' : '') +
      (x.website ? '<span>🌐 <a href="' + x.website + '" target="_blank" rel="noopener" dir="ltr">' + host + '</a></span>' : '') +
      ((x.sources || []).length ? '<small class="muted">من الموقع الرسمي للجهة: <a href="' + x.sources[0] + '" target="_blank" rel="noopener">صفحة التواصل ↗</a></small>' : '') + '</div>';
  }).join("") + '<span class="note2">أرقام وعناوين عامة للجهة نفسها (مركز اتصال أو بريد عام)، لا أرقام أشخاص.</span></div>';
}
function show() {
  var id = (location.hash || "").slice(1), p = MIG.proj(id);
  if (!p) { location.replace("projects.html"); return; }
  $("#phero").innerHTML = HERO(p[16] ? p[16].replace(/^img\//, "") : ["m1.jpg", "m3.jpg", "m4.jpg", "e0.jpg"][MIG.PROJECTS.indexOf(p) % 4], '<a href="projects.html">مشاريع قطر</a> › ' + p[4], p[1], '📍 ' + p[3] + ' · ' + p[2] + ' · <span>القيمة التقديرية</span> <span>' + MIG.money(p[6]) + '</span>', '<a class="btn btn-gold" href="#packages">حزم المواد المطلوبة</a>');
  var leads = MIG.LEADS.filter(function (l) { return l[3] === p[0]; });
  var C = 2 * Math.PI * 52, off = C * (1 - (p[5] + 1) / MIG.STAGES.length);
  $("#pdet").innerHTML = '<div style="display:flex;flex-direction:column;gap:18px;min-width:0">' +
    '<div class="card2 cin"><h2>مراحل المشروع</h2><ol class="stages">' + MIG.STAGES.map(function (s, i) { return '<li class="' + (i < p[5] ? "done" : i === p[5] ? "now" : "") + '"><span class="d">' + (i < p[5] ? "✓" : i + 1) + '</span>' + s + '</li>'; }).join("") + '</ol></div>' +
    '<div class="card2 cin" id="packages" style="animation-delay:.08s;scroll-margin-top:90px"><h2>📦 حزم المواد المطلوبة</h2><p class="muted" style="font-size:.86rem">المواد التي يحتاجها المشروع وحالة التوريد. قدّم عرضك على الحزم المفتوحة.</p>' + p[13].map(function (k) { return '<div class="pk"><span><b>' + k[0] + '</b><br><small class="muted num">' + k[1] + ' ' + k[2] + '</small></span><span class="chip ' + (k[3] === "مفتوح" ? "chip-green" : k[3] === "قيد التفاوض" ? "chip-amber" : "chip-gray") + '">' + k[3] + '</span>' + (k[3] === "مفتوح" ? '<a class="btn btn-sm btn-gold" href="contact.html#rfq-form" data-pk="' + k[0] + '">قدّم عرض توريد</a>' : '<span></span>') + '</div>'; }).join("") + '</div>' +
    (leads.length ? '<div class="card2 cin" style="animation-delay:.16s"><h2>🏗️ طلبات مواد من جهات المشروع</h2><div style="display:flex;flex-direction:column;gap:10px">' + leads.map(leadRow).join("") + '</div></div>' : '') +
    '<div class="card2 cin" style="animation-delay:.24s"><h2>📰 آخر التحديثات</h2><ul class="tl2">' + p[14].map(function (u) { return '<li><small>' + MIG.dAr(u[0]) + '</small><span class="dot"></span><p>' + u[1] + '</p></li>'; }).join("") + '</ul></div></div>' +
    '<aside class="pside"><div class="card2" style="text-align:center"><h2>مرحلة المشروع</h2><svg class="ring" viewBox="0 0 120 120" role="img" aria-label="المرحلة ' + (p[5] + 1) + ' من ' + MIG.STAGES.length + '"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--sunken)" stroke-width="12"/><circle id="rg" cx="60" cy="60" r="52" fill="none" stroke="var(--green)" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="' + C + '" transform="rotate(-90 60 60)" style="transition:stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1)"/><text x="60" y="68" text-anchor="middle" font-size="24" font-weight="800" fill="var(--fg)" font-family="Cairo">' + (p[5] + 1) + '/' + MIG.STAGES.length + '</text></svg><span class="chip chip-gold" style="align-self:center">' + MIG.STAGES[p[5]] + '</span></div>' +
    '<div class="card2"><h2>بيانات المشروع</h2><dl class="kv" style="display:grid;grid-template-columns:auto 1fr;gap:6px 12px;font-size:.88rem">' + (p[15] ? '<dt class="muted">المصدر</dt><dd><a href="' + p[15] + '" target="_blank" rel="noopener">الخبر الأصلي ↗</a></dd>' : '') + '<dt class="muted">المالك</dt><dd style="margin:0">' + p[7] + '</dd><dt class="muted">المقاول الرئيسي</dt><dd style="margin:0">' + p[8] + '</dd><dt class="muted">الاستشاري</dt><dd style="margin:0">' + p[9] + '</dd><dt class="muted">القطاع</dt><dd style="margin:0">' + p[4] + '</dd><dt class="muted">البدء</dt><dd style="margin:0">' + (p[10] ? MIG.dAr(p[10]) : "غير معلن") + '</dd><dt class="muted">الانتهاء المتوقع</dt><dd style="margin:0">' + (p[11] ? MIG.dAr(p[11]) : "غير معلن") + '</dd><dt class="muted">القيمة</dt><dd style="margin:0"><b>' + MIG.money(p[6]) + '</b></dd></dl><span class="note2">المرحلة كما أُعلنت، وحزم المواد تقديرية؛ المرجع هو المصدر الرسمي للمشروع.</span></div>' +
    contactsCard(p) +
    '<div class="card2"><h2>مشاريع مشابهة</h2>' + MIG.PROJECTS.filter(function (x) { return x[0] !== p[0] && (x[4] === p[4] || x[2] === p[2]); }).slice(0, 3).map(function (x) { return '<a href="#' + x[0] + '" style="display:block;padding:10px;border:1px solid var(--line);border-radius:10px;color:var(--fg)"><b style="font-size:.88rem">' + x[1] + '</b><br><small class="muted">' + x[3] + ' · ' + MIG.STAGES[x[5]] + '</small></a>'; }).join("") + '</div></aside>';
  setTimeout(function () { var r = document.getElementById("rg"); if (r) r.style.strokeDashoffset = off; }, 120);
  window.scrollTo(0, 0);
}
document.addEventListener("click", function (e) { var k = e.target.closest("[data-pk]"); if (k) { try { sessionStorage.setItem("mig-q", k.dataset.pk); } catch (x) {} } });
show(); window.addEventListener("hashchange", show);
''')

PAGES['leads'] = ('طلبات المواد من المقاولين – صنع في قطر', 'projects', PCSS, '''
%HERO%
<main class="wrap pbody2" id="top">
  <div class="seg2" id="tp"><button class="on" data-k="">الكل</button><button data-k="contractor">🏗️ مقاولون</button><button data-k="consultant">📐 استشاريون</button></div>
  <div class="tools2"><input type="search" id="q" placeholder="ابحث بالمادة: خرسانة، حديد، زجاج، كابلات…" aria-label="بحث"><select id="r" aria-label="البلدية"><option value="">كل البلديات</option></select><select id="o" aria-label="الترتيب"><option value="d">الأقرب إغلاقاً</option><option value="n">الأحدث</option></select></div>
  <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><span id="cnt" class="muted"></span><span class="note2">بنود توريد متوقعة مستخلصة من مراحل المشاريع المعلنة، وليست طلبات صادرة رسمياً عن الجهات المذكورة. بيانات التواصل لا تُعرض للعامة.</span></div>
  <div id="list" style="display:flex;flex-direction:column;gap:10px"></div>
  <div class="card2" style="flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between"><div><h2>أنت مقاول أو استشاري؟</h2><p class="muted">انشر احتياجك من المواد، وتصلك عروض المصانع الوطنية المطابقة.</p></div><a class="btn btn-green" href="contact.html#rfq-form">انشر طلب مواد</a></div>
</main>
''', LEAD_MODAL_JS + '''
var K = "";
$("#r").innerHTML = MIGREG.opts(MIGREG.take());
var h = (location.hash || "").slice(1); if (h === "contractors") K = "contractor"; if (h === "consultants") K = "consultant";
$$("#tp button").forEach(function (b) { b.classList.toggle("on", b.dataset.k === K); });
function render() {
  var q = $("#q").value.trim(), r = $("#r").value, o = $("#o").value;
  var l = MIG.LEADS.filter(function (x) { return (!K || x[1] === K) && (!r || MIGREG.of(x[7]) === r) && (!q || (x[4] + x[2] + x[10]).indexOf(q) > -1); });
  l.sort(function (a, b) { return o === "d" ? a[8] - b[8] : b[0] > a[0] ? 1 : -1; });
  $("#cnt").textContent = l.length + " طلب مواد";
  $("#list").innerHTML = l.length ? l.map(leadRow).join("") : '<div class="card2" style="text-align:center">لا توجد طلبات بهذه الفلاتر.</div>';
}
$("#tp").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; K = b.dataset.k; $$("#tp button").forEach(function (x) { x.classList.toggle("on", x === b); }); render(); });
$("#q").addEventListener("input", render); ["#r", "#o"].forEach(function (id) { $(id).addEventListener("change", render); });
window.addEventListener("hashchange", function () { var h = (location.hash || "").slice(1); K = h === "contractors" ? "contractor" : h === "consultants" ? "consultant" : ""; $$("#tp button").forEach(function (b) { b.classList.toggle("on", b.dataset.k === K); }); render(); });
render();
''')

HEROS['projects'] = ('m1.jpg', '<a href="projects.html">المشاريع</a>', 'مشاريع قطر', 'تابع المشاريع الحكومية والخاصة المعلنة في البلديات الثماني: مرحلتها، وقيمتها، والجهات المنفّذة، والمواد التي تحتاجها، لتصل إليها قبل منافسيك.', '<a class="btn btn-gold" href="leads.html">طلبات المواد من المقاولين</a><a class="btn" style="background:rgba(255,255,255,.14);color:#fff" href="#grid">تصفح المشاريع</a>')
HEROS['leads'] = ('m3.jpg', '<a href="projects.html">المشاريع</a> › طلبات المواد', 'مقاولون واستشاريون يطلبون مواد', 'طلبات توريد مواد البناء والمعدات من المقاولين والاستشاريين في مشاريع الدولة. اطلب التواصل، وترسل المنصة ملف مصنعك للطرف الطالب.', '<a class="btn btn-gold" href="projects.html">كل المشاريع</a>')
