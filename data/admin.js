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
  var TABS = [["overview", "📊", "نظرة عامة", "Overview"], ["companies", "🏭", "الشركات (العملاء)", "Companies (clients)"], ["content", "✏️", "تعديل الموقع", "Edit the site"], ["requests", "📨", "الطلبات", "Requests"], ["orders", "🧾", "الطلبيات وأوامر الشراء", "Orders & POs"], ["members", "👥", "الأعضاء", "Members"],
    ["directory", "📇", "عناوين الدليل الرسمية", "Directory addresses"], ["invoices", "💳", "الفواتير", "Invoices"], ["partners", "🤝", "شراكات صناعية", "Industrial partnerships"], ["audit", "🗂️", "سجل العمليات", "Audit log"]];
  var ACTION = { member_add: ["إضافة عضو", "Member added"], member_edit: ["تعديل بيانات عضو", "Member edited"], member_plan: ["تفعيل / تمديد باقة يدوياً", "Plan set by hand"], member_pause: ["إيقاف عضو", "Member paused"], member_resume: ["إعادة تفعيل عضو", "Member resumed"], export: ["تنزيل ملف", "Export"], content_draft: ["مسودة تعديل للموقع", "Site edit drafted"], content_publish: ["نشر تعديل للموقع", "Site edit published"], content_revert: ["تراجع عن تعديل للموقع", "Site edit reverted"], partner_review: ["مراجعة إعلان شراكة", "Partnership post reviewed"], partners_on: ["تشغيل «شراكات صناعية»", "«Industrial partnerships» turned on"], partners_off: ["إيقاف «شراكات صناعية»", "«Industrial partnerships» turned off"] };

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
      var h = '<div class="ad-qa">' + [["editco", "✏️", "تعديل شركة", "Edit a company"], ["addco", "🏭", "إضافة شركة", "Add a company"], ["addprod", "📦", "إضافة منتج", "Add a product"], ["addnews", "📰", "إضافة خبر", "Add a news item"], ["settings", "⚙️", "إعدادات الموقع", "Site settings"], ["addmem", "👤", "إضافة عضو", "Add a member"]].map(function (a) { return '<button type="button" class="btn btn-line" data-qa="' + a[0] + '"><span aria-hidden="true">' + a[1] + "</span> " + esc(T(a[2], a[3])) + "</button>"; }).join("") + "</div>"
        + '<h2>' + T("دليل المنصة (من بيانات الموقع)", "The platform's directory (from the site's data)") + '</h2><div class="ad-g" id="admDir"><p class="ad-m">' + T("جارٍ العد…", "Counting…") + "</p></div>"
        + '<h2>' + T("حسابات مسجّلة على المنصة الجديدة", "Accounts registered on the new platform") + '</h2><p class="ad-m">' + T("الحسابات التي دخلت أو سُجّلت على المنصة الجديدة (غير شركات الدليل أعلاه).", "Accounts that signed in or registered on the new platform (not the directory companies above).") + '</p><div class="ad-g">' + tile(m.total, "كل الحسابات", "All accounts") + tile(m.paused, "موقوفون", "Paused") + tile(m.expired, "باقتهم منتهية", "Plan expired");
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
    /* «شراكات صناعية» (functions/_lib/partners.js): the owner's switch, and every post waiting for review first (publish / reject with a
       reason the member sees / close). The team sees the poster's company and e-mail; the board never does. */
    partners: function (j) {
      if (!j.available) return '<p class="ad-m">' + T("جداول «شراكات صناعية» لم تُطبّق بعد على قاعدة البيانات (تُطبّق تلقائياً مع النشر التالي).", "The «Industrial partnerships» tables are not on the database yet (the next deploy applies them).") + "</p>";
      var K = j.kinds || {}, c = j.counts || {}, nm = function (list, k) { var r = k; (list || []).forEach(function (x) { if (x[0] === k) r = T(x[1], x[2]); }); return r; };
      var ST = { pending: ["بانتظار المراجعة", "Waiting for review", "w"], live: ["منشور", "Live", "ok"], rejected: ["مرفوض", "Rejected", "x"], closed: ["مغلق", "Closed", "g"] };
      var h = '<div class="ad-form"><h3>' + T("تشغيل اللوحة", "The board's switch") + '</h3><p class="ad-m">' + (j.on ? T("«شراكات صناعية» تعمل الآن: يرى الأعضاء الصفحة والروابط إليها في لوحة المصنع وصفحات الفرص المفتوحة.", "«Industrial partnerships» is on: members see the page and its links in the dashboard and on open opportunity pages.")
        : T("«شراكات صناعية» متوقفة: الصفحة تعرض «هذه الخدمة غير متاحة الآن» ولا تظهر روابطها في أي مكان.", "«Industrial partnerships» is off: the page says «not available right now» and its links show nowhere.")) + '</p><div class="ad-bar">'
        + (j.on ? '<button class="btn btn-line" type="button" data-ptsw="0">⏸️ ' + T("إيقاف اللوحة", "Turn the board off") + "</button>" : '<button class="btn btn-green" type="button" data-ptsw="1">▶️ ' + T("تشغيل اللوحة", "Turn the board on") + "</button>") + "</div></div>";
      h += '<div class="ad-g">' + tile(c.pending || 0, "بانتظار المراجعة", "Waiting for review") + tile(c.live || 0, "منشورة", "Live") + tile(c.rejected || 0, "مرفوضة", "Rejected") + tile(c.closed || 0, "مغلقة", "Closed") + "</div>";
      h += '<div class="ad-bar">' + [["", "الكل", "All"], ["pending", "بانتظار المراجعة", "Waiting"], ["live", "منشورة", "Live"], ["rejected", "مرفوضة", "Rejected"], ["closed", "مغلقة", "Closed"]].map(function (x) { return '<button class="btn btn-sm ' + ((S.pst || "") === x[0] ? "btn-green" : "btn-line") + '" type="button" data-pst="' + x[0] + '">' + esc(T(x[1], x[2])) + "</button>"; }).join("") + "</div>";
      return h + table([["الإعلان", "Post"], ["النوع / القطاع / البلدية", "Kind / sector / municipality"], ["صاحب الإعلان (للفريق فقط)", "Poster (team only)"], ["الحالة", "Status"], ["الطلبات", "Requests"], ["", ""]], (j.items || []).map(function (p) {
        var st = ST[p.status] || [p.status, p.status, "g"], k = K[p.kind] || [p.kind, p.kind];
        var acts = (p.status !== "live" && !p.expired ? '<button class="btn btn-green btn-sm" type="button" data-ptrev="live" data-id="' + esc(p.id) + '">✓ ' + T("نشر", "Publish") + "</button> " : "")
          + (p.status === "pending" ? '<button class="btn btn-line btn-sm" type="button" data-ptrev="rejected" data-id="' + esc(p.id) + '">✕ ' + T("رفض", "Reject") + "</button> " : "")
          + (p.status === "live" || p.status === "pending" ? '<button class="btn btn-line btn-sm" type="button" data-ptrev="closed" data-id="' + esc(p.id) + '">' + T("إغلاق", "Close") + "</button>" : "");
        return "<tr>" + td('<b dir="auto">' + esc(p.title) + '</b><br><small dir="auto" style="white-space:pre-line">' + esc(String(p.body || "").slice(0, 400)) + "</small>"
            + (p.needs ? "<br><small>" + esc(T("يحتاج: ", "Needs: ")) + '<bdi dir="auto">' + esc(p.needs) + "</bdi></small>" : "") + (p.offers ? "<br><small>" + esc(T("يقدّم: ", "Brings: ")) + '<bdi dir="auto">' + esc(p.offers) + "</bdi></small>" : "")
            + (p.tender_ref ? '<br><small><a href="' + esc(p.tender_ref) + '" target="_blank" rel="noopener" dir="ltr">' + esc(p.tender_ref) + "</a></small>" : "") + '<br><small dir="ltr">' + esc(p.id) + " · " + esc(day(p.created_at)) + (p.closing ? " → " + esc(p.closing) : "") + "</small>", true)
          + td(esc(T(k[0], k[1])) + "<br><small>" + esc([p.sector ? nm(j.sectors, p.sector) : "", p.region ? nm(j.regions, p.region) : ""].filter(Boolean).join(" · ") || "—") + "</small>", true)
          + td('<bdi dir="auto">' + esc(p.member.company || "—") + '</bdi><br><small dir="ltr">' + esc(p.member.email) + "</small><br><small>" + esc(plan(p.member.plan || "visitor")) + "</small>", true)
          + td(chip(st[2], st[0], st[1]) + (p.expired ? " " + chip("g", "انتهى موعده", "Expired") : "") + (p.review_note ? "<br><small>" + esc(p.review_note) + "</small>" : "") + (p.reviewed_by ? '<br><small dir="ltr">' + esc(p.reviewed_by) + " · " + esc(day(p.reviewed_at)) + "</small>" : ""), true)
          + td(esc(T(p.requests + " طلب · " + p.accepted + " مقبول", p.requests + " requests · " + p.accepted + " accepted")), true) + td(acts || "—", true) + "</tr>";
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
  var PATH = { overview: "/overview", requests: "/requests", orders: "/orders", members: "/members", directory: "/directory", invoices: "/invoices", partners: "/partners", audit: "/audit", content: "/content", companies: "" };

  function nav() { return '<nav class="ad-n" aria-label="' + esc(T("أقسام لوحة الإدارة", "Admin sections")) + '">' + TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '"' + (S.tab === t[0] ? ' class="on" aria-current="page"' : "") + '><span aria-hidden="true">' + t[1] + "</span> " + esc(T(t[2], t[3])) + "</button>"; }).join("") + "</nav>"; }
  function shell(inner) {
    BOX.innerHTML = '<div class="ad-top"><div><h1>🛡️ ' + T("لوحة الإدارة", "Admin panel") + "</h1><small>" + T("منصة صنع في قطر", "Made in Qatar Gate") + " · " + '<span dir="ltr">' + esc(S.email || "") + "</span></small></div>"
      + '<button class="btn btn-line btn-sm" type="button" data-out>🚪 ' + T("تسجيل الخروج", "Sign out") + "</button></div>" + nav() + '<section class="ad-s" aria-live="polite">' + inner + "</section>";
  }
  function load() {
    var p = PATH[S.tab] || "/overview";
    if (S.tab === "requests") p += "?days=" + encodeURIComponent(S.days || 30) + (S.q ? "&q=" + encodeURIComponent(S.q) : "");
    if (S.tab === "members" && S.mq) p += "?q=" + encodeURIComponent(S.mq);
    if (S.tab === "partners" && S.pst) p += "?status=" + encodeURIComponent(S.pst);
    shell('<p class="ad-m">' + T("جارٍ التحميل…", "Loading…") + "</p>");
    if (S.tab === "content" && !C.sch) { api("/content/schema").then(function (j) { C.sch = j; load(); }, function (e) { shell('<p class="ad-er" role="alert">' + esc(pick(e)) + "</p>"); }); return; }
    if (S.tab === "companies") { coLoad(); return; }
    api(p).then(function (j) { S.data[S.tab] = j; shell(V[S.tab](j)); if (S.tab === "overview") dirNumbers("admDir"); if (S.after) { var f = S.after; S.after = null; f(); } }, function (e) { shell('<p class="ad-er" role="alert">' + esc(pick(e)) + "</p>"); });
  }
  function go(tab) { S.tab = Object.prototype.hasOwnProperty.call(PATH, tab) ? tab : "overview"; try { history.replaceState(null, "", "#" + S.tab); } catch (x) {} load(); }

  /* ---------- the member forms ---------- */
  function field(k, a, e, v, type, extra) { return '<label class="ad-f">' + esc(T(a, e)) + (type === "select" ? '<select name="' + k + '">' + extra + "</select>" : type === "area" ? '<textarea name="' + k + '" rows="2" maxlength="1500">' + esc(v || "") + "</textarea>" : '<input name="' + k + '" type="' + (type || "text") + '" value="' + esc(v || "") + '"' + (extra || "") + ">") + "</label>"; }
  function opts(list, cur, lab) { return list.map(function (k) { return '<option value="' + esc(k) + '"' + (k === cur ? " selected" : "") + ">" + esc(lab ? lab(k) : k) + "</option>"; }).join(""); }
  function regList() { return (S.data.members && S.data.members.regions) || []; }
  function regions() { return regList().map(function (r) { return r.code; }); }
  function regName(k) { var n = null; regList().forEach(function (r) { if (r.code === k) n = r; }); return k ? (n ? T(n.ar, n.en) : k) : T("— غير محدد —", "— not set —"); }
  function memberById(id) { var r = null; ((S.data.members && S.data.members.members) || []).forEach(function (m) { if (m.id === id) r = m; }); return r; }
  function inYear() { var d = new Date(Date.now() + 365 * 864e5); return d.toISOString().slice(0, 10); }
  function form(kind, m) {
    var h = '<form class="ad-form" data-form="' + kind + '"' + (m && m.id ? ' data-id="' + esc(m.id) + '"' : "") + " novalidate><h3>";
    if (kind === "add") h += T("إضافة عضو جديد", "Add a new member") + "</h3>" + '<p class="ad-m">' + T("يدخل العضو بالبريد الذي تكتبه هنا (رمز يصله على البريد، دون كلمة سر) بعد أن تكون له باقة فقط: لا حساب من غير دفع.", "The member signs in with the e-mail written here (a code reaches that e-mail, no password) only once he has a plan: no account without payment.") + "</p>";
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
    if (kind !== "edit") h += field("plan", "الباقة", "Plan", "", "select", opts(["visitor", "profile", "basic", "premium", "partner", "strategic"], m ? m.plan_saved : "visitor", plan)) + field("until", "تنتهي في", "Ends on", m && m.plan_until && m.plan_until > new Date().toISOString() ? day(m.plan_until) : inYear(), "date", ' dir="ltr"')
      + field("reason", "سبب التفعيل اليدوي أو رقم الإيصال / الفاتورة (مطلوب مع أي باقة)", "Reason for the manual activation, or the receipt / invoice number (required with any plan)", "", "text", ' maxlength="200"');
    return h + '</div><p class="ad-er" role="alert" hidden></p><div class="ad-bar"><button class="btn btn-green" type="submit">' + T("حفظ", "Save") + '</button><button class="btn btn-line" type="button" data-cancel>' + T("إلغاء", "Cancel") + "</button></div></form>";
  }
  function showForm(kind, id, pre) { var host = D.getElementById("admForm"); if (!host) return; host.innerHTML = form(kind, id ? memberById(id) : pre || null); try { host.querySelector("input,select").focus(); } catch (x) {} host.scrollIntoView({ block: "start" }); }
  function submit(f) {
    if (S.busy) return;
    var kind = f.getAttribute("data-form"), id = f.getAttribute("data-id"), b = {}, er = f.querySelector(".ad-er");
    [].forEach.call(f.elements, function (x) { if (x.name) b[x.name] = String(x.value || "").replace(/^\s+|\s+$/g, ""); });
    if (kind === "plan" || kind === "add") { if (b.plan === "visitor") delete b.until; }
    if (kind === "add" && !b.plan) delete b.plan;
    var path = kind === "add" ? "/members" : kind === "edit" ? "/members/" + encodeURIComponent(id) : "/members/" + encodeURIComponent(id) + "/plan";
    if (kind === "plan") b = { plan: b.plan, until: b.until, reason: b.reason };
    if ((kind === "plan" || kind === "add") && b.plan && b.plan !== "visitor" && String(b.reason || "").length < 3) { er.hidden = false; er.textContent = T("اكتب سبب التفعيل اليدوي أو رقم الإيصال / الفاتورة.", "Write the reason for the manual activation, or the receipt / invoice number."); return; }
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
    /* «شراكات صناعية»: the filter, the owner's switch, publish / reject (a reason the member sees) / close */
    if (t.hasAttribute("data-pst")) { S.pst = t.getAttribute("data-pst"); load(); return; }
    if (t.hasAttribute("data-ptsw")) {
      var sw = t.getAttribute("data-ptsw") === "1";
      if (!W.confirm(sw ? T("تشغيل «شراكات صناعية» للأعضاء؟ تظهر الصفحة وروابطها في لوحة المصنع وصفحات الفرص المفتوحة.", "Turn «Industrial partnerships» on for members? The page and its links appear in the dashboard and on open opportunity pages.") : T("إيقاف «شراكات صناعية»؟ تختفي الصفحة وروابطها عن الأعضاء (الإعلانات تبقى محفوظة).", "Turn «Industrial partnerships» off? The page and its links disappear for members (the posts are kept)."))) return;
      api("/partners/switch", { on: sw }).then(load, function (er) { W.alert(pick(er)); }); return;
    }
    if (t.getAttribute("data-ptrev")) {
      var to = t.getAttribute("data-ptrev"), pb = { status: to };
      if (to === "rejected") { var why = W.prompt(T("سبب الرفض (يراه العضو صاحب الإعلان):", "Why is it rejected? (the member sees it)"), ""); if (why === null) return; pb.note = String(why).replace(/^\s+|\s+$/g, ""); if (pb.note.length < 5) { W.alert(T("اكتب سبب الرفض (5 أحرف على الأقل).", "Write the reason (at least 5 characters).")); return; } }
      else if (!W.confirm(to === "live" ? T("نشر هذا الإعلان على لوحة الشراكات؟", "Publish this post on the board?") : T("إغلاق هذا الإعلان؟ يختفي من اللوحة.", "Close this post? It leaves the board."))) return;
      api("/partners/" + encodeURIComponent(t.getAttribute("data-id")), pb).then(load, function (er) { W.alert(pick(er)); }); return;
    }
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
  /* ---------- «تعديلات الموقع» (functions/_lib/content.js): draft → preview → «نشر» / «تراجع»; live through /api/overlay ---------- */
  var C = { coll: "setting", sch: null, q: "", pick: null, op: "", draft: null };
  var SRCF = { company: ["data/factories.js", "data/oldfac.js"], product: ["data/oldprod.js"], news: ["data/real.js"], tender: ["data/oldtend.js"], rfq: ["data/oldrfq.js"] };
  var LOADED = {};
  function need(files, cb) {
    var left = 0; files.forEach(function (f) { if (LOADED[f]) return; left++; var s = D.createElement("script"); s.src = f; s.onload = s.onerror = function () { LOADED[f] = 1; if (--left === 0) cb(); }; D.head.appendChild(s); });
    if (!left) cb();
  }
  function arr(x) { return x instanceof Array ? x : []; }
  function rowsOf(coll) {
    var out = [];
    if (coll === "company") {
      arr(W.MIGFAC).forEach(function (o) { if (o) out.push({ key: "x:" + o.slug, title: o.name_ar, sub: (o.sector_ar || "") + " · " + T("مصادر عامة", "public sources"), vals: { name_ar: o.name_ar, name_en: o.name_en, sector_ar: o.sector_ar, region: o.region_code, city: o.city, products: arr(o.main_products_ar).join("، "), description_ar: o.description_ar || o.notes, description_en: o.description_en, website: o.website, official_email: o.official_email } }); });
      arr(W.MIGOLDFAC).forEach(function (r) { if (r && r[7]) out.push({ key: "m:" + r[7], title: r[0], sub: (r[1] || "") + " · " + T("عضو", "member"), only: ["name_ar", "sector_ar", "region", "city", "products", "description_ar"], vals: { name_ar: r[0], sector_ar: r[1], city: r[2], description_ar: r[8], products: arr(r[9]).join("، "), region: r[10] } }); });
    } else if (coll === "product") arr(W.MIGOLDP).forEach(function (r) { if (r && r[5]) out.push({ key: r[5], title: r[0], sub: r[2], vals: { name_ar: r[0], description_ar: r[1], category: r[2] } }); });
    else if (coll === "news") arr(W.REAL && W.REAL.news).forEach(function (o) { if (o && o.url) out.push({ key: o.url, title: o.title_ar, sub: o.date + " · " + (o.source_name || ""), vals: { title_ar: o.title_ar, summary_ar: o.summary_ar, date: o.date, source_name: o.source_name, url: o.url, category_ar: o.category_ar, region: o.region_code } }); });
    else if (coll === "tender") arr(W.MIGTEND).forEach(function (r) { if (r) out.push({ key: r[0], title: r[3], sub: (r[6] || "") + " · " + (r[9] || ""), vals: { title_ar: r[3], sector_ar: r[6], region: r[10], deadline: r[9], status: r[2] } }); });
    else if (coll === "rfq") arr(W.MIGRFQ).forEach(function (r) { if (r) out.push({ key: r[0], title: r[2], sub: (r[9] || "") + " · " + (r[6] || ""), vals: { title_ar: r[2], sector_ar: r[9], region: r[7], deadline: r[6] } }); });
    return out;
  }
  function collOf(k) { var r = null; ((C.sch && C.sch.colls) || []).forEach(function (c) { if (c.coll === k) r = c; }); return r; }
  function regOpts(cur) { return '<option value="">—</option>' + ((C.sch && C.sch.regions) || []).map(function (r) { return '<option value="' + esc(r.code) + '"' + (r.code === cur ? " selected" : "") + ">" + esc(T(r.ar, r.en)) + "</option>"; }).join(""); }
  function input(f, v) {
    var t = f.type, n = ' name="' + esc(f.k) + '"', lab = esc(T(f.ar, f.en)) + (f.req ? " *" : "");
    if (t === "area" || t === "area_en") return '<label class="ad-f">' + lab + "<textarea" + n + ' rows="3"' + (t === "area_en" ? ' dir="ltr"' : "") + ">" + esc(v || "") + "</textarea></label>";
    if (t === "region") return '<label class="ad-f">' + lab + "<select" + n + ">" + regOpts(v) + "</select></label>";
    if (t === "cat" || t === "tstatus") { var L = t === "cat" ? C.sch.cats : C.sch.tstatus; return '<label class="ad-f">' + lab + "<select" + n + ">" + L.map(function (x) { return '<option' + (x === v ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + "</select></label>"; }
    return '<label class="ad-f">' + lab + "<input" + n + ' type="' + (t === "date" ? "date" : "text") + '" value="' + esc(v || "") + '"' + (/^(en|url|site|official_email|date)$/.test(t) ? ' dir="ltr"' : "") + "></label>";
  }
  function editRow(e) {
    var st = e.status === "published" ? chip("ok", "منشور", "Published") : e.status === "draft" ? chip("w", "مسودة", "Draft") : chip("g", e.status === "reverted" ? "تم التراجع" : "مُلغاة", e.status === "reverted" ? "Reverted" : "Discarded");
    var op = e.op === "hide" ? T("إخفاء", "Hide") : e.op === "add" ? T("إضافة", "Add") : T("تعديل", "Edit");
    var vals = Object.keys(e.data || {}).map(function (k) { var v = e.data[k]; return esc(k) + ": " + esc(v instanceof Array ? v.join("، ") : typeof v === "object" ? (v.ar || "") + " / " + (v.en || "") + (v.value || "") : v); }).join("<br>");
    var b = e.status === "draft" ? '<button class="btn btn-green btn-sm" data-pub="' + e.id + '">🚀 ' + T("نشر", "Publish") + '</button> <button class="btn btn-line btn-sm" data-rev="' + e.id + '">' + T("حذف المسودة", "Discard") + "</button>"
      : e.status === "published" ? '<button class="btn btn-line btn-sm" data-rev="' + e.id + '">↩️ ' + T("تراجع", "Revert") + "</button>" : "";
    return "<tr>" + td("#" + e.id + "<br><small>" + esc(String(e.created_at).replace("T", " ").slice(0, 16)) + "</small>", true) + td(op) + td('<span dir="auto">' + esc(e.key) + "</span>", true) + td("<small>" + vals + "</small>", true) + td(st + (e.published_at ? "<br><small>" + esc(day(e.published_at)) + "</small>" : ""), true) + td(b, true) + "</tr>";
  }
  function contentView(j) {
    var kinds = [["setting", T("إعدادات الموقع", "Site settings")]].concat(((C.sch && C.sch.colls) || []).map(function (c) { return [c.coll, T(c.ar, c.en)]; }));
    var h = '<p class="ad-m">' + T("كل تعديل يُحفظ مسودة أولاً وتراه في المعاينة، ثم «نشر» فيظهر في الموقع خلال دقيقة تقريباً، وفي الصفحات المولّدة (ملفات الشركات وخريطة الموقع) مع النشر التالي. «تراجع» يعيد العنصر كما كان. النص العام لا يقبل أرقام هواتف أو بريداً شخصياً.", "Every edit is saved as a draft first and shown in the preview; «Publish» puts it on the site within about a minute, and in the generated pages (company profiles, sitemap) with the next deploy. «Revert» puts the item back as it was. Public text takes no personal phone numbers or e-mail addresses.") + "</p>";
    h += '<div class="ad-n">' + kinds.map(function (k) { return '<button type="button" data-coll="' + k[0] + '"' + (C.coll === k[0] ? ' class="on"' : "") + ">" + esc(k[1]) + "</button>"; }).join("") + '</div><div id="cEd"></div>';
    if (C.coll === "setting") {
      var live = (j.live && j.live.settings) || {};
      h += '<form class="ad-form" data-cset><h3>' + T("إعدادات الموقع", "Site settings") + '</h3><div class="ad-fg">' + ((C.sch && C.sch.settings) || []).map(function (s) {
        var v = live[s.key] || (typeof s.seed === "object" ? s.seed : { value: s.seed });
        if (s.type === "bi") return '<label class="ad-f">' + esc(T(s.ar, s.en)) + ' ' + T("(عربي)", "(Arabic)") + '<input name="' + s.key + '.ar" value="' + esc(v.ar) + '"></label><label class="ad-f">' + esc(T(s.ar, s.en)) + ' ' + T("(إنجليزي)", "(English)") + '<input dir="ltr" name="' + s.key + '.en" value="' + esc(v.en) + '"></label>';
        return '<label class="ad-f">' + esc(T(s.ar, s.en)) + (s.type === "social" ? " <small>(" + T("اكتب - لإخفائه", "type - to hide it") + ")</small>" : "") + '<input dir="ltr" name="' + s.key + '" value="' + esc(v.value) + '"></label>';
      }).join("") + '</div><p class="ad-er" role="alert" hidden></p><div class="ad-bar"><button class="btn btn-green" type="submit">💾 ' + T("حفظ المتغيّر كمسودة", "Save what changed as drafts") + "</button></div></form>";
    } else {
      var c = collOf(C.coll);
      h += '<div class="ad-bar"><input data-cq placeholder="' + esc(T("ابحث بالاسم أو العنوان…", "Search by name or title…")) + '" value="' + esc(C.q) + '"><button class="btn btn-line btn-sm" data-csearch>' + T("بحث", "Search") + "</button>" + (c && c.add ? '<button class="btn btn-green btn-sm" data-cadd>➕ ' + T("إضافة", "Add") + "</button>" : "") + '</div><div id="cRes"><p class="ad-m">' + T("اكتب كلمة للبحث ثم اختر العنصر لتعديله أو إخفائه.", "Search, then pick the item to edit or hide.") + "</p></div>";
    }
    h += "<h2>" + T("التعديلات", "Edits") + "</h2>" + (j.available === false ? '<p class="ad-m">' + T("جدول التعديلات يُطبّق مع النشر التالي.", "The edits table is applied with the next deploy.") + "</p>"
      : table([["#", "#"], ["العملية", "Operation"], ["العنصر", "Item"], ["القيم", "Values"], ["الحالة", "Status"], ["", ""]], (j.edits || []).filter(function (e) { return e.coll === C.coll; }).map(editRow)));
    return h;
  }
  function search() {
    var host = D.getElementById("cRes"); if (!host) return;
    host.innerHTML = '<p class="ad-m">' + T("جارٍ التحميل…", "Loading…") + "</p>";
    need(SRCF[C.coll] || [], function () {
      var q = String(C.q || "").replace(/^\s+|\s+$/g, ""), all = rowsOf(C.coll), hit = all.filter(function (r) { return !q || String(r.title || "").indexOf(q) > -1 || String(r.key).indexOf(q) > -1; }).slice(0, 40);
      C.rows = all;
      host.innerHTML = table([["العنصر", "Item"], ["", ""]], hit.map(function (r, i) { return "<tr>" + td('<b dir="auto">' + esc(r.title) + "</b><br><small>" + esc(r.sub || "") + "</small>", true) + td('<button class="btn btn-line btn-sm" data-cedit="' + esc(r.key) + '">✏️ ' + T("تعديل", "Edit") + '</button> <button class="btn btn-line btn-sm" data-chide="' + esc(r.key) + '">🙈 ' + T("إخفاء", "Hide") + "</button>", true) + "</tr>"; }))
        + '<p class="ad-m">' + esc(T(hit.length + " من " + all.length, hit.length + " of " + all.length)) + "</p>";
    });
  }
  function rowByKey(k) { var r = null; (C.rows || []).forEach(function (x) { if (x.key === k) r = x; }); return r; }
  function itemForm(op, r) {
    var c = collOf(C.coll), host = D.getElementById("cEd"); if (!c || !host) return;
    var fs = c.fields.filter(function (f) { return !r || !r.only || r.only.indexOf(f.k) > -1; });
    host.innerHTML = '<form class="ad-form" data-citem data-op="' + op + '" data-key="' + esc(r ? r.key : "") + '"><h3>' + (op === "add" ? T("إضافة: ", "Add: ") + esc(T(c.ar, c.en)) : T("تعديل: ", "Edit: ") + '<bdi dir="auto">' + esc(r.title) + "</bdi>") + '</h3><div class="ad-fg">' + fs.map(function (f) { return input(f, r ? r.vals[f.k] : ""); }).join("")
      + '</div><p class="ad-er" role="alert" hidden></p><div class="ad-bar"><button class="btn btn-green" type="submit">👁️ ' + T("حفظ كمسودة ومعاينة", "Save as a draft and preview") + '</button><button class="btn btn-line" type="button" data-cx>' + T("إلغاء", "Cancel") + "</button></div></form>";
    host.scrollIntoView({ block: "start" });
  }
  function preview(e, before) {
    var host = D.getElementById("cEd"); if (!host) return;
    var rows = Object.keys(e.data || {}).map(function (k) { var a = before ? before[k] : "", b = e.data[k]; return "<tr>" + td(k) + td(a == null ? "" : a instanceof Array ? a.join("، ") : a) + td(b instanceof Array ? b.join("، ") : typeof b === "object" ? (b.ar || b.value || "") + (b.en ? " / " + b.en : "") : b) + "</tr>"; });
    host.innerHTML = '<div class="ad-form"><h3>👁️ ' + T("معاينة المسودة #", "Preview of draft #") + e.id + " — " + (e.op === "hide" ? T("سيُخفى هذا العنصر من الموقع", "this item will be hidden from the site") : e.op === "add" ? T("عنصر جديد", "a new item") : T("تعديل", "an edit")) + "</h3>"
      + (rows.length ? table([["الحقل", "Field"], ["الآن", "Now"], ["بعد النشر", "After publishing"]], rows) : "") + '<div class="ad-bar"><button class="btn btn-green" data-pub="' + e.id + '">🚀 ' + T("نشر", "Publish") + '</button><button class="btn btn-line" data-rev="' + e.id + '">' + T("حذف المسودة", "Discard") + "</button></div></div>";
    host.scrollIntoView({ block: "start" });
  }
  function draft(body, before, er) {
    return api("/content", body).then(function (j) { reloadContent(function () { preview(j.edit, before); }); }, function (x) { if (er) { er.hidden = false; er.textContent = pick(x); } else W.alert(pick(x)); });
  }
  function reloadContent(then) { api("/content").then(function (j) { S.data.content = j; shell(V.content(j)); if (then) then(); }, function (x) { shell('<p class="ad-er">' + esc(pick(x)) + "</p>"); }); }
  V.content = contentView;
  BOX.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("button") : null; if (!t || S.tab !== "content") return;
    if (t.getAttribute("data-coll")) { C.coll = t.getAttribute("data-coll"); C.q = ""; shell(V.content(S.data.content || {})); return; }
    if (t.hasAttribute("data-csearch")) { var qi = BOX.querySelector("[data-cq]"); C.q = qi ? qi.value : ""; search(); return; }
    if (t.hasAttribute("data-cadd")) { itemForm("add", null); return; }
    if (t.getAttribute("data-cedit")) { itemForm("set", rowByKey(t.getAttribute("data-cedit"))); return; }
    if (t.getAttribute("data-chide")) { var r = rowByKey(t.getAttribute("data-chide")); if (W.confirm(T("إخفاء هذا العنصر من الموقع؟ (مسودة أولاً، ثم «نشر»)", "Hide this item from the site? (a draft first, then «Publish»)") + "\n" + (r ? r.title : ""))) draft({ coll: C.coll, op: "hide", key: t.getAttribute("data-chide") }, null, null); return; }
    if (t.hasAttribute("data-cx")) { var h = D.getElementById("cEd"); if (h) h.innerHTML = ""; return; }
    if (t.getAttribute("data-pub")) { t.disabled = true; api("/content/" + t.getAttribute("data-pub") + "/publish", {}).then(function () { reloadContent(); }, function (x) { t.disabled = false; W.alert(pick(x)); }); return; }
    if (t.getAttribute("data-rev")) { if (!W.confirm(T("تأكيد التراجع؟", "Confirm the revert?"))) return; t.disabled = true; api("/content/" + t.getAttribute("data-rev") + "/revert", {}).then(function () { reloadContent(); }, function (x) { t.disabled = false; W.alert(pick(x)); }); }
  });
  BOX.addEventListener("submit", function (e) {
    var f = e.target; if (S.tab !== "content" || !f || !f.hasAttribute) return;
    if (f.hasAttribute("data-citem")) {
      e.preventDefault();
      var d = {}, op = f.getAttribute("data-op"), key = f.getAttribute("data-key"), r = rowByKey(key), er = f.querySelector(".ad-er");
      [].forEach.call(f.elements, function (x) { if (!x.name) return; var v = String(x.value || "").replace(/^\s+|\s+$/g, ""); if (op === "add" ? v : (!r || String(r.vals[x.name] == null ? "" : r.vals[x.name]) !== v)) d[x.name] = v; });
      if (op === "set" && d.official_email && !d.website && r && r.vals.website) d.website = r.vals.website;
      draft({ coll: C.coll, op: op, key: key, data: d }, r ? r.vals : null, er);
    } else if (f.hasAttribute("data-cset")) {
      e.preventDefault();
      var live = (S.data.content && S.data.content.live && S.data.content.live.settings) || {}, jobs = [], er2 = f.querySelector(".ad-er");
      ((C.sch && C.sch.settings) || []).forEach(function (s) {
        var cur = live[s.key] || (typeof s.seed === "object" ? s.seed : { value: s.seed });
        if (s.type === "bi") { var a = f.elements[s.key + ".ar"].value.replace(/^\s+|\s+$/g, ""), en = f.elements[s.key + ".en"].value.replace(/^\s+|\s+$/g, ""); if (a !== cur.ar || en !== cur.en) jobs.push({ coll: "setting", key: s.key, data: { ar: a, en: en } }); }
        else { var v = f.elements[s.key].value.replace(/^\s+|\s+$/g, ""); if (v !== cur.value) jobs.push({ coll: "setting", key: s.key, data: { value: v } }); }
      });
      if (!jobs.length) { er2.hidden = false; er2.textContent = T("لم يتغيّر شيء.", "Nothing changed."); return; }
      var i = 0, next = function () { if (i >= jobs.length) { reloadContent(); return; } api("/content", jobs[i++]).then(next, function (x) { er2.hidden = false; er2.textContent = pick(x); }); };
      next();
    }
  });


  /* ---------- sign-in and the admin check ---------- */
  function signin(msg) {
    BOX.innerHTML = '<div class="ad-top"><div><h1>🛡️ ' + T("لوحة الإدارة", "Admin panel") + "</h1><small>" + T("منصة صنع في قطر", "Made in Qatar Gate") + "</small></div></div>"
      + (msg ? '<p class="ad-er" role="alert">' + esc(msg) + "</p>" : "") + '<p class="ad-m">' + T("الدخول لإدارة المنصة فقط: اكتب بريد الإدارة، ويصلك عليه رمز من 6 أرقام. بعد الدخول يبقى هذا الجهاز مسجّلاً 30 يوماً، وتتجدد المدة تلقائياً كلما فتحت اللوحة، فلا تحتاج رمزاً جديداً إلا بعد «تسجيل الخروج» أو من جهاز آخر.", "For the platform's management only: type the management e-mail and a 6-digit code reaches it. Once signed in, this device stays signed in for 30 days, renewed each time you open the panel, so you need a new code only after «Sign out» or on another device.") + '</p><div id="admIn" class="ad-in"></div>';
    if (W.MIGAPI && W.MIGAPI.signin) W.MIGAPI.signin(D.getElementById("admIn"), { onDone: function () { start(); } });
  }
  function start() {
    if (!W.MIGAPI) { BOX.innerHTML = '<p class="ad-er">' + T("تعذّر التحميل، حدّث الصفحة.", "Could not load, please reload the page.") + "</p>"; return; }
    if (!W.MIGAPI.token()) { signin(""); return; }
    api("/whoami").then(function (j) { S.email = j.email; if (j.token) { try { localStorage.setItem("mig-tok", j.token); } catch (x) {} } var h = (location.hash || "").slice(1); go(h); },
      function (e) { if (e && e.code === "not_admin") { signin(pick(e)); return; } if (e && e.code === "unauthorized") { signin(""); return; } BOX.innerHTML = '<p class="ad-er" role="alert">' + esc(pick(e)) + "</p>"; });
  }
  /* ---------- «الشركات (العملاء)»: every directory company the public site shows (data/factories.js MIGFAC + data/oldfac.js MIGOLDFAC, with
     the published edits already applied by data/mig-overlay.js), read here in the browser; changes go through «تعديل الموقع» ---------- */
  var CO = { q: "", src: "", reg: "", sec: "", mail: "", acc: "", page: 0, list: null, members: null };
  function normN(s) { return String(s || "").toLowerCase().replace(/[ً-ٟـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^a-z0-9ء-ي]+/g, ""); }
  function profUrl(k, v) { return W.MIGPROF ? W.MIGPROF(k, v) : k === "x" ? "company.html#x-" + encodeURIComponent(v) : "company.html#" + v; }
  function coList() {
    var out = [], acc = {}, byName = {};
    ((CO.members && CO.members.members) || []).forEach(function (m) { if (m.profile_url) acc[String(m.profile_url).replace(/^\/+/, "")] = m; if (m.company) byName[normN(m.company)] = m; });
    arr(W.MIGFAC).forEach(function (o) { if (!o || !o.name_ar) return; var u = profUrl("x", o.slug); out.push({ key: "x:" + o.slug, src: "x", name: o.name_ar, en: o.name_en || "", sector: o.sector_ar || "", region: o.region_code || "", products: arr(o.main_products_ar).join("، "), email: o.official_email || "", url: u, account: acc[u] || acc[u + ".html"] || byName[normN(o.name_ar)] || byName[normN(o.name_en)] || null }); });
    arr(W.MIGOLDFAC).forEach(function (r, i) { if (!r || !r[0]) return; var u = profUrl("m", i); out.push({ key: "m:" + r[7], src: "m", name: r[0], en: "", sector: r[1] || "", region: r[10] || "", products: arr(r[9]).join("، "), email: "", url: u, account: acc[u] || acc[u + ".html"] || byName[normN(r[0])] || null }); });
    return out;
  }
  function regN(k) { var n = null; ((C.sch && C.sch.regions) || []).forEach(function (r) { if (r.code === k) n = r; }); return n ? T(n.ar, n.en) : k || "—"; }
  function coView() {
    if (!CO.list) return '<p class="ad-m">' + T("جارٍ تحميل الشركات…", "Loading the companies…") + "</p>";
    var L = CO.list, q = String(CO.q || "").replace(/^\s+|\s+$/g, ""), nq = normN(q), secs = {}, hit;
    L.forEach(function (c) { if (c.sector) secs[c.sector] = (secs[c.sector] || 0) + 1; });
    hit = L.filter(function (c) {
      if (CO.src && c.src !== CO.src) return false; if (CO.reg && c.region !== CO.reg) return false; if (CO.sec && c.sector !== CO.sec) return false;
      if (CO.mail === "1" && !c.email) return false; if (CO.mail === "0" && c.email) return false; if (CO.acc === "1" && !c.account) return false; if (CO.acc === "0" && c.account) return false;
      return !nq || normN(c.name + " " + c.en + " " + c.sector + " " + regN(c.region) + " " + c.products).indexOf(nq) > -1;
    });
    var per = 50, pages = Math.max(1, Math.ceil(hit.length / per)); if (CO.page >= pages) CO.page = pages - 1;
    var nx = L.filter(function (c) { return c.src === "x"; }).length, nm = L.length - nx;
    var sel = function (k, opts) { return '<select data-cof="' + k + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(CO[k]) === String(o[0]) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>"; };
    var h = '<div class="ad-g">' + tile(L.length, "كل شركات الدليل", "All directory companies") + tile(nm, "أعضاء المنصة (من الموقع القديم)", "Platform members (old site)") + tile(nx, "شركات من مصادر عامة", "Companies from public sources")
      + tile(L.filter(function (c) { return c.email; }).length, "لها بريد رسمي", "With an official e-mail") + tile(L.filter(function (c) { return c.account; }).length, "لها حساب على المنصة الجديدة", "With an account on the new platform") + "</div>";
    h += '<div class="ad-bar"><button class="btn btn-green btn-sm" data-qa="addco">➕ ' + T("إضافة شركة جديدة", "Add a new company") + '</button></div>';
    h += '<div class="ad-bar"><input data-coq placeholder="' + esc(T("ابحث: الاسم بالعربي أو الإنجليزي، القطاع، المنطقة، المنتج", "Search: name (Arabic / English), sector, region, product")) + '" value="' + esc(q) + '"><button class="btn btn-line btn-sm" data-cogo>' + T("بحث", "Search") + "</button>"
      + sel("src", [["", T("كل المصادر", "All sources")], ["m", T("أعضاء المنصة", "Platform members")], ["x", T("مصادر عامة", "Public sources")]])
      + sel("reg", [["", T("كل المناطق", "All regions")]].concat(((C.sch && C.sch.regions) || []).map(function (r) { return [r.code, T(r.ar, r.en)]; })))
      + sel("sec", [["", T("كل القطاعات", "All sectors")]].concat(Object.keys(secs).sort().map(function (s) { return [s, s + " (" + secs[s] + ")"]; })))
      + sel("mail", [["", T("البريد الرسمي: الكل", "Official e-mail: all")], ["1", T("له بريد رسمي", "Has one")], ["0", T("بلا بريد رسمي", "Has none")]])
      + sel("acc", [["", T("الحساب: الكل", "Account: all")], ["1", T("له حساب", "Has an account")], ["0", T("بلا حساب", "No account")]]) + "</div>";
    h += '<p class="ad-m">' + esc(T("النتائج: " + hit.length + " — صفحة " + (CO.page + 1) + " من " + pages, "Results: " + hit.length + " — page " + (CO.page + 1) + " of " + pages)) + "</p>";
    if (!hit.length) return h + '<p class="ad-m">' + T("لا توجد شركة بهذا البحث. جرّب كلمة أقصر، أو امسح الفلاتر، أو أضف الشركة بزر «إضافة شركة جديدة».", "No company matches. Try a shorter word, clear the filters, or add the company with «Add a new company».") + "</p>";
    h += table([["الشركة", "Company"], ["القطاع", "Sector"], ["المنطقة", "Region"], ["المصدر", "Source"], ["البريد الرسمي", "Official e-mail"], ["حساب", "Account"], ["", ""]], hit.slice(CO.page * per, CO.page * per + per).map(function (c) {
      return "<tr>" + td('<b dir="auto">' + esc(c.name) + "</b>" + (c.en ? '<br><small dir="ltr">' + esc(c.en) + "</small>" : "") + (c.products ? '<br><small dir="auto">' + esc(c.products.slice(0, 90)) + "</small>" : ""), true) + td(c.sector) + td(regN(c.region))
        + td(c.src === "m" ? chip("ok", "عضو", "Member") : chip("g", "مصادر عامة", "Public sources"), true) + td(c.email ? '<span dir="ltr">' + esc(c.email) + "</span>" : "—", true)
        + td(c.account ? chip("ok", "له حساب", "Has an account") + '<br><small dir="ltr">' + esc(c.account.email) + "</small>" : "—", true)
        + td('<button class="btn btn-line btn-sm" data-coedit="' + esc(c.key) + '">✏️ ' + T("تعديل صفحة الشركة", "Edit the company page") + '</button> <a class="btn btn-line btn-sm" href="' + esc(c.url) + '" target="_blank" rel="noopener">↗ ' + T("افتح الصفحة", "Open the page") + "</a>"
          + (c.account ? "" : ' <button class="btn btn-line btn-sm" data-coacc="' + esc(c.key) + '">👤 ' + T("إضافة كعضو", "Add as a member") + "</button>"), true) + "</tr>";
    })) + '<div class="ad-bar">' + (CO.page > 0 ? '<button class="btn btn-line btn-sm" data-copg="-1">→ ' + T("السابق", "Previous") + "</button>" : "") + (CO.page < pages - 1 ? '<button class="btn btn-line btn-sm" data-copg="1">' + T("التالي", "Next") + " ←</button>" : "") + "</div>";
    return h;
  }
  V.companies = function () { return coView(); };
  function coLoad() {
    shell('<p class="ad-m">' + T("جارٍ تحميل الشركات…", "Loading the companies…") + "</p>");
    var ready = function () { CO.list = coList(); C.rows = rowsOf("company"); shell(coView()); };
    var sch = C.sch ? null : api("/content/schema").then(function (j) { C.sch = j; }, function () {});
    api("/members").then(function (j) { CO.members = j; }, function () { CO.members = null; }).then(function () { return sch; }).then(function () { need(SRCF.company, ready); });
  }
  function coByKey(k) { var r = null; (CO.list || []).forEach(function (c) { if (c.key === k) r = c; }); return r; }
  /* the quick actions and the company rows' buttons */
  function openContent(coll, then) { C.coll = coll; C.q = ""; S.after = function () { need(SRCF[coll] || [], function () { C.rows = rowsOf(coll); if (then) then(); }); }; go("content"); }
  function act(k, key) {
    if (k === "addco") openContent("company", function () { itemForm("add", null); });
    else if (k === "addprod") openContent("product", function () { itemForm("add", null); });
    else if (k === "addnews") openContent("news", function () { itemForm("add", null); });
    else if (k === "settings") openContent("setting");
    else if (k === "editco") go("companies");
    else if (k === "addmem") { S.after = function () { showForm("add"); }; go("members"); }
    else if (k === "coedit") openContent("company", function () { itemForm("set", rowByKey(key)); });
    else if (k === "coacc") { var c = coByKey(key); S.after = function () { showForm("add", null, c ? { company: c.name, sector: c.sector, region: c.region, products: c.products, profile_url: "/" + String(c.url).replace(/^\/+/, "") } : null); }; go("members"); }
  }
  BOX.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("button") : null; if (!t) return;
    if (t.getAttribute("data-qa")) { act(t.getAttribute("data-qa")); return; }
    if (S.tab !== "companies") return;
    if (t.getAttribute("data-coedit")) { act("coedit", t.getAttribute("data-coedit")); return; }
    if (t.getAttribute("data-coacc")) { act("coacc", t.getAttribute("data-coacc")); return; }
    if (t.hasAttribute("data-cogo")) { var qi = BOX.querySelector("[data-coq]"); CO.q = qi ? qi.value : ""; CO.page = 0; shell(coView()); return; }
    if (t.getAttribute("data-copg")) { CO.page += +t.getAttribute("data-copg"); shell(coView()); window.scrollTo(0, 0); }
  });
  BOX.addEventListener("change", function (e) { var s = e.target; if (S.tab !== "companies" || !s.getAttribute || !s.getAttribute("data-cof")) return; CO[s.getAttribute("data-cof")] = s.value; CO.page = 0; shell(coView()); });
  BOX.addEventListener("keydown", function (e) { var s = e.target; if (S.tab === "companies" && s.hasAttribute && s.hasAttribute("data-coq") && e.keyCode === 13) { CO.q = s.value; CO.page = 0; shell(coView()); } });
  /* the directory's own numbers (computed from the data files the site loads) for the overview */
  function dirNumbers(host) {
    need(["data/oldfac.js", "data/oldprod.js", "data/oldtend.js", "data/oldrfq.js"], function () {
      var today = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10), x = arr(W.MIGFAC).filter(Boolean).length, m = arr(W.MIGOLDFAC).filter(function (r) { return r && r[0]; }).length;
      /* as the site counts them (site.py COUNTS): the open tenders = the members' own (MIGTEND) + the daily update's (REAL.tenders and
         tenders_intl) that close after today; the published RFQs = the members' (MIGRFQ) + the daily update's (category «rfq»), as
         rfqs.html lists them. A platform with no old site has no «old site members» tile. */
      var live = arr(W.REAL && W.REAL.tenders).concat(arr(W.REAL && W.REAL.tenders_intl)).filter(Boolean);
      /* open = the closing date is after today's Qatar date — a tender that closes today is closed (the one rule of the pages: site.py
         MIGOPEN, functions/_lib/open.js); a row without a date is not counted as open */
      var isOpen = function (d) { return W.MIGOPEN ? W.MIGOPEN(d) : /^\d{4}-\d\d-\d\d/.test(String(d || "")) && String(d).slice(0, 10) > today; };
      var open = arr(W.MIGTEND).filter(function (r) { return r && isOpen(r[9]); }).length + live.filter(function (t) { return isOpen(t.closing_date); }).length;
      var rfqs = arr(W.MIGRFQ).filter(Boolean).length + live.filter(function (t) { return t.category === "rfq"; }).length;
      var el = D.getElementById(host); if (!el) return;
      el.innerHTML = tile(x + m, "شركات الدليل", "Directory companies") + (m ? tile(m, "أعضاء (من الموقع القديم)", "Members (old site)") : "") + tile(x, "من مصادر عامة", "From public sources") + tile(arr(W.MIGOLDP).filter(Boolean).length, "منتجات الأعضاء", "Members' products")
        + tile(open, "مناقصات مفتوحة", "Open tenders") + tile(rfqs, "طلبات عروض الأسعار المنشورة", "Published RFQs") + tile(arr(W.REAL && W.REAL.news).filter(Boolean).length, "الأخبار", "News");
    });
  }
  W.MIGADMIN = { start: start, view: V };
  start();
})();
