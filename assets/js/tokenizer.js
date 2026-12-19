/* tokenizer.js: the tokenizer window in About's lit frame (on a phone, moved under the hero photograph). "Sai Sreekar Malyala" is typed, split into six
   tokens, and every token's attention arcs to "ai"; the output reads s + AI. Hovering a token draws that
   token's own attention, and lights its row in the About heatmap (built here from the same weights;
   hovering a heatmap row does the same). Runs once when the window first comes into view and again when it is clicked.
   Without script, or under reduced motion, the window stands finished. The weights are illustrative. */
(() => {
  const win = document.querySelector('[data-tok]');
  if (!win) return;
  // a phone shows the window under the hero photograph; wider screens keep it in About's frame
  const home = win.parentElement, homeNext = win.nextElementSibling;
  const phoneSlot = document.querySelector('[data-tok-phone]');
  const phone = matchMedia('(max-width: 639px)');
  const place = () => {
    if (phone.matches && phoneSlot) { if (win.parentElement !== phoneSlot) phoneSlot.append(win); }
    else if (win.parentElement !== home) home.insertBefore(win, homeNext);
  };
  place();
  phone.addEventListener('change', place);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const labels = ['S', 'ai', '␣Sre', 'ekar', '␣Mal', 'yala'];
  // row = the token that looks, column = the token it looks at
  const W = [
    [.30, .52, .06, .04, .04, .04],
    [.12, .71, .05, .04, .04, .04],
    [.08, .46, .24, .14, .04, .04],
    [.05, .41, .22, .24, .04, .04],
    [.06, .38, .10, .08, .26, .12],
    [.04, .36, .06, .08, .22, .24],
  ];
  const AI = 1;
  const stage = win.querySelector('[data-tok-stage]');
  const svg = win.querySelector('[data-tok-arcs]');
  const chips = [...win.querySelectorAll('.tok__t')];
  const str = win.querySelector('[data-tok-str]');
  const out = win.querySelector('.tok__out');
  const heat = document.querySelector('[data-tok-heat]');
  const full = str.textContent;

  // heatmap: a header row, then one row per token
  const cells = [];
  if (heat) {
  heat.append(Object.assign(document.createElement('span'), { className: 'top' }));
  labels.forEach(l => heat.append(Object.assign(document.createElement('span'), { className: 'lab top', textContent: l })));
  W.forEach((row, r) => {
    heat.append(Object.assign(document.createElement('span'), { className: 'lab', textContent: labels[r] }));
    row.forEach((w, c) => {
      const s = document.createElement('span');
      s.className = 'c' + (c === AI ? ' is-hi' : '');
      s.style.setProperty('--w', Math.min(1, w * 1.35).toFixed(3));
      s.textContent = w.toFixed(2);
      heat.append(s); cells.push(s);
      s.addEventListener('pointerenter', () => { if (!running) setFocus(r); });
    });
  });
  heat.addEventListener('pointerleave', () => { if (!running) setFocus(null); });
  }

  // arcs from one token to others, height and weight from the attention
  let focus = null; // null: everyone to "ai"
  function pairs() {
    if (focus === null) return W.map((row, r) => [r, AI, row[AI]]).filter(p => p[0] !== AI);
    return W[focus].map((w, c) => [focus, c, w]).filter(p => p[0] !== p[1]);
  }
  function draw(animate) {
    const box = stage.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    svg.replaceChildren();
    const pts = chips.map(ch => { const b = ch.getBoundingClientRect(); return [b.left - box.left + b.width / 2, b.top - box.top - 6]; });
    const maxH = parseFloat(getComputedStyle(stage).paddingTop) - 10;
    pairs().forEach(([a, b, w], k) => {
      const [x1, y1] = pts[a], [x2, y2] = pts[b];
      const h = Math.min(maxH, 26 + Math.abs(x2 - x1) * .42);
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', `M${x1} ${y1} C${x1} ${y1 - h} ${x2} ${y2 - h} ${x2} ${y2}`);
      p.style.strokeWidth = (1 + w * 7).toFixed(2);
      p.style.opacity = (.25 + w * 1.1).toFixed(2);
      svg.append(p);
      if (animate) {
        const len = p.getTotalLength();
        p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
        setTimeout(() => { p.classList.add('is-draw'); p.style.strokeDashoffset = 0; }, 30 + k * 110);
      }
    });
  }
  function setFocus(i) {
    focus = i;
    chips.forEach((ch, k) => ch.classList.toggle('is-focus', k === i));
    cells.forEach((c, k) => c.classList.toggle('is-hi', i === null ? k % 6 === AI : Math.floor(k / 6) === i));
    draw(false);
  }
  chips.forEach((ch, i) => {
    ch.addEventListener('pointerenter', () => { if (!running) setFocus(i); });
    ch.addEventListener('pointerleave', () => { if (!running) setFocus(null); });
  });

  // the run
  let running = false, timers = [];
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  function run() {
    timers.forEach(clearTimeout); timers = [];
    running = true; focus = null;
    win.classList.add('is-run');
    chips.forEach(c => c.classList.remove('is-in', 'is-focus'));
    cells.forEach(c => c.classList.remove('is-in'));
    out.classList.remove('is-in');
    svg.replaceChildren();
    str.textContent = '';
    let t = 350;
    for (let i = 1; i <= full.length; i++) at(t + i * 38, () => { str.textContent = full.slice(0, i); });
    t += full.length * 38 + 250;
    chips.forEach((c, i) => at(t + i * 110, () => c.classList.add('is-in')));
    t += chips.length * 110 + 300;
    at(t, () => draw(true));
    t += 800;
    at(t, () => out.classList.add('is-in'));
    t += 400;
    cells.forEach((c, i) => at(t + i * 22, () => c.classList.add('is-in')));
    t += cells.length * 22 + 200;
    at(t, () => { setFocus(null); running = false; });
  }

  const ready = () => {
    if (reduced) { draw(false); return; }
    win.addEventListener('click', () => { if (!running) run(); });
    // play the first run when the window is on screen, so About's frame is not finished before it is seen
    if (!('IntersectionObserver' in window)) { run(); return; }
    win.classList.add('is-run');
    const io = new IntersectionObserver((es) => {
      if (es.some(e => e.isIntersecting)) { io.disconnect(); run(); }
    }, { threshold: 0.35 });
    io.observe(win);
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(ready);
  new ResizeObserver(() => { if (!running) draw(false); }).observe(stage);
})();

/* the closing name: set its size so it runs the .wrap from edge to edge */
(() => {
  const w = document.querySelector('.close__word');
  if (!w) return;
  const fit = () => {
    w.style.removeProperty('--fit-fs');
    const probe = document.createElement('span');
    probe.textContent = w.textContent; probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:inherit;letter-spacing:inherit';
    w.append(probe);
    const fs = parseFloat(getComputedStyle(w).fontSize), wide = probe.getBoundingClientRect().width;
    probe.remove();
    if (wide > 0) w.style.setProperty('--fit-fs', (fs * w.clientWidth / wide * 0.995).toFixed(1) + 'px');
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(fit);
  addEventListener('resize', fit);
})();
