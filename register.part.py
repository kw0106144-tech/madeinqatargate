# -*- coding: utf-8 -*-
PLANS_CSS = '''
.plans { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; align-items: stretch; }
.plan { position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: 20px; padding: 22px 18px; display: flex; flex-direction: column; gap: 10px; transition: transform .25s ease, box-shadow .25s ease; }
.plan:hover { transform: translateY(-6px); box-shadow: 0 22px 40px -24px rgba(0,0,0,.45); }
.plan.pop { border: 2px solid var(--gold); }
.plan.top { background: linear-gradient(180deg, #5E0F27, #3F0A1A); color: #fff; border-color: var(--gold); }
.plan.top .muted, .plan.top .for { color: rgba(255,255,255,.75) !important; }
.plan .no { font-size: .8rem; font-weight: 800; color: var(--gold-deep); }
.plan.top .no { color: var(--gold); }
.plan .badge2 { position: absolute; top: -13px; inset-inline-start: 50%; transform: translateX(50%); background: var(--gold); color: #fff; font-weight: 800; font-size: .76rem; padding: 3px 14px; border-radius: 99px; white-space: nowrap; }
[dir="ltr"] .plan .badge2 { transform: translateX(-50%); }
.plan h3 { font-size: 1.15rem; font-weight: 800; }
.plan .for { font-size: .84rem; color: var(--muted); }
.plan .pr { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
.plan .pr b { font-size: 2rem; font-weight: 800; color: var(--green); line-height: 1.1; }
.plan.top .pr b { color: var(--gold); }
.plan .pr span { color: var(--muted); font-size: .8rem; }
.plan .scope { display: flex; flex-wrap: wrap; gap: 5px; }
.plan .scope span { background: var(--sunken); border-radius: 8px; padding: 3px 8px; font-size: .78rem; font-weight: 700; }
.plan.top .scope span { background: rgba(255,255,255,.1); }
.plan ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; font-size: .85rem; flex: 1; }
.plan li { display: flex; gap: 8px; align-items: flex-start; line-height: 1.55; }
.plan li::before { content: "✓"; color: var(--green); font-weight: 800; }
.plan.top li::before { color: var(--gold); }
.plan li.x { color: var(--muted); } .plan li.x::before { content: "🔒"; font-size: .75rem; }
.plan li.inh { font-weight: 800; }
.plan .btn { width: 100%; }
.plan .val { font-size: .8rem; border-top: 1px dashed var(--line); padding-top: 8px; color: var(--muted); }
.plan.top .val { border-color: rgba(255,255,255,.2); color: rgba(255,255,255,.8); }
.profileonly { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; justify-content: space-between; background: var(--surface); border: 1px dashed var(--line); border-radius: 18px; padding: 18px 20px; margin-top: 14px; }
.profileonly b.p { font-size: 1.6rem; color: var(--green); }
.cmp { overflow-x: auto; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; margin-top: 18px; }
.cmp table { width: 100%; min-width: 820px; border-collapse: collapse; font-size: .86rem; }
.cmp th, .cmp td { padding: 10px 12px; border-top: 1px solid var(--line); text-align: center; }
.cmp th:first-child, .cmp td:first-child { text-align: start; font-weight: 700; }
.cmp thead th { background: var(--sunken); border-top: 0; font-size: .8rem; }
.cmp .y { color: var(--green); font-weight: 800; } .cmp .n { color: var(--muted); }
@media (max-width: 1100px) { .plans { grid-template-columns: 1fr 1fr; } }
@media (max-width: 600px) { .plans { grid-template-columns: 1fr; } }
'''

import json as _pj, os as _po
_PCFG = _pj.load(open(_po.path.join(B, 'config', 'plans.json'), encoding='utf-8'))
_PLANS_JSON = _pj.dumps([[p['key'], p['ar'], '{:,}'.format(p['fee']), p['for_ar'], p['scope_ar'], p['products_ar'], p['inherits_ar'], p['features_ar'], p['not_ar'], ''] for p in _PCFG['plans'] if p['key'] != 'profile'], ensure_ascii=False)
PLANS_JS = r'''
var PLANS = ''' + _PLANS_JSON + r''';
var PROFILE_ONLY = ["profile", "تسجيل بيانات الشركة فقط", "4,000"];
function plansHTML(pick) {
  return PLANS.map(function (p, i) { var top = p[0] === "strategic", pop = p[0] === "partner"; return '<div class="plan cin' + (pop ? " pop" : "") + (top ? " top" : "") + '" style="animation-delay:' + i * 90 + 'ms">' + (pop ? '<span class="badge2">الأكثر طلباً للشركات الكبرى</span>' : top ? '<span class="badge2">شريك الاتحاد</span>' : '') + '<span class="no">0' + (i + 1) + '</span><h3>' + p[1] + '</h3><span class="for">' + p[3] + '</span><div class="pr"><b class="num">' + p[2] + '</b><span>ريال قطري سنوياً</span></div><div class="scope">' + p[4].map(function (s) { return "<span>" + s + "</span>"; }).join("") + '<span>📦 ' + p[5] + '</span></div><ul>' + (p[6] ? '<li class="inh">' + p[6] + '</li>' : '') + p[7].map(function (f) { return "<li>" + f + "</li>"; }).join("") + p[8].map(function (f) { return '<li class="x">' + f + "</li>"; }).join("") + '</ul>' + (p[9] ? '<span class="val">💡 ' + p[9] + '</span>' : '') + (pick ? '<button type="button" class="btn ' + (pop || top ? "btn-gold" : "btn-green") + '" data-plan="' + p[0] + '">✍️ سجّل الآن</button>' : '<a class="btn ' + (pop || top ? "btn-gold" : "btn-green") + '" href="register.html#' + p[0] + '">✍️ سجّل الآن</a>') + '</div>'; }).join("");
}
'''

PAGES['register'] = ('التسجيل والباقات – صنع في قطر', 'register', COMMON_CSS + PLANS_CSS + '''
.wiz { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 20px; align-items: start; }
.steps3 { list-style: none; margin: 0; padding: 14px; display: flex; flex-direction: column; gap: 4px; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; position: sticky; top: calc(env(safe-area-inset-top, 0px) + 84px); }
.steps3 li { display: flex; gap: 10px; align-items: center; padding: 8px; border-radius: 10px; color: var(--muted); font-weight: 700; font-size: .88rem; }
.steps3 li .n { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--sunken); font-size: .8rem; transition: all .3s ease; flex: none; }
.steps3 li.on { color: var(--fg); background: var(--green-soft); } .steps3 li.on .n { background: var(--green); color: #fff; }
.steps3 li.done .n { background: var(--gold); color: #fff; }
.pbar3 { height: 6px; border-radius: 99px; background: var(--sunken); overflow: hidden; }
.pbar3 b { display: block; height: 100%; width: 14%; background: linear-gradient(270deg, var(--gold), var(--green)); transition: width .5s cubic-bezier(.2,.8,.2,1); }
.stp { display: none; flex-direction: column; gap: 12px; } .stp.on { display: flex; animation: slideIn .45s cubic-bezier(.2,.8,.2,1); }
@keyframes slideIn { from { opacity: .2; transform: translateX(-30px); } to { opacity: 1; transform: none; } }
.chosen { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 14px; background: var(--green-soft); border: 1px solid var(--line); border-radius: 12px; padding: 10px 14px; font-size: .9rem; }
.chosen a { font-weight: 700; }
.claimbox { display: flex; flex-direction: column; gap: 4px; background: var(--surface); border: 2px solid var(--gold); border-radius: 12px; padding: 10px 14px; font-size: .9rem; line-height: 1.7; }
.claimbox b { font-size: 1rem; } .claimbox small { color: var(--muted); } .claimbox[hidden] { display: none; }
.pick { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.pick label { cursor: pointer; position: relative; }
.pick input { position: absolute; opacity: 0; pointer-events: none; }
.pick span { display: flex; flex-direction: column; gap: 3px; height: 100%; border: 2px solid var(--line); border-radius: 14px; padding: 12px; transition: all .2s ease; }
.pick span b { font-size: .9rem; } .pick span em { font-style: normal; font-size: 1.15rem; font-weight: 800; color: var(--green); } .pick span small { color: var(--muted); font-size: .74rem; line-height: 1.5; }
.pick input:checked + span { border-color: var(--green); background: var(--green-soft); transform: translateY(-2px); }
.pick input:focus-visible + span { outline: 2px solid var(--gold); outline-offset: 2px; }
.cats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.cats label { display: flex; align-items: center; gap: 8px; border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; cursor: pointer; font-size: .88rem; }
.sig { border: 1px dashed var(--line); border-radius: 12px; background: var(--surface); width: 100%; height: 140px; touch-action: none; cursor: crosshair; }
.nav3 { display: flex; justify-content: space-between; gap: 8px; margin-top: 6px; }
.err { color: #B42318; font-size: .82rem; font-weight: 700; }
.sumbox { background: var(--sunken); border-radius: 14px; padding: 14px; display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; font-size: .9rem; }
.sumbox dt { color: var(--muted); } .sumbox dd { margin: 0; font-weight: 700; text-align: end; font-variant-numeric: tabular-nums; }
.paym { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.paym label { cursor: pointer; position: relative; } .paym input { position: absolute; opacity: 0; }
.paym span { display: flex; flex-direction: column; gap: 4px; border: 2px solid var(--line); border-radius: 14px; padding: 14px; height: 100%; }
.paym input:checked + span { border-color: var(--green); background: var(--green-soft); }
.card-f { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 10px; }
.paying { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 30px; }
.spin { width: 54px; height: 54px; border-radius: 50%; border: 5px solid var(--sunken); border-top-color: var(--green); animation: sp 1s linear infinite; }
@keyframes sp { to { transform: rotate(360deg); } }
.mails { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.mail { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; animation: cin .5s ease both; }
.mail .mh { background: var(--sunken); padding: 10px 14px; font-size: .82rem; display: flex; flex-direction: column; gap: 2px; }
.mail .mb { padding: 14px; font-size: .88rem; display: flex; flex-direction: column; gap: 8px; }
.inv { width: 100%; border-collapse: collapse; font-size: .84rem; }
.inv td { padding: 6px 4px; border-bottom: 1px solid var(--line); } .inv td:last-child { text-align: end; font-variant-numeric: tabular-nums; font-weight: 700; }
.cred { background: var(--green-deep); color: #fff; border-radius: 10px; padding: 10px 12px; font-family: ui-monospace, Menlo, monospace; direction: ltr; text-align: left; font-size: .86rem; }
.done-box { text-align: center; align-items: center; padding: 26px 16px; display: flex; flex-direction: column; gap: 10px; }
.done-box .ic { width: 84px; height: 84px; border-radius: 50%; background: var(--green); color: #fff; display: grid; place-items: center; font-size: 2.4rem; animation: pop .6s cubic-bezier(.3,1.6,.6,1); }
@keyframes pop { from { transform: scale(0); } to { transform: scale(1); } }
@media (max-width: 1000px) { .pick { grid-template-columns: repeat(3, 1fr); } .cats { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 900px) { .wiz { grid-template-columns: minmax(0, 1fr); } .steps3 { position: static; flex-direction: row; overflow-x: auto; } .steps3 li { white-space: nowrap; } .mails { grid-template-columns: 1fr; } }
@media (max-width: 560px) { .pick { grid-template-columns: 1fr 1fr; } .paym, .card-f { grid-template-columns: 1fr; } .nav3 .btn { white-space: normal; text-align: center; line-height: 1.35; } }
''', '''
%HERO%
<main class="wrap pbody2" id="top">
  <section id="plans" style="scroll-margin-top:90px">
    <div class="sh" style="margin-bottom:20px;display:flex;flex-direction:column;gap:6px"><span style="color:var(--gold-deep);font-weight:700;font-size:.85rem">باقات التسجيل السنوي</span><h2 style="font-size:clamp(1.5rem,3vw,2rem);font-weight:800">اختر الباقة المناسبة لحجم منشأتك وأسواقك</h2><p class="muted">مدة التسجيل عام واحد من تاريخ التفعيل. المناقصات وطلبات الأسعار والشركات الفائزة والمشاريع من الباقة الأساسية، وفرص أفريقيا وآسيا وأوروبا من الباقة المميزة، ومستشار الأعمال «@@ADVISOR_AR@@» في باقتي الشريك الأساسي والشريك الاستراتيجي.</p></div>
    <div class="plans" id="plansGrid"></div>
    <div class="profileonly"><div><span class="no" style="color:var(--gold-deep);font-weight:800;font-size:.8rem">05</span><h3 style="font-size:1.1rem;font-weight:800">تسجيل بيانات الشركة فقط · Company Profile Only</h3><p class="muted" style="font-size:.88rem">بروفايل للشركة فقط: ظهور الشركة في الدليل وفي نتائج البحث (الاسم والشعار ونبذة تعريفية وبيانات التواصل الرسمية)، بدون منتجات أو مناقصات.</p></div><div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><b class="p num">4,000 <small style="font-size:.85rem" class="muted">ريال قطري سنوياً</small></b><button class="btn btn-line" type="button" data-plan="profile">✍️ سجّل الآن</button></div></div>
  </section>

  <section class="wiz" id="form" style="scroll-margin-top:90px">
    <ol class="steps3" id="steps3"><li data-s="0" hidden><span class="n">0</span>الباقة</li><li data-s="1"><span class="n">2</span>بيانات الشركة</li><li data-s="2"><span class="n">3</span>النشاط والقطاعات</li><li data-s="3"><span class="n">4</span>المستندات</li><li data-s="4"><span class="n">5</span>مسؤول التسجيل والتوقيع</li><li data-s="5"><span class="n">6</span>الدفع</li><li data-s="6"><span class="n">7</span>التفعيل</li></ol>
    <form class="card2" id="regF" novalidate>
      <div class="pbar3"><b id="pb3"></b></div>
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h2 id="stTitle">استمارة التسجيل · Registration Form</h2><span class="chip chip-gray num" id="today"></span></div>

      <div class="stp" data-s="0"></div><div class="claimbox" id="claimBox" translate="no" hidden></div><div class="chosen" id="chosen"></div>

      <div class="stp" data-s="1"><div class="fgrid2">
        <label class="f2">اسم الشركة · Company Name *<input id="r-name" required></label>
        <label class="f2">اسم المدير · Manager Name *<input id="r-mgr" required></label>
        <label class="f2">رقم الهاتف · Tel No. *<input id="r-tel" required dir="ltr" inputmode="tel" placeholder="+974 4XXX XXXX"></label>
        <label class="f2">ص.ب · P.O.Box<input id="r-pob" dir="ltr" inputmode="numeric"></label>
        <label class="f2">البلدية · Municipality *<select id="r-emi" required><option value="">اختر البلدية</option><option value="DOH">الدوحة · Doha</option><option value="RAY">الريان · Al Rayyan</option><option value="WAK">الوكرة · Al Wakrah</option><option value="KHO">الخور والذخيرة · Al Khor and Al Thakhira</option><option value="SHA">الشمال · Al Shamal</option><option value="USL">أم صلال · Umm Salal</option><option value="DAA">الضعاين · Al Daayen</option><option value="SHH">الشحانية · Al Shahaniya</option></select></label>
        <label class="f2">العنوان · Address *<input id="r-addr" required placeholder="المنطقة الصناعية / الحرة، الشارع، المبنى"></label>
        <label class="f2">رقم السجل التجاري · CR No. *<input id="r-cr" required></label>
        <label class="f2">الرخصة الصناعية · Industrial Licence<input id="r-lic"></label>
        <label class="f2">الرقم الضريبي (إن وجد) · Tax ID<input id="r-vat" inputmode="numeric"></label>
        <label class="f2">الموقع الإلكتروني · Website<input id="r-web" dir="ltr" placeholder="www.company.qa"></label>
        <label class="f2 full">البريد الإلكتروني · E-mail * <small class="muted">(تصله الفاتورة وبيانات الحساب)</small><input id="r-mail" type="email" required dir="ltr" placeholder="info@company.qa"></label>
      </div></div>

      <div class="stp" data-s="2">
        <label class="f2">النشاط · Activity *<input id="r-act" required placeholder="مثال: تصنيع أنابيب ووصلات PVC و HDPE"></label>
        <label class="f2">المنتجات · Products *<textarea id="r-prod" required placeholder="اكتب أهم المنتجات، كل منتج في سطر"></textarea><small class="muted" id="prodHint"></small></label>
        <div class="f2"><span>القطاعات · Categories *</span><div class="cats" id="cats"></div></div>
      </div>

      <div class="stp" data-s="3"><div class="fgrid2">
        <label class="f2">السجل التجاري · Commercial Registration *<input id="d-cr" type="file" accept=".pdf,image/*"></label>
        <label class="f2">الرخصة التجارية أو الصناعية · Trade / Industrial Licence<input id="d-lic" type="file" accept=".pdf,image/*"></label>
        <label class="f2">شهادة التسجيل الضريبي (إن وجدت)<input id="d-vat" type="file" accept=".pdf,image/*"></label>
        <label class="f2">شهادات الجودة (إن وجدت) · Quality Certificates<input id="d-q" type="file" accept=".pdf,image/*"></label>
        <label class="f2">شعار الشركة *<input id="d-logo" type="file" accept="image/*"></label>
        <label class="f2">الملف التعريفي (اختياري)<input id="d-prof" type="file" accept=".pdf"></label>
      </div><span class="note2">PDF أو صورة، حتى 8 ميجا لكل ملف.</span></div>

      <div class="stp" data-s="4"><div class="fgrid2">
        <label class="f2">مسؤول التسجيل – الاسم · Reg Officer Name *<input id="o-name" required></label>
        <label class="f2">متحرك · Mobile No *<input id="o-mob" required dir="ltr" inputmode="tel" placeholder="+974 XXXX XXXX"></label>
        <label class="f2 full">الإيميل · E-mail *<input id="o-mail" type="email" required dir="ltr"></label>
        <div class="f2 full"><span>التوقيع · Signature * <button type="button" class="btn btn-sm btn-line" id="sigClr" style="margin-inline-start:8px">مسح</button></span><canvas class="sig" id="sig" aria-label="مساحة التوقيع"></canvas></div>
        <label class="f2 full">ختم الشركة على الاستمارة · Company Stamp *<input id="o-stamp" type="file" accept="image/*,.pdf"></label>
        <label class="f2 full" style="flex-direction:row;align-items:flex-start;gap:8px;font-weight:600"><input type="checkbox" id="o-terms" style="margin-top:5px"> <span>أقرّ بصحة البيانات، وأوافق على <a href="legal.html#terms" target="_blank" style="color:var(--green);text-decoration:underline">الشروط والأحكام</a> و<a href="legal.html#membership" target="_blank" style="color:var(--green);text-decoration:underline">اتفاقية العضوية</a> و<a href="legal.html#privacy" target="_blank" style="color:var(--green);text-decoration:underline">سياسة الخصوصية</a>. مدة التسجيل في المنصة عام واحد.</span></label>
      </div></div>

      <div class="stp" data-s="5">
        <dl class="sumbox" id="sum"></dl>
        <div class="card2" id="payGw" translate="no" style="background:var(--green-soft);gap:6px"></div>
      </div>

      <div class="stp" data-s="6" id="doneStep" translate="no"></div>

      <span class="err" id="err" aria-live="polite"></span>
      <div class="nav3" id="nav3"><button class="btn btn-line" type="button" id="prev">→ السابق</button><button class="btn btn-green" type="button" id="next">التالي ←</button></div>
    </form>
  </section>
</main>
''', PLANS_JS + r'''
$("#plansGrid").innerHTML = plansHTML(true);
/* a visitor sent here by a subscribers-only page or item (data/plan.js MIGPLAN.gate, data/opps.js, projects, the dashboard): the section's
   name; the line that says so is written at the top of the page below, once the plan of the link is known (audit 2026-12-13) */
var GATE = null; try { var gt = sessionStorage.getItem("mig-gate"); if (gt) { sessionStorage.removeItem("mig-gate"); var ge = null; try { ge = JSON.parse(sessionStorage.getItem("mig-gate-en") || "null"); } catch (x2) {} sessionStorage.removeItem("mig-gate-en"); GATE = { ar: gt, en: ge && ge.ar === gt ? ge.en : "", page: !!(ge && ge.ar === gt && ge.page) }; } } catch (x) {}
var ALL = PLANS.map(function (p) { return [p[0], p[1], p[2], p[5]]; }).concat([["profile", "تسجيل بيانات فقط", "4,000", "بدون منتجات"]]);
var LIM = { profile: 0, basic: 20, premium: 80, partner: 200, strategic: Infinity };
var plan = "partner";
function drawPick() { var p = P(); $("#chosen").innerHTML = '<span>📦 الباقة المختارة: <b>' + p[1] + '</b> · <b class="num">' + p[2] + '</b> ريال قطري سنوياً · ' + p[3] + '</span><a href="#plans">تغيير الباقة ↑</a>'; }
drawPick();
$("#cats").innerHTML = [["steel", "حديد · Steel"], ["wood", "أخشاب · Wood"], ["plastic", "بلاستيك · Plastic"], ["food", "أغذية · Food"], ["paper", "ورق · Paper"], ["chem", "كيماويات · Chemicals"], ["oil", "نفط وغاز · Oil & Gas"], ["other", "أخرى · Others"]].map(function (c) { return '<label><input type="checkbox" name="cat" value="' + c[0] + '"> ' + c[1] + '</label>'; }).join("");
$("#today").textContent = "التاريخ: " + new Intl.DateTimeFormat("ar-QA-u-ca-gregory-nu-latn", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
function prodHint() { var l = LIM[plan]; $("#prodHint").textContent = l === 0 ? "باقة تسجيل البيانات فقط لا تشمل إدراج منتجات." : l === Infinity ? "منتجات غير محدودة في باقتك." : "يمكنك إدراج حتى " + l + " منتجاً في باقتك."; }
prodHint();
/* signature pad */
var sig = $("#sig"), sx, signed = false;
function sigInit() { var r = sig.getBoundingClientRect(), d = window.devicePixelRatio || 1; sig.width = r.width * d; sig.height = r.height * d; sx = sig.getContext("2d"); sx.scale(d, d); sx.lineWidth = 2.2; sx.lineCap = "round"; sx.strokeStyle = "#5E0F27"; }
var drawing = false;
sig.addEventListener("pointerdown", function (e) { if (!sx) sigInit(); drawing = true; var r = sig.getBoundingClientRect(); sx.beginPath(); sx.moveTo(e.clientX - r.left, e.clientY - r.top); sig.setPointerCapture(e.pointerId); });
sig.addEventListener("pointermove", function (e) { if (!drawing) return; var r = sig.getBoundingClientRect(); sx.lineTo(e.clientX - r.left, e.clientY - r.top); sx.stroke(); signed = true; });
sig.addEventListener("pointerup", function () { drawing = false; });
$("#sigClr").onclick = function () { sigInit(); signed = false; };
/* payment: by bank transfer after the invoice is issued (owner decision 2026-11-26) — no card field on this page */
var EN = window.MIGLANG === "en", T = function (a, e) { return EN ? e : a; };
/* Qatar (owner 2026-11-28): no VAT today (VAT_RATE 0, kept for a later rate); the payment instructions come with the invoice from the
   platform team until the payment account / gateway is set (docs/OWNER-TODO.md) */
var VAT_RATE = 0;
$("#payGw").innerHTML = '<b>🧾 ' + T("الفاتورة وتعليمات الدفع", "Invoice and payment instructions") + '</b><span class="muted" style="font-size:.86rem;line-height:1.8">' + T("بعد إرسال الطلب تصدر فاتورتك فوراً برسوم الباقة بالريال القطري، ويرسل لك فريق المنصة تعليمات الدفع على بريدك؛ يتفعّل حسابك بعد تأكيد الدفع.", "After you send the request your invoice is issued at once with the plan fee in Qatari riyals, and the platform team e-mails you the payment instructions; your account is activated once the payment is confirmed.") + '</span>';
var EMI = { DOH: "الدوحة", RAY: "الريان", WAK: "الوكرة", KHO: "الخور والذخيرة", SHA: "الشمال", USL: "أم صلال", DAA: "الضعاين", SHH: "الشحانية" };
var TITLES = ["اختر باقة التسجيل", "بيانات الشركة · Company Details", "النشاط والمنتجات والقطاعات", "المستندات المطلوبة", "مسؤول التسجيل والتوقيع والختم", "ملخص الطلب والدفع", T("تم استلام الطلب وإصدار الفاتورة", "Request received, invoice issued")];
var st = 0;
function P() { for (var i = 0; i < ALL.length; i++) if (ALL[i][0] === plan) return ALL[i]; }
function fee() { return +P()[2].replace(/,/g, ""); }
function go(n) {
  st = n; $$(".stp").forEach(function (s) { s.classList.toggle("on", +s.dataset.s === n); });
  $$("#steps3 li").forEach(function (l) { var k = +l.dataset.s; l.classList.toggle("on", k === n); l.classList.toggle("done", k < n); l.querySelector(".n").textContent = k < n ? "✓" : k; });
  $("#pb3").style.width = (n / 6 * 100) + "%"; $("#stTitle").textContent = TITLES[n]; $("#err").textContent = "";
  $("#prev").style.visibility = n > 1 && n < 6 ? "visible" : "hidden";
  $("#next").textContent = n === 5 ? T("إرسال الطلب وإصدار الفاتورة ←", "Submit and issue the invoice →") : "التالي ←";
  $("#nav3").style.display = n === 6 ? "none" : "flex"; $("#chosen").hidden = n === 6;
  if (n === 4 && !sx) setTimeout(sigInit, 50);
  if (n === 5) { var f = fee(), v = f * VAT_RATE; $("#sum").innerHTML = '<dt>الباقة</dt><dd>' + P()[1] + '</dd><dt>الشركة</dt><dd>' + esc($("#r-name").value) + '</dd><dt>البلدية</dt><dd>' + (EMI[$("#r-emi").value] || "—") + '</dd><dt>مدة التسجيل</dt><dd>سنة واحدة</dd><dt>رسوم التسجيل</dt><dd>' + aed(f) + '</dd>' + (v ? '<dt>ضريبة القيمة المضافة</dt><dd>' + aed(v) + '</dd>' : '') + '<dt><b>الإجمالي</b></dt><dd style="font-size:1.15rem;color:var(--green)">' + aed(f + v) + '</dd>'; }
  $("#form").scrollIntoView({ behavior: "smooth", block: "start" });
}
function esc(s) { return String(s).replace(/[<>&"]/g, ""); }
function lbl(i) { var l = i.closest("label"); return l ? l.childNodes[0].textContent.replace("*", "").trim() : ""; }
function valid(n) {
  var bad = [];
  $$('.stp[data-s="' + n + '"] [required]').forEach(function (i) { if (!i.value.trim() || !i.checkValidity()) bad.push(lbl(i)); });
  if (n === 1 && $("#r-vat").value && !/^\d{1,20}$/.test($("#r-vat").value.trim().replace(/[\s-]/g, ""))) bad.push("الرقم الضريبي أرقام فقط");
  if (n === 2) { if (!$$('input[name="cat"]:checked').length) bad.push("اختر قطاعاً واحداً على الأقل"); var cnt = $("#r-prod").value.split("\n").filter(function (x) { return x.trim(); }).length; if (LIM[plan] !== Infinity && cnt > LIM[plan] && LIM[plan] > 0) bad.push("عدد المنتجات (" + cnt + ") أكبر من حد باقتك (" + LIM[plan] + ")"); }
  if (n === 3) { if (!$("#d-cr").files.length) bad.push("السجل التجاري"); if (!$("#d-logo").files.length) bad.push("شعار الشركة"); }
  if (n === 4) { if (!signed) bad.push("التوقيع"); if (!$("#o-stamp").files.length) bad.push("ختم الشركة"); if (!$("#o-terms").checked) bad.push("الإقرار والموافقة على الشروط"); }
  $("#err").textContent = bad.length ? "أكمل: " + bad.join("، ") : "";
  return !bad.length;
}
/* the real registration: POST /api/inquiries (functions/api/inquiries) → the reference + the invoice issued by the server
   (fee from the server's plan table, no VAT in Qatar today, QAR) → «ادفع الآن» on the pay page. Field ids and the wizard stay as they are (@@ASSISTANT_EN@@ fills
   them and clicks #next). No card data and no files are sent. */
var IDEM = (function () { var a = new Uint8Array(18), s = "", i; try { (window.crypto || window.msCrypto).getRandomValues(a); } catch (e) { for (i = 0; i < 18; i++) a[i] = Math.floor(Math.random() * 256); } for (i = 0; i < a.length; i++) s += "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_".charAt(a[i] % 64); return "r" + s; })();
var FIELD_STEP = { company: 1, manager: 1, tel: 1, pob: 1, municipality: 1, address: 1, licence_no: 1, industrial_licence: 1, trn: 1, website: 1, email: 1, activity: 2, products: 2, categories: 2, officer_name: 4, officer_mobile: 4, officer_email: 4, terms: 4 };
function fv(id) { return String($("#" + id).value || "").trim(); }
/* «هل هذه منشأتك؟» on a company page → register.html?claim=<the profile's path>&n=<its name> (owner 2026-12-04 «مفيش حساب من غير دفع»):
   the form says which company is being registered and sends the reference with the request; the team verifies the claim after the
   payment, and the account opens only after payment. Shown as text only (never markup). */
var CLAIM = (function () {
  var q = {}, a = String(location.search || "").replace(/^\?/, "").split("&"), i, kv;
  for (i = 0; i < a.length; i++) { kv = a[i].split("="); try { q[decodeURIComponent(kv[0])] = decodeURIComponent(String(kv[1] || "").replace(/\+/g, " ")); } catch (e) {} }
  var ref = String(q.claim || ""), nm = String(q.n || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "").slice(0, 160);
  return /^\/[A-Za-z0-9][A-Za-z0-9\-._~\/#%]{0,198}$/.test(ref) ? { ref: ref, name: nm } : null;
})();
if (CLAIM) {
  var cb = $("#claimBox"), b1 = document.createElement("b"), s1 = document.createElement("span"), s2 = document.createElement("small");
  b1.textContent = T("أنت تسجّل شركة: ", "You are registering: ") + (CLAIM.name || CLAIM.ref);
  s1.textContent = T("حسابك يُفتح بعد الدفع فقط، بصلاحيات الباقة التي تختارها. لا يوجد دخول قبل تأكيد الدفع.", "Your account opens only after payment, with the rights of the package you choose. There is no sign-in before the payment is confirmed.");
  s2.textContent = T("يتحقق فريق المنصة من أن الملف يخص شركتك قبل ربطه بحسابك.", "The platform team checks that the profile belongs to your company before linking it to your account.");
  cb.appendChild(b1); cb.appendChild(s1); cb.appendChild(s2); cb.hidden = false;
  if (CLAIM.name && !fv("r-name")) $("#r-name").value = CLAIM.name;
}
function payload() {
  var docs = [];
  [["d-cr", "cr"], ["d-lic", "lic"], ["d-vat", "vat"], ["d-icv", "icv"], ["d-q", "quality"], ["d-logo", "logo"], ["d-prof", "prof"], ["o-stamp", "stamp"]].forEach(function (d) { var el = $("#" + d[0]); if (el && el.files && el.files.length) docs.push(d[1]); });
  return { kind: "signup", plan: plan, lang: EN ? "en" : "ar", source: "form", page: "register.html", idem: IDEM, fields: {
    company: fv("r-name"), manager: fv("r-mgr"), tel: fv("r-tel"), pob: fv("r-pob"), municipality: fv("r-emi"), address: fv("r-addr"), licence_no: fv("r-cr"), industrial_licence: fv("r-lic"),
    trn: fv("r-vat"), website: fv("r-web"), email: fv("r-mail"), activity: fv("r-act"), products: String($("#r-prod").value || ""),
    categories: $$('input[name="cat"]:checked').map(function (c) { return c.value; }), officer_name: fv("o-name"), officer_mobile: fv("o-mob"), officer_email: fv("o-mail"),
    terms: !!$("#o-terms").checked, signed: !!signed, docs: docs, claim: CLAIM ? CLAIM.ref : "", claim_name: CLAIM ? CLAIM.name : "" } };
}
function emit(detail) { try { window.dispatchEvent(new CustomEvent("mig:inquiry", { detail: detail })); } catch (e) { /* very old browsers */ } }
function half(s) { var p = String(s || "").split(" / "); return p.length > 1 ? (EN ? p.slice(1).join(" / ") : p[0]) : String(s || ""); }
function send(body) {
  return new Promise(function (res, rej) {
    if (!window.fetch) { rej({ code: "offline" }); return; }
    var done = false, tm = setTimeout(function () { if (!done) { done = true; rej({ code: "offline" }); } }, 25000);
    fetch("/api/inquiries", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body), credentials: "same-origin", cache: "no-store" }).then(function (r) {
      var ct = (r.headers.get("content-type") || "").toLowerCase();
      if (ct.indexOf("json") < 0) throw { code: "offline", status: r.status };
      return r.json().then(function (j) { return { ok: r.ok, st: r.status, j: j || {} }; });
    }).then(function (x) {
      if (done) return; done = true; clearTimeout(tm);
      if (x.ok && x.j.ref) res(x.j); else rej({ code: x.j.code || "http_" + x.st, error: x.j.error || "", field: x.j.field || "", status: x.st });
    }).catch(function (e) { if (done) return; done = true; clearTimeout(tm); rej(e && e.code ? e : { code: "offline" }); });
  });
}
function aed(v) { var s = (+v || 0).toLocaleString("en-US", { maximumFractionDigits: 2 }); return EN ? "QAR " + s : s + " ريال قطري"; }
var PLAN_EN = { profile: "Company profile only", basic: "Basic package", premium: "Premium package", partner: "Core Partner package", strategic: "Strategic Partner package" };
function finish(r) {
  var inv = r.invoice || {}, name = esc(fv("r-name")), pname = EN ? PLAN_EN[inv.plan || plan] || P()[1] : P()[1];
  $("#doneStep").innerHTML = '<div class="done-box"><span class="ic">✓</span><h2>' + T("تم استلام طلب تسجيل ", "We received the registration of ") + name + '</h2><p class="muted">' + T("رقم الطلب", "Request number") + ': <b class="num"><bdi dir="ltr">' + esc(r.ref) + '</bdi></b></p></div>'
    + (inv.no ? '<dl class="sumbox"><dt>' + T("رقم الفاتورة", "Invoice number") + '</dt><dd class="num"><bdi dir="ltr">' + esc(inv.no) + '</bdi></dd><dt>' + T("الباقة", "Plan") + '</dt><dd>' + esc(pname) + '</dd><dt>' + T("مدة التسجيل", "Registration period") + '</dt><dd>' + T("سنة واحدة", "One year") + '</dd><dt>' + T("رسوم التسجيل", "Registration fee") + '</dt><dd>' + aed(inv.net) + '</dd>' + (+inv.vat ? '<dt>' + T("ضريبة القيمة المضافة", "VAT") + '</dt><dd>' + aed(inv.vat) + '</dd>' : '') + '<dt><b>' + T("الإجمالي", "Total") + '</b></dt><dd style="font-size:1.15rem;color:var(--green)">' + aed(inv.total) + '</dd></dl>'
      + '<div style="display:flex;flex-direction:column;align-items:center;gap:10px;padding:6px 0;text-align:center"><a class="btn btn-gold" id="payNow" href="' + esc(inv.pay_url) + '" style="font-size:1.15rem;padding:14px 34px;min-height:52px">🧾 ' + T("عرض الفاتورة", "View the invoice") + ' · ' + aed(inv.total) + '</a><span class="note2">' + T("يرسل لك فريق المنصة تعليمات الدفع على بريدك مع رقم الفاتورة، ويتفعّل حسابك بعد تأكيد الدفع.", "The platform team e-mails you the payment instructions with the invoice number; your account is activated once the payment is confirmed.") + '</span></div>' : '')
    + '<p class="muted" style="text-align:center;font-size:.9rem">' + T("حسابك يُفتح بعد الدفع فقط: بعد تأكيد الفريق لوصول المبلغ يصلك بريد التفعيل، وتدخل بعدها برمز يصل على بريدك.", "Your account opens only after payment: once the team confirms the amount you receive the activation e-mail, then you sign in with a code sent to your e-mail.") + '</p>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><a class="btn btn-line" href="home.html">' + T("الرئيسية", "Home") + '</a></div>';
  go(6);
}
function unpaying() { var p = $("#paying"); if (p && p.parentNode) p.parentNode.removeChild(p); $("#next").disabled = false; }
function submit() {
  $("#next").disabled = true; $("#err").textContent = "";
  $("#regF .stp.on").insertAdjacentHTML("beforeend", '<div class="paying" id="paying" translate="no"><span class="spin"></span><b>' + T("جارٍ إرسال الطلب وإصدار الفاتورة…", "Sending your request and issuing the invoice…") + '</b></div>');
  send(payload()).then(function (r) {
    unpaying();
    emit({ ref: r.ref, kind: "signup" });
    finish(r);
  }, function (e) {
    unpaying();
    var m = e.code === "offline" ? T("تعذّر الاتصال بخادم المنصة. تحقق من الاتصال وحاول مرة أخرى؛ لم يُرسل الطلب.", "We could not reach the platform's server. Check your connection and try again; the request was not sent.")
      : e.code === "rate_limited" ? T("طلبات كثيرة خلال وقت قصير، حاول بعد قليل.", "Too many requests in a short time, please try again shortly.")
      : e.code === "db_off" ? T("خدمة التسجيل غير متاحة مؤقتاً، حاول بعد قليل.", "Registration is temporarily unavailable, please try again shortly.")
      : half(e.error) || T("تعذّر إرسال الطلب، حاول مرة أخرى.", "The request could not be sent, please try again.");
    emit({ error: m, code: e.code, kind: "signup" });
    if (e.field && FIELD_STEP[e.field] && FIELD_STEP[e.field] !== st) go(FIELD_STEP[e.field]);
    $("#err").textContent = m;
  });
}
$("#next").onclick = function () {
  if (!valid(st)) return;
  if (st < 5) { go(st + 1); return; }
  if ($("#next").disabled) return;
  submit();
};
$("#prev").onclick = function () { if (st > 1) go(st - 1); };
document.addEventListener("click", function (e) { var b = e.target.closest("[data-plan]"); if (!b) return; plan = b.dataset.plan; drawPick(); prodHint(); go(1); });
var h = (location.hash || "").slice(1);
/* the gate's line (GATE above): at the top of the page and in view, in place of the jump to the form — the page the visitor opened, that it
   is for subscribers, and the plan it needs (the plan of the link, preselected below; «… أو باقة أعلى» except the top plan) */
var GN = null;
if (GATE) {
  var gp = null; ALL.forEach(function (x) { if (x[0] === h) gp = x; });
  var gsec = String(EN && GATE.en ? GATE.en : GATE.ar).replace(/[<>&"]/g, "");
  var gpl = gp ? (EN ? PLAN_EN[gp[0]] || gp[1] : gp[1]) : "";
  $("#top").insertAdjacentHTML("afterbegin", '<div id="gateNote" class="warn2" role="status" style="background:var(--gold-soft);border:1px dashed var(--gold);border-radius:12px;padding:12px 14px;font-weight:700;line-height:1.9;scroll-margin-top:90px">🔒 ' +
    (EN ? (GATE.page ? 'The page you opened, «<span>' + gsec + '</span>», is' : '«<span>' + gsec + '</span>» is') + ' for subscribers only' + (gpl ? ': it needs the <b>' + gpl + '</b>' + (h !== "strategic" ? ' or a higher one' : '') : '') + '. Register your company and choose your plan below.'
        : (GATE.page ? 'الصفحة التي فتحتها «<span>' + gsec + '</span>»' : '«<span>' + gsec + '</span>»') + ' متاحة للمشتركين فقط' + (gpl ? '، وتحتاج <b>' + gpl + '</b>' + (h !== "strategic" ? ' أو باقة أعلى' : '') : '') + '. سجّل منشأتك واختر باقتك أدناه.') +
    ' <a href="#form" style="color:var(--green);text-decoration:underline">' + (EN ? 'To the registration form ↓' : 'إلى استمارة التسجيل ↓') + '</a></div>');
  GN = $("#gateNote");
}
function land(t) { t = GN || t; if (t) t.scrollIntoView({ block: "start" }); }
if (LIM.hasOwnProperty(h)) { plan = h; drawPick(); prodHint(); setTimeout(function () { land($("#form")); }, 200); }
else if (h === "form") setTimeout(function () { land($("#form")); }, 200);
go(1); window.scrollTo(0, 0); if (h || GN) setTimeout(function () { land(document.getElementById(h === "plans" ? "plans" : "form")); }, 250);
''')
HEROS['register'] = ('hero-poster.jpg', 'التسجيل', 'سجّل منشأتك في منصة صنع في قطر', 'اختر باقتك، واملأ استمارة التسجيل، وارفع المستندات، وتصلك الفاتورة وتعليمات الدفع على بريدك، ويتفعّل حسابك بعد تأكيد الدفع.', '<a class="btn btn-gold" href="#form">ابدأ التسجيل</a><a class="btn" style="background:rgba(255,255,255,.14);color:#fff" href="#plans">الباقات</a>')
