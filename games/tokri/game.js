'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'tokri_' + Kai.userName();
var audio = Kai.createAudio('tokri_muted');
Kai.unlockOnFirstGesture(audio);

var MISSIONS = [
  { id: 'score400', title: 'Score 400 in one game', type: 'best', target: 400, reward: 150 },
  { id: 'score1000', title: 'Score 1000 in one game', type: 'best', target: 1000, reward: 450 },
  { id: 'catch50', title: 'Catch 50 cheezein total', type: 'caught', target: 50, reward: 250 },
  { id: 'streak15', title: '15 streak ek saath banao', type: 'bestStreak', target: 15, reward: 350 },
  { id: 'games10', title: 'Play 10 games', type: 'games', target: 10, reward: 200 }
];
var JOKES = [
  'Chef bola: “Samosa gir raha hai, pakdo!” 🥟',
  'Tokri boli: “Mujhe bhi kabhi khaana milta hai!” 🧺',
  'Mirchi boli: “Main toh tohfa hoon!” 🌶️😈',
  'Donut bola: “Aaj main hero hoon!” 🍩'
];
var GOOD = [
  { e: '🥟', pts: 10, w: 30 },
  { e: '🍌', pts: 10, w: 24 },
  { e: '🍎', pts: 10, w: 20 },
  { e: '🍬', pts: 15, w: 12 },
  { e: '🍩', pts: 20, w: 10 },
  { e: '🧁', pts: 20, w: 8 }
];

function defaultState() {
  return { user: Kai.userName(), money: 0, xp: 0, level: 1, best: 0, games: 0, caught: 0, totalScore: 0, bestStreak: 0, missions: [] };
}
var state = Kai.loadProgress(KEY, defaultState);
function save() { Kai.storeSet(KEY, JSON.stringify(state)); }
function missionValue(def) {
  if (def.type === 'best') return state.best;
  if (def.type === 'caught') return state.caught;
  if (def.type === 'bestStreak') return state.bestStreak;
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
var BASKET_Y = H - 26, BASKET_W = 70;
var fx = Kai.makeFx();
var held = {};

var game = {
  mode: 'menu', score: 0, lives: 3, time: 0, level: 1,
  streak: 0, bestStreak: 0, caught: 0, spawnT: 0,
  fever: 0, magnet: 0, magnetReady: false,
  shake: 0, flash: 0, claimed: false, basketSquash: 0
};
var basket = { x: W / 2, vx: 0 };
var chef = { x: W / 2, tx: W / 2, t: 0 };
var items = [], splats = [];

function pickGood() {
  var total = 0, i;
  GOOD.forEach(function (g) { total += g.w; });
  var x = Math.random() * total;
  for (i = 0; i < GOOD.length; i++) {
    x -= GOOD[i].w;
    if (x <= 0) return GOOD[i];
  }
  return GOOD[0];
}
function spawnItem() {
  var r = Math.random(), type, emojiCh, pts = 0, bad = false;
  if (r < 0.06) { type = 'golden'; emojiCh = '⭐'; }
  else if (r < 0.18) { type = 'chilli'; emojiCh = '🌶️'; bad = true; }
  else if (r < 0.22) { type = 'bomb'; emojiCh = '💣'; bad = true; }
  else { type = 'good'; var g = pickGood(); emojiCh = g.e; pts = g.pts; }
  var x = Kai.clamp(chef.x + (Math.random() - 0.5) * 30, 18, W - 18);
  items.push({
    x: x, y: 34, vy: 105 + game.level * 13 + Math.random() * 45,
    vx: (Math.random() - 0.5) * 22, type: type, e: emojiCh, pts: pts, bad: bad,
    rot: (Math.random() - 0.5) * 0.5, vr: (Math.random() - 0.5) * 2.2, ph: Math.random() * 6
  });
}
function runCoins() { return Math.floor(game.score / 8) + Math.floor(game.caught / 2); }
function mult() { return Math.min(4, 1 + Math.floor(game.streak / 8)) * (game.fever > 0 ? 2 : 1); }

function refreshHud() {
  if ($('gscore')) $('gscore').textContent = Math.floor(game.score);
  if ($('gbest')) $('gbest').textContent = Math.max(state.best, Math.floor(game.score));
  if ($('glives')) $('glives').textContent = game.lives > 0 ? '❤️'.repeat(game.lives) : '💔';
}
function updateMenu() {
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mlevel')) $('mlevel').textContent = state.level;
  if ($('mxp')) $('mxp').textContent = state.xp;
  if ($('mneed')) $('mneed').textContent = Kai.xpNeeded(state.level);
  if ($('mmoney')) $('mmoney').textContent = state.money;
  if ($('mbest')) $('mbest').textContent = state.best;
  if ($('mstats')) $('mstats').textContent = 'Games ' + state.games + ' · Pakda 🧺 ' + state.caught + ' · Best streak ' + state.bestStreak;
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
  state.caught += game.caught;
  state.totalScore += Math.floor(game.score);
  state.bestStreak = Math.max(state.bestStreak, game.bestStreak);
  addXpToast(Math.floor(game.score / 12) + Math.floor(game.caught / 2));
  checkMissions();
  save();
}
function showOver(title, text) {
  if ($('otitle')) $('otitle').textContent = title;
  if ($('otext')) $('otext').textContent = text;
  if ($('oscore')) $('oscore').textContent = Math.floor(game.score);
  if ($('obest')) $('obest').textContent = state.best;
  if ($('ocatch')) $('ocatch').textContent = game.caught;
  if ($('obeststreak')) $('obeststreak').textContent = game.bestStreak;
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
function loseLife(kind, x, y) {
  game.lives--;
  game.streak = 0;
  game.fever = 0;
  game.shake = 0.45;
  game.flash = 0.25;
  fx.burst(x || basket.x, y || BASKET_Y - 16, '#ff6b6b', 16);
  if (kind === 'chilli') {
    fx.text(basket.x, BASKET_Y - 40, 'MIRCHI! 🌶️😭', '#ff9d9d');
    audio.hurt();
    Kai.toast(Kai.choice(['Chef bola: "Woh mirchi thi!" 🌶️', 'Aankhon me paani... mirchi pakad li! 😭']));
  } else if (kind === 'bomb') {
    fx.text(basket.x, BASKET_Y - 40, 'DHAMAKA! 💥', '#fde047');
    audio.bad(); audio.noise(0.35, 0.2, true);
    Kai.toast('Tokri ud gayi! 💥 Dobara try karo!');
  } else {
    fx.text(x || basket.x, H - 18, 'GIR GAYA! 😱', '#fff');
    audio.bad();
    Kai.toast(Kai.choice(['Chef bola: "Arre, gir gaya!" 😅', 'Ek cheez floor par... saaf karna padega!', 'Tokri boli: "Main toh taiyaar thi!" 🧺']));
  }
  Kai.vibrate(120);
  refreshHud();
  if (game.lives <= 0) {
    endGame(kind === 'bomb' ? 'Tokri Blast! 💥' : 'Tokri Khali! 🧺', 'Teenon jaan gayi. Agli baar mirchi se door rehna!');
  }
}
function tryMagnet() {
  if (game.mode !== 'playing') return;
  if (game.magnet > 0) return;
  if (!game.magnetReady) {
    audio.buzz();
    Kai.toast('Magnet 🧲 ke liye 10 streak chahiye! Abhi ' + game.streak + '/10');
    return;
  }
  game.magnet = 5;
  game.magnetReady = false;
  game.streak = 0;
  audio.level();
  Kai.toast('MAGNET ON! 🧲 Sab tokri ki taraf!');
  fx.burst(basket.x, BASKET_Y - 10, '#7dd3fc', 18);
}
function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused'; audio.stopMusic();
    if ($('pscore')) $('pscore').textContent = Math.floor(game.score);
    if ($('pcatch')) $('pcatch').textContent = game.caught;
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
function resetGame() {
  game.score = 0; game.lives = 3; game.time = 0; game.level = 1;
  game.streak = 0; game.bestStreak = 0; game.caught = 0; game.spawnT = 0.4;
  game.fever = 0; game.magnet = 0; game.magnetReady = false;
  game.shake = 0; game.flash = 0; game.claimed = false; game.basketSquash = 0;
  basket.x = W / 2; basket.vx = 0;
  chef.x = W / 2; chef.tx = W / 2; chef.t = 0;
  items = []; splats = [];
  fx.clear();
  refreshHud();
}
function startGame() {
  resetGame();
  game.mode = 'playing';
  Kai.showOverlay(null);
  audio.ensure(); audio.click(); audio.startMusic('kitchen');
  Kai.toast('Samosa pakdo, mirchi chhodo! 🥟');
}

function update(dt) {
  // chef wanders always (menu looks alive too)
  chef.t -= dt;
  if (chef.t <= 0) {
    chef.tx = 40 + Math.random() * (W - 80);
    chef.t = 1.2 + Math.random() * 1.6;
  }
  chef.x += (chef.tx - chef.x) * Math.min(1, dt * 2.2);

  if (game.mode !== 'playing') return;
  game.time += dt;
  var nl = 1 + Math.floor(game.time / 16);
  if (nl > game.level) {
    game.level = nl;
    audio.level();
    Kai.toast('Level ' + nl + '! Chef aur tez ho gaya! 👨‍🍳');
  }
  if (game.fever > 0) game.fever -= dt;
  if (game.magnet > 0) game.magnet -= dt;
  if (game.basketSquash > 0) game.basketSquash -= dt;

  var sp = 225, mx = 0;
  if (held.left) mx -= 1;
  if (held.right) mx += 1;
  if (touchTarget !== null) {
    var dx = touchTarget - basket.x;
    basket.x += Kai.clamp(dx, -sp * 1.6 * dt, sp * 1.6 * dt);
    if (Math.abs(dx) > 4) mx = dx > 0 ? 1 : -1;
  } else {
    basket.x += mx * sp * dt;
  }
  basket.x = Kai.clamp(basket.x, BASKET_W / 2 - 4, W - BASKET_W / 2 + 4);
  basket.vx = mx * sp;

  game.spawnT -= dt;
  if (game.spawnT <= 0) {
    spawnItem();
    game.spawnT = Math.max(0.34, 0.9 - game.level * 0.07) * (0.75 + Math.random() * 0.5);
  }

  for (var i = items.length - 1; i >= 0; i--) {
    var it = items[i];
    it.y += it.vy * dt;
    it.x += it.vx * dt;
    it.rot += it.vr * dt;
    it.ph += dt * 5;
    if (game.magnet > 0 && it.y > H * 0.3) {
      it.x += (basket.x - it.x) * Math.min(1, dt * 4.5);
    }
    var inBasket = it.y > BASKET_Y - 22 && it.y < BASKET_Y + 14 && Math.abs(it.x - basket.x) < BASKET_W / 2 + 6;
    if (inBasket) {
      items.splice(i, 1);
      if (it.type === 'chilli') { loseLife('chilli', it.x, it.y); }
      else if (it.type === 'bomb') { loseLife('bomb', it.x, it.y); }
      else if (it.type === 'golden') {
        game.fever = 8;
        game.score += 30 * mult();
        game.streak++;
        game.bestStreak = Math.max(game.bestStreak, game.streak);
        game.caught++;
        fx.burst(it.x, it.y, '#ffd166', 20);
        fx.text(it.x, it.y - 14, 'FEVER! ⭐ x2 points', '#ffd166');
        audio.coin(); audio.level();
        Kai.toast('Golden ⭐! Ab double points!');
        game.basketSquash = 0.25;
        Kai.vibrate(50);
      } else {
        game.streak++;
        game.bestStreak = Math.max(game.bestStreak, game.streak);
        if (game.streak >= 10) game.magnetReady = true;
        var pts = it.pts * mult();
        game.score += pts;
        game.caught++;
        game.basketSquash = 0.18;
        fx.burst(it.x, BASKET_Y - 12, '#ffd166', 8);
        fx.text(it.x, BASKET_Y - 34, '+' + pts + ' ' + it.e, '#fff');
        fx.text(basket.x, BASKET_Y - 52, game.streak >= 3 ? 'Streak ' + game.streak + ' 🔥' : '', '#ffb84d');
        audio.good();
        if (game.streak === 10) { audio.coin(); Kai.toast('Magnet ready! 5 dabao 🧲'); }
        Kai.vibrate(25);
      }
      refreshHud();
      if (game.mode !== 'playing') return;
      continue;
    }
    if (it.y > H + 16) {
      items.splice(i, 1);
      if (it.bad) {
        game.score += 5;
        fx.text(it.x, H - 26, 'Bach gaye! +5 😎', '#bef264');
        audio.pop();
      } else {
        splats.push({ x: it.x, t: 1.6 });
        loseLife('miss', it.x, H - 12);
      }
      refreshHud();
      if (game.mode !== 'playing') return;
    }
  }
  refreshHud();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (game.shake > 0) {
    var s = game.shake * 12;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  var bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#7a3b12');
  bg.addColorStop(0.55, '#5b2a0e');
  bg.addColorStop(1, '#33200d');
  ctx.fillStyle = bg;
  ctx.fillRect(-14, -14, W + 28, H + 28);

  // wall tiles + shelf
  ctx.strokeStyle = 'rgba(255,220,180,.09)';
  ctx.lineWidth = 1;
  var i;
  for (i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(i * 56, 0); ctx.lineTo(i * 56, H - 24); ctx.stroke(); }
  for (i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(0, i * 52); ctx.lineTo(W, i * 52); ctx.stroke(); }
  ctx.fillStyle = '#4a2c14';
  ctx.fillRect(0, 52, W, 8);
  Kai.emoji(ctx, '🍯', 26, 40, 20);
  Kai.emoji(ctx, '🧂', 58, 40, 18);
  Kai.emoji(ctx, '🫙', W - 30, 40, 20);
  // floor
  ctx.fillStyle = '#2a1a0c';
  ctx.fillRect(-14, H - 24, W + 28, 38);

  // landing hints
  items.forEach(function (it) {
    if (it.y < H - 40) {
      ctx.save();
      ctx.globalAlpha = it.bad ? 0.35 : 0.2;
      ctx.strokeStyle = it.bad ? '#fca5a5' : '#fff';
      ctx.setLineDash ? ctx.setLineDash([3, 4]) : null;
      ctx.beginPath(); ctx.arc(it.x, H - 12, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  });

  // splats on floor
  splats.forEach(function (sp) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.75, sp.t);
    ctx.fillStyle = '#a16207';
    ctx.beginPath(); ctx.ellipse(sp.x, H - 12, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });

  // chef at the top
  var bob = Math.sin(t * 3 + chef.x * 0.02) * 2;
  Kai.emoji(ctx, '👨‍🍳', chef.x, 22 + bob, 30);
  Kai.emoji(ctx, '🥟', chef.x + 16, 34 + bob, 12);

  // items
  items.forEach(function (it) {
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(it.rot);
    if (it.type === 'golden') {
      ctx.globalAlpha = 0.35 + Math.sin(t * 8) * 0.12;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    Kai.emoji(ctx, it.e, 0, 0, 26);
    ctx.restore();
  });

  // magnet field
  if (game.magnet > 0) {
    ctx.save();
    ctx.globalAlpha = 0.16 + Math.sin(t * 10) * 0.05;
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath(); ctx.arc(basket.x, BASKET_Y - 10, 115, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    Kai.emoji(ctx, '🧲', basket.x, BASKET_Y - 96, 20);
  }

  // basket
  var sq = game.basketSquash > 0 ? 1 - game.basketSquash * 0.7 : 1;
  ctx.save();
  ctx.translate(basket.x, BASKET_Y);
  ctx.scale(2 - sq > 1.2 ? 1.2 : 2 - sq, sq);
  Kai.emoji(ctx, '🧺', 0, 0, 56);
  ctx.restore();
  // after squash restore scale the translate above may leak; reset transform:
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (game.shake > 0) {
    var s2 = game.shake * 12;
    ctx.translate((Math.random() - 0.5) * s2, (Math.random() - 0.5) * s2);
  }

  // magnet meter
  var mw = W - 40, mx = 20, my = H - 20;
  ctx.fillStyle = 'rgba(0,0,0,.5)';
  ctx.fillRect(mx - 2, my - 2, mw + 4, 10);
  var mp = game.magnet > 0 ? game.magnet / 5 : Kai.clamp(game.streak / 10, 0, 1);
  ctx.fillStyle = game.magnetReady || game.magnet > 0 ? '#38bdf8' : '#fb923c';
  ctx.fillRect(mx, my, mw * mp, 6);
  ctx.font = 'bold 10px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.fillText(game.magnet > 0 ? '🧲 MAGNET ON!' : (game.magnetReady ? '5 dabao = MAGNET 🧲' : 'Magnet: ' + game.streak + '/10'), W / 2, my - 5);

  fx.draw(ctx);

  if (game.fever > 0) {
    var hue = [255, 180, 60];
    ctx.strokeStyle = 'rgba(255,' + (140 + Math.floor(Math.sin(t * 8) * 60)) + ',60,.85)';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, W - 4, H - 4);
    Kai.emoji(ctx, '🔥 FEVER x2 🔥', W / 2, 64, 15);
  }
  if (game.flash > 0) {
    ctx.fillStyle = 'rgba(220,38,38,' + (game.flash * 0.7) + ')';
    ctx.fillRect(-14, -14, W + 28, H + 28);
  }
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
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt);
  for (var i = splats.length - 1; i >= 0; i--) { splats[i].t -= dt; if (splats[i].t <= 0) splats.splice(i, 1); }
  fx.update(dt);
  draw(now / 1000);
  requestAnimationFrame(loop);
}

/* ---------- input ---------- */
var touchTarget = null;
function boardX(touch) {
  var r = $('board').getBoundingClientRect();
  return (touch.clientX - r.left) * W / r.width;
}
var boardEl = $('board');
boardEl.addEventListener('touchstart', function (e) {
  if (Kai.activeOverlay() || game.mode !== 'playing') return;
  audio.ensure();
  if (e.changedTouches.length) touchTarget = boardX(e.changedTouches[0]);
}, { passive: true });
boardEl.addEventListener('touchmove', function (e) {
  if (e.changedTouches.length && game.mode === 'playing') touchTarget = boardX(e.changedTouches[0]);
}, { passive: true });
function clearTouch() { touchTarget = null; }
boardEl.addEventListener('touchend', clearTouch);
boardEl.addEventListener('touchcancel', clearTouch);

window.addEventListener('keydown', function (e) {
  var key = Kai.normalizeKey(e);
  if (!key) return;
  if (Kai.overlayKeys(key)) { e.preventDefault(); audio.ensure(); return; }
  if (key === 'left' || key === 'right') {
    e.preventDefault(); held[key] = true; audio.ensure();
    if (game.mode === 'playing' && !e.repeat) audio.move();
    return;
  }
  if (key === 'up' || key === 'down') { e.preventDefault(); return; }
  if (key === 'ok') {
    e.preventDefault(); audio.ensure();
    if (game.mode === 'playing') tryMagnet();
    else if (game.mode === 'paused') togglePause();
    return;
  }
  if (key === 'back' || key === 'star') {
    e.preventDefault();
    if (game.mode === 'playing' || game.mode === 'paused') togglePause();
  }
});
window.addEventListener('keyup', function (e) {
  var key = Kai.normalizeKey(e);
  if (key) held[key] = false;
});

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
