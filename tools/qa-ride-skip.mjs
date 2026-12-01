import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { boardBus,busFare,busStops } from '../neighborhood-preview/mobility.mjs';
import { readSave,startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { startChapterTwo } from '../neighborhood-preview/chapter-two.mjs';
import { tickets } from '../neighborhood-preview/chapter-three.mjs';
import { advanceThirdV2,startThirdV2 } from '../neighborhood-preview/chapter-three-v2.mjs';
import { busWaitMinutes } from '../neighborhood-preview/transit-map.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/ride-skip/',import.meta.url);
const saveKey='teum.chapter1.test.v1',settingKey='teum.ride-skip.v1';
const start=busStops.find(stop=>stop.id==='campus'),end=busStops.find(stop=>stop.id==='station');
const state=startChapter({seed:53,date:'2026-11-27',profile:{housing:'월세'}});
const street={...state,story:{...state.story,openingSeen:true,charged:true,endingBeat:3},place:'street',position:[start.x,start.z]};
const base={money:1,home:1,school:1,people:1};
const second=startChapterTwo({...street,story:{...street.story,chapter2:true}},base);
const solved={...second,chapterTwo:{...second.chapterTwo,phase:'complete',ending:4,chapter3:true}};
let travel=startThirdV2(solved,base);
travel=advanceThirdV2(advanceThirdV2(advanceThirdV2(travel,'next'),'next'),'choose','wait');
const errors=[],measurements={};
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,serviceWorkers:'block'});
page.setDefaultTimeout(27000);
page.on('pageerror',error=>errors.push(error.message));
const open=kind=>page.locator(`#overlays[data-kind="${kind}"]`);
const action=(name,value)=>page.locator(`#overlays [data-action="${name}"]${value===undefined?'':`[data-value="${value}"]`}`).first();
const tap=(name,value)=>action(name,value).tap();
const heading=name=>page.getByRole('heading',{name,exact:true});
const stored=async()=>readSave(await page.evaluate(key=>localStorage.getItem(key),saveKey));
const snap=file=>page.screenshot({path:fileURLToPath(new URL(file,out)),scale:'css',animations:'disabled'});

await mkdir(out,{recursive:true});
await page.addInitScript(({saveKey,raw})=>{
  const pending=sessionStorage.getItem(saveKey);
  if(pending||!localStorage.getItem(saveKey))localStorage.setItem(saveKey,pending??raw);
  sessionStorage.removeItem(saveKey);
  window.rideAudit=[];
  document.addEventListener('click',event=>{
    if(event.target.closest('[data-action$="ride-skip"],[data-action="bus-window-skip"]'))window.rideAudit.push(['skip',performance.now()]);
  },true);
  document.addEventListener('DOMContentLoaded',()=>{
    const overlay=document.querySelector('#overlays');
    let last;
    new MutationObserver(()=>{
      const key=overlay.dataset.kind;
      const view=key==='c3-transition'?overlay.querySelector('h2')?.textContent:key;
      if(last!==view)window.rideAudit.push([last=view,performance.now()]);
    }).observe(overlay,{childList:true,subtree:true,attributes:true,attributeFilter:['data-kind']});
  });
},{saveKey,raw:writeSave(street)});
await page.goto(new URL('?test=1',app.url).href);
async function ready() {
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.locator('#map-intro').waitFor({state:'hidden'});
}
async function reset(state) {
  assert(readSave(writeSave(state)),'The saved test fixture must load before the browser reload');
  await page.evaluate(({saveKey,raw})=>sessionStorage.setItem(saveKey,raw),{saveKey,raw:writeSave(state)});
  await page.reload();await ready();
}
async function board() {
  await page.keyboard.press('Enter');
  await open('bus-stop').waitFor();
  await tap('board-bus','station');
  await open('bus-window').waitFor();
}
const elapsed=(from,to)=>page.evaluate(([from,to])=>{
  const start=window.rideAudit.find(([key])=>key===from)?.[1];
  const end=window.rideAudit.find(([key,time])=>key===to&&time>start)?.[1];
  return Number(((end-start)/1000).toFixed(2));
},[from,to]);
function balance(state){return state.brain.money.balance;}
function assertLocal(next) {
  assert.equal(next.mobility.ride,null);
  assert.equal(next.mobility.transit.busUsed,true);
  assert.equal(balance(next),balance(street)-busFare);
  assert.equal(next.depth.travelTicks,street.depth.travelTicks+1);
  assert.equal(next.mobility.hours,street.mobility.hours+busWaitMinutes/60);
  assert(Math.hypot(next.position[0]-end.x,next.position[1]-end.z)<1.5);
}
async function localArrival() {
  await open('bus-window').waitFor({state:'hidden'});
  await page.getByText('버스에서 내렸어요 · 조치원역',{exact:true}).waitFor();
  const state=await stored();assertLocal(state);return state;
}

async function intercity(id,{skip=false,capture=false,auto=false}={}) {
  await reset(travel);
  await tap('c3-ticket',id);
  if(id==='ktx') {
    await heading('오송역까지 시내버스').waitFor();
    if(skip)await tap('c3-ride-skip');
    if(auto||skip)await action('c3-ride-skip').filter({hasText:'환승 장면 뒤 건너뛰기'}).waitFor();
  }
  const trip=tickets[id];
  await heading(trip.name+' 창가').waitFor();
  if(skip&&id!=='ktx')await tap('c3-ride-skip');
  if(capture) {
    await open('c3-transition').getByText('도착까지 약 11초',{exact:true}).waitFor();
    await snap('03-express-onboard.png');
  }
  await heading(trip.arrival).waitFor();
  const duration=await elapsed(id==='ktx'?'오송역까지 시내버스':skip?'skip':trip.name+' 창가',trip.arrival);
  const saved=await stored();
  assert.equal(saved.chapterThree.phase,'arrival');
  assert.equal(balance(saved),balance(travel));
  assert.equal(saved.depth.time,travel.depth.time);
  assert.equal(saved.mobility.hours,travel.mobility.hours);
  if(capture)await snap('04-express-arrival.png');
  return duration;
}

try {
  await ready();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),settingKey),null);
  await board();
  await open('bus-window').getByText('남은 정거장 2개',{exact:true}).waitFor();
  await snap('01-local-onboard.png');
  await tap('bus-window-skip');
  const skipped=await localArrival();measurements.localSkip=await elapsed('skip','');
  await snap('02-local-arrival.png');

  await reset(street);await board();
  const normal=await localArrival();
  measurements.localDefault=await elapsed('bus-window','');
  assert.equal(normal.mobility.hours,skipped.mobility.hours);
  assert.equal(normal.depth.travelTicks,skipped.depth.travelTicks);
  assert.equal(balance(normal),balance(skipped));

  await reset({...street,mobility:{...street.mobility,transit:{busUsed:true}}});
  await page.locator('#map-button').tap();
  await tap('transport-map');
  await open('transport-map').locator('details summary').first().tap();
  await tap('transport-pick','bus:station');
  await tap('transport-quick','bus');
  await open('bus-window').waitFor();
  await tap('bus-window-skip');
  await localArrival();

  measurements.trainDefault=await intercity('itx');
  measurements.expressDefault=await intercity('bus',{capture:true});
  measurements.expressSkip=await intercity('bus',{skip:true});
  measurements.ktxDefault=await intercity('ktx');

  // The subway skip must retain Minji's mandatory first dialogue.
  await tap('c3-travel-next');
  await heading('신림역에서 내리기').waitFor();
  await tap('c3-ride-skip');
  await heading('민지').waitFor();
  assert.equal((await stored()).chapterThree.scene,'house/minji_intro');
  await reset(street);
  await page.locator('#phone').tap();
  await tap('player-settings');
  const setting=action('ride-skip-setting');
  assert.equal(await setting.getAttribute('aria-pressed'),'false');
  await setting.tap();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),settingKey),'1');

  measurements.ktxAuto=await intercity('ktx',{auto:true});
  assert(measurements.ktxAuto>=3&&measurements.ktxAuto<measurements.ktxDefault);
  await reset(street);await board();
  await action('bus-window-skip').filter({hasText:'곧 도착해요'}).waitFor();
  await localArrival();

  // A saved paid ride resumes without a second fare. Its scripted story beat still opens.
  const commute={...second,chapterTwo:{...second.chapterTwo,phase:'commute',method:'bus',purpose:'work'}};
  await reset(boardBus(commute,'campus','station'));
  await open('bus-window').waitFor();
  await open('c2-accident').waitFor();
  const story=await stored();
  assert.equal(story.chapterTwo.accident.method,'bus');
  assert.equal(story.mobility.ride,null);
  assert.equal(story.depth.travelTicks,commute.depth.travelTicks+1);
  assert.equal(story.mobility.accidentHistory.filter(event=>event.kind==='chapter2:bus').length,1);
  assert(measurements.localDefault>7&&measurements.localDefault<=10);
  assert(measurements.localSkip>=1&&measurements.localSkip<4);
  assert(measurements.trainDefault>9&&measurements.trainDefault<=15);
  assert(measurements.expressDefault>9&&measurements.expressDefault<=15);
  assert(measurements.ktxDefault>12&&measurements.ktxDefault<=15);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify(measurements));
} catch(error) {
  console.error({measurements,errors,panel:await page.locator('#overlays').getAttribute('data-kind')});
  throw error;
} finally {
  await browser.close();app.close();
}
