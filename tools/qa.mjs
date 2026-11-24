import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.TEUM_PLAYWRIGHT || 'playwright');
const output = new URL('../reviews/stage-1/', import.meta.url);
const previewUrl = process.env.TEUM_PREVIEW_URL || new URL('../dist/index.html', import.meta.url).href;
await mkdir(output, { recursive: true });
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
  assert.match(await read(page, '.battery'), /82%/);
  return { context, page };
}

async function shot(page, name, animations = 'disabled') {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, output)), animations });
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
  await shot(page, '06-quest');
  await tap(page, 'overlay', 'reality');
  const card = await read(page, '.paper');
  for (const line of ['면학(경제여건), 근로장학 등 종류가 규정에 있음. 금액·일정은 학기별 공지', '학기마다 공지 확인', '캠퍼스 게시판 퀘스트. 근로장학은 ‘알바 대신’ 선택지', '장학금 지급 규정(26.01)']) assert(card.includes(line));
  await shot(page, '07-reality-card');
  await tap(page, 'save-card');
  assert.equal(await page.locator('.collection-card.unknown').count(), 3);
  await tap(page, 'journal-tab', 'clues');
  await tap(page, 'journal-tab', 'opinion');
  await tap(page, 'journal-tab', 'settings');
  await tap(page, 'overlay', 'complete');
  assert.equal(await page.locator('.reward-drop li').count(), 3);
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
    assert.match(await read(phone, '.alert-banner'), /반찬 통/);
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
  assert.deepEqual(failures, []);
  console.log('8 screenshots at 390×844. Mobile interactions checked at 320, 360, 390 and 430px. No browser errors.');
} finally {
  await browser.close();
}
