/* data/guard.js — «حماية الموقع» on Made in Qatar Gate, the same protection as Made in Egypt Gate (owner 2026-11-26: «محدش يقدر يعمل نسخ
   لأي حاجة في المنصة ولا يطلع على الكود»). Loaded on every page (site.py), ES5, no dependencies.
   The honest limit: what a browser shows it has downloaded, so nothing here can make copying impossible — it makes it harder and
   reports the attempts. The secret parts (the server code, the keys, @@ASSISTANT_EN@@'s and @@ADVISOR_EN@@'s instructions on Anam, member data) never
   reach a browser at all; functions/_middleware.js turns away site-copying programs and exploit scanners before a page is served.
   - Ctrl/Cmd+S (save), Ctrl+U / Cmd+Opt+U (view source), F12, Ctrl+Shift+I|J|C, Cmd+Opt+I|J|C, Cmd+Shift+C (developer tools): the
     browser's action is cancelled. Nothing else: typing, copy / paste in fields, Ctrl+P, Ctrl+F, AltGr letters, an IME, screen readers'
     keys and Ctrl+U inside an editable field (underline) are left alone.
   - Right-click and drag on pictures, videos, canvases and SVG, and on the figures of @@ASSISTANT_EN@@ and @@ADVISOR_EN@@, the live call and the
     hologram (a link or a button inside them keeps its own menu); no selection on their elements (input fields stay selectable).
   - Developer tools opened (approximate: a docked panel shrinks the page a lot without a zoom change — desktops only).
   - Each kind of attempt is reported ONCE per page (≤ 6 a page) with navigator.sendBeacon to POST /api/ev/guard {t, p}: the kind and
     the page's path only (functions/_lib/guard.js keeps a daily count, no IP, and e-mails the owner a summary at most once an hour).
     Not reported: bots, the owner's review page (pay-admin), frames, other hosts.
   - Search engines and screen readers see the page exactly as before. Build kill: data-guard="off" on the script tag. Console: MIGGUARD.state(). */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.MIGGUARD) return;
  var SC = D.currentScript || null;
  var ON = false, WHY = "", SENT = {}, N = 0, MAXN = 6, STYLE = null, BOUND = false;
  var UA = String((W.navigator && W.navigator.userAgent) || "");
  var BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview/i;
  var STAFF = /^\/(?:pay-)?admin(?:[\/.?#]|$)/;
  var path = function () { try { return String(W.location.pathname || "/"); } catch (e) { return "/"; } };
  var top = (function () { try { return W.top === W; } catch (e) { return false; } })();
  var REPORT = (function () {
    try { return top && !BOT.test(UA) && !STAFF.test(path()) && W.location.protocol === "https:" && /(^|\.)(madeinqatar\.qa|madeinqatargate\.pages\.dev)$/i.test(W.location.hostname); } catch (e) { return false; }
  })();
  W.MIGGUARD = { state: function () { return { on: ON, why: WHY, reported: SENT, report: REPORT }; } };
  if (SC && SC.getAttribute("data-guard") === "off") { WHY = "build_off"; return; }

  /* ---------- the beacon ---------- */
  function send(t) {
    if (!ON || !REPORT || SENT[t] || N >= MAXN) return;
    SENT[t] = 1; N++;
    var body = JSON.stringify({ t: t, p: path() });
    try { if (W.navigator.sendBeacon && W.navigator.sendBeacon("/api/ev/guard", body)) return; } catch (e) {}
    try { var x = new XMLHttpRequest(); x.open("POST", "/api/ev/guard", true); x.setRequestHeader("Content-Type", "text/plain;charset=UTF-8"); x.send(body); } catch (e2) {}
  }

  /* ---------- the keys ---------- */
  function editable(el) {
    for (var i = 0; el && el.nodeType === 1 && i < 30; el = el.parentNode, i++) {
      var n = String(el.nodeName || "").toUpperCase();
      if (n === "INPUT" || n === "TEXTAREA" || n === "SELECT" || el.isContentEditable) return true;
    }
    return false;
  }
  /* the letter of a shortcut: the key's own letter, else the key code (an Arabic layout, Option on a Mac), else the physical key */
  function letterOf(e) {
    var s = String(e.key || "");
    if (/^[a-zA-Z]$/.test(s)) return s.toLowerCase();
    var k = e.keyCode || e.which || 0;
    if (k >= 65 && k <= 90) return String.fromCharCode(k + 32);
    var c = String(e.code || "");
    return /^Key[A-Z]$/.test(c) ? c.charAt(3).toLowerCase() : "";
  }
  function kindOf(e) {
    if (e.isComposing) return "";
    try { if (e.getModifierState && e.getModifierState("AltGraph")) return ""; } catch (x) {}
    if (e.key === "F12" || e.keyCode === 123) return "devtools_key";
    var L = letterOf(e), alt = !!e.altKey, sh = !!e.shiftKey, ctrl = !!e.ctrlKey, meta = !!e.metaKey;
    if (!L) return "";
    if (ctrl && !meta && !alt) {                     /* Windows, Linux, ChromeOS */
      if (!sh && L === "s") return "save";
      if (!sh && L === "u") return "source";
      if (sh && (L === "i" || L === "j" || L === "c")) return "devtools_key";
      return "";
    }
    if (meta && !ctrl) {                             /* macOS */
      if (!alt && !sh && L === "s") return "save";
      if (alt && !sh && L === "u") return "source";
      if (alt && (L === "i" || L === "j" || L === "c")) return "devtools_key";
      if (sh && !alt && L === "c") return "devtools_key";
    }
    return "";
  }
  function onKey(e) {
    if (!ON) return;
    var t = kindOf(e);
    if (!t || (t === "source" && editable(e.target))) return; /* Ctrl+U in a rich-text field = underline */
    try { e.preventDefault(); } catch (x) {}
    send(t);
  }

  /* ---------- pictures, videos and the personas ---------- */
  /* the figures of @@ASSISTANT_EN@@ (data/maryam-live.js), the live call of @@ASSISTANT_EN@@ and @@ADVISOR_EN@@ (maryam-call.js: jnl-*, jv-*), the call's hologram
     cards (call-holo.js: jvh-*), the holo screens (holo.js: mgh*) and @@ADVISOR_EN@@'s picture on advisor.html — not their chat text */
  var FIG = /(^|\s)(shk-fig|shk-dot|jnl-sdk|jnl-me|jv-[\w-]+|jvh-[\w-]+|mgh[\w-]*|pic)(\s|$)/;
  var MEDIA = { IMG: 1, VIDEO: 1, CANVAS: 1, PICTURE: 1, SVG: 1 };
  function guarded(el) {
    for (var i = 0; el && el.nodeType === 1 && i < 30; el = el.parentNode, i++) {
      var n = String(el.nodeName || "").toUpperCase();
      if (n === "INPUT" || n === "TEXTAREA" || n === "SELECT" || el.isContentEditable) return false;
      if (MEDIA[n]) return true;
      if (i > 0 && (n === "A" || n === "BUTTON" || n === "LABEL")) return false; /* a link around plain text: its own menu */
      var c = el.getAttribute ? String(el.getAttribute("class") || "") : "";
      if (c && FIG.test(c)) return true;
    }
    return false;
  }
  function onMenu(e) {
    if (!ON || !guarded(e.target)) return;
    try { e.preventDefault(); } catch (x) {}
    send("save_image");
  }
  function onDrag(e) {
    if (!ON || !guarded(e.target)) return;
    try { e.preventDefault(); } catch (x) {}
  }
  var SEL = ".shk-fig,.shk-dot,[class^='jnl-'],[class*=' jnl-'],[class^='jv-'],[class*=' jv-'],[class^='jvh-'],[class*=' jvh-'],[class^='mgh'],[class*=' mgh']";
  var TXT = SEL.split(",");
  var CSS = SEL + "{-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none}"
    + TXT.map(function (s) { return s + " input," + s + " textarea," + s + " select," + s + " [contenteditable]," + s + " [contenteditable] *"; }).join(",")
    + "{-webkit-user-select:text;-moz-user-select:text;-ms-user-select:text;user-select:text}"
    + "img,video,canvas,picture,svg{-webkit-user-drag:none;-webkit-touch-callout:none}";
  function addStyle() {
    if (STYLE || !D.createElement) return;
    try { STYLE = D.createElement("style"); STYLE.id = "mig-guard-css"; STYLE.textContent = CSS; (D.head || D.documentElement).appendChild(STYLE); } catch (e) { STYLE = null; }
  }

  /* ---------- developer tools opened (approximate, desktops only) ---------- */
  var DESK = !/Mobi|Android|iPhone|iPad|iPod|MIGApp/i.test(UA) && !((W.navigator.maxTouchPoints || 0) > 1 && /Macintosh/.test(UA));
  var Z0 = 0, GW = 0, GH = 0, dtT = 0;
  function gaps() { return [(W.outerWidth || 0) - (W.innerWidth || 0), (W.outerHeight || 0) - (W.innerHeight || 0)]; }
  function baseline() { var g = gaps(); Z0 = W.devicePixelRatio || 1; GW = g[0]; GH = g[1]; }
  function dtCheck() {
    dtT = 0;
    if (!ON || !DESK || SENT.devtools_open || !W.outerWidth || !W.outerHeight) return;
    if ((W.devicePixelRatio || 1) !== Z0) { baseline(); return; } /* a zoom change moves both sizes: a new baseline, no report */
    var g = gaps();
    if (g[0] - GW > 380 || g[1] - GH > 250) send("devtools_open");
    else { if (g[0] < GW) GW = g[0]; if (g[1] < GH) GH = g[1]; }
  }
  function onResize() { if (!dtT) dtT = W.setTimeout(dtCheck, 400); }

  /* ---------- on / off ---------- */
  function enable() {
    if (ON) return;
    ON = true; WHY = "";
    addStyle();
    if (!BOUND) {
      BOUND = true;
      W.addEventListener("keydown", onKey, true);
      D.addEventListener("contextmenu", onMenu, true);
      D.addEventListener("dragstart", onDrag, true);
      W.addEventListener("resize", onResize);
    }
    baseline();
  }
  function disable(why) {
    ON = false; WHY = why || "off";
    if (BOUND) {
      BOUND = false;
      W.removeEventListener("keydown", onKey, true);
      D.removeEventListener("contextmenu", onMenu, true);
      D.removeEventListener("dragstart", onDrag, true);
      W.removeEventListener("resize", onResize);
    }
    if (STYLE && STYLE.parentNode) STYLE.parentNode.removeChild(STYLE);
    STYLE = null;
  }

  enable();
})();
