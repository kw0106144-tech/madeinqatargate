/* data/orders.js — «الطلبيات» on the tracking page (track.html#<ref>&t=<token>, the link of the buyer's own e-mails; owner decision
   2026-11-29, functions/_lib/orders.js). window.MIGORDERS.mount(el, {ref, t}) draws, from the server's answer only:
     - the quotes on the request (each sent by a REGISTERED member from his factory dashboard): «✅ الموافقة على العرض» / «✋ رفض»;
     - the purchase order once a quote is accepted (PO-<ref>, its printable page and PDF), the steps «صدر أمر الشراء → تم الشحن / جاري
       التسليم → تم التسليم → تم الاستلام», the buyer's «📦 تم الاستلام» button, then the ratings of the supplier and the platform (1–5 + comment).
     - «رسالة للمورّد» (owner 2026-12-03, functions/_lib/relay.js): under each quote the thread with its supplier (data/relay.js draws it;
       POST …/messages {thread, text}); a supplier who answered without a price gets his thread under «رسائل مع المورّدين».
   API: GET /api/inquiries/<ref>/orders?t= · POST …/quotes/<id>/accept|decline · POST …/received · POST …/rate · POST …/messages. Without the tables
   (503 orders_off) or without a valid token (404) nothing is drawn. Prices and names are the server's; every server string is escaped.
   Arabic first with the English twin (T). ES5. */
(function () {
  "use strict";
  var W = window;
  var BRAND = { ar: "منصة صنع في قطر", en: "Made in Qatar Gate" };
  function T(a, e) { return W.MIGLANG === "en" ? e : a; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function day(s) { return String(s || "").slice(0, 10); }
  function errMsg(e) {
    var m = e && e.error ? String(e.error) : "";
    if (m && m.indexOf(" / ") > 0) { var p = m.split(" / "); return W.MIGLANG === "en" ? p.slice(1).join(" / ") : p[0]; }
    return m || T("حدث خطأ، حاول مرة أخرى.", "Something went wrong, please try again.");
  }
  function api(path, body) {
    var o = { method: body ? "POST" : "GET", headers: { Accept: "application/json" }, cache: "no-store", credentials: "same-origin" };
    if (body) { o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(body); }
    return fetch("/api" + path, o).then(function (r) { return r.json().then(function (j) { if (!r.ok) { j = j || {}; j.status = r.status; throw j; } return j; }, function () { throw { status: r.status, code: "offline" }; }); });
  }
  var CSS = ".mo{display:flex;flex-direction:column;gap:12px;margin-bottom:18px}.mo h3{font-size:1.05rem;font-weight:800;margin:4px 0 0}.mo .mo-q{border:1px solid var(--line,#ddd);border-radius:14px;padding:12px 14px;background:var(--surface,#fff);display:flex;flex-direction:column;gap:8px}"
    + ".mo .mo-q.on{border-color:var(--green,#5E0F27);box-shadow:0 0 0 3px rgba(0,90,43,.12)}.mo .mo-h{display:flex;flex-wrap:wrap;gap:6px 12px;justify-content:space-between;align-items:center}.mo .mo-h b{font-size:.98rem;overflow-wrap:anywhere}"
    + ".mo .mo-p{font-size:1.25rem;font-weight:900;color:var(--green,#5E0F27)}.mo .mo-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;font-size:.86rem}.mo .mo-kv div{background:var(--sunken,#f5f5f5);border-radius:10px;padding:6px 10px;overflow-wrap:anywhere}"
    + ".mo .mo-kv span{display:block;color:var(--muted,#666);font-size:.74rem}.mo .mo-n{white-space:pre-line;background:var(--sunken,#f5f5f5);border-radius:10px;padding:8px 10px;font-size:.9rem;overflow-wrap:anywhere}"
    + ".mo .mo-b{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.mo .mo-t{display:inline-block;border-radius:99px;padding:1px 10px;font-size:.78rem;font-weight:800;background:var(--sunken,#eee);color:var(--muted,#555)}"
    + ".mo .mo-t.ok{background:#E3F7EA;color:#0B6B35}.mo .mo-t.w{background:#FFF4D6;color:#7A5A00}.mo .mo-t.x{background:#FDECEC;color:#B42318}.mo .mo-box{background:var(--sunken,#f5f5f5);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}"
    + ".mo textarea{font:inherit;width:100%;box-sizing:border-box;border:1px solid var(--line,#ddd);border-radius:10px;padding:8px 10px;min-height:60px;background:var(--surface,#fff)}"
    + ".mo .mo-er{color:#B42318;font-weight:700;font-size:.88rem;margin:0}.mo .mo-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:6px}"
    + ".mo .mo-steps li{border:1px solid var(--line,#ddd);border-radius:10px;padding:8px;font-size:.8rem;text-align:center;color:var(--muted,#666);display:flex;flex-direction:column;gap:2px}.mo .mo-steps li.on{border-color:var(--green,#5E0F27);background:#E8F4EC;color:var(--green,#5E0F27);font-weight:800}"
    + ".mo .mo-stars{display:flex;gap:4px;flex-wrap:wrap;direction:ltr}.mo .mo-stars label{cursor:pointer;font-size:1.6rem;line-height:1;color:#c9c9c9;padding:2px;position:relative}.mo .mo-stars input{position:absolute;opacity:0;width:1px;height:1px}"
    + ".mo .mo-stars label.on{color:#C09300}.mo .mo-stars input:focus-visible+span{outline:2px solid var(--green,#5E0F27);border-radius:4px}.mo .mo-rf{display:flex;flex-direction:column;gap:6px;font-weight:700;font-size:.9rem;border:0;padding:0;margin:0}"
    + ".mo-toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:#1f2937;color:#fff;padding:10px 16px;border-radius:12px;z-index:99;font-weight:700;max-width:90vw}"
    + "@media (max-width:560px){.mo .mo-steps{grid-template-columns:1fr 1fr}.mo .mo-b .btn{flex:1 1 auto;justify-content:center;text-align:center}}";
  function css() { if (document.getElementById("mo-css")) return; var s = document.createElement("style"); s.id = "mo-css"; s.textContent = CSS; document.head.appendChild(s); }
  function toast(m) { var t = document.createElement("div"); t.className = "mo-toast"; t.setAttribute("role", "status"); t.textContent = m; document.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3200); }

  var STEPS = [["issued", "📄", "صدر أمر الشراء", "Purchase order issued", "issued_at"], ["shipped", "🚚", "تم الشحن / جاري التسليم", "Shipped / being delivered", "shipped_at"], ["delivered", "📦", "تم التسليم", "Delivered", "delivered_at"], ["received", "✅", "تم الاستلام", "Received", "received_at"]];
  var RANK = { issued: 0, shipped: 1, delivered: 2, received: 3 };
  function kv(rows) { rows = rows.filter(function (r) { return r[1]; }); return rows.length ? '<div class="mo-kv">' + rows.map(function (r) { return "<div><span>" + r[0] + '</span><bdi dir="auto">' + esc(r[1]) + "</bdi></div>"; }).join("") + "</div>" : ""; }
  function stars(n) { var s = ""; for (var i = 1; i <= 5; i++) s += i <= n ? "★" : "☆"; return '<span aria-label="' + esc(T(n + " من 5", n + " of 5")) + '">' + s + "</span>"; }
  function quoteCard(q) {
    var tag = q.decision === "accepted" ? '<span class="mo-t ok">' + T("✓ وافقت عليه", "✓ Accepted") + "</span>" : q.decision === "declined" ? '<span class="mo-t x">' + T("رفضته", "Declined") + "</span>" : q.expired ? '<span class="mo-t w">' + T("انتهت صلاحيته", "Validity passed") + "</span>" : "";
    var h = '<div class="mo-q' + (q.decision === "accepted" ? " on" : "") + '"><div class="mo-h"><div><b dir="auto">' + esc(q.from) + '</b><br><small class="muted">' + T("عضو مسجّل في المنصة", "Registered member") + " · " + esc(day(q.created_at)) + "</small></div>" + tag + "</div>"
      + (q.price ? '<div class="mo-p"><bdi dir="ltr">' + esc(q.price) + " " + esc(q.currency || "") + "</bdi></div>" : "")
      + kv([[T("أقل كمية", "Minimum order"), q.moq], [T("مدة التوريد", "Lead time"), q.lead_time], [T("العرض ساري حتى", "Valid until"), q.validity]])
      + (q.note ? '<div class="mo-n" dir="auto">' + esc(q.note) + "</div>" : "")
      + (q.decision === "declined" && q.decline_reason ? '<small class="muted">' + T("سببك: ", "Your reason: ") + esc(q.decline_reason) + "</small>" : "");
    if (q.can_accept) h += '<div class="mo-b"><button type="button" class="btn btn-green btn-sm" data-mo="acc" data-id="' + esc(q.id) + '">✅ ' + T("الموافقة على العرض", "Accept this quote") + '</button><button type="button" class="btn btn-line btn-sm" data-mo="dec" data-id="' + esc(q.id) + '">✋ ' + T("رفض", "Decline") + "</button></div>";
    return h + '<p class="mo-er" role="alert" hidden></p></div>';
  }
  function starIn(name, label) {
    var s = '<fieldset class="mo-rf"><legend>' + label + '</legend><div class="mo-stars" role="radiogroup">';
    for (var i = 1; i <= 5; i++) s += '<label title="' + esc(T(i + " من 5", i + " of 5")) + '"><input type="radio" name="' + name + '" value="' + i + '" aria-label="' + esc(T(i + " من 5", i + " of 5")) + '"><span aria-hidden="true">★</span></label>';
    return s + "</div></fieldset>";
  }
  function rateForm() {
    return '<form class="mo-box" data-mo-rate novalidate><b>' + T("قيّم الطلبية", "Rate the order") + "</b>"
      + starIn("ss", T("المورّد", "The supplier")) + '<label class="mo-rf">' + T("تعليق على المورّد (اختياري)", "Comment on the supplier (optional)") + '<textarea name="sc" maxlength="1000" dir="auto"></textarea></label>'
      + starIn("ps", T(BRAND.ar, BRAND.en)) + '<label class="mo-rf">' + T("تعليق على المنصة (اختياري)", "Comment on the platform (optional)") + '<textarea name="pc" maxlength="1000" dir="auto"></textarea></label>'
      + '<small class="muted">' + T("تقييمك للمورّد يصل إلى المورّد وإدارة المنصة، وتقييمك للمنصة لإدارة المنصة فقط. لا تكتب أرقام هواتف أو بريداً أو روابط.", "Your rating of the supplier reaches the supplier and the platform team; your rating of the platform reaches the platform team only. No phone numbers, e-mail addresses or links.") + "</small>"
      + '<p class="mo-er" role="alert" hidden></p><div class="mo-b"><button type="submit" class="btn btn-green btn-sm">⭐ ' + T("أرسل التقييم", "Send the rating") + "</button></div></form>";
  }
  function orderCard(o) {
    var r = RANK[o.status] || 0, t = o.terms || {};
    var h = '<div class="mo-q on"><div class="mo-h"><div><b>' + T("أمر الشراء ", "Purchase order ") + '<bdi dir="ltr">' + esc(o.po_no) + '</bdi></b><br><small class="muted">' + esc(day(o.issued_at)) + " · " + T("المورّد: ", "Supplier: ") + '<bdi dir="auto">' + esc(o.supplier_name) + "</bdi></small></div>"
      + '<span class="mo-t ok">' + esc(T(STEPS[r][2], STEPS[r][3])) + "</span></div>"
      + '<ol class="mo-steps">' + STEPS.map(function (s, i) { return '<li class="' + (i <= r ? "on" : "") + '"><span aria-hidden="true">' + s[1] + "</span>" + esc(T(s[2], s[3])) + (o[s[4]] ? "<small>" + esc(day(o[s[4]])) + "</small>" : "") + "</li>"; }).join("") + "</ol>"
      + (o.price ? '<div class="mo-p"><bdi dir="ltr">' + esc(o.price) + " " + esc(o.currency || "") + "</bdi></div>" : "")
      + kv([[T("الموضوع", "Subject"), o.about], [T("مدة التوريد", "Lead time"), t.lead_time], [T("التسليم", "Delivery"), t.city]])
      + (o.ship_note ? '<div class="mo-n" dir="auto">' + T("ملاحظة المورّد: ", "Supplier's note: ") + esc(o.ship_note) + "</div>" : "")
      + '<div class="mo-b">' + (o.url ? '<a class="btn btn-line btn-sm" href="' + esc(o.url) + '" target="_blank" rel="noopener">📄 ' + T("أمر الشراء (للطباعة)", "Purchase order (printable)") + "</a>" : "") + (o.pdf_url ? '<a class="btn btn-line btn-sm" href="' + esc(o.pdf_url) + '" target="_blank" rel="noopener">PDF</a>' : "") + "</div>";
    if (o.status !== "received") h += '<div class="mo-box"><b>' + T("هل وصلتك الطلبية؟", "Did the order reach you?") + '</b><small class="muted">' + T("عندما تستلم الطلبية كاملة اضغط «تم الاستلام»، ثم قيّم المورّد والمنصة.", "Once you have received the whole order press «Received», then rate the supplier and the platform.") + '</small><div class="mo-b"><button type="button" class="btn btn-green btn-sm" data-mo="rcv">📦 ' + T("تم الاستلام", "Received") + "</button></div></div>";
    else if (!o.rated) h += rateForm();
    else if (o.rating) h += '<div class="mo-box"><b>' + T("تقييمك — شكراً لك!", "Your rating — thank you!") + "</b><div>" + T("المورّد: ", "Supplier: ") + stars(o.rating.supplier_stars) + (o.rating.supplier_comment ? ' <small dir="auto">' + esc(o.rating.supplier_comment) + "</small>" : "") + "</div>"
      + (o.rating.platform_stars ? "<div>" + T("المنصة: ", "Platform: ") + stars(o.rating.platform_stars) + (o.rating.platform_comment ? ' <small dir="auto">' + esc(o.rating.platform_comment) + "</small>" : "") + "</div>" : "") + "</div>";
    return h + '<p class="mo-er" role="alert" hidden></p></div>';
  }
  /* the message box of one thread (data/relay.js); "" when the relay is not on or the script did not load */
  function thr(j, id, used) {
    if (!id || !W.MIGRELAY) return "";
    var t = null; (j.threads || []).forEach(function (x) { if (x.id === id) t = x; });
    if (!t) return "";
    used[id] = 1;
    return W.MIGRELAY.box(t, { side: "buyer", key: t.id, other: t.from });
  }
  function view(j) {
    var used = {};
    var qs = j.quotes || [], latest = qs.filter(function (q) { return q.latest || q.decision === "accepted"; }), older = qs.filter(function (q) { return !q.latest && q.decision !== "accepted"; });
    var h = '<div class="mo card2" translate="no"><h2>📦 ' + T("طلبك ", "Your request ") + '<bdi dir="ltr">' + esc(j.ref) + "</bdi></h2>";
    /* the product / items asked for (the buyer's own request) */
    var its = j.items || [];
    if (its.length) h += '<div class="mo-n"><b>' + T("الأصناف المطلوبة", "Requested items") + " (" + its.length + ')</b><ol style="margin:4px 0 0;padding-inline-start:22px">' + its.map(function (it) { return '<li dir="auto">' + esc(it.name) + (it.qty ? " — " + esc(it.qty + (it.unit ? " " + it.unit : "")) : "") + "</li>"; }).join("") + "</ol></div>";
    else if (j.about) h += '<div class="mo-n"><b>' + T("المنتج المطلوب: ", "Product: ") + '</b><bdi dir="auto">' + esc(j.about) + "</bdi></div>";
    if (j.order) h += "<h3>" + T("الطلبية", "The order") + "</h3>" + orderCard(j.order);
    if (latest.length) {
      h += "<h3>💰 " + T("عروض الأسعار على طلبك", "Quotes on your request") + " (" + latest.length + ")</h3>";
      if (j.can_accept) h += '<p class="muted" style="margin:0">' + T("هذه العروض من مصانع وشركات مسجّلة في المنصة، أرسلتها من لوحة المصنع. وافق على العرض المناسب فترسل المنصة أمر شراء إلى المورّد وإليك على البريد — عرض واحد فقط لكل طلب.", "These quotes come from factories and companies registered on the platform, sent from their dashboard. Accept the one that suits you and the platform sends a purchase order to the supplier and to you by e-mail — one quote per request.") + "</p>";
      h += latest.map(function (q) { return quoteCard(q) + thr(j, q.thread_id, used); }).join("");
      if (older.length) h += "<details><summary>" + T("نسخ أقدم من العروض (أرسل المورّد بعدها عرضاً معدّلاً)", "Older versions (the supplier later sent a revised quote)") + " (" + older.length + ")</summary>" + older.map(quoteCard).join("") + "</details>";
    }
    /* the suppliers who answered without a price: their threads */
    var rest = (j.threads || []).filter(function (t) { return !used[t.id] && (t.can_write || (t.messages || []).length); });
    if (rest.length && W.MIGRELAY) h += "<h3>💬 " + T("رسائل مع المورّدين", "Messages with the suppliers") + " (" + rest.length + ")</h3>" + rest.map(function (t) { used[t.id] = 1; return W.MIGRELAY.box(t, { side: "buyer", key: t.id, other: t.from }); }).join("");
    if (j.messages_on && (j.threads || []).length && W.MIGRELAY) h += '<p class="muted" style="margin:0">💬 ' + T("تستطيع مراسلة كل مورّد ردّ على طلبك من مربع «رسالة للمورّد»، أو بالرد على بريده: ردّك يصل للمورّد عبر المنصة وردّه يصلك هنا وعلى بريدك. الرسالة التي فيها بيانات تواصل لا تُنقل.", "You can write to every supplier who answered your request in the «Message to the supplier» box, or by replying to his e-mail: your reply reaches the supplier through the platform and his answer reaches you here and by e-mail. A message with contact details is not passed on.") + "</p>";
    if (!latest.length && !j.order) h += '<p class="muted" style="margin:0">💰 ' + T("لا توجد عروض أسعار على طلبك بعد. عندما يرسل مصنع مسجّل عرضاً من لوحته يظهر هنا ويصلك على البريد، وتوافق عليه من هنا.", "No quotes on your request yet. As soon as a registered factory sends one from its dashboard it appears here and reaches you by e-mail, and you can accept it here.") + "</p>";
    /* owner 2026-11-29: before a purchase order the buyer and the supplier deal through the platform only; direct dealing is for members */
    h += '<p class="muted" style="margin:0">ℹ️ ' + T("التواصل مع المورّدين قبل أمر الشراء يتم عبر المنصة. للتعامل المباشر مع المورّدين، واستلام عروض أسعار أكثر، ومتابعة المناقصات، يرجى التسجيل في المنصة: ", "Before a purchase order, contact with suppliers goes through the platform. For direct dealing with suppliers, more quotes and following tenders, please register on the platform: ")
      + '<a href="' + esc(j.register || "register.html") + '"><b>' + T("صفحة التسجيل", "the registration page") + "</b></a></p>";
    return h + "</div>";
  }
  function mount(el, o) {
    if (!el || !o || !o.ref || !o.t || !W.fetch) return;
    css();
    var st = { ref: String(o.ref).toUpperCase(), t: String(o.t), j: null, busy: false };
    var base = "/inquiries/" + encodeURIComponent(st.ref);
    function post(p, body) { body = body || {}; body.t = st.t; return api(base + p, body); }
    function load() {
      return api(base + "/orders?t=" + encodeURIComponent(st.t)).then(function (j) { st.j = j; el.innerHTML = view(j); el.hidden = false; }, function (e) {
        if (e && (e.code === "orders_off" || e.code === "not_found" || e.code === "offline" || e.status === 404)) { el.innerHTML = ""; el.hidden = true; return; }
        el.hidden = false; el.innerHTML = '<p class="mo-er" role="alert">' + esc(errMsg(e)) + "</p>";
      });
    }
    function fail(node, e) { st.busy = false; var b = node && node.querySelector(".mo-er"); if (b) { b.hidden = false; b.textContent = errMsg(e); } [].forEach.call(el.querySelectorAll("button"), function (x) { x.disabled = false; }); }
    function after(m) { st.busy = false; toast(m); return load(); }
    el.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-mo]"); if (!b || st.busy) return;
      var k = b.getAttribute("data-mo"), id = b.getAttribute("data-id"), card = b.closest(".mo-q") || b.closest(".mo-box"), qq = null;
      ((st.j && st.j.quotes) || []).forEach(function (x) { if (String(x.id) === String(id)) qq = x; });
      if (k === "acc") {
        if (!W.confirm(T("الموافقة على عرض «" + (qq ? qq.from : "") + "»" + (qq && qq.price ? " بسعر " + qq.price + " " + (qq.currency || "") : "") + "؟\nترسل المنصة أمر شراء إلى المورّد وإليك على البريد، ولا يمكنك الموافقة على عرض آخر لنفس الطلب.", "Accept the quote of «" + (qq ? qq.from : "") + "»" + (qq && qq.price ? " at " + qq.price + " " + (qq.currency || "") : "") + "?\nThe platform sends a purchase order to the supplier and to you by e-mail; you cannot accept another quote on this request."))) return;
        st.busy = true; b.disabled = true;
        post("/quotes/" + encodeURIComponent(id) + "/accept").then(function (j) { return after(T("✓ صدر أمر الشراء ", "✓ Purchase order ") + (j.order ? j.order.po_no : "") + T(" وأُرسل إلى المورّد وإليك على البريد.", " was sent to the supplier and to you by e-mail.")); }, function (x) { fail(card, x); });
        return;
      }
      if (k === "dec") {
        if (card.querySelector(".mo-dec")) { card.querySelector(".mo-dec textarea").focus(); return; }
        card.insertAdjacentHTML("beforeend", '<div class="mo-box mo-dec"><label class="mo-rf">' + T("سبب الرفض (اختياري — يصل إلى المورّد، وقد يرسل لك عرضاً معدّلاً)", "Reason (optional — it reaches the supplier, who may send a revised quote)") + '<textarea maxlength="300" dir="auto"></textarea></label><div class="mo-b"><button type="button" class="btn btn-line btn-sm" data-mo="dec-go" data-id="' + esc(id) + '" style="color:#B42318;border-color:#F3C9C9">✋ ' + T("تأكيد الرفض", "Confirm the decline") + '</button><button type="button" class="btn btn-line btn-sm" data-mo="dec-x">' + T("رجوع", "Back") + "</button></div></div>");
        card.querySelector(".mo-dec textarea").focus(); return;
      }
      if (k === "dec-x") { var bx = b.closest(".mo-dec"); if (bx) bx.parentNode.removeChild(bx); return; }
      if (k === "dec-go") {
        var why = (card.querySelector("textarea") || { value: "" }).value.replace(/^\s+|\s+$/g, ""); st.busy = true; b.disabled = true;
        post("/quotes/" + encodeURIComponent(id) + "/decline", { reason: why }).then(function () { return after(T("سُجّل رفضك ووصل إلى المورّد.", "Your decline was recorded and the supplier was told.")); }, function (x) { fail(b.closest(".mo-q"), x); });
        return;
      }
      if (k === "rcv") {
        if (!W.confirm(T("تأكيد: هل وصلتك الطلبية كاملة؟", "Confirm: did the whole order reach you?"))) return;
        st.busy = true; b.disabled = true;
        post("/received").then(function () { return after(T("✓ سُجّل الاستلام — قيّم المورّد والمنصة بالأسفل.", "✓ Receipt recorded — rate the supplier and the platform below.")); }, function (x) { fail(b.closest(".mo-q"), x); });
      }
    });
    el.addEventListener("change", function (e) {
      var r = e.target; if (!r || r.type !== "radio") return;
      var g = r.closest(".mo-stars"); if (!g) return;
      [].forEach.call(g.querySelectorAll("label"), function (l) { var i = l.querySelector("input"); l.className = +i.value <= +r.value ? "on" : ""; });
    });
    el.addEventListener("submit", function (e) {
      var f = e.target;
      /* «رسالة للمورّد»: the thread's message through the platform (functions/_lib/relay.js) */
      if (f.hasAttribute && f.hasAttribute("data-relay") && W.MIGRELAY) {
        e.preventDefault(); if (st.busy) return;
        var bad = W.MIGRELAY.check(f); if (bad) { W.MIGRELAY.err(f, bad); return; }
        st.busy = true; W.MIGRELAY.busy(f);
        post("/messages", { thread: f.getAttribute("data-relay"), text: W.MIGRELAY.text(f) }).then(function (j) { return after(j && j.supplier_notified ? T("✓ وصلت رسالتك إلى المورّد عبر المنصة.", "✓ Your message reached the supplier through the platform.") : T("✓ حُفظت رسالتك ويراها المورّد في لوحته.", "✓ Your message was saved; the supplier sees it on his dashboard.")); }, function (x) { st.busy = false; W.MIGRELAY.err(f, errMsg(x)); });
        return;
      }
      if (!f.hasAttribute || !f.hasAttribute("data-mo-rate")) return;
      e.preventDefault(); if (st.busy) return;
      var pick = function (n) { var x = f.querySelector('input[name="' + n + '"]:checked'); return x ? +x.value : 0; }, ss = pick("ss"), ps = pick("ps"), er = f.querySelector(".mo-er");
      if (!ss || !ps) { er.hidden = false; er.textContent = T("اختر عدد النجوم للمورّد وللمنصة (من 1 إلى 5).", "Choose the stars for the supplier and for the platform (1 to 5)."); return; }
      var btn = f.querySelector("button[type=submit]"); st.busy = true; btn.disabled = true;
      post("/rate", { supplier_stars: ss, platform_stars: ps, supplier_comment: f.elements.sc.value, platform_comment: f.elements.pc.value }).then(function () { return after(T("شكراً على تقييمك ⭐", "Thank you for your rating ⭐")); }, function (x) { fail(f, x); });
    });
    return load();
  }
  W.MIGORDERS = { mount: mount, v: 1 };
})();
