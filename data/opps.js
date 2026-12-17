/* «للأعضاء فقط» — the members-only opportunities (owner decision 2026-11-28). Tenders, RFQs, project news, procurement news and
   contract awards: a visitor sees the lists with the teaser of each item (title, sector, municipality / country, dates, status); a click
   on an item opens the registration page with the plan that includes it. The public data files hold ONLY that teaser
   (tools/opps_split.mjs at build time); the details are served by /api/opps (functions/_lib/opps.js) to a signed-in member whose
   plan includes them, and kept in his own browser (localStorage "mig-opps", removed at sign-out / when the plan no longer
   includes them).
   Load order: after data/plan.js and data/mig-api.js, before every data file: each data file calls MIGOPP.merge(<kind>) right after
   its list, so every page script finds the member's details in the usual places and works as before.
     MIGOPP.ok(f)            the member's plan includes feature f (data/plan.js FEAT: tenders, rfq, awards, projects, procurement)
     MIGOPP.full(f)          … and his details are in this page (false for a visitor, or while the first copy is being fetched)
     MIGOPP.go(f, ar, en)    the click on a locked item: registration with the plan preselected (signed-in: upgrade / activation box)
     MIGOPP.href(f)          that registration link
     MIGOPP.box(f)           the «التفاصيل للأعضاء» box (HTML) for a detail view without its details
   ES5. Every visible string is Arabic + English. Nothing here ever shows a locked value it was not given by the server. */
(function () {
  if (window.MIGOPP) return;
  var W = window, KEY = "mig-opps";
  var EN = function () { return W.MIGLANG === "en"; };
  var T = function (ar, en) { return EN() ? en : ar; };
  var LV = { tenders: 2, rfq: 2, awards: 2, projects: 2, procurement: 2 };
  var KF = { tend: "tenders", rt: "tenders", ri: "tenders", rfq: "rfq", aw: "awards", pr: "projects", nw: "procurement" };
  function tok() { try { return localStorage.getItem("mig-tok") || ""; } catch (e) { return ""; } }
  function can(f) { return !!(W.MIGPLAN && MIGPLAN.can && MIGPLAN.can(f || "tenders")); }
  function planKey() { return (W.MIGPLAN && MIGPLAN.key) || "visitor"; }
  var cache = null, merged = {}, used = false;
  try {
    if (tok() && can("tenders")) {
      cache = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!cache || !cache.d || cache.plan !== planKey()) cache = null;
    } else localStorage.removeItem(KEY);
  } catch (e) { cache = null; }
  function titleOf(k, x) { return String((k === "tend" ? x[3] : k === "rfq" ? x[2] : k === "pr" ? x[1] : x.title_ar) || "").slice(0, 24); }
  function idOf(k, x) { return String(k === "tend" || k === "rfq" || k === "pr" ? x[0] : k === "aw" || k === "nw" ? x.date + "|" + String(x.title_ar || "").slice(0, 40) : (x.ref || x.title_ar)); }
  /* the same keys as tools/opps_split.mjs: the id, "~2", "~3" … for a repeat, in file order */
  function apply(k, list) {
    var d = cache && cache.d && cache.d[k]; if (!d || !list) return 0;
    var seen = {}, n = 0;
    for (var i = 0; i < list.length; i++) {
      var x = list[i]; if (x == null) continue;
      if (k === "nw" && !x.locked) continue;
      var id = idOf(k, x); seen[id] = (seen[id] || 0) + 1;
      var p = d[seen[id] > 1 ? id + "~" + seen[id] : id];
      if (!p || p._t !== titleOf(k, x)) continue;
      for (var f in p) if (f.charAt(0) !== "_" && Object.prototype.hasOwnProperty.call(p, f)) x[f] = p[f];
      if (k === "nw") delete x.locked;
      n++;
    }
    if (n) merged[KF[k]] = true;
    return n;
  }
  function merge(what) {
    used = true;
    if (!cache) return;
    try {
      if (what === "tend") apply("tend", W.MIGTEND);
      else if (what === "rfq") apply("rfq", W.MIGRFQ);
      else if (what === "pr") apply("pr", W.MIG && MIG.PROJECTS_REAL);
      else if (what === "real" && W.REAL) { apply("rt", REAL.tenders); apply("ri", REAL.tenders_intl); apply("aw", REAL.awards); apply("nw", REAL.news); }
    } catch (e) {}
  }
  var ANCHOR = { 2: "basic", 3: "premium", 4: "partner", 5: "strategic" };
  function href(f) { return "register.html#" + (ANCHOR[LV[f] || 2] || "plans"); }
  function go(f, ar, en) {
    if (can(f)) return true;
    if (W.MIGPLAN && MIGPLAN.ask) return MIGPLAN.ask(f, ar || T("التفاصيل للأعضاء", "Details for members"), en);
    try { sessionStorage.setItem("mig-gate", ar || ""); } catch (e) {}
    location.href = href(f); return false;
  }
  function box(f) {
    return '<div class="mig-mbox" translate="no" dir="' + (EN() ? "ltr" : "rtl") + '"><b>🔒 ' + T("التفاصيل للأعضاء — سجّل الآن", "Details are for members — register") + '</b><span>' +
      T("الجهة الطارحة والمستندات والقيمة وبيانات التواصل متاحة لأعضاء المنصة المشتركين في الباقة الأساسية فأعلى.", "The issuing entity, documents, value and contacts are available to the platform's members on the Basic plan or above.") +
      '</span><a class="btn btn-gold btn-sm" href="' + href(f) + '">' + T("سجّل الآن ←", "Register now →") + '</a></div>';
  }
  W.MIGOPP = {
    V: "", merge: merge, ok: can, href: href, go: go, box: box,
    full: function (f) { return !!merged[f || "tenders"]; },
    member: function () { return !!tok() && can("tenders"); }
  };
  var css = ".mig-mbox{display:flex;flex-direction:column;gap:8px;align-items:flex-start;background:#FFF8E6;border:1px solid #F1D48A;border-radius:12px;padding:12px 14px;font-size:.9rem;line-height:1.8;color:#5C4400}.mig-mbox b{font-weight:800}.mig-lk{display:inline-flex;align-items:center;gap:4px;font-size:.76rem;font-weight:800;color:#8A6100;background:#FFF4D6;border-radius:99px;padding:1px 9px;white-space:nowrap}";
  try { var st = document.createElement("style"); st.textContent = css; (document.head || document.documentElement).appendChild(st); } catch (e) {}
  /* the member's copy: fetched when there is none, or after a deploy (MIGOPP.V, set by the build below this code). The first copy
     reloads the page once so it shows the details; a newer copy is used from the next page on. */
  function fetchFull() {
    var t = tok(); if (!t || !can("tenders") || !W.XMLHttpRequest) return;
    if (cache && cache.v === W.MIGOPP.V && cache.plan === planKey()) return;
    var x = new XMLHttpRequest(), first = !cache;
    x.open("GET", "/api/opps?v=" + encodeURIComponent(W.MIGOPP.V || "0"), true);
    x.setRequestHeader("Authorization", "Bearer " + t);
    x.timeout = 20000;
    x.onload = function () {
      var j = null; try { j = JSON.parse(x.responseText); } catch (e) {}
      if (x.status === 200 && j && j.d) {
        var c = { v: j.v, plan: planKey(), at: new Date().getTime(), d: j.d };
        try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { return; }
        var again = false; try { again = sessionStorage.getItem("mig-opps-rl") === j.v + planKey(); sessionStorage.setItem("mig-opps-rl", j.v + planKey()); } catch (e) { again = true; }
        if (first && used && !again) location.reload();
      } else if (x.status === 401 || x.status === 403) { try { localStorage.removeItem(KEY); } catch (e) {} }
    };
    x.send();
  }
  setTimeout(fetchFull, 0);
  /* a plan the server changed (data/mig-api.js → MIGPLAN.update): data/plan.js reloads the page; the copy follows the new plan */
  try { W.addEventListener("mig:plan", function () { try { localStorage.removeItem(KEY); } catch (e) {} }); } catch (e) {}
})();
