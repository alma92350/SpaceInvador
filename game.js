// ─────────────────────────────────────────────
//  SPACE INVADERS  –  80s Tribute Edition
// ─────────────────────────────────────────────

// ── Audio Engine ──────────────────────────────
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
let muted = false;

function getAudio() {
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function beep(freq, type, duration, vol = 0.3, startOffset = 0) {
  if (muted) return;
  const ctx = getAudio();
  const t = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.start(t);
  osc.stop(t + duration + 0.01);
}

function shootSound() {
  if (muted) return;
  const ctx = getAudio();
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain); gain.connect(ctx.destination);
  osc.type = 'square';
  osc.frequency.setValueAtTime(880, t);
  osc.frequency.exponentialRampToValueAtTime(110, t + 0.12);
  gain.gain.setValueAtTime(0.2, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.start(t); osc.stop(t + 0.13);
}

function explosionSound(big = false) {
  if (muted) return;
  const ctx = getAudio();
  const t = ctx.currentTime;
  const bufLen = ctx.sampleRate * (big ? 0.6 : 0.3);
  const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(big ? 400 : 800, t);
  src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  gain.gain.setValueAtTime(big ? 0.6 : 0.35, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.6 : 0.3));
  src.start(t); src.stop(t + (big ? 0.7 : 0.35));
}

function enemyHitSound() {
  beep(200, 'sawtooth', 0.15, 0.25);
  beep(100, 'square', 0.1, 0.15, 0.05);
}

function ufoSound() {
  if (muted) return;
  const ctx = getAudio();
  const t = ctx.currentTime;
  for (let i = 0; i < 8; i++) {
    beep(220 + i * 55, 'sine', 0.08, 0.15, i * 0.09);
  }
}

function levelUpSound() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((f, i) => beep(f, 'square', 0.15, 0.3, i * 0.12));
}

function gameOverSound() {
  const notes = [440, 349, 293, 220, 174];
  notes.forEach((f, i) => beep(f, 'sawtooth', 0.25, 0.4, i * 0.22));
}

function playerDeadSound() {
  const ctx = getAudio();
  if (muted || !ctx) return;
  [660, 550, 440, 330].forEach((f, i) => beep(f, 'square', 0.18, 0.35, i * 0.1));
}

// ── March melody (enemy step rhythm) ──────────
let marchStep = 0;
const marchFreqs = [160, 130, 110, 90];
let marchTimer = 0;
let marchInterval = 900; // ms, decreases per level

function playMarch() {
  if (muted) return;
  beep(marchFreqs[marchStep % 4], 'square', 0.06, 0.2);
  marchStep++;
}

// ── Background melody (title / intermission) ──
const MELODY = [
  // Excerpt of a classic 80s-style arcade theme
  [659,0.15],[659,0.15],[0,0.05],[659,0.15],[0,0.05],[523,0.15],[659,0.15],[0,0.05],
  [784,0.2],[0,0.2],[392,0.2],[0,0.2],
  [523,0.15],[0,0.1],[392,0.15],[0,0.1],[330,0.2],[0,0.1],
  [440,0.15],[494,0.15],[466,0.1],[440,0.2],[0,0.1],
  [392,0.13],[659,0.13],[784,0.13],[880,0.15],[698,0.13],[784,0.1],
  [659,0.2],[523,0.13],[587,0.13],[494,0.2],[0,0.1]
];
let melodyPlaying = false;
let melodyTimeout = null;

function playMelody(index = 0) {
  if (muted || !melodyPlaying) return;
  const [freq, dur] = MELODY[index % MELODY.length];
  if (freq > 0) beep(freq, 'square', dur * 0.9, 0.18);
  melodyTimeout = setTimeout(() => playMelody((index + 1) % MELODY.length), dur * 1000 + 20);
}

function startMelody() {
  melodyPlaying = true;
  clearTimeout(melodyTimeout);
  playMelody(0);
}

function stopMelody() {
  melodyPlaying = false;
  clearTimeout(melodyTimeout);
}

// ── Mute button ────────────────────────────────
document.getElementById('mute-btn').addEventListener('click', () => {
  muted = !muted;
  document.getElementById('mute-btn').textContent = muted ? '♪ UNMUTE' : '♪ MUTE';
  if (!muted && gameState === 'title') startMelody();
  if (muted) stopMelody();
});

// ── Starfield ──────────────────────────────────
const sfCanvas = document.getElementById('starfield');
sfCanvas.width = window.innerWidth;
sfCanvas.height = window.innerHeight;
const sfCtx = sfCanvas.getContext('2d');
const STARS = Array.from({length: 200}, () => ({
  x: Math.random() * sfCanvas.width,
  y: Math.random() * sfCanvas.height,
  r: Math.random() * 1.5 + 0.3,
  sp: Math.random() * 0.4 + 0.1,
  bright: Math.random()
}));

function drawStarfield() {
  sfCtx.fillStyle = '#000';
  sfCtx.fillRect(0, 0, sfCanvas.width, sfCanvas.height);
  STARS.forEach(s => {
    s.y += s.sp;
    if (s.y > sfCanvas.height) { s.y = 0; s.x = Math.random() * sfCanvas.width; }
    const alpha = 0.4 + 0.6 * Math.abs(Math.sin(Date.now() * 0.001 + s.bright * 10));
    sfCtx.fillStyle = `rgba(255,255,255,${alpha})`;
    sfCtx.beginPath();
    sfCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    sfCtx.fill();
  });
  requestAnimationFrame(drawStarfield);
}
drawStarfield();

// ── Canvas & context ───────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;   // 800
const H = canvas.height;  // 560
const overlay = document.getElementById('overlay');

// ── Level config ───────────────────────────────
const LEVELS = [
  // {rows, cols, speedMult, bulletFreq, ufoFreq, enemyBullets, shields, alienColors}
  { rows:3, cols:8,  speedMult:1.0, bulletFreq:0.002, ufoFreq:0.0008, enemyBullets:1, shields:4, desc:"ROOKIE"      },
  { rows:3, cols:9,  speedMult:1.2, bulletFreq:0.003, ufoFreq:0.001,  enemyBullets:1, shields:4, desc:"CADET"       },
  { rows:4, cols:9,  speedMult:1.4, bulletFreq:0.004, ufoFreq:0.0012, enemyBullets:2, shields:3, desc:"SOLDIER"     },
  { rows:4, cols:10, speedMult:1.6, bulletFreq:0.005, ufoFreq:0.0015, enemyBullets:2, shields:3, desc:"SERGEANT"    },
  { rows:4, cols:10, speedMult:1.9, bulletFreq:0.006, ufoFreq:0.0018, enemyBullets:3, shields:2, desc:"LIEUTENANT"  },
  { rows:5, cols:10, speedMult:2.2, bulletFreq:0.007, ufoFreq:0.002,  enemyBullets:3, shields:2, desc:"CAPTAIN"     },
  { rows:5, cols:11, speedMult:2.5, bulletFreq:0.008, ufoFreq:0.0022, enemyBullets:4, shields:2, desc:"MAJOR"       },
  { rows:5, cols:11, speedMult:2.9, bulletFreq:0.010, ufoFreq:0.0025, enemyBullets:4, shields:1, desc:"COLONEL"     },
  { rows:5, cols:11, speedMult:3.3, bulletFreq:0.012, ufoFreq:0.003,  enemyBullets:5, shields:1, desc:"GENERAL"     },
  { rows:5, cols:11, speedMult:4.0, bulletFreq:0.015, ufoFreq:0.004,  enemyBullets:6, shields:0, desc:"COMMANDER"   },
  // Bonus levels 11+
  { rows:5, cols:11, speedMult:5.0, bulletFreq:0.018, ufoFreq:0.005,  enemyBullets:6, shields:0, desc:"OVERLORD"    },
  { rows:5, cols:11, speedMult:6.5, bulletFreq:0.022, ufoFreq:0.006,  enemyBullets:6, shields:0, desc:"GOD MODE"    },
];

// Alien pixel art (3 types × 2 frames)
const ALIEN_ART = {
  // type 0 – crab
  0: [
    [0,1,0,0,0,0,0,1,0,0,
     0,0,1,0,0,0,1,0,0,0,
     0,1,1,1,1,1,1,1,0,0,
     1,1,0,1,1,1,0,1,1,0,
     1,1,1,1,1,1,1,1,1,0,
     0,1,1,1,1,1,1,1,0,0,
     0,1,0,0,0,0,0,1,0,0,
     0,0,1,0,0,0,1,0,0,0],
    [0,1,0,0,0,0,0,1,0,0,
     1,0,1,0,0,0,1,0,1,0,
     1,1,1,1,1,1,1,1,1,0,
     1,0,1,1,1,1,1,0,1,0,
     1,1,1,1,1,1,1,1,1,0,
     0,0,1,0,0,0,1,0,0,0,
     0,1,0,1,0,1,0,1,0,0,
     1,0,0,0,0,0,0,0,1,0],
  ],
  // type 1 – squid
  1: [
    [0,0,0,1,1,1,1,0,0,0,
     0,1,1,1,1,1,1,1,1,0,
     1,1,1,1,1,1,1,1,1,1,
     1,1,0,1,1,1,1,0,1,1,
     1,1,1,1,1,1,1,1,1,1,
     0,0,1,0,0,0,0,1,0,0,
     0,1,0,1,0,0,1,0,1,0,
     1,0,1,0,0,0,0,1,0,1],
    [0,0,0,1,1,1,1,0,0,0,
     0,1,1,1,1,1,1,1,1,0,
     1,1,1,1,1,1,1,1,1,1,
     1,1,0,1,1,1,1,0,1,1,
     1,1,1,1,1,1,1,1,1,1,
     0,1,1,0,0,0,0,1,1,0,
     1,1,0,0,0,0,0,0,1,1,
     0,1,0,0,0,0,0,0,1,0],
  ],
  // type 2 – bug
  2: [
    [0,0,1,0,0,0,0,1,0,0,
     0,0,0,1,0,0,1,0,0,0,
     0,0,1,1,1,1,1,1,0,0,
     0,1,1,0,1,1,0,1,1,0,
     1,1,1,1,1,1,1,1,1,1,
     1,0,1,1,1,1,1,1,0,1,
     1,0,1,0,0,0,0,1,0,1,
     0,0,0,1,1,1,1,0,0,0],
    [0,0,1,0,0,0,0,1,0,0,
     1,0,0,1,0,0,1,0,0,1,
     1,0,1,1,1,1,1,1,0,1,
     1,1,1,0,1,1,0,1,1,1,
     0,1,1,1,1,1,1,1,1,0,
     0,0,1,1,1,1,1,1,0,0,
     0,1,0,0,0,0,0,0,1,0,
     0,0,1,0,0,0,0,1,0,0],
  ]
};

const PX = 3; // pixels per dot in alien art (10×8 grid × 3 = 30×24)
const AW = 10 * PX; // alien width  = 30
const AH = 8  * PX; // alien height = 24

// Alien color palettes per level
const LEVEL_COLORS = [
  ['#0f0','#0f0','#0f0'],
  ['#0ff','#0ff','#0ff'],
  ['#ff0','#f80','#f80'],
  ['#f0f','#f0f','#f0f'],
  ['#f00','#f00','#fa0'],
  ['#0ff','#f0f','#ff0'],
  ['#fa0','#0ff','#f0f'],
  ['#f00','#fa0','#0f0'],
  ['#fff','#0ff','#f0f'],
  ['#f00','#ff0','#0ff'],
  ['#f0f','#ff0','#0ff'],
  ['#fff','#fff','#fff'],
];

// ── Game state ─────────────────────────────────
let gameState = 'title'; // title | playing | paused | dead | levelup | gameover | victory
let score = 0;
// ── Version / persistence (browser localStorage) ──
// Bump VERSION here, in version.json, and in the ?v= on game.js in index.html on every release.
const VERSION = '1.1.0';
const SAVE_KEY = 'si_save_v1';     // tokens, upgrades, unlocked weapons, selected weapon
const SCORES_KEY = 'si_scores_v1'; // high-score board (top 10)

function loadSave() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) {}
  s.tokens = s.tokens | 0;
  s.up = s.up || {};
  if (!Array.isArray(s.weapons) || s.weapons.length !== 4) s.weapons = [true, false, false, false];
  s.weapons[0] = true;
  s.sel = s.sel | 0;
  return s;
}
let save = loadSave();
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
function upLvl(id) { return save.up[id] | 0; }

function loadScores() {
  try {
    const a = JSON.parse(localStorage.getItem(SCORES_KEY));
    if (Array.isArray(a)) return a.filter(s => s && typeof s.score === 'number').slice(0, 10);
  } catch (e) {}
  return [];
}
let scores = loadScores();
function addScore(name, sc, lvl) {
  const entry = { name, score: sc, level: lvl, date: Date.now() };
  scores.push(entry);
  scores.sort((a, b) => b.score - a.score);
  scores = scores.slice(0, 10);
  try { localStorage.setItem(SCORES_KEY, JSON.stringify(scores)); } catch (e) {}
  return entry;
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}

let hiScore = scores.length ? scores[0].score : parseInt(localStorage.getItem('si_hi') || '0');
let weaponIdx = save.weapons[save.sel] ? save.sel : 0;
let runTokens = 0, levelBonus = 0, shieldCharges = 0;
let mouseX = null, mouseActive = false, mouseFire = false;
const TOKEN_VALUE = [1, 2, 3];

function earn(n) { save.tokens += n; runTokens += n; persist(); updateHUD(); }

// ── Weapons ────────────────────────────────────
const WEAPONS = [
  { name:'BLASTER', color:'#ff0', cd:1,   speed:10, count:1, w:3, h:10 },
  { name:'SPREAD',  color:'#fa0', cd:1.5, speed:9,  count:3, w:3, h:8, spread:0.22 },
  { name:'LASER',   color:'#0ff', cd:0.7, speed:16, count:1, w:3, h:22, pierce:true, capBonus:2 },
  { name:'PLASMA',  color:'#f0f', cd:3,   speed:7,  count:1, w:9, h:9, splash:55, cap:2 },
];
const WEAPON_COST = [0, 80, 150, 250];
const WEAPON_INFO = ['STANDARD SHOT', '3-WAY FAN', 'PIERCING BEAM', 'AREA BLAST'];

function selectWeapon(i) {
  if (!save.weapons[i]) return;
  weaponIdx = i; save.sel = i; persist();
}
function cycleWeapon(dir = 1) {
  const n = WEAPONS.length;
  for (let k = 1; k <= n; k++) {
    const i = (weaponIdx + dir * k + n * 4) % n;
    if (save.weapons[i]) { selectWeapon(i); beep(600 + i * 150, 'square', 0.05, 0.15); return; }
  }
}
function weaponSound(i) {
  if (i === 2) beep(1400, 'sawtooth', 0.07, 0.12);
  else if (i === 3) { beep(120, 'sine', 0.3, 0.35); beep(240, 'triangle', 0.2, 0.2); }
  else shootSound();
}

// ── Workshop upgrades ──────────────────────────
const UPGRADES = [
  { id:'engine', name:'ENGINE',   desc:'FASTER SHIP',            max:5, cost:l => 15 + l * 15 },
  { id:'rate',   name:'FIRE RATE',desc:'SHOOT FASTER',           max:5, cost:l => 20 + l * 20 },
  { id:'ammo',   name:'MAGAZINE', desc:'+1 SHOT ON SCREEN',      max:4, cost:l => 20 + l * 20 },
  { id:'shield', name:'SHIELD',   desc:'+1 SHIELD CHARGE/LEVEL', max:3, cost:l => 40 + l * 40 },
  { id:'hull',   name:'HULL',     desc:'+1 STARTING LIFE',       max:3, cost:l => 60 + l * 60 },
];
let lives = 3;
let level = 1;
let frame = 0;
let animFrame = 0;
let lastMarch = 0;

// Player
const PLAYER_W = 40, PLAYER_H = 16;
let player = { x: W / 2 - PLAYER_W / 2, y: H - 40, vx: 0, alive: true, flashTimer: 0 };
const PLAYER_SPEED = 5;

// Bullets
let playerBullets = [];
let enemyBullets = [];
const PB_SPEED = 10;
const EB_SPEED = 5;
let shootCooldown = 0;

// Aliens
let aliens = [];
let alienDir = 1;
let alienDX = 0;
let alienDY = 0;
let alienSpeedX = 1.0;
let alienDrop = 16;
let alienFrame = 0;
let alienFrameTimer = 0;

// UFO
let ufo = null; // { x, dir, active }
let ufoTimer = 0;

// Shields
let shields = [];

// Explosions / particles
let particles = [];

// Flash effects
let flashTimer = 0;
let flashColor = '#fff';

// ── Keys ──────────────────────────────────────
const keys = {};
document.addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') {
    if (e.code === 'Enter' && gameState === 'entry') submitName();
    return;
  }
  keys[e.code] = true;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  const go = e.code === 'Space' || e.code === 'Enter';

  if (e.code === 'KeyP' && gameState === 'playing') { gameState = 'paused'; showPause(); return; }
  if (e.code === 'KeyP' && gameState === 'paused')  { gameState = 'playing'; hidePause(); return; }

  switch (gameState) {
    case 'title':    if (go) startGame(); else if (e.code === 'KeyW') showWorkshop('title'); break;
    case 'levelup':  if (go) nextLevel(); else if (e.code === 'KeyW') showWorkshop('levelup'); break;
    case 'workshop': if (go || e.code === 'Escape') closeWorkshop(); break;
    case 'victory':  if (go) finishRun(true); break;
    case 'results':
      if (go) startGame();
      else if (e.code === 'KeyW') showWorkshop('results');
      else if (e.code === 'Escape') showTitle();
      break;
    case 'playing': {
      const m = /^Digit([1-4])$/.exec(e.code);
      if (m) selectWeapon(+m[1] - 1);
      else if (e.code === 'KeyQ') cycleWeapon(-1);
      else if (e.code === 'KeyE') cycleWeapon(1);
    }
  }
});
document.addEventListener('keyup', e => { keys[e.code] = false; });

// ── Mouse: move = steer, left = fire, right = next weapon ──
const wrap = canvas.parentElement;
document.addEventListener('mousemove', e => {
  const r = canvas.getBoundingClientRect();
  mouseX = (e.clientX - r.left) * (W / r.width);
  mouseActive = true;
});
wrap.addEventListener('mousedown', e => {
  if (e.target.closest('button, input')) return;
  if (e.button === 0) mouseFire = true;
  if (e.button === 2 && gameState === 'playing') cycleWeapon(1);
});
document.addEventListener('mouseup', e => { if (e.button === 0) mouseFire = false; });
window.addEventListener('blur', () => { mouseFire = false; });
wrap.addEventListener('contextmenu', e => e.preventDefault());
wrap.addEventListener('wheel', e => {
  if (gameState === 'playing') { cycleWeapon(e.deltaY > 0 ? 1 : -1); e.preventDefault(); }
}, { passive: false });

// ── Overlay helpers ────────────────────────────
function showOverlay(html) {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  overlay.innerHTML = html;
  overlay.style.display = 'flex';
}
function hideOverlay() { overlay.style.display = 'none'; }

function boardHTML(n, hl) {
  if (!scores.length) return '<p style="color:#555">NO SCORES YET</p>';
  return '<div class="board">' + scores.slice(0, n).map((s, i) =>
    `<div class="hs-row${s === hl ? ' me' : ''}"><span>${i + 1}.</span><span>${esc(s.name)}</span><span>${s.score}</span><span>L${s.level}</span></div>`
  ).join('') + '</div>';
}

function showTitle() {
  gameState = 'title';
  startMelody();
  showOverlay(`
    <h1>SPACE INVADERS</h1>
    <h2 style="margin-bottom:12px">— 80s TRIBUTE EDITION —</h2>
    <div class="feat">▸ 12 LEVELS ▸ 4 WEAPONS ▸ WORKSHOP UPGRADES</div>
    <div class="feat" style="color:#666">CRAB 10 · SQUID 20 · BUG 30 · UFO 50–300</div>
    <div class="hs-title">HIGH SCORES</div>
    ${boardHTML(5)}
    <div class="btns">
      <button class="btn" onclick="startGame()">START (SPACE)</button>
      <button class="btn alt" onclick="showWorkshop('title')">WORKSHOP (W) ◆ ${save.tokens}</button>
    </div>
    <p style="margin-top:10px;font-size:8px;color:#666;line-height:1.9">MOUSE / ← → MOVE · LEFT CLICK / SPACE FIRE<br>RIGHT CLICK / WHEEL / 1-4 WEAPON · P PAUSE</p>
    <p style="font-size:8px;color:#444">v${VERSION}</p>
  `);
}

function showPause() {
  showOverlay(`<h2 style="color:#ff0;text-shadow:0 0 12px #ff0">PAUSED</h2><p class="blink" style="margin-top:16px">PRESS P TO RESUME</p>`);
}
function hidePause() { hideOverlay(); }

function showLevelUp(silent) {
  gameState = 'levelup';
  if (!silent) levelUpSound();
  showOverlay(`
    <h2 style="margin-bottom:12px">LEVEL ${level} CLEAR!</h2>
    <p style="color:#ff0;text-shadow:0 0 8px #ff0;font-size:14px;margin:10px 0">RANK: ${LEVELS[Math.min(level-1, LEVELS.length-1)].desc}</p>
    <p style="font-size:10px;color:#0f0;margin:6px 0">SCORE: ${score}</p>
    <p style="font-size:10px;color:#fa0;margin:6px 0">+${levelBonus} ◆ BONUS · ${save.tokens} ◆ TOTAL</p>
    <div class="btns">
      <button class="btn" onclick="nextLevel()">NEXT LEVEL (SPACE)</button>
      <button class="btn alt" onclick="showWorkshop('levelup')">WORKSHOP (W)</button>
    </div>
  `);
}
function nextLevel() { level++; hideOverlay(); initLevel(); }

// ── Workshop ───────────────────────────────────
let workshopReturn = 'title';
function showWorkshop(ret) {
  if (ret) workshopReturn = ret;
  gameState = 'workshop';
  renderWorkshop();
}
function renderWorkshop() {
  const rows = UPGRADES.map(u => {
    const l = upLvl(u.id), maxed = l >= u.max, c = maxed ? 0 : u.cost(l);
    const btn = maxed ? '<span class="maxed">MAXED</span>'
      : `<button class="btn small" ${save.tokens < c ? 'disabled' : ''} onclick="buyUpgrade('${u.id}')">${c} ◆</button>`;
    return `<div class="ws-row"><span class="ws-name">${u.name}</span><span class="ws-desc">${u.desc}</span><span class="ws-pips">${'■'.repeat(l)}${'□'.repeat(u.max - l)}</span>${btn}</div>`;
  }).join('');
  const wrows = WEAPONS.slice(1).map((w, k) => {
    const i = k + 1, own = save.weapons[i], c = WEAPON_COST[i];
    const btn = own ? '<span class="maxed">OWNED</span>'
      : `<button class="btn small" ${save.tokens < c ? 'disabled' : ''} onclick="buyWeapon(${i})">${c} ◆</button>`;
    return `<div class="ws-row"><span class="ws-name" style="color:${w.color}">${w.name}</span><span class="ws-desc">${WEAPON_INFO[i]}</span><span class="ws-pips"></span>${btn}</div>`;
  }).join('');
  showOverlay(`
    <h2 style="margin-bottom:6px">WORKSHOP</h2>
    <p style="color:#fa0;font-size:12px;margin:0 0 10px">◆ ${save.tokens} TOKENS</p>
    <div class="ws"><div class="ws-head">SHIP UPGRADES</div>${rows}<div class="ws-head">WEAPONS</div>${wrows}</div>
    <div class="btns"><button class="btn" onclick="closeWorkshop()">DONE (SPACE)</button></div>
  `);
}
function buyUpgrade(id) {
  const u = UPGRADES.find(x => x.id === id), l = upLvl(id);
  if (!u || l >= u.max) return;
  const c = u.cost(l);
  if (save.tokens < c) { beep(120, 'square', 0.15, 0.3); return; }
  save.tokens -= c; save.up[id] = l + 1; persist();
  beep(880, 'square', 0.08, 0.25); beep(1320, 'square', 0.1, 0.25, 0.08);
  updateHUD(); renderWorkshop();
}
function buyWeapon(i) {
  const c = WEAPON_COST[i];
  if (save.weapons[i] || save.tokens < c) { beep(120, 'square', 0.15, 0.3); return; }
  save.tokens -= c; save.weapons[i] = true; persist();
  selectWeapon(i);
  levelUpSound(); updateHUD(); renderWorkshop();
}
function closeWorkshop() {
  if (workshopReturn === 'levelup') showLevelUp(true);
  else if (workshopReturn === 'results') showResults(lastEntry);
  else showTitle();
}

// ── End of run: game over / victory / high scores ──
let lastEntry = null, runVictory = false;

function showGameOver() {
  gameState = 'gameover';
  gameOverSound();
  stopMelody();
  updateHUD();
  setTimeout(() => finishRun(false), 2000);
}

function showVictory() {
  gameState = 'victory';
  stopMelody();
  updateHUD();
  [523,659,784,1047,1318,1568,2093].forEach((f, i) => beep(f, 'square', 0.2, 0.35, i * 0.15));
  showOverlay(`
    <h1 style="font-size:18px">EARTH IS SAVED!</h1>
    <p style="color:#ff0;text-shadow:0 0 8px #ff0;font-size:12px;margin:16px 0">RANK: COSMIC HERO</p>
    <p style="font-size:10px;color:#0ff;margin:4px 0">FINAL SCORE: ${score}</p>
    <div class="btns"><button class="btn" onclick="finishRun(true)">CONTINUE (SPACE)</button></div>
  `);
}

function finishRun(victory) {
  runVictory = victory;
  lastEntry = null;
  const qualifies = score > 0 && (scores.length < 10 || score > scores[scores.length - 1].score);
  if (qualifies) showNameEntry(); else showResults(null);
}

function showNameEntry() {
  gameState = 'entry';
  const last = localStorage.getItem('si_name') || '';
  showOverlay(`
    <h1 style="font-size:20px;color:${runVictory ? '#0f0' : '#f00'};text-shadow:0 0 12px currentColor;animation:none">${runVictory ? 'EARTH IS SAVED!' : 'GAME OVER'}</h1>
    <p style="font-size:12px;color:#ff0;margin:14px 0 4px">SCORE: ${score}</p>
    <p style="font-size:10px;color:#0ff;margin:10px 0">NEW HIGH SCORE! ENTER YOUR NAME</p>
    <input id="name-in" maxlength="8" value="${esc(last)}" autocomplete="off" spellcheck="false">
    <div class="btns"><button class="btn" onclick="submitName()">OK (ENTER)</button></div>
  `);
  setTimeout(() => { const i = document.getElementById('name-in'); if (i) { i.focus(); i.select(); } }, 50);
}

function submitName() {
  if (gameState !== 'entry') return;
  const i = document.getElementById('name-in');
  const name = ((i && i.value) || '').toUpperCase().replace(/[^A-Z0-9 _.!-]/g, '').trim().slice(0, 8) || 'PLAYER';
  try { localStorage.setItem('si_name', name); } catch (e) {}
  lastEntry = addScore(name, score, level);
  hiScore = Math.max(hiScore, score);
  showResults(lastEntry);
}

function showResults(hl) {
  gameState = 'results';
  updateHUD();
  showOverlay(`
    <h1 style="font-size:20px;color:${runVictory ? '#0f0' : '#f00'};text-shadow:0 0 12px currentColor;animation:none;margin-bottom:8px">${runVictory ? 'EARTH IS SAVED!' : 'GAME OVER'}</h1>
    <p style="font-size:11px;color:#ff0;margin:2px 0">SCORE: ${score} · LEVEL ${level}</p>
    <p style="font-size:10px;color:#fa0;margin:2px 0">+${runTokens} ◆ EARNED · ${save.tokens} ◆ SAVED</p>
    <div class="hs-title">HIGH SCORES</div>
    ${boardHTML(10, hl)}
    <div class="btns">
      <button class="btn" onclick="startGame()">PLAY AGAIN (SPACE)</button>
      <button class="btn alt" onclick="showWorkshop('results')">WORKSHOP (W)</button>
      <button class="btn alt" onclick="showTitle()">TITLE (ESC)</button>
    </div>
  `);
}

// ── HUD ────────────────────────────────────────
function updateHUD() {
  document.getElementById('score-val').textContent = score;
  document.getElementById('level-val').textContent = level;
  document.getElementById('hi-val').textContent = Math.max(score, hiScore);
  document.getElementById('tok-val').textContent = save.tokens;
  document.getElementById('lives-val').textContent = '♥'.repeat(Math.max(0, lives));
}

// ── Shield builder ─────────────────────────────
function buildShield(cx, y) {
  // 4×3 block shield, each cell 8×8 px
  const cells = [];
  const template = [
    [0,1,1,1,1,1,1,0],
    [1,1,1,1,1,1,1,1],
    [1,1,1,1,1,1,1,1],
    [1,1,0,0,0,0,1,1],
  ];
  const BW = 8, BH = 8;
  for (let r = 0; r < template.length; r++) {
    for (let c = 0; c < template[r].length; c++) {
      if (template[r][c]) {
        cells.push({ x: cx - 32 + c * BW, y: y + r * BH, hp: 3 });
      }
    }
  }
  return cells;
}

// ── Init / start ───────────────────────────────
function startGame() {
  score = 0;
  lives = 3 + upLvl('hull');
  level = 1;
  runTokens = 0;
  if (!save.weapons[weaponIdx]) weaponIdx = 0;
  stopMelody();
  hideOverlay();
  initLevel();
}

function initLevel() {
  gameState = 'playing';
  playerBullets = [];
  enemyBullets = [];
  particles = [];
  ufo = null;
  marchStep = 0;
  flashTimer = 0;
  animFrame = 0;

  const cfg = LEVELS[Math.min(level - 1, LEVELS.length - 1)];

  // March speed based on level
  marchInterval = Math.max(120, 900 - (level - 1) * 70);

  // Alien speed
  alienSpeedX = 0.6 + (level - 1) * 0.15;
  if (alienSpeedX > 4) alienSpeedX = 4;
  alienDir = 1;
  alienDX = 0;
  alienDY = 0;

  // Build alien grid
  aliens = [];
  const COLS = cfg.cols, ROWS = cfg.rows;
  const spacingX = Math.floor((W - 80) / COLS);
  const spacingY = 44;
  const startX = 40;
  const startY = 60;

  for (let r = 0; r < ROWS; r++) {
    const type = r === 0 ? 2 : (r <= 1 ? 1 : 0);
    const pts  = type === 2 ? 30 : (type === 1 ? 20 : 10);
    const colors = LEVEL_COLORS[Math.min(level-1, LEVEL_COLORS.length-1)];
    for (let c = 0; c < COLS; c++) {
      aliens.push({
        x: startX + c * spacingX,
        y: startY + r * spacingY,
        type, pts, alive: true,
        color: colors[type],
        exploding: 0
      });
    }
  }

  // Shields
  shields = [];
  if (cfg.shields > 0) {
    const gap = W / (cfg.shields + 1);
    for (let i = 0; i < cfg.shields; i++) {
      buildShield(gap * (i + 1), H - 110).forEach(c => shields.push(c));
    }
  }

  // Player
  player.x = W / 2 - PLAYER_W / 2;
  player.alive = true;
  player.flashTimer = 0;
  shootCooldown = 0;
  shieldCharges = upLvl('shield');

  updateHUD();
}

// ── Draw helpers ───────────────────────────────
function drawPixelAlien(alien, frame) {
  const art = ALIEN_ART[alien.type][frame % 2];
  const pw = PX, ph = PX;
  ctx.fillStyle = alien.color;
  ctx.shadowColor = alien.color;
  ctx.shadowBlur = 6;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 10; col++) {
      if (art[row * 10 + col]) {
        ctx.fillRect(alien.x + col * pw, alien.y + row * ph, pw - 1, ph - 1);
      }
    }
  }
  ctx.shadowBlur = 0;
}

function drawPlayer() {
  if (!player.alive) return;
  if (player.flashTimer > 0 && Math.floor(player.flashTimer / 4) % 2 === 0) return;

  const x = player.x, y = player.y;
  const color = '#0f0';
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;

  ctx.fillRect(x + 5, y + 8, 30, 8);      // body
  ctx.fillRect(x + 14, y + 3, 12, 8);     // cockpit
  ctx.fillRect(x + 17, y,     6,  6);
  ctx.fillRect(x,      y + 10, 10, 4);    // wings
  ctx.fillRect(x + 30, y + 10, 10, 4);
  ctx.fillStyle = WEAPONS[weaponIdx].color; // cannon shows current weapon
  ctx.shadowColor = WEAPONS[weaponIdx].color;
  ctx.fillRect(x + 18, y - 4, 4, 6);

  if (shieldCharges > 0) {
    ctx.strokeStyle = '#0ff';
    ctx.shadowColor = '#0ff';
    ctx.lineWidth = 1 + shieldCharges * 0.6;
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(Date.now() * 0.008);
    ctx.beginPath();
    ctx.arc(x + PLAYER_W / 2, y + 8, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.shadowBlur = 0;
}

function drawUFO() {
  if (!ufo) return;
  const x = ufo.x, y = 30;
  ctx.fillStyle = '#f00';
  ctx.shadowColor = '#f00';
  ctx.shadowBlur = 12;
  // Body
  ctx.fillRect(x + 6, y + 6, 44, 10);
  // Dome
  ctx.fillRect(x + 14, y, 28, 8);
  ctx.fillRect(x + 18, y - 4, 20, 6);
  // Bottom detail
  ctx.fillStyle = '#fa0';
  for (let i = 0; i < 5; i++) ctx.fillRect(x + 8 + i * 9, y + 13, 6, 4);
  ctx.shadowBlur = 0;
}

function drawShields() {
  shields.forEach(cell => {
    if (cell.hp <= 0) return;
    const alpha = cell.hp / 3;
    ctx.fillStyle = `rgba(0,200,100,${alpha})`;
    ctx.shadowColor = '#0f0';
    ctx.shadowBlur = 3;
    ctx.fillRect(cell.x, cell.y, 7, 7);
  });
  ctx.shadowBlur = 0;
}

function drawBullets() {
  playerBullets.forEach(b => {
    const w = WEAPONS[b.wi];
    ctx.fillStyle = w.color;
    ctx.shadowColor = w.color;
    ctx.shadowBlur = w.pierce ? 14 : 8;
    if (w.splash) { ctx.beginPath(); ctx.arc(b.x, b.y + 4, 5, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(b.x - w.w / 2, b.y, w.w, w.h);
  });
  enemyBullets.forEach(b => {
    ctx.fillStyle = '#f0f';
    ctx.shadowColor = '#f0f';
    ctx.shadowBlur = 8;
    const zz = Math.sin(b.y * 0.3) * 2;
    ctx.fillRect(b.x + zz - 1, b.y, 3, 8);
  });
  ctx.shadowBlur = 0;
}

function drawParticles() {
  particles.forEach(p => {
    ctx.globalAlpha = p.life / p.maxLife;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  });
  ctx.globalAlpha = 1;
}

function spawnParticles(x, y, color, count = 12, big = false) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * (big ? 5 : 3) + 1;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: Math.random() * (big ? 5 : 3) + 1,
      color,
      life: 30 + Math.random() * 20,
      maxLife: 50
    });
  }
}

function drawFlash() {
  if (flashTimer > 0) {
    ctx.fillStyle = flashColor;
    ctx.globalAlpha = flashTimer / 20 * 0.3;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    flashTimer--;
  }
}

function drawGround() {
  ctx.fillStyle = '#0f0';
  ctx.shadowColor = '#0f0';
  ctx.shadowBlur = 4;
  ctx.fillRect(0, H - 16, W, 2);
  ctx.shadowBlur = 0;
}

function drawHUDCanvas() {
  const cfg = LEVELS[Math.min(level-1, LEVELS.length-1)];
  ctx.font = '9px "Press Start 2P", monospace';
  // weapon slots
  ctx.textAlign = 'left';
  for (let i = 0; i < WEAPONS.length; i++) {
    ctx.fillStyle = save.weapons[i] ? (i === weaponIdx ? WEAPONS[i].color : '#666') : '#222';
    ctx.fillText(String(i + 1), 8 + i * 14, H - 4);
  }
  ctx.fillStyle = WEAPONS[weaponIdx].color;
  ctx.fillText(WEAPONS[weaponIdx].name, 74, H - 4);
  // level banner
  ctx.textAlign = 'center';
  ctx.fillStyle = '#333';
  ctx.fillText(cfg.desc, W / 2 + 40, H - 4);
  // shield + tokens
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fa0';
  ctx.fillText('◆ ' + save.tokens, W - 8, H - 4);
  if (shieldCharges > 0) { ctx.fillStyle = '#0ff'; ctx.fillText('SHIELD ' + shieldCharges, W - 110, H - 4); }
  ctx.textAlign = 'left';
}

// ── Collision helpers ──────────────────────────
function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

// ── Update logic ───────────────────────────────
function updatePlayer(dt) {
  if (!player.alive) return;
  if (player.flashTimer > 0) player.flashTimer--;

  const spd = PLAYER_SPEED + upLvl('engine') * 0.8;
  const left = keys['ArrowLeft'] || keys['KeyA'], right = keys['ArrowRight'] || keys['KeyD'];
  if (left || right) {
    mouseActive = false;            // keyboard takes over until the mouse moves again
    if (left)  player.x -= spd;
    if (right) player.x += spd;
  } else if (mouseActive && mouseX !== null) {
    const d = (mouseX - PLAYER_W / 2) - player.x;
    const m = spd * 2.5;
    player.x += Math.max(-m, Math.min(m, d));
  }
  player.x = Math.max(0, Math.min(W - PLAYER_W, player.x));

  if (shootCooldown > 0) shootCooldown--;
  if (keys['Space'] || keys['KeyZ'] || mouseFire) tryFire();
}

function tryFire() {
  const w = WEAPONS[weaponIdx];
  const cap = w.cap || (3 + upLvl('ammo')) * w.count + (w.capBonus || 0);
  if (shootCooldown > 0 || playerBullets.length + w.count > cap) return;
  const cx = player.x + PLAYER_W / 2;
  for (let i = 0; i < w.count; i++) {
    const a = w.count > 1 ? (i - (w.count - 1) / 2) * w.spread : 0;
    playerBullets.push({ x: cx, y: player.y, vx: Math.sin(a) * w.speed, vy: -Math.cos(a) * w.speed, wi: weaponIdx, hit: new Set() });
  }
  weaponSound(weaponIdx);
  shootCooldown = Math.max(2, Math.round(10 * w.cd * (1 - 0.1 * upLvl('rate'))));
}

function updateBullets() {
  playerBullets.forEach(b => { b.x += b.vx; b.y += b.vy; });
  playerBullets = playerBullets.filter(b => !b.dead && b.y > -30 && b.x > -10 && b.x < W + 10);

  enemyBullets = enemyBullets.filter(b => b.y < H);
  enemyBullets.forEach(b => b.y += EB_SPEED + (level - 1) * 0.3);
}

function updateAliens() {
  const alive = aliens.filter(a => a.alive);
  if (alive.length === 0) return;

  const cfg = LEVELS[Math.min(level - 1, LEVELS.length - 1)];

  // March speed increases as fewer aliens remain
  const speedBoost = 1 + (1 - alive.length / (LEVELS[Math.min(level-1,LEVELS.length-1)].rows * LEVELS[Math.min(level-1,LEVELS.length-1)].cols)) * 3;
  const currentSpeed = alienSpeedX * alienDir * speedBoost;

  // Check boundaries
  const minX = Math.min(...alive.map(a => a.x));
  const maxX = Math.max(...alive.map(a => a.x + AW));

  if ((alienDir === 1 && maxX >= W - 10) || (alienDir === -1 && minX <= 10)) {
    alienDir *= -1;
    aliens.forEach(a => { if (a.alive) a.y += alienDrop; });
    // March sound on direction change
    marchInterval = Math.max(80, marchInterval - 5);
  } else {
    aliens.forEach(a => { if (a.alive) a.x += currentSpeed; });
  }

  // March timer
  const now = Date.now();
  if (now - lastMarch > marchInterval) {
    lastMarch = now;
    playMarch();
    alienFrame = (alienFrame + 1) % 2;
  }

  // Enemy shoots
  const shooters = alive.filter(a => a.alive);
  if (shooters.length > 0) {
    for (let i = 0; i < cfg.enemyBullets; i++) {
      if (Math.random() < cfg.bulletFreq) {
        const shooter = shooters[Math.floor(Math.random() * shooters.length)];
        enemyBullets.push({
          x: shooter.x + AW / 2,
          y: shooter.y + AH
        });
      }
    }
  }

  // UFO spawn
  if (!ufo && Math.random() < cfg.ufoFreq) {
    ufo = { x: -70, dir: 1 };
    ufoSound();
  }

  // Check if aliens reach ground
  const lowestAlien = Math.max(...alive.map(a => a.y + AH));
  if (lowestAlien >= H - 40) {
    lives = 1; // invasion = game over
    loseLife(true);
  }
}

function updateUFO() {
  if (!ufo) return;
  ufo.x += 2.5 * ufo.dir;
  if (ufo.x > W + 70 || ufo.x < -70) ufo = null;
}

function updateParticles() {
  particles = particles.filter(p => p.life > 0);
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.1;
    p.life--;
  });
}

function killAlien(alien) {
  alien.alive = false;
  score += alien.pts * level;
  earn(TOKEN_VALUE[alien.type]);
  spawnParticles(alien.x + AW/2, alien.y + AH/2, alien.color, 16);
  enemyHitSound();
  flashTimer = 5; flashColor = alien.color;
  updateHUD();
}

function killUFO() {
  const bonus = (Math.floor(Math.random() * 6) + 1) * 50;
  score += bonus * level;
  earn(10);
  spawnParticles(ufo.x + 28, 33, '#f00', 20, true);
  explosionSound(true);
  showBonusText(ufo.x + 20, 33, `+${bonus*level}`);
  ufo = null;
  flashTimer = 10; flashColor = '#f00';
  updateHUD();
}

function explodeAt(x, y, r) {
  spawnParticles(x, y, '#f0f', 30, true);
  explosionSound();
  aliens.forEach(a => {
    if (a.alive && Math.hypot(a.x + AW/2 - x, a.y + AH/2 - y) < r) killAlien(a);
  });
  if (ufo && Math.hypot(ufo.x + 28 - x, 33 - y) < r + 20) killUFO();
}

function checkCollisions() {
  // Player bullets
  playerBullets.forEach(b => {
    const w = WEAPONS[b.wi];
    const bx = b.x - w.w / 2, by = b.y;

    for (const alien of aliens) {
      if (!alien.alive || b.hit.has(alien)) continue;
      if (rectsOverlap(bx, by, w.w, w.h, alien.x, alien.y, AW, AH)) {
        if (w.splash) { explodeAt(b.x, b.y, w.splash); b.dead = true; break; }
        killAlien(alien);
        b.hit.add(alien);
        if (!w.pierce) { b.dead = true; break; }
      }
    }
    if (b.dead) return;

    if (ufo && rectsOverlap(bx, by, w.w, w.h, ufo.x, 22, 56, 22)) {
      if (w.splash) { explodeAt(b.x, b.y, w.splash); b.dead = true; return; }
      killUFO();
      if (!w.pierce) { b.dead = true; return; }
    }

    if (w.pierce) return; // lasers pass through your own shields
    for (const cell of shields) {
      if (cell.hp <= 0) continue;
      if (rectsOverlap(bx, by, w.w, w.h, cell.x, cell.y, 8, 8)) {
        cell.hp--;
        b.dead = true;
        spawnParticles(cell.x + 4, cell.y + 4, '#0f0', 6);
        if (w.splash) explodeAt(b.x, b.y, w.splash * 0.6);
        break;
      }
    }
  });
  playerBullets = playerBullets.filter(b => !b.dead);

  // Enemy bullets vs shields
  enemyBullets = enemyBullets.filter(b => {
    for (const cell of shields) {
      if (cell.hp <= 0) continue;
      if (rectsOverlap(b.x-1, b.y, 3, 8, cell.x, cell.y, 8, 8)) { cell.hp--; return false; }
    }
    return true;
  });

  // Enemy bullets vs player
  if (player.alive && player.flashTimer === 0) {
    let hits = 0;
    enemyBullets = enemyBullets.filter(b => {
      if (rectsOverlap(b.x-1, b.y, 3, 8, player.x, player.y, PLAYER_W, PLAYER_H)) { hits++; return false; }
      return true;
    });
    for (let i = 0; i < hits && gameState === 'playing'; i++) loseLife(false);
  }
}

// Bonus text floaters
let bonusTexts = [];
function showBonusText(x, y, text) {
  bonusTexts.push({ x, y, text, life: 60 });
}
function updateBonusTexts() {
  bonusTexts = bonusTexts.filter(t => t.life > 0);
  bonusTexts.forEach(t => { t.y -= 0.8; t.life--; });
}
function drawBonusTexts() {
  bonusTexts.forEach(t => {
    ctx.globalAlpha = t.life / 60;
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillStyle = '#ff0';
    ctx.textAlign = 'center';
    ctx.fillText(t.text, t.x, t.y);
    ctx.textAlign = 'left';
  });
  ctx.globalAlpha = 1;
}

// ── Lose life ──────────────────────────────────
function loseLife(instant) {
  // Shield charge absorbs bullet hits (not alien invasion)
  if (!instant && shieldCharges > 0) {
    shieldCharges--;
    spawnParticles(player.x + PLAYER_W/2, player.y + PLAYER_H/2, '#0ff', 18, true);
    beep(900, 'sine', 0.2, 0.3); beep(450, 'sine', 0.2, 0.3, 0.08);
    flashTimer = 10; flashColor = '#0ff';
    return;
  }
  spawnParticles(player.x + PLAYER_W/2, player.y + PLAYER_H/2, '#0f0', 24, true);
  playerDeadSound();
  flashTimer = 15; flashColor = '#fff';
  lives--;
  updateHUD();
  if (lives <= 0) {
    player.alive = false;
    setTimeout(showGameOver, 1500);
    gameState = 'dead';
  } else {
    if (instant) player.x = W/2 - PLAYER_W/2;
    player.flashTimer = 120;
    enemyBullets = [];
  }
}

// ── Check level complete ───────────────────────
// ── Level-clear tokens ─────────────────────────
function checkLevelComplete() {
  if (aliens.every(a => !a.alive)) {
    levelBonus = 10 + level * 5;
    earn(levelBonus);
    gameState = 'dead';
    setTimeout(level >= LEVELS.length ? showVictory : showLevelUp, 800);
  }
}

// ── Main game loop ─────────────────────────────
let lastTime = 0;
function gameLoop(ts) {
  const dt = Math.min(ts - lastTime, 50);
  lastTime = ts;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  wrap.style.cursor = gameState === 'playing' ? 'none' : 'default';
  if (gameState === 'playing') {
    updatePlayer(dt);
    updateBullets();
    updateAliens();
    updateUFO();
    checkCollisions();
    checkLevelComplete();
    updateParticles();
    updateBonusTexts();
  }

  // Draw
  drawGround();
  drawShields();

  aliens.forEach(a => { if (a.alive) drawPixelAlien(a, alienFrame); });

  drawUFO();
  drawPlayer();
  drawBullets();
  drawParticles();
  drawBonusTexts();
  drawFlash();
  drawHUDCanvas();

  // Scanlines overlay
  ctx.fillStyle = 'rgba(0,0,0,0.04)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);

  requestAnimationFrame(gameLoop);
}

// ── Bootstrap ──────────────────────────────────
// ── Update check ───────────────────────────────
// Polls version.json; if the deployed version differs, shows a click-to-reload banner.
function showUpdate(v) {
  const b = document.getElementById('update-banner');
  b.textContent = '\u25B2 NEW VERSION ' + v + ' AVAILABLE \u2013 CLICK TO UPDATE';
  b.style.display = 'block';
  b.onclick = () => { location.href = location.pathname + '?v=' + encodeURIComponent(v); };
}
function checkUpdate() {
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
    .then(r => r.ok ? r.json() : null)
    .then(j => { if (j && j.version && j.version !== VERSION) showUpdate(j.version); })
    .catch(() => {});
}

function bootstrap() {
  checkUpdate();
  setInterval(checkUpdate, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  updateHUD();
  showTitle();
  requestAnimationFrame(gameLoop);
}

bootstrap();
