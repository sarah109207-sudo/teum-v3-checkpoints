import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT || 'playwright');
const out = new URL('../reviews/chapter-1-camera/', import.meta.url);
const address = process.env.TEUM_PREVIEW_URL || new URL('./dist/index.html', import.meta.url).href;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.TEUM_CHROME,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'] });
const errors = [];
const capture = (page, name) => page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, out)), scale: 'css' });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(address);
  const scene = page.locator('#preview');
  await page.locator('[data-renderer="three-webgl"][data-avatar-height]').waitFor({ timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await scene.getAttribute('data-view'), 'overhead');
  assert.equal(await scene.getAttribute('data-walking'), 'false');
  assert(await page.locator('#quest').isVisible());
  assert(await page.locator('#minimap').isVisible());
  await page.keyboard.down('d');
  await page.keyboard.down('s');
  await page.waitForFunction(() => Number(document.querySelector('#preview').dataset.distance) > .25);
  await capture(page, '01-overhead-walk');
  assert.equal(await scene.getAttribute('data-walking'), 'true');
  const ratio = Number(await scene.getAttribute('data-avatar-height'));
  await page.keyboard.up('d');
  await page.keyboard.up('s');
  assert(ratio >= .195 && ratio <= .265, `Avatar occupies ${(ratio * 100).toFixed(1)}%`);
  const position = await scene.getAttribute('data-position');
  await page.getByRole('button', { name: '둘러보기' }).tap();
  await page.waitForFunction(() => document.querySelector('#preview').dataset.view === 'shoulder');
  assert.equal(await page.getByRole('button', { name: '둘러보기' }).getAttribute('aria-pressed'), 'true');
  assert.equal(await scene.getAttribute('data-position'), position);
  await capture(page, '02-over-shoulder');
  await page.getByRole('button', { name: '둘러보기' }).tap();
  await page.waitForFunction(() => document.querySelector('#preview').dataset.view === 'overhead');
  assert.equal(await scene.getAttribute('data-position'), position);
  const [x] = position.split(',').map(Number);
  if (Math.abs(x + .18) > .36) {
    const key = x < -.18 ? 'd' : 'a';
    await page.keyboard.down(key);
    await page.waitForFunction(() => Math.abs(Number(document.querySelector('#preview').dataset.position.split(',')[0]) + .18) <= .12);
    await page.keyboard.up(key);
  }
  await page.keyboard.down('w');
  await page.getByRole('button', { name: '들어가기' }).waitFor({ timeout: 8000 });
  await page.keyboard.up('w');
  await page.getByRole('button', { name: '들어가기' }).tap();
  assert.equal(await scene.getAttribute('data-view'), 'inside');
  assert(await page.getByRole('button', { name: '게시판 보기' }).isVisible());
  await capture(page, '03-interior-first-person');
  await page.getByRole('button', { name: '게시판 보기' }).tap();
  assert(await page.getByRole('button', { name: '게시판 닫기' }).isVisible());
  await page.getByRole('button', { name: '밖으로' }).tap();
  assert.equal(await scene.getAttribute('data-view'), 'overhead');
  const traveled = Number(await scene.getAttribute('data-distance'));
  await page.touchscreen.tap(143, 669);
  await page.waitForFunction(distance => Number(document.querySelector('#preview').dataset.distance) > distance + .08, traveled);
  for (const width of [320, 430]) {
    await page.setViewportSize({ width, height: 760 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert(await page.getByRole('button', { name: '둘러보기' }).isVisible());
  }
  assert.deepEqual(errors, []);
  console.log(`Three.js WebGL · 3 camera captures · avatar ${(ratio * 100).toFixed(1)}% projected height · touch, toggle, entry, board and exit verified`);
} finally { await browser.close(); }
