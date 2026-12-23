/* 设置抽屉交互：只负责 DOM 与表单，把变更交给 app 统一应用与持久化 */
(function () {
  "use strict";
  var BK = window.BK = window.BK || {};

  function $(id) { return document.getElementById(id); }

  function Settings(opts) {
    this.opts = opts || {};
    this.prefs = opts.prefs;
    this.dialog = $("settingsDialog");
    this.confirmDialog = $("confirmDialog");
    this.onPrefsChange = opts.onPrefsChange || function () {};
    this.onPreset = opts.onPreset || function () {};
    this.onBgImageFile = opts.onBgImageFile || function () {};
    this.onBgImageClear = opts.onBgImageClear || function () {};
    this.onReset = opts.onReset || function () {};
    this.onOpen = opts.onOpen || function () {};
    this.onClose = opts.onClose || function () {};
    this._buildThemeCards();
    this._buildSwatches();
    this._bind();
    this.sync(this.prefs);
  }

  var P = Settings.prototype;

  P._patch = function (patch, meta) {
    this.onPrefsChange(patch, meta || "ui");
  };

  P._buildThemeCards = function () {
    var box = $("themeCards");
    box.innerHTML = "";
    var self = this;
    BK.store.THEME_ORDER.forEach(function (id) {
      var th = BK.store.THEMES[id];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "theme-card";
      btn.setAttribute("data-theme", id);
      btn.setAttribute("aria-pressed", "false");
      btn.innerHTML =
        '<span class="theme-preview" style="background:linear-gradient(' + th.bgAngle + ',' + th.bgA + ',' + th.bgB + ');color:' +
        (id === "paper" ? "#3A2A1C" : "#FFFFFF") + '">' +
        '<i class="a"></i><i class="b" style="background:' + th.sung + '"></i></span>' +
        '<strong>' + th.name + '</strong><small>' + th.desc + '</small>';
      btn.addEventListener("click", function () { self.onPreset(id); });
      box.appendChild(btn);
    });
  };

  P._buildSwatches = function () {
    var self = this;
    function fill(containerId, items, make) {
      var box = $(containerId);
      box.innerHTML = "";
      items.forEach(function (item) {
        box.appendChild(make(item));
      });
    }
    function colorSwatch(name, color, onPick, key) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "swatch";
      b.style.background = color;
      b.title = name;
      b.setAttribute("aria-label", name);
      b.setAttribute("data-color", color.toUpperCase());
      if (key) b.setAttribute("data-key", key);
      b.addEventListener("click", onPick);
      return b;
    }

    fill("bgSolidPalette", BK.store.PALETTE_BG, function (item) {
      return colorSwatch(item[0], item[1], function () {
        self._patch({ bgA: item[1], bgType: "solid", preset: "custom" }, "bg");
      }, "solid");
    });

    fill("sungPalette", BK.store.PALETTE_LYRIC, function (item) {
      return colorSwatch(item[0], item[1], function () {
        self._patch({ sung: item[1], preset: "custom" }, "color");
      }, "sung");
    });

    fill("gradPresets", BK.store.GRAD_PRESETS, function (g) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "swatch";
      b.style.width = "44px";
      b.style.background = "linear-gradient(" + g.angle + "," + g.a + "," + g.b + ")";
      b.title = g.name;
      b.setAttribute("aria-label", "渐变预设：" + g.name);
      b.setAttribute("data-a", g.a.toUpperCase());
      b.setAttribute("data-b", g.b.toUpperCase());
      b.setAttribute("data-angle", g.angle);
      b.addEventListener("click", function () {
        self._patch({ bgType: "gradient", bgA: g.a, bgB: g.b, bgAngle: g.angle, preset: "custom" }, "bg");
      });
      return b;
    });
  };

  P._bind = function () {
    var self = this;
    var dlg = this.dialog;
    $("btnCloseSettings").addEventListener("click", function () { self.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) self.close(); });
    dlg.addEventListener("close", function () { self.onClose(); });

    var subBtns = $("subModeSeg").querySelectorAll("button");
    Array.prototype.forEach.call(subBtns, function (b) {
      b.addEventListener("click", function () {
        self._patch({ subMode: b.getAttribute("data-submode") }, "submode");
      });
    });

    var bgBtns = $("bgTypeSeg").querySelectorAll("button");
    Array.prototype.forEach.call(bgBtns, function (b) {
      b.addEventListener("click", function () {
        var type = b.getAttribute("data-bgtype");
        if (type === "image" && !self.prefs.hasBgImage) {
          self._patch({ bgType: "image", preset: "custom" }, "bgtype");
          if (self.opts.onNeedImage) self.opts.onNeedImage();
        } else {
          self._patch({ bgType: type, preset: "custom" }, "bgtype");
        }
      });
    });

    $("bgGradA").addEventListener("change", function (e) {
      self._patch({ bgA: e.target.value, bgType: "gradient", preset: "custom" }, "bg");
    });
    $("bgGradB").addEventListener("change", function (e) {
      self._patch({ bgB: e.target.value, bgType: "gradient", preset: "custom" }, "bg");
    });
    $("bgGradAngle").addEventListener("change", function (e) {
      self._patch({ bgAngle: e.target.value, bgType: "gradient", preset: "custom" }, "bg");
    });
    $("bgSolidColor").addEventListener("change", function (e) {
      self._patch({ bgA: e.target.value, bgType: "solid", preset: "custom" }, "bg");
    });
    $("bgDim").addEventListener("input", function (e) {
      $("bgDimVal").textContent = e.target.value + "%";
      self._patch({ dim: Number(e.target.value) }, "bg");
    });
    $("bgBlur").addEventListener("input", function (e) {
      $("bgBlurVal").textContent = e.target.value + "px";
      self._patch({ blur: Number(e.target.value) }, "bg");
    });
    $("bgImageInput").addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (file) self.onBgImageFile(file);
    });
    $("btnBgClear").addEventListener("click", function () { self.onBgImageClear(); });

    $("sungColor").addEventListener("change", function (e) {
      self._patch({ sung: e.target.value, preset: "custom" }, "color");
    });
    $("unsungAuto").addEventListener("change", function (e) {
      self._patch({ unsungAuto: e.target.checked, preset: "custom" }, "color");
    });
    $("unsungColor").addEventListener("change", function (e) {
      self._patch({ unsung: e.target.value, unsungAuto: false, preset: "custom" }, "color");
    });
    $("unsungOpacity").addEventListener("input", function (e) {
      $("unsungOpacityVal").textContent = e.target.value + "%";
      self._patch({ unsungOpacity: Number(e.target.value), preset: "custom" }, "color");
    });
    $("fontSelect").addEventListener("change", function (e) {
      self._patch({ font: e.target.value, preset: "custom" }, "font");
    });
    $("fontSize").addEventListener("input", function (e) {
      $("fontSizeVal").textContent = e.target.value + "px";
      self._patch({ fontSize: Number(e.target.value), preset: "custom" }, "font");
    });
    Array.prototype.forEach.call($("lineCountSeg").querySelectorAll("button"), function (b) {
      b.addEventListener("click", function () {
        self._patch({ lineCount: Number(b.getAttribute("data-lines")) }, "lyric");
      });
    });

    $("btnReset").addEventListener("click", function () { self.openResetConfirm(); });
    $("btnResetCancel").addEventListener("click", function () { self.confirmDialog.close(); });
    $("btnResetConfirm").addEventListener("click", function () {
      self.confirmDialog.close();
      self.onReset();
    });
    this.confirmDialog.addEventListener("click", function (e) {
      if (e.target === self.confirmDialog) self.confirmDialog.close();
    });
  };

  P.open = function () {
    if (this.dialog.open) return;
    this.onOpen();
    if (typeof this.dialog.showModal === "function") this.dialog.showModal();
    else this.dialog.setAttribute("open", "");
  };

  P.close = function () {
    if (!this.dialog.open) return;
    if (typeof this.dialog.close === "function") this.dialog.close();
    else this.dialog.removeAttribute("open");
  };

  P.openResetConfirm = function () {
    if (typeof this.confirmDialog.showModal === "function") this.confirmDialog.showModal();
    else this.confirmDialog.setAttribute("open", "");
  };

  P.sync = function (prefs) {
    this.prefs = prefs;
    var self = this;

    Array.prototype.forEach.call($("subModeSeg").querySelectorAll("button"), function (b) {
      var on = b.getAttribute("data-submode") === prefs.subMode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });

    Array.prototype.forEach.call(document.querySelectorAll(".theme-card"), function (b) {
      var on = b.getAttribute("data-theme") === prefs.preset;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });

    Array.prototype.forEach.call($("bgTypeSeg").querySelectorAll("button"), function (b) {
      var on = b.getAttribute("data-bgtype") === prefs.bgType;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    Array.prototype.forEach.call($("lineCountSeg").querySelectorAll("button"), function (b) {
      var on = Number(b.getAttribute("data-lines")) === prefs.lineCount;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $("paneGradient").hidden = prefs.bgType !== "gradient";
    $("paneSolid").hidden = prefs.bgType !== "solid";
    $("paneImage").hidden = prefs.bgType !== "image";

    $("bgGradA").value = prefs.bgA;
    $("bgGradB").value = prefs.bgB;
    $("bgGradAngle").value = prefs.bgAngle;
    $("bgSolidColor").value = prefs.bgA;
    $("bgDim").value = prefs.dim;
    $("bgDimVal").textContent = prefs.dim + "%";
    $("bgBlur").value = prefs.blur;
    $("bgBlurVal").textContent = prefs.blur + "px";
    $("btnBgClear").hidden = !prefs.hasBgImage;

    $("sungColor").value = prefs.sung;
    $("unsungAuto").checked = prefs.unsungAuto;
    $("unsungColor").disabled = prefs.unsungAuto;
    $("unsungColor").value = prefs.unsung;
    $("unsungFields").style.opacity = prefs.unsungAuto ? ".5" : "1";
    $("unsungOpacity").value = prefs.unsungOpacity;
    $("unsungOpacityVal").textContent = prefs.unsungOpacity + "%";

    $("fontSelect").value = prefs.font;
    $("fontSize").value = prefs.fontSize;
    $("fontSizeVal").textContent = prefs.fontSize + "px";

    Array.prototype.forEach.call($("bgSolidPalette").querySelectorAll(".swatch"), function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-color") === prefs.bgA.toUpperCase());
    });
    Array.prototype.forEach.call($("sungPalette").querySelectorAll(".swatch"), function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-color") === prefs.sung.toUpperCase());
    });
    Array.prototype.forEach.call($("gradPresets").querySelectorAll(".swatch"), function (b) {
      b.classList.toggle("is-active",
        b.getAttribute("data-a") === prefs.bgA.toUpperCase() &&
        b.getAttribute("data-b") === prefs.bgB.toUpperCase() &&
        b.getAttribute("data-angle") === prefs.bgAngle);
    });
  };

  BK.Settings = Settings;
})();
