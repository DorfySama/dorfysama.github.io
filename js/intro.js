// Pixel intro: random blinking pixels -> they fade -> some fly together into the logo text.
// On start the logo explodes and the screen dissolves into pixels, revealing the site.

const PALETTE = ['#f0a6bf', '#e0b67a', '#9fd48a', '#7aa2ff', '#b48cff', '#ff6b8a', '#5be3d0'];
const TEXT_COLORS = ['#f0a6bf', '#e0b67a', '#9fd48a']; // world colors, left to right
const BG = '#07090f';
const TEXT = 'DORFY';

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t) => Math.min(Math.max(t, 0), 1);

function mixColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

// Color of the logo at a horizontal position 0..1 (pink -> gold -> green)
function textColorAt(t) {
  const scaled = t * (TEXT_COLORS.length - 1);
  const i = Math.min(Math.floor(scaled), TEXT_COLORS.length - 2);
  return mixColor(TEXT_COLORS[i], TEXT_COLORS[i + 1], scaled - i);
}

export function createPixelIntro(canvas, subtitle) {
  const ctx = canvas.getContext('2d');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let cell = 12;
  let cols = 0;
  let rows = 0;
  let background = []; // every cell of the screen: random color, blink speed, fade time
  let pixels = [];     // logo pixels that fly into place
  let textBox = { top: 0, bottom: 0 };
  let startTime = performance.now();
  let exploding = false;
  let explodeStart = 0;
  let wipe = [];       // dark cells that cover the site and disappear on start
  let onAssembled = null;
  let assembledFired = false;
  let running = true;
  const mouse = { x: -9999, y: -9999 };

  // Draws the logo text small, then reads which cells are filled
  function textMask() {
    const off = document.createElement('canvas');
    const octx = off.getContext('2d');
    off.width = cols;
    off.height = rows;

    let fontSize = rows;
    const font = (size) => `700 ${size}px Unbounded, "Arial Black", sans-serif`;
    octx.font = font(fontSize);
    const maxWidth = cols * (cols < 70 ? 0.86 : 0.62);
    while (octx.measureText(TEXT).width > maxWidth && fontSize > 6) {
      fontSize -= 1;
      octx.font = font(fontSize);
    }

    octx.fillStyle = '#fff';
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText(TEXT, cols / 2, rows * 0.45);

    const data = octx.getImageData(0, 0, cols, rows).data;
    const cells = [];
    let minX = cols;
    let maxX = 0;
    let minY = rows;
    let maxY = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (data[(y * cols + x) * 4 + 3] > 110) {
          cells.push([x, y]);
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }
    return { cells, minX, maxX, minY, maxY };
  }

  function build() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cell = Math.max(7, Math.min(14, Math.round(width / 110)));
    cols = Math.ceil(width / cell);
    rows = Math.ceil(height / cell);

    background = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        background.push({
          x,
          y,
          color: PALETTE[(Math.random() * PALETTE.length) | 0],
          appear: Math.random() * 0.7,            // when it lights up (s)
          fade: 1.2 + Math.random() * 0.9,        // when it goes dark (s)
          blink: 2 + Math.random() * 6,           // blink speed
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    const mask = textMask();
    const spanX = Math.max(mask.maxX - mask.minX, 1);
    pixels = mask.cells.map(([x, y]) => ({
      tx: x,
      ty: y,
      sx: Math.random() * cols,              // start: random place on screen
      sy: Math.random() * rows,
      color: textColorAt((x - mask.minX) / spanX),
      startColor: PALETTE[(Math.random() * PALETTE.length) | 0],
      delay: 1.3 + Math.random() * 0.5,      // starts flying after the noise
      duration: 0.8 + Math.random() * 0.5,
      vx: 0,
      vy: 0,
      twinkle: Math.random() * Math.PI * 2
    }));

    textBox = { top: mask.minY * cell, bottom: (mask.maxY + 1) * cell };
    if (subtitle) subtitle.style.top = textBox.bottom + cell * 2 + 'px';
  }

  function drawCell(x, y, color, alpha, size = 1) {
    if (alpha <= 0.01) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const gap = 1;
    const s = cell * size - gap;
    const offset = (cell - s) / 2;
    ctx.fillRect(x * cell + offset, y * cell + offset, s, s);
  }

  function frame(now) {
    if (!running) return;
    const t = reduceMotion ? 10 : (now - startTime) / 1000;
    const width = window.innerWidth;
    const height = window.innerHeight;

    ctx.globalAlpha = 1;
    if (exploding) {
      // Transparent, so the site shows through where the dark cells are gone
      ctx.clearRect(0, 0, width, height);
    } else {
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, width, height);
    }

    // 1. Background noise: pixels light up, blink, then fade away (leaving rare twinkles)
    if (!exploding) {
      for (const p of background) {
        const shown = clamp01((t - p.appear) / 0.25);
        const gone = clamp01((t - p.fade) / 0.5);
        const blink = 0.55 + 0.45 * Math.sin(t * p.blink + p.phase);
        let alpha = shown * (1 - gone) * blink * 0.85;

        // Rare twinkles stay forever, like stars
        if (gone >= 1 && Math.sin(t * p.blink * 0.3 + p.phase * 7) > 0.99985) alpha = 0.45;

        // Pixels near the mouse glow
        const dx = p.x * cell - mouse.x;
        const dy = p.y * cell - mouse.y;
        const near = 1 - Math.min(Math.hypot(dx, dy) / 120, 1);
        if (near > 0 && gone >= 1) alpha = Math.max(alpha, near * 0.35);

        drawCell(p.x, p.y, p.color, alpha);
      }
    }

    // 2. Logo pixels fly from random places into the text
    let arrived = 0;
    for (const p of pixels) {
      let x;
      let y;
      let color;
      let alpha = 1;
      let size = 1;

      if (exploding) {
        const e = (now - explodeStart) / 1000;
        p.vx *= 0.98;
        p.vy = p.vy * 0.98 + 0.02;
        p.ex += p.vx;
        p.ey += p.vy;
        x = p.ex;
        y = p.ey;
        color = p.color;
        alpha = 1 - clamp01(e / 0.9);
      } else {
        const k = easeInOut(clamp01((t - p.delay) / p.duration));
        x = p.sx + (p.tx - p.sx) * k;
        y = p.sy + (p.ty - p.sy) * k;
        if (k >= 1) arrived++;

        // flash white when it lands, then settle into its color
        const landed = clamp01((t - p.delay - p.duration) / 0.4);
        color = k < 1 ? p.startColor : landed < 1 ? mixColor('#ffffff', p.color, landed) : p.color;
        if (k < 1) alpha = 0.35 + 0.65 * k;

        // gentle shimmer after the logo is built
        if (landed >= 1) {
          const shimmer = Math.sin(t * 3 + p.tx * 0.35 - p.ty * 0.2 + p.twinkle * 0.2);
          alpha = 0.9 + 0.1 * shimmer;
          if (Math.sin(t * 1.7 + p.twinkle * 13) > 0.997) size = 1.25;
        }
      }

      drawCell(x, y, color, alpha, size);
    }

    if (!assembledFired && pixels.length && arrived === pixels.length && t > 2.4) {
      assembledFired = true;
      if (subtitle) subtitle.classList.add('show');
      if (onAssembled) onAssembled();
    }

    // 3. On start: dark cells cover the screen and vanish one by one, revealing the site
    if (exploding) {
      const e = (now - explodeStart) / 1000;
      ctx.globalAlpha = 1;
      for (const w of wipe) {
        if (e < w.at) drawCell(w.x, w.y, BG, 1, 1.1);
      }
      if (e > 1.4) {
        running = false;
        canvas.dispatchEvent(new Event('intro-done'));
        return;
      }
    }

    requestAnimationFrame(frame);
  }

  function explode() {
    exploding = true;
    explodeStart = performance.now();
    if (subtitle) subtitle.classList.add('hide');

    // Logo pixels fly out from the center of the text
    const cx = cols / 2;
    const cy = (textBox.top + textBox.bottom) / 2 / cell;
    for (const p of pixels) {
      p.ex = p.tx;
      p.ey = p.ty;
      const angle = Math.atan2(p.ty - cy, p.tx - cx) + (Math.random() - 0.5) * 0.6;
      const speed = 0.4 + Math.random() * 1.2;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
    }

    // Wipe: cells closer to the center disappear first
    wipe = [];
    const maxDist = Math.hypot(cols / 2, rows / 2);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const dist = Math.hypot(x - cols / 2, y - rows / 2) / maxDist;
        wipe.push({ x, y, at: 0.15 + dist * 0.8 + Math.random() * 0.35 });
      }
    }

    return new Promise((resolve) => canvas.addEventListener('intro-done', resolve, { once: true }));
  }

  window.addEventListener('pointermove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });

  window.addEventListener('resize', () => {
    if (exploding) return;
    build();
  });

  // Wait for the logo font a moment, so the text has the right shape
  const fontReady = document.fonts && document.fonts.load
    ? Promise.race([document.fonts.load('700 64px Unbounded'), new Promise((r) => setTimeout(r, 1200))])
    : Promise.resolve();

  fontReady.finally(() => {
    build();
    startTime = performance.now();
    requestAnimationFrame(frame);
  });

  return {
    explode,
    set onAssembled(fn) {
      onAssembled = fn;
      if (assembledFired) fn();
    }
  };
}
