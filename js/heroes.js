// All projects of the universe. Add a new project = add a new object here.
//
// model:       path to a .glb file. If the file is missing, a placeholder is shown.
// placeholder: which placeholder to build while there is no model.
// size:        how big the model is in the row (in meters).
// sizeAxis:    'height' for characters, 'length' for cars and long objects.
// faceY:       how the model is turned while it stands at the side (radians).
// font:        title style of the project: 'drift', 'fantasy', 'pixel' or 'mono'.
// banner:      key art shown on the project page.
// bannerLogo:  true if the banner picture already has the game logo on it.
// gallery:     pictures on the project page: [full picture, small thumbnail].
// facts:       short facts on the project page: [label, value].
// kicker:      small text above the title (optional).
// page:        the world page that opens through the portal (null = not ready yet).

export const HEROES = [
  {
    id: 'sakura-drive',
    name: 'Sakura Drive',
    kicker: '夜桜 · NIGHT SAKURA',
    tags: '3D · DRIFT · UNITY',
    desc: 'Arcade drift game. Hand-textured Nissan Silvia S15 with a night-sakura livery, drifting through mountain roads, torii gates and sakura trees.',
    facts: [
      ['Engine', 'Unity HDRP'],
      ['3D & textures', 'Blender · Substance Painter'],
      ['Platform', 'Windows']
    ],
    accent: '#f0a6bf',
    font: 'drift',
    model: 'models/sakura_drive_car_web.glb',
    placeholder: 'car',
    size: 2.7,
    sizeAxis: 'length',
    faceY: -0.6,
    banner: 'assets/banners/sakura-drive.jpg',
    bannerLogo: true,
    gallery: [
      ['assets/banners/sakura-drive.jpg', 'assets/thumbs/sakura-drive.jpg'],
      ['assets/banners/sd-torii.jpg', 'assets/thumbs/sd-torii.jpg'],
      ['assets/banners/sd-drift.jpg', 'assets/thumbs/sd-drift.jpg'],
      ['assets/banners/sd-night.jpg', 'assets/thumbs/sd-night.jpg']
    ],
    page: 'worlds/sakura-drive/',
    locked: false
  },
  {
    id: 'simply',
    name: 'Simply',
    kicker: 'A RABBIT\'S TALE',
    tags: '3D · ACTION · UNITY',
    desc: 'A sword-wielding rabbit in a stylized 3D world full of wolves. Combat, combos and a cozy low-poly meadow.',
    facts: [
      ['Engine', 'Unity'],
      ['Character', 'Modeled in Blender'],
      ['Genre', '3D action']
    ],
    accent: '#e0b67a',
    font: 'fantasy',
    model: 'models/rabbit_web.glb',
    placeholder: 'rabbit',
    size: 1.9,
    sizeAxis: 'height',
    faceY: 0,
    banner: 'assets/banners/simply.jpg',
    gallery: [
      ['assets/banners/simply.jpg', 'assets/thumbs/simply.jpg'],
      ['assets/banners/simply-gameplay.jpg', 'assets/thumbs/simply-gameplay.jpg']
    ],
    page: 'worlds/simply/',
    locked: false
  },
  {
    id: 'top-down-shooter',
    name: 'Top-Down Shooter',
    kicker: 'PRESS START',
    tags: '2D · PIXEL · UNITY',
    desc: 'Pixel-art top-down shooter. A tiny frog against skeleton hordes.',
    facts: [
      ['Engine', 'Unity 2D'],
      ['Style', 'Pixel art'],
      ['Genre', 'Top-down shooter']
    ],
    accent: '#9fd48a',
    font: 'pixel',
    model: null,
    placeholder: 'frog',
    size: 1.4,
    sizeAxis: 'length',
    faceY: 0,
    banner: 'assets/banners/top-down-shooter.jpg',
    gallery: [
      ['assets/banners/top-down-shooter.jpg', 'assets/thumbs/top-down-shooter.jpg'],
      ['assets/banners/tds-gameplay.jpg', 'assets/thumbs/tds-gameplay.jpg']
    ],
    page: 'worlds/top-down-shooter/',
    locked: false
  },
  {
    id: 'video',
    name: 'Video Editing',
    tags: 'LOCKED · COMING SOON',
    desc: 'Montage and edits. This world opens soon.',
    accent: '#8a93a8',
    font: 'mono',
    model: null,
    placeholder: 'locked',
    size: 1.1,
    sizeAxis: 'height',
    faceY: 0,
    banner: null,
    page: null,
    locked: true
  },
  {
    id: 'websites',
    name: 'Websites',
    tags: 'LOCKED · COMING SOON',
    desc: 'Web projects. This world opens soon.',
    accent: '#8a93a8',
    font: 'mono',
    model: null,
    placeholder: 'locked',
    size: 1.1,
    sizeAxis: 'height',
    faceY: 0,
    banner: null,
    page: null,
    locked: true
  }
];
