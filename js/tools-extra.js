/* More tools: Image Cropper. Everything runs in the browser. */
(function () {
  "use strict";
  var VX = window.VX, $ = VX.$;
  function note(r, msg, err, good) { var m = $("#m", r); if (!m) return; m.textContent = msg; m.className = "msg" + (err ? " err" : good ? " good" : ""); }
  function base(n) { return n.replace(/\.[^.]+$/, ""); }
  function toBlob(canvas, type, q) { return new Promise(function (res) { canvas.toBlob(res, type, q); }); }
  if (!document.getElementById("cr-css")) {
    var st = document.createElement("style"); st.id = "cr-css";
    st.textContent = ".cr-stage{position:relative;display:inline-block;max-width:100%;touch-action:none;user-select:none;line-height:0;border-radius:12px;overflow:hidden;background:#0b0b1e}.cr-stage img{max-width:100%;max-height:70vh;display:block}" +
      ".cr-box{position:absolute;box-shadow:0 0 0 9999px rgba(8,8,24,.62);border:2px solid #fff;cursor:move;box-sizing:border-box}.cr-box:before,.cr-box:after{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(#fff6,#fff6) 33.33% 0/1px 100% no-repeat,linear-gradient(#fff6,#fff6) 66.66% 0/1px 100% no-repeat}.cr-box:after{background:linear-gradient(#fff6,#fff6) 0 33.33%/100% 1px no-repeat,linear-gradient(#fff6,#fff6) 0 66.66%/100% 1px no-repeat}" +
      ".cr-h{position:absolute;width:22px;height:22px;background:#7C3AED;border:2px solid #fff;border-radius:50%;margin:-11px 0 0 -11px;z-index:2}.cr-wrap{display:flex;justify-content:center;margin:6px 0 14px}";
    document.head.appendChild(st);
  }
  VX.dropzone = function (root, opts) {
    var box = document.createElement("label"); box.className = "drop";
    box.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg><b>' + (opts.title || "Choose a file") + '</b><span>' + (opts.hint || "or drop it here") + '</span>';
    var inp = document.createElement("input"); inp.type = "file"; inp.accept = opts.accept || "*/*"; box.appendChild(inp); root.appendChild(box);
    var go = function (l) { var a = Array.prototype.slice.call(l || []); if (a.length) opts.onFiles(a); };
    inp.addEventListener("click", function () { try { inp.value = ""; } catch (e) {} });
    inp.addEventListener("change", function () { go(inp.files); });
    ["dragenter", "dragover"].forEach(function (e) { box.addEventListener(e, function (ev) { ev.preventDefault(); box.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (e) { box.addEventListener(e, function (ev) { ev.preventDefault(); box.classList.remove("over"); }); });
    box.addEventListener("drop", function (ev) { go(ev.dataTransfer && ev.dataTransfer.files); });
    return box;
  };

  VX.tool("image-cropper", {
    html: '<div id="dz"></div><div id="ui" hidden><div class="row"><div class="fld"><label for="ar">Shape</label><select id="ar" class="in"><option value="0">Free</option><option value="1">Square 1:1</option><option value="1.3333">4:3</option><option value="0.75">3:4</option><option value="1.7778">16:9</option><option value="0.5625">9:16</option><option value="1.5">3:2</option></select></div><div class="fld"><label for="f">Save as</label><select id="f" class="in"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></div></div>' +
      '<div class="cr-wrap"><div class="cr-stage" id="stg"><img id="im" alt="Your image with a crop box"><div class="cr-box" id="bx" aria-label="Crop area"></div></div></div><p class="gnote" id="sz"></p><div class="bar"><button type="button" class="btn" id="go">Crop &amp; download</button><button type="button" class="btn ghost" id="new">Choose another image</button></div></div><p class="msg" id="m" role="status" aria-live="polite"></p>',
    init: function (r) {
      var cur = null, box = { x: 0, y: 0, w: 0, h: 0 }, K = 1, ratio = 0, stg = $("#stg", r), im = $("#im", r), bx = $("#bx", r), hs = {};
      ["nw", "n", "ne", "e", "se", "s", "sw", "w"].forEach(function (k) { var h = document.createElement("i"); h.className = "cr-h"; h.dataset.k = k; h.style.cursor = (k.length === 2 ? (k === "nw" || k === "se" ? "nwse" : "nesw") : (k === "n" || k === "s" ? "ns" : "ew")) + "-resize"; bx.appendChild(h); hs[k] = h; });
      function dispW() { return im.clientWidth || 1; }
      function clampBox() {
        var W = im.clientWidth, H = im.clientHeight, min = 24;
        box.w = Math.max(min, Math.min(box.w, W)); box.h = Math.max(min, Math.min(box.h, H)); box.x = Math.max(0, Math.min(box.x, W - box.w)); box.y = Math.max(0, Math.min(box.y, H - box.h));
      }
      function paint() {
        clampBox(); bx.style.left = box.x + "px"; bx.style.top = box.y + "px"; bx.style.width = box.w + "px"; bx.style.height = box.h + "px";
        var pos = { nw: [0, 0], n: [50, 0], ne: [100, 0], e: [100, 50], se: [100, 100], s: [50, 100], sw: [0, 100], w: [0, 50] };
        for (var k in hs) { hs[k].style.left = pos[k][0] + "%"; hs[k].style.top = pos[k][1] + "%"; }
        var s = im.naturalWidth / im.clientWidth; $("#sz", r).textContent = "Crop size: " + Math.round(box.w * s) + " × " + Math.round(box.h * s) + " px";
      }
      function fit() { var W = im.clientWidth, H = im.clientHeight; if (ratio) { var w = Math.min(W, H * ratio) * 0.8; box = { w: w, h: w / ratio, x: 0, y: 0 }; } else box = { w: W * 0.8, h: H * 0.8, x: 0, y: 0 }; box.x = (W - box.w) / 2; box.y = (H - box.h) / 2; paint(); }
      VX.dropzone($("#dz", r), { accept: "image/*", title: "Choose an image to crop", onFiles: function (fs) {
        VX.readImage(fs[0]).then(function (o) { cur = { file: fs[0], img: o.img }; im.onload = function () { $("#dz", r).hidden = true; $("#ui", r).hidden = false; note(r, ""); fit(); }; im.src = o.url; }).catch(function (e) { note(r, e.message, 1); });
      } });
      $("#ar", r).addEventListener("change", function () { ratio = +this.value; var cx = box.x + box.w / 2, cy = box.y + box.h / 2; if (ratio) { var w = box.w, h = w / ratio; if (h > im.clientHeight) { h = im.clientHeight; w = h * ratio; } if (w > im.clientWidth) { w = im.clientWidth; h = w / ratio; } box.w = w; box.h = h; box.x = cx - w / 2; box.y = cy - h / 2; } paint(); });
      window.addEventListener("resize", function () { if (cur && !$("#ui", r).hidden) { fit(); } });
      /* drag the box, or a handle */
      bx.addEventListener("pointerdown", function (e) {
        e.preventDefault(); var k = e.target.dataset && e.target.dataset.k, sx = e.clientX, sy = e.clientY, b0 = { x: box.x, y: box.y, w: box.w, h: box.h }, W = im.clientWidth, H = im.clientHeight;
        try { bx.setPointerCapture(e.pointerId); } catch (er) {}
        function mv(ev) {
          var dx = ev.clientX - sx, dy = ev.clientY - sy, n = { x: b0.x, y: b0.y, w: b0.w, h: b0.h };
          if (!k) { n.x = b0.x + dx; n.y = b0.y + dy; box = n; paint(); return; }
          if (k.indexOf("e") >= 0) n.w = b0.w + dx; if (k.indexOf("s") >= 0) n.h = b0.h + dy;
          if (k.indexOf("w") >= 0) { n.w = b0.w - dx; n.x = b0.x + dx; } if (k.indexOf("n") >= 0) { n.h = b0.h - dy; n.y = b0.y + dy; }
          if (ratio) { if (k === "n" || k === "s") n.w = n.h * ratio; else n.h = n.w / ratio; if (k.indexOf("w") >= 0) n.x = b0.x + b0.w - n.w; if (k.indexOf("n") >= 0) n.y = b0.y + b0.h - n.h; if (k === "n" || k === "s") n.x = b0.x + (b0.w - n.w) / 2; if (k === "e" || k === "w") n.y = b0.y + (b0.h - n.h) / 2; }
          if (n.x < 0 || n.y < 0 || n.x + n.w > W || n.y + n.h > H || n.w < 24 || n.h < 24) return; box = n; paint();
        }
        function up() { bx.removeEventListener("pointermove", mv); bx.removeEventListener("pointerup", up); bx.removeEventListener("pointercancel", up); }
        bx.addEventListener("pointermove", mv); bx.addEventListener("pointerup", up); bx.addEventListener("pointercancel", up);
      });
      $("#new", r).addEventListener("click", function () { $("#ui", r).hidden = true; $("#dz", r).hidden = false; cur = null; note(r, ""); });
      $("#go", r).addEventListener("click", function () {
        if (!cur) return; var t = $("#f", r).value, s = cur.img.naturalWidth / im.clientWidth;
        var sx = Math.round(box.x * s), sy = Math.round(box.y * s), sw = Math.max(1, Math.round(box.w * s)), sh = Math.max(1, Math.round(box.h * s));
        sw = Math.min(sw, cur.img.naturalWidth - sx); sh = Math.min(sh, cur.img.naturalHeight - sy);
        var c = document.createElement("canvas"); c.width = sw; c.height = sh; var x = c.getContext("2d"); if (t === "image/jpeg") { x.fillStyle = "#fff"; x.fillRect(0, 0, sw, sh); }
        x.drawImage(cur.img, sx, sy, sw, sh, 0, 0, sw, sh);
        toBlob(c, t, 0.92).then(function (b) { if (!b) { note(r, "Your browser cannot save this format. Try PNG.", 1); return; } var e = t === "image/jpeg" ? "jpg" : t === "image/webp" ? "webp" : "png"; VX.save(b, base(cur.file.name) + "-cropped." + e); note(r, "Done – " + sw + " × " + sh + " px, " + VX.bytes(b.size), 0, 1); });
      });
    }
  });
})();
