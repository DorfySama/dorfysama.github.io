import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { playArrival, cameThroughPortal } from '../../js/arrival.js';

const isTouch = window.matchMedia('(pointer: coarse)').matches;

const $ = (id) => document.getElementById(id);
const clamp01 = (t) => Math.min(Math.max(t, 0), 1);
const smoothstep = (a, b, t) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;
const shortestAngle = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// =====================================================================
// SCROLL + MOUSE TRACKING
// =====================================================================

let scrollY = window.scrollY;
let scrollSpeed = 0;        // px per second, smoothed
let lastScrollTime = 0;
let lastScrollY = scrollY;
let lastScrollStamp = performance.now();
const mouse = { x: 0, y: 0 }; // -1 ... 1

window.addEventListener('scroll', () => {
  const now = performance.now();
  scrollY = window.scrollY;
  const dt = Math.max((now - lastScrollStamp) / 1000, 0.001);
  const instant = (scrollY - lastScrollY) / dt;
  scrollSpeed = lerp(scrollSpeed, instant, 0.25);
  lastScrollY = scrollY;
  lastScrollStamp = now;
  lastScrollTime = now;
  document.documentElement.style.setProperty('--scroll', scrollY.toFixed(0));
}, { passive: true });

window.addEventListener('pointermove', (event) => {
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = (event.clientY / window.innerHeight) * 2 - 1;
});

// =====================================================================
// PORTAL ARRIVAL: the world opens from the middle
// =====================================================================

const fromPortal = cameThroughPortal('sakura-drive');

// =====================================================================
// BLOCKS APPEAR WHEN THEY COME INTO VIEW
// =====================================================================

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) entry.target.classList.add('visible');
  }
}, { threshold: 0.12 });
document.querySelectorAll('.block').forEach((el) => observer.observe(el));

// =====================================================================
// SCREENSHOT VIEWER
// =====================================================================

const viewer = $('viewer');
const viewerImg = $('viewerImg');
document.querySelectorAll('.shot').forEach((shot) => {
  shot.addEventListener('click', () => {
    viewerImg.src = shot.dataset.full;
    viewer.hidden = false;
    // the video pauses while you look at a picture
    document.querySelectorAll('video').forEach((v) => v.pause());
  });
});
function closeViewer() {
  viewer.hidden = true;
}
$('viewerClose').addEventListener('click', closeViewer);
viewer.addEventListener('click', (event) => {
  if (event.target === viewer) closeViewer();
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeViewer();
});

// =====================================================================
// FALLING SAKURA PETALS (2D canvas)
// =====================================================================

const petalCanvas = $('petals');
const pctx = petalCanvas.getContext('2d');
const petals = [];
const PETAL_COLORS = ['#f7b9cc', '#ff9fbd', '#ffd6e3', '#f48fb1'];

let petalDpr = 1;
function resizePetals() {
  const dpr = Math.min(window.devicePixelRatio, 1.5);
  petalDpr = dpr;
  petalCanvas.width = window.innerWidth * dpr;
  petalCanvas.height = window.innerHeight * dpr;
  pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function makePetal(burst = false) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const depth = 0.5 + Math.random() * 0.8; // bigger = closer
  const petal = {
    x: Math.random() * w,
    y: burst ? h / 2 : -20 - Math.random() * h,
    vx: 0,
    vy: (20 + Math.random() * 30) * depth,
    size: (5 + Math.random() * 6) * depth,
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 2,
    phase: Math.random() * Math.PI * 2,
    sway: 20 + Math.random() * 30,
    color: PETAL_COLORS[(Math.random() * PETAL_COLORS.length) | 0],
    depth,
    life: burst ? 1 : Infinity
  };
  if (burst) {
    // Petals fly out of the portal in every direction
    const angle = Math.random() * Math.PI * 2;
    const speed = 200 + Math.random() * 500;
    petal.x = w / 2;
    petal.vx = Math.cos(angle) * speed;
    petal.vy = Math.sin(angle) * speed;
  }
  return petal;
}

const PETAL_COUNT = window.innerWidth < 800 ? 25 : 45;
for (let i = 0; i < PETAL_COUNT; i++) {
  const p = makePetal();
  p.y = Math.random() * window.innerHeight;
  petals.push(p);
}

function drawPetals(dt, time) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  pctx.setTransform(petalDpr, 0, 0, petalDpr, 0, 0);
  pctx.clearRect(0, 0, w, h);

  // Scrolling makes wind: petals fly up when you scroll down fast
  const wind = -scrollSpeed * 0.15;

  for (let i = petals.length - 1; i >= 0; i--) {
    const p = petals[i];
    if (p.life !== Infinity) {
      // burst petals slow down and fade
      p.vx *= 0.96;
      p.vy = p.vy * 0.96 + 30 * dt;
      p.life -= dt * 0.45;
      if (p.life <= 0) {
        petals.splice(i, 1);
        continue;
      }
    }

    p.x += (p.vx + Math.sin(time * 1.3 + p.phase) * p.sway) * dt;
    p.y += (p.vy + wind * p.depth) * dt;
    p.rot += p.vr * dt;

    if (p.life === Infinity) {
      if (p.y > h + 20) { p.y = -20; p.x = Math.random() * w; }
      if (p.y < -40) { p.y = h + 10; p.x = Math.random() * w; }
      if (p.x > w + 20) p.x = -20;
      if (p.x < -20) p.x = w + 20;
    }

    // setTransform instead of save/restore: much cheaper for many petals
    const flip = 0.55 + 0.45 * Math.sin(time * 3 + p.phase); // flipping in the air
    const cos = Math.cos(p.rot) * petalDpr;
    const sin = Math.sin(p.rot) * petalDpr;
    pctx.setTransform(cos, sin, -sin * flip, cos * flip, p.x * petalDpr, p.y * petalDpr);
    pctx.globalAlpha = (p.life === Infinity ? 0.85 : clamp01(p.life)) * (0.5 + p.depth * 0.4);
    pctx.fillStyle = p.color;
    pctx.beginPath();
    pctx.moveTo(0, -p.size);
    pctx.quadraticCurveTo(p.size, -p.size * 0.2, 0, p.size);
    pctx.quadraticCurveTo(-p.size, -p.size * 0.2, 0, -p.size);
    pctx.fill();
  }
}

// =====================================================================
// SPEEDOMETER: how fast you scroll
// =====================================================================

const speedo = $('speedo');
const speedoNeedle = $('speedoNeedle');
const speedoFill = $('speedoFill');
const speedoValue = $('speedoValue');
let shownSpeed = 0;

function updateSpeedo(dt, blend) {
  const kmh = Math.min(Math.abs(scrollSpeed) / 12, 260);
  shownSpeed = lerp(shownSpeed, kmh, 1 - Math.exp(-dt * 6));
  const t = shownSpeed / 260;
  speedoNeedle.style.transform = `rotate(${-125 + t * 250}deg)`;
  speedoFill.style.strokeDashoffset = String(240 - t * 240);
  speedoValue.textContent = Math.round(shownSpeed);
  speedo.classList.toggle('show', blend > 0.6);
}

// =====================================================================
// 3D: THE CAR
// =====================================================================

const U = 0.01;          // 1 CSS pixel = 0.01 world units (the page is the road)
const CAR_LENGTH = 1.9;  // car length on the road (= 190 px from above)
const TOP_HEIGHT = 25;   // camera height in top view

const canvas = $('carCanvas');
// high-performance: on laptops with two video cards this asks for the strong one
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
// Max 1.5 pixel density: looks the same, much less work for the video card
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
// Reflections are built a moment later, not during the page load
setTimeout(() => {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  pmrem.dispose();
  needsDraw = true;
}, 0);

scene.add(new THREE.HemisphereLight('#ffd9e6', '#1a1030', 1.1));
const sun = new THREE.DirectionalLight('#ffffff', 2.2);
scene.add(sun, sun.target);
const pinkLight = new THREE.PointLight('#ff5d8f', 18, 6);
scene.add(pinkLight);

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

// car root: position + direction. The model inside is turned so its nose looks to +z.
const car = new THREE.Group();
scene.add(car);
let carReady = false;
let resolveCarReady;
const carReadyPromise = new Promise((resolve) => { resolveCarReady = resolve; });

// Soft shadow under the car
function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.75)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1),
  new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.scale.set(CAR_LENGTH * 0.62, CAR_LENGTH * 1.25, 1);
shadow.position.y = 0.005;
car.add(shadow);

new GLTFLoader().load('../../models/sakura_drive_car_web.glb', (gltf) => {
  const model = gltf.scene;
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of materials) {
      m.transparent = false;
      if (m.name === 'Lights' && m.map) {
        m.emissive = new THREE.Color('#ffffff');
        m.emissiveMap = m.map;
        m.emissiveIntensity = 1.2;
      }
    }
  });

  // Turn the model so its nose points to +z (towards the bottom of the page)
  model.rotation.y = CAR_TURN;

  // Fit: length = CAR_LENGTH, centered, wheels on the ground
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  model.scale.multiplyScalar(CAR_LENGTH / Math.max(size.x, size.z));
  box.setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);

  car.add(model);

  // Prepare all shaders before the first frame, so the first frames don't stutter
  renderer.compileAsync(scene, camera).catch(() => {}).finally(() => {
    carReady = true;
    needsDraw = true;
    resolveCarReady();
  });
});

// Turn of the model inside its root. Change this if the car drives backwards.
const CAR_TURN = Math.PI;

// ---------- the road: route line and parking bays ----------

let sections = [];
const roadGroup = new THREE.Group();
scene.add(roadGroup);
let hero = { x: 0, z: 0 };

function bayMesh(side) {
  // A parking bay: open towards the middle of the screen, like a real parking spot
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false });
  const length = CAR_LENGTH * 1.25;
  const width = CAR_LENGTH * 0.62;
  const thick = 0.035;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(thick, width), material);
  back.position.x = side * length / 2;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(length, thick), material);
  top.position.z = -width / 2;
  const bottom = top.clone();
  bottom.position.z = width / 2;
  group.add(back, top, bottom);
  group.children.forEach((m) => { m.rotation.x = -Math.PI / 2; });
  group.position.y = 0.004;
  group.userData.material = material;
  return group;
}

function routeX(pageY) {
  // Where the car drives at this height of the page: it weaves to the free side of each block
  if (!sections.length) return hero.x;
  const first = sections[0];
  if (pageY <= first.y) {
    return lerp(hero.x, first.laneX, smoothstep(window.innerHeight * 0.9, first.y, pageY));
  }
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i];
    const b = sections[i + 1];
    if (pageY <= b.y) return lerp(a.laneX, b.laneX, smoothstep(a.y, b.y, pageY));
  }
  return sections[sections.length - 1].laneX;
}

function layout() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  resizePetals();

  const narrow = w < 800;
  hero = { x: narrow ? 0 : w * 0.25 * U, z: h * (narrow ? 0.72 : 0.55) * U };
  sun.position.set(hero.x + 4, 10, hero.z + 6);

  roadGroup.clear();
  sections = [...document.querySelectorAll('.block')].map((el) => {
    const rect = el.getBoundingClientRect();
    const y = rect.top + window.scrollY + rect.height / 2;
    const side = el.dataset.side === 'left' ? 1 : -1; // the car goes to the other side
    // lane = where the car drives; bay = parking spot, pushed further out so it's not on the road
    const laneX = narrow ? 0 : side * w * 0.2 * U;
    const bayX = narrow ? 0 : side * w * 0.36 * U;
    const bay = bayMesh(side);
    bay.position.set(bayX, 0.004, y * U);
    if (!narrow) roadGroup.add(bay);
    return { y, side, laneX, bayX, bay };
  });

  // Dashed route line, like a GPS path on a minimap
  const points = [];
  const pageHeight = document.documentElement.scrollHeight;
  for (let y = h * 0.8; y < pageHeight; y += 20) {
    points.push(new THREE.Vector3(routeX(y), 0.003, y * U));
  }
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineDashedMaterial({ color: '#ff9fbd', dashSize: 0.18, gapSize: 0.16, transparent: true, opacity: 0.45 })
  );
  line.computeLineDistances();
  roadGroup.add(line);
}

window.addEventListener('resize', () => {
  layout();
  needsDraw = true;
});
window.addEventListener('load', layout);
layout();

// ---------- camera views ----------

const heroCamPos = new THREE.Vector3();
const heroLook = new THREE.Vector3();
const topCamPos = new THREE.Vector3();
const topLook = new THREE.Vector3();
const look = new THREE.Vector3();
const upHero = new THREE.Vector3(0, 1, 0);
const upTop = new THREE.Vector3(0, 0, -1);

const carState = { x: 0, z: 0, yaw: 0 };
const lastDrawn = { x: 0, z: 0, yaw: 0, scroll: -1 };
let needsDraw = true;
let carStarted = false;
let parkedSection = null;
let driveDirection = 1;

// =====================================================================
// LOOP
// =====================================================================

const clock = new THREE.Clock();

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  const w = window.innerWidth;
  const h = window.innerHeight;

  // speed falls back to zero when scrolling stops
  if (performance.now() - lastScrollTime > 120) scrollSpeed *= Math.exp(-dt * 6);

  // 0 = hero view (car looks at you), 1 = top view (the page is the road)
  const blend = smoothstep(0.12, 0.85, scrollY / h);
  const eased = blend * blend * (3 - 2 * blend);

  // --- camera: flies from the front view up into the sky ---
  const screenCenterZ = (scrollY + h / 2) * U;
  heroCamPos.set(hero.x - (w < 800 ? 0 : 1.5), 1.15, hero.z + 5.2);
  // phone: look a bit above the car, so the car sits low on the screen, under the text
  heroLook.set(hero.x - (w < 800 ? 0 : 0.95), w < 800 ? 1.3 : 0.35, hero.z);
  topCamPos.set(0, TOP_HEIGHT, screenCenterZ);
  topLook.set(0, 0, screenCenterZ);
  const topFov = THREE.MathUtils.radToDeg(2 * Math.atan((h * U) / 2 / TOP_HEIGHT));

  camera.position.lerpVectors(heroCamPos, topCamPos, eased);
  look.lerpVectors(heroLook, topLook, eased);
  camera.up.copy(upHero).lerp(upTop, eased).normalize();
  camera.fov = lerp(w < 800 ? 42 : 30, topFov, eased);
  camera.updateProjectionMatrix();
  camera.lookAt(look);

  // --- where the car wants to be ---
  // hero: stands still and turns to follow the mouse
  // on a phone there is no mouse, so the car slowly looks around by itself
  const sway = isTouch ? Math.sin(time * 0.6) * 0.6 : 0;
  const heroYaw = Math.PI - 0.55 + mouse.x * 0.9 + sway;
  // driving: follows the screen down the road, weaving to the free side
  const pageY = scrollY + h / 2;
  const driveX = routeX(pageY);
  const ahead = routeX(pageY + 60) - routeX(pageY - 60);
  // Which way the car drives: down when you scroll down, it turns around when you scroll up
  if (scrollSpeed > 150) driveDirection = 1;
  if (scrollSpeed < -150) driveDirection = -1;
  // + PI: the model's nose looks to -z, so we turn it to face the way it drives
  const driveYaw = Math.atan2(ahead * driveDirection, 120 * U * driveDirection) + Math.PI;

  let targetX = lerp(hero.x, driveX, eased);
  let targetZ = lerp(hero.z, screenCenterZ, eased);
  let targetYaw = blend < 0.5 ? heroYaw : driveYaw;

  // parking: when you stop scrolling next to a block, the car parks beside it
  parkedSection = null;
  const idle = performance.now() - lastScrollTime > 450;
  if (blend > 0.98 && idle && w >= 800) {
    for (const s of sections) {
      if (Math.abs(s.y - pageY) < h * 0.35) parkedSection = s;
    }
  }
  if (parkedSection) {
    targetX = parkedSection.bayX;
    targetZ = parkedSection.y * U;
    targetYaw = parkedSection.side > 0 ? -Math.PI / 2 : Math.PI / 2; // nose looks at the text
  }

  if (!carStarted) {
    Object.assign(carState, { x: targetX, z: targetZ, yaw: targetYaw });
    carStarted = true;
  }

  const kMove = 1 - Math.exp(-dt * (parkedSection ? 3 : 7));
  const kTurn = 1 - Math.exp(-dt * (parkedSection ? 3.5 : 6));
  carState.x = lerp(carState.x, targetX, kMove);
  carState.z = lerp(carState.z, targetZ, kMove);
  carState.yaw += shortestAngle(carState.yaw, targetYaw) * kTurn;


  car.position.set(carState.x, 0, carState.z);
  car.rotation.set(0, carState.yaw, 0);

  // small idle bounce in the hero view
  car.position.y = blend < 0.5 ? Math.sin(time * 2) * 0.01 : 0;

  pinkLight.position.set(carState.x, 0.6, carState.z + 1.4);

  // parking bays light up when the car parks there
  for (const s of sections) {
    const target = s === parkedSection ? 0.7 : 0.16 * blend;
    const m = s.bay.userData.material;
    m.opacity = lerp(m.opacity, target, 0.08);
  }
  roadGroup.visible = blend > 0.05;

  // Draw the 3D only when something changed (saves a lot of work when you just read)
  const moving = Math.abs(carState.x - lastDrawn.x) + Math.abs(carState.z - lastDrawn.z)
    + Math.abs(carState.yaw - lastDrawn.yaw) + Math.abs(scrollY - lastDrawn.scroll) > 0.0005
    || blend < 0.5 || needsDraw;
  if (carReady && moving) {
    renderer.render(scene, camera);
    lastDrawn.x = carState.x;
    lastDrawn.z = carState.z;
    lastDrawn.yaw = carState.yaw;
    lastDrawn.scroll = scrollY;
    needsDraw = false;
  }
  drawPetals(dt, time);
  updateSpeedo(dt, blend);
  requestAnimationFrame(loop);
}

resizePetals();
loop();
if (fromPortal) {
  playArrival({
    canvas: $('arrival'),
    colors: ['#f0a6bf', '#ff2bd6', '#00f0ff', '#b14bff', '#39ff88', '#ffffff'],
    edge: '#ff5d8f',
    waitFor: carReadyPromise,
    onOpen: () => {
      for (let i = 0; i < 80; i++) petals.push(makePetal(true));
    }
  });
}

// =====================================================================
// PHONE: the top bar gets a background once you scroll
// =====================================================================

const updateTopBar = () => document.body.classList.toggle('scrolled', window.scrollY > 60);
window.addEventListener('scroll', updateTopBar, { passive: true });
updateTopBar();

if (isTouch) {
  document.querySelector('.hint').innerHTML = 'TOUCH THE SCREEN · THE CAR IS WATCHING<br>SCROLL · IT DRIVES';
}
