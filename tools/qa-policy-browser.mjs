import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chapterTwoPreview,lockedSeoulCards,writeSave } from '../neighborhood-preview/chapter.mjs';
import { advanceChapterTwo,startChapterTwo,chapterTwo } from '../neighborhood-preview/chapter-two.mjs';
import { futureStory } from '../neighborhood-preview/story-state.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const url=process.env.TEUM_PREVIEW_URL??new URL('../neighborhood-preview/dist/index.html',import.meta.url).href;
const key='teum.chapter1.v1';
const errors=[];
const baseline=date=>{
  const state=chapterTwoPreview(date);
  return chapterTwo.opening.beats.reduce(next=>advanceChapterTwo(next,'opening'),startChapterTwo(state,futureStory(state).meters));
};

async function open(at,state=baseline(at.slice(0,10))) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  page.setDefaultTimeout(18000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.clock.setFixedTime(new Date(at+'+09:00'));
  await page.addInitScript(([key,raw])=>!localStorage.getItem(key)&&localStorage.setItem(key,raw),[key,writeSave(state)]);
  await page.goto(url);
  await page.locator('#preview[data-renderer=three-webgl]').waitFor();
  return page;
}

try {
  for(const [at,id,badge] of [
    ['2026-12-04T16:01','kus_teaching','올해 끝남'],['2027-01-01T00:00','ieung_pass','폐지됨(시의회 결과 확인 필요)'],
    ['2027-01-07T18:01','national_scholarship','올해 끝남'],['2027-05-26T00:00','labor_contract','최신 상황 확인 필요'],
    ['2027-01-01T12:00','min_wage','게임 날짜 기준 시급 10,700원'],
  ]) {
    const state=baseline(at.slice(0,10));
    state.cards=[...new Set([...state.cards,id])];
    const page=await open(at,state);
    await page.locator('#phone').tap();
    await page.locator('[data-action=phone-tab][data-value=dex]').tap();
    if(id==='min_wage') {
      assert.equal(await page.getByText('3장에서 열림',{exact:true}).count(),Object.keys(lockedSeoulCards).length);
      const locked=page.locator('article.fog').filter({hasText:'3장에서 열림'});
      assert.equal(await locked.locator('button,a').count(),0);
    }
    await page.locator(`[data-action=view-card][data-value=${id}]`).tap();
    await page.getByText(badge,{exact:true}).first().waitFor();
    await page.close();
    console.log(`${at} · ${id} · ${badge}`);
  }
  const wage=[['job','accept'],['rumor'],['contract','ask'],['contract','tell'],['slip','hourly'],['slip','holiday'],['review-slip']]
    .reduce((state,[action,value])=>advanceChapterTwo(state,action,value),baseline('2027-01-01'));
  const page=await open('2027-01-01T12:00',wage);
  await page.locator('.c2-receipt').getByText('10,700원',{exact:true}).waitFor();
  assert.equal(await page.locator('.c2-receipt').getByText('213,760원',{exact:true}).count(),2);
  await page.close();
  assert.deepEqual(errors,[]);
  console.log('390px Chrome: 2027 wage receipt and nine locked catalog entries verified.');
} finally {await browser.close();}
