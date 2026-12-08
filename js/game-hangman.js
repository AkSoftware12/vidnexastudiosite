/* Vidnexa Studio games – shared helpers (storage, sound, overlays, controls). No dependencies. */
(function () {
  "use strict";
  var VX = window.VX, $ = VX.$, $$ = VX.$$;
  var G = VX.G = {};

  var ls = G.ls = {
    get: function (k, d) { try { var v = localStorage.getItem("vx_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("vx_" + k, JSON.stringify(v)); } catch (e) {} }
  };
  G.rand = function (n) { return Math.floor(Math.random() * n); };
  G.shuffle = function (a) { for (var i = a.length - 1; i > 0; i--) { var j = G.rand(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  G.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  G.time = function (s) { s = Math.floor(s); var m = Math.floor(s / 60); return m + ":" + ("0" + (s % 60)).slice(-2); };
  G.hud = function (items) {
    return '<div class="ghud">' + items.map(function (i) { return '<div class="stat"><b id="' + i[0] + '">' + i[2] + "</b><span>" + i[1] + "</span></div>"; }).join("") + "</div>";
  };
  G.set = function (r, id, v) {
    var e = $("#" + id, r); if (!e) return; var old = e.textContent; e.textContent = v;
    if (old !== String(v) && e.closest && e.closest(".ghud")) { e.classList.remove("bump"); void e.offsetWidth; e.classList.add("bump"); }
  };

  /* ---- sound (only starts after the player taps; can be muted) ---- */
  var ac = null; G.sound = ls.get("snd", true);
  function actx() {
    if (!ac) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  G.tone = function (f, d, type, v, to) {
    if (!G.sound) return;
    try {
      var a = actx(); if (!a) return; d = d || .12; v = v || .07;
      var o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
      o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + .02);
    } catch (e) {}
  };
  G.sfx = {
    tap: function () { G.tone(520, .06, "triangle", .05); },
    pop: function () { G.tone(420, .07, "square", .03, 760); },
    good: function () { G.tone(660, .09, "sine"); setTimeout(function () { G.tone(880, .12, "sine"); }, 80); },
    bad: function () { G.tone(190, .25, "sawtooth", .05, 90); },
    lose: function () { G.tone(320, .35, "sawtooth", .05, 110); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { setTimeout(function () { G.tone(f, .18, "triangle", .07); }, i * 110); }); },
    roll: function () { for (var i = 0; i < 7; i++) (function (i) { setTimeout(function () { G.tone(260 + Math.random() * 240, .035, "square", .025); }, i * 55); })(i); },
    hop: function (k) { G.tone(480 + (k || 0) * 40, .06, "triangle", .045, 720 + (k || 0) * 40); },
    coin: function () { G.tone(988, .07, "square", .03); setTimeout(function () { G.tone(1319, .14, "square", .03); }, 70); },
    knock: function (v) { G.tone(160 + Math.random() * 60, .05, "triangle", Math.min(.09, .02 + (v || 1) * .01)); },
    whoosh: function () { G.tone(900, .22, "sine", .03, 180); },
    capture: function () { G.tone(700, .08, "sawtooth", .05, 300); setTimeout(function () { G.tone(240, .22, "triangle", .06, 90); }, 90); }
  };
  G.buzz = function (ms) { try { if (G.sound && navigator.vibrate) navigator.vibrate(ms || 30); } catch (e) {} };
  var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- particle effects layer over a game stage ---- */
  G.fx = function (stage) {
    if (stage._fx) return stage._fx;
    var c = document.createElement("canvas"); c.className = "gfx"; c.setAttribute("aria-hidden", "true"); stage.appendChild(c);
    var x = c.getContext("2d"), parts = [], texts = [], raf = 0, W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
    function size() { var b = stage.getBoundingClientRect(); W = b.width; H = b.height; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function loop() {
      x.clearRect(0, 0, W, H);
      parts = parts.filter(function (p) {
        p.vy += p.g; p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life -= p.decay;
        if (p.life <= 0) return false;
        x.save(); x.globalAlpha = Math.min(1, p.life * 1.5); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c;
        if (p.shape === "rect") x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); else { x.beginPath(); x.arc(0, 0, p.s / 2, 0, 7); x.fill(); }
        x.restore(); return true;
      });
      texts = texts.filter(function (t) {
        t.life -= .018; if (t.life <= 0) return false;
        var k = 1 - t.life; x.save(); x.globalAlpha = Math.min(1, t.life * 2); x.font = "900 " + t.size * (1 + Math.min(.25, k * 2)) + "px Inter,system-ui,sans-serif";
        x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 5; x.strokeStyle = "rgba(10,8,30,.75)"; x.strokeText(t.s, t.x, t.y - k * 46);
        x.fillStyle = t.c; x.fillText(t.s, t.x, t.y - k * 46); x.restore(); return true;
      });
      if (parts.length || texts.length) raf = requestAnimationFrame(loop); else { raf = 0; x.clearRect(0, 0, W, H); }
    }
    function kick() { if (!raf) { size(); raf = requestAnimationFrame(loop); } }
    var api = {
      /* fx, fy are 0..1 fractions of the stage */
      burst: function (fx, fy, cols, n, speed) {
        if (reduceMotion) return; kick(); cols = cols || ["#FDE047", "#F472B6", "#60A5FA", "#34D399"]; n = n || 18; speed = speed || 5;
        for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, v = speed * (.4 + Math.random()); parts.push({ x: fx * W, y: fy * H, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .12, drag: .96, r: 0, vr: .2, s: 4 + Math.random() * 5, c: cols[i % cols.length], life: 1, decay: .022 + Math.random() * .02, shape: "dot" }); }
      },
      confetti: function () {
        if (reduceMotion) return; kick(); var cols = ["#F43F5E", "#FACC15", "#22D3EE", "#A855F7", "#34D399", "#FB923C", "#fff"];
        for (var i = 0; i < 140; i++) parts.push({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .45, vx: (Math.random() - .5) * 15, vy: -6 - Math.random() * 9, g: .22, drag: .985, r: Math.random() * 6, vr: (Math.random() - .5) * .4, s: 7 + Math.random() * 7, c: cols[i % cols.length], life: 1.4, decay: .007 + Math.random() * .006, shape: "rect" });
      },
      text: function (fx, fy, s, c, size) { kick(); texts.push({ x: fx * W, y: fy * H, s: s, c: c || "#FDE047", size: size || 28, life: 1 }); }
    };
    stage._fx = api; return api;
  };
  G.shake = function (el) { if (reduceMotion || !el) return; el.classList.remove("gshake"); void el.offsetWidth; el.classList.add("gshake"); };
  G.soundBtn = function (btn) {
    function paint() { btn.textContent = G.sound ? "🔊 Sound on" : "🔇 Sound off"; btn.setAttribute("aria-pressed", String(G.sound)); }
    btn.addEventListener("click", function () { G.sound = !G.sound; ls.set("snd", G.sound); paint(); if (G.sound) G.sfx.tap(); });
    paint();
  };

  /* ---- overlay card inside the game area (not a popup) ---- */
  G.closeOverlay = function (stage) { $$(".govl", stage).forEach(function (e) { e.remove(); }); };
  G.overlay = function (stage, o) {
    G.closeOverlay(stage);
    var d = document.createElement("div"); d.className = "govl" + (o.win ? " win" : "") + (o.lose ? " lose" : ""); d.setAttribute("role", "dialog"); d.setAttribute("aria-label", o.title.replace(/<[^>]+>/g, ""));
    var ico = o.icon || (o.win ? "🏆" : o.lose ? "💥" : "");
    d.innerHTML = '<div class="govc">' + (ico ? '<div class="gico" aria-hidden="true">' + ico + "</div>" : "") + "<h3>" + o.title + "</h3>" +
      (o.stars != null ? '<div class="stars" role="img" aria-label="' + o.stars + ' of 3 stars">' + "★".repeat(o.stars) + '<span style="opacity:.28">' + "★".repeat(3 - o.stars) + "</span></div>" : "") +
      (o.text ? "<p>" + o.text + "</p>" : "") + (o.html || "") + '<div class="btns"></div></div>';
    var bx = $(".btns", d);
    (o.buttons || []).forEach(function (b) {
      var e = document.createElement("button"); e.type = "button"; e.className = "btn" + (b.ghost ? " ghost" : ""); e.textContent = b.label;
      e.addEventListener("click", function () { G.closeOverlay(stage); if (b.fn) b.fn(); }); bx.appendChild(e);
    });
    stage.appendChild(d);
    if (o.win) { try { G.fx(stage).confetti(); } catch (e) {} }
    var f = $("button", d); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    return d;
  };

  /* ---- segmented option buttons ---- */
  G.seg = function (el, opts, cur, fn) {
    el.classList.add("seg"); el.innerHTML = "";
    var bs = opts.map(function (p) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = p[1]; b.setAttribute("aria-pressed", String(p[0] === cur));
      b.addEventListener("click", function () { bs.forEach(function (x) { x.setAttribute("aria-pressed", "false"); }); b.setAttribute("aria-pressed", "true"); fn(p[0]); });
      el.appendChild(b); return b;
    });
  };

  /* ---- swipe on an element (pointer events) ---- */
  G.swipe = function (el, cb, min) {
    min = min || 22; var sx, sy, on = false;
    el.addEventListener("pointerdown", function (e) { sx = e.clientX; sy = e.clientY; on = true; });
    el.addEventListener("pointerup", function (e) {
      if (!on) return; on = false; var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < min) return;
      cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : (dy > 0 ? "d" : "u"));
    });
    el.addEventListener("pointercancel", function () { on = false; });
  };

  /* ---- keyboard: ignore when typing in a field ---- */
  G.keys = function (fn) {
    document.addEventListener("keydown", function (e) {
      var t = e.target && e.target.tagName; if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return; fn(e);
    });
  };
  G.blur = function (fn) { document.addEventListener("visibilitychange", function () { if (document.hidden) fn(); }); };

  /* canvas with sharp pixels on high-DPI screens */
  G.canvas = function (cv, w, h) {
    var dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr;
    var x = cv.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); return x;
  };
})();

/* Hangman – guess the word letter by letter; five word lists, one hint per word */
(function () {
  "use strict";
  var VX = window.VX, $ = VX.$, G = VX.G, ls = G.ls;
  var LISTS = {
    animals: ["ELEPHANT", "GIRAFFE", "KANGAROO", "PEACOCK", "CROCODILE", "BUFFALO", "DOLPHIN", "LEOPARD", "SQUIRREL", "PORCUPINE", "CHEETAH", "HEDGEHOG", "OCTOPUS", "PENGUIN", "BUTTERFLY", "TORTOISE", "MONGOOSE", "GORILLA", "CAMEL", "RHINOCEROS", "JELLYFISH", "PARROT", "SCORPION", "HIPPOPOTAMUS", "WOODPECKER"],
    food: ["BANANA", "MANGO", "PINEAPPLE", "POTATO", "CAULIFLOWER", "CUCUMBER", "PAPAYA", "STRAWBERRY", "WATERMELON", "BROCCOLI", "COCONUT", "TOMATO", "CABBAGE", "GUAVA", "POMEGRANATE", "SPINACH", "PUMPKIN", "CHAPATI", "SANDWICH", "NOODLES", "BISCUIT", "CHOCOLATE", "LEMONADE", "PANCAKE", "MUSHROOM"],
    countries: ["INDIA", "AUSTRALIA", "ENGLAND", "SWITZERLAND", "BRAZIL", "ARGENTINA", "JAPAN", "NEPAL", "BANGLADESH", "SRILANKA", "AFGHANISTAN", "INDONESIA", "NEWZEALAND", "SOUTHAFRICA", "GERMANY", "MALAYSIA", "SINGAPORE", "THAILAND", "VIETNAM", "PORTUGAL", "EGYPT", "CANADA", "MEXICO", "RUSSIA", "SWEDEN"],
    cricket: ["WICKET", "BOUNDARY", "OVERTHROW", "YORKER", "BOUNCER", "SPINNER", "CAPTAIN", "STUMPS", "UMPIRE", "INNINGS", "CENTURY", "GOOGLY", "FIELDER", "PAVILION", "SIXER", "DUCKOUT", "TOURNAMENT", "BATSMAN", "BOWLER", "PARTNERSHIP", "DRESSINGROOM", "SCOREBOARD", "ALLROUNDER", "LEGSPIN", "DOOSRA"],
    things: ["UMBRELLA", "BACKPACK", "TELEPHONE", "KEYBOARD", "CALCULATOR", "BICYCLE", "REFRIGERATOR", "LANTERN", "SCISSORS", "NOTEBOOK", "HELMET", "TELESCOPE", "COMPASS", "MIRROR", "PILLOW", "BLANKET", "CANDLE", "TORCH", "STAIRCASE", "WARDROBE", "PENCIL", "VOLCANO", "RAINBOW", "GALAXY", "LIGHTHOUSE"]
  };
  var NAMES = { animals: "Animals", food: "Food", countries: "Countries", cricket: "Cricket", things: "Things" };
  var MAX = 7;
  if (!document.getElementById("hm-css")) {
    var st = document.createElement("style"); st.id = "hm-css";
    st.textContent = ".hm{display:flex;flex-direction:column;align-items:center;gap:14px;width:100%}.hm svg{width:min(240px,60%);height:auto}.hm svg .p{stroke:#C9C2FF;stroke-width:5;stroke-linecap:round;fill:none}.hm svg .b{stroke:#FF8FB1;stroke-width:5;stroke-linecap:round;fill:none;opacity:0;transition:opacity .25s}.hm svg .b.on{opacity:1}" +
      ".hmw{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;min-height:52px}.hmw span{width:clamp(24px,7.5vw,38px);height:clamp(34px,10vw,48px);border-bottom:4px solid #7C6BE8;display:flex;align-items:center;justify-content:center;font:800 clamp(18px,6vw,28px) Inter,system-ui,sans-serif}.hmw span.gap{border-color:transparent;width:12px}.hmw span.miss{color:#FF8FB1}" +
      ".hmk{display:grid;grid-template-columns:repeat(9,1fr);gap:6px;width:100%;max-width:460px}.hmk button{padding:9px 0;border-radius:10px;border:1px solid var(--cbd,#3b3470);background:var(--cb,#1b1740);color:inherit;font:700 15px Inter,system-ui,sans-serif;cursor:pointer}.hmk button:disabled{opacity:.3;cursor:default}.hmk button.ok{background:#157347;border-color:#157347;color:#fff;opacity:1}.hmk button.no{background:#8E2540;border-color:#8E2540;color:#fff;opacity:1}";
    document.head.appendChild(st);
  }
  VX.tool("hangman", {
    html: '<div class="gopt"><div id="ol" role="group" aria-label="Word list"></div></div>' +
      G.hud([["lf", "Lives left", MAX], ["sk", "Streak", 0], ["bs", "Best streak", 0]]) +
      '<div class="gwrap"><div class="gstage" id="stage" style="--gw:520px"><div class="hm"><svg id="fig" viewBox="0 0 200 220" role="img" aria-label="Hangman drawing"><path class="p" d="M20 205H120M45 205V15H135V40"/><circle class="b" cx="135" cy="58" r="18"/><path class="b" d="M135 76V130"/><path class="b" d="M135 88L112 112"/><path class="b" d="M135 88L158 112"/><path class="b" d="M135 130L116 168"/><path class="b" d="M135 130L154 168"/><path class="b" d="M126 54l4 4m0-4l-4 4M140 54l4 4m0-4l-4 4"/></svg><div class="hmw" id="wd" aria-live="polite"></div><div class="hmk" id="kb"></div></div></div>' +
      '<div class="gbar"><button class="btn ghost sm" id="hn" type="button">💡 Hint (1)</button><button class="btn ghost sm" id="nw" type="button">New word</button><button class="btn ghost sm" id="sn" type="button"></button></div>' +
      '<p class="gnote" id="msg" aria-live="polite">Pick a letter. Seven wrong guesses and the game is over.</p></div>',
    init: function (r) {
      var stage = $("#stage", r), list = ls.get("hm_list", "animals"), word, got, wrong, hint, over, streak = 0, used = {}, seen = {};
      var parts = Array.prototype.slice.call($("#fig", r).querySelectorAll(".b"));
      function pick() { var a = LISTS[list], w; for (var t = 0; t < 20; t++) { w = a[G.rand(a.length)]; if (!seen[w]) break; } seen[w] = 1; if (Object.keys(seen).length >= a.length) seen = {}; return w; }
      function show() {
        var h = ""; for (var i = 0; i < word.length; i++) { var ch = word[i], hit = got[ch]; h += "<span" + (over && !hit ? ' class="miss"' : "") + ">" + (hit || over ? ch : "") + "</span>"; }
        $("#wd", r).innerHTML = h; $("#wd", r).setAttribute("aria-label", word.split("").map(function (c) { return got[c] ? c : "blank"; }).join(" "));
        parts.forEach(function (p, i) { p.classList.toggle("on", i < wrong); }); G.set(r, "lf", MAX - wrong); G.set(r, "sk", streak); G.set(r, "bs", ls.get("hm_best", 0));
        $("#hn", r).disabled = hint || over; $("#hn", r).textContent = "💡 Hint (" + (hint ? 0 : 1) + ")";
      }
      function keys() {
        var kb = $("#kb", r); kb.innerHTML = "";
        "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(function (L) { var b = document.createElement("button"); b.type = "button"; b.textContent = L; b.dataset.l = L; b.setAttribute("aria-label", "Letter " + L); b.addEventListener("click", function () { guess(L); }); kb.appendChild(b); });
      }
      function mark(L, ok) { var b = $("#kb", r).querySelector('[data-l="' + L + '"]'); if (b) { b.disabled = true; b.className = ok ? "ok" : "no"; } }
      function done(win) {
        over = true; show();
        if (win) { streak++; if (streak > ls.get("hm_best", 0)) ls.set("hm_best", streak); G.sfx.win(); } else { streak = 0; G.sfx.lose(); }
        G.set(r, "sk", streak); G.set(r, "bs", ls.get("hm_best", 0)); $("#msg", r).textContent = win ? "Well done! The word was " + word + "." : "The word was " + word + ".";
        setTimeout(function () { G.overlay(stage, { win: win, lose: !win, icon: win ? "🎉" : "😵", title: win ? "You got it!" : "Out of lives", text: "The word was <b>" + word + "</b>" + (win ? "<br>Streak: " + streak : ""), buttons: [{ label: "Next word", fn: start }, { label: "Close", ghost: true }] }); }, 700);
      }
      function guess(L) {
        if (over || used[L]) return; used[L] = 1;
        if (word.indexOf(L) >= 0) { got[L] = L; mark(L, true); G.sfx.good(); show(); if (word.split("").every(function (c) { return got[c]; })) done(true); }
        else { wrong++; mark(L, false); G.sfx.bad(); show(); if (wrong >= MAX) done(false); }
      }
      function start() {
        G.closeOverlay(stage); word = pick(); got = {}; wrong = 0; hint = false; over = false; used = {}; keys(); show();
        $("#msg", r).textContent = "Category: " + NAMES[list] + ". " + word.length + " letters. Pick a letter.";
      }
      $("#hn", r).addEventListener("click", function () {
        if (hint || over) return; var left = word.split("").filter(function (c) { return !got[c]; }); if (!left.length) return;
        hint = true; var L = left[G.rand(left.length)]; used[L] = 1; got[L] = L; mark(L, true); G.sfx.good(); show(); if (word.split("").every(function (c) { return got[c]; })) done(true);
      });
      $("#nw", r).addEventListener("click", function () { if (!over && wrong > 0 || streak) { streak = 0; } start(); });
      G.seg($("#ol", r), Object.keys(NAMES).map(function (k) { return [k, NAMES[k]]; }), list, function (v) { list = v; ls.set("hm_list", v); seen = {}; start(); });
      G.soundBtn($("#sn", r));
      G.keys(function (e) { var k = e.key.toUpperCase(); if (/^[A-Z]$/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey) guess(k); });
      start();
    }
  });
})();
