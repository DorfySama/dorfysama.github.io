import { playArrival, cameThroughPortal } from '../../js/arrival.js';

const $ = (id) => document.getElementById(id);
const ASSETS = 'assets/';

// =====================================================================
// CARDS APPEAR, SCREENSHOT VIEWER
// =====================================================================

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add('visible');
}, { threshold: 0.12 });
document.querySelectorAll('.card').forEach((el) => observer.observe(el));

const viewer = $('viewer');
document.querySelectorAll('.shot').forEach((shot) => {
  shot.addEventListener('click', () => {
    $('viewerImg').src = shot.dataset.full;
    viewer.hidden = false;
    // the video pauses while you look at a picture
    document.querySelectorAll('video').forEach((v) => v.pause());
  });
});
const closeViewer = () => { viewer.hidden = true; };
$('viewerClose').addEventListener('click', closeViewer);
viewer.addEventListener('click', (e) => { if (e.target === viewer) closeViewer(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeViewer(); });

// =====================================================================
// MINI GAME: the frog follows the fly (your cursor) and fights skeletons
// =====================================================================

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = src;
  });
}

const canvas = $('arena');
const ctx = canvas.getContext('2d');
const scoreText = $('score');

let SCALE = 3;  // one game pixel = 3 screen pixels
let W = 0;      // game size in game pixels
let H = 0;
let sprites = null;
let background = null; // the grass is drawn once into this canvas

// Frog sheet: frames 64x32. Rows: idle(4), hop(7), hurt(2), attack with tongue(4)
const FROG = { w: 64, h: 32, ax: 17, ay: 26, rows: { idle: [0, 4], hop: [1, 7], hurt: [2, 2], attack: [3, 4] } };
// Skeleton sheet: frames 64x64. Rows: idle(5), hurt(2), walk(8), attack(5), attack2(6), death(6)
const SKEL = { w: 64, h: 64, ax: 32, ay: 60, rows: { idle: [0, 5], hurt: [1, 2], walk: [2, 8], attack: [3, 5], death: [5, 6] } };

const frog = { x: 0, y: 0, face: 1, state: 'idle', time: 0, hit: false };
let skeletons = [];
let spawnTimer = 1.5;
let score = 0;
const target = { x: 0, y: 0, active: false };
const flies = [];

function resize() {
  const rect = canvas.getBoundingClientRect();
  SCALE = rect.width < 800 ? 2 : rect.width < 1200 ? 3 : 4;
  W = Math.ceil(rect.width / SCALE);
  H = Math.ceil(rect.height / SCALE);
  canvas.width = W;
  canvas.height = H;
  ctx.imageSmoothingEnabled = false;
  if (!frog.x) {
    frog.x = W * 0.5;
    frog.y = H * 0.78;
    target.x = frog.x;
    target.y = frog.y;
  }
  frog.x = Math.min(frog.x, W - 10);
  frog.y = Math.min(frog.y, H - 6);
  if (sprites) buildBackground();
}

// Grass from the game's own tileset, with flowers, rocks, bushes and trees around the edges
function buildBackground() {
  background = document.createElement('canvas');
  background.width = W;
  background.height = H;
  const b = background.getContext('2d');
  b.imageSmoothingEnabled = false;
  const t = sprites.tiles;
  const grass = [[16, 80], [32, 80]];
  for (let y = 0; y < H; y += 16) {
    for (let x = 0; x < W; x += 16) {
      const [sx, sy] = grass[(Math.random() * grass.length) | 0];
      b.drawImage(t, sx, sy, 16, 16, x, y, 16, 16);
    }
  }
  // small decorations everywhere
  const decor = [[128, 96], [144, 96], [160, 96]];
  for (let i = 0; i < (W * H) / 2600; i++) {
    const [sx, sy] = decor[(Math.random() * decor.length) | 0];
    b.drawImage(t, sx, sy, 16, 16, Math.random() * W, Math.random() * H, 16, 16);
  }
  // bushes and trees along the left and right edges (the middle stays free for the fight)
  for (let i = 0; i < 4; i++) {
    const left = i % 2 === 0;
    const x = left ? Math.random() * W * 0.12 - 10 : W - Math.random() * W * 0.12 - 22;
    b.drawImage(t, 128, 0, 32, 32, x, Math.random() * H, 32, 32);
  }
  b.drawImage(t, 176, 0, 64, 96, -20, H * 0.12, 64, 96);
  b.drawImage(t, 176, 0, 64, 96, W - 48, H * 0.35, 64, 96);
  // darker top, so the title is easy to read
  const g = b.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(8, 16, 8, 0.75)');
  g.addColorStop(0.45, 'rgba(8, 16, 8, 0.15)');
  g.addColorStop(1, 'rgba(8, 16, 8, 0)');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);
}

function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) / SCALE, y: (event.clientY - rect.top) / SCALE };
}

canvas.addEventListener('pointermove', (event) => {
  const p = toGame(event);
  target.x = p.x;
  target.y = Math.max(p.y, H * 0.42); // the frog stays below the title
  target.active = true;
});

canvas.addEventListener('pointerdown', (event) => {
  const p = toGame(event);
  target.x = p.x;
  target.y = Math.max(p.y, H * 0.42);
  attack();
});

function attack() {
  if (frog.state === 'attack' || frog.state === 'hurt') return;
  if (Math.abs(target.x - frog.x) > 2) frog.face = Math.sign(target.x - frog.x);
  frog.state = 'attack';
  frog.time = 0;
  frog.hit = false;
}

function spawnSkeleton() {
  const left = Math.random() < 0.5;
  skeletons.push({
    x: left ? -20 : W + 20,
    y: H * 0.5 + Math.random() * H * 0.45,
    face: left ? 1 : -1,
    state: 'walk',
    time: Math.random(),
    cooldown: 0,
    struck: false,
    dead: 0
  });
}

function frameOf(rows, state, time, fps, loop = true) {
  const [, count] = rows[state];
  const f = Math.floor(time * fps);
  return loop ? f % count : Math.min(f, count - 1);
}

function update(dt) {
  // ---- frog ----
  frog.time += dt;
  if (frog.state === 'attack') {
    const f = frameOf(FROG.rows, 'attack', frog.time, 14, false);
    // the tongue is out on frames 1-2: anything in front of the frog gets hit
    if (f >= 1 && f <= 2 && !frog.hit) {
      frog.hit = true;
      for (const s of skeletons) {
        if (s.state === 'hurt' || s.state === 'death') continue;
        const dx = (s.x - frog.x) * frog.face;
        if (dx > 2 && dx < 52 && Math.abs(s.y - frog.y) < 16) {
          s.state = 'hurt';
          s.time = 0;
          s.x += frog.face * 6; // knockback
          score += 1;
          scoreText.textContent = score;
        }
      }
    }
    if (frog.time > 4 / 14 + 0.05) setFrog('idle');
  } else if (frog.state === 'hurt') {
    if (frog.time > 0.4) setFrog('idle');
  } else {
    const dx = target.x - frog.x;
    const dy = target.y - frog.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14) {
      if (frog.state !== 'hop') setFrog('hop');
      if (Math.abs(dx) > 3) frog.face = Math.sign(dx);
      // moves only while it is in the air (frames 1-5 of the hop)
      const f = frameOf(FROG.rows, 'hop', frog.time, 16);
      if (f >= 1 && f <= 5) {
        const speed = 80;
        frog.x += (dx / dist) * speed * dt;
        frog.y += (dy / dist) * speed * dt;
      }
    } else if (frog.state === 'hop' && frameOf(FROG.rows, 'hop', frog.time, 16) === 0) {
      setFrog('idle');
    }
  }

  // ---- skeletons ----
  spawnTimer -= dt;
  const alive = skeletons.filter((s) => s.state !== 'death').length;
  if (spawnTimer <= 0 && alive < (W < 400 ? 3 : 5)) {
    spawnSkeleton();
    spawnTimer = 1.8 + Math.random() * 1.8;
  }

  for (const s of skeletons) {
    s.time += dt;
    const dx = frog.x - s.x;
    const dy = frog.y - s.y;
    const dist = Math.hypot(dx, dy);

    if (s.state === 'walk') {
      s.cooldown -= dt;
      if (Math.abs(dx) > 2) s.face = Math.sign(dx);
      if (dist < 20 && s.cooldown <= 0) {
        s.state = 'attack';
        s.time = 0;
        s.struck = false;
      } else if (dist >= 16) {
        s.x += (dx / dist) * 20 * dt;
        s.y += (dy / dist) * 20 * dt;
      }
    } else if (s.state === 'attack') {
      const f = frameOf(SKEL.rows, 'attack', s.time, 10, false);
      if (f >= 2 && !s.struck) {
        s.struck = true;
        if (dist < 24 && frog.state !== 'hurt') {
          setFrog('hurt');
          frog.x += Math.sign(dx || 1) * 10; // the frog gets knocked back
        }
      }
      if (s.time > 5 / 10) {
        s.state = 'walk';
        s.cooldown = 0.9;
      }
    } else if (s.state === 'hurt') {
      if (s.time > 0.2) {
        s.state = 'death';
        s.time = 0;
      }
    } else if (s.state === 'death') {
      s.dead += dt;
    }
  }
  skeletons = skeletons.filter((s) => s.dead < 2);

  frog.x = Math.min(Math.max(frog.x, 8), W - 8);
  frog.y = Math.min(Math.max(frog.y, H * 0.4), H - 4);

  // ---- glowing pixel fireflies ----
  if (flies.length < 26) {
    flies.push({ x: Math.random() * W, y: Math.random() * H, t: Math.random() * 6, s: 0.5 + Math.random() });
  }
  for (const f of flies) {
    f.t += dt;
    f.x += Math.sin(f.t * f.s) * 6 * dt;
    f.y += Math.cos(f.t * 0.7 * f.s) * 4 * dt;
  }
}

function setFrog(state) {
  frog.state = state;
  frog.time = 0;
}

function drawSprite(img, def, state, frame, x, y, face, alpha = 1) {
  const [row] = def.rows[state];
  ctx.globalAlpha = alpha;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(face, 1);
  ctx.drawImage(img, frame * def.w, row * def.h, def.w, def.h, -def.ax, -def.ay, def.w, def.h);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function shadow(x, y, w) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y), w, w * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
}

function draw(time) {
  ctx.drawImage(background, 0, 0);

  // draw everything from back to front (higher on screen = further away)
  const list = [...skeletons.map((s) => ({ type: 's', y: s.y, o: s })), { type: 'f', y: frog.y, o: frog }];
  list.sort((a, b) => a.y - b.y);

  for (const item of list) {
    if (item.type === 'f') {
      const fps = frog.state === 'attack' ? 14 : frog.state === 'hop' ? 16 : 6;
      const f = frameOf(FROG.rows, frog.state, frog.time, fps, frog.state !== 'attack');
      shadow(frog.x, frog.y, 8);
      drawSprite(sprites.frog, FROG, frog.state, f, frog.x, frog.y, frog.face);
    } else {
      const s = item.o;
      const fps = s.state === 'walk' ? 10 : 10;
      const loop = s.state === 'walk' || s.state === 'idle';
      const f = frameOf(SKEL.rows, s.state, s.time, fps, loop);
      const alpha = s.state === 'death' ? Math.max(0, 1 - Math.max(0, s.dead - 1.2) / 0.8) : 1;
      if (s.state !== 'death') shadow(s.x, s.y, 9);
      // the skeleton picture looks left, so it is mirrored the other way than the frog
      drawSprite(sprites.skeleton, SKEL, s.state, f, s.x, s.y, -s.face, alpha);
    }
  }

  // fireflies: tiny blinking squares
  for (const fl of flies) {
    const on = Math.sin(time * 2 + fl.t * 3) > 0.3;
    if (!on) continue;
    ctx.fillStyle = 'rgba(255, 236, 120, 0.9)';
    ctx.fillRect(Math.round(fl.x), Math.round(fl.y), 1, 1);
    ctx.fillStyle = 'rgba(255, 236, 120, 0.25)';
    ctx.fillRect(Math.round(fl.x) - 1, Math.round(fl.y) - 1, 3, 3);
  }
}

// Only run the game while the arena is on screen
let arenaVisible = true;
new IntersectionObserver(([entry]) => { arenaVisible = entry.isIntersecting; }).observe(canvas);

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (sprites && arenaVisible && !document.hidden) {
    update(dt);
    draw(now / 1000);
  }
  requestAnimationFrame(loop);
}

const ready = Promise.all([
  loadImage(ASSETS + 'frog-sheet.png'),
  loadImage(ASSETS + 'skeleton-sheet.png'),
  loadImage(ASSETS + 'tiles.png')
]).then(([frogImg, skeletonImg, tiles]) => {
  sprites = { frog: frogImg, skeleton: skeletonImg, tiles };
  resize();
  buildBackground();
});

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(loop);

// =====================================================================
// PORTAL ARRIVAL
// =====================================================================

if (cameThroughPortal('top-down-shooter')) {
  playArrival({
    canvas: $('arrival'),
    colors: ['#9fd48a', '#39ff88', '#ffe14d', '#5be3d0', '#ffffff'],
    edge: '#39ff88',
    waitFor: ready
  });
}

// =====================================================================
// PHONE: the top bar gets a background once you scroll
// =====================================================================

const isTouch = window.matchMedia('(pointer: coarse)').matches;
const updateTopBar = () => document.body.classList.toggle('scrolled', window.scrollY > 60);
window.addEventListener('scroll', updateTopBar, { passive: true });
updateTopBar();

if (isTouch) {
  document.querySelector('.help').innerHTML = 'TAP · THE FROG JUMPS<br>AND STRIKES!';
}
