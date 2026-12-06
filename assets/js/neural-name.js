/* neural-name.js
   The hero's surprise: "SAI" is built from ~2,500 particles. A moment after it forms,
   the "S" dims and the "AI" ignites into a live neural network: nodes, edges and
   signals hopping from neuron to neuron. The cursor pushes the particles away; a click
   scatters them and they find their letters again. */
(() => {
  const canvas = document.querySelector('[data-neural]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) { document.documentElement.classList.add('no-canvas'); return; }

  const hero = canvas.closest('.hero');
  const inner = hero.querySelector('.hero__inner');
  const pauseBtn = hero.querySelector('[data-pause]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COL = {
    ink: [239, 236, 230],
    dim: [52, 50, 47],
    accent: [[255, 74, 28], [255, 104, 52], [255, 150, 108]],
  };

  let W = 0, H = 0, DPR = 1, font = 300;
  let parts = [];        // particles
  let nodes = [];        // indices into parts (AI neurons)
  let edges = [];        // [a, b] indices into nodes
  let adj = [];          // node -> [edge idx]
  let pulses = [];
  let pointer = null;
  let running = !reduced, visible = true, raf = 0;
  let t0 = performance.now(), ignite = 0, ignited = false;

  const rand = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (k) => 1 - Math.pow(1 - Math.min(Math.max(k, 0), 1), 3);

  function box() {
    const hr = hero.getBoundingClientRect();
    const ir = inner.getBoundingClientRect();
    const wrap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--wrap')) || 1240;
    const gut = Math.max(16, Math.min(48, W * 0.04));
    const left = Math.max(gut, (W - wrap) / 2);
    const right = W - left;
    const top = 64 + (W < 640 ? 8 : 20);
    const bottom = Math.max(top + 120, ir.top - hr.top - (W < 640 ? 10 : 28));
    return { left, right, top, bottom };
  }

  // Sample each letter separately so every particle knows whether it is "S" or "AI".
  function sampleTargets() {
    const b = box();
    const bw = b.right - b.left, bh = b.bottom - b.top;
    const off = document.createElement('canvas');
    const o = off.getContext('2d', { willReadFrequently: true });
    const family = '800 100px Geist, ui-sans-serif, system-ui, sans-serif';
    o.font = family;
    const letters = ['S', 'A', 'I'];
    const track = -0.045; // em
    const m = letters.map((l) => o.measureText(l));
    const width100 = m.reduce((s, x) => s + x.width, 0) + track * 100 * 2;
    const cap100 = m[0].actualBoundingBoxAscent || 72;
    font = Math.min(bw / width100 * 100, bh / cap100 * 100);
    font = Math.max(80, font);
    const scale = font / 100;
    const totalW = width100 * scale, capH = cap100 * scale;
    const x0 = W < 820 ? b.left : b.right - totalW;    // right-aligned on wide screens
    const y0 = b.top + (bh - capH) / 2 + capH;          // baseline

    off.width = Math.ceil(W); off.height = Math.ceil(H);
    const gap = Math.max(3, Math.round(font / (W < 640 ? 46 : 64)));
    const out = [];
    let x = x0;
    letters.forEach((l, i) => {
      o.clearRect(0, 0, off.width, off.height);
      o.font = `800 ${font}px Geist, ui-sans-serif, system-ui, sans-serif`;
      o.fillStyle = '#fff';
      o.fillText(l, x, y0);
      const lw = m[i].width * scale;
      const sx = Math.max(0, Math.floor(x - 4)), sw = Math.min(off.width - sx, Math.ceil(lw + 8));
      const sy = Math.max(0, Math.floor(y0 - capH - 6)), sh = Math.min(off.height - sy, Math.ceil(capH + 12));
      if (sw > 0 && sh > 0) {
        const d = o.getImageData(sx, sy, sw, sh).data;
        for (let yy = 0; yy < sh; yy += gap) {
          for (let xx = (yy / gap) % 2 ? gap / 2 : 0; xx < sw; xx += gap) {
            const a = d[((yy * sw) + Math.floor(xx)) * 4 + 3];
            if (a > 128) out.push({ x: sx + xx + rand(-.6, .6), y: sy + yy + rand(-.6, .6), ai: i > 0 });
          }
        }
      }
      x += lw + track * font;
    });
    // keep the count sane on huge screens
    const cap = W < 640 ? 2200 : 6500;
    if (out.length > cap) {
      const keep = cap / out.length;
      return out.filter(() => Math.random() < keep);
    }
    return out;
  }

  function build() {
    const r = hero.getBoundingClientRect();
    W = r.width; H = r.height;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    const targets = sampleTargets();
    const old = parts;
    parts = targets.map((tg, i) => {
      const p = old[i] || {
        x: rand(0, W), y: rand(0, H), vx: rand(-1, 1), vy: rand(-1, 1),
        seed: Math.random() * 1000, shade: (Math.random() * 3) | 0,
      };
      p.tx = tg.x; p.ty = tg.y; p.ai = tg.ai;
      p.size = tg.ai ? rand(1.6, 2.8) : rand(1.3, 2.1);
      if (reduced) { p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; }
      return p;
    });

    // neurons: a spread-out subset of the AI particles
    const ai = parts.map((p, i) => (p.ai ? i : -1)).filter((i) => i >= 0);
    const want = W < 640 ? 70 : 150;
    nodes = [];
    const minD = font * 0.07;
    for (let tries = 0; tries < ai.length && nodes.length < want; tries++) {
      const i = ai[(Math.random() * ai.length) | 0];
      const p = parts[i];
      if (nodes.every((j) => Math.hypot(parts[j].tx - p.tx, parts[j].ty - p.ty) > minD)) nodes.push(i);
    }
    edges = []; adj = nodes.map(() => []);
    const maxD = font * 0.22;
    nodes.forEach((a, ia) => {
      const near = nodes
        .map((b, ib) => ({ ib, d: Math.hypot(parts[a].tx - parts[b].tx, parts[a].ty - parts[b].ty) }))
        .filter((o) => o.ib !== ia && o.d < maxD)
        .sort((u, v) => u.d - v.d)
        .slice(0, 3);
      near.forEach(({ ib }) => {
        if (ia < ib || !edges.some(([x, y]) => x === ib && y === ia)) {
          if (!edges.some(([x, y]) => (x === ia && y === ib) || (x === ib && y === ia))) {
            adj[ia].push(edges.length); adj[ib].push(edges.length);
            edges.push([ia, ib]);
          }
        }
      });
    });
    pulses = [];
    const n = Math.min(edges.length, W < 640 ? 10 : 22);
    for (let k = 0; k < n; k++) spawnPulse();
    if (!running) draw(performance.now());
  }

  function spawnPulse(from) {
    if (!edges.length) return;
    let e, dir;
    if (from != null && adj[from].length) {
      e = adj[from][(Math.random() * adj[from].length) | 0];
      dir = edges[e][0] === from ? 1 : -1;
    } else {
      e = (Math.random() * edges.length) | 0; dir = Math.random() < .5 ? 1 : -1;
    }
    pulses.push({ e, dir, k: 0, speed: rand(1.2, 2.2) });
  }

  function step(now, dt) {
    const t = (now - t0) / 1000;
    const form = ease((t - 0.25) / 1.4);             // particles find their letters
    if (!ignited && t > 2.0) { ignited = true; hero.dispatchEvent(new CustomEvent('neural:ignite', { bubbles: true })); }
    ignite = ignited ? Math.min(1, ignite + dt * 1.1) : 0;

    const k = 0.012 + 0.05 * form;
    const damp = 0.84;
    const R = Math.max(70, font * 0.28);
    for (const p of parts) {
      const wob = p.ai ? (0.5 + ignite * 0.9) : 0.35;
      const tx = p.tx + Math.sin(t * 1.3 + p.seed) * wob;
      const ty = p.ty + Math.cos(t * 1.1 + p.seed * 1.7) * wob;
      let ax = (tx - p.x) * k, ay = (ty - p.y) * k;
      if (form < 1) { ax += Math.sin(p.seed + t * 2) * (1 - form) * 0.4; ay += Math.cos(p.seed * 1.3 + t * 2) * (1 - form) * 0.4; }
      if (pointer) {
        const dx = p.x - pointer.x, dy = p.y - pointer.y, d2 = dx * dx + dy * dy;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 2.6;
          ax += dx / d * f; ay += dy / d * f;
        }
      }
      p.vx = (p.vx + ax) * damp; p.vy = (p.vy + ay) * damp;
      p.x += p.vx; p.y += p.vy;
    }
    if (ignite > 0) {
      for (let i = pulses.length - 1; i >= 0; i--) {
        const q = pulses[i];
        q.k += dt * q.speed;
        if (q.k >= 1) {
          const [a, b] = edges[q.e];
          pulses.splice(i, 1);
          spawnPulse(q.dir > 0 ? b : a);  // the signal hops on to the next neuron
        }
      }
    }
  }

  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    const lit = ignite;

    // S: fades to a dim ghost once the AI ignites
    const sc = COL.ink.map((c, i) => Math.round(lerp(c, COL.dim[i], lit)));
    ctx.fillStyle = `rgb(${sc})`;
    for (const p of parts) if (!p.ai) ctx.fillRect(p.x, p.y, p.size, p.size);

    // AI: ink to accent
    for (let s = 0; s < 3; s++) {
      const c = COL.accent[s].map((v, i) => Math.round(lerp(COL.ink[i], v, lit)));
      ctx.fillStyle = `rgb(${c})`;
      for (const p of parts) if (p.ai && p.shade === s) ctx.fillRect(p.x, p.y, p.size, p.size);
    }

    if (lit > 0 && edges.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // edges
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(255, 110, 60, ${0.34 * lit})`;
      ctx.beginPath();
      for (const [a, b] of edges) {
        const p = parts[nodes[a]], q = parts[nodes[b]];
        ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
      // edges near the cursor glow
      if (pointer) {
        const R = Math.max(90, font * 0.35);
        ctx.strokeStyle = `rgba(255, 180, 140, ${0.55 * lit})`;
        ctx.beginPath();
        for (const [a, b] of edges) {
          const p = parts[nodes[a]], q = parts[nodes[b]];
          if (Math.hypot((p.x + q.x) / 2 - pointer.x, (p.y + q.y) / 2 - pointer.y) < R) { ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); }
        }
        ctx.stroke();
      }
      // neurons
      ctx.fillStyle = `rgba(255, 200, 170, ${0.9 * lit})`;
      for (const i of nodes) { const p = parts[i]; ctx.beginPath(); ctx.arc(p.x + 1, p.y + 1, 2.2, 0, 6.283); ctx.fill(); }
      // signals
      for (const q of pulses) {
        const [a, b] = edges[q.e];
        const p0 = parts[nodes[q.dir > 0 ? a : b]], p1 = parts[nodes[q.dir > 0 ? b : a]];
        const x = lerp(p0.x, p1.x, q.k), y = lerp(p0.y, p1.y, q.k);
        const g = ctx.createRadialGradient(x, y, 0, x, y, 14);
        g.addColorStop(0, `rgba(255, 240, 225, ${lit})`);
        g.addColorStop(0.25, `rgba(255, 120, 60, ${0.7 * lit})`);
        g.addColorStop(1, 'rgba(255, 74, 28, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 14, y - 14, 28, 28);
      }
      ctx.restore();
    }
  }

  let last = performance.now();
  function loop(now) {
    // fixed 60 Hz physics so a slow screen forms the letters just as fast
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const n = Math.max(1, Math.min(6, Math.round(dt * 60)));
    for (let i = 0; i < n; i++) step(now - (n - 1 - i) * 16.7, dt / n);
    draw(now);
    raf = running && visible ? requestAnimationFrame(loop) : 0;
  }
  function start() { if (!raf && running && visible) { last = performance.now(); raf = requestAnimationFrame(loop); } }

  // pointer
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
  });
  hero.addEventListener('pointerleave', () => { pointer = null; });
  canvas.addEventListener('click', (e) => {
    const r = hero.getBoundingClientRect();
    const cx = e.clientX - r.left, cy = e.clientY - r.top;
    for (const p of parts) {
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1;
      const f = 22 * Math.exp(-d / (font * 0.9));
      p.vx += dx / d * f + rand(-2, 2); p.vy += dy / d * f + rand(-2, 2);
    }
    if (!running && !reduced) { running = true; syncBtn(); start(); }
  });

  function syncBtn() {
    if (!pauseBtn) return;
    pauseBtn.textContent = running ? 'Pause animation' : 'Play animation';
    pauseBtn.setAttribute('aria-pressed', String(!running));
  }
  pauseBtn?.addEventListener('click', () => {
    running = !running; syncBtn();
    if (running) start(); else { cancelAnimationFrame(raf); raf = 0; }
  });

  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) start(); }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) start(); });

  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(build, 150); });

  const ready = document.fonts ? Promise.race([document.fonts.load('800 100px Geist'), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve();
  ready.then(() => {
    build();
    if (reduced) {
      ignite = 1; ignited = true;
      hero.dispatchEvent(new CustomEvent('neural:ignite', { bubbles: true }));
      draw(performance.now());
      syncBtn();
      if (pauseBtn) pauseBtn.hidden = true;
    } else {
      t0 = performance.now(); start();
    }
  });
})();
