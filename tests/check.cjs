/* Site checks for Casa Pindal: static requirements + mobile browser checks. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require('/usr/lib/node_modules/@playwright/cli/node_modules/playwright');
}

const results = [];
function test(name, fn) {
  results.push({ name, fn });
}

function contrast(hexA, hexB) {
  const lum = (hex) => {
    const [r, g, b] = hex
      .replace('#', '')
      .match(/../g)
      .map((h) => {
        const c = parseInt(h, 16) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum(hexA), lum(hexB)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

function intrinsicSize(file) {
  const out = execFileSync('identify', ['-format', '%w %h', path.join(root, file)], {
    encoding: 'utf8',
  });
  const [w, h] = out.trim().split(/\s+/).map(Number);
  return { w, h };
}

const pages = ['index.html', 'en/index.html'];

test('metadata announces 2027 admissions and grades 1–8 in both languages', () => {
  for (const file of [...pages, 'js/i18n.js']) {
    const html = read(file);
    assert.doesNotMatch(html, /2026/, `${file} should not mention 2026`);
    assert.doesNotMatch(html, /1° a 7°|grades 1–7|1st to 7th/i, `${file} should say grades 1–8`);
  }
  for (const file of pages) {
    const html = read(file);
    assert.match(html, /2027/);
    assert.match(html, /name="description"/);
    assert.match(html, /property="og:description"/);
    assert.match(html, /name="twitter:description"/);
  }
  const js = read('js/i18n.js');
  assert.match(js, /Admisión 2027/);
  assert.match(js, /2027 Admissions/);
  assert.match(js, /1° a 8° básico/);
  assert.match(js, /grades 1–8|1st to 8th grade/);
});

test('all local images declare dimensions and gallery uses responsive srcset', () => {
  for (const file of pages) {
    const html = read(file);
    const imgs = [...html.matchAll(/<img\b[\s\S]*?>/g)].map((m) => m[0]);
    assert.ok(imgs.length >= 5, `${file} should keep its images`);
    for (const img of imgs) {
      assert.match(img, /\bwidth="\d+"/, `missing width in ${file}: ${img.slice(0, 80)}`);
      assert.match(img, /\bheight="\d+"/, `missing height in ${file}: ${img.slice(0, 80)}`);
    }
    const gallery = imgs.filter((img) => /escuela\.(jpe?g)/.test(img));
    assert.equal(gallery.length, 3, `${file} gallery should have 3 images`);
    for (const img of gallery) {
      assert.match(img, /\bsrcset="/, `gallery image lacks srcset in ${file}`);
      assert.match(img, /\bsizes="/, `gallery image lacks sizes in ${file}`);
      const srcset = img.match(/\bsrcset="([^"]+)"/)[1];
      for (const candidate of srcset.split(',')) {
        const url = candidate.trim().split(/\s+/)[0];
        const abs = file.startsWith('en/') ? path.join(root, 'en', url) : path.join(root, url);
        assert.ok(fs.existsSync(abs), `srcset candidate missing: ${url}`);
      }
    }
  }
  const limits = {
    'img/arte-escuela.jpg': 320 * 1024,
    'img/naturaleza-escuela.jpg': 300 * 1024,
    'img/sala-escuela.jpeg': 230 * 1024,
    'img/logotipo-casa-pindal.png': 90 * 1024,
    'img/a_cp.jpeg': 200 * 1024,
  };
  for (const [file, limit] of Object.entries(limits)) {
    const size = fs.statSync(path.join(root, file)).size;
    assert.ok(
      size <= limit,
      `${file} is ${Math.round(size / 1024)} KB, limit ${Math.round(limit / 1024)} KB`,
    );
  }
});

test('image width/height attributes match intrinsic dimensions', () => {
  for (const file of pages) {
    const html = read(file);
    for (const m of html.matchAll(/<img\b[\s\S]*?>/g)) {
      const img = m[0];
      const src = img.match(/\bsrc="([^"]+)"/)?.[1];
      if (!src) continue;
      const rel = src.replace(/^\.\.\//, '').replace(/^\.\//, '');
      const { w, h } = intrinsicSize(rel);
      const aw = Number(img.match(/\bwidth="(\d+)"/)[1]);
      const ah = Number(img.match(/\bheight="(\d+)"/)[1]);
      assert.equal(aw, w, `${file}: ${src} width attr ${aw} != intrinsic ${w}`);
      assert.equal(ah, h, `${file}: ${src} height attr ${ah} != intrinsic ${h}`);
    }
  }
});

test('mobile navigation is a collapsible accessible menu with 44px targets', () => {
  for (const file of pages) {
    const html = read(file);
    assert.match(
      html,
      /<button[^>]*class="nav-toggle"[^>]*aria-expanded="false"[^>]*aria-controls="nav-menu"/,
    );
    assert.match(html, /<ul[^>]*id="nav-menu"/);
  }
  const js = read('js/i18n.js');
  assert.match(js, /menu_open/);
  assert.match(js, /menu_close/);
  for (const [key, re] of [
    ['es', /menu_open:\s*'[^']+'/],
    ['en', /menu_open:\s*'[^']+'/],
  ]) {
    assert.match(js, re, `missing ${key} menu label`);
  }
});

test('heading order starts h1 → h2 and the open-doors banner is an h2', () => {
  for (const file of pages) {
    const html = read(file);
    assert.match(html, /<h2[^>]*data-i18n="doors_title"/, `${file}: doors title should be h2`);
    assert.doesNotMatch(html, /<h3[^>]*data-i18n="doors_title"/);
    const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
    assert.equal(levels[0], 1);
    for (let i = 1; i < levels.length; i++) {
      assert.ok(
        levels[i] <= levels[i - 1] + 1,
        `${file}: heading order skips from h${levels[i - 1]} to h${levels[i]}`,
      );
    }
  }
});

test('CTA and open-doors heading meet contrast requirements and links show focus', () => {
  for (const file of pages) {
    const html = read(file);
    const ctaGradient = html.match(
      /\.cta-button\s*\{[^}]*?background:\s*linear-gradient\(([^;]+)\);/,
    );
    assert.ok(ctaGradient, `${file}: cta gradient not found`);
    const colors = ctaGradient[1].match(/#[0-9a-fA-F]{6}/g) || [];
    assert.ok(colors.length >= 2);
    for (const color of colors) {
      const ratio = contrast('#ffffff', color);
      assert.ok(ratio >= 4.5, `${file}: white on ${color} is ${ratio.toFixed(2)}:1`);
    }
    const doorsH2 = html.match(/\.doors-open h2\s*\{[\s\S]*?color:\s*(#[0-9a-fA-F]{6});/);
    assert.ok(doorsH2, `${file}: doors-open h2 color not found`);
    const ratio = contrast(doorsH2[1], '#fff0d8');
    assert.ok(ratio >= 3, `${file}: doors heading contrast ${ratio.toFixed(2)}:1`);
    assert.match(
      html,
      /\.contact-card a:focus-visible/,
      `${file}: phone/email links need visible focus`,
    );
    assert.match(html, /footer a:focus-visible/, `${file}: footer links need visible focus`);
  }
});

test('i18n keys exist in both languages', () => {
  const js = read('js/i18n.js');
  const esBlock = js.slice(js.indexOf('es: {'), js.indexOf('    en: {'));
  const enBlock = js.slice(js.indexOf('    en: {'), js.indexOf('  };\n\n  function locale'));
  const keys = (block) => [...block.matchAll(/^\s{6}([a-z0-9_]+):/gm)].map((m) => m[1]);
  const es = new Set(keys(esBlock));
  const en = new Set(keys(enBlock));
  const onlyEs = [...es].filter((k) => !en.has(k));
  const onlyEn = [...en].filter((k) => !es.has(k));
  assert.deepEqual(onlyEs, [], `keys only in es: ${onlyEs}`);
  assert.deepEqual(onlyEn, [], `keys only in en: ${onlyEn}`);
});

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let file = path.join(root, urlPath);
      if (fs.existsSync(file) && fs.statSync(file).isDirectory())
        file = path.join(file, 'index.html');
      if (!file.startsWith(root) || !fs.existsSync(file)) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, {
        'content-type': MIME[path.extname(file)] || 'application/octet-stream',
      });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

test('browser: mobile 390x844 CTA is visible on load, menu collapses and opens with 44px targets', async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await playwright.chromium.launch({ headless: true });
  try {
    for (const [file, cta] of [
      ['index.html', 'Solicitar Información'],
      ['en/index.html', 'Request information'],
    ]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await page.goto(`${base}/${file}`, { waitUntil: 'networkidle' });
      const ctaBox = await page.getByRole('link', { name: cta, exact: true }).first().boundingBox();
      assert.ok(ctaBox, `${file}: CTA not found`);
      assert.ok(
        ctaBox.y + ctaBox.height <= 844,
        `${file}: CTA ends at ${Math.round(ctaBox.y + ctaBox.height)}px (needs <= 844)`,
      );
      const toggle = page.locator('button.nav-toggle');
      await assert.doesNotReject(() => toggle.waitFor({ state: 'visible' }));
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      const navList = page.locator('#nav-menu');
      assert.equal(await navList.isVisible(), false, `${file}: mobile menu should start collapsed`);
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      assert.equal(await navList.isVisible(), true, `${file}: menu should open`);
      const heights = await navList
        .locator('a')
        .evaluateAll((links) => links.map((a) => a.getBoundingClientRect().height));
      for (const h of heights) assert.ok(h >= 44, `${file}: nav link height ${h}px < 44px`);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      assert.ok(overflow <= 0, `${file}: horizontal overflow ${overflow}px at 390`);
      await page.keyboard.press('Escape');
      assert.equal(
        await toggle.getAttribute('aria-expanded'),
        'false',
        `${file}: Escape closes menu`,
      );
      await page.close();
    }
    for (const width of [320, 768, 1024, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.goto(`${base}/index.html`, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      assert.ok(overflow <= 0, `horizontal overflow ${overflow}px at ${width}`);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
});

(async () => {
  let failed = 0;
  for (const { name, fn } of results) {
    try {
      await fn();
      console.log(`PASS ${name}`);
    } catch (err) {
      failed++;
      console.log(`FAIL ${name}\n     ${String(err.message).split('\n').join('\n     ')}`);
    }
  }
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})();
