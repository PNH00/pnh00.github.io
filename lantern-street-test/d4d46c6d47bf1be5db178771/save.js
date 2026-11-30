// Keeps the player's progress on the web test build.
// Unity stores PlayerPrefs in IndexedDB "/idbfs" under md5(page folder URL), so a new folder (a changed test
// password) or a cleared database would start from level 1 again. Before the game starts, LanternSave.prepare()
// carries the newest Lantern Street save of this site over to the current folder, or restores the copy kept in
// localStorage. While the game runs, LanternSave.watch() keeps that copy up to date.
// Nothing here can stop the game from starting: every step fails quietly.
window.LanternSave = (function () {
  "use strict";
  var DB = "/idbfs", STORE = "FILE_DATA", VERSION = 21, COPY = "lantern_street_save_v1", MARK = "pdl_";

  function md5(str) {
    var bytes = Array.from(new TextEncoder().encode(str)), len = bytes.length, i, k = [], r = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
    for (i = 0; i < 64; i++) k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (i = 0; i < 4; i++) bytes.push((len * 8 >>> (8 * i)) & 255);
    bytes.push(0, 0, 0, 0);
    var h = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
    for (var o = 0; o < bytes.length; o += 64) {
      var w = [], a = h[0], b = h[1], c = h[2], d = h[3], f, g, t;
      for (i = 0; i < 16; i++) w[i] = bytes[o + 4 * i] | bytes[o + 4 * i + 1] << 8 | bytes[o + 4 * i + 2] << 16 | bytes[o + 4 * i + 3] << 24;
      for (i = 0; i < 64; i++) {
        if (i < 16) { f = b & c | ~b & d; g = i; }
        else if (i < 32) { f = d & b | ~d & c; g = (5 * i + 1) % 16; }
        else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
        else { f = c ^ (b | ~d); g = 7 * i % 16; }
        t = d; d = c; c = b;
        var x = (a + f | 0) + (k[i] + w[g] | 0) | 0, s = r[(i >> 4) * 4 + i % 4];
        b = b + (x << s | x >>> (32 - s)) | 0;
        a = t;
      }
      h[0] = h[0] + a | 0; h[1] = h[1] + b | 0; h[2] = h[2] + c | 0; h[3] = h[3] + d | 0;
    }
    return h.map(function (v) {
      var s = "";
      for (var j = 0; j < 4; j++) s += ("0" + ((v >>> (8 * j)) & 255).toString(16)).slice(-2);
      return s;
    }).join("");
  }

  function folderUrl() { return location.href.split(/[?#]/)[0].replace(/\/[^\/]*$/, ""); }
  function dir() { return DB + "/" + md5(folderUrl()); }
  function file() { return dir() + "/PlayerPrefs"; }

  function open() {
    return new Promise(function (ok, fail) {
      var q = indexedDB.open(DB, VERSION);
      q.onupgradeneeded = function () { // same layout as Unity (Emscripten IDBFS) creates
        var st = q.result.objectStoreNames.contains(STORE) ? q.transaction.objectStore(STORE) : q.result.createObjectStore(STORE);
        if (!st.indexNames.contains("timestamp")) st.createIndex("timestamp", "timestamp", { unique: false });
      };
      q.onsuccess = function () { ok(q.result); };
      q.onerror = q.onblocked = function () { fail(q.error); };
    });
  }

  function saves(db) { // every Lantern Street save of this site, newest first
    return new Promise(function (ok, fail) {
      var out = [], q = db.transaction(STORE).objectStore(STORE).openCursor();
      q.onerror = function () { fail(q.error); };
      q.onsuccess = function () {
        var c = q.result;
        if (!c) { out.sort(function (a, b) { return b.time - a.time; }); ok(out); return; }
        if (/\/PlayerPrefs$/.test(c.key) && c.value && c.value.contents && isOurs(c.value.contents))
          out.push({ key: c.key, time: +c.value.timestamp, bytes: c.value.contents });
        c.continue();
      };
    });
  }

  function isOurs(bytes) { return new TextDecoder("latin1").decode(bytes).indexOf(MARK) >= 0; }

  function put(db, bytes) {
    return new Promise(function (ok, fail) {
      var t = db.transaction(STORE, "readwrite"), st = t.objectStore(STORE), now = new Date();
      st.put({ timestamp: now, mode: 16877 }, dir());
      st.put({ timestamp: now, mode: 33206, contents: bytes }, file());
      t.oncomplete = function () { ok(); };
      t.onerror = t.onabort = function () { fail(t.error); };
    });
  }

  function readCopy() {
    try {
      var s = localStorage.getItem(COPY);
      if (!s) return null;
      var bytes = Uint8Array.from(atob(s), function (ch) { return ch.charCodeAt(0); });
      return isOurs(bytes) ? bytes : null;
    } catch (e) { return null; }
  }

  async function mirror() {
    try {
      var db = await open(), list = await saves(db), own = list.find(function (x) { return x.key === file(); });
      db.close();
      if (!own) return;
      var s = "";
      own.bytes.forEach(function (b) { s += String.fromCharCode(b); });
      s = btoa(s);
      if (localStorage.getItem(COPY) !== s) localStorage.setItem(COPY, s);
    } catch (e) { }
  }

  async function restore() {
    var db = await open();
    try {
      var list = await saves(db);
      if (list.some(function (x) { return x.key === file(); })) return "own";
      var bytes = list.length ? list[0].bytes : readCopy();
      if (!bytes) return "new";
      await put(db, bytes);
      return list.length ? "moved" : "copy";
    } finally { db.close(); }
  }

  return {
    prepare: function () {
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { }); } catch (e) { }
      var slow = new Promise(function (ok) { setTimeout(function () { ok("timeout"); }, 4000); });
      return Promise.race([restore().catch(function () { return "unavailable"; }), slow]).then(function (how) { window.LanternSave.state = how; });
    },
    watch: function () {
      setInterval(mirror, 10000);
      document.addEventListener("visibilitychange", function () { if (document.hidden) mirror(); });
      window.addEventListener("pagehide", mirror);
    },
    mirror: mirror, md5: md5, file: file
  };
})();
