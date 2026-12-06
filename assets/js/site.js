/* site.js — page behaviour: entrance, nav state, the typed prompt, in-view triggers */
(() => {
  const root = document.documentElement;
  root.classList.add('js');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // hero enters once on load
  const loaded = () => root.classList.add('is-loaded');
  requestAnimationFrame(() => requestAnimationFrame(loaded));
  setTimeout(loaded, 400); // a background tab may never paint a frame

  // nav gets a ground once the page scrolls
  const nav = document.querySelector('[data-nav]');
  const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // the prompt types parse("sai"), then answers when the "AI" ignites
  const line = document.querySelector('[data-type-line]');
  if (line) {
    const first = 'parse("sai")';
    const answer = '  →  s + AI';
    if (reduced) { line.textContent = first + answer; }
    else {
      line.textContent = '';
      let i = 0;
      const type = (text, done) => {
        const id = setInterval(() => {
          line.textContent += text[i++];
          if (i >= text.length) { clearInterval(id); i = 0; done && done(); }
        }, 55);
      };
      setTimeout(() => type(first), 350);
      document.addEventListener('neural:ignite', () => setTimeout(() => type(answer), 150), { once: true });
    }
  }

  // the Copilot chat rests finished and replays its run when hovered
  const chat = document.querySelector('.chat');
  if (chat && !reduced) {
    chat.addEventListener('mouseenter', () => {
      chat.classList.remove('is-playing'); void chat.offsetWidth; chat.classList.add('is-playing');
    });
  }
})();
