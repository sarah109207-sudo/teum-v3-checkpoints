import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readSave,startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { doorApproach,safeGuidancePlan } from '../neighborhood-preview/safe-guidance.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-renderer-backgrounding',
    '--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']});
const url=process.env.TEUM_PREVIEW_URL??new URL('../neighborhood-preview/dist/index.html',import.meta.url).href;
const saveKey=new URL(url).searchParams.get('test')==='1'?'teum.chapter1.test.v1':'teum.chapter1.v1';
const output=new URL('../reviews/walking-grid/',import.meta.url);
const errors=[];
const home=doorApproach(byPlace.home),office=doorApproach(byPlace.office);

async function open({place='home',point=home}={}) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,
    isMobile:true,hasTouch:true});
  page.setDefaultTimeout(24000);
  page.on('pageerror',error=>errors.push(error.message));
  const game=startChapter({seed:34,date:'2026-11-26'});
  game.place=place;
  game.position=[point.x,point.z];
  game.story={...game.story,openingSeen:true,charged:true};
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:saveKey,raw:writeSave(game)});
  await page.goto(url);
  await page.locator('#preview[data-renderer=three-webgl]').waitFor();
  await page.locator('#preview[data-player-model=projection]').waitFor();
  return page;
}

async function routeToOffice(page) {
  await page.locator('#map-button').tap();
  for(const layer of ['bus','bike','scooter'])await page.locator(`[data-action=transport-filter][data-value=${layer}]`).tap();
  await page.locator('[data-action=guide][data-value=office]').tap();
}

try {
  await mkdir(output,{recursive:true});
  const route=await open();
  await route.locator('#preview[data-ground=inside]').waitFor();
  await routeToOffice(route);
  assert.match(await route.locator('.map-status').innerText(),/원룸.+행정복지센터/);
  await route.screenshot({path:fileURLToPath(new URL('home-to-office.png',output)),scale:'css'});
  await route.locator('[data-action=walk-guidance]').tap();
  await route.locator('#preview[data-guidance=moving]').waitFor();
  assert.notEqual(await route.locator('#preview').getAttribute('data-ground'),'inside');
  console.log('390px Chrome: route launched directly from the apartment interior.');

  const debug=await open();
  await debug.locator('#phone').tap();
  await debug.locator('[data-action=depth-developer]').tap();
  await debug.locator('[data-action=depth-grid-debug]').tap();
  assert.match(await debug.locator('.grid-debug-route').innerText(),/행정복지센터.+도착 경로/);
  await debug.screenshot({path:fileURLToPath(new URL('walking-grid-debug.png',output)),scale:'css'});
  await debug.close();
  console.log('390px Chrome: developer grid and route rendered.');

  const plan=safeGuidancePlan(home,office);
  assert(plan.path.some(waypoint=>waypoint.crossing<0));
  await route.getByText(/좌우 살피기/).waitFor({timeout:110000});
  const readPosition=()=>route.locator('#preview').getAttribute('data-position');
  const waitingAt=await readPosition();
  assert.equal(await route.locator('#preview').getAttribute('data-guidance'),'waiting');
  await route.waitForFunction(waitingAt=>document.querySelector('#preview').dataset.position!==waitingAt,waitingAt);
  console.log('390px Chrome: curb wait occurred before a short road crossing.');
  await route.waitForFunction(({x,z})=>{
    const [a,b]=document.querySelector('#preview').dataset.position.split(',').map(Number);
    return Math.hypot(a-x,b-z)<.7;
  },office,{timeout:180000});
  const save=readSave(await route.evaluate(key=>localStorage.getItem(key),saveKey));
  assert.equal(save.mobility.crashes,0);
  await route.close();
  assert.deepEqual(errors,[]);
  console.log('390px Chrome: arrived at the office after walking from the apartment.');
} finally {
  await browser.close();
}
