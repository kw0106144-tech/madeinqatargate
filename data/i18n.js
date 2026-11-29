/* Language engine: Arabic (default, RTL) ⇄ English (LTR). Load FIRST on every page.
   English: ?lang=en or the language button (remembered). Translates every text node and attribute — including content
   rendered later — from window.I18N_EN (data/i18n-en.js, Arabic→English, numbers as {n}). */
(function () {
  var q = /[?&]lang=(en|ar)\b/.exec(location.search), L = "ar";
  try { if (q) localStorage.setItem("mig-lang", q[1]); L = localStorage.getItem("mig-lang") || "ar"; } catch (e) { if (q) L = q[1]; }
  window.MIGLANG = L;
  window.MIGSETLANG = function (l) { try { localStorage.setItem("mig-lang", l); } catch (e) {} var u = location.href.replace(/([?&])lang=(en|ar)&?/, "$1").replace(/[?&]$/, ""); location.href = u; };
  if (L !== "en") return;
  if (!window.I18N_EN && document.readyState === "loading") document.write('<script src="data/i18n-en.js' + (window.I18N_V || "") + '"><\/script>');
  document.documentElement.lang = "en"; document.documentElement.dir = "ltr";
  /* dates & numbers in English */
  var DTF = Intl.DateTimeFormat;
  Intl.DateTimeFormat = function (loc, o) { if (typeof loc === "string" && /^ar/.test(loc)) loc = /islamic/.test(loc) ? "en-u-ca-islamic-umalqura-nu-latn" : "en-GB"; return new DTF(loc, o); };
  Intl.DateTimeFormat.prototype = DTF.prototype; Intl.DateTimeFormat.supportedLocalesOf = DTF.supportedLocalesOf;
  var NUM = /[0-9٠-٩][0-9٠-٩,.:%/\-]*/g, AR = /[\u0600-\u06FF]/, D = null, done = new WeakMap();
  function dict() { if (!D) D = window.I18N_EN || {}; return D; }
  function tr(s) {
    var t = s.replace(/\s+/g, " ").trim(); if (!t || !AR.test(t)) return null;
    var nums = [], k = t.replace(NUM, function (m) { nums.push(m); return "{n}"; }), v = dict()[k];
    if (v == null) { /* strip leading/trailing emoji, symbols and punctuation, translate the core */
      var m = /^([^\u0600-\u06FFA-Za-z0-9{]*)([\s\S]*?)([^\u0600-\u06FFA-Za-z0-9}]*)$/.exec(k);
      if (m && (m[1] || m[3]) && m[2] && dict()[m[2]] != null) { v = m[1] + dict()[m[2]] + m[3]; } else if (m && m[1] && m[3] && dict()[m[2] + m[3]] != null) { v = m[1] + dict()[m[2] + m[3]]; }
    }
    if (v == null && /، /.test(t)) { /* Arabic comma-separated lists */ var li = t.split("، "), okl = true, outl = li.map(function (x) { var r = tr(x); if (r == null && AR.test(x.replace(/[\u060C\u061B\u061F]/g, ""))) okl = false; return r == null ? x : r.trim(); }); if (okl) return s.match(/^\s*/)[0] + outl.join(", ") + s.match(/\s*$/)[0]; }
    if (v == null && t.indexOf(": ") > 0) { /* "label: value" — translate the value as a whole first */ var ci = t.indexOf(": "), L1 = t.slice(0, ci), R1 = t.slice(ci + 2), a1 = AR.test(L1) ? tr(L1) : L1, b1 = AR.test(R1) ? tr(R1) : R1; if (a1 != null && b1 != null) return s.match(/^\s*/)[0] + a1.trim() + ": " + b1.trim() + s.match(/\s*$/)[0]; }
    if (v == null) { /* try parts split by common separators */ var parts = t.split(/( · | – | — | \| |: )/); if (parts.length > 1) { var ok = false, out = parts.map(function (p) { var r = /^( · | – | — | \| |: )$/.test(p) ? p : tr(p); if (r != null && r !== p) ok = true; return r == null ? p : r; }).join(""); return ok ? s.match(/^\s*/)[0] + out + s.match(/\s*$/)[0] : null; } return null; }
    var i = 0; v = v.replace(/\{n\}/g, function () { return nums[i++] || ""; });
    var lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0]; return lead + v + tail;
  }
  function node(n) {
    if (n.nodeType === 3) { var p = n.parentNode; if (!p || /^(SCRIPT|STYLE)$/.test(p.nodeName) || (p.closest && p.closest('[translate="no"]'))) return; if (done.get(n) === n.nodeValue) return; var r = tr(n.nodeValue); if (r != null) { n.nodeValue = r; } done.set(n, n.nodeValue); return; }
    if (n.nodeType !== 1) return;
    if (n.hasAttribute("dir") && n.getAttribute("dir") === "rtl") n.setAttribute("dir", "ltr");
    if (n.hasAttribute("lang") && n.getAttribute("lang") === "ar") n.setAttribute("lang", "en");
    ["placeholder", "title", "aria-label", "alt", "value"].forEach(function (a) { if (!n.hasAttribute(a)) return; if (a === "value" && !(n.nodeName === "INPUT" && /button|submit/.test(n.type))) { if (n.nodeName === "INPUT" && (n.type === "text" || n.type === "search" || !n.type) && AR.test(n.value) && !(n.closest && n.closest('[translate="no"]'))) { var rv = tr(n.value); if (rv != null) n.value = rv; } return; } var v = n.getAttribute(a), r = tr(v); if (r != null) n.setAttribute(a, r); });
    if (n.nodeName === "META") { var c = n.getAttribute("content"), rc = c && tr(c); if (rc != null) n.setAttribute("content", rc); }
  }
  function walk(root) { if (!root) return; if (root.nodeType === 3) { node(root); return; } node(root); var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); var n; while ((n = w.nextNode())) node(n); }
  function title() { var r = tr(document.title); if (r != null) document.title = r; }
  var css = document.createElement("style");
  css.textContent = 'body{direction:ltr}[dir="rtl"]{direction:ltr}.util .lng .l-en{display:none!important}.util .lng .l-ar{display:inline-flex!important}';
  document.head.appendChild(css);
  var pending = [], tmr = 0;
  var mo = new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === "characterData") pending.push(m.target); else { m.addedNodes.forEach(function (a) { pending.push(a); }); if (m.type === "attributes") pending.push(m.target); } }); if (!tmr) tmr = requestAnimationFrame(function () { tmr = 0; var p = pending; pending = []; p.forEach(walk); title(); }); });
  function start() { walk(document.head); walk(document.body); title(); mo.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label", "alt", "dir", "content"] }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.MIGTR = function (s) { var r = tr(String(s)); return r == null ? s : r; };
})();
