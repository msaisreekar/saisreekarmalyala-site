# saisreekarmalyala.is-a.dev

Personal portfolio of Sai Sreekar Malyala, AI engineer (agents, MCP servers, GitHub Copilot extensions).

Plain HTML, CSS and JavaScript, no build step.

- `index.html`: the page
- `assets/css/site.css`: page styles; `assets/css/mocks.css`: the app and post mock-ups
- `assets/js/tokenizer.js`: the hero tokenizer and attention heatmap
- `assets/system.css`, `assets/system.js`, `assets/layout`, `assets/motion`, `assets/ui`, `assets/effects`: the shared design system
- `assets/icons/`: brand icons (credits in `icons-credits.json`)

Files for search engines:

- `sitemap.xml` and `robots.txt`
- `contact/`: the contact page, styled by `assets/css/doc.css`
- the Person JSON-LD in the head of `index.html`

Tests (no dependencies, Node 20+):

```bash
npm test
```

Run locally:

```bash
python3 -m http.server 8173
```

Then open http://127.0.0.1:8173.
