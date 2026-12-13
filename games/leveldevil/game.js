/* Level Devil — troll platformer engine.
 * ES5, offline, canvas-only art, KaiOS keypad + touch.
 * 16 doors x 5 levels, instant retries, map, missions and coins. */
(function () {
  'use strict';

  var $ = Kai.$;
  var USER = Kai.userName();
  var KEY = 'leveldevil_' + USER;
  var MUTE_KEY = 'leveldevil_muted';
  var W = 360, H = 480, GROUND = 432, PW = 18, PH = 24, DW = 28, DH = 40;
  var MOVE = 162, ACC = 1350, FRICTION = 1550, GRAV = 2050, JUMP = 635;
  var MAXFALL = 780, COYOTE = 0.085, BUFFER = 0.11, SKIP_AFTER = 12;
  var LD = window.LDLevels;
  var PAL = LD.PAL;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function aabb(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  function overlap(x, y, w, h, b) {
    return x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y;
  }

  /* ---------------- pixel font ---------------- */
  var FONT = {
    ' ': '00000 00000 00000 00000 00000 00000 00000',
    'A': '01110 10001 10001 11111 10001 10001 10001',
    'B': '11110 10001 10001 11110 10001 10001 11110',
    'C': '01110 10001 10000 10000 10000 10001 01110',
    'D': '11110 10001 10001 10001 10001 10001 11110',
    'E': '11111 10000 10000 11110 10000 10000 11111',
    'F': '11111 10000 10000 11110 10000 10000 10000',
    'G': '01110 10001 10000 10111 10001 10001 01111',
    'H': '10001 10001 10001 11111 10001 10001 10001',
    'I': '11111 00100 00100 00100 00100 00100 11111',
    'J': '00111 00010 00010 00010 00010 10010 01100',
    'K': '10001 10010 10100 11000 10100 10010 10001',
    'L': '10000 10000 10000 10000 10000 10000 11111',
    'M': '10001 11011 10101 10101 10001 10001 10001',
    'N': '10001 11001 10101 10011 10001 10001 10001',
    'O': '01110 10001 10001 10001 10001 10001 01110',
    'P': '11110 10001 10001 11110 10000 10000 10000',
    'Q': '01110 10001 10001 10001 10101 10010 01101',
    'R': '11110 10001 10001 11110 10100 10010 10001',
    'S': '01111 10000 10000 01110 00001 00001 11110',
    'T': '11111 00100 00100 00100 00100 00100 00100',
    'U': '10001 10001 10001 10001 10001 10001 01110',
    'V': '10001 10001 10001 10001 10001 01010 00100',
    'W': '10001 10001 10001 10101 10101 10101 01010',
    'X': '10001 10001 01010 00100 01010 10001 10001',
    'Y': '10001 10001 01010 00100 00100 00100 00100',
    'Z': '11111 00001 00010 00100 01000 10000 11111',
    '0': '01110 10011 10101 10101 10101 11001 01110',
    '1': '00100 01100 00100 00100 00100 00100 01110',
    '2': '01110 10001 00001 00010 00100 01000 11111',
    '3': '11110 00001 00001 01110 00001 00001 11110',
    '4': '00010 00110 01010 10010 11111 00010 00010',
    '5': '11111 10000 11110 00001 00001 10001 01110',
    '6': '00110 01000 10000 11110 10001 10001 01110',
    '7': '11111 00001 00010 00100 01000 01000 01000',
    '8': '01110 10001 10001 01110 10001 10001 01110',
    '9': '01110 10001 10001 01111 00001 00010 01100',
    '.': '00000 00000 00000 00000 00000 01100 01100',
    ',': '00000 00000 00000 00000 01100 00100 01000',
    '!': '00100 00100 00100 00100 00100 00000 00100',
    '?': '01110 10001 00001 00010 00100 00000 00100',
    ':': '00000 01100 01100 00000 01100 01100 00000',
    '-': '00000 00000 00000 11111 00000 00000 00000',
    '+': '00000 00100 00100 11111 00100 00100 00000',
    '/': '00001 00010 00010 00100 01000 01000 10000',
    '*': '00000 10101 01110 11111 01110 10101 00000',
    '(': '00010 00100 01000 01000 01000 00100 00010',
    ')': '01000 00100 00010 00010 00010 00100 01000',
    "'": '00100 00100 00000 00000 00000 00000 00000',
    '%': '11001 11010 00010 00100 01000 01011 10011',
    '#': '01010 01010 11111 01010 11111 01010 01010',
    '<': '00010 00100 01000 10000 01000 00100 00010',
    '>': '01000 00100 00010 00001 00010 00100 01000',
    '=': '00000 00000 11111 00000 11111 00000 00000',
    '_': '00000 00000 00000 00000 00000 00000 11111'
  };
  var glyphCache = {}, textCache = {}, textCount = 0;

  function glyphs(ch) {
    var g = glyphCache[ch];
    if (!g) {
      var raw = FONT[ch] || FONT['?'];
      g = raw.split(' ');
      glyphCache[ch] = g;
    }
    return g;
  }
  function textWidth(str, scale) {
    return Math.max(0, String(str).length * 6 * scale - scale);
  }
  function textCanvas(str, scale, color) {
    var key = scale + '|' + color + '|' + str;
    var cv = textCache[key];
    if (cv) return cv;
    var n = String(str).length;
    cv = document.createElement('canvas');
    cv.width = Math.max(1, n * 6 * scale - scale);
    cv.height = 7 * scale;
    var c = cv.getContext('2d');
    c.fillStyle = color;
    var i, row, col, rows, ch;
    for (i = 0; i < n; i++) {
      ch = str.charAt(i).toUpperCase();
      rows = glyphs(ch);
      for (row = 0; row < 7; row++) {
        for (col = 0; col < 5; col++) {
          if (rows[row].charAt(col) === '1') {
            c.fillRect(i * 6 * scale + col * scale, row * scale, scale, scale);
          }
        }
      }
    }
    if (textCount > 220) { textCache = {}; textCount = 0; }
    textCache[key] = cv;
    textCount++;
    return cv;
  }
  function ptext(g, str, x, y, scale, color, align) {
    str = String(str).toUpperCase();
    if (!str) return 0;
    var cv = textCanvas(str, scale, color);
    var dx = align === 'center' ? x - cv.width / 2 : (align === 'right' ? x - cv.width : x);
    g.drawImage(cv, Math.round(dx), Math.round(y));
    return cv.width;
  }
  function ptextShadow(g, str, x, y, scale, color, shadow, off, align) {
    ptext(g, str, x + off, y + off, scale, shadow, align);
    return ptext(g, str, x, y, scale, color, align);
  }
  function wrapText(str, maxWidth, scale) {
    var words = String(str).toUpperCase().split(' '), lines = [], cur = '', i, test;
    for (i = 0; i < words.length; i++) {
      test = cur ? (cur + ' ' + words[i]) : words[i];
      if (textWidth(test, scale) > maxWidth && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  /* ---------------- progress state ---------------- */
  function defaultState() {
    return {
      user: USER, money: 0, xp: 0, level: 1, deaths: 0, coins: 0,
      done: [], skipped: 0, missions: []
    };
  }
  var state = Kai.loadProgress(KEY, defaultState);
  function normalizeState() {
    var raw = Array.isArray(state.done) ? state.done : [], seen = {}, out = [], i, v;
    for (i = 0; i < raw.length; i++) {
      v = parseInt(raw[i], 10);
      if (v >= 0 && v < 80 && !seen[v]) { seen[v] = 1; out.push(v); }
    }
    out.sort(function (a, b) { return a - b; });
    state.done = out;
    ['deaths', 'coins', 'skipped', 'money', 'xp', 'level'].forEach(function (k) {
      if (typeof state[k] !== 'number' || !isFinite(state[k]) || state[k] < 0) state[k] = 0;
    });
    if (state.level < 1) state.level = 1;
    if (!Array.isArray(state.missions)) state.missions = [];
  }
  normalizeState();
  function save() {
    try { Kai.storeSet(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function isDone(id) { return state.done.indexOf(id) >= 0; }
  function doorDoneCount(door) {
    var i, c = 0;
    for (i = 0; i < 5; i++) if (isDone(door * 5 + i)) c++;
    return c;
  }
  function doorsComplete() {
    var d, c = 0;
    for (d = 0; d < 16; d++) if (doorDoneCount(d) === 5) c++;
    return c;
  }
  function allDone() { return state.done.length >= 80; }
  function gateUnlocked() { return doorsComplete() >= 15; }
  function firstUnclearedDoor() {
    var d;
    for (d = 0; d < 16; d++) if (doorDoneCount(d) < 5) return d;
    return -1;
  }

  var MISSIONS = [
    { id: 'clear10', title: '10 levels clear karo', target: 10, reward: 200 },
    { id: 'die30', title: '30 baar maro (troll raj)', target: 30, reward: 150 },
    { id: 'doors2', title: '2 doors poori karo', target: 2, reward: 400 },
    { id: 'coins40', title: '40 coins collect karo', target: 40, reward: 200 }
  ];
  function missionValue(def) {
    if (def.id === 'clear10') return state.done.length;
    if (def.id === 'die30') return state.deaths;
    if (def.id === 'doors2') return doorsComplete();
    if (def.id === 'coins40') return state.coins;
    return 0;
  }
  function syncMissions() {
    var rewards = Kai.syncMissions(state, MISSIONS, missionValue);
    if (rewards && rewards.length) {
      save();
      var last = rewards[rewards.length - 1];
      audio.good();
      Kai.toast('MISSION DONE: ' + last.title + ' +' + last.reward);
    }
  }

  /* ---------------- audio ---------------- */
  var audio = Kai.createAudio(MUTE_KEY);
  var musicOn = false, audioReady = false;

  function ensureAudio() {
    audio.ensure();
    audioReady = true;
    if (G.mode === 'map') startMapMusic();
  }
  function startMapMusic() {
    if (musicOn || audio.isMuted()) return;
    try { audio.startMusic('spooky'); musicOn = true; } catch (e) {}
  }
  function stopMusic() {
    if (musicOn) { try { audio.stopMusic(); } catch (e) {} musicOn = false; }
  }
  function toggleMute() {
    audio.setMuted(!audio.isMuted());
    if (audio.isMuted()) stopMusic();
    else if (G.mode === 'map') startMapMusic();
    var b = $('pmute');
    if (b) b.textContent = 'Sound: ' + (audio.isMuted() ? 'Off' : 'On');
    Kai.toast(audio.isMuted() ? 'Sound OFF' : 'Sound ON');
  }
  function sfxJump() { audio.tone(330, 0.09, 'square', 0.045, 520); }
  function sfxLand() { audio.tone(120, 0.05, 'sine', 0.035, 90); }
  function sfxPad() { audio.tone(440, 0.08, 'square', 0.045, 660); }
  function sfxSpring() { audio.tone(280, 0.2, 'square', 0.065, 980); }
  function sfxCoin() { audio.coin(); }
  function sfxPortal() { audio.tone(620, 0.2, 'sine', 0.08, 1300); }
  function sfxCrush() { audio.slap(); audio.tone(200, 0.18, 'sawtooth', 0.06, 70); }
  function sfxDoor() { audio.good(); }
  function sfxWin() { audio.win(); }
  function sfxDeath() { audio.hurt(); audio.tone(190, 0.3, 'sawtooth', 0.07, 55); }

  /* ---------------- game state ---------------- */
  var G = {
    mode: 'map', page: 0, sel: 0, door: 0, idx: 0,
    L: null, p: null, t: 0, mapT: 0,
    introT: 0, introMax: 0, introHint: true,
    won: false, wonT: 0, overShown: false,
    dead: false, deadT: 0, attemptDeaths: 0,
    levelTime: 0, coinsGot: 0, completed: false,
    msg: '', msgT: 0, shake: 0, flash: 0,
    prevCx: 0, facing: 1, bg: null, bgKey: '',
    parts: [], floats: [], hits: { doors: [], tabs: [], missions: null, sound: null },
    mapToastT: 0
  };
  var input = { left: false, right: false, jump: false, jumpPressed: false };
  var held = {};

  function resetMapSelection() {
    var d = firstUnclearedDoor();
    if (d < 0) d = 15;
    if (d === 15) { G.page = 3; G.sel = 0; }
    else { G.page = Math.floor(d / 5); G.sel = d % 5; }
    G.door = G.page === 3 ? 15 : G.page * 5 + G.sel;
  }

  /* ---------------- map ---------------- */
  var NODES = [
    [{ x: 62, y: 330 }, { x: 132, y: 272 }, { x: 214, y: 312 }, { x: 286, y: 242 }, { x: 308, y: 158 }],
    [{ x: 302, y: 332 }, { x: 226, y: 284 }, { x: 146, y: 330 }, { x: 70, y: 258 }, { x: 126, y: 168 }],
    [{ x: 58, y: 160 }, { x: 112, y: 252 }, { x: 198, y: 306 }, { x: 280, y: 244 }, { x: 308, y: 154 }],
    [{ x: 180, y: 240 }]
  ];
  function pagePal(page) {
    if (page === 0) return PAL.orange;
    if (page === 1) return PAL.purple;
    if (page === 2) return PAL.crimson;
    return PAL.devil;
  }

  var mapBgCache = {};
  function buildMapBg(page) {
    var pal = pagePal(page), cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var c = cv.getContext('2d'), i, x, y, r;
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, W, H);
    if (page < 3) {
      c.fillStyle = 'rgba(255,242,220,0.34)';
      c.fillRect(0, 0, W, 420);
    }
    var grad = c.createRadialGradient(W / 2, 230, 30, W / 2, 230, 380);
    grad.addColorStop(0, 'rgba(255,255,255,0.10)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    c.fillStyle = grad;
    c.fillRect(0, 0, W, 418);
    /* distant arches */
    for (i = 0; i < 4; i++) {
      x = 20 + i * 96;
      c.fillStyle = 'rgba(0,0,0,0.055)';
      c.fillRect(x, 150, 58, 230);
      c.beginPath();
      c.arc(x + 29, 150, 29, Math.PI, 0);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.05)';
      c.fillRect(x + 6, 162, 8, 218);
    }
    /* dust specks, deterministic */
    var seed = page * 977 + 41;
    function rr() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for (i = 0; i < 44; i++) {
      x = Math.floor(rr() * W);
      y = 130 + Math.floor(rr() * 270);
      r = rr() > 0.8 ? 3 : 2;
      c.fillStyle = page === 3 ? 'rgba(255,209,102,' + (0.06 + rr() * 0.10) + ')' : 'rgba(35,5,25,' + (0.04 + rr() * 0.09) + ')';
      c.fillRect(x, y, r, r);
    }
    /* title */
    var title = LD.CHAPTER_TITLES[page];
    var sc = Math.min(4, Math.floor(318 / (title.length * 6)));
    if (sc < 2) sc = 2;
    var tc = page === 3 ? pal.accent : pal.wall;
    ptextShadow(c, title, W / 2, 16, sc, tc, pal.shadow, 3, 'center');
    if (page < 3) {
      c.fillStyle = 'rgba(0,0,0,0.14)';
      c.fillRect(0, 60, W, 2);
    }
    /* jagged ceiling silhouette */
    c.fillStyle = page === 3 ? '#2b0518' : pal.wall;
    c.beginPath();
    c.moveTo(0, 62);
    c.lineTo(W, 62);
    c.lineTo(W, 78);
    for (x = W; x >= 0; x -= 24) {
      y = 78 + (((x / 24) | 0) % 2 === 0 ? 16 : 5);
      c.lineTo(x, y);
      c.lineTo(Math.max(0, x - 12), 78);
    }
    c.closePath();
    c.fill();
    /* little bats on the silhouette */
    function bat(bx, by, s) {
      c.fillStyle = page === 3 ? 'rgba(255,209,102,0.45)' : 'rgba(0,0,0,0.28)';
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(bx - s, by - s * 0.7);
      c.lineTo(bx - s * 0.4, by + s * 0.2);
      c.lineTo(bx, by - s * 0.3);
      c.lineTo(bx + s * 0.4, by + s * 0.2);
      c.lineTo(bx + s, by - s * 0.7);
      c.closePath();
      c.fill();
    }
    bat(48, 74, 9); bat(304, 82, 7); bat(180, 70, 6);
    mapBgCache[page] = cv;
    return cv;
  }
  function getMapBg(page) {
    return mapBgCache[page] || buildMapBg(page);
  }

  function drawTomb(g, x, y, w, h, fill, stroke, line) {
    var r = Math.min(w / 2, 12);
    g.beginPath();
    g.moveTo(x, y + h);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h);
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) {
      g.lineWidth = line || 2;
      g.strokeStyle = stroke;
      g.stroke();
    }
  }
  function drawSkull(g, x, y, s, color, hole) {
    g.fillStyle = color;
    g.fillRect(x + 2, y, s - 4, Math.round(s * 0.55));
    g.fillRect(x + 3, y + Math.round(s * 0.5), s - 6, Math.round(s * 0.3));
    g.fillRect(x + Math.round(s * 0.32), y + Math.round(s * 0.76), Math.round(s * 0.36), Math.round(s * 0.18));
    g.fillStyle = hole;
    var e = Math.max(2, Math.round(s * 0.18));
    g.fillRect(x + Math.round(s * 0.22), y + Math.round(s * 0.2), e, e);
    g.fillRect(x + s - Math.round(s * 0.22) - e, y + Math.round(s * 0.2), e, e);
    g.fillRect(x + Math.round(s * 0.46), y + Math.round(s * 0.44), Math.round(s * 0.1), Math.round(s * 0.16));
  }
  function drawDoorIcon(g, x, y, w, h, color) {
    drawTomb(g, x, y, w, h, null, color, 2);
    g.fillStyle = color;
    g.fillRect(x + Math.round(w / 2) - 1, y + h - 9, 2, 4);
  }
  function drawPxButton(g, x, y, w, h, label, hot, pal) {
    g.fillStyle = hot ? pal.accent : pal.wall;
    g.fillRect(x, y, w, h);
    g.strokeStyle = hot ? pal.shadow : 'rgba(255,244,220,0.55)';
    g.lineWidth = 2;
    g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ptext(g, label, x + w / 2, y + Math.round((h - 14) / 2), 2, hot ? pal.hud : pal.text, 'center');
  }

  function drawDottedPath(g, points, pal) {
    if (points.length < 2) return;
    g.fillStyle = pal.wall;
    g.globalAlpha = 0.38;
    var i, t, px, py, x0, y0, x1, y1, cx, cy, steps = 36, k;
    for (i = 0; i < points.length - 1; i++) {
      x0 = points[i].x; y0 = points[i].y;
      x1 = points[i + 1].x; y1 = points[i + 1].y;
      cx = (x0 + x1) / 2 + (i % 2 ? 16 : -12);
      cy = (y0 + y1) / 2 + (i % 2 ? -28 : 24);
      for (k = 0; k <= steps; k++) {
        if (k % 2) continue;
        t = k / steps;
        px = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
        py = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
        g.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3);
      }
    }
    g.globalAlpha = 1;
  }

  function drawMapDoor(g, cx, cy, pal, door, sel, num) {
    var w = 38, h = 48, x = cx - w / 2, y = cy - h / 2;
    var count = doorDoneCount(door), full = count === 5;
    if (sel) {
      g.fillStyle = pal.accent;
      g.globalAlpha = 0.16;
      g.beginPath();
      g.arc(cx, cy, 34 + Math.sin(G.mapT * 4) * 2, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
    drawTomb(g, x + 3, y + 3, w, h, pal.shadow, null, 1);
    drawTomb(g, x, y, w, h, full ? pal.door : pal.wall, sel ? pal.accent : pal.shadow, sel ? 3 : 2);
    drawTomb(g, x + 6, y + 6, w - 12, h - 12, null, full ? pal.shadow : 'rgba(255,244,220,0.20)', 1);
    ptext(g, '' + num, cx, y + 15, 2, full ? pal.hud : pal.text, 'center');
    /* little horns on completed doors */
    if (full) {
      g.fillStyle = pal.accent;
      g.fillRect(x + 5, y - 3, 4, 4);
      g.fillRect(x + w - 9, y - 3, 4, 4);
    }
    /* pips */
    var px = cx - 18, i;
    for (i = 0; i < 5; i++) {
      g.fillStyle = i < count ? pal.accent : 'rgba(30,4,18,0.30)';
      g.fillRect(px + i * 8, y + h + 6, 5, 5);
      if (i >= count) {
        g.strokeStyle = 'rgba(30,4,18,0.45)';
        g.lineWidth = 1;
        g.strokeRect(px + i * 8 + 0.5, y + h + 6.5, 4, 4);
      }
    }
    if (sel) {
      var by = y - 16 + Math.sin(G.mapT * 5) * 3;
      g.fillStyle = pal.accent;
      g.beginPath();
      g.moveTo(cx, by + 9);
      g.lineTo(cx - 6, by);
      g.lineTo(cx + 6, by);
      g.closePath();
      g.fill();
    }
  }

  function drawFinalGate(g, cx, cy, pal, sel) {
    var w = 108, h = 132, x = cx - w / 2, y = cy - h / 2;
    if (sel) {
      g.fillStyle = pal.accent;
      g.globalAlpha = 0.13;
      g.beginPath();
      g.arc(cx, cy, 82 + Math.sin(G.mapT * 3) * 3, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
    /* horns */
    g.fillStyle = sel ? pal.accent : pal.wall;
    g.beginPath();
    g.moveTo(x + 6, y + 12);
    g.lineTo(x - 16, y - 24);
    g.lineTo(x + 20, y + 2);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(x + w - 6, y + 12);
    g.lineTo(x + w + 16, y - 24);
    g.lineTo(x + w - 20, y + 2);
    g.closePath();
    g.fill();
    drawTomb(g, x + 4, y + 4, w, h, pal.shadow, null, 1);
    drawTomb(g, x, y, w, h, '#2a0510', sel ? pal.accent : '#7a1f33', sel ? 4 : 3);
    drawTomb(g, x + 9, y + 9, w - 18, h - 18, null, 'rgba(255,209,102,0.30)', 2);
    var s = gateUnlocked();
    ptext(g, 'DEVIL', cx, y + 30, 3, s ? pal.accent : 'rgba(255,209,102,0.55)', 'center');
    /* skull sigil */
    drawSkull(g, cx - 12, y + 62, 24, s ? pal.accent : 'rgba(255,209,102,0.4)', '#2a0510');
    if (!s) {
      g.strokeStyle = 'rgba(255,209,102,0.75)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x + 18, y + 54);
      g.lineTo(x + w - 18, y + 104);
      g.moveTo(x + w - 18, y + 54);
      g.lineTo(x + 18, y + 104);
      g.stroke();
      ptext(g, 'LOCKED', cx, y + h - 26, 2, pal.text, 'center');
    } else {
      ptext(g, 'ENTER', cx, y + h - 26, 2, pal.accent, 'center');
    }
    if (sel) {
      var by = y - 42 + Math.sin(G.mapT * 5) * 3;
      g.fillStyle = pal.accent;
      g.beginPath();
      g.moveTo(cx, by + 10);
      g.lineTo(cx - 7, by);
      g.lineTo(cx + 7, by);
      g.closePath();
      g.fill();
    }
  }

  function drawMap() {
    var g = ctx, page = G.page, pal = pagePal(page), i;
    g.drawImage(getMapBg(page), 0, 0);
    G.hits.doors = [];
    G.hits.tabs = [];
    /* chapter tabs */
    var tabW = 68, tabH = 22, gap = 7, total = 4 * tabW + 3 * gap;
    var tx = (W - total) / 2, ty = 100;
    var labels = ['I', 'II', 'III', 'IV'];
    for (i = 0; i < 4; i++) {
      var active = page === i;
      var rx = tx + i * (tabW + gap);
      g.fillStyle = active ? pal.accent : (page === 3 ? 'rgba(255,209,102,0.10)' : 'rgba(30,4,18,0.38)');
      g.fillRect(rx, ty, tabW, tabH);
      g.strokeStyle = active ? pal.shadow : 'rgba(255,244,220,0.35)';
      g.lineWidth = 2;
      g.strokeRect(rx + 1, ty + 1, tabW - 2, tabH - 2);
      ptext(g, labels[i], rx + tabW / 2, ty + 4, 2, active ? pal.hud : pal.text, 'center');
      G.hits.tabs.push({ x: rx, y: ty, w: tabW, h: tabH, page: i });
    }
    /* chapter note */
    var subtitle = page === 3 ? 'FINAL GATE' : ('DOOR ' + (page * 5 + 1) + ' - ' + (page * 5 + 5));
    ptext(g, subtitle, W / 2, 126, 2, page === 3 ? pal.accent : 'rgba(30,4,18,0.55)', 'center');

    /* paths + doors */
    if (page < 3) {
      drawDottedPath(g, NODES[page], pal);
      for (i = 0; i < 5; i++) {
        var n = NODES[page][i], door = page * 5 + i;
        drawMapDoor(g, n.x, n.y, pal, door, G.sel === i, i + 1);
        G.hits.doors.push({ x: n.x - 24, y: n.y - 28, w: 48, h: 84, i: i, door: door });
      }
      /* start / end flourishes */
      ptext(g, 'START', 26, 366, 1, 'rgba(30,4,18,0.4)', 'left');
    } else {
      drawFinalGate(g, NODES[3][0].x, NODES[3][0].y, pal, true);
      G.hits.doors.push({ x: 92, y: 160, w: 176, h: 170, i: 0, door: 15 });
      ptext(g, state.done.length + ' / 80 LEVELS', W / 2, 336, 2, allDone() ? pal.accent : pal.text, 'center');
    }

    /* selected door plaque */
    var selDoor = page === 3 ? 15 : page * 5 + G.sel;
    var info = LD.DOORS[selDoor];
    var count = doorDoneCount(selDoor);
    var px = 16, py = 372, pw = W - 32, ph = 40;
    if (page === 3) {
      g.fillStyle = 'rgba(28,4,16,0.92)';
      g.fillRect(px, py, pw, ph);
      g.strokeStyle = pal.accent;
      g.lineWidth = 2;
      g.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
      ptext(g, info.name, px + 10, py + 7, 2, pal.accent, 'left');
      ptext(g, gateUnlocked() ? 'READY' : 'NEED 75', px + pw - 10, py + 7, 2, pal.text, 'right');
      var pipsX = px + 10, j;
      for (j = 0; j < 5; j++) {
        g.fillStyle = j < count ? pal.accent : 'rgba(255,209,102,0.20)';
        g.fillRect(pipsX + j * 9, py + 24, 5, 5);
      }
      ptext(g, count + '/5', px + 64, py + 20, 2, pal.text, 'left');
    } else {
      g.fillStyle = '#f7e9cf';
      g.fillRect(px, py, pw, ph);
      g.strokeStyle = pal.wall;
      g.lineWidth = 2;
      g.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
      ptext(g, info.name, px + 9, py + 5, 2, '#2a0713', 'left');
      var cand = 5;
      for (i = 0; i < cand; i++) {
        g.fillStyle = i < count ? '#c0561e' : 'rgba(42,7,19,0.18)';
        g.fillRect(px + 9 + i * 10, py + 23, 6, 6);
        if (i >= count) {
          g.strokeStyle = 'rgba(42,7,19,0.35)';
          g.lineWidth = 1;
          g.strokeRect(px + 9.5 + i * 10, py + 23.5, 5, 5);
        }
      }
      ptext(g, 'OK = ANDAR', px + pw - 9, py + 9, 2, '#6b3a12', 'right');
      ptext(g, count + '/5 CLEAR', px + pw - 9, py + 23, 1, '#6b3a12', 'right');
    }

    /* footer */
    var dcount = doorsComplete(), lcount = state.done.length;
    g.fillStyle = pal.hud;
    g.fillRect(0, 418, W, H - 418);
    g.fillStyle = pal.accent;
    g.fillRect(0, 418, W, 2);
    drawSkull(g, 14, 424, 14, pal.text, pal.hud);
    ptext(g, '' + state.deaths, 33, 424, 2, pal.text, 'left');
    ptext(g, 'LV ' + lcount + '/80', 88, 424, 2, pal.text, 'left');
    ptext(g, 'DR ' + dcount + '/16', 206, 424, 2, pal.text, 'left');
    drawPxButton(g, 14, 448, 132, 24, 'MISSIONS', false, pal);
    drawPxButton(g, 154, 448, 104, 24, audio.isMuted() ? 'SFX OFF' : 'SFX ON', false, pal);
    G.hits.missions = { x: 14, y: 448, w: 132, h: 24 };
    G.hits.sound = { x: 154, y: 448, w: 104, h: 24 };
    /* touch nudge */
    ptext(g, 'TAP', 336, 454, 2, 'rgba(255,244,220,0.45)', 'center');
  }

  /* map navigation + entry */
  function selectDoor(page, sel) {
    G.page = page;
    G.sel = sel;
    G.door = page === 3 ? 15 : page * 5 + sel;
    if (G.mode === 'map') {
      var info = LD.DOORS[G.door];
      Kai.toast(info.name + ' — ' + info.hint);
    }
  }
  function mapKey(k) {
    if (k === 'left' || k === 'right') {
      if (G.page === 3) return;
      var d = k === 'left' ? -1 : 1;
      var s = (G.sel + d + 5) % 5;
      selectDoor(G.page, s);
      audio.move();
    } else if (k === 'up' || k === 'down') {
      var p = G.page + (k === 'up' ? -1 : 1);
      if (p < 0) p = 3;
      if (p > 3) p = 0;
      selectDoor(p, p === 3 ? 0 : G.sel);
      audio.move();
    } else if (k === 'ok' || k === 'hash') {
      if (G.page === 3) {
        if (gateUnlocked()) enterDoor(15);
        else { Kai.toast('Final gate locked — pehle 15 doors clear karo!'); audio.buzz(); }
      } else {
        enterDoor(G.page * 5 + G.sel);
      }
    } else if (k === 'softleft' || k === 'back') {
      openMissions();
    } else if (k === 'softright') {
      toggleMute();
    } else if (k === 'star' || k === '0') {
      audio.click();
    }
  }

  function enterDoor(door) {
    if (door === 15 && !gateUnlocked()) {
      Kai.toast('Final gate locked — pehle 15 doors clear karo!');
      audio.buzz();
      return;
    }
    var idx = 0, i;
    for (i = 0; i < 5; i++) if (!isDone(door * 5 + i)) { idx = i; break; }
    if (idx === 0 && doorDoneCount(door) === 5) idx = 0;
    G.page = Math.min(3, Math.floor(door / 5));
    G.sel = door === 15 ? 0 : door % 5;
    G.door = door;
    audio.click();
    loadLevel(door, idx, false);
  }

  /* ---------------- level lifecycle ---------------- */
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d');
  try { ctx.imageSmoothingEnabled = false; } catch (e) {}

  function ensureLevelBg(L) {
    var key = L.door + '-' + L.idx;
    if (G.bg && G.bgKey === key) return;
    var pal = L.pal, cv = document.createElement('canvas'), i, x, y;
    cv.width = W; cv.height = H;
    var c = cv.getContext('2d');
    var grad = c.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.bg);
    grad.addColorStop(0.72, pal.bg);
    grad.addColorStop(1, pal.bg2);
    c.fillStyle = grad;
    c.fillRect(0, 0, W, H);
    var rg = c.createRadialGradient(W / 2, 250, 30, W / 2, 250, 330);
    rg.addColorStop(0, 'rgba(255,255,255,0.10)');
    rg.addColorStop(0.6, 'rgba(255,255,255,0.02)');
    rg.addColorStop(1, 'rgba(0,0,0,0.22)');
    c.fillStyle = rg;
    c.fillRect(0, 0, W, H);
    /* distant pillars */
    for (i = 0; i < 3; i++) {
      x = 28 + i * 118;
      c.fillStyle = 'rgba(0,0,0,0.055)';
      c.fillRect(x, 180, 70, 252);
      c.beginPath();
      c.arc(x + 35, 180, 35, Math.PI, 0);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.045)';
      c.fillRect(x + 7, 190, 9, 242);
    }
    /* faint grid + dust */
    var seed = L.door * 331 + L.idx * 77 + 17;
    function rr() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for (i = 0; i < 50; i++) {
      x = Math.floor(rr() * W);
      y = 36 + Math.floor(rr() * 396);
      c.fillStyle = 'rgba(255,240,220,' + (0.025 + rr() * 0.05) + ')';
      c.fillRect(x, y, 2, 2);
    }
    c.fillStyle = 'rgba(0,0,0,0.045)';
    for (y = 96; y < 432; y += 48) c.fillRect(0, y, W, 1);
    /* side vignette */
    var vg = c.createLinearGradient(0, 0, W, 0);
    vg.addColorStop(0, 'rgba(0,0,0,0.18)');
    vg.addColorStop(0.12, 'rgba(0,0,0,0)');
    vg.addColorStop(0.88, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.18)');
    c.fillStyle = vg;
    c.fillRect(0, 0, W, H);
    G.bg = cv;
    G.bgKey = key;
  }

  function resetPlayer() {
    var L = G.L;
    G.p = {
      x: L.start.x, y: L.start.y, w: PW, h: PH,
      vx: 0, vy: 0, onGround: false, support: null, scale: 1,
      coyote: 0, buffer: 0, jumpHeld: false, springCd: 0, landT: 0
    };
    G.prevCx = G.p.x + G.p.w / 2;
    G.facing = 1;
    input.jumpPressed = false;
    G.tapJump = 0;
    G.dead = false;
    G.deadT = 0;
  }

  function loadLevel(door, idx, keepAttempts) {
    G.door = door;
    G.idx = idx;
    G.mode = 'play';
    G.L = LD.build(door, idx);
    G.L.t = 0;
    ensureLevelBg(G.L);
    resetPlayer();
    if (!keepAttempts) G.attemptDeaths = 0;
    G.levelTime = 0;
    G.coinsGot = 0;
    G.won = false;
    G.wonT = 0;
    G.overShown = false;
    G.completed = false;
    G.msg = '';
    G.msgT = 0;
    G.shake = 0;
    G.flash = 0;
    G.parts = [];
    G.floats = [];
    G.introT = keepAttempts ? 0.55 : 2.1;
    G.introMax = G.introT;
    G.introHint = !keepAttempts;
    G.page = Math.min(3, Math.floor(door / 5));
    G.sel = door === 15 ? 0 : door % 5;
    stopMusic();
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
    var toastEl = $('toast');
    if (toastEl) toastEl.classList.remove('show');
    Kai.showOverlay(null);
    syncTouchUI();
  }

  function respawn() {
    G.L = LD.build(G.door, G.idx);
    G.L.t = 0;
    resetPlayer();
    G.coinsGot = 0;
    G.introT = 0.55;
    G.introMax = 0.55;
    G.introHint = false;
    G.msg = '';
    G.msgT = 0;
    syncTouchUI();
  }

  function showPause() {
    if (G.mode !== 'play' || G.won || G.dead) return;
    var L = G.L, info = LD.DOORS[G.door];
    setText('pinfo', (L ? L.tname : '') + ' ' + (G.idx + 1) + '/5 · deaths ' + G.attemptDeaths + ' · ' + info.hint);
    var sk = $('skip');
    if (sk) {
      if (G.attemptDeaths >= SKIP_AFTER) sk.classList.remove('hidden');
      else sk.classList.add('hidden');
    }
    setText('pmute', 'Sound: ' + (audio.isMuted() ? 'Off' : 'On'));
    Kai.showOverlay('pausev');
    audio.click();
    syncTouchUI();
  }

  function openMissions() {
    syncMissions();
    save();
    Kai.renderMissions(state, MISSIONS, missionValue, $('mlist'));
    Kai.showOverlay('missv');
    audio.click();
    syncTouchUI();
  }

  function closeOverlay() {
    var ov = Kai.activeOverlay();
    if (!ov) return;
    var id = ov.id;
    if (id === 'pausev') {
      Kai.showOverlay(null);
      audio.click();
      syncTouchUI();
    } else if (id === 'missv') {
      Kai.showOverlay(null);
      audio.click();
    } else if (id === 'over' || id === 'ending') {
      goMap();
    }
  }

  function goMap() {
    Kai.showOverlay(null);
    G.mode = 'map';
    G.L = null;
    G.p = null;
    G.won = false;
    G.dead = false;
    G.msg = '';
    G.msgT = 0;
    G.page = G.door === 15 ? 3 : Math.min(2, Math.floor(G.door / 5));
    G.sel = G.door === 15 ? 0 : G.door % 5;
    startMapMusic();
    syncTouchUI();
    audio.click();
  }

  function restartLevel() {
    Kai.showOverlay(null);
    loadLevel(G.door, G.idx, true);
    audio.click();
  }

  function nextLevel() {
    Kai.showOverlay(null);
    if (G.idx < 4) loadLevel(G.door, G.idx + 1, false);
    else goMap();
  }

  function skipLevel() {
    if (!G.L) return;
    var id = G.door * 5 + G.idx;
    if (!isDone(id)) {
      state.done.push(id);
      state.done.sort(function (a, b) { return a - b; });
      state.skipped = (state.skipped || 0) + 1;
      save();
      syncMissions();
    }
    Kai.showOverlay(null);
    Kai.toast('SKIP! Devil ne hasi mein chhod diya.');
    if (G.idx < 4) loadLevel(G.door, G.idx + 1, false);
    else goMap();
    audio.flip();
  }

  function completeCurrent() {
    if (G.won || G.dead || G.completed) return;
    G.completed = true;
    G.won = true;
    G.wonT = 0.85;
    G.shake = 0.22;
    G.flash = 0.14;
    var d = G.L.doorObj;
    burst(d.x + d.w / 2, d.y + d.h / 2, G.L.pal.accent, 18, 150);
    sfxDoor();
    syncTouchUI();
  }

  function finishLevel() {
    if (G.overShown) return;
    G.overShown = true;
    var id = G.door * 5 + G.idx;
    var first = !isDone(id);
    var got = G.coinsGot;
    var total = G.L.coins.length;
    var money = got * 2, xp = 0, ups = 0, doorJust = false;
    if (first) {
      state.done.push(id);
      state.done.sort(function (a, b) { return a - b; });
      xp = 15 + G.door * 2 + (G.idx === 4 ? 15 : 0);
      money += 20 + G.door * 3 + G.idx * 4;
      state.coins += got;
      if (doorDoneCount(G.door) === 5) { money += 100; doorJust = true; }
      ups = Kai.addXp(state, xp);
    }
    state.money += money;
    save();
    syncMissions();
    var isFinal = G.door === 15 && G.idx === 4;
    if (isFinal) {
      setText('etext', 'Solah darwaze, assi levels, ek devil. Tumne sab tod diya... ya devil ne tumhe khelne diya?');
      setText('estats', 'LEVELS ' + state.done.length + '/80 · DOORS ' + doorsComplete() + '/16 · DEATHS ' + state.deaths + ' · COINS ' + state.coins);
      var toastEl = $('toast');
      if (toastEl) toastEl.classList.remove('show');
      Kai.showOverlay('ending');
      sfxWin();
    } else {
      setText('otitle', doorJust ? 'DOOR CLEAR!' : 'NIKAL GAYE!');
      setText('otext', G.L.tname + ' ' + (G.idx + 1) + '/5 clear!');
      setText('ostats', 'TIME ' + fmtTime(G.levelTime) + ' · DEATHS ' + G.attemptDeaths + ' · COINS ' + got + '/' + total);
      setText('odoor', doorJust ? 'DOOR CLEAR! +100 BONUS' : (first ? '+' + xp + ' XP · +' + money + ' coins' : 'REPLAY +' + money + ' coins'));
      setText('next', G.idx < 4 ? 'NEXT LEVEL' : 'MAP');
      Kai.showOverlay('over');
      if (ups > 0) Kai.toast('LEVEL UP! Lv ' + state.level);
      else if (first) audio.level();
      else audio.good();
    }
    syncTouchUI();
  }

  function fmtTime(s) {
    var m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return m > 0 ? (m + ':' + (sec < 10 ? '0' : '') + sec) : (Math.round(s * 10) / 10 + 'S');
  }
  function setText(id, val) {
    var el = $(id);
    if (el) el.textContent = val;
  }
  function skipIntro() {
    if (G.introHint && G.introT > 0.9) G.introT = 0.9;
  }

  /* ---------------- input ---------------- */
  var PAUSE_RECT = { x: 306, y: 0, w: 44, h: 32 };
  var RESTART_RECT = { x: 266, y: 0, w: 38, h: 32 };
  var isTouch = false;
  try { isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0); } catch (e) {}

  function onKeyDown(e) {
    var k = Kai.normalizeKey(e);
    if (!k) return;
    try {
      if (k === 'left' || k === 'right' || k === 'up' || k === 'down' || k === 'ok' || k === 'back' || k === 'star') e.preventDefault();
    } catch (x) {}
    ensureAudio();
    var ov = Kai.activeOverlay();
    if (ov) {
      if (k === 'back') { closeOverlay(); return; }
      Kai.overlayKeys(k);
      return;
    }
    if (G.mode === 'map') {
      if (k === 'left' || k === 'right') { input.left = k === 'left'; input.right = k === 'right'; }
      if (held[k]) return;
      held[k] = true;
      mapKey(k);
      return;
    }
    if (G.mode !== 'play') return;
    skipIntro();
    if (k === 'left') { input.left = true; G.facing = -1; }
    else if (k === 'right') { input.right = true; G.facing = 1; }
    else if (k === 'up' || k === 'ok') {
      if (!held.jump) { held.jump = true; input.jump = true; input.jumpPressed = true; }
    } else if (k === 'back' || k === 'softleft' || k === '0') {
      showPause();
    } else if (k === 'star') {
      restartLevel();
    } else if (k === 'softright') {
      toggleMute();
    }
    held[k] = true;
  }

  function onKeyUp(e) {
    var k = Kai.normalizeKey(e);
    if (!k) return;
    held[k] = false;
    if (k === 'left') input.left = false;
    if (k === 'right') input.right = false;
    if (k === 'up' || k === 'ok') { input.jump = false; held.jump = false; }
  }

  function bindTouchButton(el, down, up) {
    if (!el) return;
    var active = false;
    function start(ev) {
      try { ev.preventDefault(); } catch (e) {}
      ensureAudio();
      if (active) return;
      active = true;
      skipIntro();
      down();
    }
    function end(ev) {
      try { ev.preventDefault(); } catch (e) {}
      if (!active) return;
      active = false;
      up();
    }
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchend', end, false);
    el.addEventListener('touchcancel', end, false);
    el.addEventListener('mousedown', start, false);
    el.addEventListener('mouseup', end, false);
    el.addEventListener('mouseleave', end, false);
  }

  function canvasPoint(ev) {
    var r = canvas.getBoundingClientRect();
    var cx = ev.clientX, cy = ev.clientY;
    if (ev.touches && ev.touches.length) { cx = ev.touches[0].clientX; cy = ev.touches[0].clientY; }
    else if (ev.changedTouches && ev.changedTouches.length) { cx = ev.changedTouches[0].clientX; cy = ev.changedTouches[0].clientY; }
    return {
      x: (cx - r.left) * W / r.width,
      y: (cy - r.top) * H / r.height
    };
  }

  function mapTap(px, py) {
    var i, h;
    for (i = 0; i < G.hits.tabs.length; i++) {
      h = G.hits.tabs[i];
      if (overlap(px, py, 1, 1, h)) {
        G.page = h.page;
        G.sel = 0;
        G.door = h.page === 3 ? 15 : h.page * 5;
        audio.move();
        return;
      }
    }
    for (i = 0; i < G.hits.doors.length; i++) {
      h = G.hits.doors[i];
      if (overlap(px, py, 1, 1, h)) {
        G.sel = h.i;
        G.door = h.door;
        if (G.page === 3) {
          if (gateUnlocked()) enterDoor(15);
          else { Kai.toast('Final gate locked — pehle 15 doors clear karo!'); audio.buzz(); }
        } else {
          enterDoor(h.door);
        }
        return;
      }
    }
    if (G.hits.missions && overlap(px, py, 1, 1, G.hits.missions)) { openMissions(); return; }
    if (G.hits.sound && overlap(px, py, 1, 1, G.hits.sound)) { toggleMute(); return; }
  }

  function onCanvasActivate(e) {
    try { e.preventDefault(); } catch (x) {}
    ensureAudio();
    if (Kai.activeOverlay()) return;
    var pt = canvasPoint(e);
    if (G.mode === 'map') { mapTap(pt.x, pt.y); return; }
    if (G.mode !== 'play') return;
    if (overlap(pt.x, pt.y, 1, 1, PAUSE_RECT)) { showPause(); return; }
    if (overlap(pt.x, pt.y, 1, 1, RESTART_RECT)) { restartLevel(); return; }
    if (G.won || G.dead) return;
    skipIntro();
    input.jump = true;
    input.jumpPressed = true;
    G.tapJump = 0.13;
  }

  function syncTouchUI() {
    var el = $('touchctl');
    if (!el) return;
    var on = isTouch && G.mode === 'play' && !G.won && !G.dead && !Kai.activeOverlay();
    if (on) el.classList.add('on');
    else el.classList.remove('on');
  }

  function wireUI() {
    var btn = $('resume'); if (btn) btn.onclick = function () { ensureAudio(); Kai.showOverlay(null); audio.click(); syncTouchUI(); };
    btn = $('restart'); if (btn) btn.onclick = function () { ensureAudio(); restartLevel(); };
    btn = $('skip'); if (btn) btn.onclick = function () { ensureAudio(); skipLevel(); };
    btn = $('pmute'); if (btn) btn.onclick = function () { ensureAudio(); toggleMute(); };
    btn = $('mapP'); if (btn) btn.onclick = function () { ensureAudio(); goMap(); };
    btn = $('next'); if (btn) btn.onclick = function () { ensureAudio(); nextLevel(); };
    btn = $('retry'); if (btn) btn.onclick = function () { ensureAudio(); restartLevel(); };
    btn = $('mapO'); if (btn) btn.onclick = function () { ensureAudio(); goMap(); };
    btn = $('eplay'); if (btn) btn.onclick = function () { ensureAudio(); enterDoor(15); };
    btn = $('emap'); if (btn) btn.onclick = function () { ensureAudio(); goMap(); };
    btn = $('mback'); if (btn) btn.onclick = function () { ensureAudio(); Kai.showOverlay(null); audio.click(); };
    bindTouchButton($('tLeft'), function () { input.left = true; G.facing = -1; }, function () { input.left = false; });
    bindTouchButton($('tRight'), function () { input.right = true; G.facing = 1; }, function () { input.right = false; });
    bindTouchButton($('tJump'), function () { input.jump = true; input.jumpPressed = true; }, function () { input.jump = false; });
    document.addEventListener('keydown', onKeyDown, false);
    document.addEventListener('keyup', onKeyUp, false);
    document.addEventListener('touchstart', function () { isTouch = true; syncTouchUI(); ensureAudio(); }, { passive: true });
    canvas.addEventListener('touchstart', onCanvasActivate, { passive: false });
    canvas.addEventListener('mousedown', onCanvasActivate, false);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && G.mode === 'play' && !Kai.activeOverlay()) showPause();
    }, false);
    window.addEventListener('error', function () { /* keep the game loop alive */ }, false);
  }

  /* ---------------- physics + traps ---------------- */
  function coinsLeft() {
    var L = G.L, i, c = 0;
    if (!L) return 0;
    for (i = 0; i < L.coins.length; i++) if (!L.coins[i].got) c++;
    return c;
  }
  function holeAt(cx) {
    var L = G.L, i, td, mp;
    if (!L) return false;
    mp = L.movingPit;
    if (mp && mp.active && cx > mp.x && cx < mp.x + mp.w) return true;
    for (i = 0; i < L.trapdoors.length; i++) {
      td = L.trapdoors[i];
      if (td.open && cx > td.x && cx < td.x + td.w) return true;
    }
    return false;
  }
  function pusherBox(s) {
    if (s.p <= 0.015) return null;
    return { x: s.x, y: s.y, w: s.w, h: s.h, kind: 'pusher' };
  }
  function crossX(x, a, b) {
    return (a < x && b >= x) || (a > x && b <= x);
  }
  function showMsg(txt) {
    if (!txt) return;
    G.msg = txt;
    G.msgT = 1.7;
  }
  function burst(x, y, color, n, speed) {
    var i;
    for (i = 0; i < (n || 10); i++) {
      var a = Math.random() * Math.PI * 2, sp = (speed || 110) * (0.35 + Math.random() * 0.9);
      G.parts.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: 0.45 + Math.random() * 0.35, max: 0.8,
        color: color, size: 2 + Math.random() * 2.5
      });
    }
  }
  function floater(x, y, txt, color) {
    G.floats.push({ x: x, y: y, txt: txt, color: color, life: 1.0 });
  }
  var DEATH_LINES = ['MAR GAYE!', 'OOF!', 'PHIR SE!', 'TROLLED!', 'AAPKO DHOKA HUA!', 'TRY AGAIN, DEVIL'];
  function die(reason) {
    if (!G.p || G.dead || G.won) return;
    G.dead = true;
    G.deadT = 0.62;
    G.attemptDeaths++;
    state.deaths++;
    save();
    syncMissions();
    G.shake = 0.55;
    G.flash = 0.7;
    G.msg = '';
    G.msgT = 0;
    input.jump = false;
    input.jumpPressed = false;
    burst(G.p.x + G.p.w / 2, G.p.y + G.p.h / 2, '#ff4d6d', 16, 160);
    floater(G.p.x + G.p.w / 2, G.p.y - 8, DEATH_LINES[(Math.random() * DEATH_LINES.length) | 0], G.L.pal.accent);
    sfxDeath();
    syncTouchUI();
  }

  function updateSlideSpikes(dt) {
    var L = G.L, i, s;
    for (i = 0; i < L.spikes.length; i++) {
      s = L.spikes[i];
      if (s.kind !== 'slide') continue;
      s.x += s.vx * dt;
      if (s.x < s.minX) { s.x = s.minX; s.vx = Math.abs(s.vx); }
      if (s.x + s.w > s.maxX) { s.x = s.maxX - s.w; s.vx = -Math.abs(s.vx); }
    }
  }

  function updateMovingPit(dt) {
    var mp = G.L.movingPit;
    if (!mp || !mp.active) return;
    mp.x += mp.speed * dt;
    if (mp.x > mp.maxX) mp.x = -mp.w;
  }

  function updateTrapdoors(dt) {
    var L = G.L, i, td;
    for (i = 0; i < L.trapdoors.length; i++) {
      td = L.trapdoors[i];
      if (td.t >= 0 && !td.open) {
        td.t += dt;
        if (td.t >= td.delay) {
          td.open = true;
          audio.pop();
          G.shake = Math.max(G.shake, 0.14);
          burst(td.x + td.w / 2, GROUND, G.L.pal.dust, 8, 70);
        }
      }
    }
  }

  function armTrapdoors(prev, cur) {
    var L = G.L, i, td;
    for (i = 0; i < L.trapdoors.length; i++) {
      td = L.trapdoors[i];
      if (!td.armed && crossX(td.triggerX, prev, cur)) {
        td.armed = true;
        td.t = 0;
        audio.whoosh();
      }
    }
  }

  function updatePopspikes(dt, prev, cur) {
    var L = G.L, i, s;
    for (i = 0; i < L.popspikes.length; i++) {
      s = L.popspikes[i];
      if (s.state === 'in') {
        if (s.triggerX !== undefined && s.triggerX !== null && crossX(s.triggerX, prev, cur)) {
          s.state = 'warn';
          s.t = 0;
          audio.whoosh();
        }
      } else if (s.state === 'warn') {
        s.t += dt;
        if (s.t >= s.warn) {
          s.state = 'out';
          s.t = 0;
          audio.pop();
          G.shake = Math.max(G.shake, 0.12);
        }
      } else if (s.state === 'out') {
        s.t += dt;
        if (s.outFor > 0 && s.t >= s.outFor) { s.state = 'in'; s.t = 0; }
        else if (s.period > 0 && s.t >= s.period) { s.state = 'warn'; s.t = 0; }
      }
    }
  }

  function easeOut(k) { return k * k * (3 - 2 * k); }

  function updatePushers(dt) {
    var L = G.L, i, s, oldx, oldy, k;
    for (i = 0; i < L.pushers.length; i++) {
      s = L.pushers[i];
      oldx = s.x; oldy = s.y;
      if (s.state === 'idle') {
        s.t = 0;
        if (s.auto) {
          s.autoT = (s.autoT || 0) + dt;
          if (s.autoT >= s.autoDelay) { s.state = 'warn'; s.t = 0; audio.whoosh(); }
        }
      } else if (s.state === 'warn') {
        s.t += dt;
        if (s.t >= s.warn) { s.state = 'out'; s.t = 0; audio.whoosh(); }
      } else if (s.state === 'out') {
        s.t += dt;
        k = s.outTime > 0 ? s.t / s.outTime : 1;
        if (k >= 1) { k = 1; s.state = 'hold'; s.t = 0; }
        s.p = easeOut(k);
      } else if (s.state === 'hold') {
        s.t += dt;
        if (s.t >= s.hold) { s.state = 'back'; s.t = 0; }
      } else if (s.state === 'back') {
        s.t += dt;
        k = s.back > 0 ? 1 - s.t / s.back : 0;
        if (k <= 0) { k = 0; s.state = 'idle'; s.t = 0; s.autoT = 0; }
        s.p = easeOut(k);
      }
      s.x = s.x0 + s.dx * s.p;
      s.y = s.y0 + s.dy * s.p;
      s.pdx = s.x - oldx;
      s.pdy = s.y - oldy;
    }
  }

  function armPushers(prev, cur) {
    var L = G.L, i, s;
    for (i = 0; i < L.pushers.length; i++) {
      s = L.pushers[i];
      if (s.state === 'idle' && !s.auto && !s.armed && crossX(s.triggerX, prev, cur)) {
        s.armed = true;
        s.state = 'warn';
        s.t = 0;
        audio.whoosh();
      }
    }
  }

  function updateMovers(dt) {
    var L = G.L, i, m, ph, nx, ny;
    for (i = 0; i < L.movers.length; i++) {
      m = L.movers[i];
      m.pdx = 0; m.pdy = 0;
      if (m.gone) {
        if (m.vanish && m.rt !== undefined) {
          m.rt -= dt;
          if (m.rt <= 0) {
            m.gone = false; m.rt = undefined; m.vt = 0; m.falling = false; m.vy = 0;
            m.x = m.x0; m.y = m.y0;
          }
        }
        continue;
      }
      if (m.fall && m.falling) {
        m.vy += 1700 * dt;
        m.y += m.vy * dt;
        if (m.y > H + 50) m.gone = true;
        continue;
      }
      if (m.vanish || m.fall) {
        if (G.p && G.p.support === m) {
          m.vt += dt;
          if (m.vt > (m.fall ? 0.2 : 0.36)) {
            if (m.fall) { m.falling = true; m.vy = 30; audio.pop(); }
            else { m.gone = true; m.rt = 1.8; audio.pop(); }
          }
        }
        continue;
      }
      if (typeof m.t !== 'number') m.t = -Math.PI / 2 - (m.phase || 0);
      ph = m.t;
      m.t = ph + dt * m.speed;
      if (m.axis === 'y') {
        nx = m.x0;
        ny = m.y0 - (Math.sin(m.t + m.phase) + 1) / 2 * m.amp;
      } else {
        nx = m.x0 + (Math.sin(m.t + m.phase) + 1) / 2 * m.amp;
        ny = m.y0;
      }
      m.pdx = nx - m.x;
      m.pdy = ny - m.y;
      m.x = nx; m.y = ny;
    }
  }

  function updateSaws(dt) {
    var L = G.L, i, s;
    for (i = 0; i < L.saws.length; i++) {
      s = L.saws[i];
      s.sawTime = (s.sawTime || 0) + dt;
      if (s.chase) {
        if (s.active === false) {
          if (G.p && G.p.x + G.p.w / 2 >= s.triggerX) {
            s.active = true;
            showMsg('AARI BHAAG RAHI HAI!');
            audio.buzz();
          } else {
            continue;
          }
        }
        s.x += s.chaseSpeed * dt;
        s.y = s.y0 + Math.sin(s.sawTime * 3) * 4;
      } else if (s.orbit) {
        s.angle = (s.angle || 0) + s.speed * dt;
        s.x = s.x0 + Math.cos(s.angle) * s.orbit;
        s.y = s.y0 + Math.sin(s.angle) * s.orbit;
      } else if (s.axis === 'y') {
        s.y = s.y0 + Math.sin(s.sawTime * s.speed + s.phase) * s.amp;
      } else {
        s.x = s.x0 + Math.sin(s.sawTime * s.speed + s.phase) * s.amp;
      }
    }
  }

  function updatePortals(dt) {
    var L = G.L, i, p;
    for (i = 0; i < L.portals.length; i++) {
      p = L.portals[i];
      p.spin = (p.spin || 0) + dt * 2.2;
      if (p.cooldown > 0) p.cooldown -= dt;
      if (p.vx) {
        p.x += p.vx * dt;
        if (p.minX !== undefined && p.x < p.minX) { p.x = p.minX; p.vx = Math.abs(p.vx); }
        if (p.maxX !== undefined && p.x + p.w > p.maxX) { p.x = p.maxX - p.w; p.vx = -Math.abs(p.vx); }
      }
    }
  }

  function updateDoor(dt) {
    var L = G.L, d = L.doorObj, dx, dy, dist, step, i, f;
    for (i = 0; i < L.fakeDoors.length; i++) {
      f = L.fakeDoors[i];
      if (f.dead) f.t += dt;
    }
    if (d.patrol) {
      d.x += d.patrol.dir * d.patrol.speed * dt;
      if (d.x <= d.patrol.min) { d.x = d.patrol.min; d.patrol.dir = 1; }
      if (d.x + d.w >= d.patrol.max) { d.x = d.patrol.max - d.w; d.patrol.dir = -1; }
      d.tx = d.x;
    }
    if (d.teleport) {
      burst(d.x + d.w / 2, d.y + d.h / 2, L.pal.accent, 10, 90);
      d.x = d.tx; d.y = d.ty;
      d.teleport = false;
      d.moving = false;
      audio.whoosh();
    } else if (d.moving) {
      dx = d.tx - d.x; dy = d.ty - d.y;
      dist = Math.sqrt(dx * dx + dy * dy);
      step = 210 * dt;
      if (dist <= step) {
        d.x = d.tx; d.y = d.ty; d.moving = false;
      } else {
        d.x += dx / dist * step;
        d.y += dy / dist * step;
      }
    }
    if (d.locked && coinsLeft() === 0) {
      d.locked = false;
      showMsg('DARWAZA KHUL GAYA!');
      audio.good();
      burst(d.x + d.w / 2, d.y + d.h / 2, L.pal.accent, 14, 110);
    }
  }

  function updateTriggers(prev, cur) {
    var L = G.L, i, t, hit;
    for (i = 0; i < L.triggers.length; i++) {
      t = L.triggers[i];
      if (t.done || t.touch) continue;
      hit = (prev < t.x && cur >= t.x);
      if (!hit && t.both && prev > t.x && cur <= t.x) hit = true;
      if (hit) {
        t.done = true;
        try { t.fn(L); } catch (e) {}
      }
    }
  }

  function collideX() {
    var L = G.L, p = G.p, i, s, box;
    for (i = 0; i < L.solids.length; i++) {
      s = L.solids[i];
      if (s.kind === 'ground' || s.kind === 'tile') continue;
      if (!overlap(p.x, p.y, p.w, p.h, s)) continue;
      if (L.flappy && (s.kind === 'wall' || s.kind === 'ledge')) { die('pipe'); return; }
      if (p.vx > 0) p.x = s.x - p.w;
      else if (p.vx < 0) p.x = s.x + s.w;
      else {
        if (p.x + p.w / 2 < s.x + s.w / 2) p.x = s.x - p.w;
        else p.x = s.x + s.w;
      }
      p.vx = 0;
    }
    for (i = 0; i < L.pushers.length; i++) {
      box = pusherBox(L.pushers[i]);
      if (!box || !overlap(p.x, p.y, p.w, p.h, box)) continue;
      if (p.vx > 0) p.x = box.x - p.w;
      else if (p.vx < 0) p.x = box.x + box.w;
      else {
        if (p.x + p.w / 2 < box.x + box.w / 2) p.x = box.x - p.w;
        else p.x = box.x + box.w;
      }
      p.vx = 0;
    }
  }

  function collideY(prevBottom, prevTop) {
    var L = G.L, p = G.p, i, s, m;
    for (i = 0; i < L.solids.length; i++) {
      s = L.solids[i];
      if (!overlap(p.x, p.y, p.w, p.h, s)) continue;
      if ((s.kind === 'ground' || s.kind === 'tile') && holeAt(p.x + p.w / 2)) continue;
      if (p.vy > 0) {
        p.y = s.y - p.h; p.vy = 0;
        if (L.gravity > 0) { p.onGround = true; p.support = s; }
      } else if (p.vy < 0) {
        p.y = s.y + s.h; p.vy = 0;
        if (L.gravity < 0) { p.onGround = true; p.support = s; }
      }
    }
    for (i = 0; i < L.pushers.length; i++) {
      s = pusherBox(L.pushers[i]);
      if (!s || !overlap(p.x, p.y, p.w, p.h, s)) continue;
      if (p.vy > 0) { p.y = s.y - p.h; p.vy = 0; if (L.gravity > 0) { p.onGround = true; p.support = L.pushers[i]; } }
      else if (p.vy < 0) { p.y = s.y + s.h; p.vy = 0; if (L.gravity < 0) { p.onGround = true; p.support = L.pushers[i]; } }
    }
    for (i = 0; i < L.movers.length; i++) {
      m = L.movers[i];
      if (m.gone || !overlap(p.x, p.y, p.w, p.h, m)) continue;
      if (L.gravity > 0) {
        if (p.vy >= 0 && prevBottom <= m.y + 10) {
          p.y = m.y - p.h; p.vy = 0; p.onGround = true; p.support = m;
        }
      } else {
        if (p.vy <= 0 && prevTop >= m.y + m.h - 10) {
          p.y = m.y + m.h; p.vy = 0; p.onGround = true; p.support = m;
        }
      }
    }
  }

  function rectBlocked(x, y, w, h) {
    var L = G.L, i, s;
    for (i = 0; i < L.solids.length; i++) {
      s = L.solids[i];
      if (overlap(x, y, w, h, s)) return true;
    }
    for (i = 0; i < L.pushers.length; i++) {
      s = pusherBox(L.pushers[i]);
      if (s && overlap(x, y, w, h, s)) return true;
    }
    return false;
  }

  function setPlayerScale(sc) {
    var p = G.p, bottom = p.y + p.h, cx = p.x + p.w / 2;
    var nw = Math.round(PW * sc), nh = Math.round(PH * sc);
    var nx = Math.round(cx - nw / 2), ny = bottom - nh;
    if (sc > 1 && rectBlocked(nx + 1, ny + 1, nw - 2, nh - 2)) {
      die('squash');
      showMsg('BADE HO GAYE — AUR PHAS GAYE!');
      return false;
    }
    p.x = nx; p.y = ny; p.w = nw; p.h = nh; p.scale = sc;
    p.onGround = false;
    burst(cx, bottom, G.L.pal.accent, 8, 60);
    audio.flip();
    return true;
  }

  function playerStep(dt) {
    var L = G.L, p = G.p, grav = L.gravity, dir = 0, axis = L.flip ? -1 : 1;
    var max = MOVE, acc, fr, jumped = false, i;
    /* ride moving platforms from the previous frame */
    if (p.support && p.support.kind === 'mover' && !p.support.gone) {
      p.x += p.support.pdx;
      p.y += p.support.pdy;
    }
    if (L.flappy) {
      p.vx = L.autoRun * L.autoDir;
      if (input.jumpPressed) { p.vy = -305; sfxJump(); }
      input.jumpPressed = false;
      p.vy += 900 * dt;
      p.vy = Math.min(p.vy, 330);
      G.facing = L.autoDir;
    } else {
      if (input.jumpPressed) { p.buffer = BUFFER; input.jumpPressed = false; }
      p.buffer = Math.max(0, p.buffer - dt);
      p.coyote = Math.max(0, p.coyote - dt);
      if (p.buffer > 0 && (p.onGround || p.coyote > 0)) {
        p.vy = -JUMP * grav;
        p.buffer = 0; p.coyote = 0; p.onGround = false; p.support = null;
        p.jumpHeld = true; jumped = true;
        sfxJump();
      }
      if (p.jumpHeld && !input.jump && p.vy * grav < 0) {
        p.vy *= 0.35;
        p.jumpHeld = false;
      }
      if (L.autoRun) {
        p.vx = L.autoRun * L.autoDir;
        G.facing = L.autoDir;
      } else {
        if (input.left) dir -= 1;
        if (input.right) dir += 1;
        dir *= axis;
        acc = p.onGround ? (L.ice ? 430 : ACC) : ACC * 0.82;
        if (dir !== 0) {
          p.vx += dir * acc * dt;
          p.vx = clamp(p.vx, -max * 1.35, max * 1.35);
          G.facing = dir < 0 ? -1 : 1;
        } else {
          fr = p.onGround ? (L.ice ? 270 : FRICTION) : FRICTION * 0.35;
          if (p.vx > 0) p.vx = Math.max(0, p.vx - fr * dt);
          else p.vx = Math.min(0, p.vx + fr * dt);
        }
        if (L.wind) p.vx = clamp(p.vx + L.wind * dt, -255, 255);
        if (!L.wind && Math.abs(p.vx) > max) p.vx = p.vx > 0 ? max : -max;
      }
      p.vx = clamp(p.vx, -262, 262);
      if (L.conveyor && p.onGround) p.x += L.conveyor * dt;
      p.vy += GRAV * grav * dt;
      p.vy = clamp(p.vy, -MAXFALL, MAXFALL);
    }
    p.x += p.vx * dt;
    collideX();
    if (G.dead) return;
    p.onGround = false;
    p.support = null;
    var prevBottom = p.y + p.h, prevTop = p.y;
    p.y += p.vy * dt;
    collideY(prevBottom, prevTop);
    if (p.onGround) {
      p.coyote = COYOTE;
      p.jumpHeld = false;
      if (!p.wasGround && !L.flappy) {
        sfxLand();
        p.landT = 0.15;
        burst(p.x + p.w / 2, p.y + p.h, L.pal.dust, 4, 40);
      }
    }
    p.wasGround = p.onGround;
    if (p.landT > 0) p.landT -= dt;
    /* wrap the world */
    if (L.wrapX) {
      if (p.x > W) p.x = -p.w;
      else if (p.x + p.w < 0) p.x = W;
    }
    if (L.wrapY) {
      if (p.y > H) p.y = -p.h;
      else if (p.y + p.h < 0) p.y = H;
    }
    /* push out of pushers, or get crushed */
    for (i = 0; i < L.pushers.length; i++) {
      var s = L.pushers[i], box = pusherBox(s);
      if (!box || !overlap(p.x, p.y, p.w, p.h, box)) continue;
      p.x += s.pdx; p.y += s.pdy;
      if (overlap(p.x, p.y, p.w, p.h, box)) { die('crush'); showMsg('CRUSH HO GAYE!'); return; }
    }
    /* falls */
    if (p.y > H + 26 || p.y < -110) { die('fall'); return; }
    if (L.flappy && p.x > W - 8) { die('missed'); return; }
  }

  function interactions() {
    var L = G.L, p = G.p, i, s, c, d, dx, dy, other, k;
    /* coins */
    for (i = 0; i < L.coins.length; i++) {
      c = L.coins[i];
      if (c.got) continue;
      dx = c.x - (p.x + p.w / 2);
      dy = c.y - (p.y + p.h / 2);
      if (dx * dx + dy * dy < (c.r + 10) * (c.r + 10)) {
        c.got = true;
        G.coinsGot++;
        sfxCoin();
        burst(c.x, c.y, '#ffd166', 8, 90);
        floater(c.x, c.y - 8, '+2', '#ffd166');
        if (L.doorObj.locked && coinsLeft() === 0) {
          L.doorObj.locked = false;
          showMsg('DARWAZA KHUL GAYA!');
          audio.good();
        }
      }
    }
    /* springs */
    for (i = 0; i < L.springs.length; i++) {
      s = L.springs[i];
      if (overlap(p.x, p.y, p.w, p.h, { x: s.x, y: s.y - 6, w: s.w, h: s.h + 12 }) && p.vy * L.gravity >= 0) {
        p.vy = -s.power * L.gravity;
        p.onGround = false;
        p.jumpHeld = false;
        s.anim = 0.28;
        sfxSpring();
        burst(s.x + s.w / 2, s.y, L.pal.accent, 6, 80);
      }
    }
    /* scale pads */
    for (i = 0; i < L.scalePads.length; i++) {
      s = L.scalePads[i];
      if (!p.onGround || L.gravity < 0) continue;
      if (p.x + p.w / 2 < s.x || p.x + p.w / 2 > s.x + s.w) continue;
      if (Math.abs((p.y + p.h) - (s.y + s.h)) > 15) continue;
      if (s.small && p.scale > 0.8) { setPlayerScale(0.62); s.anim = 0.3; }
      else if (!s.small && p.scale < 0.9) { setPlayerScale(1); s.anim = 0.3; }
      if (G.dead) return;
    }
    /* portals */
    for (i = 0; i < L.portals.length; i++) {
      s = L.portals[i];
      if (s.cooldown > 0) continue;
      if (!overlap(p.x, p.y, p.w, p.h, { x: s.x + 3, y: s.y + 3, w: s.w - 6, h: s.h - 6 })) continue;
      other = null;
      for (k = 0; k < L.portals.length; k++) {
        if (k !== i && L.portals[k].pair === s.pair) { other = L.portals[k]; break; }
      }
      if (!other) continue;
      burst(p.x + p.w / 2, p.y + p.h / 2, s.color, 12, 110);
      p.x = other.x + other.w / 2 - p.w / 2;
      p.y = other.y + other.h - p.h - 2;
      p.vx = 0; p.vy = 0;
      s.cooldown = 0.55; other.cooldown = 0.55;
      burst(p.x + p.w / 2, p.y + p.h / 2, other.color, 12, 110);
      sfxPortal();
      break;
    }
    /* fake doors */
    for (i = 0; i < L.fakeDoors.length; i++) {
      s = L.fakeDoors[i];
      if (s.dead) continue;
      if (overlap(p.x + 4, p.y + 4, p.w - 8, p.h - 8, s)) {
        s.dead = true;
        s.t = 0;
        G.shake = Math.max(G.shake, 0.3);
        showMsg('DHOKA! NAKLI DARWAZA!');
        sfxCrush();
        burst(s.x + s.w / 2, s.y + s.h / 2, L.pal.dust, 14, 100);
      }
    }
    if (G.dead) return;
    /* hazards */
    for (i = 0; i < L.spikes.length; i++) {
      s = L.spikes[i];
      if (overlap(p.x + 3, p.y + 3, p.w - 6, p.h - 4, s)) { die('spikes'); return; }
    }
    for (i = 0; i < L.popspikes.length; i++) {
      s = L.popspikes[i];
      if (s.state !== 'out') continue;
      if (overlap(p.x + 3, p.y + 3, p.w - 6, p.h - 4, { x: s.x, y: s.y - s.h, w: s.w, h: s.h })) { die('popspike'); return; }
    }
    for (i = 0; i < L.saws.length; i++) {
      s = L.saws[i];
      if (s.chase && s.active === false) continue;
      dx = clamp(s.x, p.x, p.x + p.w) - s.x;
      dy = clamp(s.y, p.y, p.y + p.h) - s.y;
      if (dx * dx + dy * dy < (s.r - 1) * (s.r - 1)) { die('saw'); return; }
    }
    if (L.chase && L.chase.active) {
      if (overlap(p.x + 2, p.y + 2, p.w - 4, p.h - 4, L.chase)) { die('chase'); return; }
    }
    /* the real door */
    d = L.doorObj;
    if (!d.hidden && overlap(p.x + 3, p.y + 3, p.w - 6, p.h - 4,
        { x: d.x + 3, y: d.y + 2, w: d.w - 6, h: d.h - 2 })) {
      if (d.locked || coinsLeft() > 0 && L.doorNeedCoins) {
        if (G.msgT <= 0) {
          showMsg('LOCKED — ' + coinsLeft() + ' COINS BAAKI!');
          audio.buzz();
        }
      } else {
        completeCurrent();
      }
    }
  }

  function updateTimers(dt) {
    var L = G.L;
    if (L.gravityEvery) {
      L.gravityTimer = (L.gravityTimer || 0) + dt;
      if (L.gravityTimer >= L.gravityEvery) {
        L.gravityTimer = 0;
        L.gravity = -L.gravity;
        L.eventMsg = 'GRAVITY PALTI!';
      }
    }
    if (L.flipEvery) {
      L.flipTimer = (L.flipTimer || 0) + dt;
      if (L.flipTimer >= L.flipEvery) {
        L.flipTimer = 0;
        L.flip = !L.flip;
        L.eventMsg = 'CONTROLS ULTE!';
      }
    }
    if (L.introT > 0) L.introT -= dt;
  }

  function updateFx(dt) {
    var i;
    for (i = G.parts.length - 1; i >= 0; i--) {
      var q = G.parts[i];
      q.life -= dt;
      if (q.life <= 0) { G.parts.splice(i, 1); continue; }
      q.vy += 420 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }
    for (i = G.floats.length - 1; i >= 0; i--) {
      G.floats[i].life -= dt;
      G.floats[i].y -= 34 * dt;
      if (G.floats[i].life <= 0) G.floats.splice(i, 1);
    }
  }

  function updatePlay(dt) {
    var L = G.L, p = G.p;
    if (!L || !p) return;
    if (G.tapJump > 0) {
      G.tapJump -= dt;
      if (G.tapJump <= 0) input.jump = false;
    }
    if (G.introT > 0) G.introT -= dt;
    if (G.msgT > 0) G.msgT -= dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2.2);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.9);
    if (G.dead) {
      G.deadT -= dt;
      updateFx(dt);
      if (G.deadT <= 0) respawn();
      return;
    }
    if (G.won) {
      G.wonT -= dt;
      updateFx(dt);
      if (G.wonT <= 0) finishLevel();
      return;
    }
    if (G.introHint && G.introT > 0.9) { updateFx(dt); return; }
    L.t += dt;
    G.levelTime += dt;
    updateTimers(dt);
    updateSlideSpikes(dt);
    updateMovingPit(dt);
    updateTrapdoors(dt);
    updatePushers(dt);
    updateMovers(dt);
    updateSaws(dt);
    updatePortals(dt);
    updateDoor(dt);
    if (L.chase) {
      if (!L.chase.active && p.x + p.w / 2 >= L.chase.triggerX) {
        L.chase.active = true;
        showMsg('BHAAGO! DEEWAR AA RAHI HAI!');
        audio.buzz();
      }
      if (L.chase.active) L.chase.x += L.chase.speed * dt;
    }
    var before = G.prevCx;
    playerStep(dt);
    if (G.dead) { G.prevCx = p.x + p.w / 2; updateFx(dt); return; }
    var now = p.x + p.w / 2;
    updateTriggers(before, now);
    armTrapdoors(before, now);
    armPushers(before, now);
    updatePopspikes(dt, before, now);
    if (L.eventMsg) {
      showMsg(L.eventMsg);
      L.eventMsg = '';
      audio.flip();
    }
    interactions();
    G.prevCx = now;
    updateFx(dt);
  }

  /* ---------------- drawing: playfield ---------------- */
  function drawSolid(g, s, pal) {
    if (s.x > W + 30 || s.x + s.w < -30 || s.y > H + 30 || s.y + s.h < -30) return;
    var groundish = s.kind === 'ground' || s.kind === 'tile' || s.kind === 'ledge';
    g.fillStyle = groundish ? pal.ground : pal.wall;
    g.fillRect(s.x, s.y, s.w, s.h);
    if (s.kind === 'ceil') {
      g.fillStyle = pal.groundEdge;
      g.fillRect(s.x, s.y + s.h - 3, s.w, 3);
    } else {
      g.fillStyle = pal.groundEdge;
      g.fillRect(s.x, s.y, s.w, 3);
    }
    g.fillStyle = 'rgba(0,0,0,0.15)';
    var i;
    if (s.kind === 'wall') {
      g.fillRect(s.x, s.y, 2, s.h);
      for (i = s.y + 28; i < s.y + s.h; i += 28) g.fillRect(s.x, i, s.w, 1);
    } else {
      for (i = s.x + 24; i < s.x + s.w; i += 24) g.fillRect(i, s.y, 1, s.h);
      for (i = s.y + 28; i < s.y + s.h; i += 28) g.fillRect(s.x, i, s.w, 1);
    }
    g.strokeStyle = 'rgba(0,0,0,0.22)';
    g.lineWidth = 1;
    g.strokeRect(s.x + 0.5, s.y + 0.5, Math.max(0, s.w - 1), Math.max(0, s.h - 1));
  }

  function drawPit(g, x, w, pal) {
    if (w <= 0 || x > W || x + w < 0) return;
    g.fillStyle = '#10020a';
    g.fillRect(x, GROUND, w, H - GROUND);
    g.fillStyle = pal.shadow;
    g.fillRect(x, GROUND, 2, H - GROUND);
    g.fillRect(x + w - 2, GROUND, 2, H - GROUND);
    g.fillStyle = pal.wall;
    var i;
    for (i = 0; i < w - 4; i += 8) {
      g.beginPath();
      g.moveTo(x + 2 + i, GROUND);
      g.lineTo(x + Math.min(w - 2, 6 + i), GROUND + 5);
      g.lineTo(x + 2 + i, GROUND + 5);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(255,120,80,0.08)';
    g.fillRect(x + 2, GROUND + 7, w - 4, 4);
  }

  function drawTrapdoor(g, td, pal) {
    if (td.open) return;
    var shake = td.armed ? Math.sin(G.t * 52) * 1.6 : 0;
    var x = td.x + shake, y = GROUND, w = td.w;
    g.fillStyle = pal.wall;
    g.fillRect(x, y, w, 9);
    g.fillStyle = pal.spikeEdge;
    g.fillRect(x, y, w, 2);
    g.fillStyle = 'rgba(0,0,0,0.30)';
    g.fillRect(x, y + 4, w, 1);
    g.fillRect(x + w / 2 - 1, y, 2, 9);
    if (td.armed) {
      g.fillStyle = pal.accent;
      g.fillRect(x + 3, y + 2, 2, 1);
      g.fillRect(x + w - 5, y + 2, 2, 1);
      g.fillStyle = 'rgba(255,209,102,0.30)';
      g.fillRect(x, y - 2, w, 2);
    }
  }

  function drawSpikeTooth(g, x, y, w, h, dir, pal) {
    g.beginPath();
    if (dir === 'up') {
      g.moveTo(x, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w / 2, y);
    } else if (dir === 'down') {
      g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w / 2, y + h);
    } else if (dir === 'left') {
      g.moveTo(x + w, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h / 2);
    } else {
      g.moveTo(x, y); g.lineTo(x, y + h); g.lineTo(x + w, y + h / 2);
    }
    g.closePath();
    g.fillStyle = pal.spike;
    g.fill();
    g.strokeStyle = pal.spikeEdge;
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.18)';
    if (dir === 'up') g.fillRect(x + w / 2 - 1, y + 2, 1, h - 3);
    else if (dir === 'down') g.fillRect(x + w / 2 - 1, y + 1, 1, h - 3);
  }

  function drawSpikeGroup(g, s, pal) {
    var horiz = s.dir === 'up' || s.dir === 'down';
    var len = horiz ? s.w : s.h;
    var n = Math.max(1, Math.round(len / 12));
    var step = len / n, i;
    for (i = 0; i < n; i++) {
      if (horiz) drawSpikeTooth(g, s.x + i * step, s.y, step, s.h, s.dir, pal);
      else drawSpikeTooth(g, s.x, s.y + i * step, s.w, step, s.dir, pal);
    }
  }

  function drawSpring(g, s, pal) {
    var comp = s.anim > 0 ? Math.sin(s.anim / 0.28 * Math.PI) * 3 : 0;
    var x = s.x, y = s.y + comp, w = s.w;
    g.fillStyle = pal.wall;
    g.fillRect(x, y + s.h - 3, w, 3);
    g.strokeStyle = pal.spikeEdge;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + 3, y + s.h - 4);
    var i, zig = 4, seg = (s.h - 4) / zig;
    for (i = 0; i < zig; i++) {
      g.lineTo(i % 2 ? x + w - 4 : x + 3, y + s.h - 4 - (i + 1) * seg);
    }
    g.stroke();
    g.fillStyle = pal.accent;
    g.fillRect(x + 1, y - 2, w - 2, 4);
    g.strokeStyle = pal.spikeEdge;
    g.lineWidth = 1;
    g.strokeRect(x + 1.5, y - 1.5, w - 3, 3);
    if (s.anim > 0) {
      g.fillStyle = 'rgba(255,209,102,0.55)';
      g.fillRect(x + 4, y - 10 - comp, 2, 6);
      g.fillRect(x + w - 7, y - 13 - comp, 2, 9);
    }
  }

  function drawCoin(g, c, pal, t) {
    if (c.got) return;
    var y = c.y + Math.sin(t * 4 + c.x * 0.12) * 2;
    g.fillStyle = '#8a4b00';
    g.beginPath(); g.arc(c.x, y, c.r + 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd166';
    g.beginPath(); g.arc(c.x, y, c.r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffe9a8';
    g.fillRect(c.x - 2, y - c.r + 2, 2, c.r * 2 - 4);
    g.fillStyle = '#a35b00';
    g.fillRect(c.x + 1, y - 4, 2, 8);
  }

  function drawPortal(g, s, t) {
    var cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    g.save();
    g.translate(cx, cy);
    g.save();
    g.scale(0.72, 1);
    g.strokeStyle = s.color;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, s.w / 2, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(0, 0, s.w / 2 - 4, s.spin, s.spin + 3.5);
    g.stroke();
    g.fillStyle = '#1a0312';
    g.beginPath();
    g.arc(0, 0, s.w / 2 - 7, 0, Math.PI * 2);
    g.fill();
    var i, a;
    for (i = 0; i < 3; i++) {
      a = t * 2 + i * 2.1;
      g.fillStyle = s.color;
      g.fillRect(Math.cos(a) * 5 - 1, Math.sin(a) * 7 - 1, 2, 2);
    }
    g.restore();
  }

  function drawMover(g, m, pal, t) {
    if (m.gone) return;
    var alpha = 1;
    if (m.vanish && m.vt > 0) alpha = Math.sin(t * 45) > 0 ? 0.55 : 1;
    g.globalAlpha = alpha;
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(m.x + 3, m.y + 4, m.w, m.h);
    g.fillStyle = pal.wall;
    g.fillRect(m.x, m.y, m.w, m.h);
    g.fillStyle = pal.groundEdge;
    g.fillRect(m.x, m.y, m.w, 3);
    g.fillStyle = 'rgba(255,255,255,0.13)';
    g.fillRect(m.x + 3, m.y + 5, m.w - 6, 1);
    g.fillStyle = pal.spikeEdge;
    g.fillRect(m.x + 4, m.y + m.h / 2 - 1, 2, 2);
    g.fillRect(m.x + m.w - 6, m.y + m.h / 2 - 1, 2, 2);
    if (m.vanish && m.vt > 0) {
      g.fillStyle = pal.accent;
      g.fillRect(m.x + m.w / 2 - 1, m.y - 7, 2, 4);
    }
    g.globalAlpha = 1;
  }

  function drawPusher(g, s, pal, t) {
    if (s.state === 'warn') {
      g.strokeStyle = pal.accent;
      g.lineWidth = 2;
      g.globalAlpha = 0.55 + Math.sin(t * 28) * 0.35;
      g.strokeRect(s.x0 + 1, Math.max(-10, s.y0) + 1, s.w - 2, s.h - 2);
      g.globalAlpha = 1;
      var wx = s.x0 + s.w / 2, wy = Math.max(14, s.y0 + 8);
      ptext(g, '!', wx, wy - 8, 2, pal.accent, 'center');
    }
    if (s.p <= 0.015) return;
    g.fillStyle = 'rgba(0,0,0,0.24)';
    g.fillRect(s.x + 3, s.y + 4, s.w, s.h);
    g.fillStyle = '#4a1420';
    g.fillRect(s.x, s.y, s.w, s.h);
    g.fillStyle = pal.spikeEdge;
    g.fillRect(s.x, s.y, s.w, 3);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    var i;
    for (i = 0; i < s.w + s.h; i += 18) {
      g.beginPath();
      g.moveTo(s.x + i, s.y);
      g.lineTo(s.x + i + 8, s.y);
      g.lineTo(s.x + i - 4, s.y + s.h);
      g.lineTo(s.x + i - 12, s.y + s.h);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = pal.accent;
    g.globalAlpha = 0.35;
    g.lineWidth = 2;
    g.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
    g.globalAlpha = 1;
  }

  function drawSaw(g, s, pal) {
    if (s.chase && s.active === false) return;
    var r = s.r, i, a, rr, x, y;
    g.save();
    g.translate(s.x, s.y);
    g.rotate(s.sawTime * 4);
    g.beginPath();
    for (i = 0; i < 16; i++) {
      a = i * Math.PI / 8;
      rr = i % 2 ? r * 0.64 : r;
      x = Math.cos(a) * rr; y = Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.fillStyle = pal.spike;
    g.fill();
    g.strokeStyle = pal.spikeEdge;
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = pal.spikeEdge;
    g.beginPath(); g.arc(0, 0, r * 0.32, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1a0208';
    g.beginPath(); g.arc(0, 0, r * 0.16, 0, Math.PI * 2); g.fill();
    g.restore();
    if (s.chase) {
      g.fillStyle = 'rgba(255,77,109,0.18)';
      g.fillRect(s.x - r - 18, s.y - 2, 16, 4);
      g.fillRect(s.x - r - 34, s.y - 7, 12, 3);
    }
  }

  function drawChase(g, c, pal) {
    if (!c.active) return;
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(c.x + 3, c.y + 4, c.w, c.h);
    g.fillStyle = pal.wall;
    g.fillRect(c.x, c.y, c.w, c.h);
    g.fillStyle = pal.spikeEdge;
    g.fillRect(c.x, c.y, c.w, 3);
    var i;
    g.fillStyle = pal.spike;
    for (i = 0; i < c.h - 8; i += 12) {
      g.beginPath();
      g.moveTo(c.x + c.w, c.y + 4 + i);
      g.lineTo(c.x + c.w, c.y + 12 + i);
      g.lineTo(c.x + c.w + 10, c.y + 8 + i);
      g.closePath();
      g.fill();
    }
    drawSkull(g, c.x + c.w / 2 - 6, c.y + 9, 12, pal.text, pal.wall);
  }

  function drawDoor(g, d, L) {
    if (d.hidden) return;
    var pal = L.pal, cx = d.x + d.w / 2, cy = d.y + d.h / 2;
    if (!d.locked) {
      g.fillStyle = pal.doorGlow;
      g.globalAlpha = 0.10 + Math.sin(L.t * 3) * 0.035;
      g.beginPath();
      g.arc(cx, cy, 32 + Math.sin(L.t * 3) * 2, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
    drawTomb(g, d.x + 3, d.y + 3, d.w, d.h, pal.shadow, null, 1);
    drawTomb(g, d.x, d.y, d.w, d.h, pal.doorEdge, null, 1);
    drawTomb(g, d.x + 3, d.y + 3, d.w - 6, d.h - 4, d.locked ? '#4a1a25' : pal.door, pal.doorEdge, 2);
    if (!d.locked) {
      drawTomb(g, d.x + 7, d.y + 6, d.w - 14, d.h - 10, null, 'rgba(255,255,255,0.45)', 1);
      g.fillStyle = pal.doorEdge;
      g.fillRect(cx - 1, d.y + d.h - 15, 2, 4);
    } else {
      g.strokeStyle = pal.accent;
      g.lineWidth = 2;
      g.strokeRect(cx - 6, d.y + d.h / 2 - 3, 12, 10);
      g.beginPath();
      g.arc(cx, d.y + d.h / 2 - 3, 4, Math.PI, 0);
      g.stroke();
      g.fillStyle = pal.accent;
      g.fillRect(cx - 1, d.y + d.h / 2 + 1, 2, 3);
    }
    if (d.moving) {
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(d.x - 7, d.y + 10); g.lineTo(d.x - 2, d.y + 10);
      g.moveTo(d.x - 10, d.y + 18); g.lineTo(d.x - 3, d.y + 18);
      g.moveTo(d.x - 6, d.y + 26); g.lineTo(d.x - 1, d.y + 26);
      g.stroke();
    }
    var ay = d.y - 14 + Math.sin(L.t * 4) * 2;
    g.fillStyle = pal.accent;
    g.beginPath();
    g.moveTo(cx, ay + 7);
    g.lineTo(cx - 5, ay);
    g.lineTo(cx + 5, ay);
    g.closePath();
    g.fill();
  }

  function drawFakeDoor(g, f, L) {
    if (f.dead && f.t > 0.55) return;
    var pal = L.pal, cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    g.save();
    if (f.dead) {
      g.translate(cx, f.y + f.h);
      g.rotate(Math.min(1.35, f.t * 2.6));
      g.translate(-cx, -(f.y + f.h));
      g.globalAlpha = Math.max(0, 1 - f.t * 1.7);
    } else {
      g.translate(Math.sin(L.t * 17) * (Math.sin(L.t * 2.3) > 0.7 ? 1.5 : 0), 0);
    }
    drawTomb(g, f.x + 3, f.y + 3, f.w, f.h, pal.shadow, null, 1);
    drawTomb(g, f.x, f.y, f.w, f.h, pal.doorEdge, null, 1);
    drawTomb(g, f.x + 3, f.y + 3, f.w - 6, f.h - 4, '#d7c4c0', pal.doorEdge, 2);
    g.fillStyle = '#5a1a20';
    g.fillRect(cx - 1, f.y + 12, 2, f.h - 22);
    g.fillStyle = 'rgba(20,2,6,0.18)';
    g.fillRect(f.x + 4, f.y + 8, f.w - 8, 2);
    g.restore();
  }

  function drawPlayer(g) {
    var p = G.p, L = G.L;
    if (!p) return;
    var ww = p.w, hh = p.h, feetY = p.y + p.h, cxp = p.x + p.w / 2;
    if (p.onGround) {
      g.save();
      g.globalAlpha = 0.28;
      g.fillStyle = '#10020a';
      g.beginPath();
      g.ellipse ? g.ellipse(cxp, feetY + 1, ww * 0.62, 2.6, 0, 0, Math.PI * 2) : g.arc(cxp, feetY + 1, ww * 0.55, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    var sx = 1, sy = 1;
    if (p.landT > 0) { var k = p.landT / 0.15; sx = 1 + 0.12 * k; sy = 1 - 0.13 * k; }
    else if (!p.onGround && p.vy * L.gravity < 0) { sx = 0.95; sy = 1.06; }
    g.save();
    g.translate(cxp, feetY);
    g.scale(sx, sy);
    var bodyW = ww * 0.62, bodyH = hh * 0.42;
    var headW = ww * 0.78, headH = hh * 0.36;
    var run = Math.abs(p.vx) > 8 ? Math.sin(L.t * 19) : 0;
    /* legs */
    g.fillStyle = '#1b030c';
    g.fillRect(-ww * 0.30, -hh * 0.22 + (run > 0 ? 1 : 0), ww * 0.2, hh * 0.22);
    g.fillRect(ww * 0.10, -hh * 0.22 + (run < 0 ? 1 : 0), ww * 0.2, hh * 0.22);
    /* body */
    g.fillStyle = '#2c0714';
    g.fillRect(-bodyW / 2, -hh * 0.60, bodyW, bodyH);
    g.fillStyle = '#3c0d1c';
    g.fillRect(-bodyW / 2 + 2, -hh * 0.58, bodyW - 4, 2);
    /* tiny belt */
    g.fillStyle = '#ffd166';
    g.fillRect(-bodyW / 2 + 1, -hh * 0.35, 2, 2);
    /* head */
    g.fillStyle = '#3a0b1a';
    g.fillRect(-headW / 2, -hh * 0.99, headW, headH);
    g.fillStyle = '#5a1a2a';
    g.fillRect(-headW / 2 + 2, -hh * 0.95, headW - 4, 2);
    /* horns */
    g.fillStyle = '#ffd166';
    g.beginPath();
    g.moveTo(-headW / 2 + 1, -hh * 0.98);
    g.lineTo(-headW / 2 + 4, -hh * 1.14);
    g.lineTo(-headW / 2 + 7, -hh * 0.98);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(headW / 2 - 7, -hh * 0.98);
    g.lineTo(headW / 2 - 4, -hh * 1.14);
    g.lineTo(headW / 2 - 1, -hh * 0.98);
    g.closePath();
    g.fill();
    /* eyes */
    var ex = G.facing * Math.max(1, ww * 0.05);
    var ew = Math.max(2, Math.round(ww * 0.12)), eh = Math.max(2, Math.round(hh * 0.10));
    g.fillStyle = '#ffe9c9';
    g.fillRect(-headW * 0.28 + ex, -hh * 0.86, ew, eh);
    g.fillRect(headW * 0.12 + ex, -hh * 0.86, ew, eh);
    g.fillStyle = '#17020a';
    g.fillRect(-headW * 0.28 + ex + (G.facing > 0 ? 1 : 0), -hh * 0.86, Math.max(1, ew - 1), eh);
    g.fillRect(headW * 0.12 + ex + (G.facing > 0 ? 1 : 0), -hh * 0.86, Math.max(1, ew - 1), eh);
    if (G.dead) {
      g.strokeStyle = '#ffe9c9';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(-headW * 0.30, -hh * 0.9); g.lineTo(-headW * 0.16, -hh * 0.8);
      g.moveTo(-headW * 0.16, -hh * 0.9); g.lineTo(-headW * 0.30, -hh * 0.8);
      g.stroke();
    }
    if (p.scale < 0.8) {
      g.fillStyle = 'rgba(255,209,102,0.25)';
      g.fillRect(-ww / 2, -2, ww, 2);
    }
    g.restore();
  }

  function drawFx(g) {
    var i, q, a;
    for (i = 0; i < G.parts.length; i++) {
      q = G.parts[i];
      a = Math.max(0, q.life / q.max);
      g.globalAlpha = a;
      g.fillStyle = q.color;
      g.fillRect(Math.round(q.x), Math.round(q.y), q.size, q.size);
    }
    g.globalAlpha = 1;
    for (i = 0; i < G.floats.length; i++) {
      q = G.floats[i];
      a = Math.max(0, Math.min(1, q.life * 2));
      g.globalAlpha = a;
      ptext(g, q.txt, q.x + 1, q.y + 1, 2, '#16020a', 'center');
      ptext(g, q.txt, q.x, q.y, 2, q.color, 'center');
    }
    g.globalAlpha = 1;
  }

  function drawHud() {
    var L = G.L, pal = L.pal, g = ctx, i, done, x, y;
    g.fillStyle = 'rgba(16,2,8,0.74)';
    g.fillRect(0, 0, W, 30);
    g.fillStyle = pal.accent;
    g.fillRect(0, 30, W, 2);
    ptext(g, L.tname, 8, 4, 2, pal.text, 'left');
    for (i = 0; i < 5; i++) {
      done = isDone(G.door * 5 + i);
      x = 154 + i * 10; y = 8;
      g.fillStyle = done ? pal.accent : 'rgba(255,244,220,0.18)';
      g.fillRect(x, y, 7, 7);
      if (i === G.idx) {
        g.strokeStyle = pal.accent;
        g.lineWidth = 2;
        g.strokeRect(x - 2, y - 2, 11, 11);
      }
    }
    drawSkull(g, 214, 7, 13, pal.text, pal.hud);
    ptext(g, '' + G.attemptDeaths, 231, 5, 2, pal.text, 'left');
    /* restart icon */
    g.strokeStyle = pal.text;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(291, 15, 6.5, 0.55, 5.25);
    g.stroke();
    g.fillStyle = pal.text;
    g.beginPath();
    g.moveTo(296, 7); g.lineTo(302, 12); g.lineTo(295, 14);
    g.closePath();
    g.fill();
    /* pause icon */
    g.fillStyle = pal.text;
    g.fillRect(318, 7, 4, 12);
    g.fillRect(326, 7, 4, 12);
  }

  function drawIntro() {
    if (G.introT <= 0 || !G.L) return;
    var L = G.L, pal = L.pal, g = ctx;
    var a = Math.min(1, (G.introMax - G.introT) * 5 + 0.03);
    if (G.introT < 0.35) a = Math.min(a, G.introT / 0.35);
    if (a <= 0) return;
    var h = G.introHint ? 98 : 54, y = G.introHint ? 150 : 176;
    g.globalAlpha = a;
    g.fillStyle = 'rgba(18,3,7,0.90)';
    g.fillRect(20, y, W - 40, h);
    g.strokeStyle = pal.accent;
    g.lineWidth = 2;
    g.strokeRect(21, y + 1, W - 42, h - 2);
    ptext(g, L.tname, W / 2, y + 8, 3, pal.accent, 'center');
    ptext(g, 'LEVEL ' + (G.idx + 1) + ' / 5', W / 2, y + 34, 2, pal.text, 'center');
    if (G.introHint) {
      var hint = LD.DOORS[G.door].hint;
      var lines = wrapText(hint, W - 72, 2), i;
      for (i = 0; i < lines.length && i < 2; i++) {
        ptext(g, lines[i], W / 2, y + 56 + i * 16, 2, 'rgba(255,235,215,0.85)', 'center');
      }
    }
    g.globalAlpha = 1;
  }

  function drawBanner() {
    if (!G.msg || G.msgT <= 0) return;
    var g = ctx, pal = G.L.pal;
    var a = Math.min(1, G.msgT * 4);
    g.globalAlpha = a;
    var tw = textWidth(G.msg, 2) + 22;
    if (tw > W - 16) tw = W - 16;
    var x = (W - tw) / 2;
    g.fillStyle = 'rgba(18,3,7,0.92)';
    g.fillRect(x, 36, tw, 22);
    g.strokeStyle = pal.accent;
    g.lineWidth = 2;
    g.strokeRect(x + 1, 37, tw - 2, 20);
    ptext(g, G.msg, W / 2, 41, 2, pal.accent, 'center');
    g.globalAlpha = 1;
  }

  function drawFlash() {
    if (G.flash <= 0) return;
    ctx.fillStyle = 'rgba(200,25,45,' + (G.flash * 0.45) + ')';
    ctx.fillRect(0, 0, W, H);
  }

  function drawPlay() {
    var L = G.L, p = G.p, pal, g = ctx, i, d;
    if (!L || !p) return;
    pal = L.pal;
    g.save();
    if (G.shake > 0) {
      g.translate((Math.random() - 0.5) * G.shake * 18, (Math.random() - 0.5) * G.shake * 18);
    }
    g.drawImage(G.bg, 0, 0);
    for (i = 0; i < L.solids.length; i++) drawSolid(g, L.solids[i], pal);
    /* holes */
    for (i = 0; i < L.trapdoors.length; i++) {
      if (L.trapdoors[i].open) drawPit(g, L.trapdoors[i].x, L.trapdoors[i].w, pal);
    }
    if (L.movingPit && L.movingPit.active) drawPit(g, L.movingPit.x, L.movingPit.w, pal);
    for (i = 0; i < L.trapdoors.length; i++) drawTrapdoor(g, L.trapdoors[i], pal);
    for (i = 0; i < L.spikes.length; i++) drawSpikeGroup(g, L.spikes[i], pal);
    for (i = 0; i < L.popspikes.length; i++) {
      var s = L.popspikes[i];
      var baseY = s.y, hh = s.h;
      if (s.state === 'in') {
        drawSpikeTooth(g, s.x + 2, baseY - 2, s.w - 4, 2, 'up', pal);
      } else if (s.state === 'warn') {
        var wob = Math.sin(G.t * 46) * 1.5;
        drawSpikeTooth(g, s.x + 2 + wob, baseY - 4, s.w - 4, 4, 'up', pal);
        g.fillStyle = pal.accent;
        g.fillRect(s.x + 2, baseY - 8, 2, 2);
        g.fillRect(s.x + s.w - 4, baseY - 8, 2, 2);
      } else {
        drawSpikeGroup(g, { x: s.x, y: baseY - hh, w: s.w, h: hh, dir: 'up' }, pal);
      }
    }
    for (i = 0; i < L.springs.length; i++) drawSpring(g, L.springs[i], pal);
    for (i = 0; i < L.scalePads.length; i++) {
      var sp = L.scalePads[i];
      g.fillStyle = sp.small ? '#5ad1b0' : pal.accent;
      g.fillRect(sp.x, sp.y, sp.w, sp.h);
      g.fillStyle = '#1a0508';
      var ax = sp.x + sp.w / 2;
      for (var k = 0; k < 2; k++) {
        g.beginPath();
        if (sp.small) {
          g.moveTo(ax - 5 + k * 7, sp.y + 2); g.lineTo(ax + k * 7, sp.y + 6); g.lineTo(ax + 5 + k * 7, sp.y + 2);
        } else {
          g.moveTo(ax - 5 + k * 7, sp.y + 6); g.lineTo(ax + k * 7, sp.y + 2); g.lineTo(ax + 5 + k * 7, sp.y + 6);
        }
        g.closePath(); g.fill();
      }
      if (sp.anim > 0) {
        g.fillStyle = 'rgba(255,255,255,0.55)';
        g.fillRect(sp.x + 4, sp.y - 6, 2, 4);
        g.fillRect(sp.x + sp.w - 7, sp.y - 8, 2, 6);
      }
    }
    for (i = 0; i < L.portals.length; i++) drawPortal(g, L.portals[i], L.t);
    for (i = 0; i < L.coins.length; i++) drawCoin(g, L.coins[i], pal, L.t);
    for (i = 0; i < L.movers.length; i++) drawMover(g, L.movers[i], pal, L.t);
    for (i = 0; i < L.pushers.length; i++) drawPusher(g, L.pushers[i], pal, L.t);
    for (i = 0; i < L.fakeDoors.length; i++) drawFakeDoor(g, L.fakeDoors[i], L);
    drawDoor(g, L.doorObj, L);
    for (i = 0; i < L.saws.length; i++) drawSaw(g, L.saws[i], pal);
    if (L.chase) drawChase(g, L.chase, pal);
    drawPlayer(g);
    drawFx(g);
    g.restore();
    drawHud();
    drawIntro();
    drawBanner();
    drawFlash();
  }

  /* ---------------- main loop ---------------- */
  function frame(ts) {
    if (!G.last) G.last = ts;
    var dt = (ts - G.last) / 1000;
    G.last = ts;
    if (!isFinite(dt) || dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;
    G.t += dt;
    G.mapT += dt;
    if (G.mode === 'map') {
      drawMap();
    } else if (G.mode === 'play') {
      if (!Kai.activeOverlay()) updatePlay(dt);
      drawPlay();
    }
    syncTouchUI();
    requestAnimationFrame(frame);
  }

  function boot() {
    wireUI();
    resetMapSelection();
    G.last = 0;
    requestAnimationFrame(frame);
    setTimeout(function () {
      Kai.toast('Darwaza chuno — andar devil hai.');
    }, 450);
  }

  window.LDGame = {
    state: state, G: G, load: loadLevel, enter: enterDoor,
    map: goMap, save: save, missions: openMissions
  };

  boot();
})();
