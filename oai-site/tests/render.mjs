import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

// Use an existing runner and browser cache. No server, package install or live requests.
const { chromium } = createRequire(import.meta.url)('playwright-core');
const origin = 'https://conference.invalid';
const files = new Map();
for (const entry of readdirSync('dist', { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const path = resolve(entry.parentPath, entry.name);
  const url = path.slice(resolve('dist').length).replaceAll('\\', '/');
  files.set(url, path);
}

function fileFor(pathname) {
  return files.get(pathname) ?? files.get(pathname.replace(/\/?$/, '/index.html'));
}

const routes = [...files.keys()].filter(p => p.endsWith('.html')).map(p => p.replace(/index.html$/, ''));
assert.equal(routes.length, 23);
const guide = '/field-guide/';
assert.ok(routes.includes(guide));
const pages = routes.filter(p => p !== guide);
assert.equal(pages.length, 22);
assert.equal(pages.filter(p => p.startsWith('/workshops/') && p !== '/workshops/').length, 11);
const start = Date.parse('2026-03-30T09:00:00-04:00');
const archive = Date.parse('2026-04-01T00:00:00-04:00');
const errors = [];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--host-resolver-rules=MAP * ~NOTFOUND'],
});

async function fixture(options = {}) {
  const page = await browser.newPage({
    offline: true, serviceWorkers: 'block', viewport: { width: 390, height: 844 }, ...options,
  });
  page.setDefaultTimeout(4000);
  page.on('requestfailed', request => {
    if (new URL(request.url()).origin === origin) errors.push(request.url());
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = fileFor(url.pathname);
    if (url.origin !== origin || request.method() !== 'GET' || !path) {
      errors.push(`${request.method()} ${url}`);
      return route.abort();
    }
    return route.fulfill({ path });
  });
  return page;
}

async function checkPages() {
  const mobile = await fixture({ isMobile: true, hasTouch: true });
  const desktop = await fixture({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await mobile.clock.setFixedTime(archive);
  await desktop.clock.setFixedTime(archive + 86400000);
  const destinations = new Set();
  const ids = new Map();
  const fragments = [];
  for (const path of pages) {
    for (const page of [mobile, desktop]) {
      await page.goto(origin + path);
      const issues = await page.evaluate(() => {
        const problems = [];
        const all = selector => [...document.querySelectorAll(selector)];
        const h1 = all('main h1');
        if (h1.length !== 1 || !h1[0].innerText.trim() || +getComputedStyle(h1[0]).fontWeight < 700)
          problems.push('main title');
        if (!document.querySelector('header nav') || !document.querySelector('a[href="#main"]') ||
            !document.querySelector('main#main') || !document.querySelector('footer') ||
            document.querySelector('nav:not([aria-label])')) problems.push('landmarks');
        if (document.querySelector('svg:not([aria-hidden="true"])')) problems.push('decorative SVG');
        const headings = all('h1,h2,h3,h4,h5,h6').filter(h => h.checkVisibility()).map(h => Number(h.tagName[1]));
        if (headings.some((h, i) => i && h > headings[i - 1] + 1)) problems.push('heading order');
        if (document.documentElement.dataset.event !== 'archive' ||
            !document.querySelector('header .archive-only')?.checkVisibility()) problems.push('missing archive');
        if (all('.upcoming-only, input, textarea, #countdown-container').some(el => el.checkVisibility()) ||
            /register now|register for|apply to speak|sign up for|use this form|coming soon/i.test(document.body.innerText))
          problems.push('expired actions');
        if (document.querySelector('form')) problems.push('submission target');
        if (document.documentElement.scrollWidth > innerWidth) problems.push('horizontal overflow');
        if (document.getAnimations().some(a => a.effect.getTiming().iterations === Infinity))
          problems.push('continuous animation');
        if (matchMedia('(prefers-reduced-motion: reduce)').matches &&
            getComputedStyle(document.documentElement).scrollBehavior !== 'auto') problems.push('smooth scrolling');
        if (all('link[rel=stylesheet]').some(el => new URL(el.href).origin !== location.origin &&
            matchMedia(el.media || 'all').matches)) problems.push('blocking external CSS');
        if (document.querySelector('#mobile-menu').checkVisibility() !== (innerWidth >= 1024))
          problems.push('menu visibility');
        if (all('main a').some(a => a.origin === location.origin && !a.hash &&
            a.pathname.replace(/\/$/, '') === location.pathname.replace(/\/$/, ''))) problems.push('self link');
        return problems;
      });
      assert.deepEqual(issues, [], path + ' at ' + page.viewportSize().width + 'px: ' + issues);
    }
    const refs = await mobile.evaluate(() => ({
      ids: [...document.querySelectorAll('[id]')].map(el => el.id),
      urls: [...document.querySelectorAll('[href], [src]')].map(el => el.href || el.src),
    }));
    const file = fileFor(path);
    ids.set(file, new Set(refs.ids));
    assert.equal(ids.get(file).size, refs.ids.length, 'duplicate ID on ' + path);
    for (const href of refs.urls) {
      const url = new URL(href);
      if (url.origin !== origin) continue;
      const to = fileFor(url.pathname);
      assert.ok(to, `${path} links to missing ${url.pathname}`);
      if (to !== file) destinations.add(to);
      if (url.hash) fragments.push([to, decodeURIComponent(url.hash.slice(1))]);
    }
  }
  for (const [to, id] of fragments) assert.ok(ids.get(to)?.has(id), to + '#' + id);
  for (const path of routes) {
    if (path !== '/404.html') assert.ok(destinations.has(fileFor(path)), 'unlinked ' + path);
  }
  await mobile.close();
  await desktop.close();
  console.log(`PASS ${pages.length} pages at 390px and 1280px, landmarks, headings, motion, links and assets`);
}

async function checkNavigation() {
  const page = await fixture({ viewport: { width: 320, height: 480 } });
  await page.goto(origin + '/');
  assert.equal(await page.locator('link[rel="preconnect"], link[href^="https:"]').count(), 0);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    const family = el => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '');
    return {
      used: [family(document.querySelector('h1')), family(document.body)],
      loaded: [...new Set([...document.fonts].filter(f => f.status === 'loaded')
        .map(f => f.family.replace(/["']/g, '')))].sort(),
    };
  });
  assert.deepEqual(fonts, {
    used: ['Sora Variable', 'Plus Jakarta Sans Variable'],
    loaded: ['Plus Jakarta Sans Variable', 'Sora Variable'],
  });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main');

  await page.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }));
  const button = page.getByRole('button', { name: 'Toggle menu' });
  const menu = page.locator('#mobile-menu');
  await button.focus();
  await page.keyboard.press('Enter');
  assert.equal(await button.getAttribute('aria-expanded'), 'true');
  assert.equal(await button.getAttribute('aria-controls'), 'mobile-menu');
  assert.ok(await page.locator('main').evaluate(el => el.inert));
  await page.keyboard.press('Tab');
  assert.ok(await menu.locator('a').first().evaluate(el => el === document.activeElement));
  await menu.locator('a').last().focus();
  assert.ok(await menu.locator('a').last().evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  await page.keyboard.press('Escape');
  assert.ok(await button.evaluate(el => el === document.activeElement));
  assert.ok(await menu.isHidden());
  await button.click();
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.waitForFunction(() => !document.querySelector('main').inert);
  assert.ok(await menu.isVisible());
  assert.equal(await page.locator('#mobile-menu-btn').getAttribute('aria-expanded'), 'false');
  await page.setViewportSize({ width: 320, height: 480 });
  assert.ok(await menu.isHidden());
  assert.ok(await page.evaluate(() => getComputedStyle(document.body).overflowY !== 'hidden'));
  await button.click();
  await menu.getByRole('link', { name: 'Workshops' }).click();
  await page.waitForURL(origin + '/workshops');
  assert.ok(await menu.isHidden());
  await page.close();

  const basic = await fixture({ javaScriptEnabled: false });
  await basic.goto(origin + '/');
  assert.ok(await basic.locator('#mobile-menu a').last().isVisible());
  assert.ok(await basic.locator('main h1').isVisible());
  await checkArchiveLinks(basic);
  await basic.goto(origin + '/contact/');
  assert.ok(await basic.locator('fieldset button').isDisabled());
  assert.ok(await basic.locator('fieldset').isHidden());
  await basic.close();
  console.log('PASS self-hosted fonts, skip link, keyboard, short screen, resize and script-free navigation');
}

async function checkArchiveLinks(page) {
  assert.ok(await page.getByText('The 2026 conference has ended.').isVisible());
  assert.ok(await page.locator('#countdown-container').isHidden());
  const main = page.locator('main');
  const schedule = main.getByRole('link', { name: 'View Schedule' });
  const workshops = main.getByRole('link', { name: 'Browse Workshops' });
  assert.equal(await schedule.getAttribute('href'), '/program');
  assert.equal(await workshops.getAttribute('href'), '/workshops');
  await schedule.click();
  await main.getByRole('link', { name: 'Workshop Schedule', exact: true }).click();
  await page.waitForURL(origin + '/program#workshops');
  const details = page.locator('#workshops a[href^="/workshops/"]');
  assert.equal(await details.count(), 11);
  assert.equal(await page.locator('#workshops a[href="/field-guide/"]').count(), 1);
  await details.first().click();
  assert.ok(await main.getByRole('link', { name: 'Workshop Schedule' }).isVisible());
  assert.ok(await main.getByRole('link', { name: /register/i }).count() === 0);
}

async function checkGuide() {
  const page = await fixture({ viewport: { width: 320, height: 650 }, acceptDownloads: true });
  await page.goto(origin + '/workshops/');
  const downloadLink = page.locator('a[download]');
  assert.equal(await downloadLink.getAttribute('href'), guide);
  await page.getByRole('link', { name: 'Open field guide' }).click();
  await page.waitForURL(origin + guide);
  const rows = page.locator('#sessions li');
  const active = page.locator('#sessions li:visible');
  assert.equal(await rows.count(), 11);
  assert.equal(await page.locator('link,script[src],style[src],img').count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  const first = rows.first();
  await first.locator('summary').click();
  assert.ok(await first.locator('.description').isVisible());
  await first.locator('.pin').click();
  await rows.nth(1).locator('.pin').click();
  await rows.last().locator('.pin').click();
  assert.equal(await page.locator('.clash:visible').count(), 2);
  assert.equal(await page.locator('.printable').count(), 3);
  await page.reload();
  await page.locator('#only').check();
  assert.equal(await active.count(), 3);
  await page.locator('[data-slot]').last().click();
  assert.equal(await active.count(), 1);
  await page.locator('#query').fill('zero matches');
  assert.ok(await page.locator('#empty').isVisible());
  assert.equal(await page.locator('.printable').count(), 3);
  await page.emulateMedia({ media: 'print' });
  assert.ok(await page.locator('#empty').isHidden());
  assert.equal(await active.count(), 3);
  await page.emulateMedia({ media: 'screen' });
  await page.locator('#reset').click();
  assert.equal(await active.count(), 11);
  await page.locator('#query').fill('Trey Grainger');
  assert.equal(await active.count(), 2);
  const saved = page.waitForEvent('download');
  await page.locator('#save').click();
  const file = await saved;
  const text = readFileSync(await file.path(), 'utf8');
  for (const title of await page.locator('.printable .title').allTextContents()) assert.ok(text.includes(title));
  assert.equal(text.split('Trey Grainger').length - 1, 1);
  assert.ok(!text.includes('Raja Iqbal'));
  await file.delete();
  await page.close();
  const plain = await fixture({ javaScriptEnabled: false });
  await plain.goto(origin + guide);
  assert.equal(await plain.locator('details:visible').count(), 11);
  assert.equal(await plain.locator('button:visible').count(), 0);
  await plain.close();
  console.log('PASS offline guide, overlap, saved list, filtering, export and script-free reading');
}

async function checkForms() {
  const page = await fixture();
  await page.clock.setFixedTime(start - 86400000);
  for (const path of ['/contact/', '/call-for-speakers/', '/sign-up/']) {
    await page.goto(origin + path);
    const preview = page.locator('fieldset');
    assert.ok(await preview.isVisible());
    assert.equal(await page.locator('form').count(), 0);
    assert.ok(await preview.locator('button').isDisabled());
    for (const field of await preview.locator('input, textarea').all()) {
      assert.ok(await field.evaluate(el => el.labels.length > 0));
      assert.ok(await field.isDisabled());
    }
    await page.clock.setFixedTime(archive);
    await page.reload();
    assert.ok(await preview.isHidden());
    await page.clock.setFixedTime(start - 86400000);
  }
  await page.close();
  console.log('PASS all three previews labeled and disabled before the conference, hidden in the archive');
}

async function checkCountdown() {
  const page = await fixture({ timezoneId: 'Asia/Tokyo' });
  await page.clock.install({ time: start - 60000 });
  await page.clock.pauseAt(start - 2000);
  await page.goto(origin + '/');
  const values = page.locator('.countdown-number');
  const phase = () => page.locator('html').getAttribute('data-event');
  assert.equal(await phase(), 'upcoming');
  assert.ok(await values.first().isVisible());
  assert.deepEqual(await values.allTextContents(), ['0', '00', '00', '02']);
  assert.ok(await page.locator('header .archive-only').isHidden());
  await page.clock.runFor(1000);
  assert.equal(await values.last().innerText(), '01');
  await page.clock.runFor(1000);
  assert.equal(await phase(), 'schedule');
  assert.ok(await values.first().isHidden());
  assert.ok(await page.getByRole('link', { name: 'View Schedule' }).isVisible());
  assert.ok(await page.locator('header .archive-only').isHidden());
  await page.clock.fastForward(archive - start - 1);
  assert.equal(await phase(), 'schedule');
  await page.clock.runFor(1);
  assert.equal(await phase(), 'archive');
  await page.clock.resume();
  await checkArchiveLinks(page);
  await page.close();
  console.log('PASS countdown, Atlanta start, end of day two and archive links in a different timezone');
}

try {
  console.log('Chromium', browser.version());
  await checkPages();
  await checkNavigation();
  await checkGuide();
  await checkForms();
  await checkCountdown();
  assert.deepEqual(errors, []);
  // Fonts are already compressed, and a browser loads only the subsets a page uses.
  const bytes = [...files.values()].filter(file => !file.endsWith('.woff2')).map(file => readFileSync(file));
  const gzipBytes = bytes.reduce((sum, b) => sum + gzipSync(b).length, 0);
  console.log('Build bytes without fonts', bytes.reduce((sum, b) => sum + b.length, 0), 'gzip', gzipBytes);
  assert.ok(gzipBytes < 135000, 'static build exceeded the 135 kB gzip budget');
} finally {
  await browser.close();
}
