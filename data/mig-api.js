/* MIGAPI — member accounts of Made in Qatar Gate in the browser (ES5, no dependencies). Loaded on every page right after data/plan.js.
   Ported from Made in Egypt Gate's data/mig-api.js (the e-mail code sign-in form and dialog), with Gulf / standard Arabic texts.
   Server (functions/_lib/auth.js): POST /api/auth/request {email, lang} → {ok} · POST /api/auth/verify {email, code} → {token, member}
     · GET /api/me (Bearer) → {member} · POST /api/me {name, company, phone} → {member} · POST /api/auth/logout.
   The session token is kept in localStorage "mig-tok"; the last member the server returned in "mig-me" (data/plan.js reads the plan from
   it before this file runs, so a page shows the member's plan at once; the server answer here then confirms or corrects it).
   Nothing is ever shown as signed in / saved without a server answer. A static host with no API ("offline") or a server that is not set up
   yet (503 mail_off / auth_off / db_off: «الدخول يُفتح قريباً جداً») is said honestly.
   API: MIGAPI.open({why}) → Promise(member) (the sign-in dialog) · MIGAPI.signin(host, {onDone}) (the same form inside a page) ·
     MIGAPI.me(force) → Promise(member|null) · MIGAPI.member() · MIGAPI.token() · MIGAPI.save({name, company, phone}) → Promise(member) ·
     MIGAPI.logout() → Promise · MIGAPI.errText(e) · MIGAPI.request(path, {method, body, auth}).
   Window events: "mig:login" {member}, "mig:me" {member}, "mig:logout".
   Header: the «دخول المصانع» button opens the dialog and then the dashboard; once signed in it shows the member's company and leads to the dashboard. */
(function () {
  if (window.MIGAPI) return;
  var EN = function () { return window.MIGLANG === "en"; };
  var T = function (ar, en) { return EN() ? en : ar; };
  var BASE = "/api", TK = "mig-tok", MK = "mig-me", DASH = "dashboard.html";
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } return null; }
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fire(n, d) { try { window.dispatchEvent(new CustomEvent(n, { detail: d || {} })); } catch (e) {} }
  function err(code, msg, status) { return { code: code, error: msg || code, status: status || 0 }; }
  var OFFMSG = function () { return T("تعذّر الوصول إلى خادم المنصة الآن، ولم يتم أي إجراء. حاول مرة أخرى بعد قليل.", "We couldn't reach the platform's server right now, so nothing happened. Please try again shortly."); };

  /* ---------- transport ---------- */
  function token() { return ls(TK) || ""; }
  function request(path, o) {
    o = o || {};
    return new Promise(function (res, rej) {
      if (!window.fetch) { rej(err("offline", OFFMSG())); return; }
      var h = { Accept: "application/json" }, tk = token(), done = false;
      if (o.body !== undefined) h["Content-Type"] = "application/json";
      if (tk && o.auth !== false) h.Authorization = "Bearer " + tk;
      var ctl = window.AbortController ? new AbortController() : null;
      var tm = setTimeout(function () { if (done) return; done = true; try { if (ctl) ctl.abort(); } catch (e) {} rej(err("offline", OFFMSG())); }, o.timeout || 15000);
      fetch(BASE + path, { method: o.method || "GET", headers: h, body: o.body !== undefined ? JSON.stringify(o.body) : undefined, signal: ctl ? ctl.signal : undefined, credentials: "same-origin" }).then(function (r) {
        var ct = (r.headers.get("content-type") || "").toLowerCase();
        /* a static host answers /api/* with an HTML page: the API is not connected */
        if (ct.indexOf("json") < 0) throw err("offline", OFFMSG(), r.status);
        return r.json().then(function (j) { return { st: r.status, ok: r.ok, j: j || {} }; }, function () { throw err("offline", OFFMSG(), r.status); });
      }).then(function (x) {
        if (done) return; done = true; clearTimeout(tm);
        if (x.ok) { res(x.j); return; }
        if (x.st === 401 && tk && o.auth !== false) dropSession();
        var e1 = err(x.j.code || ("http_" + x.st), x.j.error || ("HTTP " + x.st), x.st); e1.body = x.j; rej(e1);
      }).catch(function (e) {
        if (done) return; done = true; clearTimeout(tm);
        rej(e && e.code ? e : err("offline", OFFMSG()));
      });
    });
  }

  /* ---------- the signed-in member (the server is the only source of the plan) ---------- */
  var ME = null, MEP = null;
  (function () { try { var c = JSON.parse(ls(MK) || "null"); if (token() && c && c.member) ME = c.member; } catch (e) {} })();
  function planOf(m) { return m && m.plan ? String(m.plan) : "visitor"; }
  function setMe(m) {
    ME = m || null;
    if (ME) ls(MK, JSON.stringify({ member: ME, t: Date.now() })); else ls(MK, null);
    if (window.MIGPLAN && MIGPLAN.update) MIGPLAN.update(planOf(ME), ME);
    paintHeader();
  }
  function dropSession() { var had = !!token(); ls(TK, null); MEP = null; setMe(null); if (had) fire("mig:logout"); }
  function me(force) {
    if (!token()) { if (ME) setMe(null); return Promise.resolve(null); }
    if (MEP && !force) return MEP;
    MEP = request("/me").then(function (j) {
      if (!j || !j.member) throw err("bad_response", T("لم يُرجع الخادم بيانات الحساب.", "The server returned no account."));
      setMe(j.member); fire("mig:me", { member: ME }); return ME;
    }, function (e) { MEP = null; throw e; });
    return MEP;
  }
  function save(o) {
    return request("/me", { method: "POST", body: o || {} }).then(function (j) {
      if (!j || !j.member) throw err("bad_response", T("لم يؤكّد الخادم الحفظ.", "The server did not confirm the change."));
      setMe(j.member); fire("mig:me", { member: ME }); return ME;
    });
  }
  function logout() {
    var p = token() ? request("/auth/logout", { method: "POST", body: {} }).catch(function () {}) : Promise.resolve();
    return p.then(function () { dropSession(); });
  }

  /* ---------- messages ---------- */
  var tt;
  function toast(m) {
    var t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
    t.setAttribute("role", "status"); t.setAttribute("translate", "no"); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 4200);
  }
  function errText(e) {
    var c = String((e && e.code) || ""), s = e && e.status;
    if (c === "offline") return OFFMSG();
    if (c === "mail_off" || c === "auth_off" || c === "db_off" || s === 503) return T("الدخول بالبريد الإلكتروني يُفتح قريباً جداً. شكراً لصبرك، حاول مرة أخرى بعد قليل.", "E-mail sign-in opens very soon. Thank you for your patience — please try again a little later.");
    if (c === "not_registered") return T("هذا البريد ليس عضواً في المنصة بعد. سجّل شركتك واختر باقتك وادفع الرسوم، ويُفتح حسابك بعد تأكيد الدفع. إن كنت دفعت بالفعل فسيُفتح فور تأكيد الفريق لوصول المبلغ.", "This e-mail is not a member yet: register your company, choose a package and pay; your account opens after payment. If you have already paid, it opens as soon as the team confirms the amount.");
    if (c === "paused") return T("هذا الحساب موقوف مؤقتاً من إدارة المنصة. تواصل مع فريق المنصة.", "This account is paused by the platform's management. Please contact the platform team.");
    if (c === "invalid_email") return T("اكتب بريداً إلكترونياً صحيحاً.", "Enter a valid e-mail address.");
    if (c === "locked") return T("محاولات خاطئة كثيرة لهذا البريد اليوم. حاول مرة أخرى غداً.", "Too many wrong codes for this address today. Please try again tomorrow.");
    if (c === "too_many_attempts") return T("محاولات كثيرة لهذا الرمز. اطلب رمزاً جديداً.", "Too many attempts for this code. Please ask for a new one.");
    if (c === "rate_limited" || s === 429) return T("محاولات كثيرة متتالية. انتظر قليلاً ثم حاول مرة أخرى.", "Too many attempts in a row. Please wait a little and try again.");
    if (c === "send_failed") return T("تعذّر إرسال الرمز الآن. حاول مرة أخرى بعد قليل.", "We could not send the code right now. Please try again shortly.");
    if (c === "invalid_phone") return T("رقم الهاتف غير صحيح.", "The phone number is not valid.");
    if (c === "unauthorized" || s === 401) return T("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.", "Your session has ended. Please sign in again.");
    if (c === "bad_response") return (e && e.error) || T("لم يؤكّد الخادم العملية.", "The server did not confirm.");
    return T("حدث خطأ، حاول مرة أخرى.", "Something went wrong, please try again.");
  }

  /* ---------- styles (dialog, form, header chip) ---------- */
  var CSS = ".mig-dlg{position:fixed;inset:0;z-index:9500;background:rgba(10,25,18,.62);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto}"
    + ".mig-card{width:min(420px,100%);background:var(--surface,#fff);color:var(--fg,#111);border-radius:20px;padding:24px 22px 20px;box-shadow:0 30px 60px -20px rgba(0,0,0,.6);border-top:5px solid #9C6F24;position:relative;margin:auto;box-sizing:border-box}"
    + ".mig-card .x{position:absolute;inset-inline-end:10px;top:10px;width:36px;height:36px;border:0;border-radius:50%;background:transparent;color:inherit;font-size:1.05rem;cursor:pointer}.mig-card .x:hover{background:var(--sunken,#f1f5f2)}"
    + ".mig-t{font-size:1.3rem;font-weight:800;margin:0 0 2px;padding-inline-end:36px}.mig-sub{color:var(--muted,#555);margin:0 0 14px;font-size:.9rem}"
    + ".mig-sf{display:flex;flex-direction:column;gap:8px}.mig-sf label{font-weight:700;font-size:.9rem}"
    + ".mig-fld{font:inherit;font-size:1rem;border:1px solid var(--line,#ccc);border-radius:10px;padding:11px 12px;background:var(--surface,#fff);color:var(--fg,#111);width:100%;box-sizing:border-box;min-height:46px}"
    + ".mig-fld:focus{outline:2px solid #8A1538;border-color:#8A1538}.mig-fld[readonly]{background:var(--sunken,#f3f5f4);color:var(--muted,#555)}.mig-fld[aria-invalid=true]{border-color:#B42318}"
    + ".mig-code{letter-spacing:.35em;font-size:1.3rem;text-align:center;direction:ltr}"
    + ".mig-er{color:#B42318;font-weight:700;font-size:.88rem;margin:0;min-height:0}.mig-er:empty,.mig-ok:empty{display:none}.mig-ok{color:#8A1538;font-weight:700;font-size:.88rem;margin:0}"
    + ".mig-hint{color:var(--muted,#555);font-size:.84rem;margin:0;line-height:1.6}"
    + ".mig-go{font:inherit;font-weight:800;font-size:1rem;border:0;border-radius:12px;background:#8A1538;color:#fff;padding:12px;cursor:pointer;min-height:46px;margin-top:4px}.mig-go:hover{filter:brightness(1.08)}.mig-go[disabled]{opacity:.7;cursor:default}"
    + ".mig-row{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}.mig-lnk{font:inherit;font-size:.86rem;font-weight:700;border:0;background:none;color:#8A1538;cursor:pointer;padding:6px 0}.mig-lnk[disabled]{color:var(--muted,#777);cursor:default}"
    + ".mig-fine{color:var(--muted,#666);font-size:.76rem;margin:6px 0 0;line-height:1.6}.mig-fine a{color:inherit;text-decoration:underline}"
    + "html.mig-modal{overflow:hidden}html.mig-modal .wa-float{display:none}"
    + ".mig-chip{max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}";
  function styles() { if (document.getElementById("mig-api-css")) return; var s = document.createElement("style"); s.id = "mig-api-css"; s.textContent = CSS; (document.head || document.documentElement).appendChild(s); }

  /* ---------- the e-mail-code sign-in form: step 1 the e-mail, step 2 the 6-digit code (one component for the dialog and the dashboard) ----------
     The server answers the same for any address, so the form never says whether an address is registered. A code asked for in this tab keeps
     step 2 for its 10 minutes (sessionStorage "mig-sgn" = {email, at}, never the code), so a reload while the visitor copies the code does not
     ask for a new one (which would cancel the first: only the newest code works). o = {email, note, autofocus, onDone(member, answer)} */
  var SFN = 0, RXM = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, PK = "mig-sgn", CODE_MS = 10 * 60000, RESEND_S = 60;
  function asciiDigits(s) { return String(s == null ? "" : s).replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); }).replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 1776); }); }
  function pastedCode(t) {
    var s = asciiDigits(t), m = /(?:^|\D)(\d{6})(?!\d)/.exec(s);
    if (m) return m[1];
    m = /(?:^|\D)(\d{3})[\s .\-–]?(\d{3})(?!\d)/.exec(s);
    return m ? m[1] + m[2] : s.replace(/\D/g, "").slice(0, 6);
  }
  function attemptsText(n) { return EN() ? (n === 1 ? "1 attempt" : n + " attempts") : (n === 1 ? "محاولة واحدة" : n === 2 ? "محاولتان" : n + " محاولات"); }
  function codeErr(x) {
    var c = String((x && x.code) || ""), s = x && x.status, left = x && x.body ? x.body.attempts_left : undefined;
    if (c === "invalid_code" && (s === 400 || s === 401)) {
      if (typeof left === "number" && left <= 0) return errText({ code: "too_many_attempts" });
      return T("الرمز غير صحيح أو انتهت صلاحيته. ", "The code is wrong or has expired. ") + (typeof left === "number" && left > 0 ? T("تبقّى لك " + attemptsText(left) + "، أو اطلب رمزاً جديداً.", attemptsText(left) + " left, or ask for a new one.") : T("اطلب رمزاً جديداً.", "Ask for a new one."));
    }
    return errText(x);
  }
  function pend(v) {
    try {
      if (v === undefined) { var j = JSON.parse(sessionStorage.getItem(PK) || "null"); return j && typeof j.email === "string" && typeof j.at === "number" ? j : null; }
      if (v === null) sessionStorage.removeItem(PK); else sessionStorage.setItem(PK, JSON.stringify(v));
    } catch (e) {}
    return null;
  }
  function session(j) {
    ls(TK, j.token); MEP = null; setMe(j.member);
    fire("mig:login", { member: j.member }); fire("mig:me", { member: j.member });
  }
  function askCode(email) { return request("/auth/request", { method: "POST", body: { email: email, lang: EN() ? "en" : "ar" }, auth: false }); }
  function signinForm(host, o) {
    o = o || {}; styles();
    host.setAttribute("translate", "no");
    var P = "migS" + (++SFN), email = String(o.email || "").trim(), cdT = 0, cd = 0, gone = false, step = "";
    function el(k) { return document.getElementById(P + k); }
    function say(text, ok) { var e = el("er"), s = el("st"); if (e) e.textContent = ok ? "" : String(text || ""); if (s) s.textContent = ok ? String(text || "") : ""; }
    function shown(e) { if (e && e.scrollIntoView) try { e.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (x) {} }
    function bad(text, inp) { say(text); if (inp) { inp.setAttribute("aria-invalid", "true"); try { inp.focus(); } catch (e) {} } shown(el("er")); }
    function regLink() { var e = el("er"); if (!e) return; var a = document.createElement("a"); a.href = "register.html"; a.style.display = "block"; a.style.marginTop = "6px"; a.style.textDecoration = "underline"; a.textContent = T("سجّل شركتك واختر باقتك ←", "Register your company and choose a package →"); e.appendChild(a); }
    function busy(f, on, label) {
      var b = f.querySelector(".mig-go"); if (!b) return;
      if (on) { if (!b.hasAttribute("data-l")) b.setAttribute("data-l", b.textContent); b.textContent = label; } else if (b.hasAttribute("data-l")) { b.textContent = b.getAttribute("data-l"); b.removeAttribute("data-l"); }
      b.disabled = !!on; f.setAttribute("aria-busy", on ? "true" : "false");
    }
    function focusLater(inp, sel) { setTimeout(function () { if (gone || !document.body.contains(inp)) return; try { inp.focus(); if (sel && inp.select) inp.select(); } catch (e) {} }, 30); }
    function fine() { return '<p class="mig-fine">' + T('بتسجيل الدخول توافق على <a href="legal.html#privacy">سياسة الخصوصية</a>. نستخدم بريدك للدخول والإشعارات التي تختارها فقط.', 'By signing in you accept the <a href="legal.html#privacy">privacy policy</a>. We use your e-mail only for sign-in and the notifications you choose.') + "</p>"; }
    function status() { return '<p class="mig-er" id="' + P + 'er" role="alert"></p><p class="mig-ok" id="' + P + 'st" role="status"></p>'; }
    function lbl(k, ar, en) { return '<label for="' + P + k + '">' + esc(T(ar, en)) + "</label>"; }
    function stepEmail(note, focus) {
      clearInterval(cdT); step = "email";
      host.innerHTML = '<form class="mig-sf" novalidate data-step="email">' + lbl("em", "البريد الإلكتروني", "E-mail")
        + '<input class="mig-fld" id="' + P + 'em" type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" dir="ltr" required aria-describedby="' + P + 'h ' + P + 'er" value="' + esc(email) + '">'
        + status()
        + '<p class="mig-hint" id="' + P + 'h">' + esc(T("سنرسل إليك رمزاً من 6 أرقام على بريدك. لا حاجة لكلمة مرور.", "We'll e-mail you a 6-digit code. No password needed.")) + "</p>"
        + '<button class="mig-go" type="submit">' + esc(T("أرسل لي رمز الدخول", "Send me a sign-in code")) + "</button>" + fine() + "</form>";
      var f = host.querySelector("form"), inp = el("em");
      if (note) say(note, true);
      inp.addEventListener("input", function () { inp.removeAttribute("aria-invalid"); });
      f.addEventListener("submit", function (e) {
        e.preventDefault(); if (f.getAttribute("aria-busy") === "true") return;
        var v = inp.value.trim(); say("");
        if (!RXM.test(v)) { bad(T("اكتب بريداً إلكترونياً صحيحاً.", "Enter a valid e-mail address."), inp); return; }
        email = v; busy(f, true, T("جارٍ إرسال الرمز…", "Sending the code…"));
        askCode(v).then(function (j) {
          if (!j || j.ok !== true) throw err("bad_response", T("لم يؤكّد الخادم إرسال الرمز.", "The server did not confirm the code was sent."));
          pend({ email: v, at: new Date().getTime() });
          if (!gone) stepCode();
        }).catch(function (x) { if (gone) return; busy(f, false); bad(errText(x), inp); });
      });
      if (focus !== false) focusLater(inp, !!email);
    }
    function tick(n) {
      clearInterval(cdT); cd = typeof n === "number" ? Math.max(0, Math.min(RESEND_S, Math.ceil(n))) : RESEND_S;
      var up = function () { var b = el("ag"); if (!b || gone) { clearInterval(cdT); return; } b.disabled = cd > 0; b.textContent = cd > 0 ? T("إعادة الإرسال بعد " + cd + " ث", "Resend in " + cd + "s") : T("أعد إرسال الرمز", "Resend the code"); };
      up(); if (cd > 0) cdT = setInterval(function () { cd--; up(); if (cd <= 0) clearInterval(cdT); }, 1000);
    }
    function stepCode(wait, focus) {
      step = "code";
      host.innerHTML = '<form class="mig-sf" novalidate data-step="code">' + lbl("em", "البريد الإلكتروني", "E-mail")
        + '<input class="mig-fld" id="' + P + 'em" type="email" name="email" autocomplete="email" dir="ltr" readonly value="' + esc(email) + '">'
        + lbl("cd", "رمز الدخول", "Sign-in code")
        + '<input class="mig-fld mig-code" id="' + P + 'cd" type="text" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="40" required aria-describedby="' + P + 'h ' + P + 'er">'
        + status()
        + '<p class="mig-hint" id="' + P + 'h">' + esc(T("أرسلنا رمزاً من 6 أرقام إلى هذا البريد، صالحاً لمدة 10 دقائق. لم يصلك؟ تحقّق من مجلد الرسائل غير المرغوب فيها (Spam).", "We e-mailed you a 6-digit code, valid for 10 minutes. Can't find it? Check your spam folder.")) + "</p>"
        + '<button class="mig-go" type="submit">' + esc(T("دخول", "Sign in")) + "</button>"
        + '<div class="mig-row"><button type="button" class="mig-lnk" data-k="back">' + esc(T("تغيير البريد", "Change e-mail")) + '</button><button type="button" class="mig-lnk" id="' + P + 'ag" data-k="again"></button></div></form>';
      var f = host.querySelector("form"), inp = el("cd"), again = el("ag");
      function norm() { var v = asciiDigits(inp.value).replace(/\D/g, "").slice(0, 6); if (v !== inp.value) inp.value = v; return v; }
      function go() { if (f.getAttribute("aria-busy") === "true") return; if (f.requestSubmit) f.requestSubmit(); else { var ev = document.createEvent("Event"); ev.initEvent("submit", true, true); f.dispatchEvent(ev); } }
      tick(wait);
      inp.addEventListener("paste", function (e) {
        var t = ""; try { t = (e.clipboardData || window.clipboardData).getData("text") || ""; } catch (x) {}
        if (!t) return; e.preventDefault(); inp.value = pastedCode(t); inp.removeAttribute("aria-invalid"); if (inp.value.length === 6) go();
      });
      inp.addEventListener("input", function () { inp.removeAttribute("aria-invalid"); if (norm().length === 6) go(); });
      f.querySelector('[data-k="back"]').onclick = function () { pend(null); stepEmail(); };
      again.onclick = function () {
        if (again.disabled) return; again.disabled = true; say("");
        askCode(email).then(function (j) {
          if (!j || j.ok !== true) throw err("bad_response", T("لم يؤكّد الخادم إرسال الرمز.", "The server did not confirm the code was sent."));
          pend({ email: email, at: new Date().getTime() });
          if (gone) return; inp.value = ""; tick(); say(T("أرسلنا رمزاً جديداً إلى بريدك؛ استخدم أحدث رمز وصلك (الرمز السابق لم يعد يعمل).", "A new code is on its way; use the newest one (the previous code no longer works)."), true); focusLater(inp);
        }).catch(function (x) { if (gone) return; again.disabled = false; bad(errText(x)); });
      };
      f.addEventListener("submit", function (e) {
        e.preventDefault(); if (f.getAttribute("aria-busy") === "true") return;
        var v = norm(); say("");
        if (!/^\d{6}$/.test(v)) { bad(T("الرمز مكوّن من 6 أرقام.", "The code has 6 digits."), inp); return; }
        busy(f, true, T("جارٍ التحقق من الرمز…", "Checking the code…"));
        request("/auth/verify", { method: "POST", body: { email: email, code: v }, auth: false }).then(function (j) {
          if (!j || !j.token || !j.member) throw err("bad_response", T("لم يُرجع الخادم جلسة دخول.", "The server did not return a session."));
          pend(null); clearInterval(cdT); session(j); if (gone) return;
          step = "done"; busy(f, true, T("تم الدخول ✓", "Signed in ✓"));
          if (o.onDone) o.onDone(j.member, j);
        }, function (x) {
          if (gone) return; busy(f, false); bad(codeErr(x), inp); try { inp.select(); } catch (e2) {}
          /* not a paying member (owner 2026-12-04 «مفيش حساب من غير دفع»): the way to the registration, and no pending code to come back to */
          if (x && x.code === "not_registered") { pend(null); regLink(); }
        });
      });
      if (focus !== false) focusLater(inp);
    }
    var pd = pend(), age = pd ? new Date().getTime() - pd.at : -1;
    if (pd && !(age >= 0 && age < CODE_MS && RXM.test(pd.email))) { pend(null); pd = null; }
    if (pd && !o.note && (!email || email.toLowerCase() === pd.email.toLowerCase())) { email = pd.email; stepCode(RESEND_S - age / 1000, o.autofocus); }
    else stepEmail(o.note, o.autofocus);
    return {
      step: function () { return step; },
      reset: function (note, em) { if (em != null) email = String(em); pend(null); stepEmail(note); },
      destroy: function () { gone = true; clearInterval(cdT); }
    };
  }

  /* ---------- the sign-in dialog ---------- */
  var DLG = null;
  function trap(box, e) {
    if (e.key !== "Tab") return;
    var f = [].slice.call(box.querySelectorAll('button:not([disabled]),input:not([disabled]),a[href]')).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return; var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
  function open(opts) {
    opts = opts || {}; styles();
    if (DLG) return DLG.__p;
    var ret = document.activeElement, resolveF, rejectF, F = null;
    var p = new Promise(function (a, b) { resolveF = a; rejectF = b; });
    var d = document.createElement("div"); d.className = "mig-dlg"; d.setAttribute("dir", EN() ? "ltr" : "rtl"); d.setAttribute("lang", EN() ? "en" : "ar"); d.setAttribute("translate", "no");
    d.innerHTML = '<div class="mig-card" role="dialog" aria-modal="true" aria-labelledby="migLT" aria-describedby="migLD"><button type="button" class="x" aria-label="' + esc(T("إغلاق", "Close")) + '">✕</button>'
      + '<h2 class="mig-t" id="migLT">' + esc(opts.title || T("الدخول إلى المنصة", "Sign in to the platform")) + '</h2><p class="mig-sub" id="migLD">' + esc(opts.why || T("منصة صنع في قطر", "Made in Qatar Gate")) + '</p><div class="mig-host"></div></div>';
    DLG = d; d.__p = p; document.body.appendChild(d); document.documentElement.classList.add("mig-modal");
    var box = d.querySelector(".mig-card");
    function close(ok, m) {
      if (!DLG) return; DLG = null; if (F) F.destroy(); if (d.parentNode) d.parentNode.removeChild(d); document.documentElement.classList.remove("mig-modal");
      try { if (ret && ret.focus) ret.focus(); } catch (e) {}
      if (ok) resolveF(m); else rejectF(err("cancelled", "cancelled"));
    }
    d.addEventListener("click", function (e) { if (e.target === d || (e.target.closest && e.target.closest(".x"))) close(false); });
    d.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); close(false); } else trap(box, e); });
    F = signinForm(d.querySelector(".mig-host"), { email: opts.email || "", onDone: function (m) { setTimeout(function () { close(true, m); }, 350); toast(T("أهلاً بك، تم تسجيل الدخول.", "Welcome, you are signed in.")); } });
    return p;
  }
  function needLogin(why) { return token() && ME ? Promise.resolve(ME) : open({ why: why }); }

  /* ---------- header: «دخول المصانع» ---------- */
  function onDash() { return /(^|\/)dashboard(\.html)?$/.test(location.pathname); }
  function hdrBtn() { return document.querySelector('.hdr-acts a[href^="' + DASH + '"]'); }
  function label(m) { var s = (m && (m.company || m.name || m.email)) || ""; return s.length > 26 ? s.slice(0, 25) + "…" : s; }
  /* «التسجيل» is for companies not registered yet: hidden while signed in (only registered companies can sign in), unless the plan ended */
  function activeMember() { var k = planOf(ME); return !!(token() && ME && k !== "visitor" && !(ME.plan_until && Date.parse(ME.plan_until) < new Date().getTime())); }
  function registered() { return !!(token() && ME && !(planOf(ME) !== "visitor" && ME.plan_until && Date.parse(ME.plan_until) < new Date().getTime())); }
  /* «🎥 مستشارك @@ADVISOR_AR@@» in the header for a partner / strategic member whose plan is in force (advisor.html; the server checks again) */
  function paintJassim() {
    var acts = document.querySelector(".hdr-acts"); if (!acts) return;
    var b = acts.querySelector("a[data-mig-jassim]"), k = planOf(ME), on = activeMember() && (k === "partner" || k === "strategic") && !/(^|\/)advisor(\.html)?$/.test(location.pathname);
    if (on && !b) {
      b = document.createElement("a"); b.className = "btn btn-sm btn-green"; b.href = "advisor.html"; b.setAttribute("data-mig-jassim", "1"); b.setAttribute("translate", "no");
      b.innerHTML = '<img src="img/jassim.webp" alt="" width="22" height="22" style="width:22px;height:22px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-inline-end:6px">' + esc(T("مستشارك @@ADVISOR_AR@@", "Your advisor @@ADVISOR_EN@@"));
      acts.insertBefore(b, acts.firstChild);
    } else if (!on && b) b.parentNode.removeChild(b);
  }
  function paintReg() {
    paintJassim();
    var on = registered(), r = document.querySelectorAll('.hdr-acts a[href^="register.html"], .shk-reg'), i;
    for (i = 0; i < r.length; i++) r[i].style.display = on ? "none" : "";
  }
  function paintHeader() {
    paintReg();
    var a = hdrBtn(); if (!a) return;
    if (!a.hasAttribute("data-mig-login")) a.setAttribute("data-mig-login", "");
    if (token() && ME) { a.setAttribute("translate", "no"); a.classList.add("mig-chip"); a.setAttribute("data-mig-chg", "1"); a.textContent = "👤 " + (label(ME) || T("حسابي", "My account")); a.title = T("لوحة المصنع", "Factory dashboard") + " · " + (ME.email || ""); }
    else if (a.getAttribute("data-mig-chg")) { a.removeAttribute("data-mig-chg"); a.classList.remove("mig-chip"); a.removeAttribute("title"); a.textContent = T("دخول المصانع", "Factory login"); }
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest("a[data-mig-login]") : null;
    if (!a || token() || e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) return;
    if (onDash()) { e.preventDefault(); var i = document.querySelector("#lgHost input:not([readonly])"); if (i) i.focus(); return; }
    e.preventDefault();
    open({ title: T("دخول المصانع", "Factory sign-in") }).then(function () { location.href = DASH; }, function () {});
  });

  window.MIGAPI = {
    request: request, token: token, me: me, member: function () { return token() ? ME : null; }, save: save, logout: logout,
    active: activeMember, paintReg: paintReg, open: open, needLogin: needLogin, signin: signinForm, errText: errText, toast: toast, esc: esc
  };
  function boot() {
    paintHeader();
    if (token()) me().catch(function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
