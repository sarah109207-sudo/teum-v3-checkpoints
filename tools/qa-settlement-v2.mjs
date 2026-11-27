import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { firstMessage } from '../neighborhood-preview/settlement-data.mjs';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { doorApproach } from '../neighborhood-preview/guidance-controls.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/settlement-v2/',import.meta.url);
const homeOptions={rent:'월세',dorm:'기숙사',commute:'본가·통학'};
const routes=process.argv.slice(3).length?process.argv.slice(3):Object.keys(homeOptions);
const saveKey='teum.chapter1.test.v1';
await mkdir(out,{recursive:true});

async function reviewRevisedFrames() {
  const base=startSettlement(activateDiary(startChapter({seed:35,date:'2026-11-27',profile:{housing:'월세'}})));
  const frames=[
    {phase:'mentor',site:'cornerShop',place:'street',file:'04-mentor',heading:'꿀팁 형'},
    {phase:'registry-result',site:'home',place:'home',file:'05-registry-loan',heading:'등기사항전부증명서'},
    {phase:'rebut1-key',site:'home',place:'home',file:'06-rebuttal',heading:'반박 성공'},
    {phase:'done',site:'office',place:'street',file:'10-free-board',heading:'자유 퀘스트 게시판'},
  ];
  for(const frame of frames) {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const {x,z}=doorApproach(byPlace[frame.site]);
    const state=settlementPatch({...base,place:frame.place,position:[x,z],story:{...base.story,openingSeen:true,charged:true}},
      {phase:frame.phase,choice:'go',remaining:5819,late:frame.phase==='mentor'?null:false});
    await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:saveKey,raw:writeSave(state)});
    await page.goto(new URL('?test=1',app.url).href);
    await page.locator('#app-loading').waitFor({state:'hidden'});
    if(frame.phase==='done')await page.locator('#quest-log').tap();
    await page.getByRole('heading',{name:frame.heading,exact:true}).waitFor();
    if(['mentor','registry-result'].includes(frame.phase))await page.locator('#overlays .dialogue-portrait[data-source="character-sheet"]').waitFor();
    if(frame.phase==='registry-result')assert(await page.locator('.settlement-registry .settlement-mark').isVisible());
    await page.screenshot({path:fileURLToPath(new URL(frame.file+'.png',out)),scale:'css'});
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('390px Chrome verified updated mentor placement, marked registry, rebuttal and quest board.');
}

async function play(route) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const issues=[],walks=[],late=process.env.TEUM_SETTLEMENT_LATE==='1',capture=route==='rent'&&!late;
  page.setDefaultTimeout(22000);
  let fail;
  const runtimeError=new Promise((_,reject)=>{fail=reject;});
  runtimeError.catch(()=>{});
  page.on('pageerror',error=>{issues.push(error.message);fail(error);});
  page.on('console',message=>{
    if(message.type()==='error'&&message.text().includes('Missing character-sheet figure'))issues.push(message.text());
  });
  if(late)await page.addInitScript(key=>{
    const raw=sessionStorage.getItem(key+'-late');
    if(raw){localStorage.setItem(key,raw);sessionStorage.removeItem(key+'-late');}
  },saveKey);
  const snap=async(name,force=false)=>{if(capture||force)await page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});};
  const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
  const stage=phase=>page.waitForFunction(phase=>document.querySelector('#preview').dataset.settlementPhase===phase,phase);
  const current=()=>page.locator('#preview').getAttribute('data-settlement-phase');
  const heading=text=>page.getByRole('heading',{name:text,exact:true});
  const now=()=>page.evaluate(()=>performance.now());
  const press=(id,value)=>page.locator(`#overlays [data-action="settlement-${id}"]${value===undefined?'':`[data-value="${value}"]`}`).first().tap();
  const arrive=page.locator('#actions [data-chapter="settlement-arrive"]');
  let mark='identity';
  async function dialogue(next) {
    for(let i=0;i<26&&await current()!==next;i++)await press('next');
    await stage(next);
  }
  async function walk(phase,next) {
    mark=phase;
    await stage(phase);
    const time=await now();
    const leave=page.locator('#actions [data-chapter="settlement-leave"]');
    if(await leave.isVisible())await leave.tap();
    if(!await arrive.isVisible()) {
      await page.locator('#follow-route').tap();
      await Promise.race([arrive.waitFor({timeout:115000}),runtimeError]);
    }
    walks.push([phase,Number((((await now())-time)/1000).toFixed(2))]);
    await arrive.tap();await stage(next);
    if(phase==='walk-mentor'&&capture) {
      await page.locator('#overlays .dialogue-portrait[data-source="character-sheet"]').waitFor();
      await snap('04-mentor');
    }
  }
  try {
    await page.goto(new URL('?test=1',app.url).href);
    await page.locator('#app-loading').waitFor({state:'hidden'});
    if(process.env.TEUM_SETTLEMENT_FAST==='1')await page.evaluate(()=>window.portraitAudit.guideRate(3));
    await page.locator('#identity select[name=housing]').selectOption(homeOptions[route]);
    const started=await now();
    await page.locator('#identity button[type=submit]').tap();
    await stage('lock');await snap('01-lock');
    assert.equal(await page.getByText('출금 완료 · 잔액 4,210원',{exact:true}).count(),1);
    await press('next');await stage('diary');await snap('02-diary-timer');
    assert.equal(await page.locator('.settlement-deadline [data-settlement-clock]').textContent(),'2:00:00');
    await press('next');await stage('message');
    for(const line of firstMessage(route))assert(await page.getByText(line,{exact:true}).isVisible());
    await snap('03-yuri-reply');
    await press('reply',route==='dorm'?'stop':'go');
    const choiceTime=((await now())-started)/1000;
    await dialogue('walk-yuri');
    if(route==='dorm')assert.equal(await page.locator('#preview').getAttribute('data-room'),'true');
    const checkpoint=await state();
    assert.equal(checkpoint.housingStory.origin,route);
    assert.equal(checkpoint.place,route==='dorm'?'kusDorm':'street');
    await walk('walk-yuri','yuri');await dialogue('walk-mentor');
    await walk('walk-mentor','mentor');await dialogue('walk-contract');
    if(late) {
      await page.evaluate(key=>{
        const saved=JSON.parse(localStorage.getItem(key));
        saved.depth.settlement.remaining=0;
        sessionStorage.setItem(key+'-late',JSON.stringify(saved));
      },saveKey);
      await page.reload();await page.locator('#app-loading').waitFor({state:'hidden'});
      if(process.env.TEUM_SETTLEMENT_FAST==='1')await page.evaluate(()=>window.portraitAudit.guideRate(3));
    }
    await walk('walk-contract',late?'late':'registry-intro');
    if(late)await dialogue('rebut1-pick');
    else {
      await dialogue('registry');
      if(capture){await press('registry','owner');await stage('registry');}
      await press('registry','loan');await stage('registry-result');await snap('05-registry-loan');await dialogue('rebut1-pick');
    }
    if(capture) {
      await press('pick','fixed_date');await stage('rebut1-wrong');await dialogue('rebut1-pick');
    }
    await press('pick','jeonip');await dialogue('rebut1-key');
    assert(await page.locator('.settlement-source time').isVisible());
    await snap('06-rebuttal');await press('next');
    if(late)await walk('walk-office','office');
    await dialogue('rebut2-pick');await press('pick','fixed_date');await dialogue('rebut2-key');await press('next');
    if(!late){await dialogue('walk-office');await walk('walk-office','office');await dialogue('receipt');}
    await heading(late?'[부분 성공] 필요한 서류를 챙김':'[방어 성공] 유리 보증금 지킴').waitFor();
    assert.equal(await page.getByText(/전월세 신고/).count(),0);
    await snap('07-defence');
    await press('next');await stage('ending');
    await heading('다시 쓰이는 일기').waitFor({state:'hidden',timeout:1200}).catch(()=>{});
    if(!await heading('다시 쓰이는 일기').isVisible())await press('next');
    await heading('다시 쓰이는 일기').waitFor();
    if(capture)await page.waitForTimeout(1300);
    await snap('08-rewrite');
    const sequence=['바뀐 이름','새 졸업사진','새 메시지','입금 예정일','지금 받은 메시지','일기 마지막 장','2장 · 종강','동네가 열렸어요'];
    for(const name of sequence) {
      if(!await heading(name).isVisible())await press('next');
      await heading(name).waitFor();
      if(name==='새 메시지')await snap('09-graduation-unknown');
    }
    await press('next');await stage('done');
    const finished=await state();
    assert.equal(finished.depth.diary.rows.d1_yuri_deposit.result,late?'partial':'after');
    assert.equal(finished.depth.settlement.late,late);
    assert(finished.cards.includes('jeonip')&&finished.cards.includes('fixed_date'));
    assert.equal(finished.depth.diary.rows.d2_loan,undefined);
    const duration=((await now())-started)/1000;
    await page.locator('#quest-log').tap();
    await heading('자유 퀘스트 게시판').waitFor();
    assert.equal(await page.locator('[data-action=settlement-accept-free]').count(),4);
    if(capture)await page.locator('#street-notice').waitFor({state:'hidden'});
    await snap('10-free-board');
    if(capture) {
      await press('accept-free','d2_loan');
      assert.equal((await state()).depth.settlement.free,'d2_loan');
      await page.reload();await page.locator('#app-loading').waitFor({state:'hidden'});
      await page.locator('#quest-log').tap();await heading('자유 퀘스트 게시판').waitFor();
      assert.equal(await page.locator('[data-action=settlement-accept-free]').count(),0);
      assert.equal(await page.locator('[data-action=settlement-resume-free]').count(),1);
      await press('start-two');await page.locator('#overlays[data-kind=c2-opening]').waitFor();
    }
    assert.deepEqual(issues,[]);
    return {route,ending:late?'partial':'after',firstChoice:Number(choiceTime.toFixed(2)),total:Number(duration.toFixed(2)),walks};
  } catch(error) {
    console.error({route,mark,phase:await current(),position:(await state())?.position,walks,issues});
    await snap('diagnostic-'+route,true);
    throw error;
  } finally {await page.close();}
}

try {
  if(process.env.TEUM_SETTLEMENT_REVIEW==='1')await reviewRevisedFrames();
  else for(const route of routes)console.log(JSON.stringify(await play(route)));
} finally { await browser.close();app.close(); }
