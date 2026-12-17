/* 五行歌词窗口、逐字填色与点击/拖动手势 */
(function () {
  "use strict";
  var BK = window.BK = window.BK || {};
  var PUNCT_RE = /[，。、；：！？,.;:!?·—…“”‘’（）()《》]/;

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function pad2(n) { return n < 10 ? "0" + n : "" + n; }

  function LyricsView(opts) {
    this.win = opts.window;
    this.timeline = opts.timeline;
    this.lines = opts.timeline.lines;
    this.duration = opts.timeline.duration;
    this.total = this.lines.length;
    this.stateEl = opts.stateEl || null;
    this.countEl = opts.countEl || null;

    this.onRowClick = opts.onRowClick || function () {};
    this.onDragBegin = opts.onDragBegin || function () {};
    this.onDragPreview = opts.onDragPreview || function () {};
    this.onDragEnd = opts.onDragEnd || function () {};
    this.onDragCancel = opts.onDragCancel || function () {};
    this.getTime = opts.getTime || function () { return 0; };

    this.lastKey = "";
    this.lastKind = "";
    this.lastIdx = -1;
    this.charEls = [];
    this.charLast = [];
    this.currentLine = null;
    this.animTimer = null;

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

  P._rowEmpty = function (slot) {
    return '<div class="lyric-row is-empty" data-slot="' + slot + '" aria-hidden="true"></div>';
  };

  P._rowPlain = function (i, slot, prelit) {
    if (i < 0 || i >= this.total) return this._rowEmpty(slot);
    var ln = this.lines[i];
    return '<div class="lyric-row is-clickable' + (prelit ? " is-prelit" : "") +
      '" data-slot="' + slot + '" data-line="' + i + '" title="跳到这一句">' +
      '<span class="lyric-inner">' + esc(ln.text) + '</span></div>';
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

  P._rowCurrent = function (i) {
    var ln = this.lines[i];
    return '<div class="lyric-row is-clickable" data-slot="0" data-line="' + i + '" title="回到本句开头">' +
      '<span class="lyric-inner is-chars">' + this._charsHtml(ln) + '</span></div>';
  };

  P._rowIntro = function () {
    return '<div class="lyric-row is-clickable is-intro" data-slot="0" data-action="intro" title="点击从头重播">' +
      '<div class="intro-card"><span class="intro-kicker">前奏 · Prelude</span>' +
      '<span class="intro-title">旗帜上的中国</span>' +
      '<span class="intro-sub"><span class="intro-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>青士 词 / 曲 · ♩ = 120</span></div></div>';
  };

  P._rowEnding = function () {
    return '<div class="lyric-row is-clickable is-ending" data-slot="0" data-action="replay" title="点击重播">' +
      '<div class="ending-card"><span class="ending-kicker">演唱结束 · Finale</span>' +
      '<span class="ending-title">余音未落，旗帜仍在心中</span>' +
      '<span class="ending-sub">点击重播，或按空格从头再来</span>' +
      '<span class="btn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v5h5"/><path d="M4.7 10a8 8 0 1 1 1.9 7.4"/></svg>重播</span></div></div>';
  };

  P._rowsHtml = function (info) {
    var rows = [], s;
    if (info.kind === "intro") {
      rows.push(this._rowEmpty(-2), this._rowEmpty(-1), this._rowIntro());
      rows.push(this._rowPlain(0, 1, false), this._rowPlain(1, 2, false));
    } else if (info.kind === "ended") {
      rows.push(this._rowPlain(this.total - 2, -2, false), this._rowPlain(this.total - 1, -1, false));
      rows.push(this._rowEnding(), this._rowEmpty(1), this._rowEmpty(2));
    } else {
      for (s = -2; s <= 2; s++) {
        if (s === 0) rows.push(this._rowCurrent(info.idx));
        else rows.push(this._rowPlain(info.idx + s, s, s === 1 && info.prelit));
      }
    }
    return rows.join("");
  };

  P._renderRows = function (info, dir) {
    this.win.innerHTML = this._rowsHtml(info);
    this.charEls = Array.prototype.slice.call(this.win.querySelectorAll('.lyric-row[data-slot="0"] .ch'));
    this.charLast = [];
    this.currentLine = info.kind === "ended" ? null : (info.idx >= 0 ? this.lines[info.idx] : null);
    if (dir) {
      var rows = this.win.querySelectorAll(".lyric-row");
      var cls = dir > 0 ? "is-shift-up" : "is-shift-down";
      for (var i = 0; i < rows.length; i++) rows[i].classList.add(cls);
      var self = this;
      clearTimeout(this.animTimer);
      this.animTimer = setTimeout(function () {
        var rs = self.win.querySelectorAll(".lyric-row");
        for (var j = 0; j < rs.length; j++) rs[j].classList.remove("is-shift-up", "is-shift-down");
      }, 220);
    }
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

  P.update = function (t, ended) {
    var info = this.locate(t, ended);
    this._updateMeta(info);
    var key = info.kind + "|" + info.idx + "|" + (info.prelit ? "1" : "0");
    if (key !== this.lastKey) {
      var dir = 0;
      if (this.lastKey) {
        if (info.idx > this.lastIdx) dir = 1;
        else if (info.idx < this.lastIdx) dir = -1;
        else if (info.kind === "ended" && this.lastKind !== "ended") dir = 1;
        else if (this.lastKind === "intro" && info.idx >= 0) dir = 1;
      }
      this._renderRows(info, dir);
      this.lastKey = key;
      this.lastKind = info.kind;
      this.lastIdx = info.idx;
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
