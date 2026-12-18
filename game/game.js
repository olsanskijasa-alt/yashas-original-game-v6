// ═══════════════════════════════════════════════════════════════
//  YASHA'S ORIGINAL GAME — v6
// ═══════════════════════════════════════════════════════════════
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;   // 1000
const H = canvas.height;  // 560

let lastTime = performance.now();
let dt = 1;
let gameTime = 0;

let state = 'ready';
let levelIndex = 1;
let level = null;
let camera = { x: 0, shake: 0 };
let particles = [];
let floatTexts = [];
let screenFlash = { alpha: 0, color: '#fff' };

const GRAVITY = 0.62;
const MAX_FALL = 16;
const WALK_SPEED = 4.8;
const JUMP_VEL_SHORT = -10.5;
const JUMP_VEL_LONG = -15.6;
const JUMP_HOLD_MAX = 18;
const WALL_JUMP_X = 7.0;
const WALL_JUMP_Y = -13.6;
const WALL_SLIDE_MAX = 2.2;
const COYOTE = 8;
const JUMP_BUFFER = 8;
const DASH_SPEED = 16;
const DASH_TIME = 12;
const DASH_COOLDOWN = 90;
const ROLL_TIME = 24;
const ROLL_SPEED = 9.2;

// ─── Игрок ────────────────────────────────────────────────────
const player = {
  x: 80, y: 400, w: 26, h: 38,
  vx: 0, vy: 0,
  onGround: false,
  coyote: 0,
  jumpBuffer: 0,
  jumpHold: 0,
  jumpHeld: false,
  jumpCount: 0,
  wallDir: 0,
  facing: 1,
  rolling: 0,
  invuln: 0,
  attackTimer: 0,
  attackCooldown: 0,
  dashTimer: 0,
  dashCooldown: 0,
  dashDir: 0,
  pickaxeHeld: true,
  thrown: null,
  anim: 0,
  dead: false,
  spawnX: 80,
  spawnY: 400,
  slowTimer: 0,
  hurtFlash: 0,
  landTimer: 0,
};

// ─── Коллекции ────────────────────────────────────────────────
let crystals = [];
let monsters = [];
let projectiles = [];
let unstableWalls = [];
let fireTraps = [];
let spikes = [];
let saws = [];
let fallingRocks = [];
let springs = [];
let buttons = [];
let doors = [];
let windZones = [];
let portals = [];
let movingPlatforms = [];
let flag = null;
let boss = null;
let backgroundDust = [];
let ambientFlies = [];
let minions = [];

// ─── Ввод ─────────────────────────────────────────────────────
const keys = {};
let mouse = { x: 0, y: 0 };

window.addEventListener('keydown', (e) => {
  if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(e.code)) {
    e.preventDefault();
  }
  if (keys[e.code]) return;
  keys[e.code] = true;

  if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') {
    player.jumpBuffer = JUMP_BUFFER;
  }
  if (e.code === 'KeyJ') tryMeleeAttack();
  if (e.code === 'KeyK') tryThrowPickaxe();
  if (e.code === 'KeyS' || e.code === 'ArrowDown') tryRoll();
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') tryDash();
  if (e.code === 'KeyR' && state === 'playing') loadLevel(levelIndex);
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') {
    player.jumpHeld = false;
  }
});

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * W + camera.x;
  mouse.y = ((e.clientY - rect.top) / rect.height) * H;
  if (e.button === 0) tryMeleeAttack();
  else if (e.button === 2) tryThrowPickaxe();
});
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * W + camera.x;
  mouse.y = ((e.clientY - rect.top) / rect.height) * H;
});

// ─── Утилиты ──────────────────────────────────────────────────
function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function rand(a, b) { return a + Math.random() * (b - a); }

// ─── Хитбокс игрока ───────────────────────────────────────────
function getPlayerHitbox() {
  if (player.rolling > 0) {
    return { x: player.x, y: player.y + player.h - 20, w: player.w, h: 20 };
  }
  return player;
}

// ═══════════════════════════════════════════════════════════════
//  20 УРОВНЕЙ — сложнее, лава/кислота точно в ямах
// ═══════════════════════════════════════════════════════════════
const LEVELS = [
  // 1
  {
    hint: 'Иди и прыгай. Собери все кристаллы и дойди до флага',
    width: 2000,
    ground: [{ x: 0, y: 510, w: 2000, h: 50 }],
    platforms: [
      { x: 340, y: 400, w: 150, h: 18 },
      { x: 600, y: 320, w: 150, h: 18 },
      { x: 920, y: 400, w: 170, h: 18 },
      { x: 1300, y: 340, w: 150, h: 18 },
    ],
    crystals: [[410, 360], [670, 280], [1000, 360], [1370, 300]],
    monsters: [], lava: [], unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 1900, y: 440 },
  },
  // 2
  {
    hint: 'Держи пробел дольше — прыжок выше',
    width: 2100,
    ground: [{ x: 0, y: 510, w: 2100, h: 50 }],
    platforms: [
      { x: 360, y: 380, w: 140, h: 18 },
      { x: 680, y: 300, w: 140, h: 18 },
      { x: 1020, y: 380, w: 160, h: 18 },
      { x: 1400, y: 300, w: 140, h: 18 },
    ],
    crystals: [[430, 340], [750, 260], [1100, 340], [1470, 260], [1800, 460]],
    monsters: [], lava: [], unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2000, y: 440 },
  },
  // 3
  {
    hint: 'Осторожно: гоблин-враг. Прыгай через него',
    width: 2200,
    ground: [{ x: 0, y: 510, w: 2200, h: 50 }],
    platforms: [
      { x: 340, y: 400, w: 150, h: 18 },
      { x: 660, y: 320, w: 150, h: 18 },
      { x: 1000, y: 400, w: 160, h: 18 },
      { x: 1400, y: 340, w: 150, h: 18 },
    ],
    crystals: [[410, 360], [730, 280], [1080, 360], [1470, 300], [1800, 460]],
    monsters: [{ x: 850, y: 460, type: 'goblin', hp: 2, speed: 1.6 }],
    lava: [], unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2100, y: 440 },
  },
  // 4
  {
    hint: 'Бей киркой (ЛКМ/J) или бросай (ПКМ/K). Убей гоблинов',
    width: 2300,
    ground: [{ x: 0, y: 510, w: 2300, h: 50 }],
    platforms: [
      { x: 340, y: 400, w: 150, h: 18 },
      { x: 680, y: 320, w: 150, h: 18 },
      { x: 1040, y: 400, w: 170, h: 18 },
      { x: 1440, y: 340, w: 150, h: 18 },
    ],
    crystals: [[410, 360], [750, 280], [1120, 360], [1510, 300], [1850, 460]],
    monsters: [
      { x: 880, y: 460, type: 'goblin', hp: 2, speed: 1.8 },
      { x: 1680, y: 460, type: 'goblin', hp: 2, speed: 2.0 },
    ],
    lava: [], unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2200, y: 440 },
  },
  // 5
  {
    hint: 'Лава! Перепрыгивай ямы',
    width: 2400,
    ground: [
      { x: 0, y: 510, w: 600, h: 50 },
      { x: 760, y: 510, w: 640, h: 50 },
      { x: 1520, y: 510, w: 880, h: 50 },
    ],
    platforms: [
      { x: 300, y: 400, w: 150, h: 18 },
      { x: 880, y: 380, w: 150, h: 18 },
      { x: 1210, y: 300, w: 150, h: 18 },
      { x: 1600, y: 400, w: 170, h: 18 },
    ],
    crystals: [[370, 360], [950, 340], [1280, 260], [1680, 360], [2020, 460]],
    monsters: [{ x: 1120, y: 460, type: 'goblin', hp: 3, speed: 2.1 }],
    lava: [
      { x: 600, y: 530, w: 160, h: 20 },
      { x: 1400, y: 530, w: 120, h: 20 },
    ],
    unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2300, y: 440 },
  },
  // 6
  {
    hint: 'Движущиеся платформы помогут перебраться через лаву',
    width: 2500,
    ground: [
      { x: 0, y: 510, w: 600, h: 50 },
      { x: 800, y: 510, w: 700, h: 50 },
      { x: 1600, y: 510, w: 900, h: 50 },
    ],
    platforms: [
      { x: 300, y: 400, w: 150, h: 18 },
      { x: 950, y: 380, w: 150, h: 18 },
      { x: 1300, y: 300, w: 150, h: 18 },
      { x: 1700, y: 400, w: 170, h: 18 },
    ],
    crystals: [[370, 360], [1020, 340], [1370, 260], [1780, 360], [2100, 460]],
    monsters: [{ x: 1200, y: 460, type: 'goblin', hp: 3, speed: 2.2 }],
    lava: [
      { x: 600, y: 530, w: 200, h: 20 },
      { x: 1500, y: 530, w: 100, h: 20 },
    ],
    unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [],
    moving: [{ x: 660, y: 450, w: 120, h: 18, x1: 660, x2: 740, speed: 1.6 }],
    flag: { x: 2400, y: 440 },
  },
  // 7
  {
    hint: 'Шипы смертельны! Перепрыгивай их',
    width: 2500,
    ground: [{ x: 0, y: 510, w: 2500, h: 50 }],
    platforms: [
      { x: 340, y: 400, w: 150, h: 18 },
      { x: 720, y: 320, w: 150, h: 18 },
      { x: 1100, y: 400, w: 160, h: 18 },
      { x: 1500, y: 340, w: 150, h: 18 },
    ],
    crystals: [[410, 360], [790, 280], [1180, 360], [1570, 300], [1900, 460]],
    monsters: [{ x: 1000, y: 460, type: 'goblin', hp: 3, speed: 2.2 }],
    lava: [], unstable: [], fireTraps: [],
    spikes: [
      { x: 620, y: 486, w: 80, h: 24 },
      { x: 1320, y: 486, w: 80, h: 24 },
      { x: 1800, y: 486, w: 80, h: 24 },
    ],
    saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2400, y: 440 },
  },
  // 8
  {
    hint: 'Летучая мышь пикирует на тебя. Уворачивайся или бей',
    width: 2500,
    ground: [{ x: 0, y: 510, w: 2500, h: 50 }],
    platforms: [
      { x: 340, y: 400, w: 150, h: 18 },
      { x: 660, y: 320, w: 150, h: 18 },
      { x: 1000, y: 380, w: 170, h: 18 },
      { x: 1400, y: 320, w: 150, h: 18 },
      { x: 1780, y: 400, w: 170, h: 18 },
    ],
    crystals: [[410, 360], [730, 280], [1080, 340], [1470, 280], [1850, 360]],
    monsters: [
      { x: 900, y: 220, type: 'bat', hp: 2, speed: 2.0 },
      { x: 1600, y: 240, type: 'bat', hp: 2, speed: 2.2 },
    ],
    lava: [], unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2400, y: 440 },
  },
  // 9
  {
    hint: 'Нестабильные стены трясутся и обваливаются. Не стой под ними!',
    width: 2600,
    ground: [{ x: 0, y: 510, w: 2600, h: 50 }],
    platforms: [
      { x: 340, y: 400, w: 150, h: 18 },
      { x: 660, y: 320, w: 150, h: 18 },
      { x: 1040, y: 400, w: 170, h: 18 },
      { x: 1440, y: 340, w: 150, h: 18 },
      { x: 1820, y: 400, w: 170, h: 18 },
    ],
    crystals: [[410, 360], [730, 280], [1120, 360], [1510, 300], [1890, 360]],
    monsters: [{ x: 1200, y: 460, type: 'goblin', hp: 3, speed: 2.3 }],
    lava: [{ x: 900, y: 530, w: 100, h: 20 }],
    unstable: [
      { x: 560, y: 240, w: 50, h: 160 },
      { x: 1660, y: 240, w: 50, h: 160 },
    ],
    fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2500, y: 440 },
  },
  // 10
  {
    hint: 'Огнемёт: 2 сек зарядка → 2 сек огонь → 3 сек перезарядка',
    width: 2600,
    ground: [{ x: 0, y: 510, w: 2600, h: 50 }],
    platforms: [
      { x: 320, y: 400, w: 150, h: 18 },
      { x: 740, y: 320, w: 150, h: 18 },
      { x: 1180, y: 380, w: 160, h: 18 },
      { x: 1600, y: 320, w: 160, h: 18 },
      { x: 2020, y: 400, w: 170, h: 18 },
    ],
    crystals: [[390, 360], [810, 280], [1250, 340], [1670, 280], [2090, 360]],
    monsters: [
      { x: 1050, y: 460, type: 'goblin', hp: 3, speed: 2.4 },
      { x: 1900, y: 460, type: 'goblin', hp: 4, speed: 2.6 },
    ],
    lava: [], unstable: [],
    fireTraps: [
      { x: 1250, y: 450, dir: 1, range: 280 },
      { x: 1720, y: 450, dir: -1, range: 280 },
    ],
    spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2500, y: 440 },
  },
  // 11
  {
    hint: 'Паук плюёт паутиной — она замедляет тебя',
    width: 2600,
    ground: [{ x: 0, y: 510, w: 2600, h: 50 }],
    platforms: [
      { x: 320, y: 400, w: 150, h: 18 },
      { x: 740, y: 320, w: 150, h: 18 },
      { x: 1180, y: 380, w: 160, h: 18 },
      { x: 1600, y: 320, w: 160, h: 18 },
      { x: 2020, y: 400, w: 170, h: 18 },
    ],
    crystals: [[390, 360], [810, 280], [1250, 340], [1670, 280], [2090, 360]],
    monsters: [
      { x: 1050, y: 460, type: 'goblin', hp: 3, speed: 2.4 },
      { x: 1450, y: 270, type: 'spider', hp: 3, speed: 0 },
      { x: 1900, y: 460, type: 'spider', hp: 3, speed: 0 },
    ],
    lava: [], unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2500, y: 440 },
  },
  // 12
  {
    hint: 'Wall jump: прыгни к стене и нажми прыжок, чтобы оттолкнуться',
    width: 2600,
    ground: [
      { x: 0, y: 510, w: 480, h: 50 },
      { x: 640, y: 510, w: 540, h: 50 },
      { x: 1280, y: 510, w: 540, h: 50 },
      { x: 1920, y: 510, w: 680, h: 50 },
    ],
    platforms: [
      { x: 480, y: 250, w: 40, h: 260 },
      { x: 1180, y: 200, w: 40, h: 310 },
      { x: 1820, y: 180, w: 40, h: 330 },
      { x: 330, y: 400, w: 140, h: 18 },
      { x: 880, y: 320, w: 150, h: 18 },
      { x: 1520, y: 280, w: 150, h: 18 },
      { x: 2120, y: 360, w: 150, h: 18 },
    ],
    crystals: [[400, 360], [720, 200], [1360, 160], [1980, 140], [2350, 460]],
    monsters: [{ x: 960, y: 460, type: 'goblin', hp: 3, speed: 2.5 }],
    lava: [
      { x: 480, y: 530, w: 160, h: 20 },
      { x: 1220, y: 530, w: 60, h: 20 },
      { x: 1860, y: 530, w: 60, h: 20 },
    ],
    unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [],
    moving: [{ x: 1280, y: 380, w: 130, h: 18, x1: 1280, x2: 1540, speed: 1.8 }],
    flag: { x: 2500, y: 440 },
  },
  // 13 — кувырок (проём 46 px)
  {
    hint: 'Кувырок (S/↓) — гоблин приседает и проходит под низкими стенами',
    width: 2700,
    ground: [{ x: 0, y: 510, w: 2700, h: 50 }],
    platforms: [
      { x: 400, y: 464, w: 100, h: 46 },
      { x: 920, y: 464, w: 100, h: 46 },
      { x: 1480, y: 464, w: 100, h: 46 },
      { x: 2060, y: 464, w: 100, h: 46 },
      { x: 640, y: 330, w: 150, h: 18 },
      { x: 1180, y: 310, w: 150, h: 18 },
      { x: 1740, y: 310, w: 150, h: 18 },
    ],
    crystals: [[700, 290], [1240, 270], [1800, 270], [2300, 460]],
    monsters: [
      { x: 780, y: 460, type: 'goblin', hp: 3, speed: 2.7 },
      { x: 1380, y: 220, type: 'bat', hp: 2, speed: 1.9 },
    ],
    lava: [{ x: 1150, y: 530, w: 80, h: 20 }],
    unstable: [{ x: 1080, y: 200, w: 50, h: 200 }],
    fireTraps: [{ x: 1900, y: 450, dir: -1, range: 250 }],
    spikes: [{ x: 1360, y: 486, w: 60, h: 24 }],
    saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2600, y: 440 },
  },
  // 14
  {
    hint: 'Пружины подбрасывают высоко! Используй их, чтобы забраться наверх',
    width: 2700,
    ground: [{ x: 0, y: 510, w: 2700, h: 50 }],
    platforms: [
      { x: 340, y: 400, w: 150, h: 18 },
      { x: 700, y: 280, w: 150, h: 18 },
      { x: 1100, y: 220, w: 150, h: 18 },
      { x: 1540, y: 300, w: 150, h: 18 },
      { x: 1980, y: 380, w: 170, h: 18 },
    ],
    crystals: [[410, 360], [770, 240], [1170, 180], [1610, 260], [2050, 340]],
    monsters: [
      { x: 900, y: 460, type: 'goblin', hp: 3, speed: 2.4 },
      { x: 1400, y: 460, type: 'bat', hp: 2, speed: 2.0 },
    ],
    lava: [{ x: 1150, y: 530, w: 200, h: 20 }],
    unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [],
    springs: [
      { x: 520, y: 480, w: 40, h: 30, power: -17 },
      { x: 1700, y: 480, w: 40, h: 30, power: -17 },
    ],
    buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2600, y: 440 },
  },
  // 15
  {
    hint: 'Голем медленный, но живучий и бросает камни',
    width: 2800,
    ground: [{ x: 0, y: 510, w: 2800, h: 50 }],
    platforms: [
      { x: 340, y: 400, w: 150, h: 18 },
      { x: 680, y: 320, w: 150, h: 18 },
      { x: 1040, y: 400, w: 170, h: 18 },
      { x: 1440, y: 340, w: 150, h: 18 },
      { x: 1840, y: 400, w: 170, h: 18 },
    ],
    crystals: [[410, 360], [750, 280], [1120, 360], [1510, 300], [1910, 360]],
    monsters: [
      { x: 900, y: 460, type: 'goblin', hp: 3, speed: 2.4 },
      { x: 1300, y: 460, type: 'golem', hp: 6, speed: 1.2 },
      { x: 2100, y: 460, type: 'goblin', hp: 4, speed: 2.6 },
    ],
    lava: [], unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2700, y: 440 },
  },
  // 16
  {
    hint: 'Пилы вращаются и ездят по рельсам. Перепрыгивай или пережди',
    width: 2800,
    ground: [{ x: 0, y: 510, w: 2800, h: 50 }],
    platforms: [
      { x: 340, y: 400, w: 150, h: 18 },
      { x: 700, y: 320, w: 150, h: 18 },
      { x: 1080, y: 400, w: 170, h: 18 },
      { x: 1500, y: 340, w: 150, h: 18 },
      { x: 1900, y: 400, w: 170, h: 18 },
    ],
    crystals: [[410, 360], [770, 280], [1160, 360], [1570, 300], [1970, 360]],
    monsters: [
      { x: 1250, y: 460, type: 'goblin', hp: 3, speed: 2.4 },
      { x: 2150, y: 460, type: 'goblin', hp: 4, speed: 2.6 },
    ],
    lava: [], unstable: [], fireTraps: [], spikes: [],
    saws: [
      { x: 880, y: 470, r: 26, x1: 880, x2: 1050, speed: 2.4 },
      { x: 1700, y: 470, r: 26, x1: 1700, x2: 1880, speed: 2.6 },
    ],
    rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2700, y: 440 },
  },
  // 17
  {
    hint: 'Призрак исчезает и телепортируется рядом. Будь начеку!',
    width: 2800,
    ground: [{ x: 0, y: 510, w: 2800, h: 50 }],
    platforms: [
      { x: 340, y: 400, w: 150, h: 18 },
      { x: 700, y: 320, w: 150, h: 18 },
      { x: 1080, y: 400, w: 170, h: 18 },
      { x: 1500, y: 340, w: 150, h: 18 },
      { x: 1900, y: 400, w: 170, h: 18 },
    ],
    crystals: [[410, 360], [770, 280], [1160, 360], [1570, 300], [1970, 360]],
    monsters: [
      { x: 900, y: 460, type: 'goblin', hp: 3, speed: 2.5 },
      { x: 1300, y: 220, type: 'ghost', hp: 2, speed: 1.7 },
      { x: 2000, y: 240, type: 'ghost', hp: 2, speed: 1.9 },
    ],
    lava: [], unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2700, y: 440 },
  },
  // 18
  {
    hint: 'Падающие камни (с предупреждением) и кислота',
    width: 2900,
    ground: [
      { x: 0, y: 510, w: 700, h: 50 },
      { x: 860, y: 510, w: 620, h: 50 },
      { x: 1620, y: 510, w: 620, h: 50 },
      { x: 2380, y: 510, w: 520, h: 50 },
    ],
    platforms: [
      { x: 700, y: 250, w: 40, h: 260 },
      { x: 1480, y: 220, w: 40, h: 290 },
      { x: 2240, y: 200, w: 40, h: 310 },
      { x: 400, y: 400, w: 150, h: 18 },
      { x: 1060, y: 300, w: 150, h: 18 },
      { x: 1840, y: 280, w: 150, h: 18 },
      { x: 2520, y: 340, w: 150, h: 18 },
    ],
    crystals: [[470, 360], [1130, 260], [1910, 240], [2590, 300], [2830, 460]],
    monsters: [
      { x: 1200, y: 460, type: 'goblin', hp: 4, speed: 2.7 },
      { x: 1900, y: 460, type: 'golem', hp: 6, speed: 1.3 },
      { x: 2620, y: 460, type: 'goblin', hp: 4, speed: 2.9 },
    ],
    lava: [],
    acid: [
      { x: 700, y: 530, w: 160, h: 20 },
      { x: 1480, y: 530, w: 140, h: 20 },
      { x: 2240, y: 530, w: 140, h: 20 },
    ],
    unstable: [
      { x: 1300, y: 180, w: 50, h: 230 },
      { x: 2100, y: 180, w: 50, h: 230 },
    ],
    fireTraps: [], spikes: [], saws: [],
    rocks: [
      { x: 1200, y: 120, w: 46, h: 46, triggerX: 1080, triggerR: 200 },
      { x: 2400, y: 100, w: 46, h: 46, triggerX: 2300, triggerR: 200 },
    ],
    springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: { x: 2800, y: 440 },
  },
  // 19 — кнопка/дверь + портал + ветер (ИСПРАВЛЕНО)
  {
    hint: 'Кнопка открывает дверь. Портал телепортирует. Ветер сносит',
    width: 3100,
    ground: [
      { x: 0, y: 510, w: 820, h: 50 },
      { x: 980, y: 510, w: 720, h: 50 },
      { x: 1860, y: 510, w: 620, h: 50 },
      { x: 2620, y: 510, w: 480, h: 50 },
    ],
    platforms: [
      { x: 820, y: 230, w: 40, h: 280 },
      { x: 1700, y: 210, w: 40, h: 300 },
      { x: 2480, y: 190, w: 40, h: 320 },
      { x: 440, y: 400, w: 150, h: 18 },
      { x: 1150, y: 300, w: 150, h: 18 },
      { x: 1980, y: 280, w: 150, h: 18 },
      { x: 2740, y: 320, w: 150, h: 18 },
    ],
    crystals: [[510, 360], [1220, 260], [2050, 240], [2810, 280], [3010, 460]],
    monsters: [
      { x: 1280, y: 460, type: 'goblin', hp: 5, speed: 2.9 },
      { x: 2100, y: 460, type: 'golem', hp: 6, speed: 1.4 },
      { x: 2850, y: 460, type: 'goblin', hp: 5, speed: 3.1 },
    ],
    lava: [
      { x: 820, y: 530, w: 160, h: 20 },
      { x: 1700, y: 530, w: 140, h: 20 },
      { x: 2480, y: 530, w: 140, h: 20 },
    ],
    unstable: [
      { x: 1380, y: 160, w: 50, h: 250 },
      { x: 2300, y: 160, w: 50, h: 250 },
    ],
    fireTraps: [
      { x: 1440, y: 450, dir: -1, range: 270 },
      { x: 2520, y: 450, dir: 1, range: 270 },
    ],
    spikes: [
      { x: 620, y: 486, w: 60, h: 24 },
      { x: 1960, y: 486, w: 60, h: 24 },
    ],
    saws: [{ x: 1180, y: 470, r: 26, x1: 1180, x2: 1420, speed: 2.6 }],
    rocks: [{ x: 1620, y: 100, w: 46, h: 46, triggerX: 1500, triggerR: 200 }],
    springs: [],
    buttons: [{ x: 520, y: 494, w: 44, h: 16, pressed: false, doorId: 'd1' }],
    doors: [{ id: 'd1', x: 900, y: 250, w: 40, h: 260, open: false }],
    winds: [{ x: 1600, y: 0, w: 200, h: 510, power: 1.6 }],
    portals: [
      { x: 560, y: 370, w: 34, h: 46, pair: 1 },
      { x: 2800, y: 290, w: 34, h: 46, pair: 1 },
    ],
    moving: [{ x: 1900, y: 380, w: 130, h: 18, x1: 1900, x2: 2120, speed: 1.8 }],
    flag: { x: 3000, y: 440 },
  },
  // 20 — БОСС (4 фазы, HP 20)
  {
    hint: 'Босс: червь. 4 фазы. Бей киркой или бросай. Берегись лавы!',
    width: 1400,
    ground: [{ x: 0, y: 510, w: 1400, h: 50 }],
    platforms: [
      { x: 140, y: 390, w: 150, h: 18 },
      { x: 1110, y: 390, w: 150, h: 18 },
      { x: 520, y: 310, w: 150, h: 18 },
      { x: 730, y: 310, w: 150, h: 18 },
    ],
    crystals: [], monsters: [], lava: [], unstable: [], fireTraps: [], spikes: [], saws: [], rocks: [], springs: [], buttons: [], doors: [], winds: [], portals: [], moving: [],
    flag: null,
    boss: { x: 700, y: 330, hp: 20, maxHp: 20 },
  },
];

// ═══════════════════════════════════════════════════════════════
//  ЗАГРУЗКА УРОВНЯ
// ═══════════════════════════════════════════════════════════════
function loadLevel(idx) {
  levelIndex = idx;
  level = LEVELS[idx - 1];
  camera.x = 0;
  camera.shake = 0;
  gameTime = 0;
  state = 'ready';
  particles = [];
  floatTexts = [];
  projectiles = [];
  minions = [];
  screenFlash.alpha = 0;

  crystals = level.crystals.map(([x, y]) => ({ x, y, r: 11, taken: false, phase: Math.random() * 6 }));
  monsters = level.monsters.map(m => createMonster(m));
  unstableWalls = (level.unstable || []).map(u => ({ ...u, timer: 0, fallen: false, crumble: 0, respawnTimer: 0, y0: u.y }));
  fireTraps = (level.fireTraps || []).map(f => ({ ...f, timer: Math.random() * 600, state: 'idle' }));
  spikes = (level.spikes || []).map(s => ({ ...s }));
  saws = (level.saws || []).map(s => ({ ...s, dir: 1 }));
  fallingRocks = (level.rocks || []).map(r => ({ ...r, state: 'idle', vy: 0, y0: r.y, timer: 0 }));
  springs = (level.springs || []).map(s => ({ ...s, anim: 0 }));
  buttons = (level.buttons || []).map(b => ({ ...b, pressed: false }));
  doors = (level.doors || []).map(d => ({ ...d, open: false, openT: 0 }));
  windZones = (level.winds || []).map(w => ({ ...w }));
  portals = (level.portals || []).map(p => ({ ...p, cooldown: 0 }));
  movingPlatforms = (level.moving || []).map(m => ({ ...m, dir: 1 }));
  flag = level.flag ? { ...level.flag, w: 40, h: 80, opened: false } : null;
  boss = level.boss ? createBoss(level.boss) : null;

  backgroundDust = [];
  for (let i = 0; i < 70; i++) {
    backgroundDust.push({
      x: Math.random() * level.width,
      y: Math.random() * H,
      r: 1 + Math.random() * 2,
      speed: 0.2 + Math.random() * 0.6,
      alpha: 0.08 + Math.random() * 0.22,
    });
  }
  ambientFlies = [];
  for (let i = 0; i < 12; i++) {
    ambientFlies.push({
      x: Math.random() * level.width,
      y: 200 + Math.random() * 250,
      phase: Math.random() * 6,
      speed: 0.02 + Math.random() * 0.04,
    });
  }

  player.spawnX = 80;
  player.spawnY = 420;
  resetPlayer();

  document.getElementById('levelLabel').textContent = `Уровень ${idx}`;
  document.getElementById('levelHint').textContent = level.hint || '';
  document.getElementById('bossBar').classList.add('hidden');
  if (boss) document.getElementById('bossBar').classList.remove('hidden');

  updateHUD();
  showOverlay(`Уровень ${idx}`, level.hint || 'Собери кристаллы и дойди до флага', 'Старт', () => {
    state = 'playing';
    hideOverlay();
  });
}

function resetPlayer() {
  player.x = player.spawnX;
  player.y = player.spawnY;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.coyote = 0;
  player.jumpBuffer = 0;
  player.jumpHold = 0;
  player.jumpHeld = false;
  player.jumpCount = 0;
  player.wallDir = 0;
  player.facing = 1;
  player.rolling = 0;
  player.invuln = 20;
  player.attackTimer = 0;
  player.attackCooldown = 0;
  player.dashTimer = 0;
  player.dashCooldown = 0;
  player.pickaxeHeld = true;
  player.thrown = null;
  player.dead = false;
  player.anim = 0;
  player.slowTimer = 0;
  player.hurtFlash = 0;
  player.landTimer = 0;
}

function createMonster(m) {
  const base = {
    x: m.x, y: m.y, w: 30, h: 34,
    vx: 0, vy: 0,
    hp: m.hp, maxHp: m.hp,
    speed: m.speed,
    type: m.type,
    dir: Math.random() < 0.5 ? -1 : 1,
    alive: true,
    hitTimer: 0,
    anim: Math.random() * 100,
    state: 'patrol',
    stateTimer: 0,
    shootTimer: 60 + Math.random() * 120,
    floatPhase: Math.random() * Math.PI * 2,
    aggro: false,
    aggroTimer: 0,
    lastX: m.x, lastY: m.y,
    isMinion: false,
    onGround: false,
  };
  if (m.type === 'bat') { base.w = 30; base.h = 24; }
  if (m.type === 'spider') { base.w = 36; base.h = 28; base.speed = 0; }
  if (m.type === 'golem') { base.w = 46; base.h = 52; }
  if (m.type === 'ghost') { base.w = 32; base.h = 40; }
  return base;
}

function createMinion(x, y) {
  return {
    x, y, w: 24, h: 20,
    vx: 0, vy: 0,
    hp: 1, maxHp: 1,
    speed: 2.4,
    type: 'minion',
    dir: 1,
    alive: true,
    hitTimer: 0,
    anim: 0,
    state: 'chase',
    stateTimer: 0,
    isMinion: true,
    onGround: false,
  };
}

function createBoss(b) {
  return {
    x: b.x, y: b.y,
    hp: b.hp, maxHp: b.maxHp,
    state: 'idle',
    timer: 0,
    dir: 1,
    vy: 0,
    hitTimer: 0,
    lava: [],
    burrowCooldown: 200,
    phase: 1,
    mouthOpen: 0,
    minionCooldown: 180,
  };
}

// ═══════════════════════════════════════════════════════════════
//  ОБНОВЛЕНИЕ
// ═══════════════════════════════════════════════════════════════
function update() {
  const now = performance.now();
  dt = Math.min((now - lastTime) / 16.6667, 3);
  lastTime = now;

  if (state !== 'playing') {
    updateParticles();
    updateFloatTexts();
    return;
  }

  gameTime += dt;
  updateBackground();
  updatePlayer();
  updateThrownPickaxe();
  updateMonsters();
  updateMinions();
  updateBoss();
  updateProjectiles();
  updateUnstableWalls();
  updateFireTraps();
  updateSpikes();
  updateSaws();
  updateFallingRocks();
  updateSprings();
  updateButtons();
  updateDoors();
  updateWind();
  updatePortals();
  updateMovingPlatforms();
  updateHazards();
  updateCrystals();
  updateFlag();
  updateParticles();
  updateFloatTexts();
  updateCamera();
  updateDashIndicator();
  if (screenFlash.alpha > 0) screenFlash.alpha -= dt * 0.05;
  if (player.hurtFlash > 0) player.hurtFlash -= dt * 0.05;
  if (player.landTimer > 0) player.landTimer -= dt;
}

function updateBackground() {
  for (const d of backgroundDust) {
    d.x -= d.speed * dt;
    if (d.x < -10) d.x = level.width + 10;
  }
  for (const f of ambientFlies) {
    f.phase += f.speed * dt;
    f.x += Math.cos(f.phase) * 0.4 * dt;
    f.y += Math.sin(f.phase * 1.3) * 0.4 * dt;
  }
}
function updateCamera() {
  const targetX = clamp(player.x + player.w / 2 - W / 2, 0, Math.max(0, level.width - W));
  camera.x += (targetX - camera.x) * 0.14 * dt;
  if (camera.shake > 0) camera.shake -= dt;
}

// ─── ФИЗИКА ИГРОКА ────────────────────────────────────────────
function getSolids() {
  const list = [];
  for (const g of (level.ground || [])) list.push(g);
  for (const p of (level.platforms || [])) list.push(p);
  for (const w of unstableWalls) if (!w.fallen) list.push({ x: w.x, y: w.y, w: w.w, h: w.h });
  for (const d of doors) if (!d.open) list.push({ x: d.x, y: d.y, w: d.w, h: d.h });
  for (const m of movingPlatforms) list.push({ x: m.x, y: m.y, w: m.w, h: m.h, moving: m });
  return list;
}

function updatePlayer() {
  const p = player;
  if (p.dead) return;

  const wantLeft = keys['KeyA'] || keys['ArrowLeft'];
  const wantRight = keys['KeyD'] || keys['ArrowRight'];
  const wantJump = keys['KeyW'] || keys['ArrowUp'] || keys['Space'];

  const slowMul = p.slowTimer > 0 ? 0.5 : 1;

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.vx = p.dashDir * DASH_SPEED;
    p.vy = 0;
    if (Math.random() < 0.5) spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#22d3ee', 2);
  } else {
    if (p.rolling > 0) {
      p.vx = p.facing * ROLL_SPEED;
      p.rolling -= dt;
    } else {
      if (wantLeft && !wantRight) { p.vx = -WALK_SPEED * slowMul; p.facing = -1; }
      else if (wantRight && !wantLeft) { p.vx = WALK_SPEED * slowMul; p.facing = 1; }
      else { p.vx *= Math.pow(0.7, dt); if (Math.abs(p.vx) < 0.1) p.vx = 0; }
    }
  }

  // Прыжок
  if (p.jumpBuffer > 0) {
    if (p.onGround || p.coyote > 0) {
      p.vy = JUMP_VEL_SHORT;
      p.onGround = false;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.jumpHeld = wantJump;
      p.jumpHold = 0;
      p.jumpCount = 1;
      spawnParticles(p.x + p.w / 2, p.y + p.h, '#94a3b8', 6);
    } else if (p.wallDir !== 0) {
      p.vy = WALL_JUMP_Y;
      p.vx = -p.wallDir * WALL_JUMP_X;
      p.facing = -p.wallDir;
      p.wallDir = 0;
      p.jumpBuffer = 0;
      p.jumpHeld = wantJump;
      p.jumpHold = 0;
      p.jumpCount = 1;
      spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#22d3ee', 8);
    }
  }

  if (p.jumpHeld && wantJump && p.vy < 0 && p.jumpHold < JUMP_HOLD_MAX) {
    p.jumpHold += dt;
    p.vy += (JUMP_VEL_LONG - JUMP_VEL_SHORT) / JUMP_HOLD_MAX * dt;
  }
  if (!wantJump) p.jumpHeld = false;

  if (p.dashTimer <= 0) {
    p.vy += GRAVITY * dt;
    if (p.vy > MAX_FALL) p.vy = MAX_FALL;
  }

  const hb = getPlayerHitbox();
  const leftTouch = probeWallBox(hb, -1);
  const rightTouch = probeWallBox(hb, 1);
  p.wallDir = 0;
  if (!p.onGround && p.vy > -2 && p.dashTimer <= 0 && p.rolling <= 0) {
    if (leftTouch && wantLeft) p.wallDir = -1;
    else if (rightTouch && wantRight) p.wallDir = 1;
  }

  if (p.wallDir !== 0 && p.vy > WALL_SLIDE_MAX) {
    p.vy = WALL_SLIDE_MAX;
    if (Math.random() < 0.4) spawnParticles(p.x + (p.wallDir < 0 ? 0 : p.w), p.y + p.h / 2, '#64748b', 2);
  }

  // Движение X
  p.x += p.vx * dt;
  for (const s of getSolids()) {
    if (rectsOverlap(getPlayerHitbox(), s)) {
      if (p.vx > 0) p.x = s.x - p.w;
      else if (p.vx < 0) p.x = s.x + s.w;
      p.vx = 0;
    }
  }

  // Движение Y
  const wasGround = p.onGround;
  p.y += p.vy * dt;
  p.onGround = false;
  for (const s of getSolids()) {
    if (rectsOverlap(getPlayerHitbox(), s)) {
      if (p.vy > 0) {
        p.y = s.y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.jumpCount = 0;
        if (s.moving) p.x += s.moving.dir * s.moving.speed * dt;
      } else if (p.vy < 0) {
        p.y = s.y + s.h;
        p.vy = 0;
      }
    }
  }
  if (!wasGround && p.onGround) {
    p.landTimer = 8;
    spawnParticles(p.x + p.w / 2, p.y + p.h, '#94a3b8', 4);
  }

  if (p.onGround) p.coyote = COYOTE;
  else if (p.coyote > 0) p.coyote -= dt;
  if (p.jumpBuffer > 0) p.jumpBuffer -= dt;

  p.x = clamp(p.x, 0, level.width - p.w);
  if (p.y > H + 300) killPlayer();

  if (p.invuln > 0) p.invuln -= dt;
  if (p.attackTimer > 0) p.attackTimer -= dt;
  if (p.attackCooldown > 0) p.attackCooldown -= dt;
  if (p.dashCooldown > 0) p.dashCooldown -= dt;
  if (p.slowTimer > 0) p.slowTimer -= dt;
  p.anim += dt * 0.25;

  if (p.onGround && Math.abs(p.vx) > 1 && Math.random() < 0.15) {
    spawnParticles(p.x + p.w / 2, p.y + p.h, '#64748b', 1);
  }

  for (const s of springs) {
    if (rectsOverlap(getPlayerHitbox(), { x: s.x, y: s.y, w: s.w, h: s.h }) && p.vy > 0) {
      p.vy = s.power;
      p.jumpCount = 0;
      s.anim = 12;
      spawnParticles(s.x + s.w / 2, s.y, '#4ade80', 8);
    }
  }
}

function probeWall(p, dir) { return probeWallBox(p, dir); }
function probeWallBox(hb, dir) {
  const probe = { x: hb.x + (dir > 0 ? hb.w : -3), y: hb.y + 4, w: 3, h: Math.max(4, hb.h - 8) };
  return getSolids().some(s => rectsOverlap(probe, s));
}

function tryRoll() {
  if (state !== 'playing' || player.rolling > 0 || !player.onGround) return;
  player.rolling = ROLL_TIME;
  player.vx = player.facing * ROLL_SPEED;
  spawnParticles(player.x + player.w / 2, player.y + player.h, '#94a3b8', 6);
}

function tryDash() {
  if (state !== 'playing' || player.dashCooldown > 0 || player.dashTimer > 0) return;
  player.dashTimer = DASH_TIME;
  player.dashCooldown = DASH_COOLDOWN;
  player.dashDir = player.facing;
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#22d3ee', 12);
}

function updateDashIndicator() {
  const fill = document.getElementById('dashFill');
  if (!fill) return;
  const ratio = 1 - player.dashCooldown / DASH_COOLDOWN;
  fill.style.width = Math.max(0, Math.min(1, ratio)) * 100 + '%';
}

// ═══════════════════════════════════════════════════════════════
//  БОЙ
// ═══════════════════════════════════════════════════════════════
function tryMeleeAttack() {
  if (state !== 'playing' || !player.pickaxeHeld || player.attackCooldown > 0) return;
  player.attackTimer = 14;
  player.attackCooldown = 22;

  const range = 56;
  const hb = getPlayerHitbox();
  const hitbox = {
    x: player.facing > 0 ? hb.x + hb.w : hb.x - range,
    y: hb.y + 2,
    w: range,
    h: hb.h - 4,
  };

  for (const m of monsters) {
    if (!m.alive) continue;
    if (rectsOverlap(hitbox, m)) damageMonster(m, 2);
  }
  for (const m of minions) {
    if (!m.alive) continue;
    if (rectsOverlap(hitbox, m)) damageMinion(m, 2);
  }
  if (boss && boss.hp > 0 && boss.state !== 'burrow') {
    const bBox = { x: boss.x - 44, y: boss.y - 44, w: 88, h: 88 };
    if (rectsOverlap(hitbox, bBox)) damageBoss(1);
  }
}

function tryThrowPickaxe() {
  if (state !== 'playing' || !player.pickaxeHeld || player.thrown) return;
  player.pickaxeHeld = false;

  let dx = player.facing, dy = -0.15;
  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;
  const mdx = mouse.x - cx;
  const mdy = mouse.y - cy;
  const len = Math.hypot(mdx, mdy);
  if (len > 8) { dx = mdx / len; dy = mdy / len; }

  player.thrown = {
    x: cx, y: cy,
    vx: dx * 15, vy: dy * 15 - 2.5,
    w: 20, h: 12,
    life: 90,
    spin: 0,
    hit: new Set(),
    returning: false,
  };
}

function updateThrownPickaxe() {
  if (!player.thrown) return;
  const t = player.thrown;
  if (t.returning) {
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    const dx = cx - t.x, dy = cy - t.y;
    const len = Math.hypot(dx, dy) || 1;
    t.vx += (dx / len) * 2.5 * dt;
    t.vy += (dy / len) * 2.5 * dt;
    t.vx *= 0.92; t.vy *= 0.92;
    if (len < 26) { player.thrown = null; player.pickaxeHeld = true; return; }
  } else {
    t.vy += 0.4 * dt;
  }
  t.x += t.vx * dt;
  t.y += t.vy * dt;
  t.spin += 0.45 * dt;
  t.life -= dt;

  const box = { x: t.x - t.w / 2, y: t.y - t.h / 2, w: t.w, h: t.h };
  for (const m of monsters) {
    if (!m.alive || t.hit.has(m)) continue;
    if (rectsOverlap(box, m)) {
      t.hit.add(m);
      damageMonster(m, 1);
      if (!t.returning && t.life < 70) t.returning = true;
    }
  }
  for (const m of minions) {
    if (!m.alive || t.hit.has(m)) continue;
    if (rectsOverlap(box, m)) {
      t.hit.add(m);
      damageMinion(m, 1);
      if (!t.returning && t.life < 70) t.returning = true;
    }
  }
  if (boss && boss.hp > 0 && boss.state !== 'burrow' && !t.hit.has(boss)) {
    const bBox = { x: boss.x - 44, y: boss.y - 44, w: 88, h: 88 };
    if (rectsOverlap(box, bBox)) {
      t.hit.add(boss);
      damageBoss(1);
      if (!t.returning) t.returning = true;
    }
  }
  if (!t.returning) {
    for (const s of getSolids()) {
      if (rectsOverlap(box, s)) {
        t.returning = true;
        t.vx = -t.vx * 0.4;
        t.vy = -Math.abs(t.vy) * 0.4;
        break;
      }
    }
  }
  if (t.life <= 0) t.returning = true;
  if (t.y > H + 200) { player.thrown = null; player.pickaxeHeld = true; }
}

function damageMonster(m, dmg) {
  m.hp -= dmg;
  m.hitTimer = 10;
  m.aggro = true;
  m.aggroTimer = 120;
  // При получении урона монстр-гоблин сразу переходит в рывок
  if (m.type === 'goblin' && m.alive) {
    m.state = 'dash';
    m.stateTimer = 0;
    const px = player.x + player.w / 2;
    m.dir = px > m.x ? 1 : -1;
  }
  spawnParticles(m.x + m.w / 2, m.y + m.h / 2, '#f97316', 8);
  addFloatText(m.x + m.w / 2, m.y - 6, `-${dmg}`, '#fbbf24');
  camera.shake = 4;
  if (m.hp <= 0) {
    m.alive = false;
    spawnParticles(m.x + m.w / 2, m.y + m.h / 2, '#facc15', 16);
    addFloatText(m.x + m.w / 2, m.y - 6, 'Убит!', '#4ade80');
  }
}

function damageMinion(m, dmg) {
  m.hp -= dmg;
  m.hitTimer = 8;
  spawnParticles(m.x + m.w / 2, m.y + m.h / 2, '#f97316', 6);
  if (m.hp <= 0) {
    m.alive = false;
    spawnParticles(m.x + m.w / 2, m.y + m.h / 2, '#facc15', 12);
  }
}

function damageBoss(dmg) {
  boss.hp -= dmg;
  boss.hitTimer = 12;
  camera.shake = 8;
  spawnParticles(boss.x, boss.y, '#f97316', 14);
  addFloatText(boss.x, boss.y - 50, `-${dmg}`, '#fbbf24');
  updateBossBar();
  const ratio = boss.hp / boss.maxHp;
  if (ratio <= 0.75 && boss.phase === 1) { boss.phase = 2; screenFlash.color = '#fbbf24'; screenFlash.alpha = 0.4; camera.shake = 14; }
  if (ratio <= 0.5 && boss.phase === 2) { boss.phase = 3; screenFlash.color = '#f97316'; screenFlash.alpha = 0.5; camera.shake = 16; }
  if (ratio <= 0.25 && boss.phase === 3) { boss.phase = 4; screenFlash.color = '#ef4444'; screenFlash.alpha = 0.6; camera.shake = 18; }
  if (boss.hp <= 0) {
    for (let i = 0; i < 60; i++) spawnParticles(boss.x + rand(-80, 80), boss.y + rand(-80, 80), '#fbbf24', 2);
    winLevel();
  }
}

function updateBossBar() {
  const fill = document.getElementById('bossFill');
  const phase = document.getElementById('bossPhase');
  if (!fill || !boss) return;
  fill.style.width = Math.max(0, (boss.hp / boss.maxHp) * 100) + '%';
  if (phase) phase.textContent = `Фаза ${boss.phase}`;
}

// ═══════════════════════════════════════════════════════════════
//  МОНСТРЫ
// ═══════════════════════════════════════════════════════════════
function updateMonsters() {
  for (const m of monsters) {
    if (!m.alive) continue;
    if (m.hitTimer > 0) m.hitTimer -= dt;
    m.anim += dt * 0.2;
    m.stateTimer += dt;
    if (m.aggroTimer > 0) {
      m.aggroTimer -= dt;
      if (m.aggroTimer <= 0) {
        m.aggro = false;
        m.state = 'patrol';
        m.stateTimer = 0;
      }
    }

    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const mx = m.x + m.w / 2;
    const my = m.y + m.h / 2;
    const d = dist(px, py, mx, my);

    switch (m.type) {
      case 'goblin': updateGoblin(m, px, py, d); break;
      case 'bat': updateBat(m, px, py, d); break;
      case 'spider': updateSpider(m, px, py, d); break;
      case 'golem': updateGolem(m, px, py, d); break;
      case 'ghost': updateGhost(m, px, py, d); break;
    }

    const pBox = getPlayerHitbox();
    if (player.invuln <= 0 && rectsOverlap(pBox, m)) {
      if (player.rolling > 0) damageMonster(m, 1);
      else if (player.dashTimer > 0) damageMonster(m, 1);
      else killPlayer();
    }
  }
}

function updateMinions() {
  for (const m of minions) {
    if (!m.alive) continue;
    if (m.hitTimer > 0) m.hitTimer -= dt;
    m.anim += dt * 0.2;
    m.stateTimer += dt;

    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const dx = px - (m.x + m.w / 2);
    const dy = py - (m.y + m.h / 2);
    const len = Math.hypot(dx, dy) || 1;

    m.vx = (dx / len) * m.speed;
    if (m.onGround && Math.random() < 0.02) m.vy = -9;

    m.vy += GRAVITY * dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.onGround = false;
    for (const s of getSolids()) {
      if (rectsOverlap(m, s)) {
        if (m.vy > 0) { m.y = s.y - m.h; m.vy = 0; m.onGround = true; }
        else if (m.vy < 0) { m.y = s.y + s.h; m.vy = 0; }
      }
    }

    const pBox = getPlayerHitbox();
    if (player.invuln <= 0 && rectsOverlap(pBox, m)) {
      if (player.rolling > 0 || player.dashTimer > 0) damageMinion(m, 1);
      else killPlayer();
    }
  }
}

function updateGoblin(m, px, py, d) {
  if (d < 280 && !m.aggro) {
    m.aggro = true;
    m.state = 'alert';
    m.stateTimer = 0;
    m.aggroTimer = 180;
  }
  if (m.aggro) {
    if (m.state === 'alert') {
      if (m.stateTimer > 24) {
        m.state = 'dash';
        m.stateTimer = 0;
        m.dir = px > m.x ? 1 : -1;
      }
    } else if (m.state === 'dash') {
      m.x += m.dir * m.speed * 2.6 * dt;
      if (m.stateTimer > 42 || d > 380) {
        m.state = 'patrol';
        m.stateTimer = 0;
        m.aggroTimer = Math.min(m.aggroTimer, 60);
      }
    }
  } else {
    m.x += m.dir * m.speed * dt;
    const probe = { x: m.x + (m.dir > 0 ? m.w : -4), y: m.y + 6, w: 4, h: m.h - 12 };
    if (getSolids().some(s => rectsOverlap(probe, s)) || m.x < 0 || m.x + m.w > level.width) m.dir *= -1;
  }
  m.vy += GRAVITY * dt;
  m.y += m.vy * dt;
  for (const s of getSolids()) {
    if (rectsOverlap(m, s)) {
      if (m.vy > 0) { m.y = s.y - m.h; m.vy = 0; }
      else if (m.vy < 0) { m.y = s.y + s.h; m.vy = 0; }
    }
  }
}

function updateBat(m, px, py, d) {
  m.floatPhase += dt * 0.08;
  if (m.state === 'patrol') {
    const tx = px + Math.cos(m.floatPhase) * 100;
    const ty = py - 90 + Math.sin(m.floatPhase * 1.7) * 40;
    const dx = tx - m.x, dy = ty - m.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = m.speed * (d < 320 ? 1.5 : 1.0);
    m.x += (dx / len) * speed * dt;
    m.y += (dy / len) * speed * dt;
    if (d < 240 && m.stateTimer > 80) { m.state = 'swoop'; m.stateTimer = 0; }
    if (Math.random() < 0.12) spawnParticles(m.x + m.w / 2, m.y + m.h / 2, '#a78bfa', 1);
  } else if (m.state === 'swoop') {
    const dx = px - m.x, dy = py - m.y;
    const len = Math.hypot(dx, dy) || 1;
    m.x += (dx / len) * m.speed * 3.4 * dt;
    m.y += (dy / len) * m.speed * 3.4 * dt;
    if (m.stateTimer > 45) { m.state = 'rest'; m.stateTimer = 0; }
  } else if (m.state === 'rest') {
    m.y += 0.5 * dt;
    if (m.stateTimer > 50) { m.state = 'patrol'; m.stateTimer = 0; }
  }
}

function updateSpider(m, px, py, d) {
  m.shootTimer -= dt;
  if (d < 420 && m.shootTimer <= 0) {
    m.shootTimer = 100;
    const dx = px - (m.x + m.w / 2);
    const dy = py - (m.y + m.h / 2);
    const len = Math.hypot(dx, dy) || 1;
    projectiles.push({
      x: m.x + m.w / 2, y: m.y + m.h / 2,
      vx: (dx / len) * 6.0, vy: (dy / len) * 6.0,
      r: 7, life: 180, color: '#e2e8f0', type: 'web',
    });
  }
  m.vy += GRAVITY * dt;
  m.y += m.vy * dt;
  for (const s of getSolids()) {
    if (rectsOverlap(m, s) && m.vy > 0) { m.y = s.y - m.h; m.vy = 0; }
  }
}

function updateGolem(m, px, py, d) {
  if (d < 480) {
    m.dir = px > m.x ? 1 : -1;
    m.x += m.dir * m.speed * dt;
    if (Math.random() < 0.015) camera.shake = 3;
    m.shootTimer -= dt;
    if (m.shootTimer <= 0 && d < 420) {
      m.shootTimer = 140;
      const dx = px - (m.x + m.w / 2);
      const dy = py - (m.y + m.h / 2);
      const len = Math.hypot(dx, dy) || 1;
      projectiles.push({
        x: m.x + m.w / 2, y: m.y + m.h / 2 - 10,
        vx: (dx / len) * 6.2, vy: (dy / len) * 6.2 - 3,
        r: 9, life: 200, color: '#94a3b8', type: 'rock', gravity: true,
      });
    }
  }
  m.vy += GRAVITY * dt;
  m.y += m.vy * dt;
  for (const s of getSolids()) {
    if (rectsOverlap(m, s) && m.vy > 0) { m.y = s.y - m.h; m.vy = 0; }
  }
}

function updateGhost(m, px, py, d) {
  m.floatPhase += dt * 0.06;
  if (m.state === 'patrol') {
    const dx = px - m.x, dy = py - m.y;
    const len = Math.hypot(dx, dy) || 1;
    let speed = m.speed;
    if (d < 180) speed = -m.speed * 0.7;
    m.x += (dx / len) * speed * dt + Math.cos(m.floatPhase) * 0.6 * dt;
    m.y += (dy / len) * speed * dt + Math.sin(m.floatPhase) * 0.6 * dt;
    if (m.stateTimer > 160 && d < 420) {
      m.state = 'vanish';
      m.stateTimer = 0;
      m.lastX = m.x;
      m.lastY = m.y;
    }
  } else if (m.state === 'vanish') {
    if (m.stateTimer > 30) {
      m.x = px + (Math.random() < 0.5 ? -140 : 140);
      m.y = py - 40;
      m.state = 'appear';
      m.stateTimer = 0;
    }
  } else if (m.state === 'appear') {
    if (m.stateTimer > 30) { m.state = 'patrol'; m.stateTimer = 0; }
  }
}

// ═══════════════════════════════════════════════════════════════
//  БОСС (4 ФАЗЫ)
// ═══════════════════════════════════════════════════════════════
function updateBoss() {
  if (!boss || boss.hp <= 0) return;
  const b = boss;
  if (b.hitTimer > 0) b.hitTimer -= dt;
  b.timer += dt;
  b.mouthOpen = Math.max(0, b.mouthOpen - dt * 0.05);

  const px = player.x + player.w / 2;
  const py = player.y + player.h / 2;

  const speedMul = b.phase === 1 ? 1 : b.phase === 2 ? 1.3 : b.phase === 3 ? 1.6 : 2.0;
  const spitInterval = b.phase === 1 ? 85 : b.phase === 2 ? 70 : b.phase === 3 ? 55 : 42;
  const burrowInterval = b.phase === 1 ? 240 : b.phase === 2 ? 190 : b.phase === 3 ? 150 : 110;
  const lavaCount = b.phase === 1 ? 1 : b.phase === 2 ? 2 : b.phase === 3 ? 3 : 5;

  switch (b.state) {
    case 'idle': {
      b.x += b.dir * 1.4 * speedMul * dt;
      if (b.x < 180) b.dir = 1;
      if (b.x > level.width - 180) b.dir = -1;

      if (b.timer > spitInterval) {
        b.timer = 0;
        b.mouthOpen = 1;
        for (let i = 0; i < lavaCount; i++) {
          const angleOffset = (i - (lavaCount - 1) / 2) * 0.22;
          const dx = px - b.x;
          const dy = py - b.y;
          const baseAngle = Math.atan2(dy, dx) + angleOffset;
          const sp = 7.4 + (b.phase - 1) * 0.4;
          b.lava.push({
            x: b.x, y: b.y - 20,
            vx: Math.cos(baseAngle) * sp,
            vy: Math.sin(baseAngle) * sp - 1.2,
            r: 12, life: 150,
          });
        }
        camera.shake = 4;
      }

      if (b.phase >= 3) {
        b.minionCooldown -= dt;
        if (b.minionCooldown <= 0 && minions.length < 3) {
          b.minionCooldown = 160;
          for (let i = 0; i < 2; i++) {
            const mx = clamp(px + (i === 0 ? -200 : 200), 100, level.width - 100);
            minions.push(createMinion(mx, 100));
            spawnParticles(mx, 100, '#7c3aed', 10);
          }
        }
      }

      b.burrowCooldown -= dt;
      if (b.burrowCooldown <= 0) {
        b.state = 'burrow';
        b.timer = 0;
        b.vy = 0;
        b.burrowCooldown = burrowInterval;
      }
      break;
    }
    case 'burrow': {
      b.y += 5 * dt;
      if (b.y > 640) {
        b.state = 'emerge';
        b.timer = 0;
        b.y = 640;
        b.vy = -17;
        const offset = (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 120);
        b.x = clamp(px + offset, 200, level.width - 200);
      }
      break;
    }
    case 'emerge': {
      b.vy += 0.75 * dt;
      b.y += b.vy * dt;
      if (b.vy > 0 && b.y >= 340) {
        b.y = 340;
        b.vy = 0;
        b.state = 'idle';
        b.timer = 0;
        camera.shake = 10;
        for (let i = 0; i < 20; i++) spawnParticles(b.x + rand(-60, 60), 510, '#94a3b8', 2);
      }
      break;
    }
  }

  for (let i = b.lava.length - 1; i >= 0; i--) {
    const l = b.lava[i];
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    l.vy += 0.38 * dt;
    l.life -= dt;
    if (player.invuln <= 0 && Math.hypot(player.x + player.w/2 - l.x, player.y + player.h/2 - l.y) < l.r + 14) killPlayer();
    if (l.life <= 0 || l.y > H + 60) b.lava.splice(i, 1);
  }

  const pBox = getPlayerHitbox();
  if (player.invuln <= 0 && rectsOverlap(pBox, { x: b.x - 40, y: b.y - 40, w: 80, h: 80 })) {
    if (player.rolling > 0 || player.dashTimer > 0) { /* неуязвим */ }
    else killPlayer();
  }
}

// ═══════════════════════════════════════════════════════════════
//  ЛОВУШКИ И МЕХАНИКИ
// ═══════════════════════════════════════════════════════════════
function updateProjectiles() {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.gravity) p.vy += 0.25 * dt;
    p.life -= dt;
    const pBox = getPlayerHitbox();
    const hitPlayer = player.invuln <= 0 && dist(p.x, p.y, pBox.x + pBox.w/2, pBox.y + pBox.h/2) < p.r + 14;
    if (hitPlayer) {
      if (p.type === 'web') {
        player.slowTimer = 120;
        spawnParticles(p.x, p.y, '#e2e8f0', 10);
        addFloatText(player.x, player.y - 10, 'Замедлен!', '#e2e8f0');
        projectiles.splice(i, 1);
        continue;
      } else {
        killPlayer();
      }
    }
    if (p.life <= 0) projectiles.splice(i, 1);
  }
}

function updateUnstableWalls() {
  for (const w of unstableWalls) {
    if (w.fallen) {
      w.respawnTimer -= dt;
      if (w.respawnTimer <= 0) {
        w.fallen = false;
        w.timer = 0;
        w.y = w.y0;
        spawnParticles(w.x + w.w/2, w.y + w.h/2, '#64748b', 12);
      }
      continue;
    }
    const cx = w.x + w.w / 2;
    const cy = w.y + w.h / 2;
    const pBox = getPlayerHitbox();
    const d = dist(cx, cy, pBox.x + pBox.w/2, pBox.y + pBox.h/2);
    if (d < 120) {
      w.timer += dt;
      w.crumble = Math.min(1, w.timer / 35);
      if (Math.random() < 0.35) spawnParticles(w.x + rand(0, w.w), w.y + rand(0, w.h), '#94a3b8', 1);
      if (w.timer > 35) {
        w.fallen = true;
        w.respawnTimer = 180;
        spawnParticles(cx, cy, '#94a3b8', 24);
        camera.shake = 6;
        if (rectsOverlap(pBox, { x: w.x, y: w.y + w.h - 24, w: w.w, h: 24 })) killPlayer();
      }
    } else if (w.timer > 0) {
      w.timer -= dt * 0.5;
      if (w.timer < 0) w.timer = 0;
      w.crumble = Math.min(1, w.timer / 35);
    }
  }
}

function updateFireTraps() {
  for (const f of fireTraps) {
    f.timer += dt;
    const cycle = 600;
    if (f.timer > cycle) f.timer = 0;
    if (f.timer < 100) f.state = 'charge';
    else if (f.timer < 220) f.state = 'fire';
    else f.state = 'idle';

    if (f.state === 'fire') {
      const flame = { x: f.dir > 0 ? f.x + 6 : f.x - f.range, y: f.y - 12, w: f.range, h: 28 };
      if (player.invuln <= 0 && rectsOverlap(getPlayerHitbox(), flame)) killPlayer();
    }
  }
}

function updateSpikes() {
  const pBox = getPlayerHitbox();
  for (const s of spikes) {
    if (player.invuln <= 0 && rectsOverlap(pBox, s)) killPlayer();
  }
}

function updateSaws() {
  const pBox = getPlayerHitbox();
  for (const s of saws) {
    s.x += s.dir * s.speed * dt;
    if (s.x > s.x2) { s.x = s.x2; s.dir = -1; }
    if (s.x < s.x1) { s.x = s.x1; s.dir = 1; }
    if (player.invuln <= 0 && dist(s.x, s.y, pBox.x + pBox.w/2, pBox.y + pBox.h/2) < s.r + 14) killPlayer();
  }
}

function updateFallingRocks() {
  const pBox = getPlayerHitbox();
  for (const r of fallingRocks) {
    if (r.state === 'idle') {
      if (Math.abs(player.x - r.triggerX) < r.triggerR) { r.state = 'warn'; r.timer = 35; }
    } else if (r.state === 'warn') {
      r.timer -= dt;
      if (r.timer <= 0) { r.state = 'fall'; r.vy = 0; }
    } else if (r.state === 'fall') {
      r.vy += GRAVITY * dt;
      r.y += r.vy * dt;
      if (rectsOverlap(pBox, r) && player.invuln <= 0) killPlayer();
      for (const s of getSolids()) {
        if (rectsOverlap(r, s)) {
          r.state = 'broken';
          spawnParticles(r.x + r.w/2, r.y + r.h/2, '#94a3b8', 16);
          camera.shake = 4;
        }
      }
    }
  }
}

function updateSprings() {
  for (const s of springs) if (s.anim > 0) s.anim -= dt;
}

function updateButtons() {
  const pBox = getPlayerHitbox();
  for (const b of buttons) {
    const wasPressed = b.pressed;
    const hitbox = { x: b.x - 6, y: b.y - 10, w: b.w + 12, h: b.h + 14 };
    b.pressed = rectsOverlap(pBox, hitbox);
    if (b.pressed && !wasPressed) {
      spawnParticles(b.x + b.w/2, b.y, '#4ade80', 12);
      addFloatText(b.x + b.w/2, b.y - 20, 'Дверь открыта!', '#4ade80');
      for (const d of doors) if (d.id === b.doorId) d.open = true;
    }
  }
}

function updateDoors() {
  for (const d of doors) if (d.open && d.openT < 1) d.openT += dt * 0.05;
}

function updateWind() {
  const pBox = getPlayerHitbox();
  for (const w of windZones) {
    if (rectsOverlap(pBox, w)) {
      player.vx += w.power * dt;
      if (Math.random() < 0.3) spawnParticles(player.x, player.y + player.h / 2, '#e0f2fe', 1);
    }
  }
}

function updatePortals() {
  const pBox = getPlayerHitbox();
  for (const p of portals) {
    if (p.cooldown > 0) p.cooldown -= dt;
    if (p.cooldown <= 0 && rectsOverlap(pBox, p)) {
      const pair = portals.find(o => o !== p && o.pair === p.pair);
      if (pair) {
        player.x = pair.x + pair.w / 2 - player.w / 2;
        player.y = pair.y + pair.h / 2 - player.h / 2;
        player.vx = 0;
        player.vy = 0;
        player.invuln = Math.max(player.invuln, 30);
        p.cooldown = 90;
        pair.cooldown = 90;
        spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#a78bfa', 20);
        camera.shake = 4;
      }
    }
  }
}

function updateMovingPlatforms() {
  for (const m of movingPlatforms) {
    m.x += m.dir * m.speed * dt;
    if (m.x > m.x2) { m.x = m.x2; m.dir = -1; }
    if (m.x < m.x1) { m.x = m.x1; m.dir = 1; }
  }
}

function updateHazards() {
  const pBox = getPlayerHitbox();
  for (const l of (level.lava || [])) if (player.invuln <= 0 && rectsOverlap(pBox, l)) killPlayer();
  for (const a of (level.acid || [])) if (player.invuln <= 0 && rectsOverlap(pBox, a)) killPlayer();
}

function updateCrystals() {
  const pBox = getPlayerHitbox();
  for (const c of crystals) {
    if (c.taken) continue;
    c.phase += dt * 0.1;
    const box = { x: c.x - c.r, y: c.y - c.r, w: c.r * 2, h: c.r * 2 };
    if (rectsOverlap(pBox, box)) {
      c.taken = true;
      spawnParticles(c.x, c.y, '#22d3ee', 12);
      addFloatText(c.x, c.y - 12, '+1 💎', '#22d3ee');
      updateHUD();
    }
  }
}

function updateFlag() {
  if (!flag) return;
  const got = crystals.filter(c => c.taken).length;
  const allDone = got === crystals.length;
  flag.opened = allDone;
  const pBox = getPlayerHitbox();
  if (allDone && rectsOverlap(pBox, { x: flag.x - 10, y: flag.y - 20, w: flag.w + 20, h: flag.h + 20 })) winLevel();
}

// ═══════════════════════════════════════════════════════════════
//  ЧАСТИЦЫ / ТЕКСТ
// ═══════════════════════════════════════════════════════════════
function spawnParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x, y,
      vx: rand(-2.5, 2.5),
      vy: rand(-2.5, 2.5) - 1,
      life: 30 + Math.random() * 20,
      maxLife: 50,
      size: 2 + Math.random() * 2.5,
      color,
    });
  }
}
function updateParticles() {
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.12 * dt; p.life -= dt; }
  particles = particles.filter(p => p.life > 0);
}
function addFloatText(x, y, text, color) { floatTexts.push({ x, y, text, color, life: 50, maxLife: 50, vy: -1.2 }); }
function updateFloatTexts() { for (const t of floatTexts) { t.y += t.vy * dt; t.life -= dt; } floatTexts = floatTexts.filter(t => t.life > 0); }

// ═══════════════════════════════════════════════════════════════
//  СМЕРТЬ / ПОБЕДА / HUD
// ═══════════════════════════════════════════════════════════════
function killPlayer() {
  if (state !== 'playing' || player.dead) return;
  player.dead = true;
  state = 'gameover';
  camera.shake = 14;
  screenFlash.color = '#ef4444';
  screenFlash.alpha = 0.5;
  spawnParticles(player.x + player.w/2, player.y + player.h/2, '#f87171', 24);
  showOverlay('💀 Ты погиб', 'Одна жизнь — попробуй ещё раз', 'Заново', () => loadLevel(levelIndex));
}

function winLevel() {
  if (state !== 'playing') return;
  state = 'win';
  const progress = JSON.parse(localStorage.getItem('goblin-progress') || '{"done":[]}');
  if (!progress.done.includes(levelIndex)) {
    progress.done.push(levelIndex);
    localStorage.setItem('goblin-progress', JSON.stringify(progress));
  }
  if (levelIndex === 20) {
    showOverlay('🏆 Победа!', 'Ты одолел шахтного червя и прошёл все 20 уровней!', 'В меню', () => { location.href = '../index.html'; });
  } else {
    showOverlay('🎉 Уровень пройден!', `Собрано кристаллов: ${crystals.length}. Впереди уровень ${levelIndex + 1}`, 'Дальше', () => loadLevel(levelIndex + 1));
  }
}

function updateHUD() {
  const total = crystals.length;
  const got = crystals.filter(c => c.taken).length;
  document.getElementById('crystalCounter').textContent = `${got} / ${total}`;
  if (boss) updateBossBar();
}

const overlayEl = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayText = document.getElementById('overlayText');
const overlayBtn = document.getElementById('overlayBtn');

function showOverlay(title, text, btnText, cb) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlayBtn.textContent = btnText;
  overlayEl.classList.remove('hidden');
  overlayBtn.onclick = cb;
}
function hideOverlay() { overlayEl.classList.add('hidden'); }

// ═══════════════════════════════════════════════════════════════
//  ОТРИСОВКА
// ═══════════════════════════════════════════════════════════════
function draw() {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#04070d');
  bg.addColorStop(0.5, '#0c1626');
  bg.addColorStop(1, '#111c30');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
  const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
  ctx.translate(-camera.x + shakeX, shakeY);

  drawCaveBackground();
  drawGround();
  drawPlatforms();
  drawMovingPlatforms();
  drawHazards();
  drawUnstableWalls();
  drawFireTraps();
  drawSpikes();
  drawSaws();
  drawFallingRocks();
  drawSprings();
  drawButtons();
  drawDoors();
  drawPortals();
  drawWindZones();
  drawCrystals();
  drawFlag();
  drawMonsters();
  drawMinions();
  if (boss) drawBoss();
  drawProjectiles();
  drawPlayer();
  drawThrownPickaxe();
  drawParticles();
  drawFloatTexts();

  ctx.restore();

  drawForegroundMist();

  const v = ctx.createRadialGradient(W/2, H/2, H*0.35, W/2, H/2, H*0.9);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);

  if (screenFlash.alpha > 0) {
    ctx.fillStyle = screenFlash.color;
    ctx.globalAlpha = screenFlash.alpha;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
}

function drawCaveBackground() {
  const px = camera.x * 0.2;
  ctx.fillStyle = 'rgba(22, 32, 52, 0.6)';
  for (let i = 0; i < 16; i++) {
    const x = i * 230 - (px % 3680);
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + 115, H - 300 - (i % 3) * 50);
    ctx.lineTo(x + 230, H);
    ctx.closePath();
    ctx.fill();
  }

  const px2 = camera.x * 0.35;
  ctx.fillStyle = 'rgba(14, 22, 38, 0.75)';
  for (let i = 0; i < 20; i++) {
    const x = i * 190 - (px2 % 3800);
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + 95, H - 220 - (i % 4) * 40);
    ctx.lineTo(x + 190, H);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
  for (let i = 0; i < 28; i++) {
    const x = i * 150 - ((camera.x * 0.45) % 4200);
    const len = 60 + (i % 4) * 25;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 12, len);
    ctx.closePath();
    ctx.fill();
  }

  const px3 = camera.x * 0.5;
  for (let i = 0; i < 14; i++) {
    const x = i * 300 - (px3 % 4200);
    const y = 100 + (i % 3) * 120;
    const glow = 0.5 + 0.5 * Math.sin(gameTime * 0.05 + i);
    ctx.save();
    ctx.globalAlpha = 0.4 * glow;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, 60);
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.6)');
    grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const d of backgroundDust) {
    ctx.globalAlpha = d.alpha;
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const px4 = camera.x * 0.65;
  ctx.fillStyle = 'rgba(8, 14, 26, 0.85)';
  for (let i = 0; i < 22; i++) {
    const x = i * 160 - (px4 % 3520);
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + 80, H - 150 - (i % 3) * 40);
    ctx.lineTo(x + 160, H);
    ctx.closePath();
    ctx.fill();
  }

  const px5 = camera.x * 0.8;
  for (let i = 0; i < 18; i++) {
    const x = i * 240 - (px5 % 4320);
    const y = 150 + (i % 2) * 60;
    const flicker = 0.85 + 0.15 * Math.sin(gameTime * 0.3 + i);
    const g = ctx.createRadialGradient(x, y, 0, x, y, 90 * flicker);
    g.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
    g.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 90 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.ellipse(x, y, 5, 10 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7cc';
    ctx.beginPath();
    ctx.ellipse(x, y - 2, 2, 5 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const f of ambientFlies) {
    const x = f.x;
    const y = f.y;
    const wing = Math.sin(f.phase * 4) * 6;
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#a78bfa';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 10, y - 6 - wing, x - 16, y + 2);
    ctx.quadraticCurveTo(x - 8, y + 2, x, y + 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 10, y - 6 - wing, x + 16, y + 2);
    ctx.quadraticCurveTo(x + 8, y + 2, x, y + 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGround() {
  for (const g of (level.ground || [])) {
    const grad = ctx.createLinearGradient(g.x, g.y, g.x, g.y + g.h);
    grad.addColorStop(0, '#3b4a5e');
    grad.addColorStop(1, '#1a2436');
    ctx.fillStyle = grad;
    ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.fillStyle = '#4a5c74';
    ctx.fillRect(g.x, g.y, g.w, 4);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    for (let x = g.x + 20; x < g.x + g.w; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, g.y + 8);
      ctx.lineTo(x + 12, g.y + g.h - 6);
      ctx.stroke();
    }
  }
}

function drawPlatforms() {
  for (const p of (level.platforms || [])) {
    const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
    grad.addColorStop(0, '#4a5c74');
    grad.addColorStop(1, '#2a3548');
    ctx.fillStyle = grad;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#64748b';
    ctx.beginPath(); ctx.arc(p.x + 8, p.y + 6, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x + p.w - 8, p.y + 6, 2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawMovingPlatforms() {
  for (const m of movingPlatforms) {
    const grad = ctx.createLinearGradient(m.x, m.y, m.x, m.y + m.h);
    grad.addColorStop(0, '#22d3ee');
    grad.addColorStop(1, '#0891b2');
    ctx.fillStyle = grad;
    ctx.fillRect(m.x, m.y, m.w, m.h);
    ctx.strokeStyle = '#0e7490';
    ctx.lineWidth = 2;
    ctx.strokeRect(m.x, m.y, m.w, m.h);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y + m.h / 2);
    ctx.lineTo(m.x2 + m.w, m.y + m.h / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawHazards() {
  for (const l of (level.lava || [])) {
    const grad = ctx.createLinearGradient(l.x, l.y, l.x, l.y + l.h);
    grad.addColorStop(0, '#f97316');
    grad.addColorStop(1, '#dc2626');
    ctx.fillStyle = grad;
    ctx.fillRect(l.x, l.y, l.w, l.h);
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 20;
    ctx.fillStyle = 'rgba(251, 146, 60, 0.4)';
    ctx.fillRect(l.x, l.y, l.w, 4);
    ctx.shadowBlur = 0;
    const t = gameTime * 0.05;
    for (let i = 0; i < l.w / 40; i++) {
      const bx = l.x + 20 + i * 40;
      const by = l.y - Math.abs(Math.sin(t + i)) * 6;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.7)';
      ctx.beginPath(); ctx.arc(bx, by, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const a of (level.acid || [])) {
    const grad = ctx.createLinearGradient(a.x, a.y, a.x, a.y + a.h);
    grad.addColorStop(0, '#84cc16');
    grad.addColorStop(1, '#4d7c0f');
    ctx.fillStyle = grad;
    ctx.fillRect(a.x, a.y, a.w, a.h);
    ctx.shadowColor = '#84cc16';
    ctx.shadowBlur = 20;
    ctx.fillStyle = 'rgba(190, 242, 100, 0.4)';
    ctx.fillRect(a.x, a.y, a.w, 4);
    ctx.shadowBlur = 0;
    const t = gameTime * 0.05;
    for (let i = 0; i < a.w / 40; i++) {
      const bx = a.x + 20 + i * 40;
      const by = a.y - Math.abs(Math.sin(t + i)) * 6;
      ctx.fillStyle = 'rgba(190, 242, 100, 0.7)';
      ctx.beginPath(); ctx.arc(bx, by, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawUnstableWalls() {
  for (const w of unstableWalls) {
    if (w.fallen) continue;
    const shake = w.crumble * 2;
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = w.crumble > 0 ? `rgb(${100 + w.crumble * 80}, ${80 - w.crumble * 20}, ${50 - w.crumble * 20})` : '#64748b';
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = `rgba(0,0,0,${0.4 + w.crumble * 0.4})`;
    ctx.lineWidth = 1 + w.crumble;
    for (let i = 0; i < 3 + Math.floor(w.crumble * 5); i++) {
      const y1 = w.y + (i / 6) * w.h;
      const y2 = w.y + ((i + 1) / 6) * w.h;
      ctx.beginPath();
      ctx.moveTo(w.x + 8 + (i % 2) * 10, y1);
      ctx.lineTo(w.x + w.w - 8 - (i % 2) * 10, y2);
      ctx.stroke();
    }
    if (w.crumble > 0) {
      ctx.fillStyle = `rgba(251, 191, 36, ${w.crumble})`;
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('!', w.x + w.w / 2 - 6, w.y - 8);
    }
    ctx.restore();
  }
}

function drawFireTraps() {
  for (const f of fireTraps) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(f.x - 12, f.y - 18, 24, 40);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(f.x - 12, f.y - 18, 24, 40);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(f.x - 7, f.y - 26, 14, 10);
    if (f.state === 'charge') {
      const charge = f.timer / 100;
      ctx.fillStyle = `rgba(251, 191, 36, ${charge})`;
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 16 * charge;
      ctx.beginPath();
      ctx.arc(f.x, f.y - 30, 6 * charge, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (Math.random() < 0.4) spawnParticles(f.x + rand(-6, 6), f.y - 30, '#fbbf24', 1);
    } else if (f.state === 'fire') {
      const fx = f.dir > 0 ? f.x + 8 : f.x - f.range - 8;
      const grad = ctx.createLinearGradient(fx, f.y, fx + f.range, f.y);
      grad.addColorStop(f.dir > 0 ? 0 : 1, 'rgba(251, 191, 36, 0.95)');
      grad.addColorStop(f.dir > 0 ? 1 : 0, 'rgba(220, 38, 38, 0.05)');
      ctx.fillStyle = grad;
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 24;
      ctx.fillRect(fx, f.y - 14, f.range, 30);
      ctx.shadowBlur = 0;
      for (let i = 0; i < 8; i++) {
        const tx = fx + (f.dir > 0 ? i * 36 : -i * 36);
        const ty = f.y - 14 + Math.sin(gameTime * 0.25 + i) * 8;
        ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
        ctx.beginPath(); ctx.arc(tx, ty, 7, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawSpikes() {
  for (const s of spikes) {
    ctx.fillStyle = '#64748b';
    for (let x = s.x; x < s.x + s.w; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, s.y + s.h);
      ctx.lineTo(x + 7, s.y);
      ctx.lineTo(x + 14, s.y + s.h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    for (let x = s.x; x < s.x + s.w; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x + 5, s.y + 4);
      ctx.lineTo(x + 7, s.y);
      ctx.lineTo(x + 9, s.y + 4);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawSaws() {
  for (const s of saws) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(gameTime * 0.3 * s.dir);
    ctx.fillStyle = '#94a3b8';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s.r, Math.sin(a) * s.r);
      ctx.lineTo(Math.cos(a + 0.25) * (s.r + 9), Math.sin(a + 0.25) * (s.r + 9));
      ctx.lineTo(Math.cos(a + 0.5) * s.r, Math.sin(a + 0.5) * s.r);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, 0, s.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(0, 0, s.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y);
    ctx.lineTo(s.x2, s.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawFallingRocks() {
  for (const r of fallingRocks) {
    if (r.state === 'broken') continue;
    if (r.state === 'warn') {
      const blink = 0.5 + 0.5 * Math.sin(gameTime * 0.4);
      ctx.fillStyle = `rgba(251, 191, 36, ${blink})`;
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('!', r.x + r.w / 2 - 6, r.y - 8);
      ctx.fillStyle = `rgba(251, 191, 36, ${0.3 * blink})`;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    } else {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(r.x + 6, r.y + 6, 10, 10);
    }
  }
}

function drawSprings() {
  for (const s of springs) {
    const squash = s.anim > 0 ? s.anim / 12 : 0;
    const h = s.h * (1 - squash * 0.5);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(s.x, s.y + s.h - h, s.w, h);
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x, s.y + s.h - h, s.w, h);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(s.x, s.y + s.h - h, s.w, 5);
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const py = s.y + s.h - h + i * (h / 4);
      ctx.lineTo(s.x + (i % 2 === 0 ? 4 : s.w - 4), py);
    }
    ctx.stroke();
  }
}

function drawButtons() {
  for (const b of buttons) {
    ctx.fillStyle = b.pressed ? '#4ade80' : '#f97316';
    ctx.fillRect(b.x, b.y + (b.pressed ? 4 : 0), b.w, b.h - (b.pressed ? 4 : 0));
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = b.pressed ? '#bbf7d0' : '#fed7aa';
    ctx.beginPath();
    ctx.arc(b.x + b.w / 2, b.y - 4, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDoors() {
  for (const d of doors) {
    const open = d.openT;
    ctx.fillStyle = '#475569';
    ctx.fillRect(d.x, d.y - open * d.h, d.w, d.h);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(d.x, d.y - open * d.h, d.w, d.h);
    ctx.fillStyle = '#94a3b8';
    for (let y = d.y - open * d.h + 20; y < d.y - open * d.h + d.h; y += 40) {
      ctx.beginPath(); ctx.arc(d.x + d.w / 2, y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawPortals() {
  for (const p of portals) {
    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
    const pulse = 1 + Math.sin(gameTime * 0.1) * 0.08;
    ctx.scale(pulse, pulse);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.w);
    grad.addColorStop(0, 'rgba(167, 139, 250, 0.9)');
    grad.addColorStop(1, 'rgba(167, 139, 250, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, p.w, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c4b5fd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.w * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 4 + gameTime * 0.1;
      const r = (i / 20) * p.w * 0.8;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawWindZones() {
  for (const w of windZones) {
    const grad = ctx.createLinearGradient(w.x, 0, w.x + w.w, 0);
    grad.addColorStop(0, 'rgba(224, 242, 254, 0)');
    grad.addColorStop(0.5, 'rgba(224, 242, 254, 0.15)');
    grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      const y = (i / 10) * w.h + ((gameTime * 2) % 30);
      ctx.beginPath();
      ctx.moveTo(w.x + 10, y);
      ctx.lineTo(w.x + w.w - 10, y);
      ctx.stroke();
    }
  }
}

function drawCrystals() {
  for (const c of crystals) {
    if (c.taken) continue;
    const bob = Math.sin(c.phase) * 3;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(0, -c.r);
    ctx.lineTo(c.r, 0);
    ctx.lineTo(0, c.r);
    ctx.lineTo(-c.r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.moveTo(0, -c.r + 3);
    ctx.lineTo(c.r - 4, -2);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawFlag() {
  if (!flag) return;
  const opened = flag.opened;
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(flag.x, flag.y - 70, 5, 120);
  ctx.fillStyle = '#475569';
  ctx.fillRect(flag.x - 16, flag.y + 48, 37, 8);
  ctx.fillStyle = opened ? '#4ade80' : '#64748b';
  ctx.beginPath();
  ctx.moveTo(flag.x + 5, flag.y - 70);
  ctx.lineTo(flag.x + 48, flag.y - 50);
  ctx.lineTo(flag.x + 5, flag.y - 30);
  ctx.closePath();
  ctx.fill();
  if (opened) {
    ctx.shadowColor = '#4ade80';
    ctx.shadowBlur = 20;
    ctx.fillRect(flag.x - 2, flag.y - 70, 8, 120);
    ctx.shadowBlur = 0;
  }
}

function drawMonsters() {
  for (const m of monsters) {
    if (!m.alive) continue;
    const flash = m.hitTimer > 0;
    const cx = m.x + m.w / 2;
    const cy = m.y + m.h / 2;
    if (m.type === 'goblin') drawGoblinEnemy(m, cx, cy, flash);
    else if (m.type === 'bat') drawBat(m, cx, cy, flash);
    else if (m.type === 'spider') drawSpider(m, cx, cy, flash);
    else if (m.type === 'golem') drawGolem(m, cx, cy, flash);
    else if (m.type === 'ghost') drawGhost(m, cx, cy, flash);
    if (m.hp < m.maxHp) {
      const bw = 38;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(cx - bw/2, m.y - 10, bw, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - bw/2, m.y - 10, bw * (m.hp / m.maxHp), 5);
    }
  }
}

function drawMinions() {
  for (const m of minions) {
    if (!m.alive) continue;
    const cx = m.x + m.w / 2;
    const cy = m.y + m.h / 2;
    ctx.fillStyle = m.hitTimer > 0 ? '#fecaca' : '#7c3aed';
    ctx.beginPath();
    ctx.ellipse(cx, cy, m.w / 2, m.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(cx - 4, cy - 2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 4, cy - 2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3b0764';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 5, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGoblinEnemy(m, cx, cy, flash) {
  const bob = Math.sin(m.anim * 2) * 2;
  const legPhase = Math.sin(m.anim * 4) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + m.h / 2, m.w / 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#fecaca' : '#7f1d1d';
  ctx.fillRect(cx - 8, cy + 6 + legPhase, 6, 12);
  ctx.fillRect(cx + 2, cy + 6 - legPhase, 6, 12);
  ctx.fillStyle = flash ? '#fecaca' : '#b91c1c';
  ctx.beginPath();
  ctx.ellipse(cx, cy + bob, m.w / 2, m.h / 2 - 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#fecaca' : '#991b1b';
  ctx.beginPath();
  ctx.arc(cx, cy - m.h / 2 + 4 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#fecaca' : '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - m.h / 2 + 2 + bob);
  ctx.lineTo(cx - 16, cy - m.h / 2 - 6 + bob);
  ctx.lineTo(cx - 6, cy - m.h / 2 + 8 + bob);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 8, cy - m.h / 2 + 2 + bob);
  ctx.lineTo(cx + 16, cy - m.h / 2 - 6 + bob);
  ctx.lineTo(cx + 6, cy - m.h / 2 + 8 + bob);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath(); ctx.arc(cx + m.dir * 4, cy - m.h / 2 + 4 + bob, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(cx + m.dir * 5, cy - m.h / 2 + 4 + bob, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#450a0a';
  ctx.beginPath();
  ctx.ellipse(cx + m.dir * 2, cy - m.h / 2 + 11 + bob, 4, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(cx + m.dir * 2 - 3, cy - m.h / 2 + 9 + bob, 2, 3);
  ctx.fillRect(cx + m.dir * 2 + 1, cy - m.h / 2 + 9 + bob, 2, 3);
  if (m.state === 'dash' || m.aggro) {
    ctx.save();
    ctx.translate(cx + m.dir * 14, cy + 2);
    ctx.rotate(m.dir * 0.4);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-2, -8, 4, 10);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(-3, -8);
    ctx.lineTo(0, -18);
    ctx.lineTo(3, -8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawBat(m, cx, cy, flash) {
  const wing = Math.sin(m.anim * 8) * 12;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 30, 12, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#fecaca' : '#7c3aed';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.quadraticCurveTo(cx - 18, cy - 12 - wing, cx - 28, cy + 4);
  ctx.quadraticCurveTo(cx - 22, cy + 2, cx - 18, cy + 8);
  ctx.quadraticCurveTo(cx - 12, cy + 4, cx - 6, cy + 6);
  ctx.quadraticCurveTo(cx - 3, cy + 2, cx, cy + 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.quadraticCurveTo(cx + 18, cy - 12 - wing, cx + 28, cy + 4);
  ctx.quadraticCurveTo(cx + 22, cy + 2, cx + 18, cy + 8);
  ctx.quadraticCurveTo(cx + 12, cy + 4, cx + 6, cy + 6);
  ctx.quadraticCurveTo(cx + 3, cy + 2, cx, cy + 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#fecaca' : '#6d28d9';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#fecaca' : '#7c3aed';
  ctx.beginPath();
  ctx.arc(cx, cy - 10, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#fecaca' : '#7c3aed';
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy - 14);
  ctx.lineTo(cx - 8, cy - 22);
  ctx.lineTo(cx - 2, cy - 15);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 5, cy - 14);
  ctx.lineTo(cx + 8, cy - 22);
  ctx.lineTo(cx + 2, cy - 15);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath(); ctx.arc(cx - 3, cy - 10, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 3, cy - 10, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(cx - 2, cy - 6, 1.5, 3);
  ctx.fillRect(cx + 0.5, cy - 6, 1.5, 3);
}

function drawSpider(m, cx, cy, flash) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 14, 16, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2.5;
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue;
    const wiggle = Math.sin(m.anim * 4 + i) * 4;
    const legX = cx + i * 11;
    const legY = cy + 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(legX, legY + wiggle);
    ctx.lineTo(legX + i * 4, legY + 14);
    ctx.stroke();
  }
  ctx.fillStyle = flash ? '#fecaca' : '#1f2937';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 15, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx + 6, cy);
  ctx.lineTo(cx, cy + 8);
  ctx.lineTo(cx - 6, cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f87171';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(cx - 8 + i * 5, cy - 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 8 + i * 5, cy + 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy + 10);
  ctx.lineTo(cx - 2, cy + 16);
  ctx.moveTo(cx + 4, cy + 10);
  ctx.lineTo(cx + 2, cy + 16);
  ctx.stroke();
}

function drawGolem(m, cx, cy, flash) {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + m.h / 2, m.w / 2, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#fecaca' : '#334155';
  ctx.fillRect(cx - m.w / 2 + 4, cy + m.h / 2 - 14, 14, 14);
  ctx.fillRect(cx + m.w / 2 - 18, cy + m.h / 2 - 14, 14, 14);
  ctx.fillStyle = flash ? '#fecaca' : '#475569';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.fillRect(cx - m.w / 2, cy - m.h / 2 + 6, m.w, m.h - 20);
  ctx.strokeRect(cx - m.w / 2, cy - m.h / 2 + 6, m.w, m.h - 20);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy - 10);
  ctx.lineTo(cx - 6, cy);
  ctx.lineTo(cx - 10, cy + 10);
  ctx.moveTo(cx + 8, cy - 12);
  ctx.lineTo(cx + 12, cy);
  ctx.lineTo(cx + 6, cy + 12);
  ctx.stroke();
  ctx.fillStyle = flash ? '#fecaca' : '#334155';
  ctx.fillRect(cx - 15, cy - m.h / 2 - 12, 30, 20);
  ctx.strokeRect(cx - 15, cy - m.h / 2 - 12, 30, 20);
  ctx.fillStyle = '#f97316';
  ctx.shadowColor = '#f97316';
  ctx.shadowBlur = 10;
  ctx.fillRect(cx - 9, cy - m.h / 2 - 6, 6, 6);
  ctx.fillRect(cx + 3, cy - m.h / 2 - 6, 6, 6);
  ctx.shadowBlur = 0;
  ctx.fillStyle = flash ? '#fecaca' : '#334155';
  const armPhase = Math.sin(m.anim * 2) * 4;
  ctx.fillRect(cx - m.w / 2 - 10, cy - 8 + armPhase, 10, 28);
  ctx.fillRect(cx + m.w / 2, cy - 8 - armPhase, 10, 28);
  ctx.strokeStyle = '#1e293b';
  ctx.strokeRect(cx - m.w / 2 - 10, cy - 8 + armPhase, 10, 28);
  ctx.strokeRect(cx + m.w / 2, cy - 8 - armPhase, 10, 28);
}

function drawGhost(m, cx, cy, flash) {
  let alpha = 0.75;
  if (m.state === 'vanish') alpha = 0.2 * (1 - m.stateTimer / 30);
  else if (m.state === 'appear') alpha = 0.2 + 0.55 * (m.stateTimer / 30);
  ctx.globalAlpha = alpha;
  ctx.shadowColor = '#a78bfa';
  ctx.shadowBlur = 20;
  ctx.fillStyle = flash ? '#fecaca' : '#c4b5fd';
  ctx.beginPath();
  ctx.arc(cx, cy - 6, 15, Math.PI, 0);
  ctx.lineTo(cx + 15, cy + 14);
  for (let i = 0; i < 5; i++) {
    const wx = cx + 15 - i * 6;
    const wy = cy + 14 + (i % 2 === 0 ? 6 : 0);
    ctx.lineTo(wx, wy);
  }
  ctx.lineTo(cx - 15, cy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath(); ctx.arc(cx - 5, cy - 6, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 5, cy - 6, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 3, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBoss() {
  const b = boss;
  if (b.hp <= 0) return;
  if (b.state === 'burrow' && b.y > 540) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(b.x, 520, 40, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.save();
  ctx.translate(b.x, b.y);
  const segs = 10;
  for (let i = segs - 1; i >= 0; i--) {
    const sx = -i * 28 * b.dir;
    const sy = Math.sin(gameTime * 0.08 + i * 0.6) * 12;
    const r = 42 - i * 3;
    ctx.fillStyle = i === 0
      ? (b.hitTimer > 0 ? '#fecaca' : '#7c3aed')
      : i % 2 === 0 ? '#5b21b6' : '#4c1d95';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b0764';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(-16 * b.dir, -30);
  ctx.lineTo(-24 * b.dir, -48);
  ctx.lineTo(-8 * b.dir, -34);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16 * b.dir, -30);
  ctx.lineTo(24 * b.dir, -48);
  ctx.lineTo(8 * b.dir, -34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.shadowColor = '#fde047';
  ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(12 * b.dir, -14, 10, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-14 * b.dir, -14, 10, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(14 * b.dir, -14, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-12 * b.dir, -14, 5, 0, Math.PI * 2); ctx.fill();
  const mouthH = 14 + b.mouthOpen * 10;
  ctx.fillStyle = '#3b0764';
  ctx.beginPath();
  ctx.ellipse(0, 20, 26, mouthH, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 10 - 4, 10);
    ctx.lineTo(i * 10 + 4, 10);
    ctx.lineTo(i * 10, 20 + b.mouthOpen * 4);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 10 - 4, 30 + b.mouthOpen * 4);
    ctx.lineTo(i * 10 + 4, 30 + b.mouthOpen * 4);
    ctx.lineTo(i * 10, 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#6d28d9';
  ctx.beginPath();
  ctx.moveTo(-30 * b.dir, 0);
  ctx.lineTo(-50 * b.dir, -10);
  ctx.lineTo(-40 * b.dir, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  for (const l of b.lava) {
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.4)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(l.x - l.vx * 1.5, l.y - l.vy * 1.5);
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.shadowColor = '#dc2626';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(l.x - 3, l.y - 3, l.r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawProjectiles() {
  for (const p of projectiles) {
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 12;
    if (p.type === 'web') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
}

function drawPlayer() {
  const p = player;
  if (p.dead) return;

  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h / 2);

  if (p.invuln > 0 && Math.floor(p.invuln / 4) % 2 === 0) ctx.globalAlpha = 0.45;

  if (p.rolling > 0) ctx.rotate(gameTime * 0.4 * p.facing);
  if (p.dashTimer > 0) {
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 24;
  }

  // Кувырок — приседание
  const rolling = p.rolling > 0;
  const yOffset = rolling ? p.h / 2 - 10 : 0;

  // Тень
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, p.h / 2, p.w / 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ноги
  const walking = Math.abs(p.vx) > 0.5 && p.onGround;
  const legPhase = walking ? Math.sin(p.anim * 8) * 4 : 0;
  ctx.fillStyle = '#166534';
  ctx.fillRect(-8, p.h / 2 - 8 + legPhase, 6, 10);
  ctx.fillRect(2, p.h / 2 - 8 - legPhase, 6, 10);

  // Тело
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.ellipse(0, 0, p.w / 2, (rolling ? 14 : p.h / 2 - 2), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.ellipse(0, 4, p.w / 2 - 5, (rolling ? 8 : p.h / 2 - 8), 0, 0, Math.PI * 2);
  ctx.fill();

  // Голова
  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(0, rolling ? -6 : -p.h / 2 + 8, rolling ? 8 : 11, 0, Math.PI * 2);
  ctx.fill();
  // Уши
  ctx.fillStyle = '#22c55e';
  if (!rolling) {
    ctx.beginPath();
    ctx.moveTo(-10, -p.h / 2 + 6);
    ctx.lineTo(-18, -p.h / 2 - 4);
    ctx.lineTo(-8, -p.h / 2 + 12);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -p.h / 2 + 6);
    ctx.lineTo(18, -p.h / 2 - 4);
    ctx.lineTo(8, -p.h / 2 + 12);
    ctx.fill();
  }

  // Глаза
  const eyeY = rolling ? -6 : -p.h / 2 + 6;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(p.facing * 3, eyeY, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(p.facing * 4, eyeY, 1.8, 0, Math.PI * 2); ctx.fill();
  // Бровь
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.facing * 1 - 3, eyeY - 4);
  ctx.lineTo(p.facing * 1 + 4, eyeY - 3);
  ctx.stroke();
  // Рот
  ctx.strokeStyle = '#166534';
  ctx.beginPath();
  ctx.arc(p.facing * 2, eyeY + 6, 3, 0, Math.PI);
  ctx.stroke();

  // Кирка
  if (p.pickaxeHeld) {
    const swing = p.attackTimer > 0 ? -0.9 : -0.25;
    ctx.save();
    ctx.rotate(swing * p.facing);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.facing * 8, 4);
    ctx.lineTo(p.facing * 30, 4);
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p.facing * 30, -8);
    ctx.lineTo(p.facing * 30, 16);
    ctx.stroke();
    ctx.strokeStyle = '#fff7cc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.facing * 30, -6);
    ctx.lineTo(p.facing * 30, -2);
    ctx.stroke();
    ctx.restore();
  }

  // Анимация кувырка
  if (rolling) {
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, p.w / 2 + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + gameTime * 0.4;
      const r = 6 + i * 1.5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.stroke();
  }

  // Анимация удара
  if (p.attackTimer > 8) {
    const t = 1 - (p.attackTimer - 8) / 6;
    ctx.strokeStyle = `rgba(251, 191, 36, ${1 - t})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 38, (p.facing > 0 ? -1.2 : Math.PI - 0.4) + t * 1.6, (p.facing > 0 ? 0.4 : Math.PI + 1.2) + t * 1.6);
    ctx.stroke();
  }

  // Аура замедления
  if (p.slowTimer > 0) {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, p.w / 2 + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawThrownPickaxe() {
  if (!player.thrown) return;
  const t = player.thrown;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(t.spin);
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(12, 0);
  ctx.stroke();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(12, -8);
  ctx.lineTo(12, 8);
  ctx.stroke();
  ctx.restore();
  ctx.shadowColor = '#fbbf24';
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(251, 191, 36, 0.5)';
  ctx.beginPath();
  ctx.arc(t.x, t.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function drawFloatTexts() {
  for (const t of floatTexts) {
    ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
    ctx.fillStyle = t.color;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'start';
}

function drawForegroundMist() {
  const grad = ctx.createLinearGradient(0, H - 120, 0, H);
  grad.addColorStop(0, 'rgba(15, 25, 45, 0)');
  grad.addColorStop(1, 'rgba(15, 25, 45, 0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, H - 120, W, 120);
}

// ═══════════════════════════════════════════════════════════════
//  ЦИКЛ
// ═══════════════════════════════════════════════════════════════
function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

document.getElementById('resetBtn').addEventListener('click', () => loadLevel(levelIndex));

const params = new URLSearchParams(location.search);
const startLevel = clamp(Number(params.get('level') || 1), 1, 20);
loadLevel(startLevel);

loop();