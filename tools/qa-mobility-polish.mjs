import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readSave, startChapter, writeSave } from '../neighborhood-preview/chapter.mjs';
import { offGuidedRoute } from '../neighborhood-preview/guidance-controls.mjs';
import { osm } from '../neighborhood-preview/osm-navigation.mjs';
import { hireScooter, nearestRentalSite, scooterRacks } from '../neighborhood-preview/mobility.mjs';
import { startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-renderer-backgrounding']});
const host=await serveBuild(process.argv[2]??'dist');
const output=new URL('../reviews/settlement-v2/mobility-polish/',import.meta.url);
const saveKey='teum.chapter1.v1';
const errors=[];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const shot=(page,file)=>page.screenshot({path:fileURLToPath(new URL(file,output)),scale:'css'});
const notice=(page,text)=>page.locator('#street-notice').getByText(text,{exact:true});

function fixture(start) {
  const state=startChapter({date:'2026-11-29',seed:27,profile:{license:'2종 보통'}});
  return {...state,place:'street',position:[start.x,start.z],
    story:{...state.story,charged:true,openingSeen:true,endingBeat:3},
    mobility:{...state.mobility,helmet:true,transit:{skipLongTripPrompt:true}}};
}

async function open(state) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,
    isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(30000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({key,raw})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,raw);
  },{key:saveKey,raw:writeSave(state)});
  await page.goto(host.url);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.locator('#preview[data-renderer=three-webgl]').waitFor();
  return page;
}

try {
  await mkdir(output,{recursive:true});
  const rack=scooterRacks.find(item=>item.id==='station');
  const origin={x:rack.x+5,z:rack.z};
  assert(!nearestRentalSite('scooter',origin).near);
  const rented=hireScooter(fixture(origin),true);
  const scooter=await open(rented);
  await scooter.locator('#preview[data-transport=scooter]').waitFor();
  assert(await scooter.locator('#rental-guide').isHidden());
  await scooter.getByRole('button',{name:'킥보드 내리기 · 즉시 반납'}).tap();
  await scooter.locator('#preview[data-transport=walk]').waitFor();
  await notice(scooter,'킥보드 반납 완료').waitFor();
  assert(await scooter.locator('#street-notice').getByText('추가 요금 없음',{exact:true}).isVisible());
  await shot(scooter,'01-scooter-return-anywhere.png');
  const returned=readSave(await scooter.evaluate(key=>localStorage.getItem(key),saveKey));
  assert.equal(returned.brain.money.balance,rented.brain.money.balance);
  assert.deepEqual(returned.mobility.parked,{});
  assert.equal(returned.mobility.ride,null);
  assert(distance({x:returned.position[0],z:returned.position[1]},origin)<.35);
  await scooter.reload();
  await scooter.locator('#preview[data-transport=walk]').waitFor();
  await scooter.close();

  const lock=await open(startSettlement(fixture(rack)));
  await lock.locator('#preview[data-chapter-one-locked]').waitFor();
  assert(await lock.locator('#actions [data-chapter=rent-scooter]').isHidden());
  assert(await lock.locator('#dismount').isHidden());
  await lock.close();

  const start={x:82.41,z:167.6};
  const route=await open(fixture(start));
  await route.evaluate(start=>window.portraitAudit.guidancePosition(start,'office'),start);
  await route.locator('#follow-route').tap();
  await route.locator('#follow-route[aria-pressed=true]').waitFor();
  await route.waitForFunction(()=>Number(document.querySelector('#preview').dataset.groundArrows)>0);
  const oldTrip=await route.evaluate(()=>window.portraitAudit.guidanceTrip());
  assert(oldTrip?.path.length);
  // Keep the original route while steering south on the grass. Release only
  // after the worker replaces the path, independently of the render timing.
  await route.keyboard.down('ArrowDown');
  try {
    await route.waitForFunction(({old,limit})=>{
      const current=window.portraitAudit.guidanceTrip();
      return current&&Math.hypot(current.start.x-old.x,current.start.z-old.z)>=limit;
    },{old:oldTrip.start,limit:10*osm.scale});
  } finally {
    await route.keyboard.up('ArrowDown');
  }
  const replanned=await route.evaluate(()=>window.portraitAudit.guidanceTrip());
  assert(offGuidedRoute(replanned.start,oldTrip.start,oldTrip.path));
  assert.deepEqual(replanned.target,oldTrip.target);
  assert(replanned.path.length);
  const [x,z]=await route.evaluate(()=>window.portraitAudit.guidanceStatus().position);
  assert(distance(replanned.start,{x,z})<12*osm.scale);
  await notice(route,'현재 위치에서 길을 다시 찾았어요').waitFor();
  await route.waitForFunction(()=>Number(document.querySelector('#preview').dataset.groundArrows)>0);
  await shot(route,'02-guidance-replanned.png');
  await route.evaluate(()=>window.portraitAudit.guideRate(3));
  try {
    await route.waitForFunction(target=>{
      const [x,z]=window.portraitAudit.guidanceStatus().position;
      return Math.hypot(x-target.x,z-target.z)<.7;
    },oldTrip.target,{timeout:85000});
  } catch(error) {
    const status=await route.evaluate(()=>window.portraitAudit.guidanceStatus());
    const trip=await route.evaluate(()=>window.portraitAudit.guidanceTrip());
    throw new Error(JSON.stringify({status,next:trip?.path.slice(0,2),target:oldTrip.target}),{cause:error});
  }
  assert.deepEqual(errors,[]);
  console.log(`390px: immediate free return, reload and chapter lock passed. Replanned ${(distance(oldTrip.start,replanned.start)/osm.scale).toFixed(1)} m from the original start and reached the office.`);
} finally {
  host.close();
  await browser.close();
}