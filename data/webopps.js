/* «فرص جديدة أضيفت للمنصة» — the opportunities @@ASSISTANT_EN@@ / @@ADVISOR_EN@@ found outside the platform and published on it automatically (owner
   decision 2026-11-28; functions/_lib/webopps.js). Shown on top of the lists of tenders.html, rfqs.html and projects.html, and of
   news.html, in the box <div id="migWeb" data-kind="tenders|rfqs|projects|news|rfqs,buyers" hidden> (owner 2026-11-28: buyers and news
   from an official source are published too; rfqs.html shows the buyers in the same box, each card with its label). Members only like every opportunity: everybody sees the teaser (title,
   place, sector, closing date) from GET /api/opps/web; a signed-in member whose plan includes the opportunities also gets the issuing
   site, the summary and the official link from GET /api/opps?k=web. A visitor's click opens the registration (MIGOPP.go).
   ES5; every visible string Arabic + English (T); the box is translate="no". Nothing here shows a value the server did not send. */
(function () {
  var W = window, D = document;
  function start() {
    var box = D.getElementById("migWeb"); if (!box || !W.XMLHttpRequest) return;
    var kind = box.getAttribute("data-kind") || "tenders", first = kind.split(",")[0], FEAT = first === "rfqs" ? "rfq" : first === "projects" ? "projects" : "tenders";
    var items = [], det = {};
    function EN() { return W.MIGLANG === "en"; }
    function T(ar, en) { return EN() ? en : ar; }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
    function tok() { try { return localStorage.getItem("mig-tok") || ""; } catch (e) { return ""; } }
    function today() { return W.MIGTODAY ? MIGTODAY() : new Date(Date.now() + 108e5).toISOString().slice(0, 10); }
    function days(d) { return Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(today() + "T00:00:00Z")) / 864e5); }
    function get(url, auth, cb) {
      var x = new XMLHttpRequest();
      x.open("GET", url, true);
      if (auth) x.setRequestHeader("Authorization", "Bearer " + auth);
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        var j = null; if (x.status === 200) { try { j = JSON.parse(x.responseText); } catch (e) { j = null; } }
        cb(j);
      };
      try { x.send(); } catch (e) { cb(null); }
    }
    /* the place of an item; one found abroad (the server's intl, functions/_lib/webopps.js isIntl) reads «دولية · <place>»
       (owner 2026-12-13 «بدل محلية اكتب دولية») */
    function where(x) { return x.intl ? T("دولية", "International") + (x.place ? " · " + esc(x.place) : "") : esc(x.place); }
    function card(x) {
      if (x.kind === "buyers") return buyer(x);
      var d = det[x.id], n = /^\d{4}-\d{2}-\d{2}$/.test(x.deadline || "") ? days(x.deadline) : null;
      var when = n === null ? "" : n < 0 ? T("انتهى الموعد", "Closed") : n === 0 ? T("يغلق اليوم", "Closes today") : T("⏳ يغلق بعد " + n + " يوم", "⏳ Closes in " + n + " days");
      var meta = (x.kind === "news" ? '<span>📰 ' + T("خبر", "News") + '</span>' + (/^\d{4}-\d{2}-\d{2}$/.test(x.date || "") ? '<span>📅 ' + esc(x.date) + '</span>' : '') : '') +
        (x.place || x.intl ? '<span>📍 ' + where(x) + '</span>' : '') + (x.sector ? '<span>' + esc(x.sector) + '</span>' : '') + (when ? '<span>' + when + '</span>' : '');
      /* a tender's source (its site, its notice link) never shows to customers; an RFQ keeps its link (owner 2026-12-17, functions/_lib/hide-source.js) */
      var hid = /^tenders?$/.test(x.kind || "");
      var more = d
        ? '<div class="mw-d">' + (d.entity && !hid ? '<span>' + T("المصدر: ", "Source: ") + '<b>' + esc(d.entity) + '</b></span>' : '') + (d.about ? '<p>' + esc(d.about) + '</p>' : '') +
          (!hid && /^https:\/\//.test(d.url || "") ? '<a href="' + esc(d.url) + '" target="_blank" rel="noopener nofollow">' + (x.kind === "news" ? T("الخبر من مصدره الرسمي ↗", "The news at its official source ↗") : T("الإعلان الرسمي ↗", "Official notice ↗")) + '</a>' : '') + '</div>'
        : '<span class="mig-lk">🔒 ' + T("التفاصيل للأعضاء", "Details for members") + '</span>';
      return '<div class="mw-c" data-id="' + esc(x.id) + '"' + (d ? '' : ' role="button" tabindex="0"') + '><b>' + esc(x.title) + '</b><div class="mw-m">' + meta + '</div>' + more + '</div>';
    }
    /* a buyer: the visitor sees what kind of company it is (sector, place); its name, site and summary are a member's details */
    function buyer(x) {
      var d = det[x.id];
      var meta = '<span>🏢 ' + T("مشترٍ محتمل", "Potential buyer") + '</span>' + (x.place || x.intl ? '<span>📍 ' + where(x) + '</span>' : '') + (x.sector ? '<span>' + esc(x.sector) + '</span>' : '');
      var more = d
        ? '<div class="mw-d">' + (d.about ? '<p>' + esc(d.about) + '</p>' : '') +
          (/^https:\/\//.test(d.url || "") ? '<a href="' + esc(d.url) + '" target="_blank" rel="noopener nofollow">' + T("الموقع الرسمي ↗", "Official website ↗") + '</a>' : '') + '</div>'
        : '<span class="mig-lk">🔒 ' + T("اسم الشركة وتفاصيلها للأعضاء", "The company's name and details are for members") + '</span>';
      return '<div class="mw-c" data-id="' + esc(x.id) + '"' + (d ? '' : ' role="button" tabindex="0"') + '><b>' + (d && d.entity ? esc(d.entity) : T("مشتري", "A buyer")) + '</b><div class="mw-m">' + meta + '</div>' + more + '</div>';
    }
    function render() {
      var list = items.filter(function (x) { return !(x.deadline && days(x.deadline) < 0); });
      if (!list.length) { box.hidden = true; return; }
      box.innerHTML = '<div class="mw-h"><b>🌐 ' + T("فرص جديدة أضيفت للمنصة", "New opportunities added to the platform") + '</b><small>' +
        T("أضافها مساعدو المنصة من مصادرها الرسمية", "Added by the platform's assistants from their official sources") + '</small></div><div class="mw-l">' + list.slice(0, 30).map(card).join("") + '</div>';
      box.hidden = false;
    }
    box.addEventListener("click", function (e) {
      var c = e.target.closest ? e.target.closest(".mw-c") : null; if (!c || det[c.getAttribute("data-id")]) return;
      if (e.target.tagName === "A") return;
      if (W.MIGOPP && MIGOPP.go) MIGOPP.go(FEAT, T("تفاصيل الفرصة", "Opportunity details")); else location.href = "register.html#basic";
    });
    var st = D.createElement("style");
    st.textContent = "#migWeb{margin:0 0 14px}#migWeb .mw-h{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:baseline;margin:0 0 8px}#migWeb .mw-h small{color:#667}" +
      "#migWeb .mw-l{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}#migWeb .mw-c{border:1px solid #E3E6EA;border-radius:12px;padding:10px 12px;background:#fff;cursor:pointer;line-height:1.7}" +
      "#migWeb .mw-m{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:.84rem;color:#556;margin:4px 0}#migWeb .mw-d{font-size:.86rem}#migWeb .mw-d p{margin:4px 0}#migWeb .mw-d a{font-weight:700}";
    (D.head || D.documentElement).appendChild(st);
    get("/api/opps/web?k=" + encodeURIComponent(kind), "", function (j) {
      if (!j || !j.items || !j.items.length) return;
      items = j.items; render();
      var t = tok();
      if (t && W.MIGOPP && MIGOPP.member && MIGOPP.member()) get("/api/opps?k=web&t=" + Math.floor(Date.now() / 3e5), t, function (m) {
        if (m && m.d && m.d.web) { det = m.d.web; render(); }
      });
    });
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
