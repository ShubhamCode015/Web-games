'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'makkhi_' + Kai.userName();
var audio = Kai.createAudio('makkhi_muted');
Kai.unlockOnFirstGesture(audio);

var MISSIONS = [
  { id: 'score300', title: 'Score 300 in one game', type: 'best', target: 300, reward: 150 },
  { id: 'score800', title: 'Score 800 in one game', type: 'best', target: 800, reward: 400 },
  { id: 'hits25', title: 'Maaro 25 makkhiyan total', type: 'hits', target: 25, reward: 250 },
  { id: 'combo10', title: '10 streak ek saath banao', type: 'bestCombo', target: 10, reward: 350 },
  { id: 'games10', title: 'Play 10 games', type: 'games', target: 10, reward: 250 }
];
var JOKES = [
  'Makkhi boli: “Pakad sakte ho toh pakdo!” 😎',
  'Chapad bola: “Aaj toh meri Eid hai!” 🖐️',
  'Golden makkhi boli: “Main ameer hoon!” ✨',
  'Bee boli: “Mujhe mat maaro, main kaatungi!” 🐝'
];

function defaultState() {
  return { user: Kai.userName(), money: 0, xp: 0, level: 1, best: 0, games: 0, hits: 0, totalScore: 0, bestCombo: 0, missions: [] };
}
var state = Kai.loadProgress(KEY, defaultState);
function save() { Kai.storeSet(KEY, JSON.stringify(state)); }
function missionValue(def) {
  if (def.type === 'best') return state.best;
  if (def.type === 'hits') return state.hits;
  if (def.type === 'bestCombo') return state.bestCombo;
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
var COLS = 4, ROWS = 4, CW = W / COLS, CH = H / ROWS;
var fx = Kai.makeFx();

var game = {
  mode: 'menu', score: 0, timeLeft: 60, elapsed: 0,
  streak: 0, bestStreak: 0, hits: 0, miss: 0,
  slapCd: 0, slapAnim: 0, stun: 0, spawnT: 0, claimed: false
};
var cursor = { col: 1, row: 1 };
var flies = [], splats = [], plates = [];

function makePlates() {
  plates = [{ c: 0, r: 2 }, { c: 3, r: 0 }, { c: 2, r: 3 }];
}
function flyType() {
  var x = Math.random();
  if (x < 0.12) return 'golden';
  if (x < 0.30) return 'bee';
  if (x < 0.38) return 'lady';
  return 'fly';
}
function flyLife(type) {
  var faster = Math.max(0, game.elapsed / 60);
  if (type === 'golden') return 1.25;
  if (type === 'bee') return 2.8;
  if (type === 'lady') return 2.0;
  return 2.5 - faster * 0.9;
}
function spawnFly() {
  var tries = 0;
  while (tries < 12) {
    tries++;
    var c = Kai.rnd(COLS), r = Kai.rnd(ROWS), free = true;
    flies.forEach(function (f) { if (f.col === c && f.row === r) free = false; });
    if (!free) continue;
    var type = flyType();
    flies.push({ col: c, row: r, type: type, life: flyLife(type), max: flyLife(type), ph: Math.random() * 6.28 });
    return;
  }
}
function maxActive() { return Math.min(4, 3 + Math.floor(game.elapsed / 25)); }
function mult() { return Math.min(5, 1 + Math.floor(game.streak / 4)); }
function runCoins() { return Math.floor(game.score / 5) + game.hits; }

function refreshHud() {
  if ($('gscore')) $('gscore').textContent = Math.floor(game.score);
  if ($('gtime')) $('gtime').textContent = Math.max(0, Math.ceil(game.timeLeft));
  if ($('gcombo')) {
    $('gcombo').textContent = 'x' + mult() + (game.streak > 1 ? ' 🔥' + game.streak : '');
    if ($('gcombo').parentNode) $('gcombo').parentNode.className = 'box gold';
  }
}
function updateMenu() {
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mlevel')) $('mlevel').textContent = state.level;
  if ($('mxp')) $('mxp').textContent = state.xp;
  if ($('mneed')) $('mneed').textContent = Kai.xpNeeded(state.level);
  if ($('mmoney')) $('mmoney').textContent = state.money;
  if ($('mbest')) $('mbest').textContent = state.best;
  if ($('mstats')) $('mstats').textContent = 'Games ' + state.games + ' · Maari 🪰 ' + state.hits + ' · Best streak ' + state.bestCombo;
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
  state.hits += game.hits;
  state.totalScore += Math.floor(game.score);
  state.bestCombo = Math.max(state.bestCombo, game.bestStreak);
  addXpToast(Math.floor(game.score / 10) + game.hits);
  checkMissions();
  save();
}
function showOver() {
  if ($('oscore')) $('oscore').textContent = Math.floor(game.score);
  if ($('obest')) $('obest').textContent = state.best;
  if ($('ohits')) $('ohits').textContent = game.hits;
  if ($('obestcombo')) $('obestcombo').textContent = game.bestStreak;
  if ($('ocoins')) $('ocoins').textContent = runCoins();
  refreshHud();
  Kai.showOverlay('over');
}
function endGame() {
  if (game.mode !== 'playing') return;
  game.mode = 'over';
  audio.stopMusic();
  claimRun();
  if (game.score >= state.best && game.score > 0) audio.win(); else audio.lose();
  showOver();
}
function resetGame() {
  game.score = 0; game.timeLeft = 60; game.elapsed = 0;
  game.streak = 0; game.bestStreak = 0; game.hits = 0; game.miss = 0;
  game.slapCd = 0; game.slapAnim = 0; game.stun = 0; game.spawnT = 0.2;
  game.claimed = false;
  cursor.col = 1; cursor.row = 1;
  flies = []; splats = [];
  makePlates();
  fx.clear();
  spawnFly(); spawnFly(); spawnFly();
  refreshHud();
}
function startGame() {
  resetGame();
  game.mode = 'playing';
  Kai.showOverlay(null);
  audio.ensure(); audio.click(); audio.startMusic('kitchen');
  Kai.toast('Chapad ready hai! MAARO! 🖐️');
}
function cellCenter(c, r) { return { x: c * CW + CW / 2, y: r * CH + CH / 2 }; }

function slap() {
  if (game.mode !== 'playing' || game.slapCd > 0) return;
  game.slapCd = 0.22; game.slapAnim = 0.18;
  if (game.stun > 0) { audio.buzz(); return; }
  var ctr = cellCenter(cursor.col, cursor.row);
  var idx = -1, i;
  for (i = 0; i < flies.length; i++) {
    if (flies[i].col === cursor.col && flies[i].row === cursor.row) { idx = i; break; }
  }
  audio.slap();
  if (idx < 0) {
    game.miss++;
    game.streak = 0;
    fx.text(ctr.x, ctr.y - 10, 'Hawa me! 😅', '#dbeafe');
    splats.push({ x: ctr.x, y: ctr.y, t: 0.5, color: 'rgba(255,255,255,.35)' });
    refreshHud();
    return;
  }
  var f = flies[idx];
  flies.splice(idx, 1);
  if (f.type === 'bee') {
    game.streak = 0;
    game.stun = 1.0;
    game.score = Math.max(0, game.score - 20);
    splats.push({ x: ctr.x, y: ctr.y, t: 1.2, color: '#fde047' });
    fx.burst(ctr.x, ctr.y, '#fde047', 14);
    fx.text(ctr.x, ctr.y - 14, 'BEE KAATI! 🐝 -20', '#fde047');
    audio.hurt();
    Kai.vibrate(130);
    Kai.toast('Bee boli: "Maine kaha tha!" 😭');
  } else {
    game.streak += f.type === 'golden' ? 2 : 1;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    game.hits++;
    var pts, label;
    if (f.type === 'golden') { pts = 50 * mult(); label = 'GOLDEN! +' + pts + ' ✨'; }
    else if (f.type === 'lady') { pts = 15 * mult(); label = '+' + pts + ' 🐞 +3s'; game.timeLeft += 3; }
    else { pts = 10 * mult(); label = 'CHAPAK! +' + pts; }
    game.score += pts;
    var color = f.type === 'golden' ? '#ffd166' : (f.type === 'lady' ? '#fda4af' : '#a3e635');
    f.type === 'golden' ? audio.coin() : audio.pop();
    if (f.type !== 'golden') audio.good();
    splats.push({ x: ctr.x, y: ctr.y, t: 1.4, color: color });
    fx.burst(ctr.x, ctr.y, color, f.type === 'golden' ? 22 : 12);
    fx.text(ctr.x, ctr.y - 16, label, color);
    if (game.streak === 5 || game.streak === 10 || game.streak === 15) {
      Kai.toast('Streak ' + game.streak + '! Chapad champion! 🔥');
      audio.level();
    }
    Kai.vibrate(30);
  }
  refreshHud();
}
function moveCursor(dc, dr) {
  if (game.mode !== 'playing') return;
  var nc = Kai.clamp(cursor.col + dc, 0, COLS - 1);
  var nr = Kai.clamp(cursor.row + dr, 0, ROWS - 1);
  if (nc !== cursor.col || nr !== cursor.row) {
    cursor.col = nc; cursor.row = nr;
    audio.move();
  }
}
function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused'; audio.stopMusic();
    if ($('pscore')) $('pscore').textContent = Math.floor(game.score);
    if ($('phits')) $('phits').textContent = game.hits;
    Kai.showOverlay('pausev');
  } else if (game.mode === 'paused') {
    game.mode = 'playing'; audio.startMusic('kitchen');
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

function update(dt) {
  if (game.mode !== 'playing') return;
  game.elapsed += dt;
  game.timeLeft -= dt;
  if (game.slapCd > 0) game.slapCd -= dt;
  if (game.slapAnim > 0) game.slapAnim -= dt;
  if (game.stun > 0) game.stun -= dt;
  if (game.timeLeft <= 0) { game.timeLeft = 0; refreshHud(); endGame(); return; }

  game.spawnT -= dt;
  if (game.spawnT <= 0) {
    if (flies.length < maxActive()) spawnFly();
    game.spawnT = Math.max(0.3, 0.55 - game.elapsed * 0.004);
  }
  for (var i = flies.length - 1; i >= 0; i--) {
    var f = flies[i];
    f.life -= dt;
    if (f.life <= 0) {
      var ctr = cellCenter(f.col, f.row);
      if (f.type === 'fly' || f.type === 'golden') {
        game.streak = 0;
        fx.text(ctr.x, ctr.y - 12, f.type === 'golden' ? 'Golden bhaaga! 😭' : 'Bhaag gayi! 💨', '#dbeafe');
        audio.buzz();
      }
      flies.splice(i, 1);
    }
  }
  for (i = splats.length - 1; i >= 0; i--) {
    splats[i].t -= dt;
    if (splats[i].t <= 0) splats.splice(i, 1);
  }
  refreshHud();
}

function drawFlyEmoji(f, x, y, t) {
  var jit = Math.sin(t * 22 + f.ph) * 3;
  if (f.type === 'golden') {
    ctx.save();
    ctx.globalAlpha = 0.38 + Math.sin(t * 6) * 0.12;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    Kai.emoji(ctx, '✨', x - 12, y - 12, 20);
    Kai.emoji(ctx, '🪰', x + jit, y, 34);
  } else if (f.type === 'bee') {
    ctx.save();
    ctx.globalAlpha = 0.3; ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    Kai.emoji(ctx, '🐝', x + jit, y, 38);
    Kai.emoji(ctx, '💢', x + 20, y - 18, 17);
  } else if (f.type === 'lady') {
    Kai.emoji(ctx, '🐞', x + jit * 0.5, y, 36);
  } else {
    ctx.save();
    ctx.globalAlpha = 0.32; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 23, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    Kai.emoji(ctx, '🪰', x + jit, y, 36);
  }
  // lifetime bar
  var pct = Kai.clamp(f.life / f.max, 0, 1);
  if (pct < 0.45) {
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fillRect(x - 14, y + 18, 28, 4);
    ctx.fillStyle = pct < 0.22 ? '#ef4444' : '#fbbf24';
    ctx.fillRect(x - 14, y + 18, 28 * pct, 4);
  }
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  var i, c, r;
  // checkered tablecloth
  for (r = 0; r < ROWS; r++) {
    for (c = 0; c < COLS; c++) {
      ctx.fillStyle = (c + r) % 2 ? '#f7e3c3' : '#f2cfa3';
      ctx.fillRect(c * CW, r * CH, CW, CH);
    }
  }
  ctx.strokeStyle = 'rgba(160,90,40,.35)';
  ctx.lineWidth = 1;
  for (c = 0; c <= COLS; c++) { ctx.beginPath(); ctx.moveTo(c * CW, 0); ctx.lineTo(c * CW, H); ctx.stroke(); }
  for (r = 0; r <= ROWS; r++) { ctx.beginPath(); ctx.moveTo(0, r * CH); ctx.lineTo(W, r * CH); ctx.stroke(); }

  // plates as decoys
  plates.forEach(function (p) {
    var ctr = cellCenter(p.c, p.r);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ctr.x, ctr.y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(ctr.x, ctr.y, 17, 0, Math.PI * 2); ctx.stroke();
  });

  // splats
  splats.forEach(function (s) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.8, s.t);
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(s.x, s.y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s.x + 9, s.y + 5, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s.x - 8, s.y - 6, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });

  // flies
  flies.forEach(function (f) {
    var ctr = cellCenter(f.col, f.row);
    drawFlyEmoji(f, ctr.x, ctr.y + Math.sin(t * 9 + f.ph) * 4, t);
  });

  // cursor: chapad target
  var ctr2 = cellCenter(cursor.col, cursor.row);
  var handScale = game.slapAnim > 0 ? 1.35 : 1;
  ctx.save();
  ctx.strokeStyle = game.stun > 0 ? '#ef4444' : '#dc2626';
  ctx.lineWidth = 3;
  Kai.rrect(ctx, cursor.col * CW + 3, cursor.row * CH + 3, CW - 6, CH - 6, 10);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(ctr2.x + 18, ctr2.y + 20);
  ctx.scale(handScale, handScale);
  if (game.slapAnim > 0) ctx.rotate(-0.5);
  Kai.emoji(ctx, '🖐️', 0, 0, 24);
  ctx.restore();
  if (game.stun > 0) Kai.emoji(ctx, '😵', ctr2.x, ctr2.y - 24, 18);

  fx.draw(ctx);

  // time bar
  var tp = Kai.clamp(game.timeLeft / 60, 0, 1);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(8, 6, W - 16, 7);
  ctx.fillStyle = tp > 0.25 ? '#fbbf24' : '#ef4444';
  ctx.fillRect(8, 6, (W - 16) * tp, 7);
}

var lastFrame = 0;
function loop(now) {
  if (!lastFrame) lastFrame = now;
  var dt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (dt > 0.1) dt = 0.1;
  update(dt);
  fx.update(dt);
  draw(now / 1000);
  requestAnimationFrame(loop);
}

/* ---------- input ---------- */
window.addEventListener('keydown', function (e) {
  var key = Kai.normalizeKey(e);
  if (!key) return;
  if (Kai.overlayKeys(key)) { e.preventDefault(); audio.ensure(); return; }
  if (game.mode !== 'playing') {
    if (key === 'back' && game.mode === 'paused') { e.preventDefault(); togglePause(); }
    return;
  }
  e.preventDefault(); audio.ensure();
  if (key === 'up') moveCursor(0, -1);
  else if (key === 'down') moveCursor(0, 1);
  else if (key === 'left') moveCursor(-1, 0);
  else if (key === 'right') moveCursor(1, 0);
  else if (key === 'ok') slap();
  else if (key === 'back' || key === 'star') togglePause();
});
boardClick();
function boardClick() {
  var boardEl = $('board');
  boardEl.addEventListener('touchstart', function (e) {
    if (Kai.activeOverlay() || game.mode !== 'playing') return;
    audio.ensure();
    var t = e.changedTouches[0];
    if (!t) return;
    var r = boardEl.getBoundingClientRect();
    cursor.col = Kai.clamp(Math.floor((t.clientX - r.left) * W / r.width / CW), 0, COLS - 1);
    cursor.row = Kai.clamp(Math.floor((t.clientY - r.top) * H / r.height / CH), 0, ROWS - 1);
    slap();
  }, { passive: true });
}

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
  if (!audio.isMuted()) { audio.ensure(); audio.click(); if (game.mode === 'playing') audio.startMusic('kitchen'); }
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
