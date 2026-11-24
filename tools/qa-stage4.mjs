import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { deserialize } from '../simulation/engine.mjs';
import { nameEnding, predict } from '../simulation/forecast.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.TEUM_PLAYWRIGHT || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.TEUM_CHROME, headless: true });
const url = process.env.TEUM_PREVIEW_URL || new URL('../dist/index.html', import.meta.url).href;
const output = new URL('../reviews/stage-4/', import.meta.url);
await mkdir(output, { recursive: true });
const glitches = [];
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('teum.play.stage4.v1')));
const state = async page => deserialize((await save(page)).game);
const tap = (page, action, value) => page.locator(`${action === 'close' ? '.dialog ' : ''}[data-do="${action}"]${value === undefined ? '' : `[data-value="${value}"]`}:visible`).first().tap();

async function start(width, seed) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  page.on('pageerror', error => glitches.push(error.message));
  await page.addInitScript(seed => {
    Object.defineProperty(crypto, 'getRandomValues', { value: buffer => {
      const key = 'teum.qa.seed';
      const next = Number(sessionStorage.getItem(key) || seed);
      sessionStorage.setItem(key, String(next + 1));
      buffer[0] = next;
      return buffer;
    } });
  }, seed);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('.room-art').getAttribute('data-day'), 'morning');
  assert.equal((await state(page)).profile.name, '고세종');
  return { context, page };
}

async function closeAll(page) {
  for (let index = 0; index < 8 && await page.locator('.modal-layer').count(); index++) {
    if (await page.locator('.discovery-dialog').count()) await tap(page, 'reveal-card');
    else if (await page.locator('.quest-dialog [data-value="declined"]').count()) await tap(page, 'quest-choice', 'declined');
    else await tap(page, 'close');
  }
  assert.equal(await page.locator('.modal-layer').count(), 0);
}

const openApp = async (page, app) => {
  if (await page.locator('#phone').getAttribute('data-view') !== 'home') await page.getByRole('button', { name: '홈으로', exact: true }).tap();
  await closeAll(page);
  await tap(page, 'view', app);
};
const shot = (page, name) => page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, output)), animations: 'disabled' });
const activity = async (page, id) => { await openApp(page, 'teum'); await tap(page, 'activity', id); await closeAll(page); };
const settle = async page => {
  assert.equal((await state(page)).actions, 0);
  assert.equal(await page.locator('#phone').getAttribute('data-phase'), 'night');
  assert.equal(await page.locator('.room-art').getAttribute('data-day'), 'night');
  assert.match(await page.locator('.alert-banner').innerText(), /새 알림 1/);
  await tap(page, 'next-day');
};

try {
  const a = await start(390, 1914);
  await shot(a.page, '01-morning');
  await tap(a.page, 'event', '1:morning');
  await tap(a.page, 'quest-choice', 'accepted');
  assert.equal((await state(a.page)).actions, 3);
  await tap(a.page, 'journal', 'quests');
  await tap(a.page, 'quest', '1:morning');
  await tap(a.page, 'quest-complete', '1:morning');
  assert.equal((await state(a.page)).quests[0].status, 'completed');
  assert(await a.page.locator('.complete-dialog').count());
  await tap(a.page, 'close');
  assert.match(await a.page.locator('.discovery-dialog').innerText(), /현실 열쇠 발견/);
  await tap(a.page, 'reveal-card');
  assert.match(await a.page.locator('.reality-dialog .card-match').innerText(), /확인 필요/);
  await shot(a.page, '02-reality-card');
  await closeAll(a.page);
  await openApp(a.page, 'map');
  assert.equal(await a.page.locator('[data-do="visit"]').count(), 6);
  await tap(a.page, 'visit', 'center');
  assert(await a.page.locator('[data-value="center"]').isDisabled());
  await closeAll(a.page);
  await openApp(a.page, 'messages');
  await tap(a.page, 'event', '1:evening');
  await tap(a.page, 'reply', '1:evening|budget');
  assert.equal((await state(a.page)).flags.includes('rent-risk'), false);
  await closeAll(a.page);
  await settle(a.page);
  for (const day of [2, 3]) {
    assert.equal((await state(a.page)).day, day);
    await activity(a.page, 'study');
    await openApp(a.page, 'teum');
    assert(await a.page.locator('[data-value="study"]').isDisabled());
    await activity(a.page, 'catchUp');
    await activity(a.page, 'rest');
    await settle(a.page);
  }
  const aState = await state(a.page);
  assert(aState.finished);
  const aEnding = nameEnding(predict(aState));
  assert.equal(await a.page.locator('.ending-heading h1').innerText(), aEnding);
  await shot(a.page, '03-ending-a');
  await a.page.reload();
  assert.equal(await a.page.locator('.ending-heading h1').innerText(), aEnding);
  await a.context.close();

  const b = await start(390, 1914);
  await tap(b.page, 'event', '1:morning');
  await tap(b.page, 'quest-choice', 'declined');
  await tap(b.page, 'time', 'future');
  await openApp(b.page, 'notes');
  assert.match(await b.page.locator('.future-entry').innerText(), /거절/);
  assert(Object.values((await save(b.page)).remembered).some(clue => clue.cardIds?.includes('campus_scholarship')));
  assert.equal((await state(b.page)).actions, 3);
  await tap(b.page, 'trace');
  await tap(b.page, 'search', 'campus_scholarship');
  assert.equal((await state(b.page)).actions, 2);
  assert.deepEqual((await state(b.page)).cards, ['campus_scholarship']);
  await b.page.reload();
  assert.equal((await state(b.page)).actions, 2);
  await openApp(b.page, 'money');
  await tap(b.page, 'activity', 'extraShift');
  assert(await b.page.locator('.butterfly-pending').count());
  await tap(b.page, 'time', 'future');
  assert(await b.page.locator('.balance-top.future-changed').count());
  assert.equal((await state(b.page)).actions, 1);
  await tap(b.page, 'time', 'now');
  await closeAll(b.page);
  await activity(b.page, 'opinion');
  await settle(b.page);
  for (const day of [2, 3]) {
    assert.equal((await state(b.page)).day, day);
    await activity(b.page, 'extraShift');
    await activity(b.page, 'opinion');
    await activity(b.page, 'rest');
    await settle(b.page);
  }
  const bState = await state(b.page);
  const bEnding = nameEnding(predict(bState));
  assert.equal(bEnding, '다시, 틈');
  assert.notEqual(aEnding, bEnding);
  assert.equal(await b.page.locator('.ending-heading h1').innerText(), bEnding);
  await shot(b.page, '04-ending-b');
  await tap(b.page, 'restart');
  assert.equal((await state(b.page)).seed, 1915);
  assert.equal((await state(b.page)).day, 1);
  assert.equal((await state(b.page)).cards.length, 0);
  await b.context.close();

  for (const width of [320, 360, 430]) {
    const { context, page } = await start(width, 24);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await tap(page, 'time', 'future');
    await openApp(page, 'money');
    assert.equal((await state(page)).actions, 3);
    if (width === 360) {
      await tap(page, 'time', 'now');
      await openApp(page, 'map');
      await tap(page, 'visit', 'center');
      await tap(page, 'board', 'campus_scholarship');
      assert.equal((await state(page)).actions, 2);
      assert.deepEqual((await state(page)).cards, ['campus_scholarship']);
    }
    await context.close();
  }
  assert.deepEqual(glitches, []);
  console.log(`390px complete runs with seed 1914: ${aEnding} / ${bEnding}`);
  console.log(`Year-end balances: ${predict(aState).ledger.at(-1).balance} / ${predict(bState).ledger.at(-1).balance}`);
  console.log('Card discovery, declined clue, duplicate actions, night, local reload, replay and 320–430px checked.');
} finally {
  await browser.close();
}
