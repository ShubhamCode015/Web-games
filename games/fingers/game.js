'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'fingers_' + Kai.userName();
var audio = Kai.createAudio('fingers_muted');
Kai.unlockOnFirstGesture(audio);

var ROUNDS = 10;
var MISSIONS = [
  { id: 'win5', title: 'Jeeto 5 ranked duels', type: 'wins', target: 5, reward: 150 },
  { id: 'win20', title: 'Jeeto 20 ranked duels', type: 'wins', target: 20, reward: 450 },
  { id: 'gold', title: 'Rating 1300 tak pahuncho (Gold 🥇)', type: 'best', target: 1300, reward: 400 },
  { id: 'points30', title: '30 round-points total jeeto', type: 'points', target: 30, reward: 300 },
  { id: 'streak5', title: '5 duels lagataar jeeto', type: 'bestStreak', target: 5, reward: 350 }
];
var JOKES = [
  'Bot bola: "Meri ungliyan lohe ki hain!" 🤖',
  'Ungliyan boli: "Aaj toh record todेंगे!" 😎',
  'Bot bola: "Button dabana bhi ek kala hai!" 🎨',
  'Ek ungli boli: "Main hi sabse tez hoon!" ☝️'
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
  sel: 0, opts: [], ansIdx: 0, ans: 0,
  rT: 0, botAt: 999, botAttempts: 0, pickedWrong: {}, locked: false,
  resolveT: 0, claimed: false, finished: false
};
var bot = { name: 'Bot', rating: 1000 };
var RESULT = 0;

function genQuestion() {
  var d = state.diff, a, b, ans, sym;
  var ops = d === 'easy' ? ['+', '-', 'x'] : ['+', '-', 'x', '÷'];
  var op = Kai.choice(ops);
  if (op === '+') {
    var max = d === 'easy' ? 25 : d === 'normal' ? 120 : d === 'hard' ? 400 : 900;
    a = 3 + Kai.rnd(max); b = 2 + Kai.rnd(max); ans = a + b; sym = '+';
  } else if (op === '-') {
    var max2 = d === 'easy' ? 25 : d === 'normal' ? 120 : d === 'hard' ? 400 : 900;
    a = 6 + Kai.rnd(max2); b = 1 + Kai.rnd(a - 2); ans = a - b; sym = '−';
  } else if (op === 'x') {
    a = 2 + Kai.rnd(d === 'easy' ? 7 : d === 'normal' ? 13 : 20);
    b = 2 + Kai.rnd(d === 'easy' ? 8 : 10);
    ans = a * b; sym = '×';
  } else {
    b = 2 + Kai.rnd(11); var q = 2 + Kai.rnd(11);
    a = b * q; ans = q; sym = '÷';
  }
  var set = {}, opts = [ans];
  set[ans] = true;
  var tries = 0;
  while (opts.length < 4 && tries < 40) {
    tries++;
    var delta = Kai.choice([-10, -5, -2, -1, 1, 2, 5, 10, -20, 20]);
    var v = ans + delta;
    if (v < 0 || set[v]) continue;
    set[v] = true;
    opts.push(v);
  }
  while (opts.length < 4) { var v2 = ans + opts.length + 3; if (!set[v2]) { set[v2] = true; opts.push(v2); } }
  Kai.shuffle(opts);
  return { text: a + ' ' + sym + ' ' + b + ' = ?', opts: opts, ansIdx: opts.indexOf(ans), ans: ans };
}
function botReaction() {
  var base = state.diff === 'easy' ? 2.3 : state.diff === 'normal' ? 1.45 : state.diff === 'hard' ? 0.95 : 0.55;
  var faster = (game.round - 1) * 0.04;
  return Math.max(0.3, base - faster) * (0.85 + Math.random() * 0.35);
}

function setFeedback(msg, cls) {
  var el = $('feedback');
  if (!el) return;
  el.textContent = msg;
  el.className = 'feedback' + (cls ? ' ' + cls : '');
}
function refreshHud() {
  if ($('gscore')) $('gscore').textContent = game.score;
  if ($('gpoints')) $('gpoints').textContent = game.youPts + ' - ' + game.botPts;
  if ($('ground')) $('ground').textContent = Math.min(game.round, ROUNDS) + '/' + ROUNDS;
  if ($('barYou')) $('barYou').style.width = Math.round(game.youPts / ROUNDS * 100) + '%';
  if ($('barBot')) $('barBot').style.width = Math.round(game.botPts / ROUNDS * 100) + '%';
  if ($('numYou')) $('numYou').textContent = game.youPts;
  if ($('numBot')) $('numBot').textContent = game.botPts;
  if ($('botNameHud')) $('botNameHud').textContent = bot.name;
}
function renderOpts() {
  var grid = $('optgrid');
  if (!grid) return;
  grid.innerHTML = '';
  game.opts.forEach(function (v, i) {
    var b = document.createElement('button');
    b.type = 'button';
    var cls = 'optbtn';
    if (i === game.sel) cls += ' sel';
    if ((game.locked || game.resolveT > 0) && i === game.ansIdx) cls += ' right';
    else if (game.pickedWrong[i]) cls += ' wrong';
    b.className = cls;
    b.textContent = v;
    (function (idx) {
      b.addEventListener('click', function () {
        audio.ensure();
        game.sel = idx;
        pick(idx);
      });
    })(i);
    grid.appendChild(b);
  });
}
function newRound() {
  var q = genQuestion();
  if ($('qtext')) $('qtext').textContent = q.text;
  game.opts = q.opts; game.ansIdx = q.ansIdx; game.ans = q.ans;
  game.sel = 0; game.rT = 0; game.locked = false; game.resolveT = 0;
  game.pickedWrong = {}; game.botAttempts = 0;
  game.botAt = botReaction();
  renderOpts();
  refreshHud();
  setFeedback('Round ' + game.round + '/' + ROUNDS + ' — jaldi dabao! ⚡', '');
}
function updateMenu() {
  var tier = Kai.tierOf(state.rating);
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mtier')) $('mtier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.next ? ' · ' + tier.next : '');
  if ($('mstats')) $('mstats').textContent = state.wins + 'W · ' + state.losses + 'L · ' + state.draws + 'D · Round-points ' + state.pointsTotal + ' · Lv ' + state.level + ' · 🪙 ' + state.money;
  if ($('mjoke')) $('mjoke').textContent = Kai.choice(JOKES);
  var btns = document.querySelectorAll('#diffLine button');
  for (var i = 0; i < btns.length; i++) btns[i].className = btns[i].getAttribute('data-diff') === state.diff ? 'on' : '';
  var m1 = $('mute'), m2 = $('muteMenu');
  if (m1) m1.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
  if (m2) m2.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
}
function addXpToast(n) {
  var gained = Kai.addXp(state, n);
  if (gained) { audio.level(); Kai.toast('Level up! Lv ' + state.level + ' 🎉'); }
}
function runCoins() {
  var base = Math.floor(game.score / 10) + game.youPts * 3;
  if (game.finished && RESULT === 1) base += 20 + (Kai.DIFFS[state.diff].coinBonus || 0);
  return base;
}
function claimRun() {
  if (game.claimed || !game.finished) return;
  game.claimed = true;
  state.money += runCoins();
  state.pointsTotal += game.youPts;
  state.totalScore += game.score;
  addXpToast(RESULT === 1 ? 24 : 6 + game.youPts);
  checkMissions();
  save();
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
    ? 'Tumhari ungliyan bot se tez nikli! 👆'
    : RESULT === 0 ? bot.name + ' ki ungliyan tez thi. Practice karo!' : 'Points barabar — kaun tez hai, dobara match me pata chalega!';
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
function resolveRound(winner, msg, cls) {
  game.locked = true;
  game.resolveT = 0.85;
  if (winner === 'you') {
    game.youPts++;
    game.roundStreak++;
    var speedBonus = Math.max(0, Math.round(18 - game.rT * 8));
    game.score += 10 + speedBonus + Math.min(10, game.roundStreak * 2);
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
function nextRound() {
  if (game.round >= ROUNDS) { endDuel(); return; }
  game.round++;
  newRound();
}
function pick(idx) {
  if (game.mode !== 'playing' || game.finished || game.locked || game.resolveT > 0) return;
  if (game.pickedWrong[idx]) { audio.buzz(); return; }
  game.sel = idx;
  if (idx === game.ansIdx) {
    audio.good(); audio.coin();
    Kai.vibrate(35);
    resolveRound('you', 'Sahi! +' + game.youPts + ' point tumhare 👆 (' + game.rT.toFixed(1) + 's)', 'good');
  } else {
    game.pickedWrong[idx] = true;
    audio.bad();
    setFeedback('Galat! Bot ko mauka mil gaya... 😅', 'bad');
    renderOpts();
    refreshHud();
  }
}
function botAct() {
  var diff = Kai.DIFFS[state.diff];
  game.botAttempts++;
  if (Math.random() < diff.acc) {
    audio.tone(280, 0.08, 'square', 0.05, 360);
    resolveRound('bot', bot.name + ' ne sahi jawab diya! 🤖 Point bot ko', 'botline');
  } else {
    audio.buzz();
    setFeedback(bot.name + ' galat! Ab tumhari baari — jaldi! 😎', 'good');
    if (game.botAttempts < 2) {
      game.botAt = game.rT + botReaction() * 1.3;
    } else {
      // bot gave up this round after 2 tries; player has a final window
      game.botAt = game.rT + 2.5;
      if (game.botAttempts === 2) setFeedback(bot.name + ' haar maan raha hai... abhi bhi mauka hai!', 'good');
    }
    if (game.botAttempts >= 3) {
      resolveRound(null, 'Kisi ko point nahi mila is round! 🤷', '');
    }
  }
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
    return;
  }
  if (game.locked) return;
  game.rT += dt;
  if (game.rT >= game.botAt) botAct();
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

window.addEventListener('keydown', function (e) {
  var key = Kai.normalizeKey(e);
  if (!key) return;
  if (Kai.overlayKeys(key)) { e.preventDefault(); audio.ensure(); return; }
  if (game.mode !== 'playing') {
    if (key === 'back' && game.mode === 'paused') { e.preventDefault(); togglePause(); }
    return;
  }
  e.preventDefault(); audio.ensure();
  if (key === 'left') { game.sel = Math.max(0, game.sel - 1); audio.move(); renderOpts(); }
  else if (key === 'right') { game.sel = Math.min(3, game.sel + 1); audio.move(); renderOpts(); }
  else if (key === 'up') { game.sel = Math.max(0, game.sel - 2); audio.move(); renderOpts(); }
  else if (key === 'down') { game.sel = Math.min(3, game.sel + 2); audio.move(); renderOpts(); }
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
if ($('qtext')) $('qtext').textContent = '6 × 7 = ?';
Kai.showOverlay('menu');
save();
requestAnimationFrame(loop);
