'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'mendhak_' + Kai.userName();
var audio = Kai.createAudio('mendhak_muted');
Kai.unlockOnFirstGesture(audio);

var MISSIONS = [
  { id: 'score300', title: 'Score 300 in one game', type: 'best', target: 300, reward: 150 },
  { id: 'score900', title: 'Score 900 in one game', type: 'best', target: 900, reward: 400 },
  { id: 'rounds3', title: 'Paar 3 rounds in one game', type: 'rounds', target: 3, reward: 300 },
  { id: 'flies25', title: 'Catch 25 flies total', type: 'flies', target: 25, reward: 250 },
  { id: 'games10', title: 'Play 10 games', type: 'games', target: 10, reward: 200 }
];
var JOKES = [
  'Mendhak bola: “Mummy, magar wala log!” 🐊',
  'Ek mendhak ne bola: “Main toh olympic jaunga!” 🏅',
  'Magar bola: “Jump kar, dost... jaldi!” 😁',
  'Scooter wala bola: “Horn bajau kya?” 🛵'
];

function defaultState() {
  return { user: Kai.userName(), money: 0, xp: 0, level: 1, best: 0, games: 0, flies: 0, totalScore: 0, rounds: 0, missions: [] };
}
var state = Kai.loadProgress(KEY, defaultState);
function save() { Kai.storeSet(KEY, JSON.stringify(state)); }
function missionValue(def) {
  if (def.type === 'best') return state.best;
  if (def.type === 'rounds') return state.rounds;
  if (def.type === 'flies') return state.flies;
  if (def.type === 'games') return state.games;
  return 0;
}
function checkMissions() {
  Kai.syncMissions(state, MISSIONS, missionValue).forEach(function (def) {
    audio.coin();
    Kai.toast('Mission: ' + def.title + ' +' + def.reward + ' 🪙');
  });
}

var canvas = $('c'), ctx = canvas.getContext('2d');
var W = canvas.width, H = canvas.height;
var ROWS = 9, ROWH = H / ROWS, COLW = W / 7;
var fx = Kai.makeFx();

var game = {
  mode: 'menu', score: 0, lives: 3, rounds: 0, timeLeft: 45,
  fliesN: 0, combo: 1, hopsSinceFly: 0, claimed: false,
  shake: 0, roundSpeed: 1
};
var frog = { row: 8, px: W / 2, hopT: 0, fromRow: 8, fromPx: W / 2, toRow: 8, toPx: W / 2, face: 1 };
var rows = [], flies = [], scooters = [];
var roadTimer = 0;

function buildRows() {
  var sp = game.roundSpeed;
  rows = [
    { type: 'goal' },
    { type: 'water', dir: 1, sp: 34 * sp, logs: [], off: 0, croc: true },
    { type: 'water', dir: -1, sp: 44 * sp, logs: [], off: 40, croc: false },
    { type: 'grass' },
    { type: 'water', dir: 1, sp: 52 * sp, logs: [], off: 80, croc: false },
    { type: 'road', dir: -1, sp: 120 * sp },
    { type: 'water', dir: -1, sp: 60 * sp, logs: [], off: 20, croc: false },
    { type: 'grass' },
    { type: 'start' }
  ];
  rows.forEach(function (r) {
    if (r.type === 'water') {
      var x = 0;
      while (x < W + 120) {
        var w = 72 + Kai.rnd(30);
        r.logs.push({ base: x, w: w });
        x += w + 58 + Kai.rnd(36);
      }
    }
  });
  scooters = [];
  roadTimer = 0.4;
}
var CYCLE = W + 160;
function logXs(r) {
  return r.logs.map(function (l, i) {
    var x = (l.base + r.off) % CYCLE;
    if (x < 0) x += CYCLE;
    return { x: x - 80, w: l.w, i: i };
  });
}
function spawnFlies() {
  flies = [];
  var spots = [2, 3, 4, 6, 7];
  spots.forEach(function (r) {
    flies.push({ row: r, px: 30 + Math.random() * (W - 60), ph: Math.random() * 6 });
  });
}
function resetFrog() {
  frog.row = 8; frog.px = W / 2;
  frog.hopT = 0; frog.fromRow = 8; frog.fromPx = W / 2;
  frog.toRow = 8; frog.toPx = W / 2;
}
function resetGame() {
  game.score = 0; game.lives = 3; game.rounds = 0; game.timeLeft = 45;
  game.fliesN = 0; game.combo = 1; game.hopsSinceFly = 0;
  game.claimed = false; game.shake = 0; game.roundSpeed = 1;
  buildRows(); spawnFlies(); resetFrog();
  fx.clear();
  refreshHud();
}
function runCoins() { return Math.floor(game.score / 8) + game.fliesN * 2 + game.rounds * 10; }

function refreshHud() {
  if ($('gscore')) $('gscore').textContent = Math.floor(game.score);
  if ($('gtime')) $('gtime').textContent = Math.max(0, Math.ceil(game.timeLeft));
  if ($('glives')) $('glives').textContent = game.lives > 0 ? '❤️'.repeat(game.lives) : '💔';
}
function updateMenu() {
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mlevel')) $('mlevel').textContent = state.level;
  if ($('mxp')) $('mxp').textContent = state.xp;
  if ($('mneed')) $('mneed').textContent = Kai.xpNeeded(state.level);
  if ($('mmoney')) $('mmoney').textContent = state.money;
  if ($('mbest')) $('mbest').textContent = state.best;
  if ($('mstats')) $('mstats').textContent = 'Games ' + state.games + ' · Flies 🪰 ' + state.flies + ' · Rounds paar ' + state.rounds;
  if ($('mjoke')) $('mjoke').textContent = Kai.choice(JOKES);
  var m1 = $('mute'), m2 = $('muteMenu');
  if (m1) m1.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
  if (m2) m2.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
}
function addXpToast(n) {
  var gained = Kai.addXp(state, n);
  if (gained) { audio.level(); Kai.toast('Level up! Lv ' + state.level + ' 🎉'); }
}
function claimRun() {
  if (game.claimed) return;
  game.claimed = true;
  state.money += runCoins();
  state.best = Math.max(state.best, Math.floor(game.score));
  state.games++;
  state.flies += game.fliesN;
  state.rounds += game.rounds;
  state.totalScore += Math.floor(game.score);
  addXpToast(Math.floor(game.score / 10) + game.fliesN * 2 + game.rounds * 8);
  checkMissions();
  save();
}
function showOver(title, text) {
  if ($('otitle')) $('otitle').textContent = title;
  if ($('otext')) $('otext').textContent = text;
  if ($('oscore')) $('oscore').textContent = Math.floor(game.score);
  if ($('obest')) $('obest').textContent = state.best;
  if ($('orounds')) $('orounds').textContent = game.rounds;
  if ($('oflies')) $('oflies').textContent = game.fliesN;
  if ($('ocoins')) $('ocoins').textContent = runCoins();
  refreshHud();
  Kai.showOverlay('over');
}
function endGame(title, text) {
  if (game.mode !== 'playing') return;
  game.mode = 'over';
  audio.stopMusic();
  claimRun();
  audio.lose();
  showOver(title, text);
}
function die(why) {
  if (game.mode !== 'playing' || frog.hopT > 0) return;
  game.lives--;
  game.combo = 1; game.hopsSinceFly = 0;
  game.shake = 0.4;
  var fy = frog.row * ROWH + ROWH / 2;
  fx.burst(frog.px, fy, why === 'splash' ? '#7dd3fc' : '#fda4af', 16);
  fx.text(frog.px, fy - 16, why === 'splash' ? 'CHHAPAK! 💦' : 'OUCH! 😵', '#fff');
  if (why === 'splash') audio.splash(); else audio.hurt();
  Kai.vibrate(110);
  Kai.toast(Kai.choice(['Mendhak bola: “Paani me nahi!” 💦', 'Arey! Magar ne dekh liya!', 'Scooter wala bola: “Sorry bhai!” 🛵']));
  refreshHud();
  if (game.lives <= 0) {
    endGame('Mendhak Thak Gaya 🐸', 'Teenon jaan gayi... phir se try karo, champion!');
    return;
  }
  resetFrog();
  game.timeLeft = Math.max(game.timeLeft, 45);
}
function roundWin() {
  game.rounds++;
  var bonus = 100 + Math.floor(game.timeLeft) * 2 + game.combo * 5;
  game.score += bonus;
  fx.burst(frog.px, ROWH / 2, '#fda4af', 20);
  fx.text(frog.px, 30, '+' + bonus + ' 🌸 Round paar!', '#ffd166');
  audio.win();
  Kai.toast(Kai.choice(['Mendhak bola: “Main jeet gaya!” 🏆', 'Phool mil gaya! Round ' + (game.rounds + 1) + ' — tez hoga! 🌸', 'Taal paar! Ab magar aur tez! 🐊']));
  game.roundSpeed = 1 + game.rounds * 0.22;
  game.timeLeft = 45;
  buildRows(); spawnFlies(); resetFrog();
  refreshHud();
}
function landCheck() {
  var r = rows[frog.row];
  if (!r) return;
  // fly pickup
  for (var i = flies.length - 1; i >= 0; i--) {
    if (flies[i].row === frog.row && Math.abs(flies[i].px - frog.px) < COLW * 0.55) {
      var pts = 10 * game.combo;
      game.score += pts;
      game.fliesN++;
      game.hopsSinceFly = 0;
      game.combo = Math.min(5, game.combo + 1);
      fx.burst(flies[i].px, frog.row * ROWH + ROWH / 2, '#a3e635', 10);
      fx.text(flies[i].px, frog.row * ROWH, '+' + pts + ' 🪰', '#bef264');
      audio.good();
      flies.splice(i, 1);
      var nr = 2 + Kai.rnd(6);
      if (nr === 5) nr = 3;
      flies.push({ row: nr, px: 30 + Math.random() * (W - 60), ph: Math.random() * 6 });
      refreshHud();
      break;
    }
  }
  if (r.type === 'goal') { roundWin(); }
}
function hop(dir) {
  if (game.mode !== 'playing' || frog.hopT > 0) return;
  var nr = frog.row, npx = frog.px;
  if (dir === 'up') nr = Math.max(0, frog.row - 1);
  else if (dir === 'down') nr = Math.min(ROWS - 1, frog.row + 1);
  else if (dir === 'left') { npx = Math.max(14, frog.px - COLW); frog.face = -1; }
  else if (dir === 'right') { npx = Math.min(W - 14, frog.px + COLW); frog.face = 1; }
  if (nr === frog.row && npx === frog.px) { audio.buzz(); return; }
  frog.fromRow = frog.row; frog.fromPx = frog.px;
  frog.toRow = nr; frog.toPx = npx;
  frog.hopT = 0.16;
  game.hopsSinceFly++;
  if (game.hopsSinceFly >= 3) { game.combo = 1; game.hopsSinceFly = 0; }
  audio.tone(500, 0.06, 'sine', 0.05, 760);
}
function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused'; audio.stopMusic();
    if ($('pscore')) $('pscore').textContent = Math.floor(game.score);
    if ($('pflies')) $('pflies').textContent = game.fliesN;
    Kai.showOverlay('pausev');
  } else if (game.mode === 'paused') {
    game.mode = 'playing'; audio.startMusic('pond');
    Kai.showOverlay(null); audio.click();
  }
}
function openMenu() {
  if (game.mode === 'playing' || game.mode === 'paused') claimRun();
  game.mode = 'menu';
  audio.stopMusic();
  updateMenu();
  Kai.showOverlay('menu');
}
function startGame() {
  resetGame();
  game.mode = 'playing';
  Kai.showOverlay(null);
  audio.ensure(); audio.click(); audio.startMusic('pond');
  Kai.toast('Upar phool tak jao! 🐸');
}

function update(dt) {
  var t = performance.now() / 1000;
  rows.forEach(function (r) {
    if (r.type === 'water') r.off += r.dir * r.sp * dt;
  });
  if (game.mode !== 'playing') return;

  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    Kai.toast('Time khatam! Mendhak wapas... ⏰');
    game.lives--;
    game.timeLeft = 45;
    resetFrog();
    audio.buzz();
    refreshHud();
    if (game.lives <= 0) { endGame('Time Khatam! ⏰', 'Mendhak so gaya... phir se try karo!'); return; }
  }

  // scooters on the road row (index 5)
  var road = rows[5];
  roadTimer -= dt;
  if (roadTimer <= 0) {
    scooters.push({ x: road.dir > 0 ? -50 : W + 10, w: 44, sp: road.sp * (0.9 + Math.random() * 0.4), dir: road.dir });
    roadTimer = Math.max(1.1, 2.4 - game.rounds * 0.15) * (0.7 + Math.random() * 0.7);
  }
  for (var i = scooters.length - 1; i >= 0; i--) {
    scooters[i].x += scooters[i].dir * scooters[i].sp * dt;
    if (scooters[i].x < -70 || scooters[i].x > W + 70) scooters.splice(i, 1);
  }

  // hop animation
  if (frog.hopT > 0) {
    frog.hopT -= dt;
    if (frog.hopT <= 0) {
      frog.hopT = 0;
      frog.row = frog.toRow; frog.px = frog.toPx;
      landCheck();
      if (game.mode !== 'playing') return;
    }
    return;
  }

  var r = rows[frog.row];
  if (r.type === 'water') {
    var onLog = null;
    logXs(r).forEach(function (lx) {
      if (frog.px > lx.x + 4 && frog.px < lx.x + lx.w - 4) onLog = lx;
    });
    if (!onLog) { die('splash'); return; }
    frog.px += r.dir * r.sp * dt;
    if (frog.px < 8 || frog.px > W - 8) { die('splash'); return; }
    if (r.croc && onLog.i === 1) {
      // crocodile sits at the right end of its log
      var cx = onLog.x + onLog.w - 16;
      if (Math.abs(frog.px - cx) < 24) { die('croc'); return; }
    }
  } else if (r.type === 'road') {
    for (var j = 0; j < scooters.length; j++) {
      var s = scooters[j];
      if (frog.px > s.x - 4 && frog.px < s.x + s.w + 4) { die('road'); return; }
    }
  }
  refreshHud();
}

function drawRowBg(r, y, t) {
  var i;
  if (r.type === 'grass' || r.type === 'start') {
    var g = ctx.createLinearGradient(0, y, 0, y + ROWH);
    g.addColorStop(0, '#2f9e5f'); g.addColorStop(1, '#1e7a45');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, W, ROWH);
    ctx.strokeStyle = 'rgba(190,255,210,.35)';
    ctx.lineWidth = 1.4;
    for (i = 0; i < 12; i++) {
      var bx = (i * 29 + (r.type === 'start' ? 8 : 15)) % W;
      ctx.beginPath(); ctx.moveTo(bx, y + ROWH - 3); ctx.lineTo(bx + 3, y + ROWH - 9); ctx.stroke();
    }
  } else if (r.type === 'goal') {
    var g2 = ctx.createLinearGradient(0, y, 0, y + ROWH);
    g2.addColorStop(0, '#57c47e'); g2.addColorStop(1, '#2f9e5f');
    ctx.fillStyle = g2;
    ctx.fillRect(0, y, W, ROWH);
    for (i = 0; i < 7; i++) Kai.emoji(ctx, '🌸', 22 + i * COLW, y + ROWH / 2, 24);
  } else if (r.type === 'water') {
    var g3 = ctx.createLinearGradient(0, y, 0, y + ROWH);
    g3.addColorStop(0, '#2b7fd4'); g3.addColorStop(1, '#155a9e');
    ctx.fillStyle = g3;
    ctx.fillRect(0, y, W, ROWH);
    ctx.strokeStyle = 'rgba(190,230,255,.4)';
    ctx.lineWidth = 1.6;
    for (i = 0; i < 8; i++) {
      var wx = ((i * 47 + t * 26 * r.dir) % (W + 40) + W + 40) % (W + 40) - 20;
      ctx.beginPath();
      ctx.arc(wx, y + ROWH / 2, 8, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (r.type === 'road') {
    ctx.fillStyle = '#3a4152';
    ctx.fillRect(0, y, W, ROWH);
    ctx.fillStyle = '#ffd166';
    for (i = 0; i < 6; i++) ctx.fillRect(i * 58 + 8, y + ROWH / 2 - 2, 30, 4);
  }
}
function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (game.shake > 0) {
    var s = game.shake * 10;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  var i, r;
  for (i = 0; i < ROWS; i++) drawRowBg(rows[i], i * ROWH, t);

  // logs
  rows.forEach(function (row, idx) {
    if (row.type !== 'water') return;
    var y = idx * ROWH + ROWH / 2;
    logXs(row).forEach(function (lx, li) {
      Kai.rrect(ctx, lx.x, y - 9, lx.w, 18, 9);
      var g = ctx.createLinearGradient(lx.x, y - 9, lx.x, y + 9);
      g.addColorStop(0, '#b07a45'); g.addColorStop(1, '#7c4f26');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(70,40,15,.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(lx.x + 10, y, 5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(lx.x + lx.w - 10, y, 5, 0, Math.PI * 2); ctx.stroke();
      Kai.emoji(ctx, '🍃', lx.x + lx.w / 2, y - 4, 13);
      if (row.croc && li === 1) Kai.emoji(ctx, '🐊', lx.x + lx.w - 16, y - 10, 26);
    });
  });

  // scooters
  var roadY = 5 * ROWH + ROWH / 2;
  scooters.forEach(function (s) {
    Kai.emoji(ctx, '🛵', s.x + s.w / 2, roadY, 30);
  });

  // flies
  flies.forEach(function (f) {
    var bob = Math.sin(t * 6 + f.ph) * 3;
    var y = f.row * ROWH + ROWH / 2 + bob;
    ctx.save(); ctx.globalAlpha = 0.38; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(f.px, y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    Kai.emoji(ctx, '🪰', f.px, y, 26);
  });

  // frog
  var fxPos = frog.px, fyPos = frog.row * ROWH + ROWH / 2;
  var hopLift = 0, squash = 1;
  if (frog.hopT > 0) {
    var k = 1 - frog.hopT / 0.16;
    fxPos = frog.fromPx + (frog.toPx - frog.fromPx) * k;
    var fromY = frog.fromRow * ROWH + ROWH / 2, toY = frog.toRow * ROWH + ROWH / 2;
    fyPos = fromY + (toY - fromY) * k - Math.sin(k * Math.PI) * 13;
    squash = 1 + Math.sin(k * Math.PI) * 0.16;
  }
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath();
  ctx.ellipse(fxPos, frog.row * ROWH + ROWH - 6, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(fxPos, fyPos);
  ctx.scale(squash, 2 - squash > 0 ? 1 / squash : 1);
  if (frog.face < 0) ctx.scale(-1, 1);
  Kai.emoji(ctx, '🐸', 0, 0, 34);
  ctx.restore();

  fx.draw(ctx);
  ctx.restore();
}

var lastFrame = 0;
function loop(now) {
  if (!lastFrame) lastFrame = now;
  var dt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (dt > 0.1) dt = 0.1;
  update(dt);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt);
  fx.update(dt);
  draw(now / 1000);
  requestAnimationFrame(loop);
}

/* ---------- input ---------- */
window.addEventListener('keydown', function (e) {
  var key = Kai.normalizeKey(e);
  if (!key) return;
  if (Kai.overlayKeys(key)) { e.preventDefault(); audio.ensure(); return; }
  if (['up', 'down', 'left', 'right'].indexOf(key) >= 0) {
    e.preventDefault(); audio.ensure();
    if (game.mode === 'playing') hop(key);
    return;
  }
  if (key === 'back' || key === 'star') {
    e.preventDefault();
    if (game.mode === 'playing' || game.mode === 'paused') togglePause();
  }
});
var touchStart = null;
var boardEl = $('board');
boardEl.addEventListener('touchstart', function (e) {
  if (Kai.activeOverlay()) return;
  audio.ensure();
  if (e.changedTouches.length) touchStart = { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
}, { passive: true });
boardEl.addEventListener('touchend', function (e) {
  if (!touchStart || Kai.activeOverlay()) { touchStart = null; return; }
  var t = e.changedTouches[0];
  var dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
  if (game.mode !== 'playing') return;
  if (Math.abs(dx) > Math.abs(dy)) hop(dx > 0 ? 'right' : 'left');
  else hop(dy > 0 ? 'down' : 'up');
}, { passive: true });
boardEl.addEventListener('touchcancel', function () { touchStart = null; });

function sizeBoard() {
  var wrap = $('wrap'), board = $('board');
  if (!wrap || !board) return;
  var maxW = Math.min(wrap.clientWidth - 20, 376);
  var avail = (window.innerHeight || 320) - 148;
  var size = Math.max(150, Math.min(maxW, avail));
  board.style.width = Math.round(size) + 'px';
  board.style.height = Math.round(size) + 'px';
}
window.addEventListener('resize', sizeBoard);
document.addEventListener('visibilitychange', function () {
  if (document.hidden && game.mode === 'playing') togglePause();
});

function bind(id, fn) { var el = $(id); if (el) el.addEventListener('click', function () { audio.ensure(); fn(); }); }
function toggleMute() {
  audio.toggle();
  updateMenu();
  if (!audio.isMuted()) { audio.ensure(); audio.click(); if (game.mode === 'playing') audio.startMusic('pond'); }
}
bind('mute', toggleMute);
bind('muteMenu', toggleMute);
bind('start', startGame);
bind('missions', function () { audio.click(); Kai.renderMissions(state, MISSIONS, missionValue, $('mlist')); Kai.showOverlay('missv'); });
bind('back2', function () { audio.click(); updateMenu(); Kai.showOverlay('menu'); });
bind('home', function () { audio.click(); location.href = '../../index.html'; });
bind('pauseBtn', function () { if (game.mode === 'playing') togglePause(); });
bind('menuBtn', function () { audio.click(); if (game.mode === 'playing') togglePause(); openMenu(); });
bind('resume', togglePause);
bind('restart', function () { if (game.mode === 'paused') claimRun(); startGame(); });
bind('menuP', function () { audio.click(); openMenu(); });
bind('retry', startGame);
bind('menu2', function () { audio.click(); openMenu(); });

resetGame();
sizeBoard();
updateMenu();
refreshHud();
Kai.showOverlay('menu');
save();
requestAnimationFrame(loop);
