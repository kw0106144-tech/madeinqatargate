/* data/mig-overlay.js — the owner's published site edits in the browser (owner 2026-11-29; functions/_lib/content.js). Loaded on every
   page BEFORE the data files, then GET /api/overlay sets window.MIGOVL_DATA = {v, settings, seeds, tr, t}. This file installs setters on the
   globals the data files assign (window.MIGFAC = …, window.MIGOLDFAC = …, window.MIGOLDP = …, window.REAL = …, window.MIGTEND = …,
   window.MIGRFQ = …, window.I18N_EN = …), so each collection is patched the moment its file runs and before any page script reads it; if
   the overlay arrives after a data file, it is applied to what is already there. Per collection: edits by key (set), hides (a hole for
   rows other data address by their index, else removal), adds (pushed). The site settings (phones, e-mail, WhatsApp, address, hours,
   social links) replace the build's values in the page's text and links once it has loaded (and again after the English translation).
   Every written string is neutralised (no angle brackets, quotes or backticks); a failure leaves the data as built and never throws.
   window.MIGOVL.applyTo(name, value) is the same code for tools (no DOM needed). ES5. */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : this;
  if (!W || (W.MIGOVL && W.MIGOVL.__ovl)) return;
  var D = null, VAL = {}, DONE = {};
  var NAMES = ["MIGFAC", "MIGOLDFAC", "MIGOLDP", "REAL", "MIGTEND", "MIGRFQ", "I18N_EN"];
  function neutral(s) { return typeof s !== "string" ? s : s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/</g, "‹").replace(/>/g, "›").replace(/"/g, "”").replace(/`/g, "ˋ"); }
  function clean(v) { if (typeof v === "string") return neutral(v); if (v && typeof v === "object") { var o = v instanceof Array ? [] : {}; for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = clean(v[k]); return o; } return v; }
  function warn(k, e) { try { if (W.console && console.warn) console.warn("MIGOVL: " + k + " stays as built (" + (e && e.message ? e.message : e) + ")"); } catch (x) { /* no console */ } }
  /* one collection: {by, hole, set: {key: {field: value}}, hide: [key], add: [row]} */
  function patch(arr, op) {
    if (!(arr instanceof Array) || !op) return arr;
    var by = op.by, idx = {}, i, k;
    for (i = 0; i < arr.length; i++) if (arr[i] != null) { k = arr[i][by]; if (k != null && !(String(k) in idx)) idx[String(k)] = i; }
    var set = op.set || {};
    for (k in set) if (Object.prototype.hasOwnProperty.call(set, k) && (k in idx)) { var row = arr[idx[k]], s = set[k]; for (var f in s) if (Object.prototype.hasOwnProperty.call(s, f)) row[f] = clean(s[f]); }
    var gone = [];
    (op.hide || []).forEach(function (h) { if (String(h) in idx) gone.push(idx[String(h)]); });
    gone.sort(function (a, b) { return b - a; }).forEach(function (j) { if (op.hole) delete arr[j]; else arr.splice(j, 1); });
    (op.add || []).forEach(function (r) { arr.push(clean(r)); });
    return arr;
  }
  function applyTo(name, v) {
    if (!D || !D.t || v == null) return v;
    try {
      if (name === "I18N_EN") { var tr = D.tr || {}; for (var a in tr) if (Object.prototype.hasOwnProperty.call(tr, a) && !Object.prototype.hasOwnProperty.call(v, a)) v[a] = neutral(tr[a]); return v; }
      if (name === "REAL") { if (v.news && D.t["REAL.news"]) patch(v.news, D.t["REAL.news"]); return v; }
      if (D.t[name]) patch(v, D.t[name]);
    } catch (e) { warn(name, e); }
    return v;
  }
  function install(name) {
    try {
      var d = Object.getOwnPropertyDescriptor(W, name);
      if (d && !d.configurable) return;
      if (d && "value" in d) VAL[name] = d.value;
      Object.defineProperty(W, name, { configurable: true, enumerable: true,
        get: function () { return VAL[name]; },
        set: function (x) { VAL[name] = x; DONE[name] = !!D; if (D) applyTo(name, x); } });
    } catch (e) { warn(name, e); }
  }
  /* a hidden directory company: its own static page (company-<slug>, profiles.part.py) says so instead of showing the profile */
  function hiddenPage() {
    if (!D || !D.t || !W.document || !W.location) return;
    var path = String(location.pathname || "").replace(/^\/+/, "").replace(/\.html$/, ""), m = /^company-(.+)$/.exec(path), hit = false;
    if (!m) return;
    var slug = decodeURIComponent(m[1]), U = W.MIGFACURL || {};
    ((D.t.MIGFAC && D.t.MIGFAC.hide) || []).forEach(function (s) { if (s === slug || (U.x && U.x[s] === path)) hit = true; });
    ((D.t.MIGOLDFAC && D.t.MIGOLDFAC.hide) || []).forEach(function (u) { var x = /\/factories\/([^\/?#]+)\/?$/.exec(String(u)); if (x && (x[1].toLowerCase() === slug || x[1].toLowerCase() + "-member" === slug)) hit = true; });
    if (!hit) return;
    var main = document.querySelector("main"), en = W.MIGLANG === "en";
    if (main) main.innerHTML = '<div class="wrap" style="padding:60px 16px;min-height:40vh"><h1 style="font-size:1.3rem">' + (en ? "This company is not listed on the platform at the moment." : "هذه الشركة غير مدرجة في المنصة حالياً.") + '</h1><p><a href="factories.html">' + (en ? "The factory directory" : "دليل المصانع") + "</a></p></div>";
    var r = document.createElement("meta"); r.name = "robots"; r.content = "noindex"; document.head.appendChild(r);
  }
  function receive(o) {
    if (!o || typeof o !== "object" || D) return;
    D = o;
    NAMES.forEach(function (n) { if (VAL[n] != null && !DONE[n]) { DONE[n] = true; applyTo(n, VAL[n]); } });
    settingsSoon();
  }
  /* ---------- the site settings in the page ---------- */
  function digits(s) { return String(s || "").replace(/\D/g, ""); }
  function settings() {
    if (!D || !D.settings || !W.document || !document.body) return;
    var S = D.settings, seeds = D.seeds || {}, en = W.MIGLANG === "en", text = [], href = [];
    for (var k in S) if (Object.prototype.hasOwnProperty.call(S, k) && seeds[k] != null) {
      var v = S[k], sd = seeds[k];
      if (typeof sd === "object") { if (v.ar) text.push([sd.ar, neutral(en ? v.en || v.ar : v.ar)]); if (v.en && sd.en) text.push([sd.en, neutral(en ? v.en : v.ar)]); continue; }
      var nv = neutral(String(v.value || ""));
      if (k.indexOf("social_") === 0) { href.push([sd, nv, "eq"]); continue; }
      if (k === "whatsapp") { href.push(["wa.me/" + sd, "wa.me/" + nv, "in"]); continue; }
      if (k === "email") { text.push([sd, nv]); href.push(["mailto:" + sd, "mailto:" + nv, "in"]); continue; }
      text.push([sd, nv]); href.push(["tel:+" + digits(sd).replace(/^00/, ""), "tel:+" + digits(nv).replace(/^00/, ""), "in"]);
    }
    try {
      [].forEach.call(document.querySelectorAll("a[href]"), function (a) {
        var h = a.getAttribute("href") || "";
        href.forEach(function (r) {
          if (r[2] === "eq" ? h === r[0] : h.indexOf(r[0]) > -1) { if (r[1] === "-") { a.style.display = "none"; a.setAttribute("aria-hidden", "true"); } else a.setAttribute("href", r[2] === "eq" ? r[1] : h.split(r[0]).join(r[1])); }
        });
      });
      if (!text.length) return;
      var tw = document.createTreeWalker(document.body, 4, null, false), n, list = [];
      while ((n = tw.nextNode())) list.push(n);
      list.forEach(function (t) { var s = t.nodeValue, o = s; text.forEach(function (r) { if (r[0] && s.indexOf(r[0]) > -1) s = s.split(r[0]).join(r[1]); }); if (s !== o) t.nodeValue = s; });
    } catch (e) { warn("settings", e); }
  }
  var timer = 0;
  function settingsSoon() {
    if (!W.document) return;
    var go = function () { try { hiddenPage(); } catch (e) { warn("page", e); } settings(); clearTimeout(timer); timer = setTimeout(settings, 1500); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
    W.addEventListener && W.addEventListener("load", function () { setTimeout(settings, 300); });
  }
  NAMES.forEach(install);
  var d0 = W.MIGOVL_DATA;
  try { Object.defineProperty(W, "MIGOVL_DATA", { configurable: true, enumerable: true, get: function () { return D; }, set: function (o) { receive(o); } }); } catch (e) { warn("MIGOVL_DATA", e); }
  if (d0) receive(d0);
  W.MIGOVL = { __ovl: 1, applyTo: function (name, v, data) { var keep = D; if (data) D = data; try { return applyTo(name, v); } finally { D = keep; } }, patch: patch, data: function () { return D; }, settings: settings };
})();
