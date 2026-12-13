/* Package-based feature access. The plan is the signed-in member's plan as the server returned it (functions/_lib/auth.js: GET /api/me,
   kept by data/mig-api.js in localStorage "mig-me" next to the session token "mig-tok"); everybody else is a "visitor".
   Nothing in the browser can grant a plan: MIGPLAN.set() is kept for old callers and does nothing; a paid invoice activates the plan on
   the server (activatePlan), and data/mig-api.js then calls MIGPLAN.update() with the member the server returned. */
(function () {
  var PL = {
    visitor:  { lv: 0, n: "زائر", en: "Visitor", products: 0, markets: [] },
    profile:  { lv: 1, n: "تسجيل بيانات الشركة فقط", en: "Company data only", products: 0, markets: [] },
    basic:    { lv: 2, n: "الباقة الأساسية", en: "Basic", products: 20, markets: ["local", "gulf", "arab"] },
    premium:  { lv: 3, n: "الباقة المميزة", en: "Premium", products: 80, markets: ["local", "gulf", "arab", "africa", "asia", "europe"] },
    partner:  { lv: 4, n: "باقة الشريك الأساسي", en: "Core Partner", products: 200, markets: ["local", "gulf", "arab", "africa", "asia", "europe", "world"] },
    strategic:{ lv: 5, n: "باقة الشريك الاستراتيجي", en: "Strategic Partner", products: Infinity, markets: ["local", "gulf", "arab", "africa", "asia", "europe", "world"] }
  };
  var FEAT = { tenders: 2, rfq: 2, products: 2, awards: 2, winners: 2, projects: 2, procurement: 2, leads: 2, radar: 4, intl: 3, export: 4 };
  /* the member the server returned last (only while a session token exists); a plan whose period ended is a visitor's */
  function fromCache() {
    try {
      if (!localStorage.getItem("mig-tok")) return "visitor";
      var c = JSON.parse(localStorage.getItem("mig-me") || "null"), m = c && c.member;
      if (!m || !PL[m.plan]) return "visitor";
      if (m.plan !== "visitor" && m.plan_until && Date.parse(m.plan_until) < new Date().getTime()) return "visitor";
      return m.plan;
    } catch (e) { return "visitor"; }
  }
  try { localStorage.removeItem("mig-plan"); } catch (e) {} // the old browser-only plan of the prototype grants nothing any more
  var key = fromCache(), used = false;
  window.MIGPLAN = {
    PL: PL, key: key, plan: PL[key],
    set: function () {},
    can: function (f) { used = true; return PL[MIGPLAN.key].lv >= (FEAT[f] || 0); },
    market: function (m) { used = true; return PL[MIGPLAN.key].markets.indexOf(m) > -1; },
    name: function (k) { var p = PL[k || MIGPLAN.key] || PL.visitor; return window.MIGLANG === "en" ? p.en : p.n; },
    /* data/mig-api.js: the plan the server confirmed. A page that already decided by the old plan is reloaded once so it decides again */
    update: function (k, member) {
      k = PL[k] ? k : "visitor";
      if (k !== "visitor" && member && member.plan_until && Date.parse(member.plan_until) < new Date().getTime()) k = "visitor";
      var was = MIGPLAN.key; MIGPLAN.key = k; MIGPLAN.plan = PL[k];
      if (was === k) return;
      try { window.dispatchEvent(new CustomEvent("mig:plan", { detail: { plan: k, was: was } })); } catch (e) {}
      var again = false; try { again = sessionStorage.getItem("mig-plan-rl") === k; sessionStorage.setItem("mig-plan-rl", k); } catch (e) { again = true; }
      if (used && !again) location.reload();
    },
    needName: function (f) { var lv = FEAT[f] || 0; return lv >= 4 ? "باقة الشريك الأساسي أو الشريك الاستراتيجي" : lv >= 3 ? "الباقة المميزة فأعلى" : "إحدى الباقات المدفوعة"; },
    lockHTML: function (f, title) {
      used = true;
      return '<div class="lockbox"><div class="lk-ic">🔒</div><h2>' + (title || "هذا القسم متاح للأعضاء") + '</h2><p>متاح لمشتركي <b>' + MIGPLAN.needName(f) + '</b>. باقتك الحالية: <b>' + MIGPLAN.plan.n + '</b>.</p><div class="lk-acts"><a class="btn btn-gold" href="register.html#' + ((FEAT[f] || 0) >= 4 ? "partner" : "premium") + '">ترقية الباقة</a><a class="btn btn-line" href="register.html#plans">قارن الباقات</a></div></div>';
    }
  };
  /* ---------- whole-page gate (site.py PAGE_GATES): the subscriber-only sections ----------
     visitor (not signed in) -> the plans page; signed in but not activated yet -> «حسابك قيد التفعيل»; a plan that ended -> renew;
     a plan below the section -> upgrade. Never inside @@ASSISTANT_EN@@'s shared screen (her guided tour shows these pages to the visitor). */
  var EN = function () { return window.MIGLANG === "en" || (document.documentElement.getAttribute("lang") === "en"); };
  var TT = function (ar, en) { return EN() ? en : ar; };
  function inCall() { try { return window.top !== window && window.parent.__maryamCall === 1; } catch (e) { return false; } }
  function cachedMember() { try { if (!localStorage.getItem("mig-tok")) return null; var c = JSON.parse(localStorage.getItem("mig-me") || "null"); return (c && c.member) || null; } catch (e) { return null; } }
  var ANCHOR = { 2: "basic", 3: "premium", 4: "partner", 5: "strategic" };
  var CLOSABLE = false;
  function gateBox(icon, title, text, acts) {
    var o = document.createElement("div"); o.className = "mig-gate"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("translate", "no");
    o.setAttribute("dir", EN() ? "ltr" : "rtl");
    var h = '<div class="mg-card"><div class="lk-ic">' + icon + '</div><h2>' + title + '</h2><p>' + text + '</p><div class="lk-acts">';
    for (var i = 0; i < acts.length; i++) h += '<a class="btn ' + acts[i][2] + '" href="' + acts[i][0] + '">' + acts[i][1] + '</a>';
    o.innerHTML = h + (CLOSABLE ? '<button type="button" class="btn btn-line" data-mg-x="1">' + TT("إغلاق", "Close") + '</button>' : '') + '</div></div>';
    if (CLOSABLE) o.addEventListener("click", function (e) { if (e.target === o || (e.target.getAttribute && e.target.getAttribute("data-mg-x"))) { o.parentNode.removeChild(o); document.documentElement.classList.remove("mig-gated"); } });
    var put = function () { document.body.appendChild(o); document.documentElement.classList.add("mig-gated"); };
    if (document.body) put(); else document.addEventListener("DOMContentLoaded", put);
  }
  window.MIGPLAN.gate = function (f, ar, en, nav) {
    if ((inCall() && nav !== "go") || MIGPLAN.can(f)) return true;
    var m = cachedMember(), lv = FEAT[f] || 0, sec = TT(ar, en || ar), home = ["home.html", "🏠 " + TT("الرئيسية", "Home"), "btn-line"];
    /* a visitor: the registration page with the plan that includes the section preselected (owner 2026-11-28) */
    if (!m) { try { sessionStorage.setItem("mig-gate", ar); sessionStorage.setItem("mig-gate-en", JSON.stringify({ ar: ar, en: en || "", page: nav !== "go" })); } catch (e) {} location[nav === "go" ? "assign" : "replace"]("register.html#" + (ANCHOR[lv] || "plans")); return false; }
    if (!PL[m.plan] || m.plan === "visitor") {
      gateBox("⏳", TT("حسابك قيد التفعيل", "Your account is being activated"),
        TT("استلمنا طلب تسجيل شركتك. يُفعَّل حسابك بعد أن يتأكد فريق المنصة من وصول التحويل البنكي، وبعدها يفتح لك قسم «" + sec + "» حسب باقتك. إذا لم ترفع إيصال التحويل بعد، ارفعه من رابط الفاتورة في بريدك.",
           "We received your company's registration. Your account is activated once the platform's team confirms the bank transfer has arrived; then «" + sec + "» opens for you according to your plan. If you have not uploaded the transfer receipt yet, upload it from the invoice link in your e-mail."),
        [["dashboard.html", "🔑 " + TT("حسابي", "My account"), "btn-green"], home]);
      return false;
    }
    if (m.plan_until && Date.parse(m.plan_until) < new Date().getTime()) {
      gateBox("🔁", TT("انتهى اشتراكك", "Your subscription has ended"), TT("جدّد اشتراكك ليفتح لك قسم «" + sec + "» مرة أخرى.", "Renew your subscription to open «" + sec + "» again."),
        [["register.html#plans", "🔁 " + TT("تجديد الاشتراك", "Renew"), "btn-gold"], home]);
      return false;
    }
    gateBox("🔒", TT("هذا القسم غير متاح في باقتك", "This section is not in your plan"),
      TT("قسم «" + sec + "» متاح لمشتركي " + MIGPLAN.needName(f) + ". باقتك الحالية: " + MIGPLAN.plan.n + ".", "«" + sec + "» is for subscribers of the " + (lv >= 4 ? "Core Partner or Strategic Partner plan" : lv >= 3 ? "Premium plan or above" : "paid plans") + ". Your current plan: " + MIGPLAN.plan.en + "."),
      [["register.html#" + (ANCHOR[lv] || "plans"), "⬆️ " + TT("ترقية الباقة", "Upgrade"), "btn-gold"], ["register.html#plans", TT("قارن الباقات", "Compare plans"), "btn-line"], home]);
    return false;
  };
  /* the click on a members-only item (data/opps.js MIGOPP.go): the same answers as the page gate, the visitor's registration page opens
     as a new history entry (Back returns to the list); also inside @@ASSISTANT_EN@@'s shared screen, where the list shows the teaser only */
  window.MIGPLAN.ask = function (f, ar, en) { CLOSABLE = true; try { return MIGPLAN.gate(f, ar, en, "go"); } finally { CLOSABLE = false; } };
  var css = '.mig-gate{position:fixed;inset:0;z-index:60;background:rgba(15,23,42,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}.mig-gate .mg-card{background:var(--surface,#fff);color:var(--fg,#0F172A);border-radius:20px;max-width:520px;width:100%;padding:28px 22px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;box-shadow:0 30px 60px -20px rgba(0,0,0,.45)}.mig-gate h2{font-size:1.3rem;font-weight:800;margin:0}.mig-gate p{color:var(--muted,#475569);line-height:1.8;margin:0}html.mig-gated body{overflow:hidden}' + '.lockbox{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:34px 20px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;margin:20px auto;max-width:640px}.lockbox .lk-ic{width:70px;height:70px;border-radius:50%;background:var(--gold-soft);display:grid;place-items:center;font-size:2rem}.lockbox h2{font-size:1.25rem;font-weight:800}.lockbox p{color:var(--muted)}.lk-acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}.lk-blur{position:relative}.lk-blur>.lk-inner{filter:blur(6px);pointer-events:none;user-select:none;opacity:.6}.lk-blur>.lockbox{position:absolute;inset:0;margin:auto;height:fit-content;z-index:5;box-shadow:0 20px 40px -20px rgba(0,0,0,.4)}';
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
