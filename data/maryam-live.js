/* «@@ASSISTANT_AR@@» standing at the bottom-left of every page, like on Made in Egypt Gate: a cut-out of the real @@ASSISTANT_EN@@ (her Anam avatar),
   no box and no background, with an invitation bubble beside her («🎥 اضغط هنا ونتكلم», «💬 اكتبلي», «📝 سجّل مصنعك»).
   🎥 opens her live video call — the call ported from Made in Egypt Gate (data/maryam-call.js): the office stage, her live video,
   the captions and «🖥️ شاشة @@ASSISTANT_AR@@», the shared screen she drives with her tools. The call starts in the same tap (the browser lets the
   microphone start only from a tap). Never inside the call's own shared screen (MARYAM_EMBED). Nothing about the visitor is stored. ES5. */
(function () {
  if (window.__maryamLive || window.MARYAM_EMBED) return; window.__maryamLive = 1;
  var EN = function () { return window.MIGLANG === "en"; };
  var T = function (ar, en) { return EN() ? en : ar; };
  var FIG = "img/maryam-cut.webp"; /* her cut-out (no box, no background): the still picture before and without her clips */
  var st = { busy: false, live: false };
  var ss = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } };
  var PHONE = function () { return !!(window.matchMedia && matchMedia("(max-width: 640px)").matches); };
  /* ≤ 760 px: folded into her round button (CSS below): no clip, no voice, no box opening by itself */
  var SMALL = function () { return !!(window.matchMedia && matchMedia("(max-width: 760px)").matches); };
  var RM = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  var css = ""
    + ".shk{position:fixed;z-index:61;left:0;bottom:0;pointer-events:none;font-family:inherit}"
    + ".shk *{box-sizing:border-box}"
    + ".shk-fig{display:block;pointer-events:auto;cursor:pointer;height:clamp(230px,36vh,400px);width:auto;border:0;padding:0;background:none;margin:0 0 0 6px;transform-origin:50% 100%;filter:drop-shadow(0 10px 18px rgba(0,0,0,.28))}"
    + ".shk-fig{position:relative;width:calc(clamp(230px,36vh,400px) * .967);-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 7%,#000 93%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 7%,#000 93%,transparent 100%)}.shk-fig img{height:100%;width:100%;display:block;object-fit:contain}.shk-fig canvas{position:absolute;left:0;top:0;height:100%;width:100%;display:none}.shk-fig.shk-on canvas{display:block}.shk-fig.shk-on img{visibility:hidden}.shk-fig video{position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;pointer-events:none}.shk-fig video::-webkit-media-controls-start-playback-button{display:none!important;-webkit-appearance:none}.shk-fig.shk-on.shk-breathe{animation:none}"
    + ".shk-breathe{animation:shkB 4.6s ease-in-out infinite}"
    + ".shk-snd{position:absolute;bottom:58px;left:calc(6px + 12%);pointer-events:auto;cursor:pointer;border:0;border-radius:999px;padding:7px 13px;background:#0b5d2a;color:#fff;font:700 13.5px/1.2 inherit;font-family:inherit;box-shadow:0 6px 16px rgba(0,0,0,.28);animation:shkP 1.6s ease-in-out infinite}.shk-snd[hidden]{display:none}.shk.r .shk-snd{left:auto;right:calc(6px + 12%)}@keyframes shkP{50%{transform:scale(1.07)}}@media (prefers-reduced-motion:reduce){.shk-snd{animation:none}}"
    + "@keyframes shkB{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-3px) scale(1.008)}}"
    + ".shk-dot{position:absolute;left:calc(6px + 18%);bottom:14px;display:flex;align-items:center;gap:6px;background:#fff;color:#0F172A;border-radius:20px;padding:4px 10px 4px 8px;font:700 12px/1 inherit;font-family:inherit;box-shadow:0 3px 10px rgba(0,0,0,.18);pointer-events:auto;cursor:pointer;border:0}"
    + ".shk-dot i{width:9px;height:9px;border-radius:50%;background:#22C55E;display:block}"
    + ".shk-bub{position:absolute;bottom:clamp(120px,20vh,230px);left:calc(clamp(230px,36vh,400px) * .82);width:min(380px,calc(100vw - 24px));background:#fff;color:#0F172A;border-radius:18px;box-shadow:0 12px 36px rgba(0,0,0,.22);padding:16px 16px 14px;pointer-events:auto}"
    + ".shk-bub[hidden]{display:none}"
    + ".shk-bub:before{content:'';position:absolute;left:-9px;bottom:34px;border:10px solid transparent;border-right-color:#fff;border-left:0}"
    + ".shk-bub p{margin:0 28px 12px 4px;font-size:15.5px;line-height:1.75}"
    + ".shk-bx{position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;border:0;background:#F1F5F9;color:#475569;font-size:15px;cursor:pointer;line-height:28px;padding:0}"
    + ".shk[dir=rtl] .shk-bx{right:auto;left:8px}"
    + ".shk-big{display:block;width:100%;min-height:48px;border:0;border-radius:14px;background:#5E0F27;color:#fff;font:800 17px/1.2 inherit;font-family:inherit;cursor:pointer;margin-bottom:8px}"
    + ".shk-big.pulse{animation:shkP 1.2s ease-in-out 3}"
    + "@keyframes shkP{0%,100%{box-shadow:0 0 0 0 rgba(94,15,39,.45)}50%{box-shadow:0 0 0 9px rgba(94,15,39,0)}}"
    + ".shk-row{display:flex;gap:8px}"
    + ".shk-row button{flex:1;min-height:40px;border:0;border-radius:12px;font:700 14px/1.2 inherit;font-family:inherit;cursor:pointer}"
    + ".shk-chat{background:#F1F5F9;color:#0F172A}.shk-reg{background:#FBF3E4;color:#B91C1C}"
    + ".shk.r{left:auto;right:0}.shk.r .shk-fig{margin:0 6px 0 0}.shk.r .shk-dot{left:auto;right:calc(6px + 18%)}"
    + ".shk.r .shk-bub{left:auto;right:calc(clamp(230px,36vh,400px) * .82)}"
    + ".shk.r .shk-bub:before{left:auto;right:-9px;border-right-color:transparent;border-left:10px solid #fff;border-right:0}"
    + "@media (max-width:640px){.shk-fig{height:150px;width:145px}.shk-bub p{font-size:14px;margin-bottom:8px}.shk-big{min-height:42px;font-size:15.5px}.shk-bub,.shk.r .shk-bub{position:fixed;left:12px;right:12px;width:auto;bottom:158px}.shk-bub:before{display:none}.shk-dot{bottom:8px}}"
    + "@media (prefers-reduced-motion:reduce){.shk-breathe,.shk-big.pulse{animation:none}}"
    /* phones and small tablets (≤ 760 px, visitor audit 2026-12-13): she never covers the page — her figure folds into a 56 px round button
       with her face (a tap opens her box as before), her box opens only on a tap, and while the visitor types in a field she steps away
       (html.mig-typing, site.py) */
    + "@media (max-width:760px){.shk-fig,.shk-snd{display:none!important}"
    + ".shk-dot,.shk.r .shk-dot{position:fixed;left:12px;right:auto;bottom:calc(12px + env(safe-area-inset-bottom,0px));width:56px;height:56px;padding:0;border-radius:50%;border:3px solid #fff;background:#F6EEF0 var(--shk-face) 50% 6%/170% auto no-repeat;box-shadow:0 8px 20px -6px rgba(0,0,0,.4);gap:0}"
    + ".shk.r .shk-dot{left:auto;right:12px}"
    + ".shk-dot i{position:absolute;top:1px;right:1px;width:12px;height:12px;border:2px solid #fff}"
    + ".shk-dot span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}"
    + ".shk-bub,.shk.r .shk-bub{position:fixed;left:12px;right:auto;bottom:calc(78px + env(safe-area-inset-bottom,0px));width:min(320px,calc(100vw - 24px))}.shk.r .shk-bub{left:auto;right:12px}.shk-bub:before{display:none}}";
  var sEl = document.createElement("style"); sEl.textContent = css; document.head.appendChild(sEl);

  var root = document.createElement("div");
  root.className = "shk"; root.setAttribute("translate", "no"); root.style.setProperty("--shk-face", 'url("' + FIG + '")');
  root.innerHTML = '<button type="button" class="shk-fig"><img src="' + FIG + '" alt="" width="580" height="600" decoding="async"><canvas width="580" height="600" aria-hidden="true"></canvas></button>'
    + '<button type="button" class="shk-dot"><i></i><span></span></button><button type="button" class="shk-snd" hidden>' + (EN() ? "🔊 Listen to @@ASSISTANT_EN@@" : "🔊 اسمع @@ASSISTANT_AR@@") + '</button>'
    + '<div class="shk-bub" hidden role="dialog"><button type="button" class="shk-bx" aria-label="✕">✕</button><p></p>'
    + '<button type="button" class="shk-big"></button><div class="shk-row"><button type="button" class="shk-chat"></button><button type="button" class="shk-reg"></button></div></div>';
  var q = function (s) { return root.querySelector(s); };
  var snd = q(".shk-snd"), fig = q(".shk-fig"), dot = q(".shk-dot"), bub = q(".shk-bub"), big = q(".shk-big");

  function paint() {
    root.setAttribute("dir", EN() ? "ltr" : "rtl"); root.setAttribute("lang", EN() ? "en" : "ar"); root.className = EN() ? "shk r" : "shk";
    fig.setAttribute("aria-label", T("@@ASSISTANT_AR@@، مساعدة المنصة", "@@ASSISTANT_EN@@, the platform's assistant"));
    q(".shk-dot span").textContent = T("@@ASSISTANT_AR@@", "@@ASSISTANT_EN@@");
    q(".shk-bub p").textContent = T("حياكم الله في منصة صنع في قطر! 👋 أنا @@ASSISTANT_AR@@. تبي أدوّر لك على مصنع، ولا منتج، ولا مناقصة؟",
      "Welcome to Made in Qatar Gate! 👋 I'm @@ASSISTANT_EN@@. Shall I find you a factory, a product or a tender?");
    big.textContent = "🎥 " + T("اضغط هنا ونتكلم", "Tap here and let's talk");
    q(".shk-chat").textContent = "💬 " + T("اكتبلي", "Write to me");
    q(".shk-reg").textContent = "📝 " + T("سجّل مصنعك", "Register your factory");
  }
  function openBub(pulse) { if (st.busy || st.live) return; bub.hidden = false; try { if (window.MARYAM_CALL && MARYAM_CALL.warm) MARYAM_CALL.warm(); } catch (e) {} if (pulse && !RM) { big.classList.remove("pulse"); void big.offsetWidth; big.classList.add("pulse"); } }
  function shutBub() { bub.hidden = true; ss("shk-shut", "1"); }
  fig.onclick = function () { if (st.busy || st.live) return; if (bub.hidden) openBub(true); else shutBub(); };
  dot.onclick = function () { if (!st.busy && !st.live) openBub(true); };
  q(".shk-bx").onclick = shutBub;
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !bub.hidden) shutBub(); });
  big.onclick = function () { if (vTalk && cur === vTalk) { vTalk.pause(); idle(); } start(); };
  /* 💬 «اكتبلي»: the platform's contact form (no WhatsApp number is published for Qatar yet: docs/OWNER-TODO.md) */
  q(".shk-chat").onclick = function () { bub.hidden = true; location.href = "contact.html#rfq-form"; };
  q(".shk-reg").onclick = function () { location.href = "register.html"; };

  /* 🎥: the ported call (data/maryam-call.js, loaded on every page before this file) */
  function start() {
    var C = window.MARYAM_CALL;
    bub.hidden = true;
    if (C && C.open) { C.open({ start: true }); return; }
    q(".shk-bub p").textContent = T("ما قدرنا نحمّل المكالمة. حدّث الصفحة وجرّب مرة ثانية.", "The call could not load. Refresh the page and try again."); bub.hidden = false;
  }
  /* while the call is open her figure waits (the stage covers the page); back when it closes */
  window.addEventListener("maryam:call", function (e) { var o = !!(e && e.detail && e.detail.open); st.live = o; root.style.visibility = o ? "hidden" : ""; if (!o) paint(); });

  /* ---------- her motion and her voice (pre-rendered clips of her Anam avatar, packed alpha: colour on top, alpha as grey below) ----------
     Before any tap she moves silently (her idle loop, muted) where the browser allows it; at the visitor's FIRST tap or key anywhere on the
     page (once per tab session, Arabic pages only) she says her welcome with her own voice and lip-sync, then goes back to her idle loop. A
     page that opens tries her voice at once (allowed where the browser's own media rules allow it); refused → «🔊 اسمع @@ASSISTANT_AR@@» and the first tap.
     iPhone (2026-11-29, the owner's report: her welcome heard, her figure a still boxed photo): Safari plays and decodes only a video that is
     IN the page, so both clips sit inside her figure (invisible: the canvas shows the cut-out); in Low Power Mode Safari refuses every play()
     without a tap, even muted, so her still cut-out (FIG) waits, breathing, and the first tap starts the clip (each tap event of that touch is
     tried: pointerdown, touchend, click). The voice is the talking clip's own sound track, so voice and lips are one element; if her picture
     does not reach the canvas while the voice runs, the voice stops (never a voice without her moving, never a moving mouth without it).
     Reduced motion → her still picture; Save-Data → nothing loads before a tap on her; the tab hidden or no sign of the visitor for 25 s → she
     rests (nothing decoded). The picture and the clips are versioned by deploy/bust.py (?v=), so a changed file never shows an old copy. */
  var cnv = fig.querySelector("canvas"), cx = null, bufC = null, bufX = null, outI = null, vIdle = null, vTalk = null, cur = null, tmr = 0, lastAct = Date.now();
  var SAVE = !!(navigator.connection && navigator.connection.saveData);
  /* her own clips, made from her own Anam avatar (2026-11-28, owner's approval): media/maryam/maryam-cut-idle.mp4 (the avatar's idle loop) and
     media/maryam/maryam-cut-home.mp4 (her welcome, Anam avatar video avv_ae527fa0-06fb-4f8a-b765-17c641a2c99f); the clips of another persona are never used here */
  var HAS_VID = true, V_IDLE = "media/maryam/maryam-cut-idle.mp4", V_HOME = "media/maryam/maryam-cut-home.mp4";
  var CAN = HAS_VID && !RM && !SMALL() && !!(cnv && cnv.getContext) && (function () { try { var v = document.createElement("video"); return !!(v.canPlayType('video/mp4; codecs="avc1.64001F, mp4a.40.2"') || v.canPlayType('video/mp4; codecs="avc1.42E01E"')); } catch (e) { return false; } })();
  var idleOk = false, idleTry = 0, talkSeen = false, gBusy = 0;
  if (!RM) fig.className += " shk-breathe"; /* her still picture breathes until the clip's own motion takes over (.shk-on) */
  function mkV(src, loop) {
    var v = document.createElement("video");
    v.muted = !!loop; v.defaultMuted = !!loop; if (loop) v.setAttribute("muted", "");
    v.loop = !!loop; v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", ""); v.setAttribute("disableremoteplayback", "");
    v.setAttribute("aria-hidden", "true"); v.setAttribute("tabindex", "-1");
    v.preload = loop && !SAVE ? "auto" : "none"; v.src = src;
    fig.insertBefore(v, fig.firstChild); /* in the page and in view (iOS Safari): never shown itself, the canvas shows her */
    return v;
  }
  function frame() {
    tmr = 0;
    if (!cur || st.live || document.hidden) return;
    if (cur.readyState >= 2 && cur.videoWidth) {
      try {
        if (!cx) { cx = cnv.getContext("2d"); bufC = document.createElement("canvas"); bufC.width = 580; bufC.height = 1200; bufX = bufC.getContext("2d", { willReadFrequently: true }) || bufC.getContext("2d"); outI = cx.createImageData(580, 600); }
        bufX.drawImage(cur, 0, 0, 580, 1200);
        var d = bufX.getImageData(0, 0, 580, 1200).data, o = outI.data, n = 580 * 600 * 4, i, a = 0;
        for (i = 0; i < n; i += 4) { o[i] = d[i]; o[i + 1] = d[i + 1]; o[i + 2] = d[i + 2]; o[i + 3] = d[n + i]; a += d[n + i]; }
        /* a real frame of her (her figure fills about half of it); an empty one (a video the browser did not decode) never replaces her picture */
        if (a > 580 * 600 * 25) {
          cx.putImageData(outI, 0, 0);
          if (cur === vTalk && cur.currentTime > 0) talkSeen = true;
          if (fig.className.indexOf(" shk-on") < 0) fig.className += " shk-on"; /* not "vid": the home page has its own .vid card style (a box), and she stands free */
        }
      } catch (e) { CAN = false; stopAll(); return; }
    }
    if (guard()) return;
    if (cur === vIdle && Date.now() - lastAct > 25000) { vIdle.pause(); return; } /* resting until the visitor moves again */
    tmr = setTimeout(frame, cur === vTalk ? 40 : 66);
  }
  /* her voice runs but her picture does not reach the canvas: the voice stops, her still picture stays */
  function guard() {
    if (cur !== vTalk || !vTalk || talkSeen || vTalk.paused || !(vTalk.currentTime > 1)) return false;
    CAN = false; stopAll(); snd.hidden = true; return true;
  }
  function loop() { if (!tmr && CAN) tmr = setTimeout(frame, 30); }
  function idle() {
    if (!CAN || st.live || (SAVE && !idleOk)) return;
    if (!vIdle) vIdle = mkV(V_IDLE, true);
    cur = vIdle; var pr = null; try { pr = vIdle.play(); } catch (e) { pr = null; }
    if (pr && pr.then) pr.then(idlePlayed, function () {}); else idlePlayed();
    loop();
  }
  /* her idle loop has played once (from now on Safari lets it play without a tap); paused again when her welcome took over meanwhile */
  function idlePlayed() { idleOk = true; if (cur && cur !== vIdle && vIdle) try { vIdle.pause(); } catch (e) {} }
  function stopAll() { if (vTalk) try { vTalk.pause(); } catch (e) {} if (vIdle) try { vIdle.pause(); } catch (e2) {} cur = null; if (tmr) { clearTimeout(tmr); tmr = 0; } fig.className = fig.className.replace(" shk-on", ""); }
  /* auto = the page just opened: like on Made in Egypt Gate, she tries to speak at once; a browser that allows sound (a site the
     visitor already uses, or Edge / Chrome's own media rules) plays it, one that refuses keeps her moving silently (or her still picture)
     with «🔊 اسمع @@ASSISTANT_AR@@», and her first tap anywhere starts the voice. Returns the play() promise (or null). */
  function talk(auto, noBub) {
    if (!CAN || st.live || EN() || ss("shk-talked")) return null;
    if (!vTalk) { vTalk = mkV(V_HOME, false); vTalk.onended = function () { if (cur === vTalk) idle(); }; vTalk.addEventListener("timeupdate", guard); }
    vTalk.muted = false; vTalk.volume = 1; try { vTalk.currentTime = 0; } catch (e) {}
    var pr = null; try { pr = vTalk.play(); } catch (e) { pr = null; }
    cur = vTalk; talkSeen = false; if (idleOk && vIdle && !vIdle.paused) try { vIdle.pause(); } catch (e3) {}
    loop();
    var ok = function () { ss("shk-talked", "1"); snd.hidden = true; if (!noBub && bub.hidden && !st.live) openBub(false); };
    if (pr && pr.then) pr.then(ok, function () { if (cur === vTalk) { cur = null; idle(); } if (auto && !ss("shk-talked")) snd.hidden = false; });
    else ok();
    return pr;
  }
  snd.onclick = function () { snd.hidden = true; talk(false, false); };
  function wake() { lastAct = Date.now(); if (cur === vIdle && vIdle && vIdle.paused && !st.live && !document.hidden) { var pr = vIdle.play(); if (pr && pr.catch) pr.catch(function () {}); loop(); } }
  /* every tap or key on the page (a user gesture) until both clips have played once: her idle loop is started inside it (Safari then lets
     it play again later without a tap: after her welcome, after a call, after a rest) and, the first time, her welcome. A tap on her own
     buttons only unlocks the idle loop (they act at once); a tap on her figure opens her box itself. */
  function onTap(e) {
    if (!CAN || st.live) return;
    var t = e && e.target, el = t && t.closest ? t : null;
    var own = !!(el && el.closest(".shk-big,.shk-chat,.shk-reg,.shk-bx,.shk-snd")), onHer = !!(el && el.closest(".shk-fig,.shk-dot"));
    if (SAVE && !onHer && !own) return; /* Save-Data: only a tap on her loads her clips */
    var wantTalk = !own && !EN() && !ss("shk-talked") && !(vTalk && cur === vTalk && !vTalk.paused);
    if (idleOk && !wantTalk) return;
    if (!idleOk && !idleTry && !(vIdle && cur === vIdle && !vIdle.paused)) {
      if (!vIdle) vIdle = mkV(V_IDLE, true);
      var pi = null; try { pi = vIdle.play(); } catch (x) { pi = null; }
      var gotIdle = function () { idleTry = 0; idlePlayed(); if (!cur) idle(); };
      if (pi && pi.then) { idleTry = 1; pi.then(gotIdle, function () { idleTry = 0; }); } else gotIdle();
      if (!cur && !wantTalk) { cur = vIdle; loop(); }
    }
    if (wantTalk && !gBusy) {
      snd.hidden = true;
      var p = talk(false, onHer); if (!p || !p.then) return;
      gBusy = setTimeout(function () { gBusy = 0; }, 4000); /* the next event of the same touch waits for this answer */
      p.then(function () { clearTimeout(gBusy); gBusy = 0; }, function () { clearTimeout(gBusy); gBusy = 0; });
    }
  }
  if (CAN) ["pointerdown", "touchend", "click", "keydown"].forEach(function (ev) { document.addEventListener(ev, onTap, true); });
  ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"].forEach(function (ev) { window.addEventListener(ev, wake, { passive: true }); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { if (vTalk && cur === vTalk) { vTalk.pause(); } if (vIdle) vIdle.pause(); } else wake(); });
  window.addEventListener("maryam:call", function (e) { if (e && e.detail && e.detail.open) stopAll(); else setTimeout(idle, 400); });

  /* the language switch repaints the words */
  document.addEventListener("click", function (ev) { var t = ev.target; if (t && t.closest && t.closest("#lng")) setTimeout(paint, 50); });

  function mount() {
    paint(); document.body.appendChild(root);
    if (CAN && !SAVE) { var go = function () { setTimeout(function () { if (!ss("shk-talked") && !EN() && !st.live) talk(true); else idle(); }, 700); }; if (document.readyState === "complete") go(); else window.addEventListener("load", go); }
    if (window.MIGAPI && MIGAPI.paintReg) MIGAPI.paintReg(); /* «📝 سجّل مصنعك» hidden for an active member */
    /* the invitation opens by itself once per tab session, a moment after the page settles; ✕ → never by itself again in this tab */
    if (!ss("shk-shut") && !ss("shk-invited")) setTimeout(function () { if (!SMALL() && !ss("shk-shut") && !document.documentElement.classList.contains("mig-gated")) { ss("shk-invited", "1"); openBub(true); if (PHONE()) setTimeout(function () { if (!st.live && !bub.hidden && !bub.matches(":hover") && !bub.contains(document.activeElement) && !(vTalk && cur === vTalk && !vTalk.paused)) bub.hidden = true; }, 9000); } }, PHONE() ? 6000 : 2500);
  }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  window.MARYAM_LIVE = { open: start, close: function () { if (window.MARYAM_CALL) window.MARYAM_CALL.close(); }, invite: function () { openBub(true); }, state: function () { return { busy: st.busy, live: st.live }; } };
})();
