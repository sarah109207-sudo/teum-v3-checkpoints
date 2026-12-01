import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { mentorMeet,settlementStarts,yuriMeet } from '../neighborhood-preview/settlement-route.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/settlement-v2/gameplay-ux/',import.meta.url);
const key='teum.chapter1.test.v1';
await mkdir(out,{recursive:true});

function checkpoint(housing,phase,location,point) {
  const state=startSettlement(activateDiary(startChapter({seed:35,date:'2026-12-01',profile:{housing}})));
  return settlementPatch({...state,story:{...state.story,openingSeen:true,charged:true},
    place:location,position:[point.x,point.z]}, {phase,choice:'go',mentorSeen:phase==='walk-yuri'});
}

async function open(state) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},
    {key,raw:writeSave(state)});
  await page.goto(new URL('?test=1',host.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.locator('#go-direct').waitFor();
  return {page,errors};
}
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);

try {
  const {page,errors}=await open(checkpoint('월세','walk-yuri','street',{x:yuriMeet.x+1.2,z:yuriMeet.z+2.9}));
  const go=page.getByRole('button',{name:'목적지로 바로 이동',exact:true});
  const mark=page.locator('#settlement-pin');
  await mark.waitFor();
  assert.match(await mark.getAttribute('aria-label'),/유리/);
  assert.deepEqual(await page.evaluate(()=>{
    const a=document.querySelector('#settlement-pin').getBoundingClientRect(),b=document.querySelector('#go-direct').getBoundingClientRect();
    return [a.bottom<b.top,b.height>=44,b.left>=0&&b.right<=innerWidth];
  }),[true,true,true]);
  await page.screenshot({path:fileURLToPath(new URL('03-direct-and-marker.png',out)),scale:'css'});
  const before=await saved(page);
  await go.tap();
  await go.waitFor({state:'hidden'});
  const after=await saved(page);
  assert.deepEqual(after.brain.money,before.brain.money);
  assert.equal(after.depth.time,before.depth.time);
  assert.equal(after.depth.settlement.phase,'walk-yuri');
  assert(Math.hypot(after.position[0]-yuriMeet.x,after.position[1]-yuriMeet.z)<.55);
  await page.getByRole('button',{name:'유리에게 말 걸기',exact:true}).tap();
  await page.locator('#preview[data-settlement-phase=yuri]').waitFor();
  assert.deepEqual(errors,[]);
  await page.close();
  const dorm=await open(checkpoint('기숙사','walk-mentor','kusDorm',settlementStarts.dorm));
  await dorm.page.getByRole('button',{name:'목적지로 바로 이동',exact:true}).tap();
  await dorm.page.locator('#preview[data-settlement-phase=mentor]').waitFor();
  const reached=await saved(dorm.page);
  assert.equal(reached.place,'street');
  assert(Math.hypot(reached.position[0]-mentorMeet.x,reached.position[1]-mentorMeet.z)<1.6);
  assert.deepEqual(dorm.errors,[]);
  console.log('390px destination action and marker, exact story arrival, and dorm exit passed.');
} finally {await browser.close();host.close();}
