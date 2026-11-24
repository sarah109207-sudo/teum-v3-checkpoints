import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { deserialize, progressOf } from '../simulation/engine.mjs';
import { nameEnding, predict } from '../simulation/forecast.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.TEUM_CHROME });
const appUrl = new URL(process.env.TEUM_PREVIEW_URL || '../dist/index.html', import.meta.url);
appUrl.searchParams.set('playtest', '1');
const out = new URL('../reviews/stage-7/', import.meta.url);
await mkdir(out, { recursive: true });
const errors = [];
const review = [];
const auditedScreens = new Set();
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('teum.play.stage7.v1')));
const state = async page => deserialize((await save(page)).game);
const metrics = async page => (await save(page)).playtest;
const action = (name, value) => `[data-do="${name}"]${value === undefined ? '' : `[data-value="${value}"]`}`;
const visible = (page, selector) => page.locator(`${selector}:visible`).first();
const touch = (page, name, value) => visible(page, (name === 'close' ? '.dialog ' : '') + action(name, value)).tap();

async function tabTo(page, selector) {
  for (let i = 0; i < 65; i += 1) {
    if (await page.evaluate(selector => document.activeElement?.matches(selector), selector)) return;
    await page.keyboard.press('Tab');
  }
  assert.fail(`Cannot reach ${selector} by tabbing`);
}

async function activate(page, selector) {
  await tabTo(page, selector);
  await page.keyboard.press('Enter');
}

const screenshotPath = name => fileURLToPath(new URL(`${name}.png`, out));
const capture = (page, name, still = true) => page.screenshot({ path: screenshotPath(name), animations: still ? 'disabled' : 'allow',
  style: '.playtest-reaction{display:none}.status-bar{min-height:0}' });

async function open(width, options = {}) {
  const { keys = false, reduce = false, seed = 1914 } = options;
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 1,
    isMobile: !keys, hasTouch: !keys, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', event => {
    if (event.url() !== appUrl.href && !event.url().startsWith('data:')) errors.push(`Unexpected request ${event.url()}`);
  });
  await page.addInitScript(seed => Object.defineProperty(crypto, 'getRandomValues', { value: buffer => { buffer[0] = seed; return buffer; } }), seed);
  await page.goto(appUrl.href);
  await page.locator('.first-lock').waitFor();
  const tap = keys ? async (name, value) => activate(page, (name === 'close' ? '.dialog ' : '') + action(name, value)) : (name, value) => touch(page, name, value);

  async function flow({ alternate = false, skip = false } = {}) {
    await tap('onboard');
    assert.equal(await page.locator('.identity-form :is(input, select)').count(), 3);
    if (keys && !skip) {
      const advances = [['region', alternate ? 2 : 1], ['status', alternate ? 5 : 1], ['housing', 1]];
      for (const [field, count] of advances) {
        await tabTo(page, `select[name="${field}"]`);
        for (let i = 0; i < count; i += 1) await page.keyboard.press('ArrowDown');
      }
    } else if (!skip) {
      await page.locator('[name=region]').selectOption(alternate ? '서울' : '세종');
      await page.locator('[name=status]').selectOption(alternate ? '직장인' : '대학생');
      await page.locator('[name=housing]').selectOption('월세');
    }
    assert.equal(await page.locator('.identity-fallback').isVisible(), alternate);
    await inspectCopy(page, width, 'identity');
    if (keys) await activate(page, '.identity-form button[type=submit]');
    else await visible(page, '.identity-form button[type=submit]').tap();
    await page.locator('.first-future').waitFor();
    assert.equal(await page.locator('.alert-banner').count(), 3);
    assert.equal((await save(page)).personal.age, null);
    assert.equal((await save(page)).personal.name, '');
    if (!skip) assert.equal((await save(page)).personal.region, alternate ? '서울' : '세종');
  }

  async function dismiss(quest = 'declined') {
    for (let i = 0; i < 6 && await page.locator('.dialog').count(); i += 1) {
      if (await page.locator('.discovery-dialog').count()) await tap('reveal-card');
      else if (await page.locator(`.quest-dialog ${action('quest-choice', quest)}`).count()) await tap('quest-choice', quest);
      else await tap('close');
    }
    assert.equal(await page.locator('.dialog').count(), 0);
  }

  async function app(name, quest) {
    if (await page.locator('#phone').getAttribute('data-view') !== 'home') await activateHome();
    await dismiss(quest);
    await tap('view', name);
  }

  const activateHome = () => keys ? activate(page, '.phone-footer [data-value="home"]') : page.getByRole('button', { name: '홈으로', exact: true }).tap();
  const activity = async id => { await app('teum'); await tap('activity', id); await dismiss(); };
  const next = async () => { assert.equal((await state(page)).actions, 0); await tap('next-day'); await dismiss(); };
  return { page, context, tap, app, flow, dismiss, activity, next };
}

async function responsive(page, width) {
  const widths = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth, ...[...document.querySelectorAll('.view-body, .dialog, .identity-screen')]
    .filter(element => element.clientWidth).map(element => element.scrollWidth - element.clientWidth)]);
  assert.deepEqual(widths.slice(0, 2), [width, width]);
  for (const excess of widths.slice(2)) assert(excess <= 1, `Overflow ${excess}px at ${width}px`);
}

async function inspectCopy(page, width, screen) {
  auditedScreens.add(screen);
  const notes = await page.evaluate(() => [...document.querySelectorAll('#phone p, #phone dd')].filter(node => node.getClientRects().length).flatMap(node => {
    const range = new Range();
    range.selectNodeContents(node);
    const lines = new Set([...range.getClientRects()].filter(rect => rect.width).map(rect => Math.round(rect.top))).size;
    return lines > 3 ? [{ lines, text: node.textContent.trim() }] : [];
  }));
  review.push(...notes.map(note => ({ width, screen, ...note })));
}

async function compare(before, after, title, labels) {
  const page = await browser.newPage({ viewport: { width: 844, height: 924 } });
  const urls = await Promise.all([before, after].map(async name => `data:image/png;base64,${(await readFile(screenshotPath(name))).toString('base64')}`));
  await page.setContent(`<html lang="ko"><meta charset="utf-8"><style>body{margin:0;background:#172334;color:#eaf7ff;font:16px system-ui}h1{font-size:17px;margin:12px 22px}main{display:flex;gap:20px;justify-content:center}figure{margin:0}figcaption{padding:6px 0;font-weight:700;color:#a4e9ed}img{display:block;width:390px;height:844px}</style><h1>틈 · 1년 뒤 내 방</h1><main>${urls.map((url, i) => `<figure><figcaption>${labels[i]}</figcaption><img src="${url}"></figure>`).join('')}</main></html>`);
  await page.evaluate(() => Promise.all([...document.images].map(image => image.decode())));
  await capture(page, title);
  await page.close();
}

try {
  const a = await open(390);
  await inspectCopy(a.page, 390, 'first lock');
  await a.flow();
  await inspectCopy(a.page, 390, 'first future');
  await a.tap('customize');
  await inspectCopy(a.page, 390, 'customize');
  await a.page.locator('[name=district]').fill('조치원읍');
  await a.page.locator('[name=name]').fill('하나');
  await a.page.locator('[name=face]').selectOption('glasses');
  await a.page.locator('[name=outfit]').selectOption('indigo');
  await visible(a.page, '.customize-form button[type=submit]').tap();
  assert.equal((await state(a.page)).actions, 3);
  assert.equal((await state(a.page)).profile.name, '하나');
  assert.match(await a.page.locator('.room-locator').innerText(), /세종 · 조치원읍/);
  assert.equal(await a.page.locator('.room-actor [data-face]').getAttribute('data-face'), 'glasses');
  await a.tap('intro-clue', '0');
  await a.tap('trace', 'opening:0');
  await a.tap('chip', 'campus_scholarship');
  await a.tap('search', 'campus_scholarship');
  assert(await a.page.locator('.discovery-dialog').isVisible());
  await inspectCopy(a.page, 390, 'discovery');
  await a.tap('reveal-card');
  await inspectCopy(a.page, 390, 'reality card');
  await a.tap('apply-card', 'campus_scholarship');
  await a.app('messages', 'accepted');
  await a.tap('event', '1:evening');
  await a.tap('reply', '1:evening|budget');
  assert.equal(progressOf(await state(a.page)).level, 1);
  await a.next();
  await a.activity('study');
  await a.activity('catchUp');
  await a.activity('rest');
  await a.next();
  await a.tap('time', 'future');
  assert(await a.page.locator('[data-monitor="off"]').isVisible());
  assert.equal(await a.page.locator('[data-object-art="second-slippers"]').count(), 0);
  await capture(a.page, '01-room-before');
  await a.tap('time', 'now');
  await a.activity('study');
  await a.activity('catchUp');
  await a.activity('rest');
  await a.tap('night-future');
  assert(await a.page.locator('.prop-arrived [data-monitor="on"]').isVisible());
  assert(await a.page.locator('.prop-arrived[data-object-art="second-slippers"]').isVisible());
  await a.page.locator('.prop-signal, .prop-arrived').evaluateAll(items => items.forEach(item => {
    const [animation] = item.getAnimations();
    animation.pause();
    animation.currentTime = 690;
  }));
  await capture(a.page, '02-room-after', false);
  await a.next();
  assert.equal(await a.page.locator('.ending-follow-up').count(), 0);
  assert.equal((await metrics(a.page)).stalls.length, 0);
  await a.context.close();

  const keys = await open(390, { keys: true, reduce: true });
  await keys.flow();
  assert.equal(await keys.page.locator('#phone').getAttribute('data-motion'), 'reduced');
  await keys.tap('playtest-surprise');
  assert(Number.isFinite((await metrics(keys.page)).marks.surprise));
  await keys.tap('intro-clue', '0');
  await keys.tap('trace', 'opening:0');
  await keys.tap('chip', 'campus_scholarship');
  await keys.tap('search', 'campus_scholarship');
  await keys.dismiss();
  await keys.app('money');
  await keys.tap('activity', 'extraShift');
  await keys.dismiss();
  await keys.tap('time', 'future');
  assert.equal(await keys.page.locator('.balance-top.future-changed').evaluate(node => getComputedStyle(node).animationName), 'none');
  await keys.tap('time', 'now');
  await keys.activity('opinion');
  await keys.next();
  for (const day of [2, 3]) {
    assert.equal((await state(keys.page)).day, day);
    for (const id of ['extraShift', 'opinion', 'rest']) await keys.activity(id);
    await keys.next();
  }
  assert.equal(nameEnding(predict(await state(keys.page))), '다시, 틈');
  assert.match(await keys.page.locator('.ending-follow-up').innerText(), /남은 문제[\s\S]*월세[\s\S]*다음 판 힌트/);
  assert.deepEqual(await keys.page.locator('.ending-follow-up dd').evaluateAll(entries => entries.map(entry => {
    const range = new Range();
    range.selectNodeContents(entry);
    return range.getClientRects().length;
  })), [1, 1]);
  const { surprise, ...keyboardMarks } = (await metrics(keys.page)).marks;
  assert(Number.isFinite(surprise));
  assert(keyboardMarks.butterfly <= 300000 && keyboardMarks.realityCard <= 600000);
  await keys.page.locator('.ending-follow-up').scrollIntoViewIfNeeded();
  await capture(keys.page, '04-unresolved-ending');
  await inspectCopy(keys.page, 390, 'ending');
  await keys.context.close();

  const widths = [];
  for (const width of [320, 360, 390, 430]) {
    const session = await open(width);
    const { page, flow, tap, app } = session;
    await responsive(page, width);
    await flow({ alternate: width === 360 });
    await responsive(page, width);
    const first = (await metrics(page)).marks.futurePhone;
    assert(first < 30000);
    widths.push({ width, futurePhoneMs: first });
    await app('news');
    const headlines = await page.locator('.news-view article h2').allTextContents();
    assert(headlines.length && headlines.every(title => title.startsWith('[허구]')));
    assert.match(await page.locator('.news-view').innerText(), /현실 정책 · 논의 중/);
    await inspectCopy(page, width, 'future news');
    await tap('policy', 'sejong_transit');
    assert.match(await page.locator('.reality-dialog .provenance').innerText(), /출처/);
    assert.equal((await state(page)).cards.length, 0);
    assert.equal((await state(page)).actions, 3);
    await responsive(page, width);
    await inspectCopy(page, width, 'policy preview');
    await tap('close');
    await app('photos');
    assert.equal(await page.locator('.place-album button').count(), 4);
    await tap('place-photo', 'room');
    assert(await page.locator('.place-photo-dialog .room-art').isVisible());
    await responsive(page, width);
    await tap('close');
    await app('map');
    assert.equal(await page.locator('.place-tile').count(), 6);
    await responsive(page, width);
    await tap('place-photo', 'campus');
    await tap('close');
    assert.equal((await state(page)).actions, 3);
    if (width === 390) {
      await page.clock.install();
      await page.mouse.click(5, 5);
      await page.clock.fastForward(40100);
      assert.deepEqual((await metrics(page)).stalls.map(stall => stall.screen), ['future/map']);
      assert.match(await page.locator('.hint-toast').innerText(), /유리 · 새 문자/);
      await page.clock.fastForward(40100);
      assert.equal((await metrics(page)).stalls.length, 1);
      await tap('hint-open');
      await tap('journal', 'quests');
      await tap('journal-tab', 'settings');
      const exported = page.waitForEvent('download');
      await tap('playtest-download');
      const download = await exported;
      const publicLog = JSON.parse(await readFile(await download.path(), 'utf8'));
      assert.deepEqual(Object.keys(publicLog), ['format', 'marks', 'stalls']);
      assert.equal(publicLog.stalls.length, 1);
      await tap('close');
      for (const view of ['messages', 'money', 'photos', 'notes', 'search', 'map', 'news', 'teum']) {
        await app(view);
        await responsive(page, width);
        await inspectCopy(page, width, `now/${view}`);
        await tap('time', 'future');
        await responsive(page, width);
        await inspectCopy(page, width, `future/${view}`);
        await tap('time', 'now');
      }
      await page.getByRole('button', { name: '홈으로', exact: true }).tap();
      await inspectCopy(page, width, 'home');
    }
    await session.context.close();
  }
  await compare('01-room-before', '02-room-after', '03-room-comparison', ['선택 전', '선택 후']);
  assert.deepEqual(errors, []);
  assert.deepEqual(review, []);
  const result = { widths, keyboardMarks, humanSurprise: null, idle: { uninterruptedPlay: 0, deliberate40sPause: 1 }, overflow: 0,
    auditedScreens: [...auditedScreens], longParagraphs: review };
  await writeFile(new URL('browser-check.json', out), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
}
