import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { playArrival, cameThroughPortal } from '../../js/arrival.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const lerp = (a, b, t) => a + (b - a) * t;

// =====================================================================
// SCROLL + MOUSE
// =====================================================================

let scrollY = window.scrollY;
let scrollSpeed = 0;
let lastScrollY = scrollY;
let lastStamp = performance.now();
const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

window.addEventListener('scroll', () => {
  const now = performance.now();
  scrollY = window.scrollY;
  scrollSpeed = lerp(scrollSpeed, (scrollY - lastScrollY) / Math.max((now - lastStamp) / 1000, 0.001), 0.25);
  lastScrollY = scrollY;
  lastStamp = now;
  document.documentElement.style.setProperty('--scroll', scrollY.toFixed(0));
}, { passive: true });

window.addEventListener('pointermove', (event) => {
  mouse.x = event.clientX;
  mouse.y = event.clientY;
});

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
// FIREFLIES AND FALLING LEAVES (2D canvas)
// =====================================================================

const fx = $('fireflies');
const fctx = fx.getContext('2d');
let fdpr = 1;

function resizeFx() {
  fdpr = Math.min(window.devicePixelRatio, 1.5);
  fx.width = window.innerWidth * fdpr;
  fx.height = window.innerHeight * fdpr;
}
resizeFx();
window.addEventListener('resize', resizeFx);

const small = window.innerWidth < 800;
const flies = Array.from({ length: small ? 18 : 32 }, () => ({
  x: Math.random() * window.innerWidth,
  y: Math.random() * window.innerHeight,
  vx: (Math.random() - 0.5) * 20,
  vy: (Math.random() - 0.5) * 20,
  phase: Math.random() * Math.PI * 2,
  size: 1.5 + Math.random() * 2,
  color: Math.random() < 0.7 ? '255, 214, 110' : '190, 240, 140'
}));
const LEAF_COLORS = ['#e8892c', '#d9a441', '#b85c1e', '#8fcf6a'];
const leaves = Array.from({ length: small ? 8 : 14 }, () => newLeaf(true));

function newLeaf(anywhere) {
  return {
    x: Math.random() * window.innerWidth,
    y: anywhere ? Math.random() * window.innerHeight : -20,
    vy: 25 + Math.random() * 35,
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 2,
    sway: 20 + Math.random() * 30,
    phase: Math.random() * Math.PI * 2,
    size: 5 + Math.random() * 5,
    color: LEAF_COLORS[(Math.random() * LEAF_COLORS.length) | 0]
  };
}

function drawFx(dt, time) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  fctx.setTransform(fdpr, 0, 0, fdpr, 0, 0);
  fctx.clearRect(0, 0, w, h);

  // fireflies wander and glow (additive light)
  fctx.globalCompositeOperation = 'lighter';
  for (const f of flies) {
    f.vx += (Math.random() - 0.5) * 30 * dt;
    f.vy += (Math.random() - 0.5) * 30 * dt;
    f.vx = clamp(f.vx, -25, 25);
    f.vy = clamp(f.vy, -25, 25);
    f.x = (f.x + f.vx * dt + w) % w;
    f.y = (f.y + (f.vy - scrollSpeed * 0.08) * dt + h) % h;
    const glow = 0.35 + 0.65 * Math.max(0, Math.sin(time * 1.8 + f.phase));
    fctx.fillStyle = `rgba(${f.color}, ${0.18 * glow})`;
    fctx.beginPath();
    fctx.arc(f.x, f.y, f.size * 5, 0, Math.PI * 2);
    fctx.fill();
    fctx.fillStyle = `rgba(${f.color}, ${0.9 * glow})`;
    fctx.beginPath();
    fctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
    fctx.fill();
  }

  // leaves fall and sway
  fctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < leaves.length; i++) {
    const l = leaves[i];
    l.x += Math.sin(time * 1.2 + l.phase) * l.sway * dt;
    l.y += (l.vy - scrollSpeed * 0.1) * dt;
    l.rot += l.vr * dt;
    if (l.y > h + 20 || l.y < -60) leaves[i] = newLeaf(false);
    const c = Math.cos(l.rot) * fdpr;
    const s = Math.sin(l.rot) * fdpr;
    fctx.setTransform(c, s, -s, c, l.x * fdpr, l.y * fdpr);
    fctx.globalAlpha = 0.8;
    fctx.fillStyle = l.color;
    fctx.beginPath();
    fctx.ellipse(0, 0, l.size, l.size * 0.45, 0, 0, Math.PI * 2);
    fctx.fill();
    fctx.globalAlpha = 1;
  }
  if (scrollSpeed && performance.now() - lastStamp > 120) scrollSpeed *= Math.exp(-dt * 6);
}

// =====================================================================
// THE RABBIT BUDDY (3D, bottom-left corner)
// =====================================================================

const buddy = $('buddy');
const bubble = $('buddyBubble');
const canvas = $('buddyCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight('#fff1d6', '#3a2410', 1.6));
const sun = new THREE.DirectionalLight('#ffd9a0', 2.4);
sun.position.set(2, 4, 3);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
camera.position.set(0, 1.15, 4.4);
camera.lookAt(0, 0.95, 0);

const holder = new THREE.Group();
scene.add(holder);
let mixer = null;
let head = null;
let headRest = null;
let ready = false;
let resolveReady;
const readyPromise = new Promise((r) => { resolveReady = r; });

new GLTFLoader().load('../../models/rabbit_web.glb', (gltf) => {
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => { m.transparent = false; });
    }
    // find the head bone, so the rabbit can turn its head to the cursor
    if (o.isBone && /head$/i.test(o.name) && !head) head = o;
  });
  if (head) headRest = head.quaternion.clone();

  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(gltf.animations[0]).play();
    mixer.update(0);
  }

  // fit: 1.9 tall, standing on the ground
  model.updateMatrixWorld(true);
  model.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.update(); });
  const box = new THREE.Box3().setFromObject(model, true);
  const size = box.getSize(new THREE.Vector3());
  model.scale.multiplyScalar(1.9 / size.y);
  model.updateMatrixWorld(true);
  box.setFromObject(model, true);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);

  holder.add(model);
  renderer.compileAsync(scene, camera).catch(() => {}).finally(() => {
    ready = true;
    resolveReady();
  });
});

function resizeBuddy() {
  const rect = buddy.getBoundingClientRect();
  renderer.setSize(rect.width, rect.height, false);
  camera.aspect = rect.width / rect.height;
  camera.updateProjectionMatrix();
}
resizeBuddy();
window.addEventListener('resize', resizeBuddy);

// Speech bubble
const LINES = ['Hi there!', 'Got a carrot?', "Let's fight some wolves!", 'Hey, that tickles!', 'Scroll down, there is more!', 'I have a sword, you know.'];
let bubbleTimer = 0;
function say(text, ms = 2200) {
  bubble.textContent = text;
  bubble.classList.add('show');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => bubble.classList.remove('show'), ms);
}

// Click: the rabbit hops and says something
let hop = 0;
canvas.addEventListener('click', () => {
  hop = 1;
  say(LINES[(Math.random() * LINES.length) | 0]);
});

let bodyYaw = 0;
let headYaw = 0;
let headPitch = 0;

function updateBuddy(dt, time) {
  if (!ready) return;
  // reset the head first, so the turn below never adds up frame after frame
  if (head && headRest) head.quaternion.copy(headRest);
  if (mixer) mixer.update(dt);

  // where the cursor is, seen from the rabbit's eyes
  const rect = buddy.getBoundingClientRect();
  const eyeX = rect.left + rect.width / 2;
  const eyeY = rect.top + rect.height * 0.25;
  const dx = (mouse.x - eyeX) / window.innerWidth;
  const dy = (mouse.y - eyeY) / window.innerHeight;

  // the body turns a little, the head turns more
  bodyYaw = lerp(bodyYaw, clamp(dx * 1.2, -0.6, 0.6), 0.08);
  headYaw = lerp(headYaw, clamp(dx * 1.6, -0.7, 0.7), 0.12);
  headPitch = lerp(headPitch, clamp(dy * 1.2, -0.4, 0.5), 0.12);
  holder.rotation.y = bodyYaw;
  if (head) {
    head.rotateY(headYaw - bodyYaw * 0.5);
    head.rotateX(headPitch);
  }

  // hop when clicked
  hop = Math.max(0, hop - dt * 2.2);
  holder.position.y = Math.sin((1 - hop) * Math.PI) * 0.35 * (hop > 0 ? 1 : 0);
  holder.scale.set(1 + Math.sin(time * 2) * 0.005, 1 - Math.sin(time * 2) * 0.005, 1);

  renderer.render(scene, camera);
}

// =====================================================================
// LOOP + PORTAL ARRIVAL
// =====================================================================

const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  drawFx(dt, time);
  // no need to draw the rabbit while he is hidden
  if (!document.body.classList.contains('buddy-away')) updateBuddy(dt, time);
  requestAnimationFrame(loop);
}
loop();

const fromPortal = cameThroughPortal('simply');
const sayHello = () => setTimeout(() => say("Psst… I'm watching you", 3000), 900);

if (fromPortal) {
  playArrival({
    canvas: $('arrival'),
    colors: ['#e0b67a', '#ffd27a', '#8fcf6a', '#ff9a2e', '#ffffff'],
    edge: '#ffb05a',
    waitFor: readyPromise,
    onOpen: sayHello
  });
} else {
  readyPromise.then(sayHello);
}

// =====================================================================
// PHONE: the top bar gets a background once you scroll
// =====================================================================

const isTouch = window.matchMedia('(pointer: coarse)').matches;
const updateTopBar = () => document.body.classList.toggle('scrolled', window.scrollY > 60);
window.addEventListener('scroll', updateTopBar, { passive: true });
updateTopBar();

// On a phone the rabbit would cover the text, so he hides while you read
// and comes back on the first screen and at the end of the page
function updateBuddySpot() {
  if (window.innerWidth > 800) return;
  const nearTop = window.scrollY < window.innerHeight * 0.5;
  const nearEnd = window.scrollY + window.innerHeight > document.documentElement.scrollHeight - 260;
  document.body.classList.toggle('buddy-away', !nearTop && !nearEnd);
}
window.addEventListener('scroll', updateBuddySpot, { passive: true });
updateBuddySpot();
