// ─── Анимированный фон меню ─────────────────────────────────
const bgCanvas = document.getElementById('bgCanvas');
const bgCtx = bgCanvas.getContext('2d');
let bgParticles = [];
let bgW = 0, bgH = 0;
let bgTime = 0;

function resizeBg() {
  bgW = bgCanvas.width = window.innerWidth;
  bgH = bgCanvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeBg);
resizeBg();

for (let i = 0; i < 70; i++) {
  bgParticles.push({
    x: Math.random() * bgW,
    y: Math.random() * bgH,
    r: 1 + Math.random() * 2.5,
    vx: (Math.random() - 0.5) * 0.3,
    vy: -0.2 - Math.random() * 0.5,
    alpha: 0.15 + Math.random() * 0.5,
    color: Math.random() < 0.5 ? '#22d3ee' : '#fbbf24',
  });
}

function drawBg() {
  bgTime += 0.016;
  bgCtx.clearRect(0, 0, bgW, bgH);

  // Глубинные градиенты
  const grad = bgCtx.createRadialGradient(bgW * 0.2, bgH * 0.1, 0, bgW * 0.2, bgH * 0.1, bgW * 0.8);
  grad.addColorStop(0, 'rgba(34, 211, 238, 0.06)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  bgCtx.fillStyle = grad;
  bgCtx.fillRect(0, 0, bgW, bgH);

  // Плавающие частицы
  for (const p of bgParticles) {
    p.x += p.vx;
    p.y += p.vy;
    if (p.y < -10) { p.y = bgH + 10; p.x = Math.random() * bgW; }
    if (p.x < -10) p.x = bgW + 10;
    if (p.x > bgW + 10) p.x = -10;

    bgCtx.globalAlpha = p.alpha * (0.7 + 0.3 * Math.sin(bgTime + p.x * 0.01));
    bgCtx.fillStyle = p.color;
    bgCtx.shadowColor = p.color;
    bgCtx.shadowBlur = 12;
    bgCtx.beginPath();
    bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.shadowBlur = 0;
  }
  bgCtx.globalAlpha = 1;

  requestAnimationFrame(drawBg);
}
drawBg();

// ─── Прогресс / уровни ──────────────────────────────────────
const levelGrid = document.getElementById('levelGrid');
const resetBtn = document.getElementById('resetProgress');

const TOTAL = 20;
const progress = JSON.parse(localStorage.getItem('goblin-progress') || '{"done":[]}');

let maxUnlocked = 1;
for (const d of progress.done) {
  if (d + 1 > maxUnlocked) maxUnlocked = d + 1;
}
if (maxUnlocked > TOTAL) maxUnlocked = TOTAL;

for (let i = 1; i <= TOTAL; i++) {
  const done = progress.done.includes(i);
  const unlocked = i <= maxUnlocked || done;
  const a = document.createElement('a');
  a.href = `game/index.html?level=${i}`;
  a.className = 'level-btn'
    + (done ? ' done' : '')
    + (unlocked ? '' : ' locked')
    + (i === TOTAL ? ' boss' : '');
  a.textContent = i;
  levelGrid.appendChild(a);
}

document.getElementById('statDone').textContent = progress.done.length;
document.getElementById('statTotal').textContent = TOTAL;
document.getElementById('statBest').textContent = maxUnlocked;
document.getElementById('statCrystals').textContent = progress.done.length * 4;

resetBtn.addEventListener('click', () => {
  if (confirm('Сбросить весь прогресс?')) {
    localStorage.removeItem('goblin-progress');
    location.reload();
  }
});

// Табы
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-content').forEach(c => {
      c.classList.toggle('active', c.id === 'tab-' + target);
    });
  });
});