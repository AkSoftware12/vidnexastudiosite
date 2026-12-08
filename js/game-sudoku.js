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

/* Sudoku – generated puzzles with a unique solution, 3 levels, notes, hints, undo, mistake check */
(function () {
  "use strict";
  var VX = window.VX, $ = VX.$, G = VX.G, ls = G.ls;
  var GIVENS = { easy: 40, medium: 32, hard: 26 };
  var NAMES = { easy: "Easy", medium: "Medium", hard: "Hard" };

  /* ---- generator ---- */
  function ok(g, i, v) {
    var r = (i / 9) | 0, c = i % 9, k;
    for (k = 0; k < 9; k++) { if (g[r * 9 + k] === v || g[k * 9 + c] === v) return false; }
    var br = r - r % 3, bc = c - c % 3;
    for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) if (g[(br + a) * 9 + bc + b] === v) return false;
    return true;
  }
  function fill(g) {
    var i = g.indexOf(0); if (i < 0) return true;
    var nums = G.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (var n = 0; n < 9; n++) { if (ok(g, i, nums[n])) { g[i] = nums[n]; if (fill(g)) return true; g[i] = 0; } }
    return false;
  }
  function count(g, lim) {
    var best = -1, bc = 10, i, v, n = 0;
    for (i = 0; i < 81; i++) if (!g[i]) { var c = 0; for (v = 1; v <= 9; v++) if (ok(g, i, v)) c++; if (c < bc) { bc = c; best = i; if (c === 0) return 0; if (c === 1) break; } }
    if (best < 0) return 1;
    for (v = 1; v <= 9; v++) if (ok(g, best, v)) { g[best] = v; n += count(g, lim - n); g[best] = 0; if (n >= lim) return n; }
    return n;
  }
  function make(level) {
    var sol = new Array(81).fill(0); fill(sol);
    var p = sol.slice(), order = G.shuffle(Array.apply(null, { length: 81 }).map(function (_, i) { return i; })), left = 81, target = GIVENS[level];
    for (var k = 0; k < 81 && left > target; k++) {
      var i = order[k], keep = p[i]; p[i] = 0;
      if (count(p.slice(), 2) !== 1) p[i] = keep; else left--;
    }
    return { sol: sol, puz: p };
  }

  /* ---- styles (kept here so the game is self-contained) ---- */
  if (!document.getElementById("sdk-css")) {
    var st = document.createElement("style"); st.id = "sdk-css";
    st.textContent = ".sdk{display:grid;grid-template-columns:repeat(9,1fr);width:100%;aspect-ratio:1;background:#0A0818;border-radius:16px;overflow:hidden;border:2px solid #6D5BD0}" +
      ".sdk button{position:relative;border:0;border-right:1px solid rgba(167,139,250,.25);border-bottom:1px solid rgba(167,139,250,.25);background:#14112B;color:#E9E5FF;font:700 clamp(16px,5.2vw,26px) Inter,system-ui,sans-serif;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;min-width:0}" +
      ".sdk button.r3{border-right:2px solid #6D5BD0}.sdk button.b3{border-bottom:2px solid #6D5BD0}" +
      ".sdk button.g{color:#fff;background:#1C1840}.sdk button.u{color:#67E8F9}.sdk button.pe{background:#262058}.sdk button.sm{background:#201A4A}.sdk button.sel{background:#4C3FB0}" +
      ".sdk button.same{background:#3B3387}.sdk button.err{color:#FCA5A5;background:#4A1426}.sdk button.hl{box-shadow:inset 0 0 0 2px #FBBF24}" +
      ".sdk .nt{display:grid;grid-template-columns:repeat(3,1fr);width:100%;height:100%;font:600 clamp(7px,2.1vw,11px) Inter,system-ui,sans-serif;color:#A5B4FC;line-height:1;padding:2px;box-sizing:border-box}.sdk .nt i{font-style:normal;display:flex;align-items:center;justify-content:center}" +
      ".sdpad{display:grid;grid-template-columns:repeat(9,1fr);gap:6px;width:100%;margin-top:12px}.sdpad button{position:relative;padding:10px 0 14px;border-radius:12px;border:1px solid var(--cbd,#3b3470);background:var(--cb,#1b1740);color:inherit;font:800 clamp(16px,5vw,22px) Inter,system-ui,sans-serif;cursor:pointer}" +
      ".sdpad button small{position:absolute;bottom:2px;left:0;right:0;font:600 10px Inter,system-ui,sans-serif;opacity:.65}.sdpad button:disabled{opacity:.25;cursor:default}" +
      ".sdtools{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:12px}";
    document.head.appendChild(st);
  }

  VX.tool("sudoku", {
    html: '<div class="gopt"><div id="ol" role="group" aria-label="Difficulty"></div></div>' +
      G.hud([["tm", "Time", "0:00"], ["er", "Mistakes", 0], ["bs", "Best", "–"]]) +
      '<div class="gwrap"><div class="gstage" id="stage" style="--gw:480px"><div class="sdk" id="bd" role="grid" aria-label="Sudoku board"></div></div>' +
      '<div class="sdpad" id="pad"></div>' +
      '<div class="sdtools"><button class="btn ghost sm" id="un" type="button">↶ Undo</button><button class="btn ghost sm" id="er2" type="button">Erase</button><button class="btn ghost sm" id="nt" type="button" aria-pressed="false">✏️ Notes: off</button><button class="btn ghost sm" id="hn" type="button">💡 Hint (3)</button><button class="btn ghost sm" id="nw" type="button">New game</button><button class="btn ghost sm" id="sn" type="button"></button></div>' +
      '<p class="gnote" id="msg" aria-live="polite">Tap a square, then a number. Every row, column and 3×3 box must hold 1 to 9 once.</p></div>',
    init: function (r) {
      var stage = $("#stage", r), bd = $("#bd", r), pad = $("#pad", r), level = ls.get("sdk_lv", "easy"), P = null, cells = [], sel = -1, notes = false, hist = [], hints = 3, miss = 0, secs = 0, tmr = null, done = false;
      function best() { return ls.get("sdk_best_" + level, 0); }
      function showBest() { var b = best(); G.set(r, "bs", b ? G.time(b) : "–"); }
      function build() {
        bd.innerHTML = ""; cells = [];
        for (var i = 0; i < 81; i++) {
          var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "gridcell"); b.dataset.i = i;
          b.className = ((i % 9) % 3 === 2 && i % 9 !== 8 ? "r3 " : "") + ((((i / 9) | 0) % 3) === 2 && i < 72 ? "b3" : "");
          b.addEventListener("click", (function (i) { return function () { select(i); }; })(i)); bd.appendChild(b); cells.push(b);
        }
        pad.innerHTML = "";
        for (var n = 1; n <= 9; n++) { var q = document.createElement("button"); q.type = "button"; q.dataset.n = n; q.innerHTML = n + "<small></small>"; q.addEventListener("click", (function (n) { return function () { put(n); }; })(n)); pad.appendChild(q); }
      }
      function snap() { return { v: P.cur.slice(), n: P.nt.map(function (s) { return s.slice(); }), e: miss }; }
      function push() { hist.push(snap()); if (hist.length > 200) hist.shift(); }
      function conflicts(i) { var v = P.cur[i]; if (!v) return false; var r0 = (i / 9) | 0, c0 = i % 9, k; for (k = 0; k < 9; k++) { if (k !== c0 && P.cur[r0 * 9 + k] === v) return true; if (k !== r0 && P.cur[k * 9 + c0] === v) return true; } var br = r0 - r0 % 3, bc = c0 - c0 % 3; for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) { var j = (br + a) * 9 + bc + b; if (j !== i && P.cur[j] === v) return true; } return false; }
      function paint() {
        var sv = sel >= 0 ? P.cur[sel] : 0, sr = sel >= 0 ? (sel / 9) | 0 : -9, sc = sel >= 0 ? sel % 9 : -9, counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        for (var i = 0; i < 81; i++) {
          var b = cells[i], v = P.cur[i], given = P.puz[i] !== 0, cls = b.className.replace(/\b(g|u|pe|sm|sel|same|err|hl)\b/g, "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
          if (v) counts[v]++;
          if (given) cls.push("g"); else if (v) cls.push("u");
          if (i === sel) cls.push("sel"); else if (sv && v === sv) cls.push("same"); else if (sel >= 0 && (((i / 9) | 0) === sr || i % 9 === sc || (((i / 9) | 0) - ((i / 9) | 0) % 3 === sr - sr % 3 && (i % 9) - (i % 9) % 3 === sc - sc % 3))) cls.push("pe");
          if (!given && v && (conflicts(i) || v !== P.sol[i])) cls.push("err");
          b.className = cls.join(" ");
          if (v) { b.textContent = v; } else {
            var ns = P.nt[i]; if (ns.length) { var h = '<span class="nt">'; for (var k = 1; k <= 9; k++) h += "<i>" + (ns.indexOf(k) >= 0 ? k : "") + "</i>"; b.innerHTML = h + "</span>"; } else b.textContent = "";
          }
          b.setAttribute("aria-label", "Row " + (((i / 9) | 0) + 1) + " column " + (i % 9 + 1) + (v ? ", " + v + (given ? ", given" : "") : ", empty"));
        }
        Array.prototype.forEach.call(pad.children, function (q, k) { var left = 9 - counts[k + 1]; q.disabled = left <= 0; q.lastChild.textContent = left > 0 ? left + " left" : ""; });
        $("#hn", r).textContent = "💡 Hint (" + hints + ")"; $("#hn", r).disabled = hints <= 0 || done; $("#un", r).disabled = !hist.length || done;
        G.set(r, "er", miss);
      }
      function select(i) { sel = i; paint(); }
      function put(n) {
        if (done || sel < 0 || P.puz[sel]) { if (sel >= 0 && P.puz[sel]) $("#msg", r).textContent = "That number is part of the puzzle. Pick an empty square."; return; }
        push();
        if (notes) {
          if (P.cur[sel]) { P.cur[sel] = 0; } var a = P.nt[sel], k = a.indexOf(n); if (k >= 0) a.splice(k, 1); else a.push(n); G.sfx.tap(); paint(); return;
        }
        if (P.cur[sel] === n) { P.cur[sel] = 0; paint(); return; }
        P.cur[sel] = n; P.nt[sel] = [];
        for (var j = 0; j < 81; j++) { if (j !== sel && ((j / 9 | 0) === (sel / 9 | 0) || j % 9 === sel % 9 || ((j / 9 | 0) - (j / 9 | 0) % 3 === (sel / 9 | 0) - (sel / 9 | 0) % 3 && j % 9 - j % 9 % 3 === sel % 9 - sel % 9 % 3))) { var q = P.nt[j].indexOf(n); if (q >= 0) P.nt[j].splice(q, 1); } }
        if (n !== P.sol[sel]) { miss++; G.sfx.bad(); G.shake(bd); $("#msg", r).textContent = "That number does not fit here. Check its row, column and box."; } else { G.sfx.pop(); $("#msg", r).textContent = ""; }
        paint(); check();
      }
      function check() {
        for (var i = 0; i < 81; i++) if (P.cur[i] !== P.sol[i]) return;
        done = true; clearInterval(tmr); var b = best(), nb = !b || secs < b; if (nb) ls.set("sdk_best_" + level, secs); showBest(); G.sfx.win(); paint();
        G.overlay(stage, { win: true, title: "Solved!", text: NAMES[level] + " puzzle in <b>" + G.time(secs) + "</b> with " + miss + " mistake" + (miss === 1 ? "" : "s") + (nb ? " · new best time!" : ""), buttons: [{ label: "New puzzle", fn: start }, { label: "Close", ghost: true }] });
      }
      function start() {
        G.closeOverlay(stage); clearInterval(tmr); done = false; sel = -1; hist = []; hints = 3; miss = 0; secs = 0; notes = false; $("#nt", r).textContent = "✏️ Notes: off"; $("#nt", r).setAttribute("aria-pressed", "false");
        $("#msg", r).textContent = "Making your puzzle…"; G.set(r, "tm", "0:00");
        setTimeout(function () {
          var g = make(level); P = { sol: g.sol, puz: g.puz, cur: g.puz.slice(), nt: g.puz.map(function () { return []; }) }; showBest(); paint();
          $("#msg", r).textContent = "Tap a square, then a number. Every row, column and 3×3 box must hold 1 to 9 once.";
          tmr = setInterval(function () { if (!document.hidden && !done) { secs++; G.set(r, "tm", G.time(secs)); } }, 1000);
        }, 30);
      }
      $("#un", r).addEventListener("click", function () { if (!hist.length || done) return; var s = hist.pop(); P.cur = s.v; P.nt = s.n; paint(); });
      $("#er2", r).addEventListener("click", function () { if (done || sel < 0 || P.puz[sel]) return; push(); P.cur[sel] = 0; P.nt[sel] = []; paint(); });
      $("#nt", r).addEventListener("click", function () { notes = !notes; this.textContent = "✏️ Notes: " + (notes ? "on" : "off"); this.setAttribute("aria-pressed", String(notes)); });
      $("#hn", r).addEventListener("click", function () {
        if (done || hints <= 0) return; var tgt = (sel >= 0 && !P.puz[sel] && P.cur[sel] !== P.sol[sel]) ? sel : -1;
        if (tgt < 0) { var c = []; for (var i = 0; i < 81; i++) if (P.cur[i] !== P.sol[i]) c.push(i); if (!c.length) return; tgt = c[G.rand(c.length)]; }
        push(); hints--; sel = tgt; P.cur[tgt] = P.sol[tgt]; P.nt[tgt] = []; G.sfx.good(); paint(); check();
      });
      $("#nw", r).addEventListener("click", function () { if (done || secs < 20 || confirm("Start a new puzzle? Your current one will be lost.")) start(); });
      G.seg($("#ol", r), [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]], level, function (v) { level = v; ls.set("sdk_lv", v); start(); });
      G.soundBtn($("#sn", r));
      G.keys(function (e) {
        if (!P) return; var k = e.key;
        if (k >= "1" && k <= "9") { put(+k); e.preventDefault(); }
        else if (k === "Backspace" || k === "Delete" || k === "0") { $("#er2", r).click(); e.preventDefault(); }
        else if (k.indexOf("Arrow") === 0 && sel >= 0) { var d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[k], n = sel + d; if (n >= 0 && n < 81 && !(d === 1 && sel % 9 === 8) && !(d === -1 && sel % 9 === 0)) select(n); e.preventDefault(); }
        else if (k === "n" || k === "N") { $("#nt", r).click(); }
        else if (k === "z" || k === "Z") { $("#un", r).click(); }
      });
      build(); start();
    }
  });
})();
