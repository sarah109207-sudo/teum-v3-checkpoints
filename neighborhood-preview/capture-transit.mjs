import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readSave, startChapter, writeSave } from './chapter.mjs';
import { futureStory } from './story-state.mjs';
import { bicycleStations, busFare, busStops } from './transit-map.mjs';
import { beginBike } from './transit-state.mjs';
import { osm } from './osm-navigation.mjs';
import { streetAt } from './street-access.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const url=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const out=new URL('../reviews/transport/',import.meta.url);
const errors=[];
const button=(page,action,value)=>page.locator(`[data-action="${action}"]${value===undefined?'':`[data-value="${value}"]`}`);
const click=(page,action,value)=>action==='close'?page.locator('#overlays .close').tap():button(page,action,value).tap();
const stage=(page,kind)=>page.locator(`#overlays[data-kind="${kind}"]`).waitFor();
const marker=(page,kind,value)=>page.locator(`#actions [data-chapter="${kind}"][data-value="${value}"]`);
const shot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),animations:'disabled',scale:'css'});
const saved=async page=>readSave(await page.evaluate(()=>localStorage.getItem('teum.chapter1.v1')));

async function open(state,{x,z}) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(18000);
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  page.on('console',message=>{if(message.type()==='error'&&message.text().includes('THREE.WebGLProgram'))errors.push(message.text());});
  await page.addInitScript(raw=>{
    if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',raw);
  },writeSave({...state,place:'street',position:[x,z]}));
  await page.goto(url);
  await page.locator('#preview[data-renderer="three-webgl"]').waitFor();
  return page;
}

const initial=startChapter({profile:{region:'세종',department:'business'},seed:17,date:'2026-11-26'});
initial.story={...initial.story,openingSeen:true,charged:true};
initial.status={...initial.status,q1:'completed'};
const dock=bicycleStations.find(site=>site.osmId==='7865393960');
const home=busStops.find(stop=>stop.id==='home');
await mkdir(out,{recursive:true});
try {
  const bike=await open(initial,dock);
  await bike.locator('#map-button').tap();
  await stage(bike,'map');
  for(const layer of ['bus','bike','scooter'])assert(await bike.locator(`.transport-pin[data-layer="${layer}"]`).count());
  await shot(bike,'01-transport-map');
  const total=await bike.locator('.transport-pin').count();
  await click(bike,'transport-filter','bike');
  assert.equal(await bike.locator('.transport-pin[data-layer="bike"]').count(),0);
  assert((await bike.locator('.transport-pin').count())<total);
  await click(bike,'transport-filter','bike');
  assert.equal(await button(bike,'transport-filter','bike').getAttribute('aria-pressed'),'true');
  await click(bike,'transport-pick','bus:station');
  assert.equal(await bike.getByText('첫 이용은 직접 타야 해요.').count(),2);
  await click(bike,'close');
  await click(bike,'close');
  await bike.locator('#run').tap();
  await bike.locator('#preview[data-running="true"]').waitFor();
  await bike.locator('#run').tap();
  await marker(bike,'bike-rental',dock.id).tap();
  await stage(bike,'bike-rental');
  await shot(bike,'02-bike-qr');
  await click(bike,'bike-confirm',dock.id);
  await bike.locator('#preview[data-transport="bike"]').waitFor();
  assert.equal((await saved(bike)).brain.money.balance,initial.brain.money.balance);
  await bike.keyboard.down('s');
  await bike.waitForFunction(origin=>{
    const [x,z]=document.querySelector('#preview').dataset.position.split(',').map(Number);
    return Math.hypot(x-origin.x,z-origin.z)>.72;
  },{x:dock.x,z:dock.z});
  await bike.keyboard.up('s');
  const returnBikeButton=marker(bike,'rental-stop').and(bike.getByRole('button',{name:'반납하기',exact:true}));
  if(!await returnBikeButton.isVisible()) {
    await bike.locator('#map-button').tap();
    await click(bike,'transport-map');
    await bike.getByText('어울링 목록',{exact:true}).tap();
    await click(bike,'transport-pick','bike:'+dock.id);
    await click(bike,'guide','bike:'+dock.id);
    await click(bike,'walk-guidance');
  }
  await returnBikeButton.tap();
  await click(bike,'rental-return');
  const usedBike=await saved(bike);
  assert.equal(usedBike.mobility.transit.bikeUsed,true);
  assert.equal(usedBike.depth.travelTicks,2);
  await bike.close();
  console.log('Map layers, first-use lock, run toggle, QR rental and return checked.');

  const zebra=osm.crosswalks.flat().find(([x,z])=>streetAt(x,z).type==='crossing');
  const crossing=await open(beginBike(initial,dock.id),{x:zebra[0],z:zebra[1]});
  await crossing.locator('#preview[data-transport="bike"][data-bike-pushing="true"]').waitFor();
  assert(await crossing.getByText('어울링 · 내려서 끌기').isVisible());
  await crossing.close();

  const bus=await open(usedBike,home);
  await marker(bus,'bus-stop','home').tap();
  await click(bus,'board-bus','campus');
  await stage(bus,'bus-wait');
  assert.equal((await saved(bus)).brain.money.balance,initial.brain.money.balance);
  await stage(bus,'bus-window');
  await bus.waitForTimeout(700);
  await shot(bus,'03-bus-window');
  assert.equal((await saved(bus)).brain.money.balance,initial.brain.money.balance-busFare);
  await click(bus,'bus-window-skip');
  await bus.locator('#actions [data-chapter="alight-bus"]').tap({timeout:45000});
  assert.equal((await saved(bus)).mobility.transit.busUsed,true);
  assert.equal((await saved(bus)).depth.travelTicks,3);
  await bus.locator('#map-button').tap();
  await click(bus,'transport-pick','bus:station');
  assert.equal(await bus.locator('.transit-choice [data-action="transport-quick"]').count(),3);
  await shot(bus,'04-quick-travel');
  await click(bus,'transport-quick','bus');
  await stage(bus,'bus-wait');
  await bus.locator('#overlays:empty').waitFor({state:'attached'});
  assert.equal((await saved(bus)).brain.money.balance,initial.brain.money.balance-2*busFare);
  assert.deepEqual([(await saved(bus)).depth.time,(await saved(bus)).depth.travelTicks],[1,0]);

  await bus.locator('#quest-log').tap();
  await click(bus,'depth-log-tab','side');
  await click(bus,'depth-transport-card','ieung_pass');
  await stage(bus,'card');
  assert(await bus.getByText('전입신고를 마쳐 세종 주소 조건이 맞아요.').isVisible());
  await bus.getByText('지원 내용 읽기').tap();
  await shot(bus,'05-ieung-pass');
  await click(bus,'close');
  await click(bus,'depth-transport-card','ieung_debate');
  const before=futureStory(await saved(bus));
  await click(bus,'ieung-vote','yes');
  assert.equal((await saved(bus)).mobility.transit.vote,'yes');
  assert.deepEqual(futureStory(await saved(bus)),before);
  assert.deepEqual(errors,[]);
  console.log('Crossing dismount, bus wait/movie/exit, fare, quick trip, eligibility and neutral vote checked.');
} finally {await browser.close();}
