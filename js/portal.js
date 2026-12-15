// "Domain expansion" portal:
// 1. black void spreads from the center over the whole screen
// 2. neon particles appear in the void and slowly swirl like a galaxy
// 3. they speed up into light streaks
// 4. white flash, then back to black, and the world page opens (it starts black too)

const NEON = ['#ff2bd6', '#00f0ff', '#b14bff', '#39ff88', '#ffe14d', '#ffffff'];

export function playPortal(color) {
  const canvas = document.createElement('canvas');
  canvas.className = 'portal-canvas';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio, 1.5);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const cx = w / 2;
  const cy = h / 2;
  const maxR = Math.hypot(cx, cy);
  const colors = [color, color, ...NEON];

  const particles = [];
  for (let i = 0; i < 360; i++) {
    particles.push({
      angle: Math.random() * Math.PI * 2,
      r: 30 + Math.pow(Math.random(), 0.7) * maxR * 0.75,
      spin: (0.15 + Math.random() * 0.35) * (Math.random() < 0.85 ? 1 : -1),
      speed: 4 + Math.random() * 14,
      size: 1 + Math.random() * 2.2,
      color: colors[(Math.random() * colors.length) | 0],
      appear: 0.3 + Math.random() * 0.5
    });
  }

  // Timeline (seconds)
  const VOID = 0.45;   // black void covers the screen
  const SWIRL = 1.25;  // particles swirl in the void
  const WARP = 1.85;   // light tunnel
  const FLASH = 2.05;  // white flash
  const END = 2.3;     // black again -> open the world

  const start = performance.now();

  return new Promise((resolve) => {
    function frame(now) {
      // the first frame's time can be a little before "start", so never go below 0
      const t = Math.max(0, (now - start) / 1000);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);

      // 1. The void: a black circle that grows from the center, with a neon edge
      const voidK = Math.min(t / VOID, 1);
      const voidR = maxR * 1.05 * (1 - Math.pow(1 - voidK, 3));
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(cx, cy, voidR, 0, Math.PI * 2);
      ctx.fill();
      if (voidK < 1) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 2-3. Particles: swirl first, then fly out faster and faster
      ctx.globalCompositeOperation = 'lighter';
      const warp = Math.max(0, (t - SWIRL) / (WARP - SWIRL));
      const boost = 1 + Math.pow(warp, 3) * 140;

      for (const p of particles) {
        const fadeIn = Math.min(Math.max((t - p.appear) / 0.3, 0), 1);
        if (fadeIn <= 0) continue;

        const oldR = p.r;
        p.angle += p.spin * (1 - warp) * 0.03;
        p.r += p.speed * boost * 0.016 * (warp > 0 ? 4 : 0.6);
        if (p.r > maxR * 1.2) p.r = 10 + Math.random() * 40;

        const x = cx + Math.cos(p.angle) * p.r;
        const y = cy + Math.sin(p.angle) * p.r;
        ctx.strokeStyle = p.color;
        ctx.fillStyle = p.color;

        if (warp > 0.05) {
          const x0 = cx + Math.cos(p.angle) * oldR;
          const y0 = cy + Math.sin(p.angle) * oldR;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x, y);
          ctx.globalAlpha = 0.25 * fadeIn;
          ctx.lineWidth = p.size * (4 + warp * 4);
          ctx.stroke();
          ctx.globalAlpha = fadeIn;
          ctx.lineWidth = p.size * (1 + warp);
          ctx.stroke();
        } else {
          ctx.globalAlpha = 0.22 * fadeIn;
          ctx.beginPath();
          ctx.arc(x, y, p.size * 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = fadeIn;
          ctx.beginPath();
          ctx.arc(x, y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // A small bright core in the middle of the void, breathing
      if (t > VOID * 0.6) {
        const coreK = Math.min((t - VOID * 0.6) / 0.6, 1);
        const pulse = 1 + Math.sin(t * 9) * 0.12;
        const coreR = Math.max((30 + warp * maxR * 0.6) * pulse * coreK, 1);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.35, hexToRgba(color, 0.55));
        g.addColorStop(1, hexToRgba(color, 0));
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. White flash, then it fades back to black
      ctx.globalCompositeOperation = 'source-over';
      if (t > WARP - 0.1) {
        const up = Math.min((t - (WARP - 0.1)) / (FLASH - WARP + 0.1), 1);
        const down = Math.max(0, (t - FLASH) / (END - FLASH));
        ctx.globalAlpha = up;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        if (down > 0) {
          ctx.globalAlpha = Math.min(down, 1);
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
        }
      }

      if (t < END) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
}

function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
