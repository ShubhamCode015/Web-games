'use strict';

var params=null;
try{params=new URLSearchParams(location.search);}catch(e){params={get:function(){return null;}};}
function storeGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function storeSet(k,v){try{localStorage.setItem(k,v);return true;}catch(e){return false;}}

var user=params.get('user');
if(!user){try{var u0=JSON.parse(storeGet('wg_user')||'null');if(u0&&u0.name)user=u0.name;}catch(e){}}
if(!user)user='guest';

var KEY='geometrydash_'+user;
var SET_KEY='geometrydash_settings';

try{
  if(typeof CanvasRenderingContext2D!=='undefined'&&CanvasRenderingContext2D.prototype&&!CanvasRenderingContext2D.prototype.ellipse){
    CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,rot,start,end,ccw){
      this.save();this.translate(x,y);if(rot)this.rotate(rot);this.scale(rx,ry);
      this.arc(0,0,1,start,end,ccw);this.restore();
    };
  }
}catch(e){}

var W=360,H=480,GROUND=402,CEIL=34,TILE=30;
var PW=30,PH=30,PLAYER_X=96,START_X=96;
var SPEED=312,GRAV=2850,JUMP_V=608,PAD_V=940,MAX_FALL=900;
var SHIP_ACC=2150,SHIP_GRAV=1500,SHIP_VMAX=470,UFO_V=440,WAVE_V=238;
var PHYS_STEP=1/120;
var START_TILE=12,OUTRO_TILES=8;
var ROT_SPEED=(Math.PI/2)/0.42;

var THEMES=[
  {sky:['#060a2c','#18175e','#452a99'],moon:'#ffe08a',far:'#111948',near:'#1c2864',ground:'#070a20',
   groundEdge:'#35e6ff',accent:'#35e6ff',accent2:'#ff4d9d',block:'#1b275f',blockEdge:'#63e7ff',
   spike:'#c3f6ff',spikeDark:'#356f95',player:'#ffd23f',playerEdge:'#ff8a00',playerEye:'#1a1233',
   star:'#cfe8ff',saw:'#9fb1ff',sawCore:'#161f45',coin:'#ffd166',vignette:'#02041a'},
  {sky:['#1c0526','#591048','#b32b5b'],moon:'#ffd27a',far:'#2b0a33',near:'#461240',ground:'#14051b',
   groundEdge:'#ff9f1c',accent:'#ff9f1c',accent2:'#ff4d6d',block:'#38133f',blockEdge:'#ffb347',
   spike:'#ffe1f4',spikeDark:'#9d4266',player:'#3df5c8',playerEdge:'#0b8f79',playerEye:'#062b26',
   star:'#ffd9e8',saw:'#ff8a5c',sawCore:'#38122e',coin:'#ffe066',vignette:'#160312'},
  {sky:['#03111a','#0a3737','#0e6655'],moon:'#e6ff70',far:'#062928',near:'#0a3d36',ground:'#03110e',
   groundEdge:'#ff3b6b',accent:'#ff3b6b',accent2:'#e6ff70',block:'#0b3a33',blockEdge:'#4fffe0',
   spike:'#e6ff70',spikeDark:'#688a2c',player:'#ff4d6d',playerEdge:'#7f1d3b',playerEye:'#2b0710',
   star:'#d9fff2',saw:'#b6ff5c',sawCore:'#123326',coin:'#ffe066',vignette:'#020c09'},
  {sky:['#031220','#083a52','#0b6477'],moon:'#b8f3ff',far:'#062836',near:'#0a4554',ground:'#020b12',
   groundEdge:'#7dd3fc',accent:'#7dd3fc',accent2:'#e0f2fe',block:'#103b4d',blockEdge:'#a5f3fc',
   spike:'#e0fbff',spikeDark:'#2c7a8a',player:'#fef08a',playerEdge:'#eab308',playerEye:'#1e293b',
   star:'#e0f2fe',saw:'#93c5fd',sawCore:'#0b2537',coin:'#ffe066',vignette:'#020a12'},
  {sky:['#16030a','#4a0a12','#9a1b12'],moon:'#ffcf6b',far:'#2a0609',near:'#4b0d0b',ground:'#140306',
   groundEdge:'#ff6b35',accent:'#ff6b35',accent2:'#ffd166',block:'#3a0d10',blockEdge:'#ff9f43',
   spike:'#ffe0c2',spikeDark:'#9a3d1f',player:'#7df9ff',playerEdge:'#0891b2',playerEye:'#062a2e',
   star:'#ffd9c0',saw:'#ffb347',sawCore:'#3a1206',coin:'#ffe066',vignette:'#120204'},
  {sky:['#0b0618','#25114a','#4c1d95'],moon:'#fde68a',far:'#120a26',near:'#241246',ground:'#070412',
   groundEdge:'#facc15',accent:'#facc15',accent2:'#c084fc',block:'#1e123e',blockEdge:'#fde68a',
   spike:'#f5e8ff',spikeDark:'#6d28d9',player:'#a7f3d0',playerEdge:'#059669',playerEye:'#06281e',
   star:'#ede9fe',saw:'#c4b5fd',sawCore:'#1e123e',coin:'#fde047',vignette:'#05020c'}
];

var CHUNKS={
  spike1:{len:12,spikes:[[4,1]],coin:[4,2.7]},
  spike2:{len:14,spikes:[[4,2]],coin:[5,2.9]},
  spike3:{len:16,spikes:[[4,3]],coin:[5.2,3.0]},
  double:{len:18,spikes:[[4,1],[11,1]],coin:[11,2.7]},
  block1:{len:12,blocks:[[4,1,2,1]],coin:[4.5,2.9]},
  blockhop:{len:15,blocks:[[4,1,1,1],[10,1,1,1]],coin:[5,2.9]},
  stairs:{len:18,blocks:[[4,1,3,1],[9,2,2,2]],coin:[8,3.6]},
  zigzag:{len:22,spikes:[[4,1],[11,1],[18,1]],coin:[11,2.7]},
  padspikes:{len:18,pads:[[4,0]],spikes:[[7,3]],coin:[6.5,5.0]},
  padstairs:{len:18,pads:[[4,0]],blocks:[[8,2,2,2]],coin:[9,4.6]},
  sawhigh:{len:15,saws:[[5,2.4,26]],spikes:[[11,1]],coin:[10,2.6]},
  sawlow:{len:15,saws:[[5,1.0,22]],coin:[10,2.5]},
  sawgate:{len:17,saws:[[5,1.0,22]],spikes:[[11,2]],coin:[12,2.8]},
  orbhop:{len:15,orbs:[[5,2.2]],spikes:[[8,2]],coin:[6.5,4.0]},
  orbtri:{len:17,orbs:[[5,2.3]],spikes:[[8,3]],coin:[6.8,4.2]},
  coinhigh:{len:14,spikes:[[8,1]],coin:[4,3.1]},
  saworb:{len:18,saws:[[4,1.0,22]],orbs:[[8,3.2]],spikes:[[11,2]],coin:[8.6,4.2]},
  twinblocks:{len:15,blocks:[[4,1,1,1],[9,1,1,1]],coin:[9,2.9]},
  blockgate:{len:15,blocks:[[4,1,1,1],[8,1,2,1]],coin:[8,2.9]},
  shipA:{len:20,blocks:[[5,9,3,1],[5,0,3,4],[13,9,3,1],[13,0,3,4]],saws:[[8,12,20],[17,3,22]]},
  shipB:{len:22,blocks:[[4,0,3,3],[10,9,3,1],[16,0,3,4]],saws:[[7,11.5,20],[13,2.5,22]]},
  ballA:{len:24,spikes:[[7,1],[20,1]],saws:[[13,12,20]]},
  ballB:{len:24,spikes:[[14,1]],saws:[[7,12,20],[20,1,20]]},
  ufoA:{len:20,blocks:[[10,9,2,1]],saws:[[6,11.5,22],[14,2.5,22]]},
  ufoB:{len:22,blocks:[[8,9,2,1],[14,9,2,1]],saws:[[5,2.5,22],[11,11.5,22],[17,2.5,22]]},
  waveA:{len:22,blocks:[[5,10,3,1],[5,0,3,2],[13,9,3,1],[19,0,3,3]]},
  waveB:{len:22,blocks:[[4,0,3,3],[10,10,3,1],[16,8,3,1],[16,0,3,2]]},
  airgap:{len:10},
  portal_ship:{len:6,portal:['mode','ship']},
  portal_ball:{len:6,portal:['mode','ball']},
  portal_ufo:{len:6,portal:['mode','ufo']},
  portal_wave:{len:6,portal:['mode','wave']},
  portal_cube:{len:6,portal:['mode','cube']},
  portal_gup:{len:6,portal:['gravity',-1]},
  portal_gdown:{len:6,portal:['gravity',1]},
  portal_fast:{len:6,portal:['speed',1.28]},
  portal_normal:{len:6,portal:['speed',1]}
};

var LEVELS=[
  {name:'Stereo Start',diff:'Easy',stars:2,bpm:128,theme:0,gap:2,
   seq:['spike1','spike1','block1','spike2','double','sawhigh','padspikes',{id:'orbhop',coin:true},'spike2','zigzag','blockhop','spike2',{id:'coinhigh',coin:true},'sawhigh','spike2',{id:'padspikes',coin:true},'double','spike1']},
  {name:'Circuit Rush',diff:'Normal',stars:3,bpm:140,theme:1,gap:1.5,
   seq:['spike2','sawlow',{id:'orbhop',coin:true},'stairs','spike2','sawgate','blockhop',{id:'padspikes',coin:true},'double','orbtri','sawhigh','zigzag','block1','spike3','padstairs',{id:'sawlow',coin:true},'spike2','orbhop','double','sawgate','spike3','coinhigh','twinblocks','spike2']},
  {name:'Neon Overdrive',diff:'Hard',stars:4,bpm:150,theme:2,gap:1,
   seq:['spike2','sawlow','orbtri','spike3','sawgate','padstairs','sawhigh','orbtri','double','twinblocks','sawgate','zigzag','spike3','padspikes','orbhop','sawlow',{id:'stairs',coin:true},'spike3','sawgate','orbtri','sawhigh',{id:'padspikes',coin:true},'spike3','double','orbhop','zigzag','twinblocks','sawlow','spike3',{id:'padstairs',coin:true}]},
  {name:'Prism Panic',diff:'Harder',stars:5,bpm:152,theme:3,gap:1,tag:'SHIP',
   seq:['spike1','portal_ship','airgap','shipA','shipB','portal_cube','spike2','blockhop','sawgate',{id:'orbhop',coin:true},'spike3','stairs','padspikes','sawhigh','double','orbtri','twinblocks','zigzag','blockhop','spike3',{id:'coinhigh',coin:true},'sawgate','padstairs','spike2','block1','orbtri','double','sawlow',{id:'padspikes',coin:true},'spike3','twinblocks','spike2']},
  {name:'Vertex Velocity',diff:'Harder',stars:6,bpm:156,theme:4,gap:1,tag:'BALL',
   seq:['spike1','portal_ball','airgap','ballA','ballB','portal_cube','spike2','sawlow',{id:'padspikes',coin:true},'spike3','blockhop','sawgate','orbtri','twinblocks','double','stairs',{id:'orbhop',coin:true},'spike3','sawhigh','padstairs','zigzag','block1','spike2','sawgate','orbtri','spike3','double','blockhop',{id:'sawlow',coin:true},'spike2','padspikes','twinblocks','spike3','sawgate','orbhop','double','spike1']},
  {name:'Hyper Circuit',diff:'Insane',stars:7,bpm:160,theme:5,gap:1,tag:'UFO',
   seq:['spike1','portal_ufo','airgap','ufoA','ufoB','portal_cube','spike2','sawgate',{id:'orbhop',coin:true},'orbtri','double','padspikes','twinblocks','spike3','sawhigh','blockhop','zigzag',{id:'coinhigh',coin:true},'spike2','stairs','padstairs','sawlow','spike3','sawgate','double','block1','orbtri','spike3','padspikes','twinblocks',{id:'padstairs',coin:true},'sawlow','spike3','double','orbhop','zigzag','blockhop','spike2','sawgate','spike3']},
  {name:'Chrome Chaos',diff:'Insane',stars:8,bpm:164,theme:0,gap:1,tag:'WAVE',
   seq:['spike1','portal_wave','airgap','waveA','waveB','portal_cube','spike2','sawlow',{id:'padspikes',coin:true},'spike3','sawgate','orbtri','double','twinblocks','stairs',{id:'orbhop',coin:true},'padstairs','sawhigh','blockhop','zigzag','spike3','block1','sawgate','orbtri','spike2','double','spike2','spike3','padspikes','twinblocks',{id:'stairs',coin:true},'sawlow','spike2','sawgate','orbhop','double','spike3','padstairs','zigzag','blockhop','spike3','spike2']},
  {name:'Quantum Leap',diff:'Insane',stars:9,bpm:168,theme:1,gap:1,tag:'SHIP+BALL',
   seq:['spike1','portal_ship','airgap','shipA','portal_ball','airgap','ballA','portal_cube','spike3','sawgate','orbtri',{id:'orbhop',coin:true},'double','padspikes','stairs','sawhigh','twinblocks','spike3','blockhop','zigzag','spike2','sawlow','padstairs',{id:'padspikes',coin:true},'spike3','sawgate','orbtri','double','block1','twinblocks','spike3','spike2','sawlow','spike2','sawgate','orbhop','spike3','padstairs',{id:'padstairs',coin:true},'double','zigzag','blockhop','spike3','sawgate','orbtri','spike2']},
  {name:'Void Runner',diff:'Demon',stars:10,bpm:172,theme:2,gap:1,tag:'UFO+WAVE',
   seq:['spike1','portal_ufo','airgap','ufoA','portal_wave','airgap','waveA','portal_cube','portal_gup','airgap','portal_gdown','spike3','sawgate','double','orbtri','twinblocks','padspikes','sawhigh','blockhop','zigzag','spike3',{id:'stairs',coin:true},'padstairs',{id:'sawlow',coin:true},'orbhop','double','spike3','sawgate','orbtri','block1','twinblocks','spike3',{id:'coinhigh',coin:true},'spike2','sawgate','double','orbhop','stairs','spike3','padspikes','zigzag','twinblocks','spike3','sawgate','orbtri','padstairs','double','blockhop','spike3','spike2']},
  {name:'Final Overdrive',diff:'Demon',stars:10,bpm:176,theme:4,gap:1,tag:'ALL MODES',
   seq:['spike1','portal_ship','airgap','shipA','portal_ball','airgap','ballA','portal_ufo','airgap','ufoA','portal_wave','airgap','waveA','portal_cube','airgap','portal_fast','airgap','portal_normal','spike3','sawgate','orbtri','double','twinblocks','padspikes','sawhigh','stairs',{id:'orbhop',coin:true},'sawlow','blockhop','zigzag','spike3','sawgate','orbtri','padstairs','double','block1','twinblocks','spike3','padspikes',{id:'padspikes',coin:true},'spike2','sawlow','spike2','sawgate','orbhop','spike3','double','padstairs','zigzag','twinblocks','spike3','sawgate','orbtri','blockhop','spike3',{id:'padstairs',coin:true},'double','sawlow','spike3','spike2']}
];

var SONGS=[
  {bpm:128,bass:[45,45,45,45,41,41,41,41,43,43,43,43,40,40,40,40],
   lead:[69,0,72,76,0,72,74,0,69,0,72,76,0,79,76,0],
   chords:[[57,60,64],[53,57,60],[55,59,62],[52,55,59]]},
  {bpm:140,bass:[40,40,40,40,43,43,43,43,38,38,38,38,45,45,45,45],
   lead:[64,0,67,71,0,74,71,0,64,0,67,71,0,76,74,0],
   chords:[[52,55,59],[55,59,62],[50,54,57],[57,61,64]]},
  {bpm:150,bass:[38,38,38,38,41,41,41,41,43,43,43,43,36,36,36,36],
   lead:[62,0,65,69,0,74,72,0,65,0,69,72,0,77,74,0],
   chords:[[50,53,57],[53,57,60],[55,59,62],[48,52,55]]},
  {bpm:152,bass:[43,43,43,43,45,45,45,45,41,41,41,41,40,40,40,40],
   lead:[67,0,71,74,0,79,76,0,67,0,71,74,0,81,79,0],
   chords:[[55,58,62],[57,60,64],[53,57,60],[52,55,59]]},
  {bpm:156,bass:[40,40,40,40,45,45,45,45,43,43,43,43,38,38,38,38],
   lead:[64,0,67,71,0,76,74,0,64,0,67,71,0,79,76,0],
   chords:[[52,55,59],[57,61,64],[55,59,62],[50,53,57]]},
  {bpm:160,bass:[41,41,41,41,45,45,45,45,43,43,43,43,36,36,36,36],
   lead:[65,0,69,72,0,77,74,0,65,0,69,72,0,81,77,0],
   chords:[[53,56,60],[57,61,64],[55,59,62],[48,52,55]]},
  {bpm:164,bass:[38,38,38,38,43,43,43,43,40,40,40,40,45,45,45,45],
   lead:[62,0,67,70,0,74,72,0,62,0,67,70,0,79,74,0],
   chords:[[50,55,58],[55,58,62],[52,55,59],[57,60,64]]},
  {bpm:168,bass:[43,43,43,43,41,41,41,41,38,38,38,38,45,45,45,45],
   lead:[67,0,70,74,0,79,77,0,67,0,70,74,0,82,79,0],
   chords:[[55,58,62],[53,57,60],[50,53,57],[57,61,64]]},
  {bpm:172,bass:[36,36,36,36,41,41,41,41,43,43,43,43,38,38,38,38],
   lead:[60,0,65,69,0,72,69,0,60,0,65,69,0,77,72,0],
   chords:[[48,53,57],[53,56,60],[55,59,62],[50,54,57]]},
  {bpm:176,bass:[45,45,45,45,43,43,43,43,41,41,41,41,38,38,38,38],
   lead:[69,0,74,77,0,81,79,0,69,0,74,77,0,84,81,0],
   chords:[[57,60,64],[55,58,62],[53,57,60],[50,53,57]]}
];

var ICONS=[
  {name:'Square',need:0,glyph:'■'},
  {name:'Circle',need:2,glyph:'●'},
  {name:'Triangle',need:5,glyph:'▲'},
  {name:'Diamond',need:9,glyph:'◆'},
  {name:'Star',need:14,glyph:'★'},
  {name:'Hexagon',need:20,glyph:'⬢'},
  {name:'Cross',need:28,glyph:'✚'},
  {name:'Heart',need:40,glyph:'♥'}
];

function loadSettings(){
  var s=null;
  try{s=JSON.parse(storeGet(SET_KEY)||'null');}catch(e){}
  if(!s||typeof s!=='object')s={};
  return {music:s.music!==false,sfx:s.sfx!==false};
}
var settings=loadSettings();
function saveSettings(){storeSet(SET_KEY,JSON.stringify(settings));}

function defaultState(){
  return {user:user,attempts:0,stars:0,best:{},done:[],coins:{},sel:0,
    deaths:0,jumps:0,noDeath:0,icon:0,ach:{},
    modeWins:{cube:0,ship:0,ball:0,ufo:0,wave:0}};
}
function loadState(){
  var s=null;
  try{s=JSON.parse(storeGet(KEY)||'null');}catch(e){}
  if(!s||typeof s!=='object'||s.user!==user)s=defaultState();
  if(typeof s.attempts!=='number'||!isFinite(s.attempts)||s.attempts<0)s.attempts=0;
  if(typeof s.stars!=='number'||!isFinite(s.stars)||s.stars<0)s.stars=0;
  if(!s.best||typeof s.best!=='object')s.best={};
  if(!Array.isArray(s.done))s.done=[];
  if(!s.coins||typeof s.coins!=='object')s.coins={};
  ['deaths','jumps','noDeath'].forEach(function(k){
    if(typeof s[k]!=='number'||!isFinite(s[k])||s[k]<0)s[k]=0;
    else s[k]=Math.floor(s[k]);
  });
  if(!s.modeWins||typeof s.modeWins!=='object')s.modeWins={};
  ['cube','ship','ball','ufo','wave'].forEach(function(k){
    var n=Number(s.modeWins[k]);
    s.modeWins[k]=isFinite(n)&&n>0?Math.floor(n):0;
  });
  if(!s.ach||typeof s.ach!=='object')s.ach={};
  var icon=Math.floor(Number(s.icon)||0);
  if(!(icon>=0&&icon<ICONS.length)||ICONS[icon].need>(s.stars||0))icon=0;
  s.icon=icon;
  s.done=s.done.map(function(v){return Math.floor(v);}).filter(function(v,i,a){
    return v>=0&&v<LEVELS.length&&a.indexOf(v)===i;
  });
  Object.keys(s.best).forEach(function(k){
    var n=Number(s.best[k]);
    if(!isFinite(n)||n<0||n>100)delete s.best[k];
    else s.best[k]=Math.floor(n);
  });
  Object.keys(s.coins).forEach(function(k){
    var arr=s.coins[k];
    if(!Array.isArray(arr)){delete s.coins[k];return;}
    s.coins[k]=arr.map(function(v){return Math.floor(v);}).filter(function(v,i,a){
      return v>=0&&v<3&&a.indexOf(v)===i;
    });
  });
  var sel=Math.floor(Number(s.sel)||0);
  s.sel=Math.max(0,Math.min(LEVELS.length-1,sel));
  return s;
}
var state=loadState();
var saveTimer=null;
function save(){storeSet(KEY,JSON.stringify(state));}
function saveSoon(){
  if(saveTimer)return;
  saveTimer=setTimeout(function(){saveTimer=null;save();},700);
}
function bestOf(i){
  var n=Number(state.best[String(i)]);
  return isFinite(n)?Math.max(0,Math.min(100,Math.floor(n))):0;
}
function unlocked(i){
  return i===0||state.done.indexOf(i-1)>=0;
}
function ownedCoins(i){
  return Array.isArray(state.coins[String(i)])?state.coins[String(i)]:[];
}
function totalCoins(){
  var n=0;
  Object.keys(state.coins).forEach(function(k){n+=(state.coins[k]||[]).length;});
  return n;
}
function packClear(a,b){
  for(var i=a;i<=b;i++)if(state.done.indexOf(i)<0)return false;
  return true;
}
var ACH_DEFS=[
  {id:'first',n:'First Steps',d:'Complete your first level',i:'★',t:function(){return state.done.length>=1;}},
  {id:'three',n:'Getting Started',d:'Complete 3 levels',i:'▶',t:function(){return state.done.length>=3;}},
  {id:'five',n:'Halfway There',d:'Complete 5 levels',i:'◆',t:function(){return state.done.length>=5;}},
  {id:'ten',n:'Overdrive',d:'Complete all 10 levels',i:'♛',t:function(){return state.done.length>=10;}},
  {id:'coin5',n:'Coin Hunter',d:'Collect 5 coins',i:'●',t:function(){return totalCoins()>=5;}},
  {id:'coin15',n:'Treasure Run',d:'Collect 15 coins',i:'◈',t:function(){return totalCoins()>=15;}},
  {id:'perfect',n:'Perfect Run',d:'Collect all 3 coins in one level',i:'✦',t:function(){
    for(var k in state.coins){if((state.coins[k]||[]).length>=3)return true;}return false;
  }},
  {id:'star30',n:'Star Collector',d:'Earn 30 stars',i:'✶',t:function(){return state.stars>=30;}},
  {id:'att50',n:'Persistent',d:'Play 50 attempts',i:'↻',t:function(){return state.attempts>=50;}},
  {id:'death25',n:'Trial and Error',d:'Die 25 times',i:'☠',t:function(){return state.deaths>=25;}},
  {id:'fearless',n:'Fearless',d:'Clear a level without dying',i:'⚡',t:function(){return state.noDeath>=1;}},
  {id:'modes',n:'Mode Master',d:'Clear runs using all 5 modes',i:'✪',t:function(){
    return ['cube','ship','ball','ufo','wave'].every(function(m){return (state.modeWins[m]||0)>0;});
  }},
  {id:'pack1',n:'Neon Pack',d:'Clear levels 1 to 5',i:'▣',t:function(){return packClear(0,4);}},
  {id:'pack2',n:'Overdrive Pack',d:'Clear levels 6 to 10',i:'▩',t:function(){return packClear(5,9);}}
];
function checkAchievements(){
  var got=[];
  ACH_DEFS.forEach(function(a){
    if(!state.ach[a.id]&&a.t()){
      state.ach[a.id]=1;
      got.push(a);
    }
  });
  if(got.length){
    save();
    awardSound();
    toast('AWARD · '+got[got.length-1].n+(got.length>1?' +'+(got.length-1):''));
  }
}
function renderShop(){
  var list=$('ilist');
  if(!list)return;
  list.innerHTML='';
  var stars=state.stars||0;
  if($('shopstars'))$('shopstars').textContent='★ '+stars;
  ICONS.forEach(function(ic,i){
    var un=stars>=ic.need;
    var b=document.createElement('button');
    b.type='button';
    b.className='iconbtn'+(un?'':' locked')+(state.icon===i?' on':'');
    b.innerHTML='<span class="iglyph">'+ic.glyph+'</span><span class="iname">'+ic.name+'</span><span class="istat">'+(state.icon===i?'ON':un?'SELECT':'★ '+ic.need)+'</span>';
    b.addEventListener('click',function(){
      if(!un){toast('Need ★'+ic.need+' · you have ★'+stars);return;}
      state.icon=i;
      save();
      clickSound();
      renderShop();
      updateMenu();
      burst(game.p.x+15,game.p.y+15,game.theme.coin,8,90,'sq');
    });
    list.appendChild(b);
  });
}
function renderAwards(){
  var stats=$('astats'),list=$('alist');
  if(stats){
    var wins=state.modeWins||{};
    stats.innerHTML='<div class="statgrid">'+
      '<span>LEVELS</span><b>'+state.done.length+'/10</b>'+
      '<span>STARS</span><b>'+state.stars+'</b>'+
      '<span>COINS</span><b>'+totalCoins()+'/30</b>'+
      '<span>ATTEMPTS</span><b>'+state.attempts+'</b>'+
      '<span>DEATHS</span><b>'+state.deaths+'</b>'+
      '<span>JUMPS</span><b>'+state.jumps+'</b>'+
      '<span>NO-DEATH</span><b>'+state.noDeath+'</b>'+
      '<span>MODES</span><b>'+(wins.cube||0)+'/'+(wins.ship||0)+'/'+(wins.ball||0)+'/'+(wins.ufo||0)+'/'+(wins.wave||0)+'</b>'+
      '</div>';
  }
  if(!list)return;
  list.innerHTML='';
  ACH_DEFS.forEach(function(a){
    var ok=!!state.ach[a.id]||a.t();
    var row=document.createElement('div');
    row.className='award'+(ok?' on':'');
    row.innerHTML='<span class="ai">'+a.i+'</span><span class="at"><b>'+a.n+'</b><i>'+a.d+'</i></span><span class="as">'+(ok?'✓':'LOCKED')+'</span>';
    list.appendChild(row);
  });
}

function buildLevelData(idx){
  var L=LEVELS[idx];
  var data={spikes:[],blocks:[],saws:[],pads:[],orbs:[],coins:[],portals:[],finishX:0,lengthPx:0};
  var cur=START_TILE;
  var coinIndex=0;
  var gap=L.gap||1;
  L.seq.forEach(function(entry){
    var id=typeof entry==='string'?entry:entry.id;
    var wantCoin=!!(entry&&entry.coin);
    var ch=CHUNKS[id];
    if(!ch)return;
    (ch.spikes||[]).forEach(function(sp){
      for(var n=0;n<sp[1];n++){
        var x=(cur+sp[0]+n)*TILE;
        data.spikes.push({x:x,hx:x+10,hy:GROUND-23,hw:10,hh:23});
      }
    });
    (ch.blocks||[]).forEach(function(b){
      data.blocks.push({x:(cur+b[0])*TILE,y:GROUND-b[1]*TILE,w:b[2]*TILE,h:b[3]*TILE});
    });
    (ch.saws||[]).forEach(function(s,si){
      data.saws.push({x:(cur+s[0])*TILE+15,y:GROUND-s[1]*TILE,r:s[2],spin:0.7+si*0.37});
    });
    (ch.pads||[]).forEach(function(p){
      data.pads.push({x:(cur+p[0])*TILE,y:GROUND-(p[1]||0)*TILE-8,w:TILE,h:8});
    });
    (ch.orbs||[]).forEach(function(o){
      data.orbs.push({x:(cur+o[0])*TILE+15,y:GROUND-o[1]*TILE,used:false});
    });
    if(wantCoin&&ch.coin){
      data.coins.push({x:(cur+ch.coin[0])*TILE+15,y:GROUND-ch.coin[1]*TILE,taken:false,index:coinIndex,owned:false});
      coinIndex++;
    }
    if(ch.portal){
      data.portals.push({x:(cur+2)*TILE,kind:ch.portal[0],value:ch.portal[1],used:false,pulse:Math.random()*6.28});
    }
    cur+=ch.len+gap;
  });
  cur+=OUTRO_TILES;
  data.finishX=cur*TILE;
  data.lengthPx=data.finishX+W;
  return data;
}

var $=function(id){return document.getElementById(id);};
var canvas=$('c');
var ctx=canvas.getContext('2d');
var touchEnabled=false;
try{touchEnabled=('ontouchstart' in window)||navigator.maxTouchPoints>0;}catch(e){}

var game={
  mode:'menu',
  levelIndex:0,
  level:LEVELS[0],
  theme:THEMES[0],
  practice:false,
  data:null,
  p:{x:START_X,y:GROUND-PH,vy:0,onGround:true,rot:0},
  time:0,
  beat:0,
  runTime:0,
  attempt:1,
  pct:0,
  deathPct:0,
  coinsGot:[false,false,false],
  checkpoint:null,
  checkpoints:[],
  particles:[],
  shockwaves:[],
  popups:[],
  flash:0,
  flashColor:'#ff3c5a',
  shake:0,
  deathTimer:0,
  safeTimer:0,
  held:false,
  buffer:0,
  trailTimer:0,
  wasGround:true,
  finishT:0,
  playerMode:'cube',
  gdir:1,
  speedMul:1,
  ufoCooldown:0,
  ballCooldown:0,
  waveTimer:0,
  waveTrail:[],
  modesUsed:{cube:true},
  fwTimer:0,
  fireworks:0
};

var menuPractice=false;
var menuTime=0;
var bgCache={};
var moonCache={};
var vignetteCache=null;
var starsCache=null;
var shapesCache=null;

var audio={ready:false,ctx:null,master:null,sfxGain:null,musicGain:null,noise:null,tracks:{},musicSrc:null};
function initAudio(){
  if(audio.ready){
    try{if(audio.ctx.state==='suspended')audio.ctx.resume();}catch(e){}
    return;
  }
  var AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return;
  try{
    var ac=new AC();
    audio.ctx=ac;
    audio.master=ac.createGain();
    audio.master.gain.value=0.85;
    audio.master.connect(ac.destination);
    audio.sfxGain=ac.createGain();
    audio.sfxGain.gain.value=settings.sfx?0.72:0;
    audio.sfxGain.connect(audio.master);
    audio.musicGain=ac.createGain();
    audio.musicGain.gain.value=settings.music?0.5:0;
    audio.musicGain.connect(audio.master);
    var len=Math.floor(ac.sampleRate*0.4);
    var buf=ac.createBuffer(1,len,ac.sampleRate);
    var d=buf.getChannelData(0);
    for(var i=0;i<len;i++)d[i]=Math.random()*2-1;
    audio.noise=buf;
    audio.ready=true;
    try{if(ac.state==='suspended')ac.resume();}catch(e){}
  }catch(e){audio.ready=false;}
}

function tone(freq,dur,type,vol,slide,delay){
  if(!audio.ready||!settings.sfx)return;
  try{
    var ac=audio.ctx;
    var t=ac.currentTime+(delay||0);
    var o=ac.createOscillator();
    var g=ac.createGain();
    o.type=type||'sine';
    o.frequency.setValueAtTime(Math.max(20,freq),t);
    if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,slide),t+dur);
    g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002,vol||0.08),t+0.012);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g);
    g.connect(audio.sfxGain);
    o.start(t);
    o.stop(t+dur+0.04);
  }catch(e){}
}
function noiseHit(dur,vol,rate){
  if(!audio.ready||!settings.sfx||!audio.noise)return;
  try{
    var ac=audio.ctx;
    var src=ac.createBufferSource();
    var g=ac.createGain();
    src.buffer=audio.noise;
    src.playbackRate.value=rate||1;
    g.gain.setValueAtTime(vol||0.15,ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001,ac.currentTime+dur);
    src.connect(g);
    g.connect(audio.sfxGain);
    src.start(ac.currentTime);
    src.stop(ac.currentTime+dur+0.03);
  }catch(e){}
}
function clickSound(){tone(520,0.05,'square',0.05);}
function jumpSound(){tone(300,0.13,'triangle',0.1,680);}
function landSound(){tone(130,0.06,'sine',0.04,95);}
function orbSound(){tone(700,0.14,'sine',0.1,1450);}
function padSound(){tone(480,0.16,'square',0.1,1150);}
function coinSound(){tone(880,0.1,'triangle',0.11,1180);tone(1320,0.13,'triangle',0.09,1760,0.06);}
function checkpointSound(){tone(660,0.08,'square',0.06,880);tone(990,0.1,'square',0.05,1180,0.07);}
function flipSound(){tone(290,0.08,'square',0.06,170);}
function flapSound(){tone(430,0.1,'triangle',0.08,760);}
function portalSound(kind,value){
  noiseHit(0.16,0.08,1.5);
  if(kind==='mode'){
    var base=value==='ship'?620:value==='ball'?360:value==='ufo'?520:value==='wave'?760:480;
    tone(base,0.16,'triangle',0.1,base*1.7);
    tone(base*1.5,0.12,'sine',0.06,base*2.1,0.05);
  }else if(kind==='gravity'){
    tone(220,0.26,'sawtooth',0.08,660);
    tone(660,0.2,'sine',0.05,220,0.06);
  }else{
    tone(520,0.12,'square',0.07,value>1?1180:660);
  }
}
function awardSound(){[660,880,1100,1320].forEach(function(f,i){tone(f,0.16,'triangle',0.07,0,i*0.09);});}
function hitSound(){
  noiseHit(0.32,0.22,0.9);
  tone(220,0.4,'sawtooth',0.13,45);
  tone(90,0.35,'sine',0.1,35);
}
function winSound(){
  [523,659,784,1046,1318].forEach(function(f,i){
    setTimeout(function(){tone(f,0.22,'triangle',0.11);},i*110);
  });
}

function midiFreq(n){return 440*Math.pow(2,(n-69)/12);}
function renderSong(idx){
  if(audio.tracks[idx])return audio.tracks[idx];
  if(!audio.ready)return null;
  try{
    var song=SONGS[idx]||SONGS[0];
    var sr=22050;
    var stepDur=60/song.bpm/2;
    var steps=32;
    var total=stepDur*steps;
    var n=Math.ceil(total*sr);
    var data=new Float32Array(n);
    function idxAt(sec){var i=Math.floor(sec*sr);return i<0?0:(i>=n?n:i);}
    function addTone(sec,dur,freq,amp,type,decay,slideTo){
      var start=idxAt(sec),end=idxAt(sec+dur);
      for(var i=start;i<end;i++){
        var t=(i-start)/sr;
        var env=Math.exp(-t/(decay||0.2));
        if(t<0.006)env*=t/0.006;
        var f=freq;
        if(slideTo)f=freq+(slideTo-freq)*(t/dur);
        var ph=2*Math.PI*f*t;
        var v;
        if(type==='square')v=(Math.sin(ph)>=0?1:-1);
        else if(type==='tri')v=2*Math.abs(2*(ph/(Math.PI*2)-Math.floor(ph/(Math.PI*2)+0.5)))-1;
        else if(type==='saw')v=2*(ph/(Math.PI*2)-Math.floor(ph/(Math.PI*2)+0.5));
        else v=Math.sin(ph);
        data[i]+=v*amp*env;
      }
    }
    function addNoise(sec,dur,amp,decay){
      var start=idxAt(sec),end=idxAt(sec+dur);
      for(var i=start;i<end;i++){
        var t=(i-start)/sr;
        data[i]+=(Math.random()*2-1)*amp*Math.exp(-t/(decay||0.05));
      }
    }
    for(var s=0;s<steps;s++){
      var t0=s*stepDur;
      if(s%4===0)addTone(t0,0.15,120,0.55,'sine',0.075,42);
      if(s%8===4){addNoise(t0,0.13,0.26,0.06);addTone(t0,0.09,185,0.1,'sine',0.05,120);}
      if(s%2===1)addNoise(t0,0.035,0.07,0.012);
      if(s%2===0){
        var bn=song.bass[(s/2)%16];
        if(bn)addTone(t0,stepDur*1.7,midiFreq(bn),0.16,'saw',0.18);
      }
      var ln=song.lead[s%16];
      if(ln)addTone(t0,stepDur*0.85,midiFreq(ln),0.055,'square',0.12);
      if(s%8===0){
        var ch=song.chords[(s/8)%4];
        for(var ci=0;ci<ch.length;ci++){
          addTone(t0,stepDur*7.6,midiFreq(ch[ci]),0.02,'tri',3.0);
        }
      }
    }
    var peak=0.0001;
    for(var p=0;p<n;p++){var a=data[p]<0?-data[p]:data[p];if(a>peak)peak=a;}
    var scale=0.82/peak;
    if(scale>1)scale=1;
    for(var k=0;k<n;k++)data[k]*=scale;
    var buffer=audio.ctx.createBuffer(1,n,sr);
    buffer.getChannelData(0).set(data);
    audio.tracks[idx]=buffer;
    return buffer;
  }catch(e){return null;}
}
function stopMusic(){
  if(audio.musicSrc){
    try{audio.musicSrc.stop(0);}catch(e){}
    audio.musicSrc=null;
  }
}
function startMusic(){
  initAudio();
  if(!audio.ready||!settings.music)return;
  stopMusic();
  try{
    var buf=renderSong(game.levelIndex);
    if(!buf)return;
    var src=audio.ctx.createBufferSource();
    src.buffer=buf;
    src.loop=true;
    src.connect(audio.musicGain);
    src.start(0);
    audio.musicSrc=src;
  }catch(e){audio.musicSrc=null;}
}
function applyAudioSettings(){
  try{
    if(audio.sfxGain)audio.sfxGain.gain.value=settings.sfx?0.72:0;
    if(audio.musicGain)audio.musicGain.gain.value=settings.music?0.5:0;
  }catch(e){}
}

var unlockOnce=function(){initAudio();};
document.addEventListener('pointerdown',unlockOnce);
document.addEventListener('touchstart',unlockOnce);
document.addEventListener('keydown',unlockOnce);

function clamp(v,a,b){return v<a?a:(v>b?b:v);}
function rrectPath(x,y,w,h,r){
  var rr=Math.min(r,w/2,h/2);
  ctx.beginPath();
  ctx.moveTo(x+rr,y);
  ctx.arcTo(x+w,y,x+w,y+h,rr);
  ctx.arcTo(x+w,y+h,x,y+h,rr);
  ctx.arcTo(x,y+h,x,y,rr);
  ctx.arcTo(x,y,x+w,y,rr);
  ctx.closePath();
}
function rectOverlap(ax,ay,aw,ah,bx,by,bw,bh){
  return ax<bx+bw&&ax+aw>bx&&ay<by+bh&&ay+ah>by;
}
function addParticle(o){
  if(game.particles.length>130)game.particles.splice(0,20);
  game.particles.push(o);
}
function burst(x,y,color,count,power,shape){
  var n=count||12;
  for(var i=0;i<n;i++){
    var a=Math.random()*Math.PI*2;
    var sp=(power||110)*(0.35+Math.random());
    addParticle({
      x:x,y:y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-40,
      life:0.45+Math.random()*0.5,max:0.95,
      color:color,size:1.6+Math.random()*3,kind:shape||'sq'
    });
  }
}
function shockwave(x,y,color){
  game.shockwaves.push({x:x,y:y,r:8,max:95,life:0.55,color:color});
}
function popup(x,y,text,color){
  game.popups.push({x:x,y:y,text:text,color:color,life:1.2,max:1.2});
}
function spawnTrail(){
  var th=game.theme;
  var p=game.p;
  addParticle({
    x:p.x+Math.random()*6,y:p.y+PH-4+Math.random()*4,
    vx:-40-Math.random()*80,vy:-10-Math.random()*45,
    life:0.28+Math.random()*0.2,max:0.48,
    color:Math.random()<0.5?th.playerEdge:th.accent,size:1.5+Math.random()*2,kind:'sq'
  });
}
function spawnLandDust(){
  var p=game.p,th=game.theme;
  for(var i=0;i<7;i++){
    addParticle({
      x:p.x+2+Math.random()*(PW-4),y:p.y+PH-2,
      vx:-30-Math.random()*70,vy:-20-Math.random()*55,
      life:0.3+Math.random()*0.25,max:0.55,color:th.accent,
      size:1.2+Math.random()*2.2,kind:'sq'
    });
  }
}
function spawnShipFlame(){
  var p=game.p,th=game.theme;
  addParticle({
    x:p.x+2+Math.random()*5,y:p.y+PH*0.55+Math.random()*8,
    vx:-120-Math.random()*90,vy:20+Math.random()*45,
    life:0.18+Math.random()*0.15,max:0.33,
    color:Math.random()<0.5?th.coin:th.accent,size:2+Math.random()*3,kind:'sq'
  });
}
function spawnWaveSpark(){
  var p=game.p,th=game.theme;
  addParticle({
    x:p.x+Math.random()*PW,y:p.y+Math.random()*PH,
    vx:-40-Math.random()*50,vy:(Math.random()-0.5)*80,
    life:0.2+Math.random()*0.2,max:0.4,
    color:th.accent2,size:1.2+Math.random()*2,kind:'sq'
  });
}
function updateParticles(dt){
  for(var i=game.particles.length-1;i>=0;i--){
    var p=game.particles[i];
    p.life-=dt;
    if(p.life<=0){game.particles.splice(i,1);continue;}
    p.vy+=240*dt;
    p.x+=p.vx*dt;
    p.y+=p.vy*dt;
    p.vx*=0.985;
  }
  for(var j=game.shockwaves.length-1;j>=0;j--){
    var s=game.shockwaves[j];
    s.life-=dt;
    if(s.life<=0){game.shockwaves.splice(j,1);continue;}
    s.r+=(s.max-s.r)*Math.min(1,dt*7);
  }
  for(var k=game.popups.length-1;k>=0;k--){
    var q=game.popups[k];
    q.life-=dt;
    q.y-=26*dt;
    if(q.life<=0)game.popups.splice(k,1);
  }
}

function doJump(power){
  var p=game.p;
  if(!p.onGround)return false;
  p.vy=-JUMP_V*(power||1)*(game.gdir||1);
  p.onGround=false;
  game.buffer=0;
  state.jumps++;
  jumpSound();
  spawnTrail();
  return true;
}
function tryOrb(){
  var data=game.data,p=game.p;
  if(game.mode!=='playing'||!data)return false;
  var cx=p.x+PW/2,cy=p.y+PH/2;
  for(var i=0;i<data.orbs.length;i++){
    var o=data.orbs[i];
    if(o.used)continue;
    var dx=cx-o.x,dy=cy-o.y;
    if(dx*dx+dy*dy<34*34){
      o.used=true;
      p.vy=-JUMP_V*1.03*(game.gdir||1);
      p.onGround=false;
      game.buffer=0;
      state.jumps++;
      orbSound();
      burst(o.x,o.y,game.theme.coin,8,90,'sq');
      shockwave(o.x,o.y,game.theme.coin);
      return true;
    }
  }
  return false;
}
function requestJump(){
  if(game.mode!=='playing')return;
  var m=game.playerMode,p=game.p;
  if(m==='ship'||m==='wave'){
    game.held=true;
    return;
  }
  if(m==='ufo'){
    game.buffer=0.11;
    return;
  }
  if(m==='ball'){
    if(game.ballCooldown>0)return;
    game.gdir=-(game.gdir||1);
    game.ballCooldown=0.13;
    p.onGround=false;
    p.vy*=0.35;
    flipSound();
    burst(p.x+PW/2,p.y+PH/2,game.theme.accent,6,80,'sq');
    return;
  }
  game.buffer=0.14;
  if(!tryOrb()){
    if(p.onGround)doJump(1);
  }
}
function portalColor(kind,value){
  if(kind==='gravity')return '#c084fc';
  if(kind==='speed')return '#fde047';
  if(value==='ship')return '#35e6ff';
  if(value==='ball')return '#ff9f1c';
  if(value==='ufo')return '#6ee7b7';
  if(value==='wave')return '#ff4d9d';
  if(value==='cube')return game&&game.theme?game.theme.accent:'#ffffff';
  return '#ffffff';
}
function activatePortal(pt){
  var p=game.p,th=game.theme;
  pt.used=true;
  game.flash=Math.max(game.flash,0.5);
  game.flashColor=portalColor(pt.kind,pt.value);
  game.shake=Math.max(game.shake,0.35);
  var col=game.flashColor;
  burst(pt.x,GROUND-150,col,16,180,'sq');
  burst(pt.x,GROUND-250,col,10,140,'sq');
  shockwave(pt.x,GROUND/2,col);
  portalSound(pt.kind,pt.value);
  if(pt.kind==='mode'){
    game.playerMode=pt.value;
    game.gdir=1;
    game.ufoCooldown=0;
    game.ballCooldown=0;
    game.buffer=0;
    p.onGround=false;
    p.vy=0;
    p.rot=0;
    game.waveTimer=0;
    game.modesUsed[pt.value]=true;
    popup(p.x+PW/2,p.y-30,pt.value.toUpperCase(),col);
    toast(pt.value.toUpperCase()+' MODE');
  }else if(pt.kind==='gravity'){
    game.gdir=pt.value;
    p.vy=0;
    p.onGround=false;
    game.buffer=0;
    popup(p.x+PW/2,p.y-30,pt.value<0?'GRAVITY UP':'GRAVITY DOWN',col);
    toast(pt.value<0?'Gravity flipped':'Gravity normal');
  }else if(pt.kind==='speed'){
    game.speedMul=pt.value;
    game.buffer=0;
    popup(p.x+PW/2,p.y-30,pt.value>1?'FAST':'NORMAL',col);
    toast(pt.value>1?'Speed up':'Speed normal');
  }
}

function startLevel(i,practice,quiet){
  if(!(i>=0&&i<LEVELS.length))i=0;
  if(!unlocked(i))i=0;
  state.sel=i;
  saveSoon();
  var L=LEVELS[i];
  game.levelIndex=i;
  game.level=L;
  game.theme=THEMES[L.theme%THEMES.length];
  game.practice=!!practice;
  game.data=buildLevelData(i);
  var owned=ownedCoins(i);
  game.data.coins.forEach(function(c){c.owned=owned.indexOf(c.index)>=0;c.taken=c.owned;});
  game.coinsGot=[false,false,false];
  game.p={x:START_X,y:GROUND-PH,vy:0,onGround:true,rot:0};
  game.time=0;
  game.beat=0;
  game.runTime=0;
  game.attempt=quiet?game.attempt+1:1;
  game.pct=0;
  game.deathPct=0;
  game.checkpoint=null;
  game.checkpoints=[];
  game.particles=[];
  game.shockwaves=[];
  game.popups=[];
  game.flash=0;
  game.flashColor='#ff3c5a';
  game.shake=0;
  game.deathTimer=0;
  game.safeTimer=0;
  game.held=false;
  game.buffer=0;
  game.trailTimer=0;
  game.wasGround=true;
  game.finishT=0;
  game.playerMode='cube';
  game.gdir=1;
  game.speedMul=1;
  game.ufoCooldown=0;
  game.ballCooldown=0;
  game.waveTimer=0;
  game.waveTrail=[];
  game.modesUsed={cube:true};
  game.fwTimer=0;
  game.fireworks=0;
  game.mode='playing';
  state.attempts++;
  saveSoon();
  show(null);
  syncChrome();
  initAudio();
  startMusic();
  if(!quiet){
    toast((practice?'Practice · ':'')+'Level '+(i+1)+' · '+L.name+(L.tag?' · '+L.tag:''));
  }
}
function beginAttempt(){
  var practice=game.practice;
  if(practice&&game.checkpoint){
    var p=game.p;
    p.x=game.checkpoint.x;
    p.y=game.checkpoint.y;
    p.vy=0;
    p.onGround=true;
    p.rot=0;
    game.playerMode=game.checkpoint.mode||'cube';
    game.gdir=game.checkpoint.gdir||1;
    game.speedMul=game.checkpoint.speedMul||1;
    game.ufoCooldown=0;
    game.ballCooldown=0;
    game.waveTimer=0;
    game.waveTrail=[];
    game.data.orbs.forEach(function(o){o.used=false;});
    game.data.portals.forEach(function(pt){pt.used=pt.x<=p.x;});
    game.particles=[];
    game.shockwaves=[];
    game.popups=[];
    game.flash=0;
    game.flashColor='#ff3c5a';
    game.shake=0;
    game.buffer=0;
    game.held=false;
    game.deathTimer=0;
    game.mode='playing';
    game.attempt++;
    game.runTime=0;
    game.pct=Math.floor(clamp((p.x-START_X)/(game.data.finishX-START_X),0,1)*100);
    state.attempts++;
    saveSoon();
    syncChrome();
    startMusic();
    return;
  }
  startLevel(game.levelIndex,practice,true);
}
function die(){
  if(game.mode!=='playing')return;
  var p=game.p,th=game.theme;
  game.deathPct=game.pct;
  if(!game.practice&&game.pct>bestOf(game.levelIndex)){
    state.best[String(game.levelIndex)]=game.pct;
    saveSoon();
  }
  game.mode='dead';
  game.deathTimer=0;
  game.flash=1;
  game.flashColor='#ff3c5a';
  game.shake=1;
  game.held=false;
  game.buffer=0;
  state.deaths++;
  saveSoon();
  checkAchievements();
  hitSound();
  burst(p.x+PW/2,p.y+PH/2,th.player,20,240,'sq');
  burst(p.x+PW/2,p.y+PH/2,th.accent,12,180,'sq');
  shockwave(p.x+PW/2,p.y+PH/2,th.accent);
  syncChrome();
}
function retryRun(){
  if(game.mode!=='dead')return;
  if(game.practice&&game.checkpoint){
    beginAttempt();
    toast('Checkpoint respawn');
  }else{
    startLevel(game.levelIndex,game.practice,true);
  }
}
function completeLevel(){
  if(game.mode!=='playing')return;
  var idx=game.levelIndex,L=LEVELS[idx];
  game.mode='complete';
  game.finishT=0;
  game.held=false;
  game.buffer=0;
  pctSet(100);
  if(!game.practice){
    var firstClear=state.done.indexOf(idx)<0;
    if(firstClear){
      state.done.push(idx);
      state.stars+=L.stars;
      if(game.attempt===1)state.noDeath++;
      Object.keys(game.modesUsed||{}).forEach(function(m){
        if(game.modesUsed[m])state.modeWins[m]=(state.modeWins[m]||0)+1;
      });
    }
    state.best[String(idx)]=100;
    checkAchievements();
    game.fireworks=2.4;
    game.fwTimer=0;
    var arr=ownedCoins(idx).slice();
    game.coinsGot.forEach(function(got,ci){
      if(got&&arr.indexOf(ci)<0)arr.push(ci);
    });
    state.coins[String(idx)]=arr;
    save();
    stopMusic();
    winSound();
    var total=arr.length;
    setOver(
      'LEVEL COMPLETE!',
      'Best 100% · Attempts '+game.attempt+' · Coins '+total+'/3',
      'Time '+fmtTime(game.runTime)+' · '+(firstClear?'★ +'+L.stars:'★ already earned'),
      idx<LEVELS.length-1
    );
  }else{
    winSound();
    setOver(
      'PRACTICE COMPLETE',
      'Level passed in practice mode',
      'No stars or unlocks from practice',
      false
    );
    stopMusic();
  }
  syncChrome();
  show('over');
  updateMenu();
}
function pctSet(n){
  game.pct=clamp(Math.floor(n),0,100);
  if(!game.practice&&game.pct>bestOf(game.levelIndex)){
    state.best[String(game.levelIndex)]=game.pct;
    saveSoon();
  }
}
function fmtTime(t){
  var s=Math.max(0,t);
  var m=Math.floor(s/60);
  var r=s-m*60;
  return m+':'+(r<10?'0':'')+r.toFixed(1);
}
function pauseGame(){
  if(game.mode!=='playing')return;
  game.mode='paused';
  game.held=false;
  game.buffer=0;
  stopMusic();
  if($('plevel'))$('plevel').textContent='Level '+(game.levelIndex+1)+' · '+game.level.name;
  if($('ppct'))$('ppct').textContent=game.pct+'%';
  var pb=$('ppractice');
  if(pb)pb.textContent='Practice: '+(game.practice?'On':'Off');
  show('pausev');
  syncChrome();
}
function resumeGame(){
  if(game.mode!=='paused')return;
  game.mode='playing';
  show(null);
  syncChrome();
  startMusic();
  clickSound();
}
function openMenu(){
  if(game.mode==='playing'||game.mode==='paused')saveSoon();
  game.mode='menu';
  game.held=false;
  game.buffer=0;
  stopMusic();
  updateMenu();
  show('menu');
  syncChrome();
}
function syncChrome(){
  var pbtn=$('pauseBtn');
  if(pbtn)pbtn.classList.toggle('hidden',game.mode!=='playing');
}

function pathSafe(){
  var p=game.p,data=game.data;
  for(var i=0;i<data.spikes.length;i++){
    var s=data.spikes[i];
    if(s.x>p.x-10&&s.x<p.x+150)return false;
  }
  for(var j=0;j<data.saws.length;j++){
    var w=data.saws[j];
    if(w.x>p.x-40&&w.x<p.x+170)return false;
  }
  for(var k=0;k<data.blocks.length;k++){
    var b=data.blocks[k];
    if(b.x>p.x-10&&b.x<p.x+130&&b.y<GROUND-10)return false;
  }
  for(var m=0;m<data.pads.length;m++){
    var pd=data.pads[m];
    if(pd.x>p.x-30&&pd.x<p.x+60)return false;
  }
  return true;
}
function updateCheckpoint(dt){
  var p=game.p;
  if(!game.practice)return;
  if(game.playerMode==='ship'||game.playerMode==='ufo'||game.playerMode==='wave'){
    game.safeTimer=0;
    return;
  }
  if(!p.onGround){game.safeTimer=0;return;}
  game.safeTimer+=dt;
  if(game.safeTimer>=1.8&&pathSafe()){
    game.safeTimer=0;
    game.checkpoint={x:p.x,y:p.y,mode:game.playerMode,gdir:game.gdir,speedMul:game.speedMul};
    game.checkpoints.push({x:p.x,y:p.y});
    if(game.checkpoints.length>6)game.checkpoints.shift();
    checkpointSound();
    popup(p.x+PW/2,p.y-24,'CHECKPOINT',game.theme.accent);
  }
}

function updatePlaying(dt){
  var p=game.p,data=game.data,th=game.theme,mode=game.playerMode;
  game.time+=dt;
  game.runTime+=dt;
  game.beat+=dt*(game.level.bpm/60);
  if(game.flash>0)game.flash=Math.max(0,game.flash-dt*2.6);
  if(game.shake>0)game.shake=Math.max(0,game.shake-dt*2.3);
  if(game.buffer>0)game.buffer=Math.max(0,game.buffer-dt);
  if(game.ufoCooldown>0)game.ufoCooldown=Math.max(0,game.ufoCooldown-dt);
  if(game.ballCooldown>0)game.ballCooldown=Math.max(0,game.ballCooldown-dt);

  for(var wt=game.waveTrail.length-1;wt>=0;wt--){
    game.waveTrail[wt].life-=dt;
    if(game.waveTrail[wt].life<=0)game.waveTrail.splice(wt,1);
  }
  if(mode==='wave'){
    game.waveTimer-=dt;
    if(game.waveTimer<=0){
      game.waveTimer=0.018;
      game.waveTrail.push({x:p.x+PW/2,y:p.y+PH/2,life:0.5,max:0.5});
      if(game.waveTrail.length>100)game.waveTrail.shift();
    }
  }

  var prevX=p.x,prevTop=p.y,prevBottom=p.y+PH,wasGround=p.onGround;
  var dir=game.gdir||1;

  if(mode==='cube'){
    if(p.onGround&&(game.buffer>0||game.held))doJump(1);
    p.x+=SPEED*game.speedMul*dt;
    p.vy=clamp(p.vy+GRAV*dir*dt,-MAX_FALL,MAX_FALL);
    p.y+=p.vy*dt;
    p.onGround=false;

    var hb={x:p.x+5,y:p.y+2,w:PW-10,h:PH-4};
    for(var i=0;i<data.blocks.length;i++){
      var b=data.blocks[i];
      if(b.x>p.x+W+40)break;
      var overlap=rectOverlap(hb.x,hb.y,hb.w,hb.h,b.x,b.y,b.w,b.h);
      var hOverlap=hb.x<b.x+b.w&&hb.x+hb.w>b.x;
      var support=false,newY=0;
      if(dir>0){
        support=p.vy>=0&&hOverlap&&prevBottom<=b.y+8&&p.y+PH>=b.y-1;
        newY=b.y-PH;
      }else{
        support=p.vy<=0&&hOverlap&&prevTop>=b.y+b.h-8&&p.y<=b.y+b.h+1;
        newY=b.y+b.h;
      }
      if(support){
        p.y=newY;
        p.vy=0;
        p.onGround=true;
        hb.y=p.y+2;
        hb.h=PH-4;
        if(!wasGround){
          p.rot=Math.round(p.rot/(Math.PI/2))*(Math.PI/2);
          spawnLandDust();
          landSound();
        }
      }else if(overlap){
        die();
        return;
      }
    }
    if(p.y+PH>=GROUND){
      if(p.vy>240)landSound();
      p.y=GROUND-PH;
      if(p.vy>0)p.vy=0;
      if(dir>0)p.onGround=true;
      if(!wasGround&&dir>0){
        p.rot=Math.round(p.rot/(Math.PI/2))*(Math.PI/2);
        spawnLandDust();
      }
    }
    if(p.y<=CEIL){
      p.y=CEIL;
      if(p.vy<0)p.vy=0;
      if(dir<0)p.onGround=true;
    }
    if(p.onGround){
      var snap=Math.round(p.rot/(Math.PI/2))*(Math.PI/2);
      p.rot+=(snap-p.rot)*Math.min(1,dt*22);
    }else{
      p.rot+=ROT_SPEED*dt*dir;
    }
  }else if(mode==='ball'){
    p.x+=SPEED*game.speedMul*dt;
    p.vy=clamp(p.vy+GRAV*dir*dt,-MAX_FALL,MAX_FALL);
    p.y+=p.vy*dt;
    p.onGround=false;

    var bh={x:p.x+5,y:p.y+2,w:PW-10,h:PH-4};
    for(var bi=0;bi<data.blocks.length;bi++){
      var bb=data.blocks[bi];
      if(bb.x>p.x+W+40)break;
      var bo=rectOverlap(bh.x,bh.y,bh.w,bh.h,bb.x,bb.y,bb.w,bb.h);
      var bho=bh.x<bb.x+bb.w&&bh.x+bh.w>bb.x;
      var bs=false,bny=0;
      if(dir>0){
        bs=p.vy>=0&&bho&&prevBottom<=bb.y+8&&p.y+PH>=bb.y-1;
        bny=bb.y-PH;
      }else{
        bs=p.vy<=0&&bho&&prevTop>=bb.y+bb.h-8&&p.y<=bb.y+bb.h+1;
        bny=bb.y+bb.h;
      }
      if(bs){
        p.y=bny;
        p.vy=0;
        p.onGround=true;
        bh.y=p.y+2;
        bh.h=PH-4;
      }else if(bo){
        die();
        return;
      }
    }
    if(p.y+PH>=GROUND){
      p.y=GROUND-PH;
      if(p.vy>0)p.vy=0;
      if(dir>0)p.onGround=true;
    }
    if(p.y<=CEIL){
      p.y=CEIL;
      if(p.vy<0)p.vy=0;
      if(dir<0)p.onGround=true;
    }
    p.rot+=dt*8*dir;
  }else if(mode==='ship'){
    p.x+=SPEED*game.speedMul*dt;
    if(game.held)p.vy-=SHIP_ACC*dt;
    else p.vy+=SHIP_GRAV*dt;
    p.vy=clamp(p.vy,-SHIP_VMAX,SHIP_VMAX);
    p.y+=p.vy*dt;
    if(p.y<CEIL){p.y=CEIL;if(p.vy<0)p.vy=0;}
    if(p.y+PH>GROUND){p.y=GROUND-PH;if(p.vy>0)p.vy=0;}
    p.onGround=false;
    p.rot=clamp(p.vy/SHIP_VMAX,-1,1)*0.6;
  }else if(mode==='ufo'){
    p.x+=SPEED*game.speedMul*dt;
    if(game.buffer>0&&game.ufoCooldown<=0){
      game.buffer=0;
      game.ufoCooldown=0.12;
      p.vy=-UFO_V;
      p.onGround=false;
      flapSound();
      burst(p.x+PW/2,p.y+PH,th.accent,6,80,'sq');
    }
    p.vy=Math.min(p.vy+GRAV*dt,MAX_FALL);
    p.y+=p.vy*dt;
    if(p.y<CEIL){p.y=CEIL;if(p.vy<0)p.vy=0;}
    if(p.y+PH>=GROUND){p.y=GROUND-PH;if(p.vy>0)p.vy=0;p.onGround=true;}
    p.rot=clamp(p.vy/720,-0.6,0.6);
  }else if(mode==='wave'){
    p.x+=SPEED*game.speedMul*dt;
    p.vy=game.held?-WAVE_V:WAVE_V;
    p.y+=p.vy*dt;
    if(p.y<CEIL){p.y=CEIL;p.vy=0;}
    if(p.y+PH>GROUND){p.y=GROUND-PH;p.vy=0;}
    p.onGround=false;
    p.rot=game.held?-Math.PI/4:Math.PI/4;
  }

  var portalCx=p.x+PW/2;
  for(var pi2=0;pi2<data.portals.length;pi2++){
    var pt=data.portals[pi2];
    if(pt.used)continue;
    if(pt.x>p.x+W+80)break;
    if(portalCx>=pt.x&&prevX+PW/2<pt.x)activatePortal(pt);
  }

  var hb2={x:p.x+5,y:p.y+2,w:PW-10,h:PH-4};
  if(mode==='ship'||mode==='ufo'||mode==='wave'){
    for(var fi=0;fi<data.blocks.length;fi++){
      var fb=data.blocks[fi];
      if(fb.x>p.x+W+40)break;
      if(rectOverlap(hb2.x,hb2.y,hb2.w,hb2.h,fb.x,fb.y,fb.w,fb.h)){
        die();
        return;
      }
    }
  }
  if(mode==='cube'){
    for(var padi=0;padi<data.pads.length;padi++){
      var pad=data.pads[padi];
      if(rectOverlap(hb2.x,hb2.y,hb2.w,hb2.h,pad.x,pad.y,pad.w,pad.h)){
        p.vy=-PAD_V*dir;
        p.onGround=false;
        padSound();
        burst(pad.x+TILE/2,pad.y,th.coin,10,130,'sq');
        shockwave(pad.x+TILE/2,pad.y,th.coin);
      }
    }
    if(game.held||game.buffer>0){
      for(var oi=0;oi<data.orbs.length;oi++){
        var orb=data.orbs[oi];
        if(orb.used)continue;
        var odx=portalCx-orb.x,ody=p.y+PH/2-orb.y;
        if(odx*odx+ody*ody<34*34){
          orb.used=true;
          p.vy=-JUMP_V*1.03*dir;
          p.onGround=false;
          game.buffer=0;
          state.jumps++;
          orbSound();
          burst(orb.x,orb.y,th.coin,8,100,'sq');
          shockwave(orb.x,orb.y,th.coin);
          break;
        }
      }
    }
  }

  for(var si=0;si<data.spikes.length;si++){
    var sp=data.spikes[si];
    if(sp.x>p.x+W+40)break;
    if(rectOverlap(hb2.x,hb2.y,hb2.w,hb2.h,sp.hx,sp.hy,sp.hw,sp.hh)){
      die();
      return;
    }
  }
  for(var wi=0;wi<data.saws.length;wi++){
    var saw=data.saws[wi];
    if(saw.x>p.x+W+80)break;
    var sdx=portalCx-saw.x,sdy=p.y+PH/2-saw.y;
    var hit=saw.r*0.74+10;
    if(sdx*sdx+sdy*sdy<hit*hit){
      die();
      return;
    }
  }

  for(var ci=0;ci<data.coins.length;ci++){
    var c=data.coins[ci];
    if(c.taken)continue;
    var cdx=portalCx-c.x,cdy=p.y+PH/2-c.y;
    if(cdx*cdx+cdy*cdy<27*27){
      c.taken=true;
      game.coinsGot[c.index]=true;
      coinSound();
      burst(c.x,c.y,th.coin,10,120,'sq');
      shockwave(c.x,c.y,th.coin);
      popup(c.x,c.y-14,'COIN',th.coin);
    }
  }

  updateCheckpoint(dt);

  var pct=(p.x-START_X)/(data.finishX-START_X)*100;
  if(pct>game.pct)pctSet(pct);

  if(p.x+PW/2>=data.finishX){
    completeLevel();
    return;
  }

  game.trailTimer-=dt;
  if(game.trailTimer<=0&&(p.onGround||mode==='ship'||mode==='ufo'||mode==='wave')){
    game.trailTimer=mode==='wave'?0.025:0.045;
    if(mode==='ship'&&game.held)spawnShipFlame();
    else if(mode==='wave')spawnWaveSpark();
    else spawnTrail();
  }
}

function updateDead(dt){
  game.time+=dt;
  game.deathTimer+=dt;
  if(game.flash>0)game.flash=Math.max(0,game.flash-dt*2.6);
  if(game.shake>0)game.shake=Math.max(0,game.shake-dt*2.3);
  if(game.deathTimer>=0.85)retryRun();
}
function updateComplete(dt){
  game.time+=dt;
  game.finishT+=dt;
  if(game.flash>0)game.flash=Math.max(0,game.flash-dt*2.6);
  if(game.shake>0)game.shake=Math.max(0,game.shake-dt*2.3);
  if(game.fireworks>0){
    game.fireworks-=dt;
    game.fwTimer-=dt;
    if(game.fwTimer<=0){
      game.fwTimer=0.28;
      var fx=game.p.x+60+Math.random()*220;
      var fy=90+Math.random()*230;
      var colors=[game.theme.accent,game.theme.accent2,game.theme.coin,game.theme.player];
      burst(fx,fy,colors[Math.floor(Math.random()*colors.length)],16,190,'sq');
      shockwave(fx,fy,colors[Math.floor(Math.random()*colors.length)]);
    }
  }
}

function tick(dt){
  if(game.mode==='playing')updatePlaying(dt);
  else if(game.mode==='dead')updateDead(dt);
  else if(game.mode==='complete')updateComplete(dt);
  updateParticles(dt);
}

function skyFor(themeIdx){
  if(bgCache[themeIdx])return bgCache[themeIdx];
  var th=THEMES[themeIdx%THEMES.length];
  var g=ctx.createLinearGradient(0,0,0,GROUND);
  g.addColorStop(0,th.sky[0]);
  g.addColorStop(0.55,th.sky[1]);
  g.addColorStop(1,th.sky[2]);
  bgCache[themeIdx]=g;
  return g;
}
function moonFor(themeIdx,moonX,moonY){
  if(moonCache[themeIdx])return moonCache[themeIdx];
  var th=THEMES[themeIdx%THEMES.length];
  var mg=ctx.createRadialGradient(moonX,moonY,4,moonX,moonY,62);
  mg.addColorStop(0,'rgba(255,255,255,0.30)');
  mg.addColorStop(0.35,th.moon);
  mg.addColorStop(0.36,'rgba(255,255,255,0.10)');
  mg.addColorStop(1,'rgba(255,255,255,0)');
  moonCache[themeIdx]=mg;
  return mg;
}
function getStars(){
  if(starsCache)return starsCache;
  starsCache=[];
  for(var i=0;i<34;i++){
    starsCache.push({
      x:Math.random()*W*1.6,
      y:12+Math.random()*(GROUND-150),
      s:Math.random()<0.25?2:1,
      ph:Math.random()*Math.PI*2,
      sp:0.3+Math.random()*0.8
    });
  }
  return starsCache;
}
function getShapes(){
  if(shapesCache)return shapesCache;
  shapesCache=[];
  for(var i=0;i<7;i++){
    shapesCache.push({
      x:Math.random()*W*1.8,
      y:40+Math.random()*(GROUND-180),
      size:10+Math.random()*26,
      ph:Math.random()*Math.PI*2,
      kind:Math.random()<0.5?0:1,
      sp:0.2+Math.random()*0.5
    });
  }
  return shapesCache;
}
function drawRidge(offset,baseY,amp,period,color){
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.moveTo(0,GROUND+2);
  for(var x=0;x<=W;x+=8){
    var wx=x+offset;
    var y=baseY-Math.abs(Math.sin(wx/period*Math.PI))*amp-Math.sin(wx/(period*0.47)*Math.PI)*amp*0.18;
    ctx.lineTo(x,y);
  }
  ctx.lineTo(W,GROUND+2);
  ctx.closePath();
  ctx.fill();
}
function drawBackground(cam,t,theme){
  var th=theme;
  var skyIdx=game.mode==='menu'?LEVELS[state.sel].theme:game.level.theme;
  ctx.fillStyle=skyFor(skyIdx);
  ctx.fillRect(0,0,W,GROUND+2);

  var bpm=game.mode==='menu'?LEVELS[state.sel].bpm:(game.level?game.level.bpm:128);
  var pulse=0.5+0.5*Math.sin(t*Math.PI*2*bpm/60);
  var moonX=W-70,moonY=80;
  var mg=moonFor(skyIdx%THEMES.length,moonX,moonY);
  ctx.globalAlpha=0.32+pulse*0.12;
  ctx.fillStyle=mg;
  ctx.fillRect(moonX-70,moonY-70,140,140);
  ctx.globalAlpha=1;
  ctx.fillStyle=th.moon;
  ctx.beginPath();
  ctx.arc(moonX,moonY,19+pulse*1.4,0,Math.PI*2);
  ctx.fill();

  var stars=getStars();
  for(var i=0;i<stars.length;i++){
    var s=stars[i];
    var sx=s.x-cam*0.06;
    sx=sx% (W*1.6);
    if(sx<0)sx+=W*1.6;
    if(sx>W+4)continue;
    var tw=0.35+0.5*Math.abs(Math.sin(t*s.sp+s.ph));
    ctx.globalAlpha=tw;
    ctx.fillStyle=th.star;
    ctx.fillRect(sx,s.y,s.s,s.s);
  }
  ctx.globalAlpha=1;

  var shapes=getShapes();
  for(var q=0;q<shapes.length;q++){
    var sh=shapes[q];
    var qx=sh.x-cam*0.18;
    qx=qx%(W*1.8);
    if(qx<0)qx+=W*1.8;
    if(qx>W+40)continue;
    var qy=sh.y+Math.sin(t*sh.sp+sh.ph)*9;
    ctx.globalAlpha=0.13;
    ctx.strokeStyle=th.accent;
    ctx.lineWidth=1.5;
    ctx.beginPath();
    if(sh.kind===0){
      ctx.moveTo(qx,qy-sh.size/2);
      ctx.lineTo(qx+sh.size/2,qy+sh.size/2);
      ctx.lineTo(qx-sh.size/2,qy+sh.size/2);
    }else{
      ctx.rect(qx-sh.size/2,qy-sh.size/2,sh.size,sh.size);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.globalAlpha=1;

  drawRidge(cam*0.14,GROUND-118,92,230,th.far);
  drawRidge(cam*0.32,GROUND-54,56,150,th.near);

  ctx.strokeStyle=th.accent;
  ctx.globalAlpha=0.09;
  ctx.lineWidth=2;
  for(var l=0;l<5;l++){
    var lx=((l*133-cam*1.25)%900+900)%900-100;
    ctx.beginPath();
    ctx.moveTo(lx,GROUND-10-l*6);
    ctx.lineTo(lx+42,GROUND-28-l*6);
    ctx.stroke();
  }
  ctx.globalAlpha=1;

  ctx.fillStyle=th.ground;
  ctx.fillRect(0,GROUND,W,H-GROUND);
  ctx.fillStyle=th.groundEdge;
  ctx.globalAlpha=0.55+pulse*0.3;
  ctx.fillRect(0,GROUND,W,2);
  ctx.globalAlpha=0.22;
  ctx.fillRect(0,GROUND+4,W,1);
  ctx.globalAlpha=0.12;
  ctx.strokeStyle=th.accent;
  ctx.lineWidth=1;
  var start=Math.floor(cam/TILE)*TILE;
  for(var gx=start;gx<cam+W+TILE;gx+=TILE){
    var x=gx-cam;
    ctx.beginPath();
    ctx.moveTo(x,GROUND+6);
    ctx.lineTo(x-14,H);
    ctx.stroke();
  }
  ctx.strokeStyle=th.accent2;
  for(var gy=GROUND+24;gy<H;gy+=24){
    ctx.beginPath();
    ctx.moveTo(0,gy);
    ctx.lineTo(W,gy);
    ctx.stroke();
  }
  ctx.globalAlpha=0.2+pulse*0.1;
  ctx.strokeStyle=th.accent;
  ctx.lineWidth=2;
  var step=TILE*2;
  var cs=Math.floor(cam/step)*step;
  for(var nx=cs;nx<cam+W+step;nx+=step){
    var vx=nx-cam;
    ctx.beginPath();
    ctx.moveTo(vx-8,GROUND+14);
    ctx.lineTo(vx,GROUND+22);
    ctx.lineTo(vx+8,GROUND+14);
    ctx.stroke();
  }
  ctx.globalAlpha=1;
}
function drawSpikes(cam,th){
  var data=game.data;
  if(!data)return;
  for(var i=0;i<data.spikes.length;i++){
    var s=data.spikes[i];
    var x=s.x-cam;
    if(x<-40||x>W+40)continue;
    ctx.globalAlpha=0.18;
    ctx.fillStyle=th.spike;
    ctx.beginPath();
    ctx.moveTo(x-4,GROUND+1);
    ctx.lineTo(x+15,GROUND-33);
    ctx.lineTo(x+34,GROUND+1);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha=1;
    ctx.fillStyle=th.spike;
    ctx.beginPath();
    ctx.moveTo(x,GROUND+1);
    ctx.lineTo(x+15,GROUND-27);
    ctx.lineTo(x+30,GROUND+1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle=th.spikeDark;
    ctx.beginPath();
    ctx.moveTo(x+15,GROUND-27);
    ctx.lineTo(x+30,GROUND+1);
    ctx.lineTo(x+19,GROUND+1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle=th.accent;
    ctx.globalAlpha=0.55;
    ctx.lineWidth=1;
    ctx.beginPath();
    ctx.moveTo(x+1.5,GROUND);
    ctx.lineTo(x+15,GROUND-25);
    ctx.stroke();
    ctx.globalAlpha=1;
  }
}
function drawBlocks(cam,th){
  var data=game.data;
  if(!data)return;
  for(var i=0;i<data.blocks.length;i++){
    var b=data.blocks[i];
    var x=b.x-cam;
    if(x<-b.w-20||x>W+20)continue;
    var y=b.y;
    ctx.fillStyle=th.block;
    ctx.fillRect(x,y,b.w,b.h);
    ctx.strokeStyle=th.blockEdge;
    ctx.lineWidth=2;
    ctx.strokeRect(x+1,y+1,b.w-2,b.h-2);
    ctx.fillStyle=th.blockEdge;
    ctx.globalAlpha=0.9;
    ctx.fillRect(x+2,y+2,b.w-4,3);
    ctx.globalAlpha=0.18;
    ctx.fillStyle=th.accent;
    for(var vy=y+12;vy<y+b.h-8;vy+=18){
      for(var vx=x+8;vx<x+b.w-4;vx+=18){
        ctx.fillRect(vx,vy,6,3);
      }
    }
    ctx.globalAlpha=1;
  }
}
function drawSaws(cam,t,th){
  var data=game.data;
  if(!data)return;
  for(var i=0;i<data.saws.length;i++){
    var s=data.saws[i];
    var x=s.x-cam;
    if(x<-70||x>W+70)continue;
    var rot=t*4.2*s.spin+i;
    ctx.save();
    ctx.translate(x,s.y);
    ctx.rotate(rot);
    ctx.fillStyle=th.saw;
    ctx.globalAlpha=0.18;
    ctx.beginPath();
    ctx.arc(0,0,s.r+7,0,Math.PI*2);
    ctx.fill();
    ctx.globalAlpha=1;
    ctx.beginPath();
    for(var k=0;k<10;k++){
      var a=k*Math.PI/5;
      var a2=a+Math.PI/10;
      ctx.lineTo(Math.cos(a)*s.r,Math.sin(a)*s.r);
      ctx.lineTo(Math.cos(a2)*s.r*0.72,Math.sin(a2)*s.r*0.72);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle=th.sawCore;
    ctx.beginPath();
    ctx.arc(0,0,s.r*0.58,0,Math.PI*2);
    ctx.fill();
    ctx.strokeStyle=th.accent;
    ctx.lineWidth=2;
    ctx.globalAlpha=0.6;
    ctx.beginPath();
    ctx.arc(0,0,s.r*0.4,0,Math.PI*2);
    ctx.stroke();
    ctx.globalAlpha=1;
    ctx.fillStyle=th.saw;
    ctx.beginPath();
    ctx.arc(0,0,3.2,0,Math.PI*2);
    ctx.fill();
    ctx.restore();
  }
}
function drawPads(cam,t,th){
  var data=game.data;
  if(!data)return;
  var pulse=0.55+0.45*Math.sin(t*5);
  for(var i=0;i<data.pads.length;i++){
    var p=data.pads[i];
    var x=p.x-cam;
    if(x<-40||x>W+40)continue;
    ctx.globalAlpha=0.18+pulse*0.12;
    ctx.fillStyle=th.coin;
    ctx.fillRect(x-4,p.y-9,p.w+8,18);
    ctx.globalAlpha=1;
    ctx.fillStyle=th.coin;
    ctx.beginPath();
    ctx.moveTo(x+2,GROUND);
    ctx.lineTo(x+p.w-2,GROUND);
    ctx.lineTo(x+p.w-5,p.y+4);
    ctx.lineTo(x+5,p.y+4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle='#fff8d0';
    ctx.globalAlpha=0.6;
    ctx.fillRect(x+7,p.y+2,p.w-14,2);
    ctx.globalAlpha=1;
  }
}
function drawOrbs(cam,t,th){
  var data=game.data;
  if(!data)return;
  for(var i=0;i<data.orbs.length;i++){
    var o=data.orbs[i];
    var x=o.x-cam;
    if(x<-30||x>W+30)continue;
    var pulse=1+Math.sin(t*4+i)*0.08;
    ctx.globalAlpha=o.used?0.22:0.9;
    ctx.strokeStyle=th.coin;
    ctx.lineWidth=3;
    ctx.beginPath();
    ctx.arc(x,o.y,11*pulse,0,Math.PI*2);
    ctx.stroke();
    ctx.globalAlpha=o.used?0.1:0.22;
    ctx.beginPath();
    ctx.arc(x,o.y,18*pulse,0,Math.PI*2);
    ctx.stroke();
    ctx.globalAlpha=o.used?0.3:1;
    ctx.fillStyle='#fff6c8';
    ctx.beginPath();
    ctx.arc(x,o.y,3,0,Math.PI*2);
    ctx.fill();
    ctx.globalAlpha=1;
  }
}
function drawCoins(cam,t,th){
  var data=game.data;
  if(!data)return;
  for(var i=0;i<data.coins.length;i++){
    var c=data.coins[i];
    var x=c.x-cam;
    if(x<-30||x>W+30)continue;
    var dim=c.taken&&c.owned;
    var pulse=1+Math.sin(t*4+c.index)*0.1;
    ctx.globalAlpha=dim?0.22:0.8;
    ctx.strokeStyle=th.coin;
    ctx.lineWidth=2;
    ctx.beginPath();
    ctx.arc(x,c.y,15*pulse,0,Math.PI*2);
    ctx.stroke();
    ctx.globalAlpha=dim?0.35:1;
    ctx.save();
    ctx.translate(x,c.y);
    ctx.rotate(t*2.2+c.index);
    ctx.fillStyle=th.coin;
    ctx.beginPath();
    ctx.moveTo(0,-9);
    ctx.lineTo(7,0);
    ctx.lineTo(0,9);
    ctx.lineTo(-7,0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle='#fff7cf';
    ctx.globalAlpha=dim?0.2:0.75;
    ctx.beginPath();
    ctx.moveTo(0,-5);
    ctx.lineTo(3.5,0);
    ctx.lineTo(0,5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha=1;
  }
}
function drawFinish(cam,t,th){
  var data=game.data;
  if(!data)return;
  var x=data.finishX-cam;
  if(x<-100||x>W+100)return;
  var pulse=0.6+0.4*Math.sin(t*5);
  ctx.globalAlpha=0.15;
  ctx.fillStyle=th.accent2;
  ctx.fillRect(x-34,GROUND-176,68,176);
  ctx.globalAlpha=1;
  ctx.strokeStyle=th.accent2;
  ctx.lineWidth=3;
  for(var i=0;i<3;i++){
    ctx.globalAlpha=0.3+pulse*0.3-i*0.07;
    ctx.beginPath();
    ctx.arc(x,GROUND-88,28+i*12+pulse*4,0,Math.PI*2);
    ctx.stroke();
  }
  ctx.globalAlpha=1;
  ctx.fillStyle=th.block;
  ctx.fillRect(x-30,GROUND-184,8,184);
  ctx.fillRect(x+22,GROUND-184,8,184);
  ctx.strokeStyle=th.accent;
  ctx.lineWidth=2;
  ctx.strokeRect(x-30,GROUND-184,8,184);
  ctx.strokeRect(x+22,GROUND-184,8,184);
  ctx.fillStyle=th.accent2;
  ctx.globalAlpha=0.7+pulse*0.3;
  ctx.fillRect(x-22,GROUND-180,44,5);
  ctx.globalAlpha=1;
  ctx.fillStyle=th.accent;
  ctx.font='bold 10px sans-serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText('FINISH',x,GROUND-196);
}
function drawCheckpoints(cam,th){
  if(!game.practice)return;
  for(var i=0;i<game.checkpoints.length;i++){
    var c=game.checkpoints[i];
    var x=c.x-cam;
    if(x<-20||x>W+20)continue;
    ctx.strokeStyle=th.accent;
    ctx.lineWidth=2;
    ctx.beginPath();
    ctx.moveTo(x,GROUND);
    ctx.lineTo(x,GROUND-42);
    ctx.stroke();
    ctx.fillStyle=th.accent;
    ctx.beginPath();
    ctx.moveTo(x,GROUND-42);
    ctx.lineTo(x+17,GROUND-35);
    ctx.lineTo(x,GROUND-28);
    ctx.closePath();
    ctx.fill();
  }
}
function drawParticles(cam){
  for(var i=0;i<game.particles.length;i++){
    var p=game.particles[i];
    var a=Math.max(0,p.life/p.max);
    ctx.globalAlpha=a;
    ctx.fillStyle=p.color;
    if(p.kind==='sq')ctx.fillRect(p.x-cam-p.size/2,p.y-p.size/2,p.size,p.size);
    else{
      ctx.beginPath();
      ctx.arc(p.x-cam,p.y,p.size/2,0,Math.PI*2);
      ctx.fill();
    }
  }
  for(var j=0;j<game.shockwaves.length;j++){
    var s=game.shockwaves[j];
    ctx.globalAlpha=Math.max(0,s.life/0.55)*0.7;
    ctx.strokeStyle=s.color;
    ctx.lineWidth=2.5;
    ctx.beginPath();
    ctx.arc(s.x-cam,s.y,s.r,0,Math.PI*2);
    ctx.stroke();
  }
  ctx.globalAlpha=1;
}
function drawCeiling(th){
  if(!(game.playerMode==='ball'||game.gdir<0))return;
  ctx.fillStyle='rgba(3,5,16,0.7)';
  ctx.fillRect(0,CEIL-5,W,5);
  ctx.globalAlpha=0.7;
  ctx.fillStyle=th.groundEdge;
  ctx.fillRect(0,CEIL-1,W,2);
  ctx.globalAlpha=0.22;
  ctx.strokeStyle=th.accent;
  ctx.lineWidth=1;
  for(var x=0;x<W;x+=18){
    ctx.beginPath();
    ctx.moveTo(x,CEIL);
    ctx.lineTo(x+9,CEIL+7);
    ctx.lineTo(x+18,CEIL);
    ctx.stroke();
  }
  ctx.globalAlpha=1;
}
function drawPortals(cam,t,th){
  var data=game.data;
  if(!data)return;
  for(var i=0;i<data.portals.length;i++){
    var pt=data.portals[i];
    var x=pt.x-cam;
    if(x<-50||x>W+50)continue;
    var col=portalColor(pt.kind,pt.value);
    var pulse=0.5+0.5*Math.sin(t*5.5+pt.pulse);
    var cy=GROUND/2+8;
    var hh=GROUND-CEIL-86;
    ctx.save();
    ctx.translate(x,cy);
    ctx.globalAlpha=pt.used?0.16:0.16+pulse*0.12;
    ctx.fillStyle=col;
    ctx.beginPath();
    ctx.ellipse(0,0,18+pulse*2,hh/2,0,0,Math.PI*2);
    ctx.fill();
    ctx.globalAlpha=pt.used?0.25:0.55+pulse*0.35;
    ctx.strokeStyle=col;
    ctx.lineWidth=2.5;
    ctx.beginPath();
    ctx.ellipse(0,0,17+pulse*2,hh/2,0,0,Math.PI*2);
    ctx.stroke();
    ctx.globalAlpha=1;
    ctx.fillStyle='rgba(6,4,20,0.8)';
    ctx.beginPath();
    ctx.ellipse(0,0,10,hh/2-9,0,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle=col;
    ctx.font='bold 12px sans-serif';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    var label=pt.kind==='mode'?(pt.value==='cube'?'C':pt.value.charAt(0).toUpperCase()):pt.kind==='gravity'?(pt.value<0?'^':'v'):(pt.value>1?'>>':'>');
    ctx.fillText(label,0,0);
    ctx.globalAlpha=0.4+pulse*0.4;
    ctx.lineWidth=1.5;
    ctx.beginPath();
    ctx.arc(0,-hh/2+4,4+pulse*2,0,Math.PI*2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0,hh/2-4,4+pulse*2,0,Math.PI*2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha=1;
}
function drawWaveTrail(cam){
  if(!game.waveTrail.length)return;
  ctx.lineCap='round';
  for(var i=1;i<game.waveTrail.length;i++){
    var a=game.waveTrail[i-1],b=game.waveTrail[i];
    var al=Math.max(0,b.life/b.max);
    ctx.globalAlpha=al*0.7;
    ctx.strokeStyle=game.theme.accent2;
    ctx.lineWidth=1.5+al*2;
    ctx.beginPath();
    ctx.moveTo(a.x-cam,a.y);
    ctx.lineTo(b.x-cam,b.y);
    ctx.stroke();
  }
  ctx.globalAlpha=1;
}
function playerShapePath(kind){
  var s=PW/2;
  ctx.beginPath();
  if(kind===1){
    ctx.arc(0,0,s-1,0,Math.PI*2);
  }else if(kind===2){
    ctx.moveTo(0,-s+1);
    ctx.lineTo(s-1,s-3);
    ctx.lineTo(-s+1,s-3);
    ctx.closePath();
  }else if(kind===3){
    ctx.moveTo(0,-s+1);
    ctx.lineTo(s-2,0);
    ctx.lineTo(0,s-1);
    ctx.lineTo(-s+2,0);
    ctx.closePath();
  }else if(kind===4){
    var rr=s-1;
    for(var i=0;i<10;i++){
      var a=-Math.PI/2+i*Math.PI/5;
      var rad=i%2===0?rr:rr*0.45;
      var px=Math.cos(a)*rad,py=Math.sin(a)*rad;
      if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }
    ctx.closePath();
  }else if(kind===5){
    for(var j=0;j<6;j++){
      var h=-Math.PI/2+j*Math.PI/3;
      var hx=Math.cos(h)*(s-1),hy=Math.sin(h)*(s-1);
      if(j===0)ctx.moveTo(hx,hy);else ctx.lineTo(hx,hy);
    }
    ctx.closePath();
  }else if(kind===6){
    var w=s*0.36;
    ctx.moveTo(-w,-s+1);ctx.lineTo(w,-s+1);ctx.lineTo(w,-w);
    ctx.lineTo(s-1,-w);ctx.lineTo(s-1,w);ctx.lineTo(w,w);
    ctx.lineTo(w,s-1);ctx.lineTo(-w,s-1);ctx.lineTo(-w,w);
    ctx.lineTo(-s+1,w);ctx.lineTo(-s+1,-w);ctx.lineTo(-w,-w);
    ctx.closePath();
  }else if(kind===7){
    ctx.moveTo(0,s-2);
    ctx.bezierCurveTo(-s*1.05,s*0.15,-s*0.72,-s*0.95,-s*0.2,-s*0.55);
    ctx.bezierCurveTo(0,-s*0.4,s*0.2,-s*0.4,s*0.2,-s*0.55);
    ctx.bezierCurveTo(s*0.72,-s*0.95,s*1.05,s*0.15,0,s-2);
    ctx.closePath();
  }else{
    rrectPath(-s,-s,PW,PH,6);
  }
}
function drawPlayer(cam,t,th){
  var p=game.p;
  var x=p.x-cam+PW/2;
  var y=p.y+PH/2;
  var hgt=(GROUND-PH)-p.y;
  var sh=clamp(1-hgt/260,0.25,1);
  ctx.globalAlpha=0.25*sh;
  ctx.fillStyle='#000';
  ctx.beginPath();
  ctx.ellipse(x,GROUND+2,15*sh,4*sh,0,0,Math.PI*2);
  ctx.fill();
  ctx.globalAlpha=1;

  ctx.save();
  ctx.translate(x,y);
  if(game.playerMode==='ball'){
    ctx.rotate(p.rot);
    ctx.globalAlpha=0.2;
    ctx.fillStyle=th.player;
    ctx.beginPath();ctx.arc(0,0,PW/2+3,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=1;
    ctx.beginPath();ctx.arc(0,0,PW/2-1,0,Math.PI*2);
    ctx.fillStyle=th.player;ctx.fill();
    ctx.strokeStyle=th.playerEdge;ctx.lineWidth=3;ctx.stroke();
    ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);
    ctx.strokeStyle=th.playerEdge;ctx.globalAlpha=0.6;ctx.lineWidth=2;ctx.stroke();
    ctx.globalAlpha=1;
    ctx.fillStyle='#fff';
    ctx.beginPath();ctx.arc(-5,-4,2.3,0,Math.PI*2);ctx.arc(5,-4,2.3,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=th.playerEye;
    ctx.beginPath();ctx.arc(-4.5,-4,1,0,Math.PI*2);ctx.arc(5.5,-4,1,0,Math.PI*2);ctx.fill();
  }else if(game.playerMode==='ship'){
    ctx.rotate(p.rot);
    if(game.held){
      ctx.globalAlpha=0.8;
      ctx.fillStyle=th.coin;
      ctx.beginPath();ctx.moveTo(-14,2);ctx.lineTo(-28,7+Math.random()*4);ctx.lineTo(-14,11);ctx.closePath();ctx.fill();
      ctx.fillStyle=th.accent;
      ctx.beginPath();ctx.moveTo(-14,4);ctx.lineTo(-22,7+Math.random()*3);ctx.lineTo(-14,10);ctx.closePath();ctx.fill();
      ctx.globalAlpha=1;
    }
    ctx.globalAlpha=0.18;ctx.fillStyle=th.player;
    ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(-12,-13);ctx.lineTo(-16,0);ctx.lineTo(-12,13);ctx.closePath();ctx.fill();
    ctx.globalAlpha=1;
    ctx.fillStyle=th.player;
    ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(-12,-13);ctx.lineTo(-16,0);ctx.lineTo(-12,13);ctx.closePath();ctx.fill();
    ctx.strokeStyle=th.playerEdge;ctx.lineWidth=2.5;ctx.stroke();
    ctx.fillStyle=th.playerEye;
    ctx.beginPath();ctx.arc(4,-2,4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';
    ctx.beginPath();ctx.arc(4,-2,1.6,0,Math.PI*2);ctx.fill();
  }else if(game.playerMode==='ufo'){
    ctx.translate(0,Math.sin(t*7)*1.5);
    ctx.globalAlpha=0.12+0.1*Math.abs(Math.sin(t*6));
    ctx.fillStyle=th.accent;
    ctx.beginPath();ctx.ellipse(0,5,21,10,0,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=1;
    ctx.fillStyle=th.player;
    ctx.beginPath();ctx.ellipse(0,4,18,8,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=th.playerEdge;ctx.lineWidth=2.5;ctx.stroke();
    ctx.beginPath();ctx.arc(0,-3,11,Math.PI,0);ctx.closePath();
    ctx.fillStyle=th.player;ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff';
    ctx.beginPath();ctx.arc(-5,-3,3,0,Math.PI*2);ctx.arc(5,-3,3,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=th.playerEye;
    ctx.beginPath();ctx.arc(-4.5,-3,1.2,0,Math.PI*2);ctx.arc(5.5,-3,1.2,0,Math.PI*2);ctx.fill();
  }else if(game.playerMode==='wave'){
    ctx.rotate(p.rot);
    ctx.globalAlpha=0.22;ctx.fillStyle=th.accent2;
    ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(0,-19);ctx.lineTo(-18,0);ctx.lineTo(0,19);ctx.closePath();ctx.fill();
    ctx.globalAlpha=1;
    ctx.fillStyle=th.player;
    ctx.beginPath();ctx.moveTo(15,0);ctx.lineTo(0,-15);ctx.lineTo(-15,0);ctx.lineTo(0,15);ctx.closePath();ctx.fill();
    ctx.strokeStyle=th.playerEdge;ctx.lineWidth=2.5;ctx.stroke();
    ctx.fillStyle='#fff';
    ctx.beginPath();ctx.arc(0,0,4,0,Math.PI*2);ctx.fill();
  }else{
    ctx.rotate(p.rot);
    ctx.globalAlpha=0.2;
    ctx.fillStyle=th.player;
    playerShapePath(state.icon);
    ctx.fill();
    ctx.globalAlpha=1;
    playerShapePath(state.icon);
    ctx.fillStyle=th.player;
    ctx.fill();
    ctx.strokeStyle=th.playerEdge;
    ctx.lineWidth=3;
    ctx.stroke();
    ctx.fillStyle='#ffffff';
    ctx.fillRect(-8,-7,5,7);
    ctx.fillRect(3,-7,5,7);
    ctx.fillStyle=th.playerEye;
    ctx.fillRect(-5,-4,2,3);
    ctx.fillRect(6,-4,2,3);
    ctx.strokeStyle=th.playerEye;
    ctx.lineWidth=1.6;
    ctx.beginPath();
    ctx.moveTo(-5,7);
    ctx.lineTo(5,7);
    ctx.stroke();
  }
  ctx.restore();
}
function drawPopups(cam){
  ctx.font='bold 9px sans-serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  for(var i=0;i<game.popups.length;i++){
    var p=game.popups[i];
    ctx.globalAlpha=Math.max(0,p.life/p.max);
    ctx.fillStyle=p.color;
    ctx.fillText(p.text,p.x-cam,p.y);
  }
  ctx.globalAlpha=1;
}
function drawHud(){
  var pct=game.pct;
  var accent=game.practice?'#4ade80':game.theme.accent;
  ctx.fillStyle='rgba(4,6,18,0.45)';
  ctx.fillRect(0,0,W,30);
  ctx.fillStyle='rgba(255,255,255,0.10)';
  ctx.fillRect(0,0,W,5);
  ctx.fillStyle=accent;
  ctx.fillRect(0,0,W*clamp(pct/100,0,1),5);
  ctx.fillStyle='rgba(255,255,255,0.55)';
  ctx.fillRect(W*clamp(pct/100,0,1)-1,0,2,5);
  ctx.strokeStyle='rgba(255,255,255,0.09)';
  ctx.lineWidth=1;
  for(var i=1;i<4;i++){
    ctx.beginPath();
    ctx.moveTo(W*i/4,0);
    ctx.lineTo(W*i/4,5);
    ctx.stroke();
  }
  ctx.font='bold 10px sans-serif';
  ctx.textBaseline='middle';
  ctx.textAlign='left';
  ctx.fillStyle='rgba(226,236,255,0.8)';
  ctx.fillText('ATT '+game.attempt,8,18);
  var mlabel=(game.practice?'PRACTICE · ':'')+game.playerMode.toUpperCase()+(game.speedMul!==1?' ×'+game.speedMul.toFixed(2).replace(/0+$/,''):'')+(game.gdir<0?' ↑':'');
  ctx.fillStyle=game.practice?'#4ade80':portalColor('mode',game.playerMode);
  ctx.font='bold 7px sans-serif';
  ctx.fillText(mlabel,8,27);
  ctx.textAlign='center';
  ctx.fillStyle='#ffffff';
  ctx.font='bold 12px sans-serif';
  ctx.fillText(pct+'%',W/2,17);
  ctx.textAlign='right';
  for(var c=0;c<3;c++){
    var cx=W-12-c*17,cy=17;
    var got=game.coinsGot[c];
    var own=game.data&&game.data.coins[c]&&game.data.coins[c].owned;
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(game.time*2+c);
    ctx.fillStyle=got||own?game.theme.coin:'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(0,-6);
    ctx.lineTo(4.5,0);
    ctx.lineTo(0,6);
    ctx.lineTo(-4.5,0);
    ctx.closePath();
    ctx.fill();
    if(!got&&!own){
      ctx.strokeStyle='rgba(255,255,255,0.22)';
      ctx.lineWidth=1;
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.textAlign='left';
}
function drawVignette(){
  if(!vignetteCache){
    vignetteCache=ctx.createRadialGradient(W/2,H/2,W*0.32,W/2,H/2,W*0.75);
    vignetteCache.addColorStop(0,'rgba(0,0,0,0)');
    vignetteCache.addColorStop(1,'rgba(0,0,0,0.42)');
  }
  ctx.fillStyle=vignetteCache;
  ctx.fillRect(0,0,W,H);
}
function drawMenuScene(t){
  var theme=THEMES[LEVELS[state.sel].theme%THEMES.length];
  var cam=t*72;
  drawBackground(cam,t,theme);
  var step=TILE*2;
  for(var i=0;i<3;i++){
    var sx=((i*150-cam*0.6)%600+600)%600-60;
    ctx.globalAlpha=0.7;
    ctx.fillStyle=theme.spike;
    ctx.beginPath();
    ctx.moveTo(sx,GROUND+1);
    ctx.lineTo(sx+15,GROUND-27);
    ctx.lineTo(sx+30,GROUND+1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle=theme.spikeDark;
    ctx.beginPath();
    ctx.moveTo(sx+15,GROUND-27);
    ctx.lineTo(sx+30,GROUND+1);
    ctx.lineTo(sx+19,GROUND+1);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha=1;
  }
  var bob=Math.abs(Math.sin(t*1.9));
  var px=W/2-PW/2;
  var py=GROUND-PH-bob*100;
  var rot=(bob>0.06?Math.sin(t*1.9)*1.9:0);
  var p=game.p;
  var oldMode=game.playerMode;
  game.p={x:px,y:py,vy:0,onGround:bob<0.03,rot:rot};
  game.playerMode='cube';
  drawPlayer(0,t,theme);
  game.playerMode=oldMode;
  game.p=p;
  if(Math.random()<0.08){
    addParticle({
      x:px+Math.random()*PW,y:GROUND-4,
      vx:-30-Math.random()*50,vy:-20-Math.random()*30,
      life:0.4,max:0.4,color:theme.accent,size:1.5,kind:'sq'
    });
  }
  updateParticles(1/60);
  drawParticles(0);
  drawVignette();
}
function render(t){
  if(game.mode==='menu'){drawMenuScene(t);return;}
  var data=game.data;
  if(!data)return;
  var p=game.p;
  var cam=clamp(p.x-PLAYER_X,0,Math.max(0,data.lengthPx-W));
  var shakeX=0,shakeY=0;
  if(game.shake>0.01){
    shakeX=(Math.random()-0.5)*game.shake*11;
    shakeY=(Math.random()-0.5)*game.shake*11;
  }
  ctx.save();
  if(shakeX||shakeY)ctx.translate(shakeX,shakeY);
  drawBackground(cam,t,game.theme);
  drawCeiling(game.theme);
  drawFinish(cam,t,game.theme);
  drawCheckpoints(cam,game.theme);
  drawBlocks(cam,game.theme);
  drawSpikes(cam,game.theme);
  drawPads(cam,t,game.theme);
  drawOrbs(cam,t,game.theme);
  drawSaws(cam,t,game.theme);
  drawCoins(cam,t,game.theme);
  drawPortals(cam,t,game.theme);
  drawWaveTrail(cam);
  drawParticles(cam);
  if(game.mode==='playing'||game.mode==='paused'||game.mode==='complete')drawPlayer(cam,t,game.theme);
  drawPopups(cam);
  ctx.restore();
  if(game.mode==='playing'||game.mode==='dead'||game.mode==='paused'||game.mode==='complete')drawHud();
  if(game.flash>0){
    ctx.globalAlpha=clamp(game.flash*0.3,0,0.3);
    ctx.fillStyle=game.flashColor||'#ff3c5a';
    ctx.fillRect(0,0,W,H);
    ctx.globalAlpha=1;
  }
  drawVignette();
}

var lastFrame=0;
var acc=0;
function loop(now){
  if(!lastFrame)lastFrame=now;
  var dt=(now-lastFrame)/1000;
  lastFrame=now;
  if(!isFinite(dt)||dt<0)dt=0;
  if(dt>0.05)dt=0.05;
  if(game.mode==='menu'){
    menuTime+=dt;
    tick(0);
    render(menuTime);
  }else if(game.mode==='playing'||game.mode==='dead'||game.mode==='complete'){
    acc+=dt;
    var steps=0;
    while(acc>=PHYS_STEP&&steps<8){
      tick(PHYS_STEP);
      acc-=PHYS_STEP;
      steps++;
    }
    if(acc>PHYS_STEP*8)acc=0;
    render(now/1000);
  }else{
    tick(0);
    render(now/1000);
  }
  requestAnimationFrame(loop);
}

function activeOverlay(){
  var list=document.querySelectorAll('.overlay');
  for(var i=0;i<list.length;i++){
    if(!list[i].classList.contains('hidden'))return list[i];
  }
  return null;
}
function overlayVisible(){return !!activeOverlay();}
function show(id){
  var list=document.querySelectorAll('.overlay');
  for(var i=0;i<list.length;i++)list[i].classList.add('hidden');
  if(id){
    var el=$(id);
    if(el){
      el.classList.remove('hidden');
      var bs=el.querySelectorAll('button');
      for(var j=0;j<bs.length;j++){
        if(!bs[j].disabled&&!bs[j].classList.contains('hidden')){
          try{bs[j].focus();}catch(e){}
          break;
        }
      }
    }
  }
}
var toastTimer=null;
function toast(msg){
  var el=$('toast');
  if(!el)return;
  el.textContent=msg;
  el.classList.add('show');
  if(toastTimer)clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){el.classList.remove('show');toastTimer=null;},1900);
}
function menuFocusStep(dir){
  var ov=activeOverlay();
  if(!ov)return;
  var all=ov.querySelectorAll('button');
  var out=[];
  for(var i=0;i<all.length;i++){
    if(!all[i].disabled&&!all[i].classList.contains('hidden'))out.push(all[i]);
  }
  if(!out.length)return;
  var idx=-1;
  for(var j=0;j<out.length;j++)if(out[j]===document.activeElement){idx=j;break;}
  var next=idx<0?0:(idx+dir+out.length)%out.length;
  try{out[next].focus();}catch(e){}
  try{out[next].scrollIntoView(false);}catch(e){}
}
function menuActivate(){
  var ov=activeOverlay();
  if(!ov)return;
  var all=ov.querySelectorAll('button');
  var out=[];
  for(var i=0;i<all.length;i++){
    if(!all[i].disabled&&!all[i].classList.contains('hidden'))out.push(all[i]);
  }
  if(!out.length)return;
  var idx=-1;
  for(var j=0;j<out.length;j++)if(out[j]===document.activeElement){idx=j;break;}
  var target=idx<0?out[0]:out[idx];
  try{target.click();}catch(e){}
}
function isJumpKey(k,c){
  return k==='5'||k==='2'||k==='ArrowUp'||k===' '||k==='Enter'||k==='w'||k==='W'||
    c===53||c===50||c===38||c===32||c===13;
}
window.addEventListener('keydown',function(e){
  var k=e.key||'',c=e.keyCode||0;
  if(overlayVisible()){
    if(k==='ArrowDown'||k==='ArrowRight'||k==='8'||k==='6'||c===40||c===39||c===56||c===54){
      e.preventDefault();menuFocusStep(1);
    }else if(k==='ArrowUp'||k==='ArrowLeft'||k==='2'||k==='4'||c===38||c===37||c===50||c===52){
      e.preventDefault();menuFocusStep(-1);
    }else if(k==='Enter'||k===' '||k==='5'||k==='SoftLeft'||c===13||c===32||c===53){
      e.preventDefault();menuActivate();
    }
    return;
  }
  if(game.mode!=='playing')return;
  if(isJumpKey(k,c)){
    e.preventDefault();
    if(!e.repeat){
      game.held=true;
      requestJump();
    }
  }else if(k==='0'||k==='Escape'||k==='Backspace'||k==='p'||k==='P'||c===48||c===27||c===8){
    e.preventDefault();
    pauseGame();
  }else if(k==='r'||k==='R'||c===82){
    e.preventDefault();
    startLevel(game.levelIndex,game.practice);
  }else if(k==='m'||k==='M'){
    e.preventDefault();
    settings.sfx=!settings.sfx;
    applyAudioSettings();
    saveSettings();
    toast('Sound: '+(settings.sfx?'On':'Off'));
  }
});
window.addEventListener('keyup',function(e){
  var k=e.key||'',c=e.keyCode||0;
  if(isJumpKey(k,c))game.held=false;
});
document.addEventListener('visibilitychange',function(){
  if(document.hidden&&game.mode==='playing')pauseGame();
});

function bindHold(el,downFn,upFn){
  if(!el)return;
  el.addEventListener('touchstart',function(e){e.preventDefault();downFn();},{passive:false});
  el.addEventListener('touchend',function(e){e.preventDefault();upFn();},{passive:false});
  el.addEventListener('touchcancel',upFn);
  el.addEventListener('mousedown',function(e){e.preventDefault();downFn();});
  el.addEventListener('mouseup',upFn);
  el.addEventListener('mouseleave',upFn);
}
function bindTap(el,fn){
  if(!el)return;
  el.addEventListener('touchstart',function(e){e.preventDefault();fn();},{passive:false});
  el.addEventListener('mousedown',function(e){e.preventDefault();fn();});
}
bindHold(canvas,function(){
  if(game.mode==='playing'){
    game.held=true;
    requestJump();
  }
},function(){game.held=false;});

function updateMenu(){
  var sel=state.sel;
  var L=LEVELS[sel];
  if($('userinfo'))$('userinfo').textContent='Player: '+user;
  if($('mstars'))$('mstars').textContent=state.stars;
  if($('mdone'))$('mdone').textContent=state.done.length+'/'+LEVELS.length;
  if($('matt'))$('matt').textContent=state.attempts;
  if($('mpack'))$('mpack').textContent=(packClear(0,4)?1:0)+(packClear(5,9)?1:0)+'/2';
  if($('selname'))$('selname').textContent='Level '+(sel+1)+' · '+L.name;
  if($('selmeta')){
    var c=ownedCoins(sel).length;
    $('selmeta').textContent=L.diff+' · '+(L.tag||'CUBE')+' · Best '+bestOf(sel)+'% · Coins '+c+'/3'+(state.done.indexOf(sel)>=0?' · CLEARED':'');
  }
  if($('practiceBtn'))$('practiceBtn').textContent='Practice: '+(menuPractice?'On':'Off');
  if($('musicBtn'))$('musicBtn').textContent='Music: '+(settings.music?'On':'Off');
  if($('sfxBtn'))$('sfxBtn').textContent='Sound: '+(settings.sfx?'On':'Off');
  var play=$('playBtn');
  if(play)play.textContent=state.done.length>=LEVELS.length?'Play Again':'Play';
}
function renderLevels(){
  var list=$('llist');
  if(!list)return;
  list.innerHTML='';
  LEVELS.forEach(function(L,i){
    if(i===0||i===5){
      var ph=document.createElement('div');
      ph.className='packhead';
      ph.textContent=i===0?'PACK 1 · NEON BEGINNINGS':'PACK 2 · OVERDRIVE';
      list.appendChild(ph);
    }
    var un=unlocked(i);
    var done=state.done.indexOf(i)>=0;
    var arr=ownedCoins(i);
    var b=document.createElement('button');
    b.type='button';
    var dc=L.diff==='Easy'?'easy':L.diff==='Normal'?'normal':L.diff==='Hard'?'hard':L.diff==='Harder'?'harder':L.diff==='Demon'?'demon':'insane';
    b.className='lvl '+dc+(un?'':' locked')+(done?' done':'');
    b.disabled=!un;
    var num=document.createElement('span');
    num.className='num';
    num.textContent=String(i+1);
    var nm=document.createElement('span');
    nm.className='nm';
    nm.innerHTML='<b>'+L.name+'</b><i>'+L.diff+' · ★'+L.stars+(L.tag?' · '+L.tag:'')+'</i>';
    var bt=document.createElement('span');
    bt.className='bt';
    if(!un)bt.textContent='LOCKED';
    else bt.innerHTML=(done?'✓ ':'')+bestOf(i)+'%<br><em>'+arr.length+'/3 ◆</em>';
    b.appendChild(num);
    b.appendChild(nm);
    b.appendChild(bt);
    b.addEventListener('click',function(){
      if(!un)return;
      clickSound();
      state.sel=i;
      saveSoon();
      startLevel(i,menuPractice);
    });
    list.appendChild(b);
  });
  list.scrollTop=0;
  show('levels');
}
function setOver(title,line1,line2,showNext){
  if($('otitle'))$('otitle').textContent=title;
  if($('otext'))$('otext').textContent=line1;
  if($('ostats'))$('ostats').textContent=line2;
  if($('next'))$('next').classList.toggle('hidden',!showNext);
}

$('playBtn').addEventListener('click',function(){
  clickSound();
  startLevel(state.sel,menuPractice);
});
$('levelsBtn').addEventListener('click',function(){
  clickSound();
  renderLevels();
});
$('shopBtn').addEventListener('click',function(){
  clickSound();
  renderShop();
  show('shop');
});
$('awardsBtn').addEventListener('click',function(){
  clickSound();
  renderAwards();
  show('awards');
});
$('backShop').addEventListener('click',function(){
  clickSound();
  updateMenu();
  show('menu');
});
$('backAwards').addEventListener('click',function(){
  clickSound();
  updateMenu();
  show('menu');
});
$('back1').addEventListener('click',function(){
  clickSound();
  updateMenu();
  show('menu');
});
$('home').addEventListener('click',function(){
  clickSound();
  location.href='../../index.html';
});
$('practiceBtn').addEventListener('click',function(){
  clickSound();
  menuPractice=!menuPractice;
  updateMenu();
});
$('musicBtn').addEventListener('click',function(){
  initAudio();
  settings.music=!settings.music;
  saveSettings();
  applyAudioSettings();
  updateMenu();
  if(settings.music&&game.mode==='playing')startMusic();
  else if(!settings.music)stopMusic();
  clickSound();
});
$('sfxBtn').addEventListener('click',function(){
  initAudio();
  settings.sfx=!settings.sfx;
  saveSettings();
  applyAudioSettings();
  updateMenu();
  clickSound();
});
$('pauseBtn').addEventListener('click',function(){
  initAudio();
  pauseGame();
});
$('resume').addEventListener('click',function(){resumeGame();});
$('restart').addEventListener('click',function(){
  clickSound();
  startLevel(game.levelIndex,game.practice);
});
$('ppractice').addEventListener('click',function(){
  clickSound();
  var p=!game.practice;
  startLevel(game.levelIndex,p);
  toast('Practice: '+(p?'On':'Off'));
});
$('menuP').addEventListener('click',function(){
  clickSound();
  openMenu();
});
$('next').addEventListener('click',function(){
  clickSound();
  var n=game.levelIndex+1;
  if(n<LEVELS.length&&unlocked(n))startLevel(n,false);
});
$('replay').addEventListener('click',function(){
  clickSound();
  startLevel(game.levelIndex,game.practice);
});
$('menuO').addEventListener('click',function(){
  clickSound();
  openMenu();
});

state.sel=Math.max(0,Math.min(LEVELS.length-1,state.sel));
game.level=LEVELS[state.sel];
game.theme=THEMES[game.level.theme%THEMES.length];
updateMenu();
show('menu');
syncChrome();
requestAnimationFrame(loop);

if(window.__GD_TEST_HOOK__){
  window.__GD__={
    game:game,state:state,LEVELS:LEVELS,CHUNKS:CHUNKS,
    startLevel:startLevel,requestJump:requestJump,pauseGame:pauseGame,
    openMenu:openMenu,menuPractice:function(v){menuPractice=v;},
    tick:tick,render:render,setHeld:function(v){game.held=v;},
    buildLevelData:buildLevelData,bestOf:bestOf
  };
}
