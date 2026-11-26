import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readSave, startChapter, writeSave } from '../neighborhood-preview/chapter.mjs';
import { depthOf } from '../neighborhood-preview/depth-state.mjs';
import { doorApproach } from '../neighborhood-preview/safe-guidance.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';
import { busFare } from '../neighborhood-preview/transit-map.mjs';
import { transitOf } from '../neighborhood-preview/transit-state.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-renderer-backgrounding']});
const host=await serveBuild(process.argv[2]??'dist');
const output=new URL('../reviews/guided-speed/',import.meta.url);
const key='teum.chapter1.v1';
const home=doorApproach(byPlace.home),office=doorApproach(byPlace.office);

function fixture() {
  const game=startChapter({seed:34,date:'2026-11-26'});
  return {...game,place:'home',position:[home.x,home.z],story:{...game.story,openingSeen:true,charged:true}};
}

async function open() {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Emulation.setHardwareConcurrencyOverride',{hardwareConcurrency:6});
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key,raw:writeSave(fixture())});
  await page.goto(host.url);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  return {page,errors};
}

async function select(page,place) {
  await page.locator('#map-button').tap();
  const button=page.locator(`[data-action=guide][data-value=${place}]`);
  if(!await button.isVisible())await page.getByText('동네의 다른 장소',{exact:true}).tap();
  await button.tap();
  await page.locator('.map-shell polyline').first().waitFor();
  await page.locator('[data-action=walk-guidance]').tap();
}

async function observeTrip(page) {
  await page.evaluate(()=>{
    const root=document.querySelector('#preview');
    const timing=window.routeTiming={started:null,finished:null,waits:0};
    new MutationObserver(()=>{
      const {guidance,position}=root.dataset;
      if(guidance&&timing.started===null)timing.started=performance.now();
      if(guidance==='waiting')timing.waits++;
      if(!guidance&&timing.started!==null&&timing.finished===null) {
        timing.finished=performance.now();
        timing.position=position;
      }
    }).observe(root,{attributes:true,attributeFilter:['data-guidance']});
  });
}

async function walk(speed) {
  const {page,errors}=await open();
  await select(page,'office');
  const choice=page.locator('.guidance-long-trip');
  await choice.waitFor();
  const distance=Number((await choice.locator('p').last().textContent()).match(/([\d,]+)m/)[1].replaceAll(',',''));
  assert(distance>=300);
  if(speed===1.5)await page.screenshot({path:fileURLToPath(new URL('travel-choice.png',output))});
  await observeTrip(page);
  await choice.getByRole('button',{name:'걸어서 가기',exact:true}).tap();
  const toggle=page.getByRole('button',{name:'2배속',exact:true});
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  if(speed===2) {
    await toggle.tap();
    assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  }
  await page.waitForFunction(()=>window.routeTiming.finished!==null,undefined,{timeout:90000});
  const result=await page.evaluate(office=>{
    const {started,finished,position,waits}=window.routeTiming;
    const [x,z]=position.split(',').map(Number);
    return {seconds:(finished-started)/1000,waits,distanceToOffice:Math.hypot(x-office.x,z-office.z)};
  },office);
  assert(result.distanceToOffice<.08,JSON.stringify(result));
  assert.equal(result.waits,0);
  assert.equal((await saved(page)).mobility.crashes,0);
  assert.equal(depthOf(await saved(page)).travelTicks,0);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(speed,JSON.stringify(result));
  return {speed,distance,...result};
}

const saved=async page=>readSave(await page.evaluate(key=>localStorage.getItem(key),key));

try {
  await mkdir(output,{recursive:true});
  if(!process.argv.includes('--choices-only')) {
    const results=[await walk(1.5),await walk(2)];
    await writeFile(new URL('timing.json',output),JSON.stringify(results,null,2)+'\n');
    assert(results[1].seconds<=30,JSON.stringify(results));
  }

  const {page,errors}=await open();
  await select(page,'office');
  await page.getByRole('checkbox',{name:'다시 묻지 않기'}).check();
  await page.getByRole('button',{name:/버스로 바로 가기/}).tap();
  await page.getByText('버스로 도착했어요.',{exact:true}).waitFor();
  const arrived=await saved(page);
  assert.equal(depthOf(arrived).travelTicks,1);
  assert.equal(arrived.brain.money.balance,fixture().brain.money.balance-busFare);
  assert(Math.hypot(arrived.position[0]-office.x,arrived.position[1]-office.z)<.08);
  assert.equal(transitOf(arrived).skipLongTripPrompt,true);
  await page.reload();
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await select(page,'home');
  const toggle=page.getByRole('button',{name:'2배속',exact:true});
  await toggle.waitFor();
  assert.equal(await page.locator('.guidance-long-trip').count(),0);
  assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  await toggle.tap();
  await page.screenshot({path:fileURLToPath(new URL('walking-2x.png',output))});
  await toggle.tap();
  assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  await page.keyboard.down('ArrowUp');
  await toggle.waitFor({state:'hidden'});
  await page.keyboard.up('ArrowUp');
  await page.locator('#phone').tap();
  await page.getByRole('button',{name:'설정',exact:true}).tap();
  await page.getByRole('button',{name:/장거리 이동 방법 묻기/}).tap();
  assert.equal(transitOf(await saved(page)).skipLongTripPrompt,false);
  assert.deepEqual(errors,[]);
  await page.close();

  const short=await open();
  await select(short.page,'campus');
  await short.page.getByRole('button',{name:'2배속',exact:true}).waitFor();
  assert.equal(await short.page.locator('.guidance-long-trip').count(),0);
  assert.deepEqual(short.errors,[]);
  console.log('Bus shortcut spent exactly ¼ slot and one fare, preferences survived reload, and short walks started without a prompt.');
} finally {await browser.close();host.close();}
