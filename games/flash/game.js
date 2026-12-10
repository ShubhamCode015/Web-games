'use strict';
var Kai = window.Kai;
var $ = Kai.$;
var KEY = 'flash_' + Kai.userName();
var audio = Kai.createAudio('flash_muted');
Kai.unlockOnFirstGesture(audio);

var ROUNDS = 5, TIME_LIMIT = 90;
var CONF = {
  easy:   { count: 4,  range: 9,  flash: 0.8, gap: 0.28 },
  normal: { count: 6,  range: 19, flash: 0.65, gap: 0.22 },
  hard:   { count: 8,  range: 49, flash: 0.52, gap: 0.18 },
  expert: { count: 10, range: 99, flash: 0.42, gap: 0.15 }
};
var MISSIONS = [
  { id: 'win5', title: 'Jeeto 5 ranked duels', type: 'wins', target: 5, reward: 150 },
  { id: 'win20', title: 'Jeeto 20 ranked duels', type: 'wins', target: 20, reward: 450 },
  { id: 'gold', title: 'Rating 1300 tak pahuncho (Gold 🥇)', type: 'best', target: 1300, reward: 400 },
  { id: 'rounds25', title: '25 rounds sahi total', type: 'rounds', target: 25, reward: 300 },
  { id: 'streak5', title: '5 duels lagataar jeeto', type: 'bestStreak', target: 5, reward: 350 }
];
var JOKES = [
  'Dimaag bola: "Blink mat karna!" 👀',
  'Ek number bola: "Mujhe bhoolna mat!" 🔢',
  'Bot bola: "Meri memory 1TB hai!" 🤖',
  'Aankhein boli: "Flash... flash... flash!" ⚡'
];

function defaultState() {
  return { user: Kai.userName(), money: 0, xp: 0, level: 1, best: 1000, games: 0, roundsTotal: 0, totalScore: 0,
    rating: 1000, wins: 0, losses: 0, draws: 0, winStreak: 0, bestWinStreak: 0, diff: 'normal', missions: [] };
}
var state = Kai.fixDuelState(Kai.loadProgress(KEY, defaultState));
if (state.best < state.rating) state.best = state.rating;
function save() { Kai.storeSet(KEY, JSON.stringify(state)); }
function missionValue(def) {
  if (def.type === 'wins') return state.wins;
  if (def.type === 'best') return state.best;
  if (def.type === 'rounds') return state.roundsTotal;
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
  mode: 'menu', ranked: true, score: 0, round: 1, youWins: 0, botWins: 0,
  phase: 'idle', seq: [], seqIdx: 0, seqT: 0, showing: false,
  entry: '', attempts: 0, enterT: 0, botAt: 999, botAttempts: 0,
  timeLeft: TIME_LIMIT, resolveT: 0, claimed: false, finished: false
};
var bot = { name: 'Bot', rating: 1000 };
var RESULT = 0;

function setFeedback(msg, cls) {
  var el = $('feedback');
  if (!el) return;
  el.textContent = msg;
  el.className = 'feedback' + (cls ? ' ' + cls : '');
}
function refreshHud() {
  if ($('gscore')) $('gscore').textContent = game.score;
  if ($('grounds')) $('grounds').textContent = Math.min(game.round, ROUNDS) + '/' + ROUNDS;
  if ($('gtime')) $('gtime').textContent = Math.max(0, Math.ceil(game.timeLeft));
  if ($('barYou')) $('barYou').style.width = Math.round(game.youWins / ROUNDS * 100) + '%';
  if ($('barBot')) $('barBot').style.width = Math.round(game.botWins / ROUNDS * 100) + '%';
  if ($('numYou')) $('numYou').textContent = game.youWins;
  if ($('numBot')) $('numBot').textContent = game.botWins;
  if ($('botNameHud')) $('botNameHud').textContent = bot.name;
}
function bigText(txt, sub) {
  var q = $('qtext');
  if (q) { q.textContent = txt; q.className = 'qtext flashbig'; }
  if ($('qsub') && sub !== undefined) $('qsub').textContent = sub;
}
function renderEntry() {
  var el = $('entrybox');
  if (!el) return;
  el.classList.remove('hidden');
  el.textContent = game.entry === '' ? 'type total' : game.entry;
  el.className = 'entrybox' + (game.entry === '' ? ' empty' : '');
}
function hideEntry() { var el = $('entrybox'); if (el) el.classList.add('hidden'); }

function startRound() {
  var conf = CONF[state.diff];
  game.seq = [];
  var sum = 0, i;
  for (i = 0; i < conf.count; i++) {
    var n = 1 + Kai.rnd(conf.range);
    game.seq.push(n);
    sum += n;
  }
  game.ans = sum;
  game.seqIdx = 0; game.seqT = 0; game.showing = false;
  game.phase = 'show';
  game.entry = ''; game.attempts = 0; game.enterT = 0; game.botAttempts = 0;
  hideEntry();
  setFeedback('Round ' + game.round + '/' + ROUNDS + ' — dhyan se dekho! 👀', '');
  refreshHud();
}
function beginEnter() {
  game.phase = 'enter';
  game.enterT = 0;
  var diff = Kai.DIFFS[state.diff];
  game.botAt = (3.2 + Math.random() * 1.5) * diff.speedMul;
  bigText('❓', 'Total = ? Type karo!');
  renderEntry();
  setFeedback('Ab total type karo! Bot bhi soch raha hai... 🤖', '');
}
function resolveRound(winner, msg, cls) {
  game.phase = 'resolve';
  game.resolveT = 1.15;
  if (winner === 'you') game.youWins++;
  else if (winner === 'bot') game.botWins++;
  bigText(winner === 'you' ? '✅' : winner === 'bot' ? '❌' : '🤷', 'Sahi total tha: ' + game.ans);
  setFeedback(msg, cls);
  refreshHud();
}
function submitAnswer() {
  if (game.mode !== 'playing' || game.phase !== 'enter') return;
  if (game.entry === '') { audio.buzz(); return; }
  var val = parseInt(game.entry, 10);
  if (val === game.ans) {
    var speedBonus = game.enterT < 5 ? 20 : game.enterT < 10 ? 10 : 0;
    game.score += 50 + speedBonus + (game.round - 1) * 10;
    audio.win();
    Kai.vibrate(50);
    resolveRound('you', 'Sahi total! Bilkul yaad tha 🧠 +' + (50 + speedBonus), 'good');
  } else {
    game.attempts++;
    audio.bad();
    Kai.vibrate(90);
    if (game.attempts >= 2) {
      game.entry = '';
      renderEntry();
      resolveRound('bot', 'Galat total! Sahi tha ' + game.ans + ' — round bot ko 🤖', 'bad');
    } else {
      game.entry = '';
      renderEntry();
      setFeedback('Galat! Ek mauka aur... socho total tha ' + game.ans + '? Nahi — khud yaad karo! 😅', 'bad');
    }
  }
}
function botAct() {
  var diff = Kai.DIFFS[state.diff];
  game.botAttempts++;
  if (Math.random() < diff.acc) {
    audio.tone(280, 0.08, 'square', 0.05, 360);
    resolveRound('bot', bot.name + ' ne total sahi bataya! 🤖 Round bot ko', 'botline');
  } else {
    audio.buzz();
    setFeedback(bot.name + ' galat bola! Tumhare paas mauka hai 😎', 'good');
    if (game.botAttempts >= 2) {
      game.botAt = game.enterT + 4;
    } else {
      game.botAt = game.enterT + 2.2 * diff.speedMul;
    }
    if (game.botAttempts >= 3) {
      resolveRound(null, 'Dono galat! Sahi total: ' + game.ans + ' 🤷', '');
    }
  }
}
function updateMenu() {
  var tier = Kai.tierOf(state.rating);
  if ($('userinfo')) $('userinfo').textContent = 'Player: ' + state.user;
  if ($('mtier')) $('mtier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.next ? ' · ' + tier.next : '');
  if ($('mstats')) $('mstats').textContent = state.wins + 'W · ' + state.losses + 'L · ' + state.draws + 'D · Rounds sahi ' + state.roundsTotal + ' · Lv ' + state.level + ' · 🪙 ' + state.money;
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
  var base = Math.floor(game.score / 12) + game.youWins * 6;
  if (game.finished && RESULT === 1) base += 20 + (Kai.DIFFS[state.diff].coinBonus || 0);
  return base;
}
function claimRun() {
  if (game.claimed || !game.finished) return;
  game.claimed = true;
  state.money += runCoins();
  state.roundsTotal += game.youWins;
  state.totalScore += game.score;
  addXpToast(RESULT === 1 ? 24 : 6 + game.youWins * 2);
  checkMissions();
  save();
}
function endDuel() {
  if (game.finished) return;
  game.finished = true;
  RESULT = game.youWins > game.botWins ? 1 : game.youWins < game.botWins ? 0 : 0.5;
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
    ? 'Tumhari memory bot se tez nikli! 🧠'
    : RESULT === 0 ? bot.name + ' ki memory lohe ki hai. Practice karo!' : 'Memory barabar rahi!';
  if ($('otier')) $('otier').textContent = tier.icon + ' ' + tier.name + ' · ' + state.rating + (tier.name !== tierBefore.name && RESULT === 1 ? ' · TIER UP! 🎉' : '');
  if ($('orating')) $('orating').innerHTML = game.ranked
    ? 'Rating: <b>' + (delta >= 0 ? '+' : '') + delta + '</b> (vs ' + bot.name + ' ' + bot.rating + ')'
    : '<b>Practice</b> — rating change nahi hua';
  if ($('oscore')) $('oscore').textContent = game.score;
  if ($('orounds')) $('orounds').textContent = game.youWins + ' - ' + game.botWins;
  if ($('ocoins')) $('ocoins').textContent = runCoins();
  refreshHud();
  Kai.showOverlay('over');
}
function startDuel(ranked) {
  game.ranked = !!ranked;
  game.score = 0; game.round = 1; game.youWins = 0; game.botWins = 0;
  game.timeLeft = TIME_LIMIT; game.claimed = false; game.finished = false;
  RESULT = 0;
  bot.name = Kai.botName(state.diff);
  bot.rating = Kai.oppRating(state);
  game.mode = 'playing';
  Kai.showOverlay(null);
  audio.ensure(); audio.click(); audio.startMusic('happy');
  startRound();
  Kai.toast(ranked ? 'Ranked! 🥇 Bot: ' + bot.name + ' (' + bot.rating + ')' : 'Practice — maze karo!');
}
function togglePause() {
  if (game.mode === 'playing') {
    game.mode = 'paused'; audio.stopMusic();
    if ($('pscore')) $('pscore').textContent = game.score;
    if ($('prounds')) $('prounds').textContent = game.youWins;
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
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) { game.timeLeft = 0; refreshHud(); endDuel(); return; }
  var conf = CONF[state.diff];
  if (game.phase === 'show') {
    game.seqT += dt;
    var dur = game.showing ? conf.flash : conf.gap;
    if (game.seqT >= dur) {
      game.seqT = 0;
      if (game.showing) {
        // hide current, brief blank
        game.showing = false;
        bigText('·', (game.seqIdx + 1) + '/' + game.seq.length + ' dekho');
        game.seqIdx++;
        if (game.seqIdx >= game.seq.length) {
          // short pause then enter phase handled in next gap tick
          game.seqIdx = game.seq.length;
        }
      } else {
        if (game.seqIdx >= game.seq.length) { beginEnter(); return; }
        game.showing = true;
        bigText(String(game.seq[game.seqIdx]), (game.seqIdx + 1) + '/' + game.seq.length + ' dekho');
        audio.tone(500 + game.seqIdx * 40, 0.07, 'triangle', 0.07);
      }
    }
  } else if (game.phase === 'enter') {
    game.enterT += dt;
    if (game.enterT >= game.botAt) botAct();
  } else if (game.phase === 'resolve') {
    game.resolveT -= dt;
    if (game.resolveT <= 0) {
      if (game.round >= ROUNDS) endDuel();
      else { game.round++; startRound(); }
    }
  }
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

function pressDigit(d) {
  if (game.mode !== 'playing' || game.phase !== 'enter') return;
  if (game.entry.length >= 6) return;
  if (d === '0' && game.entry === '') return;
  game.entry += d;
  renderEntry();
  audio.tone(600 + Number(d) * 20, 0.04, 'square', 0.03);
}
(function buildNumpad() {
  var pad = $('numpad');
  if (!pad) return;
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go'];
  keys.forEach(function (k) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = k === 'go' ? 'npbtn go' : 'npbtn';
    b.textContent = k === 'del' ? '⌫' : k === 'go' ? '✓ Jawab' : k;
    b.addEventListener('click', function () {
      audio.ensure();
      if (k === 'del') { game.entry = game.entry.slice(0, -1); renderEntry(); }
      else if (k === 'go') submitAnswer();
      else pressDigit(k);
      try { b.blur(); } catch (e) {}
    });
    pad.appendChild(b);
  });
})();

window.addEventListener('keydown', function (e) {
  var raw = e.key || '';
  if (/^[0-9]$/.test(raw) && game.mode === 'playing' && !Kai.activeOverlay()) {
    e.preventDefault(); audio.ensure();
    pressDigit(raw);
    return;
  }
  var key = Kai.normalizeKey(e);
  if (!key) return;
  if (Kai.overlayKeys(key)) { e.preventDefault(); audio.ensure(); return; }
  if (game.mode !== 'playing') {
    if (key === 'back' && game.mode === 'paused') { e.preventDefault(); togglePause(); }
    return;
  }
  e.preventDefault(); audio.ensure();
  if (raw === '#') { game.entry = game.entry.slice(0, -1); renderEntry(); return; }
  if (raw === '*') { game.entry = ''; renderEntry(); return; }
  if (key === 'ok') { submitAnswer(); return; }
  if (key === 'softright') { togglePause(); return; }
  if (key === 'back') { game.entry = game.entry.slice(0, -1); renderEntry(); return; }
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
