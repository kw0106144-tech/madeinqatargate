/* MIGINQ — sends a request to the platform from any page (ES5, no dependencies): POST /api/inquiries (functions/_lib/inquiries.js)
   {kind: "rfq" | "contact", fields, lang, source, page, idem} → 201 {ref: "MQA-YYYY-NNNNNN"}.
   Nothing is ever shown as sent without the server's reference. Every answer is announced on the window for @@ASSISTANT_EN@@'s call
   (data/maryam-call.js waits for it): "mig:inquiry" {ref, kind} on success, {error, code, kind} on failure.
   API: MIGINQ.key() → a fresh client key (one per form; a repeated send with the same key returns the first answer) ·
     MIGINQ.send(kind, fields, {key, page}) → Promise({ref, kind, repeated}) / rejects {code, error, field, status} (error: the page's language) ·
     MIGINQ.text(e) → the error text · MIGINQ.T(ar, en). */
(function () {
  "use strict";
  var EN = function () { return window.MIGLANG === "en"; };
  var T = function (ar, en) { return EN() ? en : ar; };
  function key() {
    var a = [], s = "", i, c = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_";
    try { var u = new Uint8Array(20); (window.crypto || window.msCrypto).getRandomValues(u); for (i = 0; i < u.length; i++) a.push(u[i]); } catch (e) { for (i = 0; i < 20; i++) a.push(Math.floor(Math.random() * 256)); }
    for (i = 0; i < a.length; i++) s += c.charAt(a[i] % 64);
    return "q" + s;
  }
  /* the server's texts are "عربي / English": the half of the page's language */
  function half(s) { var p = String(s || "").split(" / "); return p.length > 1 ? (EN() ? p.slice(1).join(" / ") : p[0]) : String(s || ""); }
  function text(e) {
    var c = String((e && e.code) || ""), st = e && e.status;
    if (c === "offline") return T("تعذّر الاتصال بخادم المنصة، ولم يُرسل الطلب. تحقق من الاتصال وحاول مرة أخرى.", "We could not reach the platform's server, so the request was not sent. Check your connection and try again.");
    if (c === "rate_limited" || st === 429) return T("طلبات كثيرة خلال وقت قصير، حاول بعد قليل.", "Too many requests in a short time, please try again shortly.");
    if (c === "db_off" || st === 503) return T("استقبال الطلبات متوقف مؤقتاً، ولم يُرسل طلبك. حاول بعد قليل.", "Requests are paused for a moment, so yours was not sent. Please try again shortly.");
    if (e && e.error) return half(e.error);
    return T("تعذّر إرسال الطلب، حاول مرة أخرى.", "The request could not be sent, please try again.");
  }
  function emit(d) { try { window.dispatchEvent(new CustomEvent("mig:inquiry", { detail: d })); } catch (x) { /* very old browsers */ } }
  function post(body) {
    return new Promise(function (res, rej) {
      if (!window.fetch) { rej({ code: "offline" }); return; }
      var done = false, tm = setTimeout(function () { if (!done) { done = true; rej({ code: "offline" }); } }, 25000);
      fetch("/api/inquiries", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body), credentials: "same-origin", cache: "no-store" }).then(function (r) {
        var ct = (r.headers.get("content-type") || "").toLowerCase();
        /* a static host answers /api/* with an HTML page: the API is not connected */
        if (ct.indexOf("json") < 0) throw { code: "offline", status: r.status };
        return r.json().then(function (j) { return { ok: r.ok, st: r.status, j: j || {} }; }, function () { throw { code: "offline", status: r.status }; });
      }).then(function (x) {
        if (done) return; done = true; clearTimeout(tm);
        if (x.ok && x.j.ref) res(x.j); else rej({ code: x.j.code || "http_" + x.st, error: x.j.error || "", field: x.j.field || "", status: x.st });
      }).catch(function (e) { if (done) return; done = true; clearTimeout(tm); rej(e && e.code ? e : { code: "offline" }); });
    });
  }
  function send(kind, fields, o) {
    o = o || {};
    var page = String(o.page || (location.pathname.split("/").pop() || "home") + (location.hash || "")).slice(0, 200);
    var body = { kind: kind, fields: fields || {}, lang: EN() ? "en" : "ar", source: window.__migMaryamSubmit ? "maryam" : "form", page: page, idem: o.key || key() };
    return post(body).then(function (j) {
      emit({ ref: j.ref, kind: kind });
      return { ref: j.ref, kind: kind, repeated: !!j.repeated };
    }, function (e) {
      var m = text(e);
      emit({ error: m, code: e.code, kind: kind, field: e.field || "" });
      throw { code: e.code, error: m, field: e.field || "", status: e.status || 0 };
    });
  }
  window.MIGINQ = { key: key, send: send, text: text, T: T };
})();
