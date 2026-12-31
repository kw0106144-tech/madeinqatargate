/* data/partners-on.js — is «شراكات صناعية» on? (the owner's switch, /admin; functions/_lib/partners.js GET /api/me/partners/state → {on},
   Cache-Control public, max-age=300). Loaded ONLY by the pages that carry the board's links: partners.html, the dashboard and the
   opportunity page — never by every page of the site. One GET a visit: the answer is kept for 5 minutes in sessionStorage.
   Markup: [data-pt-on] hidden → shown when on; [data-pt-off] hidden → shown when off (only after the answer, so nothing flickers).
   API: MIGPARTNERS.on(cb) → cb(true|false) · MIGPARTNERS.reveal(root) (re-applies the markers inside root, for content drawn later).
   No answer (offline, a static host) = off. ES5. */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.MIGPARTNERS) return;
  var KEY = "mig-pt-on", TTL = 300000, st = null, wait = [], busy = false;
  function kept() { try { var c = JSON.parse(W.sessionStorage.getItem(KEY) || "null"); if (c && typeof c.on === "boolean" && Date.now() - c.t < TTL && Date.now() >= c.t) return c.on; } catch (e) {} return null; }
  function done(v) {
    st = v === true;
    try { W.sessionStorage.setItem(KEY, JSON.stringify({ on: st, t: Date.now() })); } catch (e) {}
    var l = wait; wait = [];
    for (var i = 0; i < l.length; i++) { try { l[i](st); } catch (e) {} }
  }
  function on(cb) {
    if (st === null) { var k = kept(); if (k !== null) st = k; }
    if (st !== null) { cb(st); return; }
    wait.push(cb);
    if (busy) return;
    busy = true;
    if (!W.fetch) { done(false); return; }
    W.fetch("/api/me/partners/state", { credentials: "same-origin", headers: { Accept: "application/json" } }).then(function (r) {
      return r.ok && (r.headers.get("content-type") || "").indexOf("json") > -1 ? r.json() : { on: false };
    }).then(function (j) { done(!!(j && j.on === true)); }, function () { done(false); });
  }
  function reveal(root) {
    on(function (v) {
      var r = root || D, a = r.querySelectorAll(v ? "[data-pt-on]" : "[data-pt-off]");
      for (var i = 0; i < a.length; i++) a[i].hidden = false;
    });
  }
  W.MIGPARTNERS = { on: on, reveal: reveal };
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", function () { reveal(); });
  else reveal();
})();
