/* data/partners.js — the «شراكات صناعية» page (partners.html, partners.part.py; owner 2026-12-31, ported from Made in Egypt Gate). Server:
   functions/_lib/partners.js under /api/me/partners* (the owner's switch, schema/partners.sql). Runs only once data/partners-on.js says the
   board is on. Three tabs: the board (live posts, anonymous: kind, sector, municipality — never the company), «انشر إعلاناً» (the post waits
   for the team's review), «إعلاناتي وطلباتي» (my posts with the join requests they received — accept / decline — and the requests I sent).
   ?tender=<this site's tender page> fills a tender alliance; #new / #mine / #<kind> open a tab. Every server string is escaped (h); Arabic
   first with the English twin (T). ES5, no dependencies besides data/mig-api.js and data/partners-on.js. */
(function () {
  "use strict";
  var W = window, D = document, A = W.MIGAPI, root = D.getElementById("ptApp");
  if (!root || !A || !W.MIGPARTNERS) return;
  function T(ar, en) { return W.MIGLANG === "en" ? en : ar; }
  function h(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function L(p) { return p ? T(p[0], p[1]) : ""; }
  /* the server's bilingual errors are "عربي / English": the visitor's half */
  function pick(e) { var m = String((e && e.error) || T("حدث خطأ، حاول مرة أخرى.", "Something went wrong, please try again.")), p = m.split(" / "); return p.length > 1 ? (W.MIGLANG === "en" ? p.slice(1).join(" / ") : p[0]) : m; }
  var KIND = { tender_alliance: ["🤝 تحالف لدخول مناقصة", "🤝 Tender alliance"], capacity_offer: ["🏭 طاقة إنتاجية متاحة", "🏭 Capacity available"], capacity_need: ["🏭 مطلوب طاقة إنتاجية", "🏭 Capacity needed"],
    export_agent: ["🌍 وكيل أو موزّع للتصدير", "🌍 Export agent / distributor"], expansion: ["📈 شريك توسعة", "📈 Expansion partner"] };
  var KINDS = ["tender_alliance", "capacity_offer", "capacity_need", "export_agent", "expansion"];
  var ST = { pending: ["بانتظار مراجعة الفريق", "Waiting for the team's review", "w"], live: ["منشور", "Live", "ok"], rejected: ["لم يُنشر", "Not published", "k"], closed: ["مغلق", "Closed", ""], expired: ["انتهى موعده", "Expired", ""],
    sent: ["أُرسل", "Sent", "w"], accepted: ["قُبل — سيعرّفكما فريق المنصة ببعض", "Accepted — the team will introduce you", "ok"], declined: ["اعتذر صاحب الإعلان", "Declined", ""], withdrawn: ["سُحب", "Withdrawn", ""] };
  var FIELD = { kind: ["نوع الشراكة", "Partnership kind"], title: ["العنوان", "Title"], body: ["التفاصيل", "Details"], needs: ["ما تحتاجه من الشريك", "What you need"], offers: ["ما تقدّمه", "What you bring"],
    sector: ["القطاع", "Sector"], region: ["البلدية", "Municipality"], closing: ["آخر موعد", "Deadline"], tender_ref: ["المناقصة", "The tender"], message: ["الرسالة", "Message"] };
  var SECT = W.PT_SECT || [], REG = W.PT_REG || [];
  function nameOf(list, slug) { for (var i = 0; i < list.length; i++) if (list[i][0] === slug) return T(list[i][1], list[i][2]); return slug || ""; }
  function opts(list, sel, any) { var o = '<option value="">' + h(any) + "</option>"; for (var i = 0; i < list.length; i++) o += '<option value="' + h(list[i][0]) + '"' + (list[i][0] === sel ? " selected" : "") + ">" + h(T(list[i][1], list[i][2])) + "</option>"; return o; }
  function kindOpts(sel, any) { var o = any ? '<option value="">' + h(any) + "</option>" : ""; for (var i = 0; i < KINDS.length; i++) o += '<option value="' + KINDS[i] + '"' + (KINDS[i] === sel ? " selected" : "") + ">" + h(L(KIND[KINDS[i]])) + "</option>"; return o; }
  function day(s) { return String(s || "").slice(0, 10); }
  function chip(t, c) { return '<span class="ptchip' + (c ? " " + c : "") + '">' + h(t) + "</span>"; }
  function stat(k) { var s = ST[k] || [k, k, ""]; return chip(L(s), s[2]); }
  function msg(cls, t) { return '<p class="ptst ' + cls + '">' + t + "</p>"; }
  function qs(k) { var m = new RegExp("[?&]" + k + "=([^&#]*)").exec(W.location.search); try { return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : ""; } catch (e) { return ""; } }
  function fv(f, n) { var x = f.elements[n]; return x ? String(x.value || "") : ""; }
  /* only this site's tender pages (the server checks it again) */
  function tenderOk(t) { return /^\/opportunity#[a-z0-9_-]{1,80}$/.test(t) ? t : ""; }
  var S = { tab: "board", f: { kind: "", sector: "", region: "", q: "" }, state: null, tender: tenderOk(qs("tender")) };
  var H0 = (W.location.hash || "").replace("#", "");
  if (H0 === "new" || H0 === "mine") S.tab = H0;
  else if (H0 === "tender_alliance" || H0 === "export_agent" || H0 === "expansion") S.f.kind = H0;
  else if (H0 === "capacity") S.f.kind = "capacity_offer";
  if (S.tender) S.tab = "new";

  function shell(inner) {
    var tabs = [["board", T("لوحة الشراكات", "The board")], ["new", T("➕ انشر إعلاناً", "➕ Post")], ["mine", T("إعلاناتي وطلباتي", "My posts & requests")]], b = "";
    for (var i = 0; i < tabs.length; i++) b += '<button type="button" role="tab" data-tab="' + tabs[i][0] + '" aria-selected="' + (S.tab === tabs[i][0]) + '">' + h(tabs[i][1]) + "</button>";
    var st = S.state, lim = "";
    if (st && st.paid) lim = '<p class="ptnote">' + h(st.allowance < 0 ? T("إعلاناتك هذا الشهر: بلا حد", "Your posts this month: unlimited") : st.allowance === 0 ? T("باقتك لا تشمل إعلانات الشراكة", "Your plan has no partnership posts")
      : T("إعلاناتك هذا الشهر: " + st.used + " من " + st.allowance, "Your posts this month: " + st.used + " of " + st.allowance)) + "</p>";
    root.innerHTML = '<section class="ptc"><div class="pttabs" role="tablist">' + b + "</div>" + lim + '<div id="ptIn">' + inner + "</div>"
      + '<p class="ptnote">' + h(T("قواعد اللوحة: لا أرقام هواتف ولا عناوين بريد ولا روابط في الإعلانات والرسائل، ولا وعود بأرباح أو عوائد. أسماء الشركات لا تظهر؛ عندما يقبل صاحب الإعلان طلباً، يعرّف فريق المنصة الطرفين ببعض. المنصة ليست طرفاً في أي اتفاق بينكما.",
        "Board rules: no phone numbers, e-mails or links in posts and messages, and no promised profits or returns. Company names are not shown; once a poster accepts a request, the platform team introduces the two sides. The platform is not a party to any agreement between you.")) + "</p></section>";
  }
  function setIn(x) { var e = D.getElementById("ptIn"); if (e) e.innerHTML = x; }
  function signin() { return msg("info", h(T("سجّل الدخول بحساب شركتك لترى إعلانات الشراكة وتنشر إعلانك.", "Sign in with your company account to see partnership posts and publish yours."))) + '<p><button class="ptbtn" type="button" data-act="login">' + h(T("تسجيل الدخول", "Sign in")) + "</button></p>"; }
  function plans() { return msg("warn", h(T("«شراكات صناعية» متاحة في باقات العضوية المدفوعة.", "«Industrial partnerships» come with the paid membership plans."))) + '<p><a class="ptbtn" href="/register">' + h(T("اطّلع على الباقات", "See the plans")) + "</a></p>"; }
  function errMsg(e) {
    var c = e && e.code;
    if (c === "unauthorized") return signin();
    if (c === "feature_off" || c === "partners_off") return msg("info", h(T("هذه الخدمة غير متاحة الآن.", "This service is not available right now.")));
    if (c === "plan") return plans();
    var er = e && e.body && e.body.errors && e.body.errors[0], fl = er && FIELD[er.field] ? " (" + h(L(FIELD[er.field])) + ")" : "";
    return msg("err", h(pick(e)) + fl);
  }

  /* ---------- the board ---------- */
  function card(p) {
    var act = p.own ? chip(T("إعلانك", "Your post"), "ok") : p.asked ? chip(T("أرسلت طلباً", "Request sent"), "ok") : '<button class="ptbtn" type="button" data-act="ask" data-id="' + h(p.id) + '">' + h(T("اطلب الانضمام", "Ask to join")) + "</button>";
    return '<article class="ptp"><div class="ptmeta">' + chip(L(KIND[p.kind]) || p.kind, "k") + (p.sector ? chip(nameOf(SECT, p.sector)) : "") + (p.region ? chip(nameOf(REG, p.region)) : "") + "</div>"
      + '<h3 dir="auto">' + h(p.title) + '</h3><p dir="auto">' + h(p.body) + "</p>"
      + (p.needs || p.offers ? '<dl class="ptkv">' + (p.needs ? "<dt>" + h(T("يحتاج", "Needs")) + '</dt><dd dir="auto">' + h(p.needs) + "</dd>" : "") + (p.offers ? "<dt>" + h(T("يقدّم", "Brings")) + '</dt><dd dir="auto">' + h(p.offers) + "</dd>" : "") + "</dl>" : "")
      + '<div class="ptmeta">' + h(T("مصنع عضو في المنصة", "A member factory")) + " · " + h(T("نُشر ", "Posted ")) + '<span dir="ltr">' + h(day(p.created_at)) + "</span>" + (p.closing ? " · " + h(T("آخر موعد ", "Closes ")) + '<span dir="ltr">' + h(p.closing) + "</span>" : "")
      + (tenderOk(p.tender_ref) ? ' · <a href="' + h(p.tender_ref) + '">' + h(T("صفحة المناقصة", "The tender page")) + "</a>" : "") + "</div>"
      + '<div class="pta" id="pa-' + h(p.id) + '">' + act + "</div></article>";
  }
  function board() {
    var f = S.f;
    var flt = '<form class="ptflt" data-act="filter"><input type="search" name="q" value="' + h(f.q) + '" placeholder="' + h(T("ابحث بكلمة: محولات، تغليف، أدوية…", "Search a word: transformers, packaging…")) + '" aria-label="' + h(T("بحث", "Search")) + '">'
      + '<select name="kind" aria-label="' + h(T("النوع", "Kind")) + '">' + kindOpts(f.kind, T("كل الأنواع", "All kinds")) + "</select>"
      + '<select name="sector" aria-label="' + h(T("القطاع", "Sector")) + '">' + opts(SECT, f.sector, T("كل القطاعات", "All sectors")) + "</select>"
      + '<select name="region" aria-label="' + h(T("البلدية", "Municipality")) + '">' + opts(REG, f.region, T("كل البلديات", "All municipalities")) + "</select></form>";
    shell(flt + '<div id="ptList">' + msg("info", h(T("جارٍ التحميل…", "Loading…"))) + "</div>");
    var q = []; for (var k in f) if (f.hasOwnProperty(k) && f[k]) q.push(k + "=" + encodeURIComponent(f[k]));
    A.request("/me/partners/board" + (q.length ? "?" + q.join("&") : "")).then(function (j) {
      S.state = j.state || S.state;
      var el = D.getElementById("ptList"); if (!el || S.tab !== "board") return;
      if (j.locked) { el.innerHTML = msg("warn", h(T("المنشور الآن: " + (j.count || 0) + " إعلان شراكة. اللوحة متاحة في باقات العضوية المدفوعة.", (j.count || 0) + " partnership posts are live. The board comes with the paid membership plans."))) + '<p><a class="ptbtn" href="/register">' + h(T("اطّلع على الباقات", "See the plans")) + "</a></p>"; return; }
      var it = j.items || [];
      el.innerHTML = it.length ? '<div class="ptl">' + it.map(card).join("") + "</div>" : msg("info", h(T("لا توجد إعلانات بهذه الشروط الآن. انشر إعلانك، وتطلب المصانع المناسبة الانضمام.", "No posts match right now. Publish your own, and fitting factories can ask to join.")));
    }, function (e) { var el = D.getElementById("ptList"); if (el) el.innerHTML = errMsg(e); });
  }
  function ask(id) {
    var box = D.getElementById("pa-" + id); if (!box) return;
    box.innerHTML = '<form class="ptf" data-act="send" data-id="' + h(id) + '" style="width:100%"><label class="full">' + h(T("رسالتك لصاحب الإعلان: ماذا تقدّم شركتك لهذه الشراكة؟", "Your message to the poster: what does your company bring to this partnership?"))
      + '<textarea name="message" maxlength="800" required dir="auto"></textarea></label><div class="full" id="pm-' + h(id) + '"></div><div class="pta full"><button class="ptbtn" type="submit">' + h(T("أرسل الطلب", "Send the request")) + '</button><button class="ptbtn l" type="button" data-act="board">' + h(T("إلغاء", "Cancel")) + "</button></div></form>";
  }

  /* ---------- a new post ---------- */
  function form() {
    var st = S.state;
    if (st && st.allowance === 0) { shell(plans()); return; }
    var t = S.tender, kind = t ? "tender_alliance" : (S.f.kind || "tender_alliance");
    shell('<form class="ptf" data-act="post">'
      + (t ? '<p class="full ptst info">' + h(T("الإعلان مرتبط بهذه المناقصة: ", "This post is linked to this tender: ")) + '<a href="' + h(t) + '" dir="ltr">' + h(t) + "</a></p>" : "")
      + "<label>" + h(L(FIELD.kind)) + '<select name="kind" required>' + kindOpts(kind) + "</select></label>"
      + "<label>" + h(T("آخر موعد (اختياري — موعد إغلاق المناقصة)", "Deadline (optional — the tender's closing day)")) + '<input type="date" name="closing" dir="ltr"></label>'
      + '<label class="full">' + h(L(FIELD.title)) + '<input name="title" maxlength="120" required dir="auto" placeholder="' + h(T("مثال: تحالف لمناقصة توريد كابلات ومحولات", "e.g. An alliance for a cables and transformers tender")) + '"></label>'
      + '<label class="full">' + h(L(FIELD.body)) + '<textarea name="body" maxlength="2000" required dir="auto" placeholder="' + h(T("اشرح الفرصة: المطلوب، والكميات، والشروط المهمة.", "Explain the opportunity: what is needed, quantities, key conditions.")) + '"></textarea></label>'
      + "<label>" + h(T("ما تحتاجه من الشريك", "What you need from the partner")) + '<textarea name="needs" maxlength="600" dir="auto"></textarea></label>'
      + "<label>" + h(T("ما تقدّمه أنت", "What you bring")) + '<textarea name="offers" maxlength="600" dir="auto"></textarea></label>'
      + "<label>" + h(L(FIELD.sector)) + '<select name="sector">' + opts(SECT, "", T("— اختر —", "— choose —")) + "</select></label>"
      + "<label>" + h(L(FIELD.region)) + '<select name="region">' + opts(REG, "", T("— اختر —", "— choose —")) + "</select></label>"
      + '<div class="full" id="ptMsg"></div><div class="pta full"><button class="ptbtn" type="submit">' + h(T("أرسل الإعلان للمراجعة", "Send the post for review")) + "</button></div>"
      + '<p class="ptnote full">' + h(T("يراجع فريق المنصة الإعلان قبل نشره. اسم شركتك لا يظهر على اللوحة.", "The platform team reviews the post before it goes live. Your company's name is not shown on the board.")) + "</p></form>");
  }

  /* ---------- mine ---------- */
  function mine() {
    shell(msg("info", h(T("جارٍ التحميل…", "Loading…"))));
    A.request("/me/partners").then(function (j) {
      S.state = j.state || S.state; if (S.tab !== "mine") return;
      shell("");
      var out = "<h3>" + h(T("إعلاناتي", "My posts")) + "</h3>", ps = j.posts || [], sent = j.sent || [];
      if (!ps.length) out += msg("info", h(T("لم تنشر إعلانات بعد.", "You have not posted yet.")));
      else out += '<div class="ptl">' + ps.map(function (p) {
        var rq = (p.requests || []).map(function (r) {
          return '<div class="ptreq"><div class="ptmeta">' + stat(r.status) + ' · <span dir="ltr">' + h(day(r.created_at)) + "</span>" + (r.company ? ' · <b dir="auto">' + h(r.company) + "</b>" : "") + '</div><p dir="auto">' + h(r.message) + "</p>"
            + (r.status === "sent" ? '<div class="pta"><button class="ptbtn" type="button" data-act="acc" data-id="' + h(r.id) + '">' + h(T("✓ اقبل", "✓ Accept")) + '</button><button class="ptbtn l" type="button" data-act="dec" data-id="' + h(r.id) + '">' + h(T("اعتذر", "Decline")) + "</button></div>" : "") + "</div>";
        }).join("");
        return '<article class="ptp"><div class="ptmeta">' + chip(L(KIND[p.kind]) || p.kind, "k") + stat(p.status) + '</div><h3 dir="auto">' + h(p.title) + "</h3>"
          + (p.review_note ? msg("err", h(T("سبب عدم النشر: ", "Reason: ")) + h(p.review_note)) : "")
          + '<div class="ptmeta">' + h(T("حتى ", "Until ")) + '<span dir="ltr">' + h(day(p.expires_at)) + "</span></div>"
          + (rq || '<p class="ptnote">' + h(T("لا توجد طلبات انضمام بعد.", "No join requests yet.")) + "</p>")
          + '<div class="pta">' + (p.status === "live" || p.status === "pending" ? '<button class="ptbtn l" type="button" data-act="close" data-id="' + h(p.id) + '">' + h(T("أغلق الإعلان", "Close the post")) + "</button>" : "")
          + '<button class="ptbtn l" type="button" data-act="del" data-id="' + h(p.id) + '">' + h(T("احذف", "Delete")) + "</button></div></article>";
      }).join("") + "</div>";
      out += "<h3>" + h(T("طلبات أرسلتها", "Requests I sent")) + "</h3>";
      out += sent.length ? '<div class="ptl">' + sent.map(function (r) {
        return '<article class="ptp"><div class="ptmeta">' + chip(L(KIND[r.kind]) || r.kind || "—", "k") + stat(r.status) + '</div><h3 dir="auto">' + h(r.title || T("(أُغلق الإعلان)", "(the post was closed)")) + '</h3><p dir="auto">' + h(r.message) + "</p>"
          + (r.status === "sent" ? '<div class="pta"><button class="ptbtn l" type="button" data-act="wd" data-id="' + h(r.id) + '">' + h(T("اسحب الطلب", "Withdraw")) + "</button></div>" : "") + "</article>";
      }).join("") + "</div>" : msg("info", h(T("لم ترسل طلبات انضمام.", "You have not sent join requests.")));
      setIn(out);
    }, function (e) { shell(errMsg(e)); });
  }

  function go(tab) { S.tab = tab; if (tab === "board") board(); else if (tab === "new") form(); else mine(); }
  function after(p, ok) { p.then(function () { if (ok) ok(); }, function (e) { W.alert(pick(e)); }); }
  root.addEventListener("click", function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest("[data-tab],[data-act]") : null;
    if (!b || b.tagName === "FORM") return;
    var tab = b.getAttribute("data-tab"), act = b.getAttribute("data-act"), id = b.getAttribute("data-id");
    if (tab) { go(tab); return; }
    if (act === "login") { A.open({ why: T("سجّل الدخول لاستخدام «شراكات صناعية»", "Sign in to use «Industrial partnerships»") }).then(function () { go(S.tab); }, function () {}); return; }
    if (act === "board") { board(); return; }
    if (act === "ask") { ask(id); return; }
    if (act === "acc" && W.confirm(T("تقبل هذا الطلب؟ سيتواصل فريق المنصة معكما ليعرّفكما ببعض.", "Accept this request? The platform team will contact you both to introduce you."))) after(A.request("/me/partners/requests/" + id, { method: "POST", body: { action: "accept" } }), mine);
    if (act === "dec" && W.confirm(T("تعتذر عن هذا الطلب؟", "Decline this request?"))) after(A.request("/me/partners/requests/" + id, { method: "POST", body: { action: "decline" } }), mine);
    if (act === "wd" && W.confirm(T("تسحب طلبك؟", "Withdraw your request?"))) after(A.request("/me/partners/requests/" + id, { method: "POST", body: { action: "withdraw" } }), mine);
    if (act === "close" && W.confirm(T("تغلق الإعلان؟ سيختفي من اللوحة.", "Close the post? It leaves the board."))) after(A.request("/me/partners/" + id, { method: "POST", body: { action: "close" } }), mine);
    if (act === "del" && W.confirm(T("تحذف الإعلان من صفحتك؟", "Delete the post from your page?"))) after(A.request("/me/partners/" + id, { method: "DELETE" }), mine);
  });
  root.addEventListener("change", function (ev) {
    var f = ev.target && ev.target.form;
    if (f && f.getAttribute("data-act") === "filter") { S.f.kind = fv(f, "kind"); S.f.sector = fv(f, "sector"); S.f.region = fv(f, "region"); S.f.q = fv(f, "q"); board(); }
  });
  root.addEventListener("submit", function (ev) {
    var f = ev.target, act = f.getAttribute("data-act"); ev.preventDefault();
    if (act === "filter") { S.f.q = fv(f, "q"); S.f.kind = fv(f, "kind"); S.f.sector = fv(f, "sector"); S.f.region = fv(f, "region"); board(); return; }
    var btn = f.querySelector("button[type=submit]"); if (btn) btn.disabled = true;
    var done = function () { if (btn) btn.disabled = false; };
    if (act === "send") {
      var pid = f.getAttribute("data-id");
      A.request("/me/partners/" + pid + "/request", { method: "POST", body: { message: fv(f, "message") } }).then(function () {
        var box = D.getElementById("pa-" + pid); if (box) box.innerHTML = msg("ok", h(T("أُرسل طلبك ✓ — يصلك بريد عندما يرد صاحب الإعلان.", "Your request was sent ✓ — you will get an e-mail when the poster answers.")));
      }, function (e) { done(); var m = D.getElementById("pm-" + pid); if (m) m.innerHTML = errMsg(e); });
      return;
    }
    if (act === "post") {
      var body = { kind: fv(f, "kind"), title: fv(f, "title"), body: fv(f, "body"), needs: fv(f, "needs"), offers: fv(f, "offers"), sector: fv(f, "sector"), region: fv(f, "region"), closing: fv(f, "closing"), tender_ref: S.tender || "" };
      A.request("/me/partners", { method: "POST", body: body }).then(function (j) {
        S.state = j.state || S.state; S.tender = "";
        shell(msg("ok", h(T("أُرسل إعلانك للمراجعة ✓ — يصلك بريد عندما ينشره الفريق.", "Your post was sent for review ✓ — you will get an e-mail when the team publishes it."))) + '<p><button class="ptbtn l" type="button" data-tab="mine">' + h(T("إعلاناتي", "My posts")) + "</button></p>");
      }, function (e) { done(); var m = D.getElementById("ptMsg"); if (m) m.innerHTML = errMsg(e); });
    }
  });
  W.MIGPARTNERS.on(function (on) {
    if (!on) return;   /* off: data/partners-on.js shows the short notice ([data-pt-off]) and nothing else */
    if (!A.token()) { shell(signin()); return; }
    go(S.tab);
  });
})();
