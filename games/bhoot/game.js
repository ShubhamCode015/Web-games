'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'bhoot_' + Kai.userName();
var MUTE_KEY = 'bhoot_muted';
var audio = Kai.createAudio(MUTE_KEY);
Kai.unlockOnFirstGesture(audio);

var MISSIONS = [
  { id: 'score250', title: 'Score 250 in one game', type: 'best', target: 250, reward: 150 },
  { id: 'score700', title: 'Score 700 in one game', type: 'best', target: 700, reward: 350 },
  { id: 'score1500', title: 'Score 1500 in one game', type: 'best', target: 1500, reward: 700 },
  { id: 'diya20', title: 'Collect 20 diyas total', type: 'diya', target: 20, reward: 200 },
  { id: 'games10', title: 'Play 10 games', type: 'games', target: 10, reward: 250 },
  { id: 'survive60', title: 'Survive 60 seconds in one game', type: 'survive', target: 60, reward: 400 }
];
var JOKES = [
  'Bhoot bola: "Aaj toh tu gaya!" 😱',
  'Aunty ghost boli: "Beta, khana khaya?" 👻',
  'Ek bhoot chhup gaya... doosra diary likh raha hai 📝',
  'Bhoot ne selfie lene ko bola, tum bhaag gaye! 🤳'
];

function defaultState() {
  return { user: Kai.userName(), money: 0, xp: 0, level: 1, best: 0, games: 0, diya: 0, totalScore: 0, bestSurvive: 0, missions: [] };
}
var state = Kai.loadProgress(KEY, defaultState);
function save() { Kai.storeSet(KEY, JSON.stringify(state)); }

function missionValue(def) {
  if (def.type === 'best') return state.best;
  if (def.type === 'diya') return state.diya;
  if (def.type === 'games') return state.games;
  if (def.type === 'survive') return state.bestSurvive;
  return 0;
}
function checkMissions() {
  var got = Kai.syncMissions(state, MISSIONS, missionValue);
  got.forEach(function (def) {
    audio.coin();
    Kai.toast('Mission: ' + def.title + ' +' + def.reward + ' 🪙');
  });
}

var canvas = $('c'), ctx = canvas.getContext('2d');
var W = canvas.width, H = canvas.height;
var fx = Kai.makeFx();
var held = {};
var lastTaunt = 0;

var game = {
  mode: 'menu', time: 0, level: 1, score: 0, scoreTick: 0,
  lives: 3, invuln: 0, star: 0, dashCd: 0, dashT: 0,
  light: 130, spawnT: 0, diyaN: 0, chain: 0, chainT: 0,
  shake: 0, claimed: false, face: 1
};
var player = { x: W / 2, y: H * 0.72, r: 13, vx: 0, vy: 0 };
var ghosts = [], diyas = [], trees = [];
(function () {
  var seed = 7;
  function srand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  for (var i = 0; i < 9; i++) trees.push({ x: srand() * W, s: 0.7 + srand() * 0.7, ph: srand() * 6 });
})();

function addXpToast(n) {
  var gained = Kai.addXp(state, n);
  if (gained) { audio.level(); Kai.toast('Level up! Lv ' + state.level + ' 🎉'); }
}
function runCoins() { return Math.floor(game.score / 10) + game.diyaN * 2; }

function refreshHud() {
  var s = $('gscore'), b = $('gbest'), l = $('glives');
  if (s) s.textContent = Math.floor(game.score);
  if (b) b.textContent = Math.max(state.best, Math.floor(game.score));
  if (l) l.textContent = game.lives > 0 ? '❤️'.repeat(game.lives) : '💔';
}
function updateMenu() {
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mlevel')) $('mlevel').textContent = state.level;
  if ($('mxp')) $('mxp').textContent = state.xp;
  if ($('mneed')) $('mneed').textContent = Kai.xpNeeded(state.level);
  if ($('mmoney')) $('mmoney').textContent = state.money;
  if ($('mbest')) $('mbest').textContent = state.best;
  if ($('mstats')) $('mstats').textContent = 'Games ' + state.games + ' · Diya 🪔 ' + state.diya + ' · Best time ' + Math.floor(state.bestSurvive) + 's';
  if ($('mjoke')) $('mjoke').textContent = Kai.choice(JOKES);
  var m1 = $('mute'), m2 = $('muteMenu');
  if (m1) m1.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
  if (m2) m2.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
}

function spawnGhost() {
  var side = Kai.rnd(4), x, y;
  if (side === 0) { x = Math.random() * W; y = -20; }
  else if (side === 1) { x = Math.random() * W; y = H + 20; }
  else if (side === 2) { x = -20; y = Math.random() * H; }
  else { x = W + 20; y = Math.random() * H; }
  var big = Math.random() < 0.25;
  ghosts.push({
    x: x, y: y, big: big,
    r: big ? 19 : 13,
    sp: (big ? 26 : 38) + Math.random() * 14 + (game.level - 1) * 4,
    ph: Math.random() * 6.28, wob: 0.5 + Math.random() * 0.8
  });
}
function spawnDiya() {
  diyas.push({ x: 28 + Math.random() * (W - 56), y: 50 + Math.random() * (H - 110), life: 9, ph: Math.random() * 6 });
}
function resetGame() {
  game.time = 0; game.level = 1; game.score = 0; game.scoreTick = 0;
  game.lives = 3; game.invuln = 0; game.star = 0; game.dashCd = 0; game.dashT = 0;
  game.light = 135; game.spawnT = 0.5; game.diyaN = 0; game.chain = 0; game.chainT = 0;
  game.shake = 0; game.claimed = false; game.face = 1;
  player.x = W / 2; player.y = H * 0.72; player.vx = 0; player.vy = 0;
  ghosts = []; diyas = [];
  fx.clear();
  spawnDiya();
  refreshHud();
}
function startGame() {
  resetGame();
  game.mode = 'playing';
  Kai.showOverlay(null);
  audio.ensure(); audio.click(); audio.startMusic('spooky');
  Kai.toast('Diya jalao, bhoot se bacho! 🪔');
}
function claimRun() {
  if (game.claimed) return;
  game.claimed = true;
  var coins = runCoins();
  state.money += coins;
  state.best = Math.max(state.best, Math.floor(game.score));
  state.games++;
  state.diya += game.diyaN;
  state.totalScore += Math.floor(game.score);
  state.bestSurvive = Math.max(state.bestSurvive, Math.floor(game.time));
  addXpToast(Math.floor(game.score / 8) + game.diyaN * 3);
  checkMissions();
  save();
  return coins;
}
function showOver(title, text) {
  if ($('otitle')) $('otitle').textContent = title;
  if ($('otext')) $('otext').textContent = text;
  if ($('oscore')) $('oscore').textContent = Math.floor(game.score);
  if ($('obest')) $('obest').textContent = state.best;
  if ($('odiya')) $('odiya').textContent = game.diyaN;
  if ($('ocoins')) $('ocoins').textContent = runCoins();
  refreshHud();
  Kai.showOverlay('over');
}
function endGame(title, text, soundFn) {
  if (game.mode !== 'playing') return;
  game.mode = 'over';
  audio.stopMusic();
  claimRun();
  if (soundFn) soundFn();
  showOver(title, text);
}
function hurt(fromX, fromY) {
  if (game.invuln > 0 || game.star > 0) return;
  game.lives--;
  game.chain = 0;
  game.invuln = 1.6;
  game.shake = 0.45;
  game.light = Math.max(60, game.light - 25);
  fx.burst(player.x, player.y, '#ff6b6b', 16);
  fx.text(player.x, player.y - 20, 'OUCH! 😵', '#ff9d9d');
  audio.hurt();
  Kai.vibrate(120);
  Kai.toast(Kai.choice(['Bhoot ne pakad liya! 😱', 'Arey! Bhoot peeche pad gaya!', 'Jaan gayi ek! Dhyaan do!']));
  var dx = player.x - fromX, dy = player.y - fromY, d = Math.hypot(dx, dy) || 1;
  player.x += dx / d * 42; player.y += dy / d * 42;
  player.x = Kai.clamp(player.x, 16, W - 16);
  player.y = Kai.clamp(player.y, 16, H - 16);
  refreshHud();
  if (game.lives <= 0) endGame('Pakde Gaye! 👻', 'Bhoot bola: "Got you!" Agli baar diya pehle pakdo.', function () { audio.lose(); });
}
function tryDash() {
  if (game.mode !== 'playing' || game.dashCd > 0) return;
  var dx = player.vx, dy = player.vy;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) { dx = game.face; dy = 0; }
  var d = Math.hypot(dx, dy) || 1;
  player.x += dx / d * 62; player.y += dy / d * 62;
  player.x = Kai.clamp(player.x, 16, W - 16);
  player.y = Kai.clamp(player.y, 16, H - 16);
  game.dashCd = 2.4; game.dashT = 0.18;
  fx.burst(player.x, player.y, '#a78bfa', 10);
  audio.whoosh();
}
function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused'; audio.stopMusic();
    if ($('pscore')) $('pscore').textContent = Math.floor(game.score);
    if ($('pdiya')) $('pdiya').textContent = game.diyaN;
    Kai.showOverlay('pausev');
  } else if (game.mode === 'paused') {
    game.mode = 'playing'; audio.startMusic('spooky');
    Kai.showOverlay(null); audio.click();
  }
}
function resumeGame() { if (game.mode === 'paused') togglePause(); }
function openMenu() {
  if (game.mode === 'playing' || game.mode === 'paused') claimRun();
  game.mode = 'menu';
  audio.stopMusic();
  updateMenu();
  Kai.showOverlay('menu');
}

function update(dt) {
  if (game.mode !== 'playing') return;
  game.time += dt;
  var newLevel = 1 + Math.floor(game.time / 22);
  if (newLevel > game.level) {
    game.level = newLevel;
    audio.level();
    Kai.toast('Level ' + game.level + '! Bhoot aur tez ho gaye! 😱');
  }
  game.score += dt * 6;
  if (game.invuln > 0) game.invuln -= dt;
  if (game.star > 0) game.star -= dt;
  if (game.dashCd > 0) game.dashCd -= dt;
  if (game.dashT > 0) game.dashT -= dt;
  if (game.chainT > 0) { game.chainT -= dt; if (game.chainT <= 0) game.chain = 0; }
  game.light = Math.max(66, game.light - dt * (2.2 + game.level * 0.25));

  var speed = 150, mx = 0, my = 0;
  if (held.left) mx -= 1;
  if (held.right) mx += 1;
  if (held.up) my -= 1;
  if (held.down) my += 1;
  if (touchTarget) {
    var tdx = touchTarget.x - player.x, tdy = touchTarget.y - player.y;
    var td = Math.hypot(tdx, tdy);
    if (td > 8) { mx = tdx / td; my = tdy / td; }
  }
  var ml = Math.hypot(mx, my);
  if (ml > 0) { mx /= ml; my /= ml; if (mx !== 0) game.face = mx > 0 ? 1 : -1; }
  player.vx = mx * speed; player.vy = my * speed;
  player.x = Kai.clamp(player.x + player.vx * dt, 16, W - 16);
  player.y = Kai.clamp(player.y + player.vy * dt, 16, H - 16);

  game.spawnT -= dt;
  var maxGhosts = 4 + game.level * 2;
  if (game.spawnT <= 0 && ghosts.length < maxGhosts) {
    spawnGhost();
    game.spawnT = Math.max(0.9, 2.3 - game.level * 0.18);
  }
  if (!diyas.length && Math.random() < dt * 0.25) spawnDiya();

  var i;
  for (i = diyas.length - 1; i >= 0; i--) {
    var dy = diyas[i];
    dy.life -= dt; dy.ph += dt * 4;
    if (dy.life <= 0) { diyas.splice(i, 1); continue; }
    if (Math.hypot(player.x - dy.x, player.y - dy.y) < 24) {
      game.chainT = 4;
      game.chain++;
      var pts = 20 * Math.min(5, game.chain);
      game.score += pts;
      game.diyaN++;
      game.light = Math.min(165, game.light + 38);
      fx.burst(dy.x, dy.y, '#ffb84d', 14);
      fx.text(dy.x, dy.y - 14, '+' + pts + ' Diya 🔥', '#ffd166');
      if (game.chain >= 3) fx.text(player.x, player.y - 26, 'Chain x' + Math.min(5, game.chain) + ' 🔥', '#ffb84d');
      audio.good(); audio.coin();
      if (Math.random() < 0.22 && game.star <= 0) {
        game.star = 5;
        Kai.toast('⭐ Star mila! Ab bhoot tumse darenge!');
      }
      Kai.vibrate(35);
      diyas.splice(i, 1);
      refreshHud();
    }
  }

  for (i = ghosts.length - 1; i >= 0; i--) {
    var g = ghosts[i];
    g.ph += dt * 3;
    var gx = player.x - g.x, gy = player.y - g.y, gd = Math.hypot(gx, gy) || 1;
    var dirx = gx / gd, diry = gy / gd;
    if (game.star > 0) { dirx = -dirx; diry = -diry; }
    var wob = Math.sin(g.ph * g.wob + g.x * 0.05) * 18;
    g.x += (dirx * g.sp + -diry * wob * 0.4) * dt;
    g.y += (diry * g.sp + dirx * wob * 0.4) * dt;
    if (g.x < -40 || g.x > W + 40 || g.y < -40 || g.y > H + 40) {
      if (game.star > 0) { fx.burst(g.x, g.y, '#bef264', 10); }
      ghosts.splice(i, 1);
      continue;
    }
    var dist = Math.hypot(player.x - g.x, player.y - g.y);
    if (dist < g.r + player.r - 3) {
      if (game.star > 0) {
        game.score += 50;
        fx.burst(g.x, g.y, '#bef264', 16);
        fx.text(g.x, g.y - 16, '+50 Bhoot bhaga! 👻', '#bef264');
        audio.pop(); audio.good();
        ghosts.splice(i, 1);
        refreshHud();
      } else {
        hurt(g.x, g.y);
      }
    }
  }

  if (game.time - lastTaunt > 18 && game.mode === 'playing') {
    lastTaunt = game.time;
    Kai.toast(Kai.choice(['Bhoot: "Kahan bhaag rahe ho?" 👻', 'Peeche dekho... peeche! 😜', 'Diya bujh raha hai, jaldi karo! 🪔']));
  }
  refreshHud();
}

function drawTree(x, y, s, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#1b1430';
  ctx.fillRect(-2.5, 10, 5, 16);
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(13, 12); ctx.lineTo(-13, 12);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(9, -4); ctx.lineTo(20, 14); ctx.lineTo(-2, 14);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (game.shake > 0) {
    var s = game.shake * 12;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  var bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#241a4d');
  bg.addColorStop(0.6, '#150f30');
  bg.addColorStop(1, '#0a0720');
  ctx.fillStyle = bg;
  ctx.fillRect(-14, -14, W + 28, H + 28);

  // moon + stars
  Kai.emoji(ctx, '🌙', 278, 34, 30);
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  for (var i = 0; i < 24; i++) {
    var sx = (i * 53 + 17) % W, sy = (i * 37 + 9) % 150;
    if (Math.sin(t * 2 + i) > 0.3) ctx.fillRect(sx, sy, 2, 2);
  }
  trees.forEach(function (tr) { drawTree(tr.x, H - 12 - (tr.s * 10), tr.s, t); });

  // fog
  ctx.fillStyle = 'rgba(190,200,255,.07)';
  for (i = 0; i < 4; i++) {
    var fxPos = ((t * 14 * (i % 2 ? 1 : -1) + i * 110) % (W + 120) + W + 120) % (W + 120) - 60;
    ctx.beginPath();
    ctx.ellipse ? ctx.ellipse(fxPos, H - 26 - i * 22, 46, 9, 0, 0, Math.PI * 2) : ctx.arc(fxPos, H - 26 - i * 22, 30, 0, Math.PI * 2);
    ctx.fill();
  }

  // diyas
  diyas.forEach(function (d) {
    var blink = d.life < 2 ? (Math.sin(d.ph * 6) > 0 ? 1 : 0.25) : 1;
    var fl = 1 + Math.sin(d.ph * 3) * 0.12;
    ctx.save();
    ctx.globalAlpha = 0.35 * blink;
    ctx.fillStyle = '#ff9d3c';
    ctx.beginPath(); ctx.arc(d.x, d.y, 20 * fl, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = blink;
    // hand-drawn diya (the diya emoji is missing on many KaiOS emoji fonts)
    var fl2 = 1 + Math.sin(d.ph * 3) * 0.18;
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.ellipse(d.x, d.y - 5, 4.5 * fl2, 7.5 * fl2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.ellipse(d.x, d.y - 4, 2.2 * fl2, 4 * fl2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.moveTo(d.x - 12, d.y + 1);
    ctx.lineTo(d.x + 12, d.y + 1);
    ctx.lineTo(d.x + 7, d.y + 9);
    ctx.lineTo(d.x - 7, d.y + 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b45309';
    ctx.beginPath(); ctx.ellipse(d.x, d.y + 1, 12, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });

  // ghosts
  ghosts.forEach(function (g) {
    var bob = Math.sin(g.ph * 2) * 3;
    var face = game.star > 0 ? '😵' : (g.big ? '👹' : '👻');
    var size = g.big ? 40 : 32;
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = '#c4b5fd';
    ctx.beginPath(); ctx.arc(g.x, g.y + bob, g.r + 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    Kai.emoji(ctx, face, g.x, g.y + bob, size);
  });

  // player: boy with lantern (semi-transparent blinking while invulnerable)
  var blinkP = game.invuln > 0 && Math.sin(t * 18) > 0;
  {
    var flick = 1 + Math.sin(t * 9) * 0.08;
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(player.x + game.face * 18, player.y - 8, 13 * flick, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // hand-drawn boy (emoji for a standing person is missing on some KaiOS fonts)
    ctx.save();
    if (blinkP) ctx.globalAlpha = 0.4;
    ctx.translate(player.x, player.y + Math.sin(t * 6) * 1.2);
    ctx.scale(1.55, 1.55);
    ctx.fillStyle = '#2563eb';
    Kai.rrect(ctx, -8, 0, 16, 14, 5);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-8, 5, 16, 3);
    ctx.fillStyle = '#ffcf9e';
    ctx.beginPath(); ctx.arc(0, -7, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3b2314';
    ctx.beginPath(); ctx.arc(0, -11, 8, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.arc(-2.8, -7, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(2.8, -7, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (game.star > 0) { ctx.arc(0, -4.5, 3.4, 0.15 * Math.PI, 0.85 * Math.PI); }
    else { ctx.arc(0, -2.5, 3, 1.15 * Math.PI, 1.85 * Math.PI); }
    ctx.stroke();
    // legs
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(-6, 12, 5, 7);
    ctx.fillRect(1, 12, 5, 7);
    ctx.restore();
    Kai.emoji(ctx, '🏮', player.x + game.face * 23, player.y - 10 + Math.sin(t * 5) * 1.5, 22);
    if (game.star > 0) Kai.emoji(ctx, '⭐', player.x, player.y - 26 + Math.sin(t * 6) * 2, 16);
  }

  if (game.dashCd <= 0.4 && game.mode === 'playing') {
    ctx.font = 'bold 10px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.fillText(game.dashCd <= 0 ? '5 = DASH ready ⚡' : '', W / 2, H - 6);
  }

  fx.draw(ctx);

  // darkness outside the lantern light
  if (game.mode === 'playing' || game.mode === 'paused') {
    var grd = ctx.createRadialGradient(player.x, player.y, game.light * 0.55, player.x, player.y, game.light * 1.45);
    grd.addColorStop(0, 'rgba(2,2,12,0)');
    grd.addColorStop(1, 'rgba(2,2,12,.66)');
    ctx.fillStyle = grd;
    ctx.fillRect(-14, -14, W + 28, H + 28);
    if (game.star > 0) {
      ctx.fillStyle = 'rgba(255,220,90,.08)';
      ctx.fillRect(-14, -14, W + 28, H + 28);
    }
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
  fx.update(dt);
  draw(now / 1000);
  requestAnimationFrame(loop);
}

/* ---------- input ---------- */
var touchTarget = null;
function boardPos(touch) {
  var board = $('board');
  var r = board.getBoundingClientRect();
  return {
    x: (touch.clientX - r.left) * W / r.width,
    y: (touch.clientY - r.top) * H / r.height
  };
}
var boardEl = $('board');
boardEl.addEventListener('touchstart', function (e) {
  if (Kai.activeOverlay() || game.mode !== 'playing') return;
  audio.ensure();
  if (e.changedTouches.length) touchTarget = boardPos(e.changedTouches[0]);
}, { passive: true });
boardEl.addEventListener('touchmove', function (e) {
  if (e.changedTouches.length && game.mode === 'playing') touchTarget = boardPos(e.changedTouches[0]);
}, { passive: true });
boardEl.addEventListener('touchend', function () { touchTarget = null; });
boardEl.addEventListener('touchcancel', function () { touchTarget = null; });

window.addEventListener('keydown', function (e) {
  var key = Kai.normalizeKey(e);
  if (!key) return;
  if (Kai.overlayKeys(key)) { e.preventDefault(); audio.ensure(); return; }
  if (['up', 'down', 'left', 'right'].indexOf(key) >= 0) {
    e.preventDefault();
    held[key] = true;
    if (game.mode === 'playing' && !e.repeat) audio.move();
    return;
  }
  if (key === 'ok') {
    e.preventDefault(); audio.ensure();
    if (game.mode === 'playing') tryDash();
    else if (game.mode === 'paused') resumeGame();
    return;
  }
  if (key === 'back' || key === 'star') { e.preventDefault(); if (game.mode === 'playing' || game.mode === 'paused') togglePause(); }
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
  if (!audio.isMuted()) { audio.ensure(); audio.click(); if (game.mode === 'playing') audio.startMusic('spooky'); }
}
bind('mute', toggleMute);
bind('muteMenu', toggleMute);
bind('start', startGame);
bind('missions', function () { audio.click(); Kai.renderMissions(state, MISSIONS, missionValue, $('mlist')); Kai.showOverlay('missv'); });
bind('back2', function () { audio.click(); updateMenu(); Kai.showOverlay('menu'); });
bind('home', function () { audio.click(); location.href = '../../index.html'; });
bind('pauseBtn', function () { if (game.mode === 'playing') togglePause(); });
bind('menuBtn', function () { audio.click(); if (game.mode === 'playing') togglePause(); openMenu(); });
bind('resume', resumeGame);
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
