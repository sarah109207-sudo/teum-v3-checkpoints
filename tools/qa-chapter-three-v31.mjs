import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {startChapter,writeSave} from '../neighborhood-preview/chapter.mjs';
import {startSettlement} from '../neighborhood-preview/settlement-state.mjs';
import {wallStory} from '../neighborhood-preview/wall-state.mjs';
import {aidBeforeHandoff} from './wall-test-fixture.mjs';
import {serveBuild} from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--enable-webgl','--ignore-gpu-blocklist']});
const out=new URL(`../reviews/${process.env.TEUM_WALL_REVIEW??'story-v31-ch3'}/`,import.meta.url);
const errors=[];
const key='teum.chapter1.test.v1';
const launch=async state=>{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(20000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(([key,raw])=>!localStorage.getItem(key)&&localStorage.setItem(key,raw),[key,writeSave(state)]);
  await page.goto(new URL('?test=1',host.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  return page;
};
const read=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const shot=async(page,name)=>{
  await page.locator('#overlays .panel').evaluate(panel=>{panel.scrollTop=0;});
  await page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
};
const tap=(page,action,value)=>page.locator(`#overlays [data-action="${action}"]${value!=null?'[data-value="'+value+'"]':''}`).first().tap();
const panelName=(page,name)=>page.locator('#overlays').getByRole('heading',{name,exact:true}).waitFor();
const next=page=>tap(page,'wall-next');

async function play(second,ending) {
  const page=await launch(aidBeforeHandoff(second));
  const start=Date.now(),capture=ending==='recorded';
  try {
    await panelName(page,'미래 일기');
    const trust=(await read(page)).chapterTwo.rebuttal.trust;
    await tap(page,'aid-next','wall');
    await panelName(page,'허점 찾기');
    await tap(page,'wall-choose-card');
    await tap(page,'wall-bounce','v31_scholarship');
    await panelName(page,'현실의 벽');
    await page.getByText('이건 법 위반이 아니에요',{exact:true}).waitFor();
    if(capture)await shot(page,'01-job-wall');
    assert.equal((await read(page)).chapterTwo.rebuttal.trust,trust);
    await next(page);await page.getByText('부적합',{exact:true}).waitFor();await next(page);
    await page.getByText('1인 월 약 128만 원',{exact:true}).waitFor();
    if(capture)await shot(page,'02-rent-calculation');
    await tap(page,'wall-bounce','youth-rent');await panelName(page,'현실의 벽');await next(page);
    await panelName(page,'양쪽 이유 듣기');
    for(const {line} of wallStory.reasons)await page.getByText(line,{exact:true}).waitFor();
    if(capture)await shot(page,'03-both-sides');
    await next(page);await panelName(page,'그래도 할 수 있는 것');
    if(capture) {
      await shot(page,'04-available-actions');
      await tap(page,'wall-appeal');await page.locator('[data-wall-appeal]').waitFor();
      await shot(page,'04b-appeal-calendar');await tap(page,'close');
      await page.reload();await panelName(page,'그래도 할 수 있는 것');
      assert.equal((await read(page)).chapterThree.appeal,true);
    }
    await next(page);
    await page.getByText(wallStory.portal.text,{exact:true}).waitFor();
    if(capture){
      await tap(page,'wall-write');await panelName(page,'벽에 한 줄 남기기');
      await shot(page,'05-wall-note');
      await page.locator('#wall-note').fill('서류에 안 나오는 사정도 들어줘요 010-1234-5678');
      await page.getByRole('button',{name:'이 한 줄 남기기'}).tap();
      await panelName(page,'벽에 남긴 한 줄');
      assert.equal((await read(page)).chapterThree.note,'서류에 안 나오는 사정도 들어줘요');
      await shot(page,'05b-wall-posted');
      await next(page);
    }else await tap(page,'wall-close-portal');
    await panelName(page,wallStory.endings[ending].title);
    assert.equal(await page.locator('[data-wall-ending]').getAttribute('data-wall-ending'),ending);
    assert.equal(await page.locator('.wall-photo').getAttribute('data-episode-photo'),'1');
    await shot(page,'06-ending-'+ending);
    if(capture) {
      await tap(page,'future-tab','home');await tap(page,'episode-open','participation');
      await panelName(page,'내가 남긴 한 줄');
      assert.deepEqual(await page.locator('.episode-notes li').allTextContents(),['서류에 안 나오는 사정도 들어줘요']);
      await shot(page,'08-participation');
      await tap(page,'future-tab','home');await page.getByRole('button',{name:'닫기',exact:true}).tap();
      await panelName(page,wallStory.endings[ending].title);
    }
    await next(page);await panelName(page,'이번 학기에 배운 세 가지');
    await next(page);await panelName(page,'내 카드');
    await page.getByText(/7개 분야 중/).waitFor();
    await next(page);await panelName(page,'현실의 너에게 지금 열린 것');
    await page.locator('#real-open-options select[name=income]').selectOption({index:1});
    await next(page);await panelName(page,'의견 내러 가기');
    for(const [,url] of wallStory.participation)assert.equal(await page.locator(`.wall-story a[href="${url}"]`).count(),1);
    await next(page);await panelName(page,'만든 사람들 이야기');
    if(capture)await shot(page,'07-makers');
    const replay=page.locator('.wall-replay');
    await replay.locator('summary').tap();
    assert.equal(await replay.getByText(/진엔딩 힌트/).count(),ending==='kept'?1:0);
    if(ending==='kept'){
      await tap(page,'wall-replay','portal');
      await panelName(page,'다시 돌아온 알림');
      assert.deepEqual((await read(page)).wallEndings,['kept']);
    }
    assert.deepEqual(errors,[]);
    return Math.round((Date.now()-start)/1000);
  } finally {await page.close();}
}

try {
  await mkdir(out,{recursive:true});
  const opening=await launch(startSettlement(startChapter({date:'2026-12-02',seed:17})));
  await opening.getByText(wallStory.portal.text,{exact:true}).waitFor();
  await opening.getByRole('button',{name:'알림 지우기'}).tap();
  await opening.getByRole('button',{name:'일기 열기'}).waitFor();
  await opening.close();
  const deferred=await launch(aidBeforeHandoff('apply'));
  const balance=JSON.parse((await read(deferred)).brain).money.balance;
  await tap(deferred,'aid-next','later');
  await deferred.locator('.episode-entry-notice').getByText(/게임 교통비/).waitFor();
  assert(JSON.parse((await read(deferred)).brain).money.balance<balance);
  await tap(deferred,'wall-choose-card');
  assert.equal(await deferred.locator('[data-action=wall-bounce][data-value=v31_student_loan]').count(),0);
  await deferred.close();
  console.log(JSON.stringify({viewport:'390 × 844',lost:await play('follow','lost'),
    kept:await play('apply','kept'),recorded:await play('apply','recorded'),pageErrors:errors}));
} finally {await browser.close();await host.close();}
