import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import route from '../content/route.json' with { type: 'json' };

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.TEUM_PLAYWRIGHT || 'playwright');
const tuning = process.argv.includes('--tuning');
const scratch = tuning || process.argv.includes('--smoke');
const output = new URL(scratch ? '../dist/qa-stage1/' : '../reviews/stage-1/', import.meta.url);
const roomOutput = new URL(scratch ? '../dist/qa-room-life/' : '../reviews/stage-1-room-life/', import.meta.url);
const tuningOutput = new URL('../reviews/stage-1-polish/', import.meta.url);
const previewUrl = process.env.TEUM_PREVIEW_URL || new URL('../dist/index.html', import.meta.url).href;
await mkdir(output, { recursive: true });
await mkdir(roomOutput, { recursive: true });
if (tuning) await mkdir(tuningOutput, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.TEUM_CHROME, headless: true });
const failures = [];
const tap = (p, action, value = '') => p.locator(`[data-do="${action}"][data-value="${value}"]`).first().tap();
const read = (p, target) => p.locator(target).first().innerText();
const home = p => p.getByRole('button', { name: '홈으로' }).tap();

async function start(width, height, reducedMotion = 'no-preference') {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, offline: previewUrl.startsWith('file:'), reducedMotion });
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  page.on('pageerror', error => failures.push(error.message));
  await page.clock.install({ time: new Date('2026-11-24T21:42:00+09:00') });
  await page.goto(previewUrl);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('#phone').getAttribute('data-view'), 'lock');
  assert.match(await page.title(), new RegExp(route.profile.name));
  assert.match(await read(page, '.battery'), /82%/);
  return { context, page };
}

async function shot(page, name, animations = 'disabled', folder = output) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, folder)), animations });
}

try {
  const { context, page } = await start(390, 844);
  await shot(page, '01-now-room');
  await tap(page, 'time', 'future');
  assert.match(await read(page, '.battery'), /9%/);
  assert.match(await read(page, '.lock-date'), /1년 뒤 내 방/);
  await shot(page, '02-future-room');
  await tap(page, 'time', 'now');
  await tap(page, 'view', 'home');
  assert.equal(await page.locator('.app-launch').count(), 8);
  await shot(page, '03-now-home');
  await tap(page, 'view', 'messages');
  assert.equal(await page.locator('.inbox-row').count(), 3);
  for (const [person, line] of [['mom', '반찬 통'], ['moon', '작업실']]) {
    await tap(page, 'person', person);
    assert.match(await read(page, '.chat-body'), new RegExp(line));
    await tap(page, 'view', 'messages');
  }
  await tap(page, 'person', 'yuri');
  assert.equal(await page.locator('.reply-bar .plain').count(), 3);
  await shot(page, '04-chat');
  await tap(page, 'reply', '2');
  assert.match(await read(page, '.my-bubble'), /게시판이 어디야/);
  await home(page);
  await tap(page, 'view', 'money');
  assert.equal(await page.locator('.balance-graph circle').count(), 13);
  await shot(page, '05-ledger');
  await home(page);
  await tap(page, 'overlay', 'quest');
  assert.match(await read(page, '.quest-content'), /게임 보상[\s\S]*현실 보상/);
  assert.match(await read(page, '.game-reward'), /꿈 ↑/);
  assert.doesNotMatch(await read(page, '.game-reward'), /\d/);
  await shot(page, '06-quest');
  if (tuning) await shot(page, '04-quest', 'disabled', tuningOutput);
  await tap(page, 'overlay', 'reality');
  const card = await read(page, '.paper');
  for (const line of ['면학(경제여건), 근로장학 등 종류가 규정에 있음. 금액·일정은 학기별 공지', '학기마다 공지 확인', '장학금 지급 규정(26.01)']) assert(card.includes(line));
  assert.doesNotMatch(card, /게임 속 쓰임|알바 대신/);
  await shot(page, '07-reality-card');
  if (tuning) await shot(page, '03-reality-card', 'disabled', tuningOutput);
  await tap(page, 'save-card');
  assert.equal(await page.locator('.collection-card.unknown').count(), 3);
  await tap(page, 'journal-tab', 'clues');
  await tap(page, 'journal-tab', 'opinion');
  await tap(page, 'journal-tab', 'settings');
  await tap(page, 'overlay', 'complete');
  assert.equal(await page.locator('.reward-drop li').count(), 3);
  assert.match(await read(page, '.reward-drop'), /꿈 ↑/);
  await tap(page, 'overlay', 'level');
  assert.equal(await read(page, '#overlay-title'), '생활 Lv 2');
  await page.keyboard.press('Escape');
  await tap(page, 'view', 'teum');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  await page.evaluate(() => document.querySelector('.teum-view [data-do="glitch"]').click());
  await page.clock.runFor(320);
  await page.evaluate(() => {
    for (const animation of document.querySelector('.phone-content').getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = 320;
    }
  });
  assert.equal(await read(page, '.note-leaf p'), '작년엔 몰랐던 공지,');
  await shot(page, '08-glitch-mid-frame', 'allow');
  await page.clock.runFor(320);
  assert.equal(await read(page, '.note-leaf p'), '작년엔 몰랐던 공지, 이번엔 챙겼다.');
  assert.match(await read(page, '.battery'), /12%/);
  await context.close();

  for (const width of [320, 360, 390, 430]) {
    const { context: trial, page: phone } = await start(width, 760, 'reduce');
    assert.equal(await phone.locator('#phone').getAttribute('data-motion'), 'reduced');
    await tap(phone, 'object', 'lunch');
    assert.match(await read(phone, '.room-speech'), /반찬 통/);
    assert.equal(await phone.locator('.room-actor').getAttribute('data-pose'), 'work');
    await phone.getByRole('button', { name: `${route.profile.name}에게 인사하기` }).tap();
    assert.equal(await phone.locator('.room-actor').getAttribute('data-pose'), 'work');
    await tap(phone, 'view', 'home');
    for (const app of ['photos', 'map', 'search', 'news', 'notes']) {
      await tap(phone, 'view', app);
      assert.equal(await phone.locator('#phone').getAttribute('data-view'), app);
      if (app === 'map') {
        assert.equal(await phone.locator('.locked-row').count(), 2);
        await tap(phone, 'locked', 'train');
        assert.match(await read(phone, '.locked-dialog'), /Lv 3에 열림/);
        await phone.keyboard.press('Escape');
      }
      await home(phone);
    }
    await tap(phone, 'locked', 'years');
    assert.equal(await read(phone, '#overlay-title'), '3년 뒤');
    await phone.keyboard.press('Escape');
    await tap(phone, 'overlay', 'quest');
    await tap(phone, 'quest-choice', '보류');
    assert.match(await read(phone, '.journal-quest'), /보류/);
    await tap(phone, 'journal-tab', 'settings');
    await tap(phone, 'mood', 'good');
    assert.equal(await phone.locator('[data-do="object"][data-value="receipt"]').count(), 1);
    assert(!(await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
    const smallTargets = await phone.locator('button:visible').evaluateAll(buttons => buttons.filter(b => b.getBoundingClientRect().height < 43.5).map(b => b.textContent.trim()));
    assert.deepEqual(smallTargets, [], `small targets at ${width}px`);
    await trial.close();
  }
  const { context: roomTrial, page: roomPage } = await start(390, 844);
  const actor = roomPage.locator('.room-actor');
  const pose = () => actor.getAttribute('data-pose');
  const visualTime = () => roomPage.evaluate(() => ({
    time: document.querySelector('.lock-date [data-room-clock]').textContent,
    statusTime: document.querySelector('.status-bar [data-room-clock]').textContent,
    sky: getComputedStyle(document.querySelector('.room-sky-high')).stopColor,
    lamp: getComputedStyle(document.querySelector('.room-glow')).opacity,
    ray: getComputedStyle(document.querySelector('.room-morning-ray')).opacity,
  }));
  const snapRoom = name => roomPage.screenshot({ path: fileURLToPath(new URL(`${name}.png`, roomOutput)), animations: 'disabled' });
  const roomButton = value => roomPage.locator(`[data-do="${value}"]`).tap({ force: true });
  await roomPage.clock.pauseAt(await roomPage.evaluate(() => Date.now() + 300));
  assert.equal(await pose(), 'idle');
  assert.equal(await actor.locator('.hana-eye').evaluate(node => getComputedStyle(node).animationName), 'room-blink');
  const night = await visualTime();
  assert.equal(night.time, '21:42');
  assert(Number(night.lamp) > 0);
  await snapRoom('01-idle');
  await roomPage.clock.runFor(5000);
  assert.equal(await pose(), 'walk');
  await roomPage.clock.runFor(1800);
  assert.equal(await pose(), 'work');
  await snapRoom('02-night');
  await roomButton('room-time');
  await roomPage.clock.runFor(1600);
  assert.equal(await pose(), 'sleep');
  const dawn = await visualTime();
  assert.deepEqual(dawn, { time: '02:17', statusTime: '02:17', sky: 'rgb(38, 60, 112)', lamp: '0', ray: '0' });
  await snapRoom('03-dawn');
  if (tuning) await shot(roomPage, '01-dawn-room', 'disabled', tuningOutput);
  await roomButton('room-time');
  await roomPage.clock.runFor(1600);
  assert.equal(await pose(), 'stretch');
  const morning = await visualTime();
  assert.equal(morning.time, '08:10');
  assert.equal(morning.statusTime, '08:10');
  assert.notEqual(morning.sky, dawn.sky);
  assert(Number(morning.ray) > 0);
  if (tuning) await shot(roomPage, '02-morning-room', 'disabled', tuningOutput);
  await roomButton('room-notice');
  assert.equal(await pose(), 'phone');
  assert.equal(await actor.getAttribute('data-expression'), 'good');
  await snapRoom('04-notice');
  await roomButton('room-notice');
  assert.equal(await actor.getAttribute('data-expression'), 'worry');
  await roomButton('room-actor');
  assert.equal(await pose(), 'wave');
  const propPoint = roomPage.locator('[data-do="object"][data-value="lunch"]');
  await propPoint.tap({ force: true });
  assert.match(await propPoint.getAttribute('class'), /is-glowing/);
  assert.equal(await propPoint.evaluate(node => getComputedStyle(node).outlineStyle), 'none');
  assert(await roomPage.locator('[data-object-art="lunch"]').evaluate(node => node.getAnimations().length > 0));
  assert.match(await read(roomPage, '.room-speech'), /작은 통/);
  await snapRoom('05-interaction');
  await roomPage.locator('[data-do="time"][data-value="future"]').tap({ force: true });
  assert.equal(await actor.getAttribute('data-pace'), 'slow');
  await roomPage.clock.runFor(4000);
  assert.equal(await pose(), 'sigh');
  await snapRoom('06-future');
  await roomButton('room-butterfly');
  assert.equal(await actor.getAttribute('data-pace'), 'easy');
  await roomTrial.close();
  assert.deepEqual(failures, []);
  console.log('14 screenshots at 390×844, including 6 room poses. Touch, night/dawn/morning, walking, expressions, butterfly, and reduced motion checked at 320–430px. No browser errors.');
  if (tuning) console.log('4 tuning captures at 390×844. Clock, sky, lighting, reward text, card fields, and object feedback checked.');
} finally {
  await browser.close();
}
