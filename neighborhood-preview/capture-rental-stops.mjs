import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readSave, startChapter, writeSave } from './chapter.mjs';
import { hireScooter } from './mobility.mjs';
import { bicycleStations, scooterRacks } from './transit-map.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const url=process.env.TEUM_PREVIEW_URL??new URL('./dist/index.html',import.meta.url).href;
const out=new URL('../reviews/rental-stops/',import.meta.url);
await mkdir(out,{recursive:true});
const errors=[];
const dock=bicycleStations.find(item=>item.id==='7865393960'),rack=scooterRacks.find(item=>item.id==='station');
const tap=(page,name)=>page.locator(`#overlays [data-action="${name}"]`).tap();
const get=page=>page.evaluate(()=>localStorage.getItem('teum.chapter1.v1')).then(readSave);
const world=(page,transport)=>page.locator(`#preview[data-transport=${transport}]`).waitFor();
const shot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),animations:'disabled',scale:'css'});
const dismount=page=>page.locator('#dismount');
const largeReturn=page=>page.locator('#actions [data-chapter=rental-stop]');

function fixture(position) {
  const state=startChapter({date:'2026-11-26',seed:34,profile:{license:'2종 보통'}});
  return {...state,place:'street',position:[position.x,position.z],status:{...state.status,q1:'completed'},
    story:{...state.story,openingSeen:true,charged:true},mobility:{...state.mobility,helmet:true}};
}
async function open(state) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(24000);page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(raw=>{if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',raw);},writeSave(state));
  await page.goto(url);
  await page.locator('#preview[data-renderer=three-webgl]').waitFor();
  return page;
}
async function alongZ(page,key,goal) {
  await page.evaluate(({key,goal})=>new Promise((resolve,reject)=>{
    const el=document.querySelector('#preview'),deadline=performance.now()+15000;
    const send=type=>window.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true}));
    const finish=()=>send('keyup');
    send('keydown');
    const frame=()=>{
      const z=Number(el.dataset.position?.split(',')[1]);
      if(key==='s'?z>=goal:z<=goal){finish();resolve();return;}
      if(performance.now()>deadline){finish();reject(new Error('Could not move to '+goal+' from '+z));return;}
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }),{key,goal});
}

try {
  const bike=await open(fixture(dock));
  await bike.locator('#actions [data-chapter=bike-rental]').tap();
  await tap(bike,'bike-confirm');
  await world(bike,'bike');
  assert(await dismount(bike).isVisible());
  await alongZ(bike,'s',dock.z+2.25);
  await bike.getByText(/가까운 대여소 \d+m/).waitFor();
  assert.equal(await bike.locator('#minimap').getAttribute('data-rental-site'),dock.id);
  const guide=await bike.locator('#rental-guide').boundingBox(),log=await bike.locator('#quest-log').boundingBox();
  assert(guide.y+guide.height<=log.y,'Dock directions must not be covered by the quest button');
  assert((await dismount(bike).boundingBox()).y<(await bike.locator('#phone').boundingBox()).y);
  if(await bike.locator('#preview').getAttribute('data-bike-pushing')==='false')await shot(bike,'01-bicycle-riding');
  else {
    const exact={...await get(bike),position:[dock.x,dock.z+2.48]};
    const scene=await open(exact);
    await scene.locator('#preview[data-transport=bike][data-bike-pushing=false]').waitFor();
    await scene.getByText(/가까운 대여소 \d+m/).waitFor();
    await shot(scene,'01-bicycle-riding');
    await scene.close();
  }
  await dismount(bike).tap();
  await bike.getByRole('heading',{name:'잠깐 세워 둘까요?'}).waitFor();
  await tap(bike,'rental-park');
  await world(bike,'walk');
  const parked=await get(bike);
  assert(parked.mobility.parked.bike);
  assert.equal(parked.mobility.ride,null);
  const resume=bike.getByRole('button',{name:'어울링 다시 타기'});
  await resume.waitFor();
  await shot(bike,'02-bicycle-parked');
  await alongZ(bike,'s',parked.mobility.parked.bike.z+2.6);
  await resume.waitFor({state:'hidden'});
  await bike.reload();await world(bike,'walk');
  assert.deepEqual((await get(bike)).mobility.parked.bike,parked.mobility.parked.bike);
  await alongZ(bike,'w',parked.mobility.parked.bike.z+.55);
  await resume.tap();
  await world(bike,'bike');
  assert.equal((await get(bike)).depth.travelTicks,parked.depth.travelTicks);
  await alongZ(bike,'w',dock.z+.82);
  await largeReturn(bike).tap();
  await bike.getByRole('heading',{name:'여기서 반납할까요?'}).waitFor();
  await shot(bike,'03-bicycle-return');
  await tap(bike,'rental-return');
  await world(bike,'walk');
  const returned=await get(bike);
  assert.deepEqual(returned.mobility.parked,{});
  assert(returned.mobility.transit.bikeUsed);
  await bike.close();
  console.log('Bike rental, guidance, park, reload, resume, and confirmed dock return passed at 390px.');

  const scoot=await open(hireScooter(fixture({x:rack.x+5,z:rack.z}),true));
  await world(scoot,'scooter');
  assert(await dismount(scoot).isVisible());
  assert(await scoot.locator('#rental-guide').isHidden());
  const before=await get(scoot);
  await dismount(scoot).tap();
  await world(scoot,'walk');
  await scoot.locator('#street-notice').getByText('킥보드 반납 완료',{exact:true}).waitFor();
  const walk=await get(scoot);
  assert.equal(walk.brain.money.balance,before.brain.money.balance);
  assert.equal(walk.mobility.ride,null);
  assert.deepEqual(walk.mobility.parked,{});
  await shot(scoot,'04-scooter-return-anywhere');
  await scoot.close();
  const returning=await open(hireScooter(fixture({x:rack.mapX,z:rack.mapZ}),true));
  await world(returning,'scooter');
  await dismount(returning).tap();
  await world(returning,'walk');
  assert.equal((await get(returning)).mobility.ride,null);
  assert.deepEqual(errors,[]);
  console.log('Scooter returns from the same button near or far from a rental point.');
} finally {await browser.close();}
