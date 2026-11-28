import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/settlement-v2/rebuttal/',import.meta.url);
const key='teum.chapter1.test.v1';
const state=startSettlement(activateDiary(startChapter({seed:35,date:'2026-11-29',profile:{housing:'월세'}})));
const checkpoint=settlementPatch({...state,story:{...state.story,openingSeen:true,charged:true}},
  {phase:'registry',choice:'go',remaining:5819,late:false});
const timings={};
await mkdir(out,{recursive:true});

async function open(reducedMotion='no-preference') {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    reducedMotion,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key,raw:writeSave(checkpoint)});
  await page.goto(new URL('?test=1',app.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  const tap=(action,value)=>page.locator(`#overlays [data-action="settlement-${action}"]${value===undefined?'':`[data-value="${value}"]`}`).tap();
  const act=(action,value)=>tap('rebuttal-'+action,value);
  const phase=expected=>page.locator(`#preview[data-settlement-phase="${expected}"]`).waitFor();
  const snap=name=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
  const saved=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  const now=()=>page.evaluate(()=>performance.now());
  const chooseCard=id=>page.locator(`.rebut-deck button[data-value="${id}"]`).tap();
  const statement=id=>act('statement',id);
  const reveal=()=>page.waitForFunction(()=>{
    const text=document.querySelector('.rebut-result');
    return text&&getComputedStyle(text).visibility==='visible'&&Number(getComputedStyle(text).opacity)>.97;
  });
  await tap('registry','loan');
  await tap('next');
  await phase('rebut-landlord');
  await page.locator('.rebut-portrait [data-source="character-sheet"]').waitFor();
  return {page,errors,tap,act,phase,snap,saved,now,chooseCard,statement,reveal};
}

async function solve() {
  const {page,errors,tap,act,phase,snap,saved,now,chooseCard,statement,reveal}=await open();
  try {
    const landlord=await now();
    assert.equal(await page.locator('.rebut-statement').count(),3);
    assert.equal(await page.locator('.rebut-slot').count(),2);
    assert(await page.locator('#settlement-clock').isHidden());
    await snap('01-landlord-testimony');
    await statement('s2');
    await page.getByRole('button',{name:'캐묻기',exact:true}).waitFor();
    await page.getByRole('button',{name:'카드 내밀기',exact:true}).waitFor();
    await snap('02-testimony-actions');
    await act('press');
    await act('press-next');
    await act('press-next');
    await page.getByText('단서 획득 · 집주인 대출 계획',{exact:true}).waitFor();
    assert.equal((await saved()).depth.settlement.rebuttal.trust,3);
    await snap('03-loan-clue');
    await act('press-next');
    await statement('s3');
    await act('open-deck');
    assert.equal(await page.locator('.rebut-statement').count(),0);
    assert.equal(await page.locator('.rebut-lower blockquote').count(),1);
    assert.equal(await page.locator('.rebut-slot').count(),2);
    await snap('04-two-card-slots');
    await chooseCard('move_in_report');
    await act('submit');
    await reveal();
    assert.equal(await page.locator('[data-pane=broken]').count(),3);
    await snap('05-cracked-windows');
    await act('next');
    await phase('rebut-agent');
    const agent=await now();
    timings.landlordMs=Math.round(agent-landlord);
    await statement('s3');
    await act('open-deck');
    await chooseCard('fixed_date');
    await act('submit');
    await page.getByText('두 조건을 함께 확인해요',{exact:true}).waitFor();
    assert.equal((await saved()).depth.settlement.rebuttal.trust,3);
    await act('next');
    await act('pair');
    await chooseCard('move_in_report');
    assert.equal(await page.locator('.rebut-slot.filled').count(),2);
    await snap('06-priority-combo');
    await act('submit');
    await reveal();
    await act('next');
    await phase('rebut-pressure');
    const pressure=await now();
    timings.agentP1Ms=Math.round(pressure-agent);
    await statement('s2');
    await act('open-deck');
    await chooseCard('registry_mortgage_line');
    await act('pair');
    await chooseCard('clue_landlord_loan');
    await act('submit');
    await reveal();
    await act('next');
    await phase('clause');
    const clause=await now();
    timings.agentP2Ms=Math.round(clause-pressure);
    timings.agentMs=Math.round(clause-agent);
    await tap('clause','yes');
    while((await saved()).depth.settlement.phase==='clause-response')await tap('next');
    await phase('clause-key');
    await page.getByText('특약으로 막은 하루',{exact:true}).waitFor();
    await snap('08-special-clause');
    await tap('next');
    await phase('sign');
    timings.clauseMs=Math.round((await now())-clause);
    assert.equal((await saved()).depth.settlement.rebuttal.finisher,true);
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
}

async function recover() {
  const {page,errors,tap,act,phase,snap,saved,chooseCard,statement}=await open('reduce');
  try {
    await statement('s1');
    await act('open-deck');
    await chooseCard('move_in_report');
    await act('submit');
    await page.locator('[data-heart=lost]').waitFor();
    assert.equal(await page.locator('.rebut-flying').isVisible(),false);
    await snap('07-trust-heart');
    await act('next');
    await statement('s3');
    await act('open-deck');
    await chooseCard('fixed_date');
    await act('submit');
    assert.equal((await saved()).depth.settlement.rebuttal.trust,1);
    await act('next');
    const selected=await page.locator('.rebut-statement[aria-expanded=true]').getAttribute('data-value');
    assert.equal(selected,'s3');
    await act('open-deck');
    await chooseCard('fixed_date');
    await act('submit');
    assert.equal((await saved()).depth.settlement.rebuttal.trust,0);
    await page.reload();
    await page.locator('#app-loading').waitFor({state:'hidden'});
    await act('next');
    await phase('late');
    await tap('next');
    await phase('office-travel-choice');
    await page.locator('[data-action="settlement-office-travel"][data-value="walk"]').tap();
    await phase('walk-office');
    assert.equal((await saved()).depth.settlement.late,true);
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
}

try {
  await solve();
  await recover();
  console.log(JSON.stringify(timings));
} finally {await browser.close();app.close();}
