/* 多行歌词窗口、逐字填色与点击/拖动手势 */
(function () {
  "use strict";
  var BK = window.BK = window.BK || {};
  var PUNCT_RE = /[，。、；：！？,.;:!?·—…“”‘’（）()《》]/;
  var LINE_COUNTS = [3, 5, 7, 9];
  var SLOT_SCALES = [1, 0.82, 0.68, 0.56, 0.46];
  var SLOT_OPACITY = [1, 1, 0.8, 0.62, 0.46];

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function pad2(n) { return n < 10 ? "0" + n : "" + n; }
  function normLineCount(v) {
    v = Number(v);
    return LINE_COUNTS.indexOf(v) >= 0 ? v : 7;
  }
  function slotValue(arr, dist) {
    return arr[Math.min(Math.max(0, dist), arr.length - 1)];
  }

  function LyricsView(opts) {
    this.win = opts.window;
    this.timeline = opts.timeline;
    this.lines = opts.timeline.lines;
    this.duration = opts.timeline.duration;
    this.total = this.lines.length;
    this.stateEl = opts.stateEl || null;
    this.countEl = opts.countEl || null;
    this.lineCount = normLineCount(opts.lineCount);
    this.half = (this.lineCount - 1) / 2;

    this.onRowClick = opts.onRowClick || function () {};
    this.onDragBegin = opts.onDragBegin || function () {};
    this.onDragPreview = opts.onDragPreview || function () {};
    this.onDragEnd = opts.onDragEnd || function () {};
    this.onDragCancel = opts.onDragCancel || function () {};
    this.getTime = opts.getTime || function () { return 0; };

    this.lastKey = "";
    this.lastKind = "";
    this.lastIdx = -1;
    this.lastInfo = null;
    this.rowMap = Object.create(null);
    this.activeAnims = [];
    this.ghostEls = [];
    this.motionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    this.charEls = [];
    this.charLast = [];
    this.currentLine = null;

    this._bindGestures();
  }

  var P = LyricsView.prototype;

  P.locate = function (t, ended) {
    var lines = this.lines, n = this.lines.length;
    if (ended) return { kind: "ended", idx: n - 1, prelit: false };
    var idx = -1;
    for (var i = 0; i < n; i++) {
      if (t >= lines[i].start) idx = i;
      else break;
    }
    if (idx < 0) return { kind: "intro", idx: -1, prelit: false };
    var next = lines[idx + 1];
    var prelit = !!(next && t >= next.start - 1.5 && t < next.start);
    return { kind: "sing", idx: idx, prelit: prelit };
  };

  P._charsHtml = function (ln) {
    var arr = Array.from(ln.text), ci = 0, out = "";
    for (var k = 0; k < arr.length; k++) {
      var ch = arr[k];
      if (PUNCT_RE.test(ch)) {
        out += '<span class="punc">' + esc(ch) + '</span>';
        continue;
      }
      out += '<span class="ch" data-ci="' + ci + '" style="--p:0"><span class="ch-base">' + esc(ch) +
        '</span><span class="ch-fill" aria-hidden="true">' + esc(ch) + '</span></span>';
      ci++;
    }
    return out;
  };

  P._introHtml = function () {
    return '<div class="intro-card"><span class="intro-kicker">前奏 · Prelude</span>' +
      '<span class="intro-title">旗帜上的中国</span>' +
      '<span class="intro-sub"><span class="intro-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>青士 词 / 曲 · ♩ = 120</span></div>';
  };

  P._endingHtml = function () {
    return '<div class="ending-card"><span class="ending-kicker">演唱结束 · Finale</span>' +
      '<span class="ending-title">余音未落，旗帜仍在心中</span>' +
      '<span class="ending-sub">点击重播，或按空格从头再来</span>' +
      '<span class="btn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v5h5"/><path d="M4.7 10a8 8 0 1 1 1.9 7.4"/></svg>重播</span></div>';
  };

  P._layout = function (info) {
    var list = [], h = this.half, s, lineIdx, key;
    for (s = -h; s <= h; s++) {
      if (info.kind === "intro") {
        if (s === 0) list.push({ slot: 0, key: "intro", kind: "intro", lineIdx: -1 });
        else if (s > 0) {
          lineIdx = s - 1;
          if (lineIdx < this.total) list.push({ slot: s, key: "line:" + lineIdx, kind: "plain", lineIdx: lineIdx });
          else list.push({ slot: s, key: "empty:" + s, kind: "empty", lineIdx: -1 });
        } else list.push({ slot: s, key: "empty:" + s, kind: "empty", lineIdx: -1 });
      } else if (info.kind === "ended") {
        if (s === 0) list.push({ slot: 0, key: "ended", kind: "ended", lineIdx: -1 });
        else if (s < 0) {
          lineIdx = this.total + s;
          if (lineIdx >= 0) list.push({ slot: s, key: "line:" + lineIdx, kind: "plain", lineIdx: lineIdx });
          else list.push({ slot: s, key: "empty:" + s, kind: "empty", lineIdx: -1 });
        } else list.push({ slot: s, key: "empty:" + s, kind: "empty", lineIdx: -1 });
      } else {
        lineIdx = info.idx + s;
        if (s === 0) {
          list.push({ slot: 0, key: "line:" + lineIdx, kind: "current", lineIdx: lineIdx });
        } else if (lineIdx >= 0 && lineIdx < this.total) {
          list.push({
            slot: s,
            key: "line:" + lineIdx,
            kind: "plain",
            lineIdx: lineIdx,
            prelit: s === 1 && !!info.prelit
          });
        } else {
          list.push({ slot: s, key: "empty:" + s, kind: "empty", lineIdx: -1 });
        }
      }
    }
    return list;
  };

  P._fillRow = function (el, d, info) {
    var changed = el._mode !== d.kind || el._key !== d.key;
    el._mode = d.kind;
    el._key = d.key;

    var dist = Math.abs(d.slot);
    el.style.setProperty("--rs", String(slotValue(SLOT_SCALES, dist)));
    el.style.setProperty("--ro", String(slotValue(SLOT_OPACITY, dist)));
    el.setAttribute("data-slot", String(d.slot));
    el.setAttribute("data-key", d.key);
    el.className = "lyric-row";
    el.removeAttribute("aria-hidden");
    el.removeAttribute("title");
    el.removeAttribute("data-line");
    el.removeAttribute("data-action");

    if (d.kind === "empty") {
      el.classList.add("is-empty");
      el.setAttribute("aria-hidden", "true");
      if (changed) el.innerHTML = "";
      return;
    }
    if (d.kind === "intro") {
      el.classList.add("is-clickable", "is-intro");
      el.setAttribute("data-action", "intro");
      el.setAttribute("title", "点击从头重播");
      if (changed) el.innerHTML = this._introHtml();
      return;
    }
    if (d.kind === "ended") {
      el.classList.add("is-clickable", "is-ending");
      el.setAttribute("data-action", "replay");
      el.setAttribute("title", "点击重播");
      if (changed) el.innerHTML = this._endingHtml();
      return;
    }

    var ln = this.lines[d.lineIdx];
    if (!ln) return;
    el.classList.add("is-clickable");
    el.setAttribute("data-line", String(d.lineIdx));
    if (d.kind === "current") {
      el.setAttribute("title", "回到本句开头");
      if (changed) el.innerHTML = '<span class="lyric-inner is-chars">' + this._charsHtml(ln) + '</span>';
    } else {
      if (d.prelit) el.classList.add("is-prelit");
      el.setAttribute("title", "跳到这一句");
      if (changed) el.innerHTML = '<span class="lyric-inner">' + esc(ln.text) + '</span>';
    }
  };

  P._cancelAnims = function () {
    for (var i = 0; i < this.activeAnims.length; i++) {
      try { this.activeAnims[i].cancel(); } catch (e) {}
    }
    this.activeAnims = [];
  };

  P._runAnim = function (el, frames, duration) {
    if (!el.animate) return;
    try {
      var anim = el.animate(frames, {
        duration: duration,
        easing: "cubic-bezier(.22,.8,.24,1)"
      });
      this.activeAnims.push(anim);
    } catch (e) {}
  };

  P._spawnGhost = function (oldEl, rect, dir) {
    var winRect = this.win.getBoundingClientRect();
    var g = oldEl.cloneNode(true);
    g.classList.add("is-ghost");
    g.removeAttribute("data-line");
    g.removeAttribute("data-action");
    g.removeAttribute("title");
    g.setAttribute("aria-hidden", "true");
    g.style.left = (rect.left - winRect.left) + "px";
    g.style.top = (rect.top - winRect.top) + "px";
    g.style.width = rect.width + "px";
    g.style.height = rect.height + "px";
    this.win.appendChild(g);
    if (g.animate) {
      var startOp = parseFloat(window.getComputedStyle(g).opacity);
      if (!isFinite(startOp)) startOp = 0.35;
      var slide = dir < 0 ? 10 : -10;
      var anim = g.animate([
        { opacity: startOp, transform: "translateY(0)" },
        { opacity: 0, transform: "translateY(" + slide + "px)" }
      ], { duration: 220, easing: "ease-out" });
      anim.onfinish = anim.oncancel = function () {
        if (g.parentNode) g.parentNode.removeChild(g);
      };
    } else if (g.parentNode) {
      g.parentNode.removeChild(g);
    }
    this.ghostEls.push(g);
  };

  P._syncRows = function (info, dir, animate) {
    var list = this._layout(info);
    var win = this.win;
    var reduce = !!(this.motionQuery && this.motionQuery.matches);
    var canAnim = !!animate && !reduce;
    var oldRects = null, oldFonts = null;

    if (canAnim) {
      oldRects = Object.create(null);
      oldFonts = Object.create(null);
      for (var oldKey in this.rowMap) {
        var oldEl = this.rowMap[oldKey];
        if (!oldEl || oldEl.parentNode !== win) continue;
        oldRects[oldKey] = oldEl.getBoundingClientRect();
        oldFonts[oldKey] = parseFloat(window.getComputedStyle(oldEl).fontSize) || 0;
      }
      this._cancelAnims();
      this.ghostEls = this.ghostEls.filter(function (g) { return !!g.parentNode; });
    }

    var seen = Object.create(null);
    var currentEl = null;
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      seen[d.key] = true;
      var el = this.rowMap[d.key];
      if (!el) {
        el = document.createElement("div");
        el._mode = "";
        el._key = "";
        this.rowMap[d.key] = el;
      }
      this._fillRow(el, d, info);
      win.appendChild(el);
      if (d.kind === "current") currentEl = el;
    }

    for (var key in this.rowMap) {
      if (!seen[key]) {
        var gone = this.rowMap[key];
        delete this.rowMap[key];
        if (gone.parentNode === win) {
          if (canAnim && oldRects && oldRects[key]) this._spawnGhost(gone, oldRects[key], dir);
          win.removeChild(gone);
        }
      }
    }

    this.charEls = currentEl ? Array.prototype.slice.call(currentEl.querySelectorAll(".ch")) : [];
    this.charLast = [];
    this.currentLine = info.kind === "ended" ? null : (info.idx >= 0 ? this.lines[info.idx] : null);

    if (canAnim && oldRects) {
      var offset = dir > 0 ? 20 : (dir < 0 ? -20 : 0);
      for (var j = 0; j < list.length; j++) {
        var item = list[j];
        if (item.kind === "empty") continue;
        var row = this.rowMap[item.key];
        if (!row) continue;
        var nr = row.getBoundingClientRect();
        var pr = oldRects[item.key];
        var style = window.getComputedStyle(row);
        if (pr) {
          var dy = pr.top - nr.top;
          var oldF = oldFonts[item.key];
          var newF = parseFloat(style.fontSize) || 0;
          var ratio = (oldF > 0 && newF > 0) ? oldF / newF : 1;
          if (Math.abs(dy) > 0.5 || Math.abs(ratio - 1) > 0.01) {
            var from = "translateY(" + dy.toFixed(2) + "px)" +
              (Math.abs(ratio - 1) > 0.01 ? " scale(" + ratio.toFixed(3) + ")" : "");
            this._runAnim(row, [
              { transform: from },
              { transform: "translateY(0) scale(1)" }
            ], 400);
          }
        } else {
          var targetOp = parseFloat(style.opacity);
          if (!isFinite(targetOp)) targetOp = 1;
          this._runAnim(row, [
            { opacity: 0, transform: "translateY(" + offset + "px)" },
            { opacity: targetOp, transform: "translateY(0)" }
          ], 320);
        }
      }
    }
    this.lastInfo = info;
  };

  P._updateMeta = function (info) {
    if (!this.stateEl || !this.countEl) return;
    var text = "", count = "";
    if (info.kind === "intro") {
      text = "前奏";
      count = "00 / " + pad2(this.total);
    } else if (info.kind === "ended") {
      text = "演唱结束";
      count = pad2(this.total) + " / " + pad2(this.total);
    } else {
      var ln = this.lines[info.idx];
      var next = this.lines[info.idx + 1];
      var gap = next ? next.start - ln.end : 0;
      if (gap >= 4) text = "间奏" + (info.prelit ? " · 即将进入" : "");
      else text = ln.section || "";
      count = pad2(ln.id) + " / " + pad2(this.total);
    }
    if (this.stateEl.textContent !== text) this.stateEl.textContent = text;
    if (this.countEl.textContent !== count) this.countEl.textContent = count;
  };

  P._updateFills = function (t) {
    if (!this.currentLine || !this.charEls.length) return;
    var chars = this.currentLine.chars;
    for (var i = 0; i < this.charEls.length; i++) {
      var el = this.charEls[i];
      var ci = parseInt(el.getAttribute("data-ci"), 10);
      var c = chars[ci];
      if (!c) continue;
      var p = clamp((t - c.start) / Math.max(0.001, c.end - c.start), 0, 1);
      var rounded = Math.round(p * 1000) / 1000;
      if (this.charLast[i] !== rounded) {
        this.charLast[i] = rounded;
        el.style.setProperty("--p", rounded.toFixed(3));
      }
    }
  };

  P.setLineCount = function (count) {
    var next = normLineCount(count);
    if (next === this.lineCount) return;
    this.lineCount = next;
    this.half = (next - 1) / 2;
    if (this.lastInfo) this._syncRows(this.lastInfo, 0, true);
  };

  P.update = function (t, ended) {
    var info = this.locate(t, ended);
    this._updateMeta(info);
    var key = info.kind + "|" + info.idx + "|" + (info.prelit ? "1" : "0");
    if (key !== this.lastKey) {
      var dir = 0;
      var animate = !!this.lastKey;
      if (this.lastKey) {
        if (info.idx > this.lastIdx) dir = 1;
        else if (info.idx < this.lastIdx) dir = -1;
        else if (info.kind === "ended" && this.lastKind !== "ended") dir = 1;
        else if (this.lastKind === "intro" && info.idx >= 0) dir = 1;
        if (dir === 0 && info.kind === this.lastKind && info.idx === this.lastIdx) animate = false;
      }
      this._syncRows(info, dir, animate);
      this.lastKey = key;
      this.lastKind = info.kind;
      this.lastIdx = info.idx;
    } else {
      this.lastInfo = info;
    }
    if (info.kind === "sing" || info.kind === "intro") this._updateFills(t);
    return info;
  };

  /* ---------- 手势：点击跳句 / 上下拖动调进度 ---------- */
  P._bindGestures = function () {
    var self = this;
    var gesture = null;

    function findTarget(el) {
      while (el && el !== self.win) {
        if (el.hasAttribute && (el.hasAttribute("data-line") || el.hasAttribute("data-action"))) return el;
        el = el.parentNode;
      }
      return null;
    }

    self.win.addEventListener("pointerdown", function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (gesture) return;
      gesture = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        t0: performance.now(),
        dragging: false,
        target: findTarget(e.target),
        baseT: 0
      };
      try { self.win.setPointerCapture(e.pointerId); } catch (err) {}
    });

    self.win.addEventListener("pointermove", function (e) {
      if (!gesture || e.pointerId !== gesture.id) return;
      var dx = e.clientX - gesture.x;
      var dy = e.clientY - gesture.y;
      if (!gesture.dragging) {
        if (Math.abs(dy) > 8) {
          gesture.dragging = true;
          gesture.baseT = self.getTime();
          self.win.classList.add("is-dragging");
          self.onDragBegin();
        } else {
          return;
        }
      }
      if (e.cancelable) e.preventDefault();
      var delta = -dy * 0.05;
      var t = clamp(gesture.baseT + delta, 0, self.duration);
      self.onDragPreview(t, delta);
    });

    function finish(e, cancelled) {
      if (!gesture || e.pointerId !== gesture.id) return;
      var g = gesture;
      gesture = null;
      try { self.win.releasePointerCapture(e.pointerId); } catch (err) {}
      if (g.dragging) {
        self.win.classList.remove("is-dragging");
        if (cancelled) self.onDragCancel();
        else self.onDragEnd();
        return;
      }
      if (cancelled) return;
      var dt = performance.now() - g.t0;
      var dist = Math.max(Math.abs(e.clientX - g.x), Math.abs(e.clientY - g.y));
      if (dt < 300 && dist <= 8 && g.target) {
        if (g.target.hasAttribute("data-line")) {
          var idx = parseInt(g.target.getAttribute("data-line"), 10);
          if (isFinite(idx)) self.onRowClick({ type: "line", index: idx });
        } else if (g.target.hasAttribute("data-action")) {
          self.onRowClick({ type: g.target.getAttribute("data-action") });
        }
      }
    }

    self.win.addEventListener("pointerup", function (e) { finish(e, false); });
    self.win.addEventListener("pointercancel", function (e) { finish(e, true); });
    self.win.addEventListener("dragstart", function (e) { e.preventDefault(); });
  };

  BK.LyricsView = LyricsView;
})();
