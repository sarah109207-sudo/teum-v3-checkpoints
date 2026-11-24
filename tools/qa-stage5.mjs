import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { deserialize, drawForDay, newGame, progressOf } from '../simulation/engine.mjs';
import { nameEnding, predict } from '../simulation/forecast.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.TEUM_CHROME });
const url = process.env.TEUM_PREVIEW_URL || new URL('../dist/index.html', import.meta.url).href;
const dir = new URL('../reviews/stage-5/', import.meta.url);
await mkdir(dir, { recursive: true });
const errors = [];
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('teum.play.stage5.v1')));
const state = async page => deserialize((await saved(page)).game);
const tap = (page, action, value) => page.locator(`${action === 'close' ? '.dialog ' : ''}[data-do="${action}"]${value === undefined ? '' : `[data-value="${value}"]`}:visible`).first().tap();
const capture = (page, name) => page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, dir)), animations: 'disabled' });

async function open(seed = 1914, width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (request.url() !== url && !request.url().startsWith('data:')) errors.push(`Unexpected request: ${request.url()}`);
  });
  await page.addInitScript(value => Object.defineProperty(crypto, 'getRandomValues', { value: buffer => {
    buffer[0] = Number(sessionStorage.getItem('teum.qa.seed') || value);
    sessionStorage.setItem('teum.qa.seed', String(buffer[0] + 1));
    return buffer;
  } }), seed);
  const started = performance.now();
  await page.goto(url);
  await page.locator('.first-lock .alert-banner').waitFor();
  assert.equal(await page.locator('.alert-banner').count(), 1);
  assert.match(await page.locator('.alert-banner').innerText(), /내일의 나로부터 도착한 메시지 1/);
  assert.equal(await saved(page), null);
  return { context, page, started };
}

async function identity(page, alternate = false) {
  await tap(page, 'onboard');
  assert(await page.locator('[name=district]').isDisabled());
  await page.locator('[name=region]').selectOption(alternate ? '서울' : '세종');
  await page.locator('[name=district]').fill(alternate ? '종로구' : '조치원읍');
  await page.locator('[name=status]').selectOption(alternate ? '직장인' : '대학생');
  await page.locator('[name=housing]').selectOption('월세');
  await page.locator('[name=age]').fill('23');
  await page.locator('[name=name]').fill('고세종');
  await page.locator('[name=face]').selectOption('glasses');
  await page.locator('[name=outfit]').selectOption('indigo');
  assert.equal(await page.locator('.identity-fallback').isVisible(), alternate);
}

async function toFuture(page) {
  await page.getByRole('button', { name: '미래 폰 열기', exact: true }).tap();
  await page.locator('.first-future').waitFor();
  assert.equal(await page.locator('.alert-banner').count(), 3);
  assert.equal(await page.locator('.room-actor [data-face]').getAttribute('data-face'), 'glasses');
  assert.equal(await page.locator('.room-actor [data-outfit]').getAttribute('data-outfit'), 'indigo');
  assert.equal(await page.locator('.room-actor').getAttribute('data-pace'), 'slow');
  assert.match(await page.locator('[data-do=intro-clue][data-value="1"]').innerText(), /세종|서울/);
  assert(await page.locator('[data-object-art="two-aprons"]').isVisible());
  assert(await page.locator('[data-object-art="campus-postcard"]').isVisible());
}

async function dismiss(page) {
  for (let i = 0; i < 8 && await page.locator('.modal-layer').count(); i += 1) {
    if (await page.locator('.discovery-dialog').count()) await tap(page, 'reveal-card');
    else if (await page.locator('.quest-dialog [data-value="declined"]').count()) await tap(page, 'quest-choice', 'declined');
    else await tap(page, 'close');
  }
  assert.equal(await page.locator('.modal-layer').count(), 0);
}

async function home(page) {
  if (await page.locator('#phone').getAttribute('data-view') !== 'home') await page.getByRole('button', { name: '홈으로', exact: true }).tap();
}

async function app(page, name) {
  await home(page);
  await dismiss(page);
  await tap(page, 'view', name);
}

async function activity(page, id) {
  await app(page, 'teum');
  await tap(page, 'activity', id);
  await dismiss(page);
}

async function next(page) {
  assert.equal((await state(page)).actions, 0);
  assert.equal(await page.locator('#phone').getAttribute('data-phase'), 'night');
  await tap(page, 'next-day');
  await dismiss(page);
}

try {
  const { context, page } = await open();
  await capture(page, '01-first-lock');
  await identity(page);
  await capture(page, '02-identity');
  await toFuture(page);
  await tap(page, 'intro-clue', '0');
  assert.equal((await state(page)).actions, 3);
  assert.equal((await state(page)).cardClues.campus_scholarship, 'future');
  await tap(page, 'time', 'now');
  await tap(page, 'view', 'lock');
  assert.equal(await page.locator('.room-actor [data-face]').getAttribute('data-face'), 'glasses');
  await tap(page, 'event', '1:morning');
  await tap(page, 'quest-choice', 'accepted');
  await home(page);
  assert.match(await page.locator('.home-agenda').innerText(), /진행 중[\s\S]*미래 폰에서 온 단서[\s\S]*오늘 남은 일/);
  await capture(page, '06-home-agenda');
  await tap(page, 'view', 'search');
  assert.equal(await page.locator('.search-chips button').count(), 1);
  assert.equal(await page.locator('[data-do=search]').count(), 0);
  await tap(page, 'chip', 'campus_scholarship');
  await tap(page, 'search', 'campus_scholarship');
  await page.locator('.discovery-dialog').waitFor();
  await capture(page, '03-reality-key');
  await tap(page, 'reveal-card');
  assert.match(await page.locator('.card-match').innerText(), /확인 필요/);
  assert.match(await page.locator('.card-simulation').innerText(), /게임 속 모의 적용 · 실제 신청은 공식 기관/);
  const beforeSimulation = predict(await state(page));
  await tap(page, 'apply-card', 'campus_scholarship');
  assert.notDeepEqual(predict(await state(page)), beforeSimulation);
  await page.reload();
  assert.deepEqual((await state(page)).appliedCards, ['campus_scholarship']);
  await app(page, 'messages');
  await tap(page, 'event', '1:evening');
  await tap(page, 'reply', '1:evening|budget');
  assert.equal(progressOf(await state(page)).level, 1);
  await next(page);
  await activity(page, 'study');
  await activity(page, 'catchUp');
  await activity(page, 'rest');
  await next(page);
  await tap(page, 'time', 'future');
  const beforeItems = predict(await state(page)).room.objects;
  assert(!beforeItems.includes('work-desk'));
  await capture(page, '04-future-before');
  await tap(page, 'time', 'now');
  await activity(page, 'study');
  await app(page, 'teum');
  assert(await page.locator('[data-value=study]').isDisabled());
  await activity(page, 'catchUp');
  await activity(page, 'rest');
  await tap(page, 'night-future');
  const afterItems = predict(await state(page)).room.objects;
  assert(afterItems.includes('work-desk'));
  assert(await page.locator('.prop-arrived[data-object-art="work-desk"]').isVisible());
  await capture(page, '05-future-after');
  await next(page);
  const ending = nameEnding(predict(await state(page)));
  assert.equal(await page.locator('.ending-heading h1').innerText(), ending);
  assert.equal(await page.locator('.ending-panel li').count(), 3);
  for (const line of await page.locator('.ending-panel li').allTextContents()) assert.match(line, / → /);
  await capture(page, '07-ending');
  await page.reload();
  assert.equal(await page.locator('.ending-heading h1').innerText(), ending);
  await context.close();

  const timings = [];
  for (const width of [320, 360, 390, 430]) {
    const { context: session, page: phone, started } = await open(1914, width);
    await identity(phone, width === 360);
    await toFuture(phone);
    const duration = Math.round(performance.now() - started);
    assert(duration < 30000);
    timings.push({ width, duration });
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), width);
    if (width === 360) {
      assert.match(await phone.locator('.room-locator').innerText(), /서울 · 종로구 · 흐림/);
      await tap(phone, 'intro-clue', '1');
      assert.match(await phone.locator('.view-body').innerText(), /서울 · 종로구/);
      await app(phone, 'map');
      assert.match(await phone.locator('.app-bar').innerText(), /서울 · 종로구/);
    }
    if (width === 390) {
      await tap(phone, 'time', 'now');
      await tap(phone, 'event', '1:morning');
      await tap(phone, 'quest-choice', 'declined');
      await tap(phone, 'time', 'future');
      await app(phone, 'notes');
      assert.match(await phone.locator('.future-entry').innerText(), /거절/);
      await tap(phone, 'trace');
      assert.equal(await phone.locator('[data-do=search]').count(), 0);
      await tap(phone, 'chip', 'campus_scholarship');
      await tap(phone, 'search', 'campus_scholarship');
      await dismiss(phone);
      assert.deepEqual((await state(phone)).cards, ['campus_scholarship']);
      await phone.clock.install();
      await phone.mouse.click(6, 5);
      await phone.clock.fastForward(40100);
      assert.match(await phone.locator('.hint-toast').innerText(), /유리 · 새 문자/);
      await tap(phone, 'hint-open');
      assert.match(await phone.locator('.future-entry').first().innerText(), /유리 · 새 문자/);
      await tap(phone, 'journal', 'quests');
      await tap(phone, 'journal-tab', 'settings');
      await tap(phone, 'sound');
      await tap(phone, 'motion');
      assert.equal((await saved(phone)).sound, false);
      assert.equal((await saved(phone)).reduce, true);
      await tap(phone, 'erase-request');
      assert(await phone.locator('.erase-dialog').isVisible());
      await tap(phone, 'erase');
      assert.equal(await saved(phone), null);
      assert(await phone.locator('.first-lock').isVisible());
    }
    await session.close();
  }

  const emptySeed = Array.from({ length: 40 }, (_, seed) => drawForDay(newGame({ seed, date: '2026-11-25' })))
    .find(game => !game.quests.length).seed;
  const unknown = await open(emptySeed);
  await tap(unknown.page, 'onboard');
  await unknown.page.getByRole('button', { name: '미래 폰 열기', exact: true }).tap();
  assert.equal((await saved(unknown.page)).personal.age, null);
  assert.equal((await state(unknown.page)).profile.name, '고세종');
  await tap(unknown.page, 'time', 'now');
  await app(unknown.page, 'search');
  assert.equal(await unknown.page.locator('.search-chips').count(), 0);
  assert.match(await unknown.page.locator('.play-empty').innerText(), /단서가 더 필요해요/);
  await unknown.context.close();

  const letterSeed = Array.from({ length: 200 }, (_, seed) => drawForDay(newGame({ seed, date: '2026-11-25' })))
    .find(game => game.events[0].cardId === 'rent_envelope').seed;
  const letter = await open(letterSeed);
  await identity(letter.page);
  await toFuture(letter.page);
  await tap(letter.page, 'time', 'now');
  await tap(letter.page, 'event', '1:morning');
  await tap(letter.page, 'letter', '1:morning');
  assert.deepEqual((await state(letter.page)).cards, ['national_rent']);
  await letter.context.close();
  assert.deepEqual(errors, []);

  const result = { timings, ending, beforeItems, afterItems, screenshots: 7 };
  await writeFile(new URL('browser-check.json', dir), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
}
