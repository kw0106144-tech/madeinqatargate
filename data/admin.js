/* data/admin.js — «لوحة الإدارة» /admin (admin.html, owner-admin.part.py; owner 2026-11-29). The owner signs in with the usual e-mail code
   (data/mig-api.js) at an admin mailbox (ADMIN_EMAILS / TEAM_EMAIL on the server); every call to /api/me/admin/* is checked by the server
   (functions/_lib/admin.js), which answers 401 / 403 to anybody else. Sections: overview, requests, orders & purchase orders, members (add,
   edit, set / extend a plan by hand, pause / resume), the directory's official addresses, invoices (the review stays on pay-admin.html),
   «سجل العمليات» (the audit of every write). Every number is the server's, computed from the database; nothing is typed in here.
   Arabic first with the English twin (T); every server string escaped. ES5. */
(function () {
  "use strict";
  var W = window, D = document;
  function T(a, e) { return W.MIGLANG === "en" ? e : a; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pick(e) { var m = String((e && e.error) || T("حدث خطأ، حاول مرة أخرى.", "Something went wrong, please try again.")); var p = m.split(" / "); return p.length > 1 ? (W.MIGLANG === "en" ? p.slice(1).join(" / ") : p[0]) : m; }
  function day(s) { return s ? String(s).slice(0, 10) : "—"; }
  function nf(n) { return n == null ? "—" : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  var BOX = D.getElementById("admBox"), S = { tab: "overview", data: {}, busy: false };
  var PLAN = { visitor: ["بلا باقة", "No plan"], profile: ["بيانات الشركة فقط", "Company profile only"], basic: ["الأساسية", "Basic"], premium: ["المميزة", "Premium"], partner: ["الشريك الأساسي", "Core Partner"], strategic: ["الشريك الاستراتيجي", "Strategic Partner"] };
  var STATE = { active: ["مفعّل", "Active", "ok"], expired: ["منتهية", "Expired", "w"], no_plan: ["بلا باقة", "No plan", "g"], paused: ["موقوف", "Paused", "x"] };
  var TABS = [["overview", "📊", "نظرة عامة", "Overview"], ["requests", "📨", "الطلبات", "Requests"], ["orders", "🧾", "الطلبيات وأوامر الشراء", "Orders & POs"], ["members", "👥", "الأعضاء", "Members"],
    ["directory", "📇", "عناوين الدليل الرسمية", "Directory addresses"], ["invoices", "💳", "الفواتير", "Invoices"], ["audit", "🗂️", "سجل العمليات", "Audit log"]];
  var ACTION = { member_add: ["إضافة عضو", "Member added"], member_edit: ["تعديل بيانات عضو", "Member edited"], member_plan: ["تفعيل / تمديد باقة يدوياً", "Plan set by hand"], member_pause: ["إيقاف عضو", "Member paused"], member_resume: ["إعادة تفعيل عضو", "Member resumed"], export: ["تنزيل ملف", "Export"] };

  function api(path, body) {
    return W.MIGAPI.request("/me/admin" + path, body ? { method: "POST", body: body } : {});
  }
  function plan(k) { var p = PLAN[k] || [k, k]; return T(p[0], p[1]); }
  function chip(k, a, e) { return '<span class="ad-c ' + (k || "g") + '">' + esc(T(a, e)) + "</span>"; }
  function tile(n, a, e, sub) { return '<div class="ad-t"><b>' + esc(nf(n)) + "</b><span>" + esc(T(a, e)) + "</span>" + (sub ? "<small>" + sub + "</small>" : "") + "</div>"; }
  function table(cols, rows) {
    if (!rows.length) return '<p class="ad-m">' + T("لا شيء بعد.", "Nothing yet.") + "</p>";
    return '<div class="ad-w"><table class="ad-tb"><thead><tr>' + cols.map(function (c) { return "<th>" + esc(T(c[0], c[1])) + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.join("") + "</tbody></table></div>";
  }
  function td(v, raw) { return '<td dir="auto">' + (raw ? v : esc(v == null || v === "" ? "—" : v)) + "</td>"; }
  function stars(v) { return v == null ? "—" : v + "/5"; }

  /* ---------- sections ---------- */
  var V = {
    overview: function (j) {
      var m = j.members || {}, r = j.requests || {}, o = j.orders || {}, inv = j.invoices || {}, bp = m.by_plan || {};
      var h = '<h2>' + T("الأعضاء", "Members") + '</h2><div class="ad-g">' + tile(m.total, "كل الحسابات", "All accounts") + tile(m.paused, "موقوفون", "Paused") + tile(m.expired, "باقتهم منتهية", "Plan expired");
      ["strategic", "partner", "premium", "basic", "profile", "visitor"].forEach(function (k) { h += tile(bp[k] || 0, PLAN[k][0], PLAN[k][1]); });
      h += '</div><h2>' + T("الطلبات", "Requests") + '</h2><div class="ad-g">' + tile(r.rfq_week, "طلبات عروض أسعار هذا الأسبوع", "RFQs this week") + tile(r.rfq_month, "طلبات آخر 30 يوماً", "RFQs, last 30 days")
        + tile(r.unanswered_month, "بلا أي رد (30 يوماً)", "With no answer (30 days)") + tile(r.contact_week, "رسائل هذا الأسبوع", "Messages this week") + tile(r.signup_week, "طلبات تسجيل هذا الأسبوع", "Registrations this week") + "</div>";
      h += '<h2>' + T("الطلبيات", "Orders") + "</h2>";
      if (!o.available) h += '<p class="ad-m">' + T("جداول الطلبيات لم تُفعّل بعد على قاعدة البيانات (تُطبّق تلقائياً مع النشر التالي).", "The order tables are not on the database yet (the next deploy applies them).") + "</p>";
      else {
        h += '<div class="ad-g">'; (o.stages || []).forEach(function (s) { var l = (o.labels || {})[s] || [s, s]; h += tile((o.counts || {})[s] || 0, l[0], l[1]); }); h += "</div>";
        var rt = o.ratings || {}, pf = rt.platform || {}, sp = rt.supplier || {};
        h += '<div class="ad-g">' + tile(pf.avg == null ? "—" : pf.avg + "/5", "متوسط رضا المشترين عن المنصة", "Average buyer satisfaction with the platform", esc(T("من " + (pf.n || 0) + " تقييم", (pf.n || 0) + " ratings")))
          + tile(sp.avg == null ? "—" : sp.avg + "/5", "متوسط تقييم المورّدين", "Average supplier rating") + "</div>";
      }
      h += '<h2>' + T("الفواتير", "Invoices") + '</h2><div class="ad-g">' + tile(inv.open, "مفتوحة", "Open") + tile(inv.paid, "مدفوعة", "Paid") + tile(inv.receipts_waiting, "إيصالات بانتظار المراجعة", "Receipts awaiting review") + "</div>";
      return h + '<p class="ad-m">' + T("محسوبة الآن من قاعدة البيانات: ", "Computed now from the database: ") + esc(String(j.at || "").replace("T", " ").slice(0, 16)) + " UTC</p>";
    },
    requests: function (j) {
      var rows = (j.requests || []).map(function (r) {
        var rc = r.received || {}, fu = r.followup || {};
        return "<tr>" + td('<span dir="ltr">' + esc(r.ref) + "</span><br><small>" + esc(day(r.created_at)) + "</small>", true) + td('<bdi dir="auto">' + esc(r.product) + "</bdi>" + (r.items > 1 ? "<br><small>" + esc(T(r.items + " أصناف", r.items + " items")) + "</small>" : ""), true)
          + td('<bdi dir="auto">' + esc(r.buyer.company || r.buyer.name) + "</bdi><br><small dir=\"ltr\">" + esc(r.buyer.email) + "</small>", true)
          + td(esc(T("أعضاء (كامل): ", "Members (full): ")) + (rc.members_full || []).length + (rc.members_full && rc.members_full.length ? "<br><small>" + esc(rc.members_full.slice(0, 6).join("، ")) + "</small>" : "") + "<br>" + esc(T("إشعار للأعضاء: ", "Member notices: ")) + (rc.members_teaser || 0) + "<br>" + esc(T("إشعار للدليل: ", "Directory notices: ")) + (rc.directory_teasers || 0), true)
          + td((r.answered ? chip("ok", "رُدّ عليه", "Answered") : chip("x", "بلا رد", "No answer")) + "<br><small>" + esc(T(r.replies + " رد · " + r.quotes + " عرض سعر", r.replies + " answers · " + r.quotes + " quotes")) + "</small>" + (r.po ? "<br>" + chip("ok", "أمر شراء " + r.po.po_no, "PO " + r.po.po_no) : ""), true)
          + td(esc(T("قائمة للمشتري: ", "Buyer list: ")) + (fu.buyer_list ? "✓" : "—") + "<br>" + esc(T("قائمة للفريق: ", "Team list: ")) + (fu.team_list ? "✓" : "—") + "<br>" + esc(T("تذكيرات: ", "Reminders: ")) + (fu.reminders || 0), true) + "</tr>";
      });
      return '<div class="ad-bar"><label>' + T("آخر", "Last") + ' <select data-ad="days">' + [7, 30, 90, 180].map(function (d) { return '<option value="' + d + '"' + (+S.days === d ? " selected" : "") + ">" + d + "</option>"; }).join("") + "</select> " + T("يوماً", "days") + '</label><input data-ad="q" placeholder="' + esc(T("بحث: رقم الطلب، الشركة، المنتج", "Search: reference, company, product")) + '" value="' + esc(S.q || "") + '"><button class="btn btn-line btn-sm" data-go="requests">' + T("عرض", "Show") + "</button></div>"
        + '<div class="ad-g">' + tile(j.total, "طلبات", "Requests") + tile(j.unanswered, "بلا رد", "No answer") + "</div>"
        + table([["الطلب", "Request"], ["المطلوب", "What"], ["المشتري", "Buyer"], ["من وصله", "Who received it"], ["الرد", "Answer"], ["المتابعة", "Follow-up"]], rows);
    },
    orders: function (j) {
      if (!j.available) return '<p class="ad-m">' + T("جداول الطلبيات لم تُفعّل بعد على قاعدة البيانات (تُطبّق تلقائياً مع النشر التالي).", "The order tables are not on the database yet (the next deploy applies them).") + "</p>";
      var h = '<div class="ad-bar"><button class="btn btn-line btn-sm" data-csv="orders.csv">⬇️ CSV</button></div><div class="ad-pipe">';
      (j.stages || []).forEach(function (s) { var l = (j.labels || {})[s] || [s, s]; h += '<div><b>' + nf((j.counts || {})[s] || 0) + "</b><span>" + esc(T(l[0], l[1])) + "</span></div>"; });
      h += "</div>";
      var rt = j.ratings || {}, sup = rt.suppliers || [];
      h += '<h2>' + T("التقييمات", "Ratings") + '</h2><div class="ad-g">' + tile((rt.platform || {}).avg == null ? "—" : rt.platform.avg + "/5", "المنصة", "The platform", esc(T("من " + ((rt.platform || {}).n || 0) + " تقييم", ((rt.platform || {}).n || 0) + " ratings"))) + tile((rt.supplier || {}).avg == null ? "—" : rt.supplier.avg + "/5", "المورّدون", "Suppliers") + "</div>"
        + table([["المورّد", "Supplier"], ["المتوسط", "Average"], ["عدد التقييمات", "Ratings"]], sup.map(function (s) { return "<tr>" + td(s.supplier_name) + td(stars(s.avg)) + td(s.n) + "</tr>"; }));
      var row = function (r) { var l = (j.labels || {})[r.stage] || [r.stage, r.stage]; return "<tr>" + td('<span dir="ltr">' + esc(r.ref) + "</span><br><small>" + esc(day(r.created_at)) + "</small>", true) + td(r.about) + td(r.buyer_company) + td(chip(r.stage === "rated" || r.stage === "received" ? "ok" : r.stage === "request" ? "g" : "w", l[0], l[1]), true) + td(r.quotes) + td(r.po_no ? '<span dir="ltr">' + esc(r.po_no) + "</span>" : "—", true) + td(r.supplier_name) + td(r.price ? r.price + " " + r.currency : "") + td(stars(r.supplier_stars) + " · " + stars(r.platform_stars) + (r.platform_comment ? "<br><small>" + esc(r.platform_comment) + "</small>" : ""), true) + "</tr>"; };
      var cols = [["الطلب", "Request"], ["الموضوع", "Subject"], ["المشتري", "Buyer"], ["المرحلة", "Stage"], ["العروض", "Quotes"], ["أمر الشراء", "PO"], ["المورّد", "Supplier"], ["السعر", "Price"], ["التقييم (مورّد · منصة)", "Rating (supplier · platform)"]];
      return h + "<h2>" + T("الطلبيات المكتملة", "Completed orders") + "</h2>" + table(cols, (j.completed || []).map(row)) + "<h2>" + T("كل الطلبات ومراحلها", "Every request and its stage") + "</h2>" + table(cols, (j.items || []).map(row));
    },
    members: function (j) {
      var h = '<div class="ad-bar"><input data-ad="mq" placeholder="' + esc(T("بحث: البريد، الشركة، الاسم", "Search: e-mail, company, name")) + '" value="' + esc(S.mq || "") + '"><button class="btn btn-line btn-sm" data-go="members">' + T("بحث", "Search") + '</button><button class="btn btn-green btn-sm" data-add>➕ ' + T("إضافة عضو", "Add a member") + '</button><button class="btn btn-line btn-sm" data-csv="members.csv">⬇️ CSV</button></div><div id="admForm"></div>';
      return h + table([["العضو", "Member"], ["الباقة", "Plan"], ["تنتهي", "Ends"], ["الحالة", "State"], ["القطاع / المنطقة", "Sector / region"], ["آخر دخول", "Last sign-in"], ["", ""]], (j.members || []).map(function (m) {
        var st = STATE[m.state] || [m.state, m.state, "g"];
        return "<tr>" + td('<b dir="auto">' + esc(m.company || m.name || "—") + '</b><br><small dir="ltr">' + esc(m.email) + "</small>" + (m.added_by ? "<br><small>" + esc(T("أضافه: ", "Added by: ") + m.added_by) + "</small>" : ""), true)
          + td(plan(m.plan_saved)) + td(day(m.plan_until)) + td(chip(st[2], st[0], st[1]), true) + td([m.sector, m.region ? regName(m.region) : ""].filter(Boolean).join(" · ")) + td(day(m.last_login))
          + td('<button class="btn btn-line btn-sm" data-edit="' + esc(m.id) + '">✏️ ' + T("تعديل", "Edit") + '</button> <button class="btn btn-line btn-sm" data-plan="' + esc(m.id) + '">⏫ ' + T("الباقة", "Plan") + '</button> <button class="btn btn-line btn-sm" data-pause="' + esc(m.id) + '" data-paused="' + (m.state === "paused" ? "1" : "") + '">' + (m.state === "paused" ? "▶️ " + T("إعادة تفعيل", "Resume") : "⏸️ " + T("إيقاف", "Pause")) + "</button>", true) + "</tr>";
      }));
    },
    directory: function (j) {
      var h = '<div class="ad-g">' + tile(j.official_addresses, "عناوين رسمية منشورة في الدليل", "Official addresses in the directory") + tile(j.directory_companies, "شركات الدليل", "Directory companies") + tile((j.missing || []).length, "شركات قريبة من طلبات مفتوحة بلا عنوان", "Companies close to open requests with no address") + "</div>";
      h += '<p class="ad-m">' + T("الإشعار المختصر بالطلب يصل فقط إلى البريد الرسمي الذي تنشره الشركة على موقعها. الشركات التالية قريبة من طلبات آخر 14 يوماً وليس لها عنوان رسمي في القائمة.", "The short notice of a request goes only to the official address a company publishes on its own website. These companies are close to the requests of the last 14 days and have no official address on the list.") + "</p>";
      h += table([["الشركة", "Company"], ["عدد الطلبات القريبة", "Close requests"], ["الملف", "Profile"]], (j.missing || []).map(function (c) { return "<tr>" + td(c.name + (c.en && c.en !== c.name ? " (" + c.en + ")" : "")) + td(c.requests) + td(c.url ? '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + T("افتح", "Open") + "</a>" : "—", true) + "</tr>"; }));
      (j.requests || []).forEach(function (r) {
        h += '<details class="ad-d"><summary><span dir="ltr">' + esc(r.ref) + "</span> · <bdi>" + esc(r.product) + "</bdi> — " + esc(T(r.companies.filter(function (c) { return c.has_address; }).length + " لها عنوان من " + r.companies.length, r.companies.filter(function (c) { return c.has_address; }).length + " of " + r.companies.length + " have an address")) + "</summary>"
          + table([["الشركة", "Company"], ["العنوان الرسمي", "Official address"]], r.companies.map(function (c) { return "<tr>" + td(c.name + (c.maker ? " ★" : "")) + td(c.has_address ? '<span dir="ltr">' + esc(c.email) + "</span>" : chip("x", "لا يوجد", "None"), true) + "</tr>"; })) + "</details>";
      });
      return h;
    },
    invoices: function (j) {
      return table([["الفاتورة", "Invoice"], ["الشركة", "Company"], ["الباقة", "Plan"], ["الإجمالي", "Total"], ["الحالة", "Status"], ["الإصدار", "Issued"], ["الدفع", "Paid"], ["", ""]], (j.invoices || []).map(function (i) {
        var st = i.status === "paid" ? chip("ok", "مدفوعة", "Paid") : i.receipt_waiting ? chip("w", "إيصال بانتظار المراجعة", "Receipt awaiting review") : i.status === "open" ? chip("g", "مفتوحة", "Open") : chip("x", i.status, i.status);
        return "<tr>" + td('<span dir="ltr">' + esc(i.no) + "</span>", true) + td('<bdi dir="auto">' + esc(i.company) + '</bdi><br><small dir="ltr">' + esc(i.email) + "</small>", true) + td(T(i.plan_name_ar, i.plan_name_en)) + td(nf((i.total_minor || 0) / 100) + " " + i.currency) + td(st, true) + td(day(i.issued_at)) + td(day(i.paid_at))
          + td(i.review_url ? '<a class="btn btn-line btn-sm" href="' + esc(i.review_url) + '" target="_blank" rel="noopener">' + T("مراجعة", "Review") + "</a>" : "", true) + "</tr>";
      }));
    },
    audit: function (j) {
      if (!j.available) return '<p class="ad-m">' + T("سجل العمليات يبدأ بعد تطبيق الجداول مع النشر التالي.", "The audit log starts once the next deploy applies its table.") + "</p>";
      return table([["الوقت", "Time"], ["من", "Who"], ["العملية", "Action"], ["على", "Target"], ["قبل", "Before"], ["بعد", "After"]], (j.rows || []).map(function (r) {
        var a = ACTION[r.action] || [r.action, r.action];
        return "<tr>" + td(String(r.created_at).replace("T", " ").slice(0, 16)) + td('<span dir="ltr">' + esc(r.actor) + "</span>", true) + td(T(a[0], a[1])) + td('<span dir="ltr">' + esc(r.target) + "</span>", true) + td("<small class=\"ad-j\">" + esc(r.before_json) + "</small>", true) + td("<small class=\"ad-j\">" + esc(r.after_json) + "</small>", true) + "</tr>";
      }));
    }
  };
  var PATH = { overview: "/overview", requests: "/requests", orders: "/orders", members: "/members", directory: "/directory", invoices: "/invoices", audit: "/audit" };

  function nav() { return '<nav class="ad-n" aria-label="' + esc(T("أقسام لوحة الإدارة", "Admin sections")) + '">' + TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '"' + (S.tab === t[0] ? ' class="on" aria-current="page"' : "") + '><span aria-hidden="true">' + t[1] + "</span> " + esc(T(t[2], t[3])) + "</button>"; }).join("") + "</nav>"; }
  function shell(inner) {
    BOX.innerHTML = '<div class="ad-top"><div><h1>🛡️ ' + T("لوحة الإدارة", "Admin panel") + "</h1><small>" + T("منصة صنع في قطر", "Made in Qatar Gate") + " · " + '<span dir="ltr">' + esc(S.email || "") + "</span></small></div>"
      + '<button class="btn btn-line btn-sm" type="button" data-out>🚪 ' + T("تسجيل الخروج", "Sign out") + "</button></div>" + nav() + '<section class="ad-s" aria-live="polite">' + inner + "</section>";
  }
  function load() {
    var p = PATH[S.tab] || "/overview";
    if (S.tab === "requests") p += "?days=" + encodeURIComponent(S.days || 30) + (S.q ? "&q=" + encodeURIComponent(S.q) : "");
    if (S.tab === "members" && S.mq) p += "?q=" + encodeURIComponent(S.mq);
    shell('<p class="ad-m">' + T("جارٍ التحميل…", "Loading…") + "</p>");
    api(p).then(function (j) { S.data[S.tab] = j; shell(V[S.tab](j)); }, function (e) { shell('<p class="ad-er" role="alert">' + esc(pick(e)) + "</p>"); });
  }
  function go(tab) { S.tab = PATH[tab] ? tab : "overview"; try { history.replaceState(null, "", "#" + S.tab); } catch (x) {} load(); }

  /* ---------- the member forms ---------- */
  function field(k, a, e, v, type, extra) { return '<label class="ad-f">' + esc(T(a, e)) + (type === "select" ? '<select name="' + k + '">' + extra + "</select>" : type === "area" ? '<textarea name="' + k + '" rows="2" maxlength="1500">' + esc(v || "") + "</textarea>" : '<input name="' + k + '" type="' + (type || "text") + '" value="' + esc(v || "") + '"' + (extra || "") + ">") + "</label>"; }
  function opts(list, cur, lab) { return list.map(function (k) { return '<option value="' + esc(k) + '"' + (k === cur ? " selected" : "") + ">" + esc(lab ? lab(k) : k) + "</option>"; }).join(""); }
  function regList() { return (S.data.members && S.data.members.regions) || []; }
  function regions() { return regList().map(function (r) { return r.code; }); }
  function regName(k) { var n = null; regList().forEach(function (r) { if (r.code === k) n = r; }); return k ? (n ? T(n.ar, n.en) : k) : T("— غير محدد —", "— not set —"); }
  function memberById(id) { var r = null; ((S.data.members && S.data.members.members) || []).forEach(function (m) { if (m.id === id) r = m; }); return r; }
  function inYear() { var d = new Date(Date.now() + 365 * 864e5); return d.toISOString().slice(0, 10); }
  function form(kind, m) {
    var h = '<form class="ad-form" data-form="' + kind + '"' + (m ? ' data-id="' + esc(m.id) + '"' : "") + " novalidate><h3>";
    if (kind === "add") h += T("إضافة عضو جديد", "Add a new member") + "</h3>" + '<p class="ad-m">' + T("بعد الإضافة يدخل العضو بالبريد الذي تكتبه هنا (رمز يصله على البريد)، دون كلمة سر.", "After this, the member signs in with the e-mail written here (a code reaches that e-mail), without a password.") + "</p>";
    else if (kind === "edit") h += T("تعديل بيانات ", "Edit ") + esc(m.company || m.email) + "</h3>";
    else h += T("تفعيل / تمديد الباقة يدوياً — ", "Set / extend the plan by hand — ") + esc(m.company || m.email) + "</h3>" + '<p class="ad-m">' + T("يُسجّل «تفعيل يدوي من الإدارة» في سجل العمليات وسجل الدفع. استخدمه بعد تأكدك من الدفع أو لقرار من الإدارة.", "It is recorded as «manual activation by the admin» in the audit log and the payment log. Use it once the payment is confirmed or on a management decision.") + "</p>";
    h += '<div class="ad-fg">';
    if (kind === "add") h += field("email", "البريد الإلكتروني *", "E-mail *", "", "email", ' dir="ltr" required maxlength="254"');
    if (kind !== "plan") {
      h += field("company", "اسم الشركة *", "Company name *", m && m.company, "text", ' maxlength="160"') + field("name", "اسم المسؤول", "Contact name", m && m.name, "text", ' maxlength="120"')
        + field("phone", "الهاتف", "Phone", m && m.phone, "tel", ' dir="ltr" maxlength="24"') + field("sector", "القطاع", "Sector", m && m.sector, "text", ' maxlength="120"')
        + field("region", "البلدية", "Municipality", "", "select", opts([""].concat(regions()), m ? m.region : "", regName))
        + field("profile_url", "رابط ملفه في الدليل (إن وجد)", "His directory profile link (if any)", m && m.profile_url, "text", ' dir="ltr" maxlength="300" placeholder="/company.html#12"')
        + field("products", "المنتجات / النشاط (تُطابق بها طلبات المشترين)", "Products / activity (matched with buyer requests)", m && m.products, "area")
        + field("note", "ملاحظة داخلية (لا تُنشر)", "Internal note (never public)", m && m.note, "text", ' maxlength="500"');
    }
    if (kind !== "edit") h += field("plan", "الباقة", "Plan", "", "select", opts(["visitor", "profile", "basic", "premium", "partner", "strategic"], m ? m.plan_saved : "visitor", plan)) + field("until", "تنتهي في", "Ends on", m && m.plan_until && m.plan_until > new Date().toISOString() ? day(m.plan_until) : inYear(), "date", ' dir="ltr"');
    return h + '</div><p class="ad-er" role="alert" hidden></p><div class="ad-bar"><button class="btn btn-green" type="submit">' + T("حفظ", "Save") + '</button><button class="btn btn-line" type="button" data-cancel>' + T("إلغاء", "Cancel") + "</button></div></form>";
  }
  function showForm(kind, id) { var host = D.getElementById("admForm"); if (!host) return; host.innerHTML = form(kind, id ? memberById(id) : null); try { host.querySelector("input,select").focus(); } catch (x) {} host.scrollIntoView({ block: "start" }); }
  function submit(f) {
    if (S.busy) return;
    var kind = f.getAttribute("data-form"), id = f.getAttribute("data-id"), b = {}, er = f.querySelector(".ad-er");
    [].forEach.call(f.elements, function (x) { if (x.name) b[x.name] = String(x.value || "").replace(/^\s+|\s+$/g, ""); });
    if (kind === "plan" || kind === "add") { if (b.plan === "visitor") delete b.until; }
    if (kind === "add" && !b.plan) delete b.plan;
    var path = kind === "add" ? "/members" : kind === "edit" ? "/members/" + encodeURIComponent(id) : "/members/" + encodeURIComponent(id) + "/plan";
    if (kind === "plan") b = { plan: b.plan, until: b.until };
    S.busy = true; f.querySelector("button[type=submit]").disabled = true;
    api(path, b).then(function () { S.busy = false; load(); }, function (e) { S.busy = false; f.querySelector("button[type=submit]").disabled = false; er.hidden = false; er.textContent = pick(e); });
  }
  function csv(name) {
    var tk = W.MIGAPI.token();
    fetch("/api/me/admin/" + name, { headers: { Authorization: "Bearer " + tk }, cache: "no-store" }).then(function (r) { if (!r.ok) throw { error: "HTTP " + r.status }; return r.blob(); }).then(function (bl) {
      var a = D.createElement("a"); a.href = URL.createObjectURL(bl); a.download = name; D.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.parentNode.removeChild(a); }, 500);
    }, function (e) { W.alert(pick(e)); });
  }

  BOX.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("button,a") : null; if (!t) return;
    if (t.getAttribute("data-tab")) { go(t.getAttribute("data-tab")); return; }
    if (t.hasAttribute("data-out")) { W.MIGAPI.logout().then(function () { location.reload(); }); return; }
    if (t.getAttribute("data-go")) { var q = BOX.querySelector('[data-ad="q"]'), d = BOX.querySelector('[data-ad="days"]'), mq = BOX.querySelector('[data-ad="mq"]'); if (q) S.q = q.value; if (d) S.days = d.value; if (mq) S.mq = mq.value; load(); return; }
    if (t.getAttribute("data-csv")) { csv(t.getAttribute("data-csv")); return; }
    if (t.hasAttribute("data-add")) { showForm("add"); return; }
    if (t.getAttribute("data-edit")) { showForm("edit", t.getAttribute("data-edit")); return; }
    if (t.getAttribute("data-plan")) { showForm("plan", t.getAttribute("data-plan")); return; }
    if (t.hasAttribute("data-cancel")) { var h = D.getElementById("admForm"); if (h) h.innerHTML = ""; return; }
    if (t.getAttribute("data-pause")) {
      var pz = !t.getAttribute("data-paused"), m = memberById(t.getAttribute("data-pause"));
      if (!W.confirm(pz ? T("إيقاف هذا العضو؟ لن يستطيع الدخول ولن تصله طلبات المشترين حتى تعيد تفعيله. باقته وتاريخها لا يتغيران.", "Pause this member? He cannot sign in and gets no buyer requests until resumed. His plan and its date stay.") + "\n" + (m ? m.email : "") : T("إعادة تفعيل هذا العضو؟", "Resume this member?"))) return;
      api("/members/" + encodeURIComponent(t.getAttribute("data-pause")) + "/pause", { paused: pz }).then(load, function (er) { W.alert(pick(er)); });
    }
  });
  BOX.addEventListener("submit", function (e) { var f = e.target; if (f && f.getAttribute && f.getAttribute("data-form")) { e.preventDefault(); submit(f); } });

  /* ---------- sign-in and the admin check ---------- */
  function signin(msg) {
    BOX.innerHTML = '<div class="ad-top"><div><h1>🛡️ ' + T("لوحة الإدارة", "Admin panel") + "</h1><small>" + T("منصة صنع في قطر", "Made in Qatar Gate") + "</small></div></div>"
      + (msg ? '<p class="ad-er" role="alert">' + esc(msg) + "</p>" : "") + '<p class="ad-m">' + T("الدخول لإدارة المنصة فقط، ببريد الإدارة ورمز يصل عليه.", "For the platform's management only: the management e-mail and a code sent to it.") + '</p><div id="admIn" class="ad-in"></div>';
    if (W.MIGAPI && W.MIGAPI.signin) W.MIGAPI.signin(D.getElementById("admIn"), { onDone: function () { start(); } });
  }
  function start() {
    if (!W.MIGAPI) { BOX.innerHTML = '<p class="ad-er">' + T("تعذّر التحميل، حدّث الصفحة.", "Could not load, please reload the page.") + "</p>"; return; }
    if (!W.MIGAPI.token()) { signin(""); return; }
    api("/whoami").then(function (j) { S.email = j.email; var h = (location.hash || "").slice(1); go(PATH[h] ? h : "overview"); },
      function (e) { if (e && e.code === "not_admin") { signin(pick(e)); return; } if (e && e.code === "unauthorized") { signin(""); return; } BOX.innerHTML = '<p class="ad-er" role="alert">' + esc(pick(e)) + "</p>"; });
  }
  W.MIGADMIN = { start: start, view: V };
  start();
})();
