// Simple stand-in models, shown until the real .glb files are exported.

import * as THREE from 'three';

function mat(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...options });
}

function withShadows(group) {
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return group;
}

function buildCar() {
  const car = new THREE.Group();

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.38, 1.05), mat('#f2f0ec', { metalness: 0.3, roughness: 0.3 }));
  body.position.y = 0.42;
  car.add(body);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.9), mat('#1a1d26', { metalness: 0.6, roughness: 0.2 }));
  cabin.position.set(-0.15, 0.78, 0);
  car.add(cabin);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.06, 1.07), mat('#e46a8c'));
  stripe.position.y = 0.36;
  car.add(stripe);

  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.2, 24);
  const wheelMat = mat('#16181f', { roughness: 0.8 });
  const wheelSpots = [[0.78, 0.55], [0.78, -0.55], [-0.78, 0.55], [-0.78, -0.55]];

  for (const [x, z] of wheelSpots) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, 0.24, z);
    car.add(wheel);
  }

  return withShadows(car);
}

function buildRabbit() {
  const rabbit = new THREE.Group();
  const fur = mat('#b8643a', { roughness: 0.8 });
  const light = mat('#e9dcc8', { roughness: 0.8 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.55, 8, 16), fur);
  body.position.y = 0.62;
  rabbit.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), fur);
  head.position.y = 1.32;
  rabbit.add(head);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.42, 6, 12), light);
    ear.position.set(side * 0.12, 1.78, 0);
    ear.rotation.z = side * -0.15;
    rabbit.add(ear);
  }

  const sword = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.04), mat('#c9ccd4', { metalness: 0.8, roughness: 0.25 }));
  sword.position.set(0.45, 0.75, 0.1);
  sword.rotation.z = -0.3;
  rabbit.add(sword);

  return withShadows(rabbit);
}

// The frog is a 2D sprite, so it stands on the pedestal as a cardboard cutout.
async function buildFrog() {
  const frog = new THREE.Group();
  const texture = await new THREE.TextureLoader().loadAsync('assets/frog.jpg');
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;

  const card = new THREE.Group();

  const border = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 0.04), mat('#f4efe2', { roughness: 0.9 }));
  card.add(border);

  const pictureMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.06), pictureMat);
  front.position.z = 0.021;
  card.add(front);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.06), pictureMat);
  back.position.z = -0.021;
  back.rotation.y = Math.PI;
  card.add(back);

  card.position.y = 0.78;
  card.rotation.z = -0.05;
  frog.add(card);

  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.3), mat('#4a3a2a', { roughness: 0.9 }));
  stand.position.y = 0.04;
  frog.add(stand);

  return withShadows(frog);
}

function buildLocked() {
  const locked = new THREE.Group();

  const crystal = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.55, 0),
    new THREE.MeshStandardMaterial({ color: '#2a3350', roughness: 0.3, metalness: 0.4, flatShading: true })
  );
  crystal.position.y = 0.75;
  locked.add(crystal);

  const wire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.62, 0),
    new THREE.MeshBasicMaterial({ color: '#8a93a8', wireframe: true })
  );
  wire.position.y = 0.75;
  locked.add(wire);

  return withShadows(locked);
}

export async function buildPlaceholder(type) {
  if (type === 'car') return buildCar();
  if (type === 'rabbit') return buildRabbit();
  if (type === 'frog') return buildFrog();
  return buildLocked();
}
