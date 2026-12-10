// Checks for the structured data, sitemap, robots.txt and contact page.
// Run with: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://saisreekarmalyala.is-a.dev';
const read = (p) => readFileSync(join(root, p), 'utf8');
const PAGES = ['index.html', 'contact/index.html'];

// the visible text of a page: scripts, styles and tags removed
const textOf = (html) => html
  .replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&[a-z#0-9]+;/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

// a site URL or root-relative path to the file GitHub Pages serves for it
function fileFor(path) {
  let p = path.split('#')[0].split('?')[0];
  if (p.startsWith(ORIGIN)) p = p.slice(ORIGIN.length);
  p = p.replace(/^\//, '');
  if (p === '' || p.endsWith('/')) p += 'index.html';
  return join(root, p);
}

test('homepage has Person JSON-LD with the canonical URL and no phone', () => {
  const html = read('index.html');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1, 'one JSON-LD block');
  const ld = JSON.parse(blocks[0][1]);
  assert.equal(ld['@context'], 'https://schema.org');
  assert.equal(ld['@type'], 'Person');
  assert.equal(ld.url, `${ORIGIN}/`);
  for (const k of ['name', 'description', 'jobTitle', 'image', 'email', 'address', 'sameAs', 'knowsAbout']) {
    assert.ok(ld[k], `JSON-LD has ${k}`);
  }
  assert.match(ld.email, /^mailto:/);
  assert.equal(ld.address.addressLocality, 'Hyderabad');
  assert.equal(ld.address.streetAddress, undefined, 'no street address');
  assert.equal(ld.telephone, undefined, 'no telephone');
  for (const term of ld.knowsAbout) {
    assert.ok(textOf(html).toLowerCase().includes(term.toLowerCase().replace(' agents', '')),
      `knowsAbout term "${term}" appears on the page`);
  }
});

test('homepage links the sitemap and the contact page', () => {
  const html = read('index.html');
  assert.match(html, /<link rel="sitemap" type="application\/xml" href="https:\/\/saisreekarmalyala\.is-a\.dev\/sitemap\.xml">/);
  assert.match(html, /href="contact\/">Contact</);
});

for (const page of PAGES) {
  test(`${page}: one h1 and no skipped heading levels`, () => {
    const levels = [...read(page).matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    assert.equal(levels.filter((l) => l === 1).length, 1, 'exactly one h1');
    assert.equal(levels[0], 1, 'the h1 comes first');
    for (let i = 1; i < levels.length; i++) {
      assert.ok(levels[i] <= levels[i - 1] + 1, `h${levels[i - 1]} is followed by h${levels[i]}`);
    }
  });

  test(`${page}: every local link and asset exists`, () => {
    const html = read(page);
    const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1])
      .filter((u) => !/^(mailto:|#|data:)/.test(u))
      .filter((u) => !/^https?:/.test(u) || u.startsWith(ORIGIN));
    const base = dirname(join(root, page));
    for (const ref of refs) {
      const file = ref.startsWith('/') || ref.startsWith(ORIGIN)
        ? fileFor(ref)
        : join(base, ref.split('#')[0].split('?')[0]) + (ref.endsWith('/') ? 'index.html' : '');
      assert.ok(existsSync(file) && statSync(file).isFile(), `${page} links ${ref}, which is missing`);
    }
  });

  test(`${page}: no phone number`, () => {
    assert.doesNotMatch(textOf(read(page)), /(\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/);
  });
}

for (const page of ['contact/index.html']) {
  test(`${page}: at least 500 characters of text, a title and a canonical URL`, () => {
    const html = read(page);
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    assert.ok(textOf(main).length >= 500, `${textOf(main).length} characters`);
    assert.match(html, /<title>[^<]{10,}<\/title>/);
    assert.match(html, new RegExp(`<link rel="canonical" href="${ORIGIN}/${page.replace('index.html', '')}">`));
  });
}


test('sitemap.xml is a valid urlset and every URL maps to a page', () => {
  const xml = read('sitemap.xml');
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const urls = [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>\s*<\/url>/g)];
  assert.equal(urls.length, (xml.match(/<url>/g) || []).length, 'every <url> has a loc and a lastmod');
  assert.ok(urls.length >= 2);
  for (const [, loc] of urls) {
    assert.ok(loc.startsWith(`${ORIGIN}/`), `${loc} is on the canonical origin`);
    assert.ok(existsSync(fileFor(loc)), `${loc} has a file`);
  }
});

test('robots.txt allows crawling and names the sitemap', () => {
  const txt = read('robots.txt');
  assert.match(txt, /^User-agent: \*$/m);
  assert.match(txt, /^Allow: \/$/m);
  assert.match(txt, new RegExp(`^Sitemap: ${ORIGIN}/sitemap\\.xml$`, 'm'));
  assert.doesNotMatch(txt, /^Disallow: \/$/m);
  assert.doesNotMatch(txt, /^Disallow: \/assets\/$/m, 'crawlers still need the CSS and JS');
  for (const m of txt.matchAll(/^Disallow: (\S+)$/gm)) {
    assert.ok(existsSync(fileFor(m[1])), `${m[1]} exists`);
  }
});


