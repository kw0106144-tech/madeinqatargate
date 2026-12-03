/* data/relay.js — «رسائل عبر المنصة» (owner decision 2026-12-03, functions/_lib/relay.js): the message box of one buyer ↔ supplier thread,
   drawn by the tracking page (data/orders.js: «رسالة للمورّد» under each quote) and by the factory dashboard (dash.part.html: «رسالة
   للمشتري» under each request of «طلبات واردة لي» and each purchase order). The host sends the text with its own API call and redraws:
     MIGRELAY.box(thread, {side: "buyer" | "supplier", key: "<thread id or request ref>", other: "<the other side's name>"}) → HTML
     MIGRELAY.text(form) → the typed text · MIGRELAY.check(form) → "" or the refusal shown before sending · MIGRELAY.err(form, message)
   thread = {messages: [{side, text, at, via}], can_write}. Every server string is escaped. Arabic first with the English twin (T). ES5. */
(function () {
  "use strict";
  var W = window;
  function T(a, e) { return W.MIGLANG === "en" ? e : a; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function when(s) { return String(s || "").slice(0, 16).replace("T", " "); }
  var CSS = ".mr{display:flex;flex-direction:column;gap:8px;border:1px dashed var(--line,#d6d6d6);border-radius:12px;padding:10px 12px;background:var(--surface,#fff);margin:0}"
    + ".mr .mr-t{font-size:.95rem;font-weight:800}.mr .mr-h{color:var(--muted,#666);font-size:.82rem;margin:0;line-height:1.6}"
    + ".mr ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;max-height:360px;overflow:auto}"
    + ".mr li{max-width:88%;border-radius:12px;padding:6px 10px;font-size:.9rem;white-space:pre-line;overflow-wrap:anywhere;background:var(--sunken,#f3f3f3)}"
    + ".mr li.me{align-self:flex-start;background:#E8F4EC}.mr li.them{align-self:flex-end}.mr li small{display:block;color:var(--muted,#666);font-size:.72rem;margin-top:2px}"
    + ".mr textarea{font:inherit;width:100%;box-sizing:border-box;border:1px solid var(--line,#ddd);border-radius:10px;padding:8px 10px;min-height:64px;background:var(--surface,#fff)}"
    + ".mr .mr-er{color:#B42318;font-weight:700;font-size:.86rem;margin:0}.mr .mr-b{display:flex;gap:8px;flex-wrap:wrap;align-items:center}"
    + "@media (max-width:560px){.mr li{max-width:100%}.mr .mr-b .btn{flex:1 1 auto;justify-content:center;text-align:center}}";
  function css() { if (!W.document || document.getElementById("mr-css")) return; var s = document.createElement("style"); s.id = "mr-css"; s.textContent = CSS; document.head.appendChild(s); }
  /* the plainest cases of the server's refusal (functions/_lib/contacts.js), checked before sending: an e-mail address, a link, an
     @handle. Everything else (phone numbers, «واتساب + digits» …) is the server's decision (400 contact_in_text, shown as it says) */
  var RX = [/[^\s@]+\s?@\s?[^\s@]+\s?\.\s?[a-z]{2,}/i, /https?:\/\/|www\.|\b(?:wa|t)\.me\b/i, /(^|[^\w@.])@[a-z_][a-z0-9_.]{2,29}/i];
  function check(form) {
    var t = text(form);
    if (t.length < 2) return T("اكتب رسالتك.", "Write your message.");
    for (var i = 0; i < RX.length; i++) if (RX[i].test(t)) return T("احذف بيانات التواصل (رقم هاتف أو واتساب، بريد إلكتروني، رابط أو حساب تواصل اجتماعي): التواصل بين المشتري والمورّد يتم عبر المنصة.", "Remove the contact details (a phone or WhatsApp number, an e-mail address, a link or a social handle): the buyer and the supplier deal through the platform.");
    return "";
  }
  function box(th, o) {
    css(); th = th || {}; o = o || {};
    var buyer = o.side === "buyer", msgs = th.messages || [];
    var h = '<form class="mr" data-relay="' + esc(o.key || "") + '" novalidate translate="no"><b class="mr-t">💬 ' + (buyer ? T("رسالة للمورّد", "Message to the supplier") : T("رسالة للمشتري", "Message to the buyer")) + (o.other ? ' <bdi dir="auto" style="font-weight:600">— ' + esc(o.other) + "</bdi>" : "") + "</b>";
    h += '<p class="mr-h">' + (buyer ? T("اكتب للمورّد هنا أو ردّ على بريده: تصل رسالتك إليه عبر المنصة، ويصلك ردّه هنا وعلى بريدك. لا يرى أيٌّ منكما بريد الآخر أو هاتفه.", "Write to the supplier here or reply to his e-mail: your message reaches him through the platform, and his answer appears here and in your e-mail. Neither of you sees the other's e-mail or phone.")
      : T("اكتب للمشتري هنا أو ردّ على بريد رسالته: تصل رسالتك إليه عبر المنصة، ويصلك ردّه هنا وعلى بريدك. لا يرى أيٌّ منكما بريد الآخر أو هاتفه.", "Write to the buyer here or reply to his message's e-mail: your message reaches him through the platform, and his answer appears here and in your e-mail. Neither of you sees the other's e-mail or phone.")) + "</p>";
    if (msgs.length) h += '<ol aria-label="' + esc(T("الرسائل", "Messages")) + '">' + msgs.map(function (m) {
      var mine = m.side === o.side, who = mine ? T("أنت", "You") : m.side === "buyer" ? T("المشتري", "The buyer") : T("المورّد", "The supplier");
      return '<li class="' + (mine ? "me" : "them") + '"><span dir="auto">' + esc(m.text) + "</span><small>" + esc(who) + " · " + esc(when(m.at)) + (m.via === "email" ? " · " + esc(T("بالبريد", "by e-mail")) : "") + "</small></li>";
    }).join("") + "</ol>";
    if (th.can_write) h += '<textarea maxlength="2000" rows="3" dir="auto" aria-label="' + esc(buyer ? T("رسالتك للمورّد", "Your message to the supplier") : T("رسالتك للمشتري", "Your message to the buyer")) + '"></textarea>'
      + '<small class="mr-h">ℹ️ ' + T("لا تكتب بيانات تواصل (رقم هاتف أو واتساب، بريد إلكتروني، رابط أو حساب تواصل اجتماعي): الرسالة التي فيها بيانات تواصل لا تُرسل.", "Do not write contact details (a phone or WhatsApp number, an e-mail address, a link or a social handle): a message that carries them is not sent.") + "</small>"
      + '<p class="mr-er" role="alert" hidden></p><div class="mr-b"><button type="submit" class="btn btn-green btn-sm">✉️ ' + T("أرسل عبر المنصة", "Send through the platform") + "</button></div>";
    else if (!msgs.length) h += '<p class="mr-h">' + T("لا توجد رسائل على هذا الطلب.", "No messages on this request.") + "</p>";
    return h + "</form>";
  }
  function text(form) { var t = form && form.querySelector("textarea"); return t ? String(t.value || "").replace(/^\s+|\s+$/g, "") : ""; }
  function err(form, m) { var e = form && form.querySelector(".mr-er"); if (e) { e.textContent = m || ""; e.hidden = !m; } var b = form && form.querySelector("button[type=submit]"); if (b) b.disabled = false; }
  function busy(form) { err(form, ""); var b = form && form.querySelector("button[type=submit]"); if (b) b.disabled = true; }
  W.MIGRELAY = { box: box, text: text, check: check, err: err, busy: busy, v: 1 };
})();
