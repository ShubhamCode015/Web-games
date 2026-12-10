'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'stroop_' + Kai.userName();
var audio = Kai.createAudio('stroop_muted');
Kai.unlockOnFirstGesture(audio);

var ROUNDS = 12;
var COLORS = [
  { name: 'LAAL', hex: '#ef4444', dark: false },
  { name: 'NEELA', hex: '#3b82f6', dark: false },
  { name: 'HARA', hex: '#22c55e', dark: false },
  { name: 'PEELA', hex: '#eab308', dark: true },
  { name: 'GULABI', hex: '#ec4899', dark: false },
  { name: 'SAFED', hex: '#f1f5f9', dark: true }
];
var DEADLINE = { easy: 2.6, normal: 1.9, hard: 1.35, expert: 0.95 };
var BOT_BASE = { easy: 2.0, normal: 1.35, hard: 0.85, expert: 0.5 };

var MISSIONS = [
  { id: 'win5', title: 'Jeeto 5 ranked duels', type: 'wins', target: 5, reward: 200 },
  { id: 'win20', title: 'Jeeto 20 ranked duels', type: 'wins', target: 20, reward: 550 },
  { id: 'gold', title: 'Rating 1300 tak pahuncho (Gold 🥇)', type: 'best', target: 1300, reward: 450 },
  { id: 'points40', title: '40 round-points total', type: 'points', target: 40, reward: 350 },
  { id: 'streak5', title: '5 duels lagataar jeeto', type: 'bestStreak', target: 5, reward: 400 }
];
var JOKES = [
  'Dimaag bola: "LAAL likha hai par NEELA dikh raha hai!" 😵‍💫',
  'Aankh boli: "Shabd jhootha hai, rang sach hai!" 👁️',
  'Bot bola: "Main rang-andha bot hoon!" 🤖',
  'Ek rang bola: "Mujhe chuno, main hi sach hoon!" 🎨'
];

function defaultState() {
  return { user: Kai.userName(), money: 0, xp: 0, level: 1, best: 1000, games: 0, pointsTotal: 0, totalScore: 0,
    rating: 1000, wins: 0, losses: 0, draws: 0, winStreak: 0, bestWinStreak: 0, diff: 'normal', missions: [] };
}
var state = Kai.fixDuelState(Kai.loadProgress(KEY, defaultState));
if (state.best < state.rating) state.best = state.rating;
function save() { Kai.storeSet(KEY, JSON.stringify(state)); }
function missionValue(def) {
  if (def.type === 'wins') return state.wins;
  if (def.type === 'best') return state.best;
  if (def.type === 'points') return state.pointsTotal;
  if (def.type === 'bestStreak') return state.bestWinStreak;
  return 0;
}
function checkMissions() {
  Kai.syncMissions(state, MISSIONS, missionValue).forEach(function (def) {
    audio.coin();
    Kai.toast('Mission: ' + def.title + ' +' + def.reward + ' 🪙');
  });
}

var game = {
  mode: 'menu', ranked: true, score: 0, round: 1,
  youPts: 0, botPts: 0, roundStreak: 0,
  sel: 0, opts: [], ansIdx: 0, inkIdx: 0,
  rT: 0, botAt: 999, botAttempts: 0, pickedWrong: {}, locked: false,
  resolveT: 0, claimed: false, finished: false
};
var bot = { name: 'Bot', rating: 1000 };
var RESULT = 0;

function optCount() { return (state.diff === 'hard' || state.diff === 'expert') ? 6 : 4; }
function genRound() {
  var n = optCount();
  var ink = Kai.rnd(COLORS.length);
  var word = Math.random() < 0.75 ? (ink + 1 + Kai.rnd(COLORS.length - 1)) % COLORS.length : ink;
  var pool = [ink];
  while (pool.length < n) {
    var c = Kai.rnd(COLORS.length);
    if (pool.indexOf(c) < 0) pool.push(c);
  }
  Kai.shuffle(pool);
  return { ink: ink, word: word, opts: pool, ansIdx: pool.indexOf(ink) };
}
function botReaction() {
  var base = BOT_BASE[state.diff] - (game.round - 1) * 0.03;
  return Math.max(0.3, base) * (0.85 + Math.random() * 0.35);
}
function setFeedback(msg, cls) {
  var el = $('feedback');
  if (!el) return;
  el.textContent = msg;
  el.className = 'feedback' + (cls ? ' ' + cls : '');
}
function refreshHud() {
  if ($('gscore')) $('gscore').textContent = game.score;
  if ($('gpoints')) $('gpoints').textContent = game.youPts + '-' + game.botPts;
  if ($('ground')) $('ground').textContent = Math.min(game.round, ROUNDS) + '/' + ROUNDS;
  if ($('barYou')) $('barYou').style.width = Math.round(game.youPts / ROUNDS * 100) + '%';
  if ($('barBot')) $('barBot').style.width = Math.round(game.botPts / ROUNDS * 100) + '%';
  if ($('numYou')) $('numYou').textContent = game.youPts;
  if ($('numBot')) $('numBot').textContent = game.botPts;
  if ($('botNameHud')) $('botNameHud').textContent = bot.name;
  var tb = $('timebar');
  if (tb && game.mode === 'playing' && game.resolveT <= 0) {
    var dl = DEADLINE[state.diff];
    var pct = Kai.clamp((1 - game.rT / dl) * 100, 0, 100);
    tb.style.width = pct + '%';
    tb.style.background = pct < 30 ? '#ef4444' : '#ffd166';
  }
}
function renderOpts() {
  var grid = $('optgrid');
  if (!grid) return;
  grid.innerHTML = '';
  game.opts.forEach(function (ci, i) {
    var col = COLORS[ci];
    var b = document.createElement('button');
    b.type = 'button';
    var cls = 'optbtn colbtn';
    if (i === game.sel) cls += ' sel';
    b.className = cls;
    b.style.background = col.hex;
    b.style.color = col.dark ? '#1f2937' : '#ffffff';
    if (game.pickedWrong[i]) b.style.opacity = '0.4';
    if ((game.locked || game.resolveT > 0) && i === game.ansIdx) {
      b.style.boxShadow = 'inset 0 0 0 4px #22c55e, 0 0 12px #22c55e';
    }
    b.textContent = col.name;
    (function (idx) {
      b.addEventListener('click', function () { audio.ensure(); game.sel = idx; pick(idx); });
    })(i);
    grid.appendChild(b);
  });
}
function newRound() {
  var g = genRound();
  game.inkIdx = g.ink; game.opts = g.opts; game.ansIdx = g.ansIdx;
  var q = $('qtext');
  if (q) {
    q.textContent = COLORS[g.word].name;
    q.style.color = COLORS[g.ink].hex;
  }
  game.sel = 0; game.rT = 0; game.locked = false; game.resolveT = 0;
  game.pickedWrong = {}; game.botAttempts = 0;
  game.botAt = botReaction();
  renderOpts();
  refreshHud();
  setFeedback('Round ' + game.round + '/' + ROUNDS + ' — RANG batao, shabd nahi! ⚡', '');
}
function resolveRound(winner, msg, cls) {
  game.locked = true;
  game.resolveT = 0.8;
  if (winner === 'you') {
    game.youPts++;
    game.roundStreak++;
    var dl = DEADLINE[state.diff];
    game.score += 15 + Math.max(0, Math.round((dl - game.rT) * 8)) + Math.min(10, game.roundStreak * 2);
  } else if (winner === 'bot') {
    game.botPts++;
    game.roundStreak = 0;
  } else {
    game.roundStreak = 0;
  }
  setFeedback(msg, cls);
  renderOpts();
  refreshHud();
}
function pick(idx) {
  if (game.mode !== 'playing' || game.finished || game.locked || game.resolveT > 0) return;
  if (game.pickedWrong[idx]) { audio.buzz(); return; }
  game.sel = idx;
  if (idx === game.ansIdx) {
    audio.good(); audio.coin();
    Kai.vibrate(35);
    resolveRound('you', 'Sahi rang! 🎨 ' + COLORS[game.inkIdx].name + ' (' + game.rT.toFixed(1) + 's)', 'good');
  } else {
    game.pickedWrong[idx] = true;
    audio.bad();
    setFeedback('Galat rang! Shabd pe dhyan mat do 😵‍💫', 'bad');
    renderOpts();
    refreshHud();
  }
}
function botAct() {
  var diff = Kai.DIFFS[state.diff];
  game.botAttempts++;
  if (Math.random() < diff.acc) {
    audio.tone(280, 0.08, 'square', 0.05, 360);
    resolveRound('bot', bot.name + ' ne sahi rang pakda! 🤖', 'botline');
  } else {
    audio.buzz();
    setFeedback(bot.name + ' galat rang bola! Ab tumhari baari 😎', 'good');
    game.botAt = game.rT + botReaction() * 1.2;
    if (game.botAttempts >= 2) game.botAt = game.rT + 99; // bot exhausted; deadline resolves
  }
}
function nextRound() {
  if (game.round >= ROUNDS) { endDuel(); return; }
  game.round++;
  newRound();
}
function runCoins() {
  var base = Math.floor(game.score / 10) + game.youPts * 4;
  if (game.finished && RESULT === 1) base += 25 + (Kai.DIFFS[state.diff].coinBonus || 0);
  return base;
}
function claimRun() {
  if (game.claimed || !game.finished) return;
  game.claimed = true;
  state.money += runCoins();
  state.pointsTotal += game.youPts;
  state.totalScore += game.score;
  addXpToast(RESULT === 1 ? 28 : 6 + game.youPts);
  checkMissions();
  save();
}
function addXpToast(n) {
  var gained = Kai.addXp(state, n);
  if (gained) { audio.level(); Kai.toast('Level up! Lv ' + state.level + ' 🎉'); }
}
function endDuel() {
  if (game.finished) return;
  game.finished = true;
  RESULT = game.youPts > game.botPts ? 1 : game.youPts < game.botPts ? 0 : 0.5;
  game.mode = 'over';
  audio.stopMusic();
  var delta = 0, tierBefore = Kai.tierOf(state.rating);
  if (game.ranked) delta = Kai.applyDuelResult(state, bot.rating, RESULT);
  else state.best = Math.max(state.best, state.rating);
  state.games++;
  claimRun();
  save();
  var tier = Kai.tierOf(state.rating);
  if (RESULT === 1) { audio.win(); Kai.vibrate(80); }
  else if (RESULT === 0) { audio.lose(); Kai.vibrate(120); }
  else audio.level();
  if ($('otitle')) $('otitle').textContent = RESULT === 1 ? 'Jeet Gaye! 🏆' : RESULT === 0 ? 'Haar Gaye 💀' : 'Draw! 🤝';
  if ($('otext')) $('otext').textContent = RESULT === 1
    ? 'Tumne bot ko rang me hara diya! 👁️'
    : RESULT === 0 ? bot.name + ' ki aankhein tez thi. Dobara try karo!' : 'Points barabar!';
  if ($('otier')) $('otier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.name !== tierBefore.name && RESULT === 1 ? ' · TIER UP! 🎉' : '');
  if ($('orating')) $('orating').innerHTML = game.ranked
    ? 'Rating: <b>' + (delta >= 0 ? '+' : '') + delta + '</b> (vs ' + bot.name + ' ' + bot.rating + ')'
    : '<b>Practice</b> — rating change nahi hua';
  if ($('oscore')) $('oscore').textContent = game.score;
  if ($('opoints')) $('opoints').textContent = game.youPts + ' - ' + game.botPts;
  if ($('ocoins')) $('ocoins').textContent = runCoins();
  refreshHud();
  Kai.showOverlay('over');
}
function startDuel(ranked) {
  game.ranked = !!ranked;
  game.score = 0; game.round = 1; game.youPts = 0; game.botPts = 0; game.roundStreak = 0;
  game.claimed = false; game.finished = false;
  RESULT = 0;
  bot.name = Kai.botName(state.diff);
  bot.rating = Kai.oppRating(state);
  game.mode = 'playing';
  Kai.showOverlay(null);
  audio.ensure(); audio.click(); audio.startMusic('happy');
  newRound();
  Kai.toast(ranked ? 'Ranked! 🥇 Bot: ' + bot.name + ' (' + bot.rating + ')' : 'Practice — maze karo!');
}
function updateMenu() {
  var tier = Kai.tierOf(state.rating);
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mtier')) $('mtier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.next ? ' · ' + tier.next : '');
  if ($('mstats')) $('mstats').textContent = state.wins + 'W · ' + state.losses + 'L · ' + state.draws + 'D · 🔥 ' + state.winStreak + ' · Lv ' + state.level + ' · 🪙 ' + state.money;
  if ($('mjoke')) $('mjoke').textContent = Kai.choice(JOKES);
  var btns = document.querySelectorAll('#diffLine button');
  for (var i = 0; i < btns.length; i++) btns[i].className = btns[i].getAttribute('data-diff') === state.diff ? 'on' : '';
  var m1 = $('mute'), m2 = $('muteMenu');
  if (m1) m1.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
  if (m2) m2.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
}
function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused'; audio.stopMusic();
    if ($('pscore')) $('pscore').textContent = game.score;
    if ($('ppoints')) $('ppoints').textContent = game.youPts;
    Kai.showOverlay('pausev');
  } else if (game.mode === 'paused') {
    game.mode = 'playing'; audio.startMusic('happy');
    Kai.showOverlay(null); audio.click();
  }
}
function openMenu() {
  if (game.mode === 'playing' || game.mode === 'paused') {
    if (game.ranked && !game.finished) Kai.applyDuelResult(state, bot.rating, 0);
    game.finished = true;
    game.mode = 'menu';
    save();
  }
  audio.stopMusic();
  updateMenu();
  Kai.showOverlay('menu');
}
function update(dt) {
  if (game.mode !== 'playing') return;
  if (game.resolveT > 0) {
    game.resolveT -= dt;
    if (game.resolveT <= 0) nextRound();
    refreshHud();
    return;
  }
  if (game.locked) return;
  game.rT += dt;
  var dl = DEADLINE[state.diff];
  if (game.rT >= dl) {
    resolveRound(null, 'Time khatam! Rang neel... matlab jawab miss ⏰', 'bad');
    audio.buzz();
    refreshHud();
    return;
  }
  if (game.rT >= game.botAt) botAct();
  refreshHud();
}
var lastFrame = 0;
function loop(now) {
  if (!lastFrame) lastFrame = now;
  var dt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (dt > 0.1) dt = 0.1;
  update(dt);
  requestAnimationFrame(loop);
}
function colsPerRow() { return optCount() === 6 ? 3 : 2; }
window.addEventListener('keydown', function (e) {
  var key = Kai.normalizeKey(e);
  if (!key) return;
  if (Kai.overlayKeys(key)) { e.preventDefault(); audio.ensure(); return; }
  if (game.mode !== 'playing') {
    if (key === 'back' && game.mode === 'paused') { e.preventDefault(); togglePause(); }
    return;
  }
  e.preventDefault(); audio.ensure();
  var cpr = colsPerRow(), total = game.opts.length;
  if (key === 'left') { game.sel = Math.max(0, game.sel - 1); audio.move(); renderOpts(); }
  else if (key === 'right') { game.sel = Math.min(total - 1, game.sel + 1); audio.move(); renderOpts(); }
  else if (key === 'up') { game.sel = Math.max(0, game.sel - cpr); audio.move(); renderOpts(); }
  else if (key === 'down') { game.sel = Math.min(total - 1, game.sel + cpr); audio.move(); renderOpts(); }
  else if (key === 'ok') pick(game.sel);
  else if (key === 'back' || key === 'star') togglePause();
});
document.addEventListener('visibilitychange', function () {
  if (document.hidden && game.mode === 'playing') togglePause();
});
function bind(id, fn) { var el = $(id); if (el) el.addEventListener('click', function () { audio.ensure(); fn(); }); }
function toggleMute() {
  audio.toggle();
  updateMenu();
  if (!audio.isMuted()) { audio.ensure(); audio.click(); if (game.mode === 'playing') audio.startMusic('happy'); }
}
bind('mute', toggleMute);
bind('muteMenu', toggleMute);
bind('startRanked', function () { startDuel(true); });
bind('startPractice', function () { startDuel(false); });
bind('missions', function () { audio.click(); Kai.renderMissions(state, MISSIONS, missionValue, $('mlist')); Kai.showOverlay('missv'); });
bind('back2', function () { audio.click(); updateMenu(); Kai.showOverlay('menu'); });
bind('home', function () { audio.click(); location.href = '../../index.html'; });
bind('pauseBtn', function () { if (game.mode === 'playing') togglePause(); });
bind('menuBtn', function () { audio.click(); if (game.mode === 'playing') togglePause(); openMenu(); });
bind('resume', togglePause);
bind('restart', function () { if (game.mode === 'paused') game.finished = true; startDuel(game.ranked); });
bind('menuP', function () { audio.click(); openMenu(); });
bind('retry', function () { startDuel(game.ranked); });
bind('menu2', function () { audio.click(); openMenu(); });
var diffBtns = document.querySelectorAll('#diffLine button');
for (var di = 0; di < diffBtns.length; di++) {
  (function (btn) {
    btn.addEventListener('click', function () {
      audio.ensure(); audio.click();
      state.diff = btn.getAttribute('data-diff');
      save(); updateMenu();
      Kai.toast('Difficulty: ' + Kai.DIFFS[state.diff].label);
    });
  })(diffBtns[di]);
}
updateMenu();
refreshHud();
Kai.showOverlay('menu');
save();
requestAnimationFrame(loop);
