/* 偏好存储：localStorage + IndexedDB（背景图） */
(function () {
  "use strict";
  var BK = window.BK = window.BK || {};

  var LS_KEY = "bk-flag-player-prefs-v1";
  var IDB_NAME = "bk-flag-player";
  var IDB_STORE = "kv";
  var BG_KEY = "bgImage";

  var THEMES = {
    flag: {
      name: "旗金 · 夜航", desc: "深蓝渐变 / 星辉金",
      bgType: "gradient", bgA: "#0B1020", bgB: "#1B2440", bgAngle: "180deg",
      sung: "#F5C451", unsungAuto: true, unsung: "#FFFFFF", unsungOpacity: 35,
      font: "hei", fontSize: 44
    },
    crimson: {
      name: "丹霞 · 赤金", desc: "赤红渐变 / 鎏金",
      bgType: "gradient", bgA: "#200509", bgB: "#5A1218", bgAngle: "135deg",
      sung: "#FFD27A", unsungAuto: true, unsung: "#FFF8EE", unsungOpacity: 38,
      font: "hei", fontSize: 44
    },
    ink: {
      name: "墨韵 · 流金", desc: "墨黑渐变 / 古金",
      bgType: "gradient", bgA: "#07080C", bgB: "#19181C", bgAngle: "180deg",
      sung: "#E9C977", unsungAuto: true, unsung: "#F6F2E8", unsungOpacity: 34,
      font: "song", fontSize: 46
    },
    paper: {
      name: "宣纸 · 朱墨", desc: "宣纸米白 / 朱砂红",
      bgType: "gradient", bgA: "#F6EFE2", bgB: "#E8DBC4", bgAngle: "135deg",
      sung: "#B42318", unsungAuto: true, unsung: "#221C16", unsungOpacity: 36,
      font: "song", fontSize: 46
    }
  };

  var THEME_ORDER = ["flag", "crimson", "ink", "paper"];

  var PALETTE_BG = [
    ["深蓝", "#0B1020"], ["墨黑", "#0A0A0C"], ["藏青", "#10243E"], ["深红", "#4A0D12"],
    ["暗金", "#3B2A12"], ["墨绿", "#0E2A22"], ["紫", "#241433"], ["米白", "#F3EBDD"],
    ["浅灰", "#E9ECF2"], ["淡粉", "#F7E3E4"], ["浅金", "#F6E7C6"], ["纯白", "#FFFFFF"]
  ];

  var PALETTE_LYRIC = [
    ["星辉金", "#F5C451"], ["暖白", "#FFF7E6"], ["中国红", "#E5484D"], ["朱砂", "#D94F3D"],
    ["松石", "#4FD1C5"], ["天青", "#7DD3FC"], ["靛蓝", "#6C8CFF"], ["暮紫", "#C4A1FF"],
    ["桃粉", "#FF9BB3"], ["暖橙", "#FF9F5A"], ["墨黑", "#141821"], ["米白", "#F3EBDD"]
  ];

  var GRAD_PRESETS = [
    { name: "夜航", a: "#0B1020", b: "#1B2440", angle: "180deg" },
    { name: "赤金流霞", a: "#3A0A10", b: "#0B1020", angle: "135deg" },
    { name: "墨绿松风", a: "#0E2A22", b: "#0A1418", angle: "180deg" },
    { name: "紫气东来", a: "#241433", b: "#0B1020", angle: "135deg" }
  ];

  var FONT_STACKS = {
    hei: 'var(--font-sans)',
    song: 'var(--font-song)',
    kai: 'var(--font-kai)',
    fang: 'var(--font-fang)',
    round: 'var(--font-round)'
  };

  var FONT_NAMES = { hei: "黑体", song: "宋体", kai: "楷体", fang: "仿宋", round: "圆体" };

  var LINE_COUNTS = [3, 5, 7, 9];

  var DEFAULTS = {
    preset: "flag",
    mode: "vocal", subMode: "mute", loop: false, volume: 100, muted: false,
    bgType: "gradient", bgA: "#0B1020", bgB: "#1B2440", bgAngle: "180deg",
    dim: 35, blur: 0,
    sung: "#F5C451", unsungAuto: true, unsung: "#FFFFFF", unsungOpacity: 35,
    font: "hei", fontSize: 44,
    lineCount: 7,
    hasBgImage: false
  };

  function clampNum(v, min, max, fallback) {
    v = Number(v);
    if (!isFinite(v)) return fallback;
    return Math.max(min, Math.min(max, v));
  }

  function hexColor(v, fallback) {
    return /^#[0-9a-fA-F]{6}$/.test(String(v)) ? String(v) : fallback;
  }

  function pickEnum(v, list, fallback) {
    return list.indexOf(v) >= 0 ? v : fallback;
  }

  function sanitize(raw) {
    raw = raw && typeof raw === "object" ? raw : {};
    var d = DEFAULTS;
    return {
      preset: pickEnum(raw.preset, THEME_ORDER.concat(["custom"]), d.preset),
      mode: pickEnum(raw.mode, ["vocal", "accompaniment", "acapella"], d.mode),
      subMode: pickEnum(raw.subMode, ["mute", "light", "beat"], d.subMode),
      loop: typeof raw.loop === "boolean" ? raw.loop : d.loop,
      volume: clampNum(raw.volume, 0, 100, d.volume),
      muted: typeof raw.muted === "boolean" ? raw.muted : d.muted,
      bgType: pickEnum(raw.bgType, ["gradient", "solid", "image"], d.bgType),
      bgA: hexColor(raw.bgA, d.bgA),
      bgB: hexColor(raw.bgB, d.bgB),
      bgAngle: pickEnum(raw.bgAngle, ["180deg", "90deg", "135deg"], d.bgAngle),
      dim: clampNum(raw.dim, 0, 80, d.dim),
      blur: clampNum(raw.blur, 0, 10, d.blur),
      sung: hexColor(raw.sung, d.sung),
      unsungAuto: typeof raw.unsungAuto === "boolean" ? raw.unsungAuto : d.unsungAuto,
      unsung: hexColor(raw.unsung, d.unsung),
      unsungOpacity: clampNum(raw.unsungOpacity, 10, 90, d.unsungOpacity),
      font: pickEnum(raw.font, Object.keys(FONT_STACKS), d.font),
      fontSize: clampNum(raw.fontSize, 28, 80, d.fontSize),
      lineCount: pickEnum(Number(raw.lineCount), LINE_COUNTS, d.lineCount),
      hasBgImage: !!raw.hasBgImage
    };
  }

  function loadPrefs() {
    try {
      var raw = JSON.parse(window.localStorage.getItem(LS_KEY) || "null");
      return sanitize(raw);
    } catch (e) {
      return sanitize(null);
    }
  }

  function savePrefs(prefs) {
    try {
      window.localStorage.setItem(LS_KEY, JSON.stringify(prefs));
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearPrefs() {
    try { window.localStorage.removeItem(LS_KEY); } catch (e) {}
  }

  function hexToRgb(hex) {
    var h = hex.replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function luminance(rgb) {
    var out = rgb.map(function (v) {
      v = v / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * out[0] + 0.7152 * out[1] + 0.0722 * out[2];
  }

  function autoUnsungColor(prefs) {
    if (prefs.bgType === "solid") {
      return luminance(hexToRgb(prefs.bgA)) > 0.42 ? "#1B1710" : "#FFFFFF";
    }
    if (prefs.bgType === "gradient") {
      var a = hexToRgb(prefs.bgA), b = hexToRgb(prefs.bgB);
      var avg = [0, 1, 2].map(function (i) { return (a[i] + b[i]) / 2; });
      return luminance(avg) > 0.42 ? "#1B1710" : "#FFFFFF";
    }
    return "#FFFFFF";
  }

  /* ---------- IndexedDB（仅存背景图 DataURL） ---------- */
  var dbPromise = null;
  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!("indexedDB" in window)) { reject(new Error("IndexedDB unavailable")); return; }
      var req;
      try { req = window.indexedDB.open(IDB_NAME, 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("IndexedDB open failed")); };
    });
    dbPromise.catch(function () { dbPromise = null; });
    return dbPromise;
  }

  function idbGet(key) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, "readonly");
        var req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function idbSet(key, value) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(value, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error("IndexedDB write failed")); };
        tx.onabort = function () { reject(tx.error || new Error("IndexedDB write aborted")); };
      });
    });
  }

  function idbDel(key) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).delete(key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  BK.store = {
    DEFAULTS: DEFAULTS,
    THEMES: THEMES,
    THEME_ORDER: THEME_ORDER,
    PALETTE_BG: PALETTE_BG,
    PALETTE_LYRIC: PALETTE_LYRIC,
    GRAD_PRESETS: GRAD_PRESETS,
    FONT_STACKS: FONT_STACKS,
    FONT_NAMES: FONT_NAMES,
    LINE_COUNTS: LINE_COUNTS,
    sanitize: sanitize,
    loadPrefs: loadPrefs,
    savePrefs: savePrefs,
    clearPrefs: clearPrefs,
    autoUnsungColor: autoUnsungColor,
    bgKey: BG_KEY,
    idbGet: idbGet,
    idbSet: idbSet,
    idbDel: idbDel
  };
})();
