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

/* Connect Four – play the computer (3 levels) or a friend on the same screen */
(function () {
  "use strict";
  var VX = window.VX, $ = VX.$, G = VX.G, ls = G.ls;
  var COLS = 7, ROWS = 6;
  if (!document.getElementById("c4-css")) {
    var st = document.createElement("style"); st.id = "c4-css";
    st.textContent = ".c4{display:grid;grid-template-columns:repeat(7,1fr);gap:0;background:#2748C9;border-radius:18px;padding:10px;box-shadow:inset 0 -6px 0 #1B34A0,0 10px 30px rgba(0,0,0,.35);width:100%}" +
      ".c4 .col{display:flex;flex-direction:column;gap:6px;padding:3px;border:0;background:none;cursor:pointer;border-radius:10px;-webkit-tap-highlight-color:transparent}.c4 .col:hover:not(:disabled),.c4 .col:focus-visible{background:rgba(255,255,255,.14);outline:none}.c4 .col:disabled{cursor:default}" +
      ".c4 .d{aspect-ratio:1;border-radius:50%;background:#0B1237;box-shadow:inset 0 3px 6px rgba(0,0,0,.55);position:relative}.c4 .d.r{background:radial-gradient(circle at 35% 30%,#FF8A8A,#E02F3E 60%,#A91B2A);box-shadow:inset 0 -3px 5px rgba(0,0,0,.3)}.c4 .d.y{background:radial-gradient(circle at 35% 30%,#FFF2A0,#F7C623 60%,#C99400);box-shadow:inset 0 -3px 5px rgba(0,0,0,.25)}" +
      ".c4 .d.drop{animation:c4drop .38s cubic-bezier(.45,.05,.55,1.15)}.c4 .d.win{animation:c4win .7s ease-in-out infinite alternate;outline:4px solid #fff;outline-offset:-4px}@keyframes c4drop{from{transform:translateY(calc(var(--fall,5) * -112%))}to{transform:none}}@keyframes c4win{to{transform:scale(1.08)}}" +
      "@media (prefers-reduced-motion:reduce){.c4 .d.drop,.c4 .d.win{animation:none}}.c4tag{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:6px;vertical-align:-1px}.c4tag.r{background:#E02F3E}.c4tag.y{background:#F7C623}";
    document.head.appendChild(st);
  }
  function newBoard() { var b = []; for (var c = 0; c < COLS; c++) b.push([]); return b; }
  function at(b, c, r) { return b[c][r] || 0; }
  function lines(b, p) {
    var dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (var c = 0; c < COLS; c++) for (var r = 0; r < ROWS; r++) {
      if (at(b, c, r) !== p) continue;
      for (var d = 0; d < 4; d++) { var cells = [[c, r]], k; for (k = 1; k < 4; k++) { var cc = c + dirs[d][0] * k, rr = r + dirs[d][1] * k; if (cc < 0 || cc >= COLS || rr < 0 || rr >= ROWS || at(b, cc, rr) !== p) break; cells.push([cc, rr]); } if (cells.length === 4) return cells; }
    }
    return null;
  }
  function score(b, me) {
    var s = 0, opp = 3 - me, dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (var c = 0; c < COLS; c++) for (var r = 0; r < ROWS; r++) for (var d = 0; d < 4; d++) {
      var m = 0, o = 0, e = 0, ok = true;
      for (var k = 0; k < 4; k++) { var cc = c + dirs[d][0] * k, rr = r + dirs[d][1] * k; if (cc < 0 || cc >= COLS || rr < 0 || rr >= ROWS) { ok = false; break; } var v = at(b, cc, rr); if (v === me) m++; else if (v === opp) o++; else e++; }
      if (!ok) continue; if (m === 4) s += 1000; else if (m === 3 && e === 1) s += 6; else if (m === 2 && e === 2) s += 2; if (o === 3 && e === 1) s -= 8; else if (o === 2 && e === 2) s -= 1;
    }
    for (var r2 = 0; r2 < ROWS; r2++) if (at(b, 3, r2) === me) s += 3;
    return s;
  }
  function moves(b) { var m = [3, 2, 4, 1, 5, 0, 6], o = []; for (var i = 0; i < m.length; i++) if (b[m[i]].length < ROWS) o.push(m[i]); return o; }
  function search(b, depth, alpha, beta, turn, me) {
    var mv = moves(b), p;
    if (lines(b, me)) return { s: 100000 + depth }; if (lines(b, 3 - me)) return { s: -100000 - depth };
    if (!mv.length) return { s: 0 }; if (!depth) return { s: score(b, me) };
    var best = { s: turn === me ? -1e9 : 1e9, c: mv[0] };
    for (var i = 0; i < mv.length; i++) {
      var c = mv[i]; b[c].push(turn); var v = search(b, depth - 1, alpha, beta, 3 - turn, me).s; b[c].pop();
      if (turn === me) { if (v > best.s) best = { s: v, c: c }; alpha = Math.max(alpha, v); } else { if (v < best.s) best = { s: v, c: c }; beta = Math.min(beta, v); }
      if (alpha >= beta) break;
    }
    return best;
  }
  function aiMove(b, level, me) {
    var mv = moves(b);
    if (level === "easy") {
      for (var i = 0; i < mv.length; i++) { b[mv[i]].push(me); var w = lines(b, me); b[mv[i]].pop(); if (w) return mv[i]; }
      return mv[G.rand(mv.length)];
    }
    return search(b, level === "medium" ? 3 : 6, -1e9, 1e9, me, me).c;
  }

  VX.tool("connect-four", {
    html: '<div class="gopt"><div id="ol" role="group" aria-label="Opponent"></div></div>' +
      G.hud([["tn", "Turn", "Red"], ["w1", "Red wins", 0], ["w2", "Yellow wins", 0]]) +
      '<div class="gwrap"><div class="gstage" id="stage" style="--gw:470px"><div class="c4" id="bd" role="group" aria-label="Connect Four board"></div></div>' +
      '<div class="gbar"><button class="btn ghost sm" id="nw" type="button">New game</button><button class="btn ghost sm" id="sn" type="button"></button></div>' +
      '<p class="gnote" id="msg" aria-live="polite">Tap a column to drop your disc. Get four in a row to win.</p></div>',
    init: function (r) {
      var stage = $("#stage", r), bd = $("#bd", r), mode = ls.get("c4_mode", "medium"), b, turn, over, busy, wins = [0, 0, 0], cols = [];
      function names() { return mode === "two" ? ["Red", "Yellow"] : ["You", "Computer"]; }
      function lab() { return $("#ol", r).dataset.x; }
      function build() {
        bd.innerHTML = ""; cols = [];
        for (var c = 0; c < COLS; c++) {
          var btn = document.createElement("button"); btn.type = "button"; btn.className = "col"; btn.setAttribute("aria-label", "Drop in column " + (c + 1));
          for (var rr = ROWS - 1; rr >= 0; rr--) { var d = document.createElement("span"); d.className = "d"; d.dataset.r = rr; btn.appendChild(d); }
          btn.addEventListener("click", (function (c) { return function () { play(c); }; })(c)); bd.appendChild(btn); cols.push(btn);
        }
      }
      function cell(c, r_) { return cols[c].children[ROWS - 1 - r_]; }
      function status(t) { $("#msg", r).textContent = t; }
      function who(p) { return names()[p - 1]; }
      function hud() { G.set(r, "tn", over ? "–" : who(turn)); G.set(r, "w1", wins[1]); G.set(r, "w2", wins[2]); }
      function reset() {
        G.closeOverlay(stage); b = newBoard(); turn = 1; over = false; busy = false; build(); hud();
        status(mode === "two" ? "Red starts. Take turns on the same screen." : "You are Red. Tap a column to start.");
      }
      function finish(p, cells) {
        over = true; busy = false;
        if (cells) { cells.forEach(function (x) { cell(x[0], x[1]).classList.add("win"); }); wins[p]++; G.sfx.win(); } else G.sfx.lose();
        cols.forEach(function (c) { c.disabled = true; }); hud();
        var txt = cells ? (mode === "two" ? who(p) + " wins!" : (p === 1 ? "You win!" : "Computer wins")) : "It is a draw";
        status(txt);
        setTimeout(function () { G.overlay(stage, { win: !!cells && (mode === "two" || p === 1), lose: !!cells && mode !== "two" && p === 2, icon: cells ? "🏆" : "🤝", title: txt, buttons: [{ label: "Play again", fn: reset }, { label: "Close", ghost: true }] }); }, 900);
      }
      function drop(c, p) {
        var row = b[c].length; b[c].push(p);
        var d = cell(c, row); d.className = "d " + (p === 1 ? "r" : "y") + " drop"; d.style.setProperty("--fall", ROWS - row); G.sfx.tap();
        var cells = lines(b, p); if (cells) { finish(p, cells); return true; }
        if (!moves(b).length) { finish(0, null); return true; } return false;
      }
      function play(c) {
        if (over || busy || b[c].length >= ROWS) return;
        if (mode !== "two" && turn === 2) return;
        if (drop(c, turn)) return;
        turn = 3 - turn; hud();
        if (mode === "two") { status(who(turn) + " to play."); return; }
        busy = true; status("Computer is thinking…");
        setTimeout(function () {
          var m = aiMove(b, mode, 2); busy = false; if (over) return;
          if (!drop(m, 2)) { turn = 1; hud(); status("Your turn."); }
        }, 450);
      }
      G.seg($("#ol", r), [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"], ["two", "2 players"]], mode, function (v) { mode = v; ls.set("c4_mode", v); wins = [0, 0, 0]; reset(); });
      $("#nw", r).addEventListener("click", reset); G.soundBtn($("#sn", r));
      G.keys(function (e) { if (e.key >= "1" && e.key <= "7") { play(+e.key - 1); e.preventDefault(); } });
      reset();
    }
  });
})();
