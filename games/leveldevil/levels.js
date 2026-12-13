/* Level Devil — level builders. ES5, no assets. 16 doors x 5 levels. */
(function (root) {
  'use strict';

  var W = 360, H = 480, GROUND = 432, TILE = 24;
  var PW = 18, PH = 24, DW = 28, DH = 40;

  var PAL = {
    orange: {
      bg: '#c9692f', bg2: '#b95724', ground: '#8d1b09', groundEdge: '#e27a3b',
      wall: '#761004', spike: '#5e0c03', spikeEdge: '#9c200b',
      door: '#d8ebf2', doorEdge: '#5c0d1c', doorGlow: '#fff6d8',
      accent: '#ffd166', text: '#fff3d6', hud: '#2a0703', shadow: '#4f0a02', dust: '#e0a060'
    },
    rust: {
      bg: '#a34a2a', bg2: '#8c3a1f', ground: '#5e1206', groundEdge: '#c9673a',
      wall: '#4a0c03', spike: '#390802', spikeEdge: '#7c1c08',
      door: '#d4e7ef', doorEdge: '#3d0712', doorGlow: '#fff0c8',
      accent: '#ffc857', text: '#ffe9d2', hud: '#240502', shadow: '#350602', dust: '#c98a5a'
    },
    olive: {
      bg: '#8a6a3a', bg2: '#73552a', ground: '#3f2a08', groundEdge: '#b8904a',
      wall: '#302005', spike: '#241503', spikeEdge: '#5e3d10',
      door: '#dcebf0', doorEdge: '#3a2a06', doorGlow: '#fff4cf',
      accent: '#ffd166', text: '#fff1d4', hud: '#1e1603', shadow: '#2a1c03', dust: '#c8a464'
    },
    purple: {
      bg: '#b7a1e4', bg2: '#a68ed6', ground: '#3a0a62', groundEdge: '#d9c8ff',
      wall: '#2c054c', spike: '#230140', spikeEdge: '#5b1a86',
      door: '#d9eef5', doorEdge: '#2d0a45', doorGlow: '#fff8dc',
      accent: '#ffd166', text: '#fff6ff', hud: '#1d0630', shadow: '#25043c', dust: '#cbb6ea'
    },
    violet: {
      bg: '#8f78c4', bg2: '#7d66af', ground: '#260743', groundEdge: '#c2a9f0',
      wall: '#1c0334', spike: '#150129', spikeEdge: '#45146b',
      door: '#d6ecf3', doorEdge: '#1d042e', doorGlow: '#fff2cf',
      accent: '#ffcf5c', text: '#f6ecff', hud: '#150325', shadow: '#1a032c', dust: '#b8a3dd'
    },
    crimson: {
      bg: '#8d1f1f', bg2: '#761717', ground: '#2c0303', groundEdge: '#c9543a',
      wall: '#200101', spike: '#170000', spikeEdge: '#5a120a',
      door: '#e3eef5', doorEdge: '#26030a', doorGlow: '#fff6dc',
      accent: '#ffb703', text: '#ffe6d6', hud: '#190202', shadow: '#200202', dust: '#b9634c'
    },
    ember: {
      bg: '#6e1414', bg2: '#571010', ground: '#210202', groundEdge: '#a83c2a',
      wall: '#180101', spike: '#120000', spikeEdge: '#481008',
      door: '#dcecf4', doorEdge: '#1e0207', doorGlow: '#fff0c4',
      accent: '#ff9f1c', text: '#ffddc8', hud: '#120101', shadow: '#180101', dust: '#9b5240'
    },
    devil: {
      bg: '#1b0716', bg2: '#12040e', ground: '#3c0a2e', groundEdge: '#ff4d6d',
      wall: '#26031c', spike: '#ff4d6d', spikeEdge: '#ff9fb0',
      door: '#ffd166', doorEdge: '#4a1600', doorGlow: '#fff6b8',
      accent: '#ffd166', text: '#ffe9f2', hud: '#0c0209', shadow: '#080105', dust: '#a34a6e'
    }
  };

  var DOORS = [
    { key: 'pits',     name: 'PITS',      chapter: 0, pal: 'orange',  hint: 'Zameen bhi jhooth bolti hai.' },
    { key: 'spikes',   name: 'SPIKES',    chapter: 0, pal: 'rust',    hint: 'Nokein bahar aa rahi hain.' },
    { key: 'push',     name: 'PUSH',      chapter: 0, pal: 'olive',   hint: 'Deewar tumhe dhakel degi.' },
    { key: 'coins',    name: 'COINS',     chapter: 0, pal: 'orange',  hint: 'Sab sikke chahiye, tabhi darwaza.' },
    { key: 'controls', name: 'CONTROLS',  chapter: 0, pal: 'rust',    hint: 'Left matlab right. Simple.' },
    { key: 'platforms',name: 'PLATFORMS', chapter: 1, pal: 'purple',  hint: 'Har platform jhooth bol sakta hai.' },
    { key: 'springs',  name: 'SPRINGS',   chapter: 1, pal: 'violet',  hint: 'Uchhalo, phir socho.' },
    { key: 'warps',    name: 'WARPS',     chapter: 1, pal: 'purple',  hint: 'Jagah ka koi matlab nahi.' },
    { key: 'saws',     name: 'SAWS',      chapter: 1, pal: 'violet',  hint: 'Aari kabhi rukti nahi.' },
    { key: 'gravity',  name: 'GRAVITY',   chapter: 1, pal: 'purple',  hint: 'Upar girna bhi girna hai.' },
    { key: 'doors',    name: 'DOORS',     chapter: 2, pal: 'crimson', hint: 'Darwaza bhi bhaag sakta hai.' },
    { key: 'flappy',   name: 'FLAPPY',    chapter: 2, pal: 'ember',   hint: '5 dabao, udte raho.' },
    { key: 'movement', name: 'MOVEMENT',  chapter: 2, pal: 'crimson', hint: 'Fisalna mana nahi hai.' },
    { key: 'wrap',     name: 'WRAPAROUND',chapter: 2, pal: 'ember',   hint: 'Kinare se girenge to wapas.' },
    { key: 'scale',    name: 'SCALE',     chapter: 2, pal: 'crimson', hint: 'Chhota bano, warna phasoge.' },
    { key: 'devil',    name: 'DEVIL KING',chapter: 3, pal: 'devil',   hint: 'Sab kuch ek saath. RIP.' }
  ];

  var CHAPTER_TITLES = ['LEVEL DEVIL', 'LEVEL DEVIL-er', 'LEVEL DEVIL-est', 'THE DEVIL'];

  function rngFor(seed) {
    var s = (seed * 9301 + 49297) % 233280;
    return function () {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }
  function pick(rng, arr) { return arr[(rng() * arr.length) | 0]; }

  function base(door, idx) {
    var meta = DOORS[door];
    return {
      theme: meta.key, tname: meta.name, door: door, idx: idx, chapter: meta.chapter,
      pal: PAL[meta.pal], intro: meta.name + ' ' + (idx + 1),
      w: W, h: H,
      start: { x: 24, y: GROUND - PH },
      doorObj: { x: W - 44, y: GROUND - DH, w: DW, h: DH, baseX: W - 44, baseY: GROUND - DH, tx: W - 44, ty: GROUND - DH, moving: false, hidden: false, locked: false },
      solids: [], spikes: [], popspikes: [], trapdoors: [], pushers: [],
      coins: [], springs: [], portals: [], saws: [], movers: [], fakeDoors: [], scalePads: [],
      triggers: [], movingPit: null, gravity: 1, flip: false, wrapX: false, wrapY: false,
      flappy: false, flapAuto: 0, ice: false, wind: 0, autoRun: 0, autoDir: 1,
      doorNeedCoins: false, scale: 1, fog: 0, chase: null, eventMsg: ''
    };
  }

  function floor(L, x, w) {
    if (w <= 0) return;
    L.solids.push({ x: x, y: GROUND, w: w, h: H - GROUND, kind: 'ground' });
  }
  function tileFloor(L, x, w) {
    var i;
    for (i = 0; i < w; i += TILE) L.solids.push({ x: x + i, y: GROUND, w: TILE, h: H - GROUND, kind: 'tile' });
  }
  function ledge(L, x, y, w, h) {
    L.solids.push({ x: x, y: y, w: w, h: h || 12, kind: 'ledge' });
  }
  function wall(L, x, y, w, h) {
    L.solids.push({ x: x, y: y, w: w, h: h, kind: 'wall' });
  }
  function seal(L) {
    wall(L, -18, -18, 18, H + 36);
    wall(L, W, -18, 18, H + 36);
    wall(L, -18, -18, W + 36, 18);
  }
  function doorAt(L, x, y) {
    L.doorObj.x = x; L.doorObj.baseX = x;
    L.doorObj.y = y; L.doorObj.baseY = y;
    L.doorObj.tx = x; L.doorObj.ty = y;
  }
  function doorOnGround(L) { doorAt(L, W - 44, GROUND - DH); }

  function spikes(L, x, y, n, dir) {
    var i, seg = 12;
    for (i = 0; i < n; i++) {
      var sx = x + i * seg;
      if (dir === 'up') L.spikes.push({ x: sx, y: y - 9, w: seg, h: 9, dir: dir, kind: 'static' });
      else if (dir === 'down') L.spikes.push({ x: sx, y: y, w: seg, h: 9, dir: dir, kind: 'static' });
      else if (dir === 'left') L.spikes.push({ x: x, y: y + i * seg, w: 9, h: seg, dir: dir, kind: 'static' });
      else L.spikes.push({ x: x, y: y + i * seg, w: 9, h: seg, dir: 'right', kind: 'static' });
    }
  }
  function spikeFloor(L, x, n) { spikes(L, x, GROUND, n, 'up'); }
  function spikeCeil(L, x, y, n) { spikes(L, x, y, n, 'down'); }

  function popSpike(L, x, y, dir, opt) {
    opt = opt || {};
    L.popspikes.push({
      x: x, y: y, w: opt.w || 24, h: 9, dir: dir || 'up', state: 'in', t: 0,
      triggerX: opt.triggerX, delay: opt.delay || 0, warn: opt.warn || 0.28,
      outFor: opt.outFor || 0, period: opt.period || 0, phase: opt.phase || 0
    });
  }
  function trapDoor(L, x, w, triggerX, delay) {
    L.trapdoors.push({
      x: x, y: GROUND, w: w, h: H - GROUND, kind: 'trapdoor',
      open: false, t: -1, delay: delay || 0.06, triggerX: triggerX
    });
  }
  function pusher(L, x0, y0, w, h, dx, dy, triggerX, opt) {
    opt = opt || {};
    L.pushers.push({
      x: x0, y: y0, w: w, h: h, x0: x0, y0: y0, dx: dx, dy: dy,
      p: 0, state: 'idle', t: 0, triggerX: triggerX,
      warn: opt.warn || 0.3, outTime: opt.outTime || 0.22,
      hold: opt.hold === undefined ? 0.7 : opt.hold,
      back: opt.back || 0.35, auto: !!opt.auto, autoDelay: opt.autoDelay || 0,
      deadly: opt.deadly !== false
    });
  }
  function coin(L, x, y) { L.coins.push({ x: x, y: y, r: 7, got: false }); }
  function spring(L, x, y, power) { L.springs.push({ x: x, y: y, w: 26, h: 8, power: power || 830, anim: 0 }); }
  function portal(L, x, y, pair, color) {
    L.portals.push({ x: x, y: y, w: 26, h: 34, pair: pair, color: color || '#ffd166', cooldown: 0, spin: Math.random() * 6.28 });
  }
  function saw(L, x, y, opt) {
    opt = opt || {};
    L.saws.push({
      x0: x, y0: y, x: x, y: y, r: opt.r || 15,
      axis: opt.axis || 'x', amp: opt.amp || 60, speed: opt.speed || 1.4, phase: opt.phase || 0,
      chase: !!opt.chase, chaseSpeed: opt.chaseSpeed || 58, orbit: opt.orbit || 0, angle: opt.phase || 0,
      dir: 1, sawTime: 0
    });
  }
  function mover(L, x, y, w, h, opt) {
    opt = opt || {};
    L.movers.push({
      x: x, y: y, x0: x, y0: y, w: w, h: h || 12, kind: 'mover',
      axis: opt.axis || 'x', amp: opt.amp || 60, speed: opt.speed || 1, phase: opt.phase || 0,
      vanish: !!opt.vanish, fall: !!opt.fall, vt: 0, gone: false, vy: 0, dx: 0, dy: 0, ridden: false
    });
  }
  function fakeDoor(L, x, y) {
    L.fakeDoors.push({ x: x, y: y, w: DW, h: DH, dead: false, t: 0 });
  }
  function scalePad(L, x, small) {
    L.scalePads.push({ x: x, y: GROUND - 7, w: 34, h: 7, small: small !== false, used: false, anim: 0 });
  }
  function triggerX(L, x, fn, opt) {
    opt = opt || {};
    L.triggers.push({ x: x, fn: fn, once: opt.once !== false, done: false, both: !!opt.both, touch: null });
  }
  function triggerTouch(L, x, y, w, h, fn, opt) {
    opt = opt || {};
    L.triggers.push({ x: -999, y: y, w: w, h: h, tx: x, ty: y, fn: fn, once: opt.once !== false, done: false, touch: true });
  }

  function stand(L, x, y) { L.start.x = x; L.start.y = (y === undefined ? GROUND - PH : y); }

  /* Build helper: standard sealed room with ground and right-side door. */
  function room(door, idx, palName) {
    var L = base(door, idx);
    if (palName) L.pal = PAL[palName];
    seal(L);
    floor(L, 0, W);
    doorOnGround(L);
    return L;
  }

  var BUILDERS = [];

  /* ---------- 0: PITS ---------- */
  BUILDERS[0] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      trapDoor(L, 144, 48, 112, 0.06);
      trapDoor(L, 264, 48, 236, 0.06);
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      trapDoor(L, 108, 48, 84, 0.05);
      trapDoor(L, 216, 72, 188, 0.08);
      trapDoor(L, 276, 24, 252, 0.04);
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      tileFloor(L, 0, W);
      L.movingPit = { x: -84, w: 48, speed: 44, maxX: 280, active: true };
      spikeFloor(L, 192, 2);
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      /* replace the single floor with chunky trap segments */
      L.solids = [];
      seal(L);
      tileFloor(L, 0, W);
      trapDoor(L, 84, 24, 60, 0.03);
      trapDoor(L, 180, 24, 156, 0.03);
      trapDoor(L, 276, 24, 252, 0.03);
      spikeFloor(L, 132, 2);
      spikeFloor(L, 228, 2);
      return L;
    }
    L = room(door, idx);
    L.solids = [];
    seal(L);
    tileFloor(L, 0, W);
    L.movingPit = { x: -100, w: 52, speed: 40, maxX: 286, active: true };
    trapDoor(L, 120, 48, 96, 0.05);
    spikeFloor(L, 240, 2);
    trapDoor(L, 312, 24, 290, 0.04);
    doorAt(L, 316, GROUND - DH);
    return L;
  };

  /* ---------- 1: SPIKES ---------- */
  BUILDERS[1] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      spikeFloor(L, 96, 4);
      spikeFloor(L, 192, 3);
      popSpike(L, 276, GROUND, 'up', { triggerX: 252, warn: 0.3 });
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      spikeFloor(L, 84, 2);
      spikeFloor(L, 156, 4);
      popSpike(L, 132, GROUND, 'up', { triggerX: 108, warn: 0.24 });
      L.spikes.push({ x: 258, y: GROUND - 9, w: 48, h: 9, dir: 'up', kind: 'slide', vx: -58, minX: 216, maxX: 306 });
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      spikeFloor(L, 72, 4);
      spikeFloor(L, 168, 4);
      popSpike(L, 252, GROUND, 'up', { triggerX: 228, warn: 0.26 });
      popSpike(L, 300, GROUND, 'up', { triggerX: 276, warn: 0.22 });
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      L.chase = { x: -48, y: GROUND - 34, w: 40, h: 34, speed: 46, active: false, triggerX: 60 };
      spikeFloor(L, 156, 2);
      spikeFloor(L, 252, 2);
      popSpike(L, 108, GROUND, 'up', { triggerX: 84, warn: 0.2 });
      return L;
    }
    L = room(door, idx);
    spikeFloor(L, 60, 2);
    spikeFloor(L, 120, 4);
    spikeFloor(L, 216, 2);
    spikeFloor(L, 288, 2);
    popSpike(L, 180, GROUND, 'up', { triggerX: 156, warn: 0.22 });
    popSpike(L, 264, GROUND, 'up', { triggerX: 240, warn: 0.2 });
    L.spikes.push({ x: 306, y: GROUND - 9, w: 36, h: 9, dir: 'up', kind: 'slide', vx: 46, minX: 262, maxX: 316 });
    return L;
  };

  /* ---------- 2: PUSH ---------- */
  BUILDERS[2] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 72);
      floor(L, 120, W - 120);
      spikeCeil(L, 36, 24, 2);
      pusher(L, W + 16, GROUND - 40, 64, 40, -152, 0, 150, { warn: 0.3, hold: 0.85 });
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      pusher(L, 180, -56, 48, 48, 0, 432, 148, { warn: 0.36, outTime: 0.34, hold: 0.5, back: 0.5 });
      spikeFloor(L, 84, 2);
      pusher(L, W + 16, GROUND - 40, 64, 40, -140, 0, 252, { warn: 0.28, hold: 0.7 });
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 132);
      floor(L, 228, W - 228);
      pusher(L, -64, GROUND - 40, 64, 40, 140, 0, 0, { auto: true, autoDelay: 0.5, warn: 0.3, hold: 0.5, back: 0.5 });
      pusher(L, W + 16, GROUND - 40, 64, 40, -140, 0, 0, { auto: true, autoDelay: 1.35, warn: 0.3, hold: 0.5, back: 0.5 });
      spikeCeil(L, 168, 24, 2);
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 156);
      floor(L, 204, W - 204);
      pusher(L, 276, -56, 56, 48, 0, 432, 236, { warn: 0.42, outTime: 0.4, hold: 0.65, back: 0.55 });
      pusher(L, 120, 480, 40, 48, 0, -112, 96, { warn: 0.3, outTime: 0.18, hold: 0.5, back: 0.4 });
      return L;
    }
    L = room(door, idx);
    L.solids = [];
    seal(L);
    floor(L, 0, 120);
    floor(L, 168, W - 168);
    pusher(L, W + 16, GROUND - 40, 64, 40, -164, 0, 150, { warn: 0.3, hold: 0.9 });
    pusher(L, 252, -56, 48, 48, 0, 432, 0, { auto: true, autoDelay: 0.9, warn: 0.4, outTime: 0.32, hold: 0.3, back: 0.55 });
    popSpike(L, 186, GROUND, 'up', { triggerX: 162, warn: 0.22 });
    return L;
  };

  /* ---------- 3: COINS ---------- */
  function lockDoor(L) {
    L.doorNeedCoins = true;
    L.doorObj.locked = true;
  }
  BUILDERS[3] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      lockDoor(L);
      coin(L, 60, GROUND - 22);
      coin(L, 120, GROUND - 62);
      coin(L, 180, GROUND - 22);
      ledge(L, 218, 348, 56, 12);
      coin(L, 246, 330);
      coin(L, 300, GROUND - 22);
      trapDoor(L, 144, 24, 132, 0.05);
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      lockDoor(L);
      spikeFloor(L, 96, 3);
      spikeFloor(L, 204, 3);
      spikeFloor(L, 300, 2);
      coin(L, 72, GROUND - 22);
      coin(L, 126, GROUND - 58);
      coin(L, 222, GROUND - 58);
      coin(L, 270, GROUND - 22);
      coin(L, 318, GROUND - 50);
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      lockDoor(L);
      L.solids = [];
      seal(L);
      floor(L, 0, 132);
      floor(L, 180, W - 180);
      mover(L, 132, 384, 48, 10, { axis: 'x', amp: 48, speed: 1.1, vanish: false });
      coin(L, 58, GROUND - 22);
      coin(L, 104, GROUND - 22);
      coin(L, 156, 334);
      coin(L, 240, GROUND - 22);
      coin(L, 306, GROUND - 60);
      ledge(L, 282, 372, 56, 10);
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      lockDoor(L);
      ledge(L, 144, 348, 56, 12);
      ledge(L, 222, 300, 56, 12);
      ledge(L, 288, 300, 56, 12);
      coin(L, 60, GROUND - 22);
      coin(L, 120, GROUND - 64);
      coin(L, 172, 326);
      coin(L, 246, 278);
      coin(L, 280, GROUND - 22);
      triggerX(L, 236, function (l) {
        var got = 0, i;
        for (i = 0; i < l.coins.length; i++) if (l.coins[i].got) got++;
        if (got >= 4) {
          l.doorObj.tx = 300;
          l.doorObj.ty = 260;
          l.doorObj.moving = true;
          l.eventMsg = 'DARWAZA BHAAGA!';
        }
      }, { once: true });
      return L;
    }
    L = room(door, idx);
    lockDoor(L);
    trapDoor(L, 144, 24, 120, 0.04);
    spikeFloor(L, 180, 3);
    pusher(L, 252, -56, 40, 48, 0, 360, 226, { warn: 0.36, outTime: 0.3, hold: 0.4, back: 0.45 });
    coin(L, 60, GROUND - 22);
    coin(L, 104, GROUND - 56);
    coin(L, 204, GROUND - 54);
    coin(L, 260, GROUND - 42);
    coin(L, 314, GROUND - 22);
    return L;
  };

  /* ---------- 4: CONTROLS ---------- */
  BUILDERS[4] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 216);
      floor(L, 264, W - 264);
      triggerX(L, 120, function (l) { l.flip = !l.flip; l.eventMsg = 'CONTROLS ULTE!'; });
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 150);
      floor(L, 174, W - 174);
      triggerX(L, 90, function (l) { l.flip = !l.flip; l.eventMsg = 'ULTE!'; });
      triggerX(L, 210, function (l) { l.flip = !l.flip; l.eventMsg = 'SEEDHE!'; });
      spikeFloor(L, 276, 2);
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 168);
      floor(L, 216, W - 216);
      L.flipEvery = 2.0;
      L.flipTimer = 0;
      spikeFloor(L, 276, 2);
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 168);
      floor(L, 216, W - 216);
      stand(L, 300, GROUND - PH);
      doorAt(L, 26, GROUND - DH);
      triggerX(L, 240, function (l) { l.flip = !l.flip; l.eventMsg = 'CONTROLS ULTE!'; }, { both: true });
      spikeFloor(L, 84, 2);
      spikeFloor(L, 264, 1);
      return L;
    }
    L = room(door, idx);
    L.solids = [];
    seal(L);
    floor(L, 0, 264);
    floor(L, 312, W - 312);
    L.ice = true;
    triggerX(L, 100, function (l) { l.flip = !l.flip; l.eventMsg = 'ULTE + FISALAN!'; });
    triggerX(L, 220, function (l) { l.flip = !l.flip; l.eventMsg = 'SEEDHE!'; });
    spikeFloor(L, 150, 2);
    spikeFloor(L, 276, 2);
    return L;
  };

  /* ---------- 5: PLATFORMS ---------- */
  BUILDERS[5] = function (door, idx) {
    var L, i;
    if (idx === 0) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 72);
      floor(L, 288, W - 288);
      mover(L, 84, 384, 48, 12, { vanish: true });
      mover(L, 156, 336, 48, 12, { vanish: true });
      mover(L, 228, 384, 48, 12, { vanish: true });
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 48);
      floor(L, 312, W - 312);
      mover(L, 60, 384, 44, 12, { vanish: true });
      mover(L, 132, 336, 44, 12, { vanish: true });
      mover(L, 204, 384, 44, 12, { vanish: true });
      mover(L, 276, 336, 44, 12, { vanish: true });
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 72);
      ledge(L, 180, 336, 48, 12);
      ledge(L, 300, 288, 60, 12);
      mover(L, 84, 360, 64, 12, { axis: 'x', amp: 84, speed: 0.8 });
      mover(L, 252, 336, 44, 12, { axis: 'y', amp: 48, speed: 0.9 });
      doorAt(L, 312, 248);
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 48);
      floor(L, 312, W - 312);
      for (i = 0; i < 5; i++) {
        mover(L, 60 + i * 48, 384, 44, 10, { fall: true, phase: i * 0.02 });
      }
      return L;
    }
    L = room(door, idx);
    L.solids = [];
    seal(L);
    floor(L, 0, 48);
    ledge(L, 300, 288, 60, 12);
    mover(L, 60, 384, 44, 12, { vanish: true });
    mover(L, 132, 336, 44, 12, { vanish: true });
    mover(L, 204, 312, 48, 12, { axis: 'y', amp: 42, speed: 1.0 });
    mover(L, 276, 336, 44, 12, { vanish: true });
    doorAt(L, 312, 248);
    return L;
  };

  /* ---------- 6: SPRINGS ---------- */
  BUILDERS[6] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      spring(L, 96, GROUND - 8, 850);
      ledge(L, 174, 336, 60, 12);
      ledge(L, 258, 288, 90, 12);
      doorAt(L, 300, 248);
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 120);
      floor(L, 240, W - 240);
      spring(L, 78, GROUND - 8, 930);
      spikeFloor(L, 270, 2);
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 120);
      floor(L, 240, W - 240);
      ledge(L, 144, 324, 56, 12);
      ledge(L, 276, 228, 84, 12);
      spring(L, 54, GROUND - 8, 880);
      spring(L, 156, 316, 860);
      doorAt(L, 300, 188);
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      spring(L, 72, GROUND - 8, 1010);
      ledge(L, 156, 240, 60, 12);
      spring(L, 168, 232, 960);
      ledge(L, 288, 144, 72, 12);
      doorAt(L, 312, 104);
      spikeFloor(L, 288, 1);
      return L;
    }
    L = room(door, idx);
    L.solids = [];
    seal(L);
    floor(L, 0, 120);
    floor(L, 240, W - 240);
    ledge(L, 144, 312, 64, 12);
    ledge(L, 264, 288, 72, 12);
    spring(L, 54, GROUND - 8, 900);
    spring(L, 156, 304, 880);
    doorAt(L, 300, 248);
    saw(L, 176, 268, { axis: 'x', amp: 60, speed: 1.5, r: 13 });
    return L;
  };

  /* ---------- 7: WARPS ---------- */
  BUILDERS[7] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 120);
      floor(L, 252, W - 252);
      portal(L, 92, GROUND - 34, 0, '#ffd166');
      portal(L, 264, GROUND - 34, 0, '#ffd166');
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 120);
      ledge(L, 252, 274, W - 252, 12);
      portal(L, 72, GROUND - 34, 0, '#7df9ff');
      portal(L, 264, 238, 0, '#7df9ff');
      doorAt(L, 306, 234);
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 96);
      ledge(L, 156, 288, 84, 12);
      ledge(L, 288, 232, 72, 12);
      portal(L, 60, GROUND - 34, 0, '#7df9ff');
      portal(L, 168, 252, 0, '#7df9ff');
      portal(L, 228, 252, 1, '#ff8fab');
      portal(L, 300, 196, 1, '#ff8fab');
      doorAt(L, 312, 192);
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 108);
      floor(L, 240, W - 240);
      ledge(L, 252, 274, W - 252, 12);
      portal(L, 60, GROUND - 34, 0, '#ffd166');
      L.portals[0].vx = 52;
      L.portals[0].minX = 42;
      L.portals[0].maxX = 156;
      portal(L, 276, 238, 0, '#ffd166');
      doorAt(L, 312, 234);
      return L;
    }
    L = room(door, idx);
    L.solids = [];
    seal(L);
    floor(L, 0, 96);
    ledge(L, 144, 300, 72, 12);
    ledge(L, 252, 256, 72, 12);
    portal(L, 60, GROUND - 34, 0, '#7df9ff');
    portal(L, 156, 264, 0, '#7df9ff');
    portal(L, 204, 264, 1, '#ff8fab');
    portal(L, 264, 220, 1, '#ff8fab');
    doorAt(L, 300, 216);
    saw(L, 288, 240, { axis: 'x', amp: 32, speed: 1.7, r: 12 });
    return L;
  };

  /* ---------- 8: SAWS ---------- */
  BUILDERS[8] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      saw(L, 132, GROUND - 16, { axis: 'x', amp: 66, speed: 1.25, r: 16 });
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      ledge(L, 156, 336, 48, 12);
      saw(L, 108, 252, { axis: 'y', amp: 96, speed: 1.1, r: 15 });
      saw(L, 252, 252, { axis: 'y', amp: 96, speed: 1.3, r: 15, phase: 1.7 });
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 168);
      floor(L, 216, W - 216);
      spikeFloor(L, 264, 2);
      saw(L, -48, GROUND - 17, { chase: true, chaseSpeed: 58, r: 17 });
      L.saws[0].active = false;
      L.saws[0].triggerX = 80;
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 180);
      floor(L, 228, W - 228);
      saw(L, 316, GROUND - 22, { orbit: 56, speed: 2.1, r: 14 });
      saw(L, 120, GROUND - 16, { axis: 'x', amp: 48, speed: 1.1, r: 14 });
      return L;
    }
    L = room(door, idx);
    spikeFloor(L, 84, 2);
    spikeFloor(L, 288, 1);
    saw(L, 132, 252, { axis: 'y', amp: 108, speed: 1.25, r: 15 });
    saw(L, 204, 252, { axis: 'y', amp: 108, speed: 1.45, r: 15, phase: 1.4 });
    saw(L, 264, GROUND - 16, { axis: 'x', amp: 30, speed: 1.8, r: 14 });
    return L;
  };

  /* ---------- 9: GRAVITY ---------- */
  function ceiling(L) {
    L.solids.push({ x: 0, y: 0, w: W, h: 48, kind: 'ceil' });
  }
  BUILDERS[9] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      ceiling(L);
      triggerX(L, 150, function (l) { l.gravity = -1; l.eventMsg = 'GRAVITY ULTE!'; });
      doorAt(L, 316, 48);
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      ceiling(L);
      triggerX(L, 100, function (l) { l.gravity = -1; l.eventMsg = 'UPAR GIRNA!'; });
      triggerX(L, 250, function (l) { l.gravity = 1; l.eventMsg = 'NEECHE GIRNA!'; });
      spikes(L, 156, 48, 4, 'down');
      spikeFloor(L, 284, 2);
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      ceiling(L);
      L.gravityEvery = 2.5;
      L.gravityTimer = 0;
      spikeFloor(L, 120, 2);
      spikeFloor(L, 240, 2);
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      ceiling(L);
      triggerX(L, 80, function (l) { l.gravity = -1; l.eventMsg = 'CHHAT PAR!'; });
      triggerX(L, 250, function (l) { l.gravity = 1; l.eventMsg = 'ZAMEEN PAR!'; });
      spikes(L, 156, 48, 4, 'down');
      spikeFloor(L, 288, 2);
      return L;
    }
    L = room(door, idx);
    ceiling(L);
    triggerX(L, 80, function (l) { l.gravity = -1; l.eventMsg = 'ULTE!'; });
    triggerX(L, 160, function (l) { l.gravity = 1; l.eventMsg = 'SEEDHE!'; });
    triggerX(L, 240, function (l) { l.gravity = -1; l.eventMsg = 'PHIR ULTE!'; });
    doorAt(L, 316, 48);
    saw(L, 120, 240, { axis: 'y', amp: 120, speed: 1.2, r: 14 });
    saw(L, 228, 240, { axis: 'y', amp: 120, speed: 1.4, r: 14, phase: 1.6 });
    spikeFloor(L, 180, 1);
    spikes(L, 276, 48, 2, 'down');
    return L;
  };

  /* ---------- 10: DOORS ---------- */
  BUILDERS[10] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      ledge(L, 150, 360, 56, 12);
      ledge(L, 222, 312, 56, 12);
      ledge(L, 288, 300, 56, 12);
      triggerX(L, 196, function (l) {
        l.doorObj.tx = 300; l.doorObj.ty = 260;
        l.doorObj.moving = true; l.eventMsg = 'DARWAZA BHAAGA!';
      });
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      ledge(L, 48, 240, 64, 12);
      ledge(L, 288, 300, 56, 12);
      triggerX(L, 160, function (l) {
        l.doorObj.tx = 300; l.doorObj.ty = 260;
        l.doorObj.teleport = true; l.eventMsg = 'DARWAZA GAYAB!';
      });
      triggerX(L, 226, function (l) {
        l.doorObj.tx = 60; l.doorObj.ty = 200;
        l.doorObj.teleport = true;
      });
      triggerX(L, 276, function (l) {
        l.doorObj.tx = 316; l.doorObj.ty = GROUND - DH;
        l.doorObj.teleport = true;
      });
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      fakeDoor(L, 96, GROUND - DH);
      fakeDoor(L, 196, GROUND - DH);
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 96);
      floor(L, 312, W - 312);
      L.doorObj.x = 150; L.doorObj.baseX = 150;
      L.doorObj.y = GROUND - DH; L.doorObj.baseY = GROUND - DH;
      L.doorObj.tx = 150; L.doorObj.ty = GROUND - DH;
      L.doorObj.patrol = { min: 120, max: 300, speed: 56, dir: 1 };
      spikeFloor(L, 216, 2);
      return L;
    }
    L = room(door, idx);
    ledge(L, 168, 360, 56, 12);
    ledge(L, 228, 300, 56, 12);
    ledge(L, 288, 240, 60, 12);
    trapDoor(L, 312, 24, 260, 0.03);
    triggerX(L, 258, function (l) {
      l.doorObj.tx = 300; l.doorObj.ty = 200;
      l.doorObj.teleport = true;
      l.eventMsg = 'ASLI TRAP AB!';
    });
    return L;
  };

  /* ---------- 11: FLAPPY ---------- */
  function flappyBase(door, idx) {
    var L = base(door, idx);
    L.flappy = true;
    L.autoRun = 50;
    L.autoDir = 1;
    L.solids = [];
    wall(L, 0, -18, W, 18);
    ledge(L, 0, 300, 84, 12);
    stand(L, 22, 276);
    L.doorObj.x = 300; L.doorObj.baseX = 300;
    L.doorObj.y = 220; L.doorObj.baseY = 220;
    L.doorObj.tx = 300; L.doorObj.ty = 220;
    ledge(L, 288, 260, 72, 12);
    spikes(L, 0, GROUND, 30, 'up');
    spikes(L, 0, 48, 30, 'down');
    return L;
  }
  BUILDERS[11] = function (door, idx) {
    var L;
    if (idx === 0) return flappyBase(door, idx);
    if (idx === 1) {
      L = flappyBase(door, idx);
      wall(L, 132, 48, 24, 156);
      wall(L, 132, 316, 24, 116);
      spikes(L, 120, 204, 3, 'down');
      spikes(L, 132, 316, 3, 'up');
      return L;
    }
    if (idx === 2) {
      L = flappyBase(door, idx);
      wall(L, 108, 48, 24, 132);
      wall(L, 108, 312, 24, 120);
      saw(L, 240, 240, { axis: 'y', amp: 100, speed: 1.6, r: 13 });
      return L;
    }
    if (idx === 3) {
      L = flappyBase(door, idx);
      spikes(L, 0, 160, 30, 'down');
      spikes(L, 0, 320, 30, 'up');
      wall(L, 180, 48, 22, 100);
      wall(L, 180, 332, 22, 100);
      return L;
    }
    L = flappyBase(door, idx);
    wall(L, 96, 48, 22, 132);
    wall(L, 96, 330, 22, 102);
    wall(L, 204, 48, 22, 168);
    wall(L, 204, 300, 22, 132);
    saw(L, 264, 220, { axis: 'y', amp: 76, speed: 1.8, r: 12 });
    return L;
  };

  /* ---------- 12: MOVEMENT ---------- */
  BUILDERS[12] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 156);
      floor(L, 204, W - 204);
      L.ice = true;
      spikeFloor(L, 288, 2);
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 180);
      floor(L, 228, W - 228);
      L.wind = -170;
      spikeFloor(L, 120, 1);
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 144);
      floor(L, 192, W - 192);
      L.conveyor = -62;
      spikeFloor(L, 264, 2);
      return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      L.solids = [];
      seal(L);
      floor(L, 0, 120);
      floor(L, 156, 60);
      floor(L, 252, W - 252);
      L.autoRun = 112;
      L.autoDir = 1;
      return L;
    }
    L = room(door, idx);
    L.solids = [];
    seal(L);
    floor(L, 0, 144);
    floor(L, 192, W - 192);
    L.ice = true;
    L.wind = -95;
    spikeFloor(L, 240, 2);
    pusher(L, 288, -56, 40, 48, 0, 360, 252, { warn: 0.38, outTime: 0.3, hold: 0.4, back: 0.4 });
    return L;
  };

  /* ---------- 13: WRAPAROUND ---------- */
  BUILDERS[13] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = base(door, idx); L.wrapX = true;
      wall(L, 0, -18, W, 18);
      floor(L, 0, 96); floor(L, 240, W - 240);
      doorOnGround(L); return L;
    }
    if (idx === 1) {
      L = base(door, idx); L.wrapY = true;
      wall(L, -18, -18, 18, H + 36); wall(L, W, -18, 18, H + 36);
      floor(L, 0, 144); floor(L, 216, W - 216);
      ledge(L, 216, 120, 144, 12);
      doorAt(L, 300, 80); return L;
    }
    if (idx === 2) {
      L = base(door, idx); L.wrapX = true;
      wall(L, 0, -18, W, 18);
      floor(L, 0, W);
      wall(L, 156, 180, 24, H - 180);
      stand(L, 300, GROUND - PH); doorAt(L, 24, GROUND - DH);
      spikes(L, 48, GROUND, 2, 'up'); return L;
    }
    if (idx === 3) {
      L = base(door, idx); L.wrapX = true; L.wrapY = true;
      floor(L, 0, 204); floor(L, 276, W - 276);
      ledge(L, 288, 160, 72, 12); doorAt(L, 312, 120);
      saw(L, 96, GROUND - 15, { axis: 'x', amp: 42, speed: 1.4, r: 15 });
      return L;
    }
    L = base(door, idx); L.wrapX = true; L.wrapY = true;
    floor(L, 0, 96); floor(L, 168, W - 168);
    ledge(L, 0, 200, 96, 12); doorAt(L, 24, 160);
    saw(L, 270, GROUND - 16, { axis: 'x', amp: 48, speed: 1.5, r: 15 });
    spikeFloor(L, 192, 2); return L;
  };

  /* ---------- 14: SCALE ---------- */
  function lowTunnel(L, x, w) { wall(L, x, 300, w, 112); }
  BUILDERS[14] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      scalePad(L, 66, true); lowTunnel(L, 108, 112); return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      L.solids = []; seal(L);
      floor(L, 0, 120); floor(L, 168, W - 168);
      scalePad(L, 62, true); lowTunnel(L, 192, 108);
      doorOnGround(L); return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      scalePad(L, 54, true); lowTunnel(L, 96, 72);
      scalePad(L, 178, false); scalePad(L, 214, true);
      lowTunnel(L, 244, 60); return L;
    }
    if (idx === 3) {
      L = room(door, idx);
      scalePad(L, 54, true); lowTunnel(L, 96, 72);
      spikeFloor(L, 192, 2);
      saw(L, 288, GROUND - 15, { axis: 'x', amp: 14, speed: 1.7, r: 13 });
      return L;
    }
    L = room(door, idx);
    L.solids = []; seal(L);
    floor(L, 0, 168); floor(L, 216, W - 216);
    scalePad(L, 54, true); lowTunnel(L, 84, 84);
    scalePad(L, 216, false); spikeFloor(L, 252, 2);
    scalePad(L, 278, true); lowTunnel(L, 300, 24);
    doorAt(L, 324, GROUND - DH);
    saw(L, 190, GROUND - 14, { axis: 'x', amp: 18, speed: 1.6, r: 13 });
    return L;
  };

  /* ---------- 15: DEVIL KING ---------- */
  BUILDERS[15] = function (door, idx) {
    var L;
    if (idx === 0) {
      L = room(door, idx);
      trapDoor(L, 108, 48, 84, 0.05);
      spikeFloor(L, 204, 2);
      triggerX(L, 252, function (l) { l.flip = !l.flip; l.eventMsg = 'CONTROLS ULTE!'; });
      return L;
    }
    if (idx === 1) {
      L = room(door, idx);
      L.solids = []; seal(L);
      floor(L, 0, 72); floor(L, 312, W - 312);
      mover(L, 84, 384, 48, 12, { vanish: true });
      mover(L, 156, 336, 48, 12, { axis: 'y', amp: 40, speed: 1.1 });
      mover(L, 228, 384, 48, 12, { vanish: true });
      saw(L, 156, 276, { axis: 'y', amp: 44, speed: 1.4, r: 12 });
      return L;
    }
    if (idx === 2) {
      L = room(door, idx);
      lockDoor(L);
      coin(L, 72, GROUND - 24); coin(L, 168, GROUND - 66); coin(L, 258, GROUND - 24);
      saw(L, 228, GROUND - 15, { axis: 'x', amp: 34, speed: 1.6, r: 14 });
      spikeFloor(L, 120, 2);
      return L;
    }
    if (idx === 3) {
      L = flappyBase(door, idx);
      wall(L, 120, 48, 22, 128); wall(L, 120, 324, 22, 108);
      wall(L, 216, 48, 22, 160); wall(L, 216, 308, 22, 124);
      saw(L, 276, 220, { axis: 'y', amp: 68, speed: 1.8, r: 12 });
      return L;
    }
    L = base(door, idx);
    L.solids = []; seal(L);
    tileFloor(L, 0, W); ceiling(L);
    doorAt(L, 316, 48);
    trapDoor(L, 108, 48, 84, 0.03);
    trapDoor(L, 180, 48, 156, 0.03);
    spikeFloor(L, 240, 2);
    triggerX(L, 220, function (l) { l.flip = !l.flip; l.eventMsg = 'CONTROLS ULTE!'; });
    triggerX(L, 264, function (l) { l.gravity = -1; l.eventMsg = 'FINAL: GRAVITY ULTE!'; });
    saw(L, -48, GROUND - 17, { chase: true, chaseSpeed: 50, r: 17 });
    L.saws[0].active = false;
    L.saws[0].triggerX = 56;
    return L;
  };

  /* BUILDERS */

  function build(door, idx) {
    var b = BUILDERS[door];
    if (!b) b = BUILDERS[0];
    var L = b(door, idx);
    if (!L) L = room(door, idx);
    return L;
  }

  root.LDLevels = {
    W: W, H: H, GROUND: GROUND, TILE: TILE, PW: PW, PH: PH, DW: DW, DH: DH,
    DOORS: DOORS, CHAPTER_TITLES: CHAPTER_TITLES, PAL: PAL,
    build: build,
    isDoorComplete: null
  };
})(typeof window !== 'undefined' ? window : this);
