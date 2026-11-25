import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { advanceChapterStreet, advanceChapterTwo, chapterTwo, startChapterTwo, wageAmounts } from './chapter-two.mjs';
import { complete, questDecision, recruit, startChapter, writeSave } from './chapter.mjs';
import { futureStory } from './story-state.mjs';
import { byPlace } from './town.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const address=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const out=new URL('../reviews/chapter-2-end-of-term/',import.meta.url);
const errors=[];
const localKey='teum.chapter1.v1';
const target=(page,value)=>page.locator(`#actions [data-chapter="target"][data-value="${value}"]`);
const click=(page,action,value)=>page.locator(`[data-action="${action}"]${value===undefined?'':`[data-value="${value}"]`}`).tap();
const kind=(page,value)=>page.locator(`#overlays[data-kind="${value}"]`).waitFor();
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),localKey);
const shot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),animations:'disabled',scale:'css'});

function completed() {
  let game=startChapter({profile:{license:'2종 보통'},seed:6,date:'2026-11-25'});
  for(const [id,where] of [['q1','clerk'],['q4','prof'],['q2','bus'],['q3','cboard']]){
    game=complete(questDecision(game,id,'accepted'),id,where);
  }
  game=recruit(recruit(questDecision(game,'q5','accepted'),'minji'),'taeo');
  game=complete(game,'q5','board');
  assert.equal(game.status.q5,'completed');
  return {...game,story:{...game.story,openingSeen:true,charged:true},mobility:{...game.mobility,helmet:true},
    place:'cornerShop',position:[byPlace.cornerShop.doorX,byPlace.cornerShop.doorZ]};
}
async function open(state) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  page.setDefaultTimeout(17000);
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  await page.addInitScript(([key,raw])=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},[localKey,writeSave(state)]);
  await page.goto(address);
  await page.locator('#preview[data-renderer="three-webgl"]').waitFor();
  return page;
}
async function advanceDialogue(page,follow) {
  for(let i=0;i<8;i++) {
    if(await page.locator(`#overlays[data-kind="${follow}"]`).isVisible())return;
    await click(page,'next-line');
  }
  await kind(page,follow);
}

await mkdir(out,{recursive:true});
try {
  const page=await open(completed());
  await page.locator('#tracker').tap();
  for(let i=0;i<3;i++)await click(page,'ending-next');
  assert.equal((await saved(page)).story.chapter2,true);
  await page.reload();
  await kind(page,'c2-opening');
  assert(await page.getByText(chapterTwo.opening.beats[0].text).isVisible());
  await click(page,'c2-opening');
  assert(await page.getByText(chapterTwo.opening.beats[1].text).isVisible());
  await click(page,'c2-opening');
  await page.getByRole('heading',{name:'태오',exact:true}).waitFor();
  await advanceDialogue(page,'c2-opening');
  assert(await page.getByText(chapterTwo.opening.beats[3].text).isVisible());
  await click(page,'c2-opening');

  await target(page,'boss').tap();
  await advanceDialogue(page,'c2-job');
  await click(page,'c2-job','wait');
  assert.equal((await saved(page)).chapterTwo.phase,'job');
  await target(page,'boss').tap();
  await advanceDialogue(page,'c2-job');
  await click(page,'c2-job','accept');
  await kind(page,'glitch');
  await target(page,'boss').tap();
  await advanceDialogue(page,'c2-contract');
  assert(await page.getByRole('button',{name:/태오한테도/}).isDisabled());
  await shot(page,'01-contract-choice');
  await click(page,'c2-contract','ask');
  await advanceDialogue(page,'c2-contract');
  assert(await page.getByRole('button',{name:/태오한테도/}).isEnabled());
  await click(page,'c2-contract','tell');
  await kind(page,'c2-payslip');
  await click(page,'c2-slip','hours');
  assert(await page.getByText('이 줄은 맞아요. 다른 줄을 확인해요.').isVisible());
  await click(page,'c2-slip','hourly');
  assert.equal(await page.locator('[data-action="c2-slip"][data-value="hourly"]').getAttribute('aria-pressed'),'true');
  await shot(page,'02-pay-statement');
  await click(page,'c2-slip','holiday');
  await click(page,'c2-review-slip');
  await kind(page,'c2-payslip-result');
  assert.equal((await saved(page)).chapterTwo.paid,wageAmounts().shortage);
  await page.reload();
  await kind(page,'c2-payslip-result');
  await click(page,'c2-leave-wage');
  await click(page,'c2-method','walk');
  await kind(page,'map');
  await click(page,'walk-guidance');
  await kind(page,'c2-accident').catch(async error=>{
    console.error('Commute check:',await page.locator('#preview').evaluate(root=>({
      phase:root.dataset.chapterPhase,position:root.dataset.position,walking:root.dataset.walking,
      meters:root.dataset.meters,blocked:root.dataset.moveBlock,overlay:root.querySelector('#overlays').dataset.kind,
    })));
    throw error;
  });
  const accident=(await saved(page)).chapterTwo.accident;
  assert.equal(accident.method,'walk');
  await click(page,'c2-accident-card',accident.required[0]);
  await shot(page,'03-commute-insurance');
  await click(page,'c2-submit-accident');
  await kind(page,'c2-accident-result');
  assert.equal((await saved(page)).chapterTwo.accident.correct,true);
  await click(page,'c2-show-mystery');
  assert(await page.getByText('병실 창밖 · 2027.7').isVisible());
  await shot(page,'04-mystery-gallery');
  for(let i=0;i<3;i++)await click(page,'c2-mystery');
  await page.locator('#tracker').tap();
  await click(page,'walk-guidance');
  await page.locator('#actions [data-chapter="enter"][data-value="cafe"]').tap({timeout:42000});
  await target(page,'taeo').tap();
  await advanceDialogue(page,'c2-vote');
  assert(await page.getByText('기준일 2026-11-25').isVisible());
  await shot(page,'05-policy-vote');
  await click(page,'c2-vote','yes');
  await kind(page,'c2-vote-result');
  assert(await page.getByText('다른 플레이어들 · 집계 준비 중').isVisible());
  await click(page,'c2-ending');
  await kind(page,'c2-ending');
  assert.equal(await page.locator('.meter-grid .meter-old').count(),4);
  await shot(page,'07-ending-comparison');
  for(let i=0;i<4;i++)await click(page,'c2-ending');
  assert.equal((await saved(page)).chapterTwo.chapter3,true);
  await page.reload();
  await page.locator('#tracker').tap();
  await kind(page,'c2-ending');
  assert(await page.getByRole('heading',{name:'3장 서울행 해금'}).isVisible());
  await page.close();

  let seed=completed();
  seed={...seed,story:{...seed.story,chapter2:true,endingBeat:3},place:'street',position:[-47,-86]};
  seed=startChapterTwo(seed,futureStory(seed).meters);
  for(const beat of chapterTwo.opening.beats)seed=advanceChapterTwo(seed,'opening');
  seed=advanceChapterStreet(seed,29);
  const street=await open(seed);
  // A few real walking bursts finish the seeded timer.
  const here=street.locator('[data-chapter="c2-street"]');
  for(let i=0;i<12&&!await here.isVisible();i++) {
    const direction=i%2?'s':'w';
    await street.keyboard.down(direction);
    await street.waitForTimeout(2100);
    await street.keyboard.up(direction);
  }
  await here.tap();
  await kind(street,'c2-street');
  await shot(street,'06-street-flyer');
  await click(street,'c2-street-answer','0');
  assert(await street.getByText('신분증·통장을 달라는 알바는 의심해요').isVisible());
  const stored=(await saved(street)).chapterTwo.street;
  assert.deepEqual(stored.seen,['se_flyer']);
  assert.equal(stored.pending,null);
  await street.close();

  const preview=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  preview.on('pageerror',error=>errors.push(error.message));
  const previewUrl=new URL(address);
  previewUrl.searchParams.set('preview','chapter2');
  await preview.goto(previewUrl.href);
  await kind(preview,'c2-opening');
  assert(await preview.getByText(chapterTwo.opening.beats[0].text).isVisible());
  assert(await preview.evaluate(()=>!!localStorage.getItem('teum.chapter2.preview.v1')&&!localStorage.getItem('teum.chapter1.v1')));
  await preview.close();
  assert.deepEqual(errors,[]);
  console.log('7 captures at 390 × 844; chapter 1 unlock, chapter 2 sequence, save/reload, street event, and chapter 3 unlock verified.');
} finally {await browser.close();}
