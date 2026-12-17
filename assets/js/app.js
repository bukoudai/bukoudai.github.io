/* 页面整合：偏好应用、传输控件、手势气泡、进度条、快捷键、全屏演出模式 */
(function () {
  "use strict";
  var BK = window.BK = window.BK || {};
  if (!BK.Engine || !BK.LyricsView || !BK.store) return;

  function $(id) { return document.getElementById(id); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function fmtTime(sec) {
    sec = clamp(sec || 0, 0, BK_TIMELINE.duration);
    var total = Math.floor(sec + 0.0001);
    var m = Math.floor(total / 60), s = total % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  var app = $("app");
  var timeline = BK_TIMELINE;
  var progressEl = $("progress");
  var progressTip = $("progressTip");
  var bubble = $("dragBubble");
  var bubbleTime = $("dragTime");
  var bubbleDelta = $("dragDelta");
  var loadingMask = $("loadingMask");
  var errorBanner = $("errorBanner");
  var toastEl = $("toast");
  var toastTimer = 0;

  var prefs = BK.store.loadPrefs();
  var bgDataUrl = null;
  var saveWarned = false;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("is-on"); }, 2200);
  }

  /* ---------- 引擎与视图 ---------- */
  var engine = new BK.Engine({
    audioVocal: $("audioVocal"),
    audioAccompaniment: $("audioAccompaniment"),
    timeline: timeline,
    mode: prefs.mode,
    subMode: prefs.subMode,
    loop: prefs.loop,
    volume: prefs.volume,
    muted: prefs.muted
  });

  var view = new BK.LyricsView({
    window: $("lyricsWindow"),
    timeline: timeline,
    lineCount: prefs.lineCount,
    stateEl: $("stageState"),
    countEl: $("stageCount"),
    getTime: function () { return engine.getTime(performance.now()); },
    onRowClick: function (action) {
      if (action.type === "line") {
        var ln = timeline.lines[action.index];
        if (!ln) return;
        engine.jumpTo(ln.start, true);
      } else if (action.type === "intro") {
        engine.jumpTo(0, true);
      } else if (action.type === "replay") {
        engine.replay();
      }
    },
    onDragBegin: function () {
      engine.previewBegin();
      bubble.hidden = false;
      bubbleTime.textContent = fmtTime(engine.getTime());
      bubbleDelta.textContent = "0.0s";
    },
    onDragPreview: function (t, delta) {
      engine.previewTo(t);
      bubbleTime.textContent = fmtTime(t);
      bubbleDelta.textContent = (delta >= 0 ? "+" : "") + delta.toFixed(1) + "s";
    },
    onDragEnd: function () {
      engine.previewEnd();
      bubble.hidden = true;
    },
    onDragCancel: function () {
      engine.previewCancel();
      bubble.hidden = true;
    }
  });

  /* ---------- 偏好 ---------- */
  function savePrefs() {
    if (!BK.store.savePrefs(prefs) && !saveWarned) {
      saveWarned = true;
      toast("浏览器禁止了本地存储，本次设置无法在刷新后保留");
    }
  }

  function applyVisuals() {
    var unsung = prefs.unsungAuto ? BK.store.autoUnsungColor(prefs) : prefs.unsung;
    var uiFg = BK.store.autoUnsungColor(prefs);
    app.style.setProperty("--sung", prefs.sung);
    app.style.setProperty("--unsung-color", unsung);
    app.style.setProperty("--unsung-opacity", (prefs.unsungOpacity / 100).toFixed(2));
    app.style.setProperty("--lyric-size", prefs.fontSize + "px");
    app.style.setProperty("--fg-color", uiFg);
    app.style.fontFamily = BK.store.FONT_STACKS[prefs.font] || BK.store.FONT_STACKS.hei;
    app.setAttribute("data-preset", prefs.preset);
    app.setAttribute("data-mode", prefs.mode);

    var bgEl = $("bgImage");
    if (prefs.bgType === "image" && bgDataUrl) {
      bgEl.style.background = "#0B1020";
      bgEl.style.backgroundImage = 'url("' + bgDataUrl + '")';
      bgEl.style.backgroundSize = "cover";
      bgEl.style.backgroundPosition = "center";
      bgEl.style.backgroundRepeat = "no-repeat";
    } else if (prefs.bgType === "solid") {
      bgEl.style.backgroundImage = "none";
      bgEl.style.background = prefs.bgA;
    } else {
      bgEl.style.backgroundImage = "none";
      bgEl.style.background = "linear-gradient(" + prefs.bgAngle + ", " + prefs.bgA + ", " + prefs.bgB + ")";
    }
    bgEl.style.filter = (prefs.bgType === "image" && prefs.blur > 0) ? "blur(" + prefs.blur + "px)" : "none";
    $("bgScrim").style.opacity = prefs.bgType === "image" ? String(prefs.dim / 100) : "0";

    var light = uiFg === "#1B1710";
    app.classList.toggle("is-light", light);
    var artOpacity = light ? 0.16 : (prefs.bgType === "image" ? 0.3 : 0.5);
    app.style.setProperty("--art-opacity", String(artOpacity));
  }

  function syncModeUI() {
    Array.prototype.forEach.call(document.querySelectorAll(".mode-btn"), function (b) {
      var on = b.getAttribute("data-mode") === prefs.mode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function syncVolumeUI() {
    var slider = $("volumeSlider");
    slider.value = prefs.volume;
    $("volumeValue").textContent = Math.round(prefs.volume) + "%";
    var muteBtn = $("btnMute");
    muteBtn.setAttribute("aria-pressed", prefs.muted ? "true" : "false");
    muteBtn.setAttribute("aria-label", prefs.muted ? "取消静音" : "静音");
    muteBtn.title = prefs.muted ? "取消静音" : "静音";
  }

  function syncLoopUI() {
    var btn = $("btnLoop");
    btn.setAttribute("aria-pressed", prefs.loop ? "true" : "false");
    btn.title = prefs.loop ? "单曲循环：开" : "单曲循环：关";
  }

  function syncSettingsUI() {
    if (settings) settings.sync(prefs);
  }

  function applyPrefs(patch, meta) {
    var next = Object.assign({}, prefs, patch || {});
    if (next.volume > 0 && next.muted && ("volume" in (patch || {}))) next.muted = false;
    prefs = BK.store.sanitize(next);

    if ("mode" in (patch || {})) engine.setMode(prefs.mode);
    if ("subMode" in (patch || {})) engine.setSubMode(prefs.subMode);
    if ("loop" in (patch || {})) engine.setLoop(prefs.loop);
    if ("volume" in (patch || {})) engine.setVolume(prefs.volume);
    if ("muted" in (patch || {})) engine.setMuted(prefs.muted);
    if ("lineCount" in (patch || {})) view.setLineCount(prefs.lineCount);

    applyVisuals();
    syncModeUI();
    syncVolumeUI();
    syncLoopUI();
    syncSettingsUI();
    savePrefs();
  }

  function applyPreset(id) {
    var th = BK.store.THEMES[id];
    if (!th) return;
    var patch = {
      preset: id,
      bgType: th.bgType, bgA: th.bgA, bgB: th.bgB, bgAngle: th.bgAngle,
      sung: th.sung, unsungAuto: th.unsungAuto, unsung: th.unsung, unsungOpacity: th.unsungOpacity,
      font: th.font, fontSize: th.fontSize
    };
    if (th.bgType === "image" && !bgDataUrl) patch.bgType = "gradient";
    applyPrefs(patch, "preset");
  }

  var settings = new BK.Settings({
    prefs: prefs,
    onPrefsChange: function (patch) { applyPrefs(patch, "settings"); },
    onPreset: applyPreset,
    onNeedImage: function () { toast("请选择一个本地图片文件"); },
    onBgImageFile: handleImageFile,
    onBgImageClear: clearBgImage,
    onReset: resetAll,
    onOpen: function () { memoryFocus = document.activeElement; },
    onClose: function () { restoreFocus(); }
  });

  var memoryFocus = null;
  function restoreFocus() {
    if (memoryFocus && typeof memoryFocus.focus === "function") {
      try { memoryFocus.focus(); } catch (e) {}
    }
    memoryFocus = null;
  }

  function resetAll() {
    prefs = BK.store.sanitize(null);
    bgDataUrl = null;
    BK.store.clearPrefs();
    BK.store.idbDel(BK.store.bgKey).catch(function () {});
    engine.setMode(prefs.mode);
    engine.setSubMode(prefs.subMode);
    engine.setLoop(prefs.loop);
    engine.setVolume(prefs.volume);
    engine.setMuted(prefs.muted);
    view.setLineCount(prefs.lineCount);
    applyVisuals();
    syncModeUI();
    syncVolumeUI();
    syncLoopUI();
    syncSettingsUI();
    savePrefs();
    toast("已恢复默认设置");
  }

  /* ---------- 背景图片 ---------- */
  function handleImageFile(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      toast("仅支持 jpg / png / webp 图片");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast("图片大小不能超过 10 MB");
      return;
    }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      var maxSide = 2560;
      var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      var scale = Math.min(1, maxSide / Math.max(w, h));
      var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
      var canvas = document.createElement("canvas");
      canvas.width = cw; canvas.height = ch;
      var c2d = canvas.getContext("2d");
      c2d.fillStyle = "#0B1020";
      c2d.fillRect(0, 0, cw, ch);
      c2d.drawImage(img, 0, 0, cw, ch);
      var dataUrl;
      try { dataUrl = canvas.toDataURL("image/jpeg", 0.85); }
      catch (e) { URL.revokeObjectURL(url); toast("图片处理失败，请换一张试试"); return; }
      URL.revokeObjectURL(url);
      bgDataUrl = dataUrl;
      BK.store.idbSet(BK.store.bgKey, dataUrl).then(function () {
        toast("背景图片已保存到本机");
      }).catch(function () {
        toast("图片较大，浏览器未能持久保存；本次仍会显示");
      });
      applyPrefs({ bgType: "image", hasBgImage: true, preset: "custom" }, "bg");
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      toast("图片读取失败，请换一张试试");
    };
    img.src = url;
  }

  function clearBgImage() {
    bgDataUrl = null;
    BK.store.idbDel(BK.store.bgKey).catch(function () {});
    var patch = { hasBgImage: false };
    if (prefs.bgType === "image") patch.bgType = "gradient";
    applyPrefs(patch, "bg");
    toast("已移除本地背景图");
  }

  function loadStoredBg() {
    if (!prefs.hasBgImage) return;
    BK.store.idbGet(BK.store.bgKey).then(function (dataUrl) {
      if (dataUrl) {
        bgDataUrl = dataUrl;
        applyVisuals();
      } else {
        prefs = BK.store.sanitize(Object.assign({}, prefs, { hasBgImage: false, bgType: prefs.bgType === "image" ? "gradient" : prefs.bgType }));
        savePrefs();
        applyVisuals();
        syncSettingsUI();
      }
    }).catch(function () {
      prefs = BK.store.sanitize(Object.assign({}, prefs, { hasBgImage: false, bgType: prefs.bgType === "image" ? "gradient" : prefs.bgType }));
      savePrefs();
      applyVisuals();
      syncSettingsUI();
    });
  }

  /* ---------- 顶部与底栏按钮 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll(".mode-btn"), function (b) {
    b.addEventListener("click", function () { applyPrefs({ mode: b.getAttribute("data-mode") }, "mode"); });
  });

  $("btnSettings").addEventListener("click", function () { settings.open(); });
  $("btnPrev").addEventListener("click", function () { engine.prevLine(); });
  $("btnNext").addEventListener("click", function () { engine.nextLine(); });
  $("btnPlay").addEventListener("click", function () { engine.toggle(); });
  $("btnLoop").addEventListener("click", function () { applyPrefs({ loop: !prefs.loop }, "loop"); });
  $("btnMute").addEventListener("click", function () { applyPrefs({ muted: !prefs.muted }, "mute"); });
  $("volumeSlider").addEventListener("input", function (e) {
    applyPrefs({ volume: Number(e.target.value), muted: false }, "volume");
  });
  $("btnRetry").addEventListener("click", function () {
    loadingMask.classList.remove("is-done");
    $("loadPct").textContent = "0%";
    engine.retry();
  });

  /* ---------- 进度条 ---------- */
  var progDrag = null;
  function ratioFromEvent(e) {
    var r = progressEl.getBoundingClientRect();
    return clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
  }
  progressEl.addEventListener("pointerdown", function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (progDrag) return;
    progDrag = { id: e.pointerId };
    try { progressEl.setPointerCapture(e.pointerId); } catch (err) {}
    progressEl.classList.add("is-dragging");
    engine.previewBegin();
    var t = ratioFromEvent(e) * timeline.duration;
    engine.previewTo(t);
    progressEl.style.setProperty("--p", String(ratioFromEvent(e)));
    progressTip.textContent = fmtTime(t);
  });
  progressEl.addEventListener("pointermove", function (e) {
    var r = progressEl.getBoundingClientRect();
    var ratio = ratioFromEvent(e);
    if (progDrag && e.pointerId === progDrag.id) {
      var t = ratio * timeline.duration;
      engine.previewTo(t);
      progressEl.style.setProperty("--p", String(ratio));
      progressTip.textContent = fmtTime(t);
    } else {
      progressEl.style.setProperty("--hover", String(ratio));
      progressTip.textContent = fmtTime(ratio * timeline.duration);
    }
  });
  function endProgDrag(e, cancelled) {
    if (!progDrag || e.pointerId !== progDrag.id) return;
    progDrag = null;
    progressEl.classList.remove("is-dragging");
    try { progressEl.releasePointerCapture(e.pointerId); } catch (err) {}
    if (cancelled) engine.previewCancel();
    else engine.previewEnd();
  }
  progressEl.addEventListener("pointerup", function (e) { endProgDrag(e, false); });
  progressEl.addEventListener("pointercancel", function (e) { endProgDrag(e, true); });
  progressEl.addEventListener("pointerleave", function () {
    if (!progDrag) progressEl.style.removeProperty("--hover");
  });
  progressEl.addEventListener("keydown", function (e) {
    var t = engine.getTime(performance.now());
    var step = 5;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); e.stopPropagation(); engine.jumpTo(clamp(t - step, 0, timeline.duration), engine.state.playing); }
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); engine.jumpTo(clamp(t + step, 0, timeline.duration), engine.state.playing); }
    else if (e.key === "PageDown") { e.preventDefault(); e.stopPropagation(); engine.jumpTo(clamp(t - 10, 0, timeline.duration), engine.state.playing); }
    else if (e.key === "PageUp") { e.preventDefault(); e.stopPropagation(); engine.jumpTo(clamp(t + 10, 0, timeline.duration), engine.state.playing); }
    else if (e.key === "Home") { e.preventDefault(); e.stopPropagation(); engine.jumpTo(0, engine.state.playing); }
    else if (e.key === "End") { e.preventDefault(); e.stopPropagation(); engine.jumpTo(timeline.duration, false); }
  });

  /* ---------- 快捷键弹层 ---------- */
  var shortcutsDialog = $("shortcutsDialog");
  function openShortcuts() {
    if (shortcutsDialog.open) return;
    memoryFocus = document.activeElement;
    if (typeof shortcutsDialog.showModal === "function") shortcutsDialog.showModal();
    else shortcutsDialog.setAttribute("open", "");
  }
  $("btnHelp").addEventListener("click", openShortcuts);
  $("btnCloseShortcuts").addEventListener("click", function () {
    if (typeof shortcutsDialog.close === "function") shortcutsDialog.close();
    else shortcutsDialog.removeAttribute("open");
  });
  shortcutsDialog.addEventListener("click", function (e) {
    if (e.target === shortcutsDialog) {
      if (typeof shortcutsDialog.close === "function") shortcutsDialog.close();
      else shortcutsDialog.removeAttribute("open");
    }
  });
  shortcutsDialog.addEventListener("close", function () { restoreFocus(); });

  /* ---------- 演出模式 / 全屏 ---------- */
  var perf = { active: false, native: false, timer: 0 };

  function perfShowUI() {
    if (!perf.active) return;
    app.classList.add("show-ui");
    clearTimeout(perf.timer);
    perf.timer = setTimeout(function () {
      if (perf.active) app.classList.remove("show-ui");
    }, 2600);
  }

  function enterPerformance() {
    if (perf.active) return;
    perf.active = true;
    app.classList.add("is-performance");
    $("btnFullscreen").setAttribute("aria-label", "退出演出模式");
    $("btnFullscreen").title = "退出演出模式 (F / Esc)";
    var el = document.documentElement;
    var req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) {
      try {
        var p = req.call(el);
        perf.native = true;
        if (p && typeof p.then === "function") {
          p.then(function () {}, function () { perf.native = false; });
        }
      } catch (e) { perf.native = false; }
    } else {
      perf.native = false;
    }
    perfShowUI();
  }

  function exitPerformance(skipNative) {
    if (!perf.active && !perf.native) return;
    perf.active = false;
    clearTimeout(perf.timer);
    app.classList.remove("is-performance", "show-ui");
    $("btnFullscreen").setAttribute("aria-label", "进入演出模式");
    $("btnFullscreen").title = "演出模式 (F)";
    if (!skipNative) {
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          var p = document.exitFullscreen();
          if (p && p.catch) p.catch(function () {});
        } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      } catch (e) {}
    }
    perf.native = false;
  }

  function togglePerformance() {
    if (perf.active) exitPerformance(); else enterPerformance();
  }

  $("btnFullscreen").addEventListener("click", togglePerformance);
  $("btnPerfExit").addEventListener("click", function () { exitPerformance(); });
  document.addEventListener("fullscreenchange", function () {
    var fs = document.fullscreenElement || document.webkitFullscreenElement;
    if (!fs && perf.active) exitPerformance(true);
  });
  app.addEventListener("pointermove", function () { perfShowUI(); });
  window.addEventListener("mousemove", function () { perfShowUI(); });
  window.addEventListener("touchstart", function () { perfShowUI(); }, { passive: true });

  /* ---------- 键盘 ---------- */
  document.addEventListener("keydown", function (e) {
    var t = e.target || {};
    var tag = String(t.tagName || "").toLowerCase();
    var editing = tag === "input" || tag === "select" || tag === "textarea" || t.isContentEditable;
    if (document.querySelector("dialog[open]")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (editing) return;
    var key = e.key;
    if (key === " " || key === "Spacebar") {
      if (tag === "button" || tag === "a") return;
      e.preventDefault();
      engine.toggle();
    } else if (key === "ArrowLeft") {
      e.preventDefault();
      engine.prevLine();
    } else if (key === "ArrowRight") {
      e.preventDefault();
      engine.nextLine();
    } else if (key === "1") {
      applyPrefs({ mode: "vocal" }, "mode");
    } else if (key === "2") {
      applyPrefs({ mode: "accompaniment" }, "mode");
    } else if (key === "3") {
      applyPrefs({ mode: "acapella" }, "mode");
    } else if (key === "s" || key === "S") {
      e.preventDefault();
      settings.open();
    } else if (key === "f" || key === "F") {
      e.preventDefault();
      togglePerformance();
    } else if (key === "?") {
      openShortcuts();
    } else if (key === "Escape") {
      if (perf.active) exitPerformance();
    }
    if (perf.active && key !== "Escape") perfShowUI();
  });

  /* ---------- 引擎事件与逐帧刷新 ---------- */
  var lastPct = -1;
  engine.subscribe(function (type, payload) {
    if (type === "loading") {
      var pct = Math.round(payload);
      $("loadPct").textContent = pct + "%";
      if (pct !== lastPct) lastPct = pct;
      if (payload < 100) loadingMask.classList.remove("is-done");
    } else if (type === "ready") {
      loadingMask.classList.add("is-done");
      errorBanner.hidden = true;
    } else if (type === "error") {
      errorBanner.hidden = !payload;
      if (payload) {
        loadingMask.classList.add("is-done");
        toast("音频加载失败，可点击重试");
      }
    } else if (type === "ended") {
      syncPlayButton();
    } else if (type === "play" || type === "pause") {
      syncPlayButton();
    }
  });

  function syncPlayButton() {
    var btn = $("btnPlay");
    var state = engine.state.playing && !engine.state.previewing ? "playing" : (engine.state.ended ? "ended" : "paused");
    if (btn.getAttribute("data-state") !== state) btn.setAttribute("data-state", state);
    var label = state === "playing" ? "暂停" : (state === "ended" ? "重播" : "播放");
    if (btn.getAttribute("aria-label") !== label) btn.setAttribute("aria-label", label);
  }

  function updateTransport(t, ended) {
    var dur = timeline.duration;
    var ratio = clamp(t / dur, 0, 1);
    if (!progDrag) progressEl.style.setProperty("--p", ratio.toFixed(4));
    progressEl.setAttribute("aria-valuenow", (Math.round(t * 10) / 10).toString());
    progressEl.setAttribute("aria-valuetext", fmtTime(t));
    var cur = fmtTime(t);
    if ($("timeCur").textContent !== cur) $("timeCur").textContent = cur;
    var durText = fmtTime(dur);
    if ($("timeDur").textContent !== durText) $("timeDur").textContent = durText;

    var a = $("audioVocal");
    try {
      if (a && a.buffered && a.buffered.length && isFinite(a.duration) && a.duration > 0) {
        var end = a.buffered.end(a.buffered.length - 1);
        $("progressBuffer").style.width = clamp(end / dur, 0, 1) * 100 + "%";
      }
    } catch (e) {}

    syncPlayButton();
  }

  function frame(now) {
    var t = engine.update(now);
    var ended = engine.state.ended && !engine.state.previewing;
    view.update(t, ended);
    updateTransport(t, ended);
    requestAnimationFrame(frame);
  }

  /* ---------- 初始化 ---------- */
  $("timeDur").textContent = fmtTime(timeline.duration);
  progressEl.setAttribute("aria-valuemax", String(timeline.duration));
  applyVisuals();
  syncModeUI();
  syncVolumeUI();
  syncLoopUI();
  loadStoredBg();
  if (engine.status === "ready") loadingMask.classList.add("is-done");
  if (engine.failed) errorBanner.hidden = false;
  requestAnimationFrame(frame);

  window.BK_APP = { engine: engine, view: view, getPrefs: function () { return prefs; } };
})();
