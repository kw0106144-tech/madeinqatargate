# «طلب مناقصة محددة» (owner 2026-12-04: «زر علي كل المنصات اسمو طلب مناقصه محدده بحيث لو العميل داس يجي في الداش بورد اشعار بطلبو ويكون فورم كامل
# علي المنصه»). tender-request.html: the full form. It is sent as a contact request (POST /api/inquiries, kind contact) whose subject starts with
# «طلب مناقصة محددة», so it reaches the team's inbox and the sender's confirmation like every contact request, and the operator's Tender Desk
# (tenders.elhousenigroup.com, through functions/api/rfqhub.js → functions/_lib/tenderhub.js) lists it with a notification. ES5.
HEROS['tender-request'] = ('m3.jpg', 'طلب مناقصة محددة', 'طلب مناقصة محددة', 'قولنا المناقصة اللي بتدوّر عليها، وفريق المنصة هيلاقيها ويبعتلك تفاصيلها وكراستها.')
PAGES['tender-request'] = ('طلب مناقصة محددة – صنع في قطر', 'rfq', COMMON_CSS + '''
.treq { max-width: 860px; margin: 0 auto; background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 22px; }
.treq h3 { margin: 18px 0 10px; color: var(--green); font-size: 1.05rem; }
.treq .g2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.treq .f { display: flex; flex-direction: column; gap: 5px; }
.treq .f.w { grid-column: 1 / -1; }
.treq label { font-weight: 700; font-size: .88rem; }
.treq label i { color: #b42318; font-style: normal; }
.treq input, .treq textarea { font: inherit; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); color: var(--fg); }
.treq textarea { min-height: 130px; }
.treq .note { color: var(--muted); font-size: .88rem; }
.treq .msg { margin-top: 12px; padding: 12px; border-radius: 10px; }
.treq .msg.ok { background: var(--green-soft); color: var(--green); font-weight: 700; }
.treq .msg.bad { background: #fde8e8; color: #b42318; }
@media (max-width: 640px) { .treq .g2 { grid-template-columns: 1fr; } }
''', '''%HERO%
<section class="sec"><div class="wrap"><form class="treq" id="treqForm" novalidate translate="no">
<p class="note" data-t="intro"></p>
<h3 data-t="s1"></h3><div class="g2">
<div class="f"><label><span data-t="name"></span> <i>*</i></label><input name="name" maxlength="120" required autocomplete="name"></div>
<div class="f"><label data-t="company"></label><input name="company" maxlength="160" autocomplete="organization"></div>
<div class="f"><label><span data-t="email"></span> <i>*</i></label><input name="email" type="email" maxlength="254" required dir="ltr" autocomplete="email"></div>
<div class="f"><label><span data-t="phone"></span> <i>*</i></label><input name="phone" type="tel" maxlength="24" required dir="ltr" autocomplete="tel"></div>
</div>
<h3 data-t="s2"></h3><div class="g2">
<div class="f w"><label><span data-t="title"></span> <i>*</i></label><input name="title" maxlength="160" required></div>
<div class="f"><label><span data-t="sector"></span> <i>*</i></label><input name="sector" maxlength="100" required></div>
<div class="f"><label data-t="region"></label><input name="region" maxlength="100"></div>
<div class="f"><label data-t="entity"></label><input name="entity" maxlength="160"></div>
<div class="f"><label data-t="ref"></label><input name="ref" maxlength="80" dir="ltr"></div>
<div class="f"><label data-t="value"></label><input name="value" maxlength="80"></div>
<div class="f"><label data-t="deadline"></label><input name="deadline" type="date"></div>
<div class="f w"><label data-t="keywords"></label><input name="keywords" maxlength="200"></div>
<div class="f w"><label><span data-t="details"></span> <i>*</i></label><textarea name="details" maxlength="3500" required></textarea></div>
</div>
<input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
<p style="margin-top:16px"><button class="btn btn-gold" type="submit" id="treqGo" data-t="send"></button></p>
<div class="msg" id="treqMsg" hidden></div>
</form></div></section>''', '''
var EN = window.MIGLANG === "en" || /[?&]lang=en/.test(location.search) || document.documentElement.lang === "en";
function T(a, e) { return EN ? e : a; }
var L = {
  intro: T("عايز مناقصة معيّنة ومش لاقيها على المنصة؟ اكتب لنا تفاصيلها، وفريق المنصة هيدوّر عليها ويبعتلك تفاصيلها وكراستها أول ما تتوفر.", "Looking for a specific tender you cannot find on the platform? Tell us about it; the platform team will look for it and send you its details and documents as soon as they are available."),
  s1: T("1. بياناتك", "1. Your details"), s2: T("2. المناقصة المطلوبة", "2. The tender you need"),
  name: T("الاسم", "Name"), company: T("الشركة / الجهة", "Company"), email: T("البريد الإلكتروني", "E-mail"), phone: T("الهاتف / واتساب", "Phone / WhatsApp"),
  title: T("اسم المناقصة أو موضوعها", "Tender name or subject"), sector: T("القطاع", "Sector"), region: T("المنطقة / المدينة", "Region / city"),
  entity: T("الجهة الطارحة (لو معروفة)", "Issuing entity (if known)"), ref: T("رقم المناقصة (لو معروف)", "Tender number (if known)"),
  value: T("القيمة التقديرية", "Estimated value"), deadline: T("آخر موعد يناسبك", "Latest date that suits you"), keywords: T("كلمات بحث إضافية", "Extra search words"),
  details: T("تفاصيل اللي محتاجه", "What you need, in detail"), send: T("إرسال الطلب", "Send the request")
};
$$("#treqForm [data-t]").forEach(function (el) { el.textContent = L[el.getAttribute("data-t")] || ""; });
var F = $("#treqForm"), E = F.elements, M = $("#treqMsg"), q = /[?&]q=([^&]+)/.exec(location.search);
if (q) try { E["title"].value = decodeURIComponent(q[1].replace(/\\+/g, " ")).slice(0, 160); } catch (e) {}
function say(t, ok) { M.textContent = t; M.className = "msg " + (ok ? "ok" : "bad"); M.hidden = false; }
F.addEventListener("submit", function (e) {
  e.preventDefault();
  if (E["website"].value) return;
  var v = function (n) { return (E[n].value || "").replace(/^\\s+|\\s+$/g, ""); };
  var need = ["name", "email", "phone", "title", "sector", "details"];
  for (var i = 0; i < need.length; i++) if (!v(need[i])) { say(T("من فضلك اكتب: ", "Please fill in: ") + L[need[i]], false); E[need[i]].focus(); return; }
  if (v("details").length < 20) { say(T("اكتب تفاصيل أكتر شوية (20 حرف على الأقل).", "Please write a few more details (at least 20 characters)."), false); E["details"].focus(); return; }
  var lines = [[L.sector, v("sector")], [L.region, v("region")], [L.entity, v("entity")], [L.ref, v("ref")], [L.value, v("value")], [L.deadline, v("deadline")], [L.keywords, v("keywords")]];
  var msg = "";
  for (var j = 0; j < lines.length; j++) if (lines[j][1]) msg += lines[j][0] + ": " + lines[j][1] + "\\n";
  msg += "\\n" + v("details");
  var body = { kind: "contact", lang: EN ? "en" : "ar", page: location.pathname, source: "tender-request", idem: String(Date.now()) + Math.random().toString(36).slice(2, 8),
    fields: { name: v("name"), company: v("company"), email: v("email"), phone: v("phone"), subject: ("طلب مناقصة محددة: " + v("title")).slice(0, 200), message: msg.slice(0, 5000) } };
  var b = $("#treqGo"); b.disabled = true;
  fetch("/api/inquiries", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) })
    .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
    .then(function (x) {
      b.disabled = false;
      if (x.s === 201 && x.j && x.j.ref) { F.reset(); say(T("تم استلام طلبك ✔ رقم الطلب: ", "Your request was received ✔ Request number: ") + x.j.ref + T(" — فريق المنصة هيتواصل معاك.", " — the platform team will contact you."), true); }
      else say((x.j && x.j.error) || T("تعذّر الإرسال، حاول تاني.", "Could not send; please try again."), false);
    })["catch"](function () { b.disabled = false; say(T("تعذّر الإرسال، تأكد من الإنترنت وحاول تاني.", "Could not send; check your connection and try again."), false); });
});
''')
