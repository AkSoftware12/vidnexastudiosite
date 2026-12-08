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

/* Stack Tower – tap to drop the sliding block; overhang is cut off; perfect drops keep the tower wide */
(function () {
  "use strict";
  var VX = window.VX, $ = VX.$, G = VX.G, ls = G.ls;
  var W = 360, H = 560, BH = 26, BASE = 200;

  VX.tool("stack-tower", {
    html: G.hud([["sc", "Height", 0], ["bs", "Best", 0], ["cb", "Perfect", "x0"]]) +
      '<div class="gwrap"><div class="gstage" id="stage" style="--gw:380px"><canvas id="cv" class="gcanvas" style="width:100%;touch-action:none" aria-label="Stack Tower game. Tap, click or press Space to drop the block."></canvas></div>' +
      '<div class="gbar"><button class="btn ghost sm" id="ps" type="button">Pause</button><button class="btn ghost sm" id="sn" type="button"></button></div>' +
      '<p class="gnote">Tap the screen, click, or press Space to drop the moving block. Only the part that lands on the tower stays. Land it exactly to keep the tower wide.</p></div>',
    init: function (r) {
      var cv = $("#cv", r), stage = $("#stage", r), x = G.canvas(cv, W, H), state = "ready", tower, cur, dir, spd, score, combo, cam, camT, last = 0, acc = 0, debris, hue0, flash, paused = false;
      function col(i, l) { return "hsl(" + ((hue0 + i * 9) % 360) + "," + 72 + "%," + (l || 58) + "%)"; }
      function reset() {
        hue0 = G.rand(360); tower = [{ x: (W - BASE) / 2, w: BASE, i: 0 }]; score = 0; combo = 0; cam = 0; camT = 0; debris = []; flash = 0; spd = 2.1; dir = 1;
        spawn(); G.set(r, "sc", 0); G.set(r, "bs", ls.get("st_best", 0)); G.set(r, "cb", "x0");
      }
      function spawn() { var t = tower[tower.length - 1]; cur = { x: dir > 0 ? -t.w : W, w: t.w, i: tower.length }; }
      function again() { reset(); state = "ready"; G.overlay(stage, { icon: "🏗️", title: "Stack Tower", text: "Tap to drop each block on the tower. How high can you go?", buttons: [{ label: "Tap to start", fn: function () { state = "play"; last = performance.now(); } }] }); }
      function drop() {
        if (paused) return;
        if (state === "ready") { state = "play"; last = performance.now(); G.closeOverlay(stage); return; }
        if (state !== "play") return;
        var t = tower[tower.length - 1], lo = Math.max(t.x, cur.x), hi = Math.min(t.x + t.w, cur.x + cur.w), ov = hi - lo;
        if (ov <= 0) { debris.push({ x: cur.x, y: yOf(cur.i), w: cur.w, vy: 0, vx: 0, i: cur.i }); die(); return; }
        var perfect = Math.abs(cur.x - t.x) < 4, nb;
        if (perfect) { nb = { x: t.x, w: t.w, i: cur.i }; combo++; if (combo >= 3) nb.w = Math.min(BASE, nb.w + 6), nb.x = Math.max(0, nb.x - 3); G.sfx.coin(); G.fx(stage).text(.5, .35, combo > 1 ? "Perfect x" + combo : "Perfect!", "#FDE047", 26); flash = 1; }
        else {
          combo = 0; nb = { x: lo, w: ov, i: cur.i };
          if (cur.x < t.x) debris.push({ x: cur.x, y: yOf(cur.i), w: t.x - cur.x, vy: 0, vx: -.8, i: cur.i }); else debris.push({ x: t.x + t.w, y: yOf(cur.i), w: cur.x + cur.w - (t.x + t.w), vy: 0, vx: .8, i: cur.i });
          G.sfx.knock(6);
        }
        tower.push(nb); score++; G.set(r, "sc", score); G.set(r, "cb", "x" + combo);
        spd = Math.min(5.6, 2.1 + score * .055); dir = -dir; camT = Math.max(0, (score - 6)) * BH; spawn();
      }
      function yOf(i) { return H - 90 - i * BH + cam; }
      function die() {
        state = "dead"; G.sfx.lose(); var b = ls.get("st_best", 0), nb = score > b; if (nb) ls.set("st_best", score); G.set(r, "bs", ls.get("st_best", 0));
        var rank = score >= 50 ? "🏆 Skyscraper" : score >= 30 ? "🥇 Tower" : score >= 15 ? "🥈 Building" : score >= 7 ? "🥉 House" : "";
        setTimeout(function () { if (state === "dead") G.overlay(stage, { win: nb && score > 0, lose: !(nb && score > 0), icon: "🏗️", title: nb && score > 0 ? "New best!" : "Tower fell!", text: "Height <b>" + score + "</b> · best <b>" + ls.get("st_best", 0) + "</b>" + (rank ? "<br>" + rank : ""), buttons: [{ label: "Play again", fn: again }] }); }, 650);
      }
      function logic() {
        cur.x += dir * spd; var t = tower[tower.length - 1];
        if (dir > 0 && cur.x > W) cur.x = -cur.w; if (dir < 0 && cur.x < -cur.w) cur.x = W;
        cam += (camT - cam) * .12;
      }
      function block(b, y, i, l) { var g = x.createLinearGradient(0, y, 0, y + BH); g.addColorStop(0, col(i, (l || 58) + 6)); g.addColorStop(1, col(i, (l || 58) - 8)); x.fillStyle = g; x.fillRect(b.x, y, b.w, BH - 2); x.fillStyle = "rgba(255,255,255,.22)"; x.fillRect(b.x, y, b.w, 3); }
      function draw() {
        var sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#0B1026"); sky.addColorStop(1, "#3B1D6E"); x.fillStyle = sky; x.fillRect(0, 0, W, H);
        x.fillStyle = "rgba(255,255,255,.55)"; for (var s = 0; s < 30; s++) x.fillRect((s * 71) % W, ((s * 47) % H + cam * .1) % H, 2, 2);
        x.fillStyle = "#14532D"; x.fillRect(0, H - 90 + BH + cam, W, 200);
        tower.forEach(function (b) { var y = yOf(b.i); if (y > -BH && y < H) block(b, y, b.i); });
        if (state !== "dead" || true) { if (state === "play" || state === "ready") block(cur, yOf(cur.i), cur.i, 64); }
        debris = debris.filter(function (d) { d.vy += .5; d.y += d.vy; d.x += d.vx; if (d.y > H + 60) return false; block({ x: d.x, w: d.w }, d.y, d.i, 50); return true; });
        x.fillStyle = "#fff"; x.font = "800 44px Inter,system-ui,sans-serif"; x.textAlign = "center"; x.lineWidth = 5; x.strokeStyle = "rgba(10,8,24,.55)"; x.strokeText(score, W / 2, 62); x.fillText(score, W / 2, 62);
        if (flash > 0) { x.fillStyle = "rgba(253,224,71," + flash * .25 + ")"; x.fillRect(0, 0, W, H); flash -= .08; }
      }
      function frame(now) {
        requestAnimationFrame(frame);
        if (state === "play" && !paused) { acc += Math.min(50, now - last); while (acc >= 16.67) { logic(); acc -= 16.67; } } else acc = 0;
        last = now; draw();
      }
      cv.addEventListener("pointerdown", function (e) { e.preventDefault(); drop(); });
      G.keys(function (e) { if (e.key === " " || e.key === "ArrowDown" || e.key === "Enter") { e.preventDefault(); drop(); } });
      function pause(on) { if (state !== "play") return; paused = on; $("#ps", r).textContent = on ? "Resume" : "Pause"; if (on) G.overlay(stage, { icon: "⏸", title: "Paused", buttons: [{ label: "Resume", fn: function () { pause(false); } }] }); else G.closeOverlay(stage); }
      $("#ps", r).addEventListener("click", function () { pause(!paused); }); G.soundBtn($("#sn", r)); G.blur(function () { pause(true); });
      again(); requestAnimationFrame(frame);
    }
  });
})();
