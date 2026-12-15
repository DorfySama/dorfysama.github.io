import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HEROES } from './heroes.js';
import { buildPlaceholder } from './placeholders.js';
import { createPixelIntro } from './intro.js';
import { playPortal } from './portal.js';

// =====================================================================
// DOM
// =====================================================================

const $ = (id) => document.getElementById(id);

const intro = $('intro');
const introBarFill = $('introBarFill');
const introPercent = $('introPercent');
const introPress = $('introPress');
if (window.matchMedia('(pointer: coarse)').matches) introPress.textContent = 'TAP TO START';

const app = $('app');
const canvas = $('stage');
const labelsBox = $('labels');

const detail = $('detail');
const detailKicker = $('detailKicker');
const detailName = $('detailName');
const detailTags = $('detailTags');
const detailDesc = $('detailDesc');
const detailFacts = $('detailFacts');
const enterBtn = $('enterBtn');

const banner = $('banner');
const bannerCard = $('bannerCard');
const bannerImg = $('bannerImg');
const bannerTitle = $('bannerTitle');
const bannerGallery = $('bannerGallery');

// =====================================================================
// SCENE
// =====================================================================

// high-performance: on laptops with two video cards this asks for the strong one
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
// Max 1.5 pixel density: looks the same, much less work for the video card
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();

// Soft "studio" reflections, so metal and glass don't look black
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
camera.position.set(0, 2.4, 12.5);
camera.lookAt(0, 0.9, 0);

scene.add(new THREE.HemisphereLight('#8090b0', '#0b0f1c', 0.5));

// Spotlight that follows the project in focus
const spot = new THREE.SpotLight('#ffffff', 90, 16, Math.PI / 9, 0.7, 1.4);
spot.position.set(0, 7.5, 3);
spot.castShadow = true;
spot.shadow.mapSize.set(1024, 1024);
spot.shadow.bias = -0.0005;
scene.add(spot, spot.target);

// Colored light behind the project in focus
const rim = new THREE.PointLight(HEROES[0].accent, 35, 9);
rim.position.set(0, 2.4, -2.2);
scene.add(rim);

function radialTexture(stops) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// Floor that fades into the page background
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 18),
  new THREE.MeshStandardMaterial({
    color: '#0b0f1a',
    roughness: 0.55,
    metalness: 0.2,
    transparent: true,
    depthWrite: false,
    alphaMap: radialTexture([[0, '#ffffff'], [0.5, '#777777'], [1, '#000000']])
  })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const glowTexture = radialTexture([[0, 'rgba(255,255,255,0.9)'], [0.35, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);

// Light beam behind the project in focus: shows "you are here"
function beamTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const vertical = ctx.createLinearGradient(0, 0, 0, 256);
  vertical.addColorStop(0, 'rgba(255,255,255,0)');
  vertical.addColorStop(0.6, 'rgba(255,255,255,0.5)');
  vertical.addColorStop(1, 'rgba(255,255,255,0.9)');
  ctx.fillStyle = vertical;
  ctx.fillRect(0, 0, 128, 256);
  // fade the left and right edges
  ctx.globalCompositeOperation = 'destination-in';
  const horizontal = ctx.createLinearGradient(0, 0, 128, 0);
  horizontal.addColorStop(0, 'rgba(0,0,0,0)');
  horizontal.addColorStop(0.5, 'rgba(0,0,0,1)');
  horizontal.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = horizontal;
  ctx.fillRect(0, 0, 128, 256);
  return new THREE.CanvasTexture(c);
}

const beamMaterial = new THREE.MeshBasicMaterial({
  map: beamTexture(),
  color: HEROES[0].accent,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  opacity: 0
});
const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6), beamMaterial);
beam.position.set(0, 3, -1.6);
scene.add(beam);

// =====================================================================
// LOADING MODELS
// =====================================================================

const gltfLoader = new GLTFLoader();

function findIdle(animations) {
  return animations.find((clip) => /idle/i.test(clip.name)) || animations[0];
}

// Measures a model. Animated (skinned) characters are measured in their current pose.
function measure(object) {
  object.updateMatrixWorld(true);
  let skinned = false;
  object.traverse((obj) => {
    if (obj.isSkinnedMesh) {
      obj.skeleton.update();
      skinned = true;
    }
  });
  return new THREE.Box3().setFromObject(object, skinned);
}

// Scales a model to the wanted size and puts it on the floor, centered
function fitModel(object, size, axis) {
  let box = measure(object);
  const dims = box.getSize(new THREE.Vector3());
  const current = axis === 'height' ? dims.y : Math.max(dims.x, dims.z);
  object.scale.multiplyScalar(size / current);

  box = measure(object);
  const center = box.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= box.min.y;
}

// Fixes for models that came from Unity / Blender
function prepareMaterials(model) {
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const material of materials) {
      material.transparent = false;
      material.depthWrite = true;
      material.alphaTest = 0;

      // Car lights glow with their own colors
      if (material.name === 'Lights' && material.map) {
        material.emissive = new THREE.Color('#ffffff');
        material.emissiveMap = material.map;
        material.emissiveIntensity = 0.9;
        material.needsUpdate = true;
      }
    }
  });
}

async function loadModel(hero) {
  if (hero.model) {
    try {
      const gltf = await gltfLoader.loadAsync(hero.model);
      prepareMaterials(gltf.scene);
      return { object: gltf.scene, animations: gltf.animations };
    } catch (error) {
      console.info(`No model at ${hero.model} yet, using a placeholder.`);
    }
  }
  return { object: await buildPlaceholder(hero.placeholder), animations: [] };
}

// =====================================================================
// PROJECT ITEMS
// =====================================================================

const items = HEROES.map((hero, index) => {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  // Glow on the floor under every project
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicMaterial({
      map: glowTexture,
      color: hero.accent,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.01;
  scene.add(glow);

  // Name label under the project
  const label = document.createElement('div');
  label.className = 'label';
  label.dataset.font = hero.font;
  label.style.setProperty('--label-accent', hero.accent);
  label.innerHTML = '<div class="label-name"></div><div class="label-tags"></div>';
  label.querySelector('.label-name').textContent = hero.name;
  label.querySelector('.label-tags').textContent = hero.tags;
  labelsBox.appendChild(label);

  return {
    hero,
    index,
    group,
    glow,
    label,
    proxy: null, // invisible box used to detect the mouse
    mixer: null,
    pos: 0,      // place in the row (0 = center, -1 left, 1 right ...)
    x: 0,
    y: 0,
    z: 0,
    scale: 0,
    rot: hero.faceY,
    wiggle: 0
  };
});

async function loadItem(item) {
  const { object, animations } = await loadModel(item.hero);

  // Put an animated character in its first idle frame before measuring it
  if (animations.length) {
    const poseMixer = new THREE.AnimationMixer(object);
    poseMixer.clipAction(findIdle(animations)).play();
    poseMixer.update(0);
  }

  fitModel(object, item.hero.size, item.hero.sizeAxis);

  // Measure before the model goes into its group: the group may be moving or scaled
  const box = measure(object);
  item.group.add(object);

  if (animations.length) {
    item.mixer = new THREE.AnimationMixer(object);
    item.mixer.clipAction(findIdle(animations)).play();
  }

  // Invisible box around the model: the mouse "hits" this box
  const size = box.getSize(new THREE.Vector3());
  const middle = box.getCenter(new THREE.Vector3());
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(size.x * 1.1, size.y * 1.1, size.z * 1.1),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  proxy.position.copy(middle);
  proxy.userData.index = item.index;
  item.group.add(proxy);
  item.proxy = proxy;
}

// =====================================================================
// STATE
// =====================================================================

const COUNT = items.length;
let center = 0;     // which project is in the middle
let hovered = -1;   // which project the mouse is over
let mode = 'row';   // 'row' or 'detail'
let selected = -1;  // which project page is open
let isReady = false;

// Distance of a project from the center, in steps (-2 ... 2 for five projects)
function offsetOf(index) {
  let d = (((index - center) % COUNT) + COUNT) % COUNT;
  if (d > COUNT / 2) d -= COUNT;
  return d;
}

function focusIndex() {
  return mode === 'detail' ? selected : center;
}

function setAccent(color) {
  document.documentElement.style.setProperty('--accent', color);
}

function setCenter(index) {
  if (mode !== 'row') return;
  center = ((index % COUNT) + COUNT) % COUNT;

  // A project that wraps around the row jumps to the other side out of view
  for (const item of items) {
    const d = offsetOf(item.index);
    if (Math.abs(d - item.pos) > COUNT / 2) item.pos += Math.sign(d - item.pos) * COUNT;
  }
  setAccent(HEROES[center].accent);
}

// =====================================================================
// PROJECT PAGE
// =====================================================================

function fillDetail(hero) {
  detail.dataset.font = hero.font;
  detailKicker.textContent = hero.kicker || '';
  detailName.textContent = hero.name;
  detailTags.textContent = hero.tags;
  detailDesc.textContent = hero.desc;

  detailFacts.innerHTML = '';
  (hero.facts || []).forEach(([label, value]) => {
    const row = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    row.append(dt, dd);
    detailFacts.appendChild(row);
  });

  enterBtn.href = hero.page || '#';
  enterBtn.textContent = hero.page ? 'Enter world →' : 'World coming soon';
  enterBtn.classList.toggle('locked', !hero.page);

  updateBanner(hero);
}

function setBannerPicture(src) {
  bannerImg.classList.add('fading');
  setTimeout(() => {
    bannerImg.src = src;
    bannerImg.onload = () => bannerImg.classList.remove('fading');
  }, 200);
}

function updateBanner(hero) {
  if (!hero.banner) {
    banner.classList.add('hidden');
    return;
  }

  banner.classList.remove('hidden');
  bannerImg.src = hero.banner;
  bannerImg.alt = `${hero.name} key art`;
  bannerTitle.textContent = hero.bannerLogo ? '' : hero.name;

  // Small pictures under the banner. Click one to show it big.
  bannerGallery.innerHTML = '';
  (hero.gallery || []).forEach(([full, thumb], i) => {
    const button = document.createElement('button');
    button.className = 'thumb' + (i === 0 ? ' active' : '');
    button.setAttribute('aria-label', `${hero.name} picture ${i + 1}`);
    const img = document.createElement('img');
    img.src = thumb;
    img.alt = '';
    button.appendChild(img);
    button.addEventListener('click', () => {
      bannerGallery.querySelectorAll('.thumb').forEach((t) => t.classList.remove('active'));
      button.classList.add('active');
      setBannerPicture(full);
      bannerTitle.textContent = hero.bannerLogo && i === 0 ? '' : hero.name;
    });
    bannerGallery.appendChild(button);
  });

  banner.classList.remove('shine');
  void banner.offsetWidth;
  banner.classList.add('shine');
}

// The banner tilts a little towards the mouse
window.addEventListener('pointermove', (event) => {
  if (mode !== 'detail') return;
  const rect = bannerCard.getBoundingClientRect();
  const x = (event.clientX - (rect.left + rect.width / 2)) / window.innerWidth;
  const y = (event.clientY - (rect.top + rect.height / 2)) / window.innerHeight;
  bannerCard.style.setProperty('--tilt-y', `${x * 10}deg`);
  bannerCard.style.setProperty('--tilt-x', `${-y * 10}deg`);
});

function openDetail(index) {
  const item = items[index];
  if (item.hero.locked) {
    item.wiggle = 1; // a locked project shakes "no"
    return;
  }

  mode = 'detail';
  selected = index;
  hovered = -1;
  detailSpin = 0;
  fillDetail(item.hero);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  document.body.classList.add('locked');
  app.classList.add('detail-open');
  detail.setAttribute('aria-hidden', 'false');
}

function closeDetail() {
  if (mode !== 'detail') return;
  mode = 'row';
  selected = -1;
  document.body.classList.remove('locked');
  app.classList.remove('detail-open');
  detail.setAttribute('aria-hidden', 'true');
  detail.scrollTop = 0;
  showModel(1);
}

// Phone: the model stands on top; when you scroll the project text up,
// the model slowly floats up and fades away, so it never covers the text
function showModel(amount) {
  canvas.style.opacity = amount === 1 ? '' : amount.toFixed(3);
  canvas.style.transform = amount === 1 ? '' : `translateY(${((amount - 1) * 60).toFixed(1)}px)`;
}

detail.addEventListener('scroll', () => {
  if (!isPhone || mode !== 'detail') return;
  const fade = Math.min(detail.scrollTop / (window.innerHeight * 0.28), 1);
  showModel(1 - fade);
}, { passive: true });

$('backBtn').addEventListener('click', closeDetail);

// ENTER WORLD: the portal effect, then the world page opens
let portalActive = false;
let portalCovered = false; // the black void covers the screen: no need to draw the 3D under it
enterBtn.addEventListener('click', (event) => {
  showModel(1); // the model is back for the portal
  const hero = HEROES[selected];
  if (!hero || !hero.page) {
    event.preventDefault();
    return;
  }
  event.preventDefault();
  if (portalActive) return;
  portalActive = true;
  try {
    sessionStorage.setItem('portal', hero.id);
    sessionStorage.setItem('introSeen', '1');
  } catch (error) {
    // storage blocked: the world just opens without the arrival animation
  }
  // Start loading the world page while the portal plays, so it opens faster
  const prefetch = document.createElement('link');
  prefetch.rel = 'prefetch';
  prefetch.href = hero.page;
  document.head.appendChild(prefetch);

  setTimeout(() => { portalCovered = true; }, 500);
  playPortal(hero.accent).then(() => {
    window.location.href = hero.page;
  });
});

// Coming back from a world page: the portal state must be reset (browser "back" button)
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    portalActive = false;
    portalCovered = false;
    document.querySelectorAll('.portal-canvas').forEach((c) => c.remove());
  }
});
$('prevBtn').addEventListener('click', () => setCenter(center - 1));
$('nextBtn').addEventListener('click', () => setCenter(center + 1));

// =====================================================================
// MOUSE: hover, click, drag
// =====================================================================

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downX = 0;
let downY = 0;
let isDragging = false;
let lastX = 0;
let detailSpin = 0;
let dragVelocity = 0;

function pickProject(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const proxies = items
    .filter((it) => it.proxy && it.group.visible && it.scale > 0.15)
    .map((it) => it.proxy);
  const hit = raycaster.intersectObjects(proxies, false)[0];
  return hit ? hit.object.userData.index : -1;
}

canvas.addEventListener('pointermove', (event) => {
  if (!isReady) return;

  if (isDragging) {
    dragVelocity = (event.clientX - lastX) * 0.01;
    detailSpin += dragVelocity;
    lastX = event.clientX;
    return;
  }

  const index = pickProject(event);
  if (mode === 'row') {
    hovered = index;
    canvas.classList.toggle('pointer', index !== -1);
  } else {
    canvas.classList.toggle('grab', index === selected);
  }
});

canvas.addEventListener('pointerleave', () => {
  hovered = -1;
});

canvas.addEventListener('pointerdown', (event) => {
  downX = event.clientX;
  downY = event.clientY;
  if (mode === 'detail' && pickProject(event) === selected) {
    isDragging = true;
    dragVelocity = 0;
    lastX = event.clientX;
    canvas.setPointerCapture(event.pointerId);
  }
});

canvas.addEventListener('pointerup', (event) => {
  const dx = event.clientX - downX;
  const dy = event.clientY - downY;
  const moved = Math.hypot(dx, dy);
  isDragging = false;

  // Swipe left or right (phones): the next or previous project comes to the center
  if (mode === 'row' && isReady && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    setCenter(center + (dx < 0 ? 1 : -1));
    return;
  }
  if (moved > 6 || mode !== 'row' || !isReady) return;

  const index = pickProject(event);
  if (index === -1) return;
  if (index === center) openDetail(index);
  else setCenter(index);
});

window.addEventListener('keydown', (event) => {
  if (!isReady) return;
  if (mode === 'row') {
    if (event.key === 'ArrowRight') setCenter(center + 1);
    if (event.key === 'ArrowLeft') setCenter(center - 1);
    if (event.key === 'Enter') openDetail(center);
  } else if (event.key === 'Escape') {
    closeDetail();
  }
});

// =====================================================================
// LAYOUT
// =====================================================================

// x position and size for each place in the row: center, 1 step, 2 steps, out of view
const ROW_X_WIDE = [0, 3.1, 5.4, 7.4];
const ROW_SCALE_WIDE = [1.25, 0.72, 0.5, 0];
// Phone: one big project in the middle, the neighbours only peek in from the edges
const ROW_X_PHONE = [0, 2.35, 4.2, 6];
const ROW_SCALE_PHONE = [1.1, 0.5, 0, 0];
let ROW_X = ROW_X_WIDE;
let ROW_SCALE = ROW_SCALE_WIDE;
let isPhone = false;

function table(values, t) {
  const i = Math.min(Math.floor(t), values.length - 2);
  const f = Math.min(t - i, 1);
  return values[i] + (values[i + 1] - values[i]) * f;
}

let rowSpread = 1;
let detailX = -3;
let detailY = 0;

function resize() {
  const width = app.clientWidth || window.innerWidth;
  const height = app.clientHeight || window.innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.fov = camera.aspect < 0.8 ? 46 : 30;
  camera.updateProjectionMatrix();

  // Narrow screens: projects stand closer together
  isPhone = camera.aspect < 0.8;
  document.body.classList.toggle('phone', isPhone);
  ROW_X = isPhone ? ROW_X_PHONE : ROW_X_WIDE;
  ROW_SCALE = isPhone ? ROW_SCALE_PHONE : ROW_SCALE_WIDE;
  rowSpread = isPhone ? 1 : THREE.MathUtils.clamp(camera.aspect / 1.78, 0.42, 1);
  $('rowHint').textContent = isPhone
    ? 'SWIPE · TAP THE CENTER TO OPEN'
    : 'CLICK A PROJECT TO BRING IT TO THE CENTER · CLICK AGAIN TO OPEN';

  // Project page: on wide screens the model goes to the left half, on phones to the top
  const halfWidth = 11.7 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
  if (camera.aspect < 0.8) {
    detailX = 0;
    detailY = 2.5;
  } else {
    detailX = -halfWidth * 0.48;
    detailY = 0;
  }
}

window.addEventListener('resize', resize);
resize();

function shortestAngle(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

const tmp = new THREE.Vector3();
const accentNow = new THREE.Color(HEROES[0].accent);
const accentTarget = new THREE.Color();

// =====================================================================
// LOOP
// =====================================================================

const clock = new THREE.Clock();

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  const kSlow = 1 - Math.exp(-dt * 7);
  const kFast = 1 - Math.exp(-dt * 11);

  for (const item of items) {
    const d = offsetOf(item.index);
    let tx;
    let ty = 0;
    let tz;
    let ts;
    let glowTarget;
    let k = kSlow;

    if (mode === 'row') {
      item.pos += (d - item.pos) * kSlow;
      const away = Math.abs(item.pos);
      tx = Math.sign(item.pos) * table(ROW_X, Math.min(away, 3)) * rowSpread;
      tz = -away * 0.9;
      ts = table(ROW_SCALE, Math.min(away, 3));

      // Hover: the project under the mouse grows, the others become equal and smaller
      if (hovered !== -1 && hovered !== center) {
        if (item.index === hovered) ts = 0.95;
        else if (Math.abs(d) <= 2) ts = Math.min(ts, 0.56);
      } else if (hovered === center && item.index === center) {
        ts *= 1.07;
      }

      glowTarget = item.index === center ? 0.6 : item.index === hovered ? 0.45 : 0.08;

      // Rotation: the center one spins slowly, the side ones look towards the center
      if (away < 0.5) item.rot += dt * 0.45;
      else item.rot += shortestAngle(item.rot, item.hero.faceY - item.pos * 0.3) * kSlow;
    } else if (item.index === selected) {
      // during the portal the project flies towards you
      tx = portalActive ? 0 : detailX;
      ty = detailY;
      tz = portalActive ? 4 : 0.8;
      ts = portalActive ? 2.4 : 1.55;
      glowTarget = 0.7;
      if (!isDragging) {
        detailSpin += dt * 0.15 + dragVelocity;
        dragVelocity *= 0.92;
      }
      item.rot += shortestAngle(item.rot, item.hero.faceY + detailSpin) * kFast;
    } else {
      // The other projects slide out fast: left ones to the left, right ones to the right
      tx = (d < 0 ? -1 : 1) * 16;
      tz = item.z;
      ts = item.scale;
      glowTarget = 0;
      k = kFast;
    }

    item.x += (tx - item.x) * k;
    item.y += (ty - item.y) * k;
    item.z += (tz - item.z) * k;
    item.scale += (ts - item.scale) * k;

    // Locked projects shake when clicked
    item.wiggle *= Math.exp(-dt * 4);
    const shake = Math.sin(time * 32) * item.wiggle * 0.25;

    item.group.position.set(item.x + shake * 0.3, item.y, item.z);
    item.group.scale.setScalar(Math.max(item.scale, 0.0001));
    item.group.rotation.y = item.rot + shake;
    item.group.visible = isReady && item.scale > 0.01 && Math.abs(item.x) < 15;

    item.glow.position.set(item.x, 0.01 + item.y, item.z);
    item.glow.scale.setScalar(Math.max(item.scale, 0.0001));
    item.glow.material.opacity += ((isReady ? glowTarget : 0) - item.glow.material.opacity) * kSlow;

    if (item.mixer) item.mixer.update(dt);
  }

  // Beam, spotlight and rim light follow the project in focus
  const focus = items[focusIndex()];
  beam.position.x += (focus.x - beam.position.x) * kSlow;
  beam.position.z = focus.z - 1.6;
  beamMaterial.opacity += ((isReady ? 0.32 : 0) - beamMaterial.opacity) * kSlow;
  accentTarget.set(focus.hero.accent);
  accentNow.lerp(accentTarget, kSlow);
  beamMaterial.color.copy(accentNow);
  rim.color.copy(accentNow);
  rim.position.x = focus.x;
  spot.position.x = focus.x;
  spot.target.position.set(focus.x, 0.5, focus.z);

  // Don't draw the 3D scene when it's scrolled out of view or hidden under the portal
  if (window.scrollY < window.innerHeight && !portalCovered) {
    renderer.render(scene, camera);
    updateLabels();
  }
  requestAnimationFrame(loop);
}

// Puts each name label under its project on the screen
function updateLabels() {
  const width = app.clientWidth;
  const height = app.clientHeight;
  const showCenterBig = hovered === -1 || hovered === center;

  for (const item of items) {
    tmp.set(item.x, item.y - 0.05, item.z).project(camera);
    const sx = (tmp.x * 0.5 + 0.5) * width;
    const sy = (-tmp.y * 0.5 + 0.5) * height + 14;

    item.label.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, 0)`;
    const visible = isReady && mode === 'row';
    const shown = !isPhone || item.index === center; // on a phone only the center name
    item.label.style.opacity = visible && shown ? Math.min(Math.max((item.scale - 0.2) * 3, 0), 1) : 0;
    item.label.classList.toggle('center', item.index === center && showCenterBig);
    item.label.classList.toggle('hover', item.index === hovered && hovered !== center);
  }
}

loop();

// =====================================================================
// INTRO
// =====================================================================

// Coming back from a world (or the intro was already seen): skip the intro
const params = new URLSearchParams(window.location.search);
const cameFrom = params.get('from');
let introSeen = false;
try {
  introSeen = sessionStorage.getItem('introSeen') === '1';
} catch (error) {
  // ignore
}
const skipIntro = introSeen || Boolean(cameFrom);

let loadedCount = 0;
items.forEach((item) => {
  loadItem(item).finally(() => {
    loadedCount += 1;
  });
});

function showRow() {
  for (const item of items) {
    item.pos = offsetOf(item.index);
    item.x = Math.sign(item.pos) * table(ROW_X, Math.abs(item.pos)) * rowSpread;
    item.z = -Math.abs(item.pos) * 0.9;
    item.scale = 0;
  }
  setAccent(HEROES[center].accent);
  document.body.classList.remove('locked');
  isReady = true;
}

if (skipIntro) {
  const back = HEROES.findIndex((hero) => hero.id === cameFrom);
  if (back !== -1) center = back;
  intro.remove();
  app.classList.add('visible');
  showRow();
} else {
  const pixelIntro = createPixelIntro($('introCanvas'), $('introSub'));
  let introProgress = 0;
  let introReady = false;
  let logoBuilt = false;

  pixelIntro.onAssembled = () => {
    logoBuilt = true;
  };

  const introTimer = setInterval(() => {
    // The bar can't go further than the share of projects that are already loaded
    const limit = 10 + (loadedCount / COUNT) * 90;
    introProgress = Math.min(introProgress + Math.random() * 8, limit);

    introBarFill.style.width = introProgress + '%';
    introPercent.textContent = 'LOADING ' + Math.floor(introProgress) + '%';

    // Ready when everything is loaded AND the pixel logo is built
    if (introProgress >= 100 && logoBuilt) {
      clearInterval(introTimer);
      introReady = true;
      introPercent.textContent = 'READY';
      introPress.classList.add('show');
    }
  }, 120);

  const startSite = () => {
    if (!introReady) return;
    introReady = false;
    try {
      sessionStorage.setItem('introSeen', '1');
    } catch (error) {
      // ignore
    }
    intro.classList.add('leave');
    app.classList.add('visible');
    pixelIntro.explode().then(() => intro.remove());
    showRow();
  };

  window.addEventListener('keydown', startSite);
  intro.addEventListener('click', startSite);
}

// =====================================================================
// ABOUT PAGE: scroll effects
// =====================================================================

// Blocks slide in when they come into view
const revealObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  }
}, { threshold: 0.15 });

document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

// The 3D scene fades a little as you scroll down
window.addEventListener('scroll', () => {
  const scrolled = Math.min(window.scrollY / window.innerHeight, 1);
  document.documentElement.style.setProperty('--scrolled', scrolled.toFixed(3));
}, { passive: true });
