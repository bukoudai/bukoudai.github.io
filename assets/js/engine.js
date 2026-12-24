/* 双轨播放引擎：共用时钟（不做两轨偏移补偿）、三模式、增益层、循环与四拍提示 */
(function () {
  "use strict";
  var BK = window.BK = window.BK || {};

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  function Engine(opts) {
    this.el = { vocal: opts.audioVocal, acc: opts.audioAccompaniment };
    this.timeline = opts.timeline;
    this.duration = opts.timeline.duration;
    this.lines = opts.timeline.lines;
    this.listeners = [];

    this.state = {
      mode: opts.mode || "vocal",
      subMode: opts.subMode || "mute",
      loop: !!opts.loop,
      volume: typeof opts.volume === "number" ? opts.volume : 100,
      muted: !!opts.muted,
      playing: false,
      ended: false,
      t: 0,
      previewing: false,
      previewWasPlaying: false
    };

    this.clockT = 0;
    this.clockAt = performance.now();
    this.previewT = 0;
    this.previewStartT = 0;
    this.lastAudioT = -1;
    this.lastAudioChangeAt = 0;
    this.lastResyncAt = 0;
    this.ready = { vocal: false, acc: false };
    this.status = "loading";
    this.failed = false;
    this.hasBeenReady = false;
    this.stalling = false;
    this.stallT = 0;
    this._srcAssigned = { vocal: false, acc: false };

    this.ctx = null;
    this.masterGain = null;
    this.gainVocal = null;
    this.gainAcc = null;
    this.useWebAudio = false;
    this.fallbackRaf = null;

    this._bind();
    this._ensureTracks();
    this._setupGraph();
    this._applyGains(0);
    this._emit("loading", 0);
    this._loadTimer = window.setInterval(this._updateLoading.bind(this), 300);
    this._checkReady();
  }

  var P = Engine.prototype;

  P.subscribe = function (fn) {
    this.listeners.push(fn);
    return function () {
      var i = this.listeners.indexOf(fn);
      if (i >= 0) this.listeners.splice(i, 1);
    }.bind(this);
  };

  P._emit = function (type, payload) {
    for (var i = 0; i < this.listeners.length; i++) {
      try { this.listeners[i](type, payload); } catch (e) {}
    }
  };

  P._now = function () { return performance.now(); };

  P._bind = function () {
    var self = this;
    ["vocal", "acc"].forEach(function (key) {
      var a = self.el[key];
      if (!a) return;
      ["loadedmetadata", "canplay", "canplaythrough", "durationchange"].forEach(function (ev) {
        a.addEventListener(ev, function () { self._checkReady(); });
      });
      a.addEventListener("progress", function () { self._updateLoading(); });
      a.addEventListener("waiting", function () { self._beginStall(); });
      a.addEventListener("stalled", function () { self._beginStall(); });
      a.addEventListener("playing", function () { self._onAudioPlaying(); });
      a.addEventListener("error", function () { self._onError(); });
      a.addEventListener("ended", function () {
        if (self.state.playing && a === self._clockTrack() && !self.state.previewing) {
          self._updateClock(self._now());
        }
      });
    });
  };

  P._ensureCtx = function () {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) {
      try { this.ctx = new AC(); } catch (e) { this.ctx = null; }
    }
    return this.ctx;
  };

  P._setupGraph = function () {
    if (window.location && window.location.protocol === "file:") return;
    var ctx = this._ensureCtx();
    if (!ctx) return;
    try {
      var master = ctx.createGain();
      var gv = ctx.createGain();
      var ga = ctx.createGain();
      master.connect(ctx.destination);
      gv.connect(master);
      ga.connect(master);
      var sv = ctx.createMediaElementSource(this.el.vocal);
      var sa = ctx.createMediaElementSource(this.el.acc);
      sv.connect(gv);
      sa.connect(ga);
      this.masterGain = master;
      this.gainVocal = gv;
      this.gainAcc = ga;
      this.useWebAudio = true;
      try { ctx.suspend(); } catch (e) {}
    } catch (e) {
      this.useWebAudio = false;
    }
  };

  P._resumeCtx = function () {
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") {
      try {
        var p = this.ctx.resume();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    }
  };

  P._targetGains = function () {
    var master = (this.state.muted || this.state.previewing) ? 0 : this.state.volume / 100;
    var v = 0, a = 0;
    if (this.state.mode === "vocal") v = 1;
    else if (this.state.mode === "accompaniment") a = 1;
    else if (this.state.mode === "acapella" && this.state.subMode === "light") a = Math.pow(10, -18 / 20);
    return { master: master, vocal: v, acc: a };
  };

  P._applyGains = function (rampMs) {
    var tg = this._targetGains();
    var ms = rampMs === undefined ? 150 : rampMs;
    if (this.useWebAudio && this.ctx && this.masterGain) {
      var now = this.ctx.currentTime;
      var end = now + Math.max(0, ms) / 1000;
      var nodes = [
        [this.masterGain.gain, tg.master],
        [this.gainVocal.gain, tg.vocal],
        [this.gainAcc.gain, tg.acc]
      ];
      for (var i = 0; i < nodes.length; i++) {
        var param = nodes[i][0], target = nodes[i][1];
        try {
          param.cancelScheduledValues(now);
          param.setValueAtTime(param.value, now);
          if (ms > 0) param.linearRampToValueAtTime(target, end);
          else param.setValueAtTime(target, now);
        } catch (e) {
          try { param.value = target; } catch (e2) {}
        }
      }
      return;
    }
    this._applyGainsFallback(tg, ms);
  };

  P._applyGainsFallback = function (tg, ms) {
    var self = this;
    if (this.fallbackRaf) { cancelAnimationFrame(this.fallbackRaf); this.fallbackRaf = null; }
    var a = this.el.vocal, b = this.el.acc;
    var tv = tg.master * tg.vocal, ta = tg.master * tg.acc;
    if (!ms) {
      try { a.volume = tv; b.volume = ta; } catch (e) {}
      return;
    }
    var fv = a.volume, fa = b.volume, start = this._now();
    function step(now) {
      var p = clamp((now - start) / ms, 0, 1);
      try { a.volume = fv + (tv - fv) * p; b.volume = fa + (ta - fa) * p; } catch (e) {}
      if (p < 1) self.fallbackRaf = requestAnimationFrame(step);
      else self.fallbackRaf = null;
    }
    this.fallbackRaf = requestAnimationFrame(step);
  };

  /* 按需加载：只拉取当前模式真正需要的音轨，弱网下不浪费带宽 */
  P._requiredTracks = function () {
    var m = this.state.mode;
    if (m === "vocal") return ["vocal"];
    if (m === "accompaniment") return ["acc"];
    if (m === "acapella") return this.state.subMode === "light" ? ["acc"] : [];
    return ["vocal"];
  };

  P._clockTrack = function () {
    var req = this._requiredTracks();
    return req.length ? this.el[req[0]] : null;
  };

  P._ensureTracks = function () {
    var self = this;
    this._requiredTracks().forEach(function (k) {
      var a = self.el[k];
      if (!a || self._srcAssigned[k]) return;
      var src = a.getAttribute("data-src");
      if (!src) return;
      a.src = src;
      a.preload = "auto";
      self._srcAssigned[k] = true;
      try { a.load(); } catch (e) {}
    });
  };

  P._updateLoading = function () {
    if (this.failed || !this._loadTimer || this.hasBeenReady) return;
    var req = this._requiredTracks();
    if (!req.length) { this._checkReady(); return; }
    var sum = 0;
    for (var i = 0; i < req.length; i++) {
      var k = req[i], a = this.el[k];
      if (this.ready[k]) { sum += 1; continue; }
      if (!a) continue;
      try {
        var d = isFinite(a.duration) && a.duration > 0 ? a.duration : this.duration;
        if (a.buffered && a.buffered.length) {
          sum += clamp(a.buffered.end(a.buffered.length - 1) / d, 0, 1);
        } else {
          sum += a.readyState >= 2 ? 0.5 : 0;
        }
      } catch (e) {}
    }
    var pct = Math.floor((sum / req.length) * 100);
    if (pct > 99) pct = 99;
    this._emit("loading", pct);
  };

  P._isRequiredReady = function () {
    var req = this._requiredTracks();
    for (var i = 0; i < req.length; i++) {
      if (!this.ready[req[i]]) return false;
    }
    return true;
  };

  /* 开播门槛只要求当前模式所需音轨就绪，另一轨可后台慢慢缓冲 */
  P._checkReady = function (force) {
    var self = this;
    if (force) this.ready = { vocal: false, acc: false };
    ["vocal", "acc"].forEach(function (k) {
      var a = self.el[k];
      if (a && self._srcAssigned[k] && (a.readyState >= 3 || (a.readyState >= 2 && !a.error))) self.ready[k] = true;
    });
    if (!this._isRequiredReady()) return;
    var wasLoading = this.status !== "ready";
    this.status = "ready";
    this.failed = false;
    this.hasBeenReady = true;
    if (this._loadTimer) { clearInterval(this._loadTimer); this._loadTimer = null; }
    if (wasLoading) {
      this._emit("loading", 100);
      this._emit("error", false);
      this._emit("ready");
    }
    if (this.state.playing && !this.state.previewing) {
      this._syncAudio(this._clockNow(this._now()));
      this._playElements();
    }
  };

  P._onError = function () {
    if (this.failed) return;
    var req = this._requiredTracks(), fatal = false;
    for (var i = 0; i < req.length; i++) {
      var a = this.el[req[i]];
      if (a && a.error) fatal = true;
    }
    if (!fatal) return;
    this.failed = true;
    this.status = "error";
    this._pauseElements();
    this._emit("error", true);
  };

  P.retry = function () {
    this.failed = false;
    this.status = "loading";
    this.hasBeenReady = false;
    this.ready = { vocal: false, acc: false };
    this._emit("error", false);
    this._emit("loading", 0);
    if (!this._loadTimer) this._loadTimer = window.setInterval(this._updateLoading.bind(this), 300);
    var self = this;
    this._requiredTracks().forEach(function (k) {
      var a = self.el[k];
      if (!a) return;
      if (!a.getAttribute("src")) a.src = a.getAttribute("data-src");
      a.preload = "auto";
      self._srcAssigned[k] = true;
      try { a.load(); } catch (e) {}
    });
    this._checkReady(true);
  };

  P._isAudioLive = function () {
    return this.status === "ready" && !this.failed;
  };

  P._seekTrack = function (k, t) {
    var a = this.el[k];
    if (!a || !this._srcAssigned[k] || a.readyState < 1) return;
    try {
      var d = isFinite(a.duration) && a.duration > 0 ? a.duration : this.duration;
      a.currentTime = clamp(t, 0, Math.max(0, d - 0.02));
    } catch (e) {}
  };

  P._syncAudio = function (t) {
    if (!this._isAudioLive()) return;
    var req = this._requiredTracks();
    for (var i = 0; i < req.length; i++) this._seekTrack(req[i], t);
    this.lastAudioT = -1;
    this.lastAudioChangeAt = this._now();
  };

  P._playElements = function () {
    if (!this._isAudioLive()) return;
    var self = this, req = this._requiredTracks();
    ["vocal", "acc"].forEach(function (k) {
      var a = self.el[k];
      if (!a) return;
      if (req.indexOf(k) < 0) {
        try { a.pause(); } catch (e) {}
        return;
      }
      if (!self._srcAssigned[k]) return;
      try {
        var p = a.play();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    });
  };

  P._pauseElements = function () {
    try { this.el.vocal.pause(); } catch (e) {}
    try { this.el.acc.pause(); } catch (e) {}
  };

  P._liveAudioTime = function (now) {
    var a = this._clockTrack();
    if (!this._isAudioLive() || !a || a.paused || a.readyState < 2) return null;
    var at = a.currentTime;
    if (at !== this.lastAudioT) {
      this.lastAudioT = at;
      this.lastAudioChangeAt = now;
    }
    if (now - this.lastAudioChangeAt > 300) return null;
    return at;
  };

  /* 缓冲中断时冻结歌词时钟，避免音画脱节后再硬跳 */
  P._rawClock = function (now) {
    var t = this.state.playing ? this.clockT + Math.max(0, now - this.clockAt) / 1000 : this.clockT;
    return clamp(t, 0, this.duration);
  };

  P._beginStall = function (now) {
    if (this.stalling || !this.state.playing || this.state.previewing) return;
    if (!this._requiredTracks().length) return;
    now = now || this._now();
    this.stalling = true;
    this.stallT = this._rawClock(now);
    this._emit("buffering", true);
  };

  P._endStall = function (now) {
    if (!this.stalling) return;
    now = now || this._now();
    this.stalling = false;
    this._anchor(this.stallT);
    this.lastAudioChangeAt = now;
    var a = this._clockTrack();
    this.lastAudioT = a ? a.currentTime : -1;
    var req = this._requiredTracks();
    for (var i = 1; i < req.length; i++) this._seekTrack(req[i], this.stallT);
    this._emit("buffering", false);
  };

  P._onAudioPlaying = function () {
    if (!this.stalling) return;
    var a = this._clockTrack();
    if (a && a.readyState >= 2 && !a.paused) {
      this.lastAudioT = -1;
      this.lastAudioChangeAt = this._now();
    }
  };

  P._clockNow = function (now) {
    if (this.state.previewing) return this.previewT;
    if (this.stalling) return this.stallT;
    var t = this._rawClock(now);
    if (this.state.playing) {
      var at = this._liveAudioTime(now);
      if (at !== null) {
        var drift = at - t;
        if (Math.abs(drift) > 0.5) {
          if (now - this.lastResyncAt > 900) {
            this.lastResyncAt = now;
            this._syncAudio(clamp(t, 0, this.duration));
          }
        } else if (Math.abs(drift) > 0.12) {
          this.clockT = at;
          this.clockAt = now;
          t = at;
        }
      }
    }
    return clamp(t, 0, this.duration);
  };

  P._anchor = function (t) {
    this.clockT = t;
    this.clockAt = this._now();
    this.state.t = t;
  };

  P._finishAtEnd = function () {
    if (this.stalling) { this.stalling = false; this._emit("buffering", false); }
    this.state.playing = false;
    this.state.ended = true;
    this.state.previewing = false;
    this.state.t = this.duration;
    this._anchor(this.duration);
    this._pauseElements();
    this._emit("ended");
  };

  P._updateClock = function (now) {
    now = now || this._now();
    if (this.state.playing && !this.state.previewing && this._isAudioLive()) {
      var a = this._clockTrack();
      if (a) {
        var at = a.readyState >= 2 && !a.paused ? a.currentTime : null;
        if (at !== null) {
          if (at !== this.lastAudioT) {
            this.lastAudioT = at;
            this.lastAudioChangeAt = now;
          }
          if (this.stalling) {
            if (now - this.lastAudioChangeAt < 250) this._endStall(now);
          } else if (now - this.lastAudioChangeAt > 450) {
            this._beginStall(now);
          }
        }
      } else if (this.stalling) {
        this._endStall(now);
      }
    } else if (this.stalling) {
      this._endStall(now);
    }
    if (this.state.previewing) {
      this.state.t = this.previewT;
      return this.previewT;
    }
    var t = this._clockNow(now);
    if (this.state.playing && t >= this.duration - 0.02) {
      if (this.state.loop) {
        if (this.stalling) { this.stalling = false; this._emit("buffering", false); }
        this.state.ended = false;
        this.state.t = 0;
        this._anchor(0);
        this.lastResyncAt = 0;
        this._syncAudio(0);
        this._playElements();
        this._resumeCtx();
        this._applyGains(120);
        this._emit("loop");
        return 0;
      }
      this._finishAtEnd();
      return this.duration;
    }
    this.state.t = t;
    return t;
  };

  P.update = function (now) {
    return this._updateClock(now);
  };

  P.getTime = function (now) {
    return this._updateClock(now);
  };

  P._commitSeek = function (t, wantPlay, cueBeat) {
    if (this.stalling) { this.stalling = false; this._emit("buffering", false); }
    t = clamp(t, 0, this.duration);
    if (wantPlay && t >= this.duration - 0.02) {
      if (this.state.loop) t = 0;
      else { this._finishAtEnd(); return; }
    }
    this.state.previewing = false;
    this.state.ended = false;
    this._anchor(t);
    this._syncAudio(t);
    if (wantPlay) {
      this.state.playing = true;
      this._resumeCtx();
      this._playElements();
      this._applyGains(120);
      if (cueBeat !== false) this._cueBeats();
    } else {
      this.state.playing = false;
      this._pauseElements();
      if (t >= this.duration - 0.01) {
        this.state.ended = true;
        this.state.t = this.duration;
        this._anchor(this.duration);
      }
    }
    this._emit("seek", { t: this.state.t, playing: this.state.playing });
  };

  P.play = function () {
    if (this.state.previewing) return;
    if (this.state.playing) return;
    var t = this.state.ended || this.state.t >= this.duration - 0.02 ? 0 : this.state.t;
    this._commitSeek(t, true, true);
    this._emit("play");
  };

  P.pause = function () {
    if (this.state.previewing) return;
    if (!this.state.playing) return;
    if (this.stalling) { this.stalling = false; this._emit("buffering", false); }
    var t = this._clockNow(this._now());
    this.state.playing = false;
    this._anchor(t);
    this._pauseElements();
    this._emit("pause");
  };

  P.toggle = function () {
    if (this.state.playing) this.pause();
    else this.play();
  };

  P.jumpTo = function (t, autoplay) {
    this._commitSeek(t, autoplay === undefined ? this.state.playing : !!autoplay, true);
  };

  P.replay = function () {
    this._commitSeek(0, true, false);
  };

  P.previewBegin = function () {
    if (this.state.previewing) return;
    this.previewStartT = this._clockNow(this._now());
    this.previewT = this.previewStartT;
    this.state.previewWasPlaying = this.state.playing;
    this.state.previewing = true;
    this.state.t = this.previewStartT;
    this._pauseElements();
    this._applyGains(30);
    this._emit("preview", { on: true });
  };

  P.previewTo = function (t) {
    if (!this.state.previewing) return;
    this.previewT = clamp(t, 0, this.duration);
    this.state.t = this.previewT;
  };

  P.previewEnd = function () {
    if (!this.state.previewing) return;
    var t = this.previewT, wasPlaying = this.state.previewWasPlaying;
    this._commitSeek(t, wasPlaying, true);
    this._emit("preview", { on: false });
  };

  P.previewCancel = function () {
    if (!this.state.previewing) return;
    var t = this.previewStartT, wasPlaying = this.state.previewWasPlaying;
    this._commitSeek(t, wasPlaying, false);
    this._emit("preview", { on: false });
  };

  P.setMode = function (mode) {
    if (["vocal", "accompaniment", "acapella"].indexOf(mode) < 0) return;
    if (this.state.mode === mode) return;
    this.state.mode = mode;
    this._applyGains(150);
    this._ensureTracks();
    this._checkReady();
    this._emit("mode", mode);
  };

  P.setSubMode = function (sub) {
    if (["mute", "light", "beat"].indexOf(sub) < 0) return;
    if (this.state.subMode === sub) return;
    this.state.subMode = sub;
    this._applyGains(100);
    this._ensureTracks();
    this._checkReady();
    this._emit("submode", sub);
  };

  P.setLoop = function (v) {
    this.state.loop = !!v;
    this._emit("loop", this.state.loop);
  };

  P.setVolume = function (v) {
    v = clamp(Number(v), 0, 100);
    this.state.volume = v;
    if (v > 0) this.state.muted = false;
    this._applyGains(30);
    this._emit("volume", v);
  };

  P.toggleMute = function () {
    this.setMuted(!this.state.muted);
  };

  P.setMuted = function (v) {
    v = !!v;
    if (this.state.muted === v) return;
    this.state.muted = v;
    this._applyGains(40);
    this._emit("mute", v);
  };

  P._cueBeats = function () {
    if (this.state.mode !== "acapella" || this.state.subMode !== "beat") return;
    try {
      var ctx = this._ensureCtx();
      if (!ctx) return;
      this._resumeCtx();
      var t0 = ctx.currentTime + 0.06;
      for (var i = 0; i < 4; i++) {
        var when = t0 + i * 0.5;
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(i === 0 ? 1180 : 880, when);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(0.3, when + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.085);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(when);
        osc.stop(when + 0.12);
      }
    } catch (e) {}
  };

  /* 供快捷键与上一句/下一句使用 */
  P.prevLine = function () {
    var t = this._clockNow(this._now());
    var lines = this.lines, idx = -1;
    for (var i = 0; i < lines.length; i++) {
      if (t >= lines[i].start) idx = i; else break;
    }
    var target = 0;
    if (idx >= 0) {
      if (t - lines[idx].start > 1.5) target = lines[idx].start;
      else if (idx > 0) target = lines[idx - 1].start;
      else target = 0;
    }
    this._commitSeek(target, this.state.playing, true);
  };

  P.nextLine = function () {
    var t = this._clockNow(this._now());
    var lines = this.lines, idx = -1;
    for (var i = 0; i < lines.length; i++) {
      if (t >= lines[i].start) idx = i; else break;
    }
    if (idx < 0) {
      this._commitSeek(lines[0].start, this.state.playing, true);
    } else if (idx < lines.length - 1) {
      this._commitSeek(lines[idx + 1].start, this.state.playing, true);
    } else {
      if (this.state.playing) this._finishAtEnd();
      else this._commitSeek(this.duration, false, false);
    }
  };

  BK.Engine = Engine;
})();
