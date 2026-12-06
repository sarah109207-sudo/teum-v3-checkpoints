import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { startRebuttal } from '../neighborhood-preview/settlement-rebuttal.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { journalLines } from '../neighborhood-preview/story-v31.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/story-v31/',import.meta.url);
const key='teum.chapter1.test.v1';
const errors=[];
const house=byPlace.home;
const base=startSettlement(activateDiary(startChapter({seed:31,date:'2026-12-02',profile:{housing:'월세'}})));
const scenario=settlementPatch({...base,position:[house.doorX,house.doorZ],
  story:{...base.story,openingSeen:true,charged:true}},{phase:'rebut-landlord',choice:'go',late:false,rebuttal:startRebuttal()});

async function open(raw,motion='reduce') {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    serviceWorkers:'block',reducedMotion:motion});
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({key,raw})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,raw);
  },{key,raw});
  await page.goto(host.url+'?test=1');
  await page.locator('#app-loading').waitFor({state:'hidden'});
  return page;
}

const snap=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css',animations:'disabled'});
try {
  await mkdir(out,{recursive:true});
  const page=await open(writeSave(scenario));
  const stage=page.locator('#preview');
  const sheet=page.locator('#overlays');
  const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  const tap=(action,value)=>sheet.locator(`[data-action="${action}"]${value?'[data-value="'+value+'"]':''}`).first().tap();
  const heading=name=>page.getByRole('heading',{name,exact:true});
  const rebut=(key,value)=>tap('settlement-rebuttal-'+key,value);
  const headingAt=async(name,scene)=>{
    await heading(name).waitFor();
    assert.equal(await stage.getAttribute('data-settlement-phase'),scene);
  };

  await headingAt('전입신고 이야기','rebut-landlord');
  await page.locator('[data-rebut-coach-skip]').tap();
  for(let count=0;count<3;count++) {
    await rebut('statement','s1');
    assert.equal(await sheet.getByRole('button',{name:'인정',exact:true}).count(),0);
    await rebut('open-deck');
    await rebut('card','fixed_date');
    await rebut('submit');
    assert.equal((await read()).depth.settlement.rebuttal.trust,2-count);
    await rebut('next');
  }
  await headingAt('원래 미래','original-future');
  await page.reload();
  await headingAt('원래 미래','original-future');
  assert.deepEqual((await read()).failurePolicyCards,['jeonip']);
  assert.equal(await sheet.getByText('실패에서 배움',{exact:true}).count(),1);
  assert.doesNotMatch(await sheet.textContent(),/\bundefined\b/);
  assert(await page.locator('#settlement-clock').isHidden());
  await snap(page,'05-original-future');
  await tap('open-my-cards');
  await sheet.getByText('7개 분야 중 1개',{exact:true}).waitFor();
  assert.equal(await sheet.locator('.policy-fields li').count(),7);
  assert.equal(await sheet.locator('.policy-fields li[data-collected=true]').count(),1);
  await snap(page,'06-my-cards');
  await tap('view-card','jeonip');
  await sheet.getByText('실패에서 배움',{exact:true}).waitFor();
  assert(await sheet.locator('.official-sources a').count());
  await tap('close');await tap('close');
  await headingAt('원래 미래','original-future');
  await tap('settlement-next');
  assert.equal(await stage.getAttribute('data-settlement-phase'),'late');
  await tap('settlement-next');
  await heading('행정복지센터에 갈까?').waitFor();
  await page.close();

  const ending=await open(writeSave(settlementPatch(scenario,{phase:'receipt',late:false,rebuttal:undefined})));
  await ending.getByRole('button',{name:'바뀐 일기 보기',exact:true}).tap();
  await ending.getByText(journalLines[1],{exact:true}).waitFor();
  await ending.getByText('자취하면 청년월세도 있대!',{exact:true}).waitFor();
  await ending.locator('#future-phone-notice').waitFor({state:'hidden'});
  await snap(ending,'07-youth-rent');
  await ending.getByRole('button',{name:'청년월세 카드 보기',exact:true}).tap();
  await ending.getByRole('heading',{name:'청년월세 지원 (국토교통부)',exact:true}).waitFor();
  assert.equal(await ending.locator('#overlays .verdict').count(),0);
  await ending.close();

  const raw=JSON.parse(writeSave(scenario));
  delete raw.depth.settlement.contractOwner;
  const prior=await open(JSON.stringify(raw));
  await prior.getByText('게임이 업데이트됐어요',{exact:true}).waitFor();
  await prior.locator('[data-action=save-reset-confirm]').tap();
  await prior.locator('#identity').waitFor();
  await prior.close();
  assert.deepEqual(errors,[]);
  console.log('390px Chrome: heart losses, original future, reload, failure card, 7 fields, recovery, rent reveal, and previous-save notice passed.');
} finally {
  await browser.close();
  host.close();
}
