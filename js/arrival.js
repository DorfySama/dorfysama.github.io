// Portal arrival, shared by all world pages.
// The screen stays a black void with swirling neon particles until the world is ready
// (so all heavy loading happens behind it), then a hole opens from the center.

export function playArrival({ canvas, colors, edge, waitFor, onOpen }) {
  const ctx = canvas.getContext('2d');
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio, 1.5);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  canvas.classList.add('drawing');

  const cx = w / 2;
  const cy = h / 2;
  const maxR = Math.hypot(cx, cy);
  const parts = Array.from({ length: 220 }, () => ({
    a: Math.random() * Math.PI * 2,
    r: 20 + Math.random() * maxR * 0.7,
    spin: 0.2 + Math.random() * 0.4,
    size: 0.8 + Math.random() * 1.8,
    color: colors[(Math.random() * colors.length) | 0]
  }));

  let ready = false;
  let openStart = 0;
  let openedCalled = false;
  const start = performance.now();
  waitFor.then(() => { ready = true; });
  setTimeout(() => { ready = true; }, 2500); // never wait forever

  function frame(now) {
    const t = Math.max(0, (now - start) / 1000);
    if (ready && !openStart && t > 0.35) openStart = now;
    const open = openStart ? Math.min(Math.max((now - openStart) / 1100, 0), 1) : 0;
    const eased = open < 0.5 ? 4 * open * open * open : 1 - Math.pow(-2 * open + 2, 3) / 2;
    const hole = eased * maxR * 1.1;

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);

    // particles swirl in the void, then rush outwards with the opening
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      p.a += p.spin * 0.02 * (1 - open);
      p.r += 0.4 + open * 30;
      if (p.r > maxR) p.r = 20 + Math.random() * 60;
      const x = cx + Math.cos(p.a) * p.r;
      const y = cy + Math.sin(p.a) * p.r;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      ctx.arc(x, y, p.size * 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // the hole: everything inside it shows the world
    if (hole > 0) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, hole, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = edge;
      ctx.globalAlpha = 0.6 * (1 - open);
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 1 - open;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (open > 0.05 && !openedCalled) {
      openedCalled = true;
      if (onOpen) onOpen();
    }

    if (open === 1) {
      document.documentElement.classList.remove('from-portal');
      canvas.classList.remove('drawing');
      ctx.clearRect(0, 0, w, h);
      return;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Reads (and clears) the "came through the portal" flag
export function cameThroughPortal(worldId) {
  try {
    const yes = sessionStorage.getItem('portal') === worldId;
    sessionStorage.removeItem('portal');
    return yes;
  } catch (error) {
    return false;
  }
}
