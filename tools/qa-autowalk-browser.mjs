import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';
import { readSave,startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { doorApproach } from '../neighborhood-preview/safe-guidance.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';

const [stage,file]=process.argv.slice(2);
assert(['before','after'].includes(stage));
const url=pathToFileURL(resolve(file??'neighborhood-preview/dist/portrait-audit.html')).href;
const saveKey='teum.chapter1.v1';
const out=new URL('../reviews/auto-walk/',import.meta.url);
const home=doorApproach(byPlace.home),office=doorApproach(byPlace.office);
const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,args:['--use-angle=swiftshader',
  '--enable-unsafe-swiftshader','--enable-webgl','--disable-renderer-backgrounding']});

try {
  await mkdir(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const game=startChapter({seed:34,date:'2026-11-26'});
  game.mobility.transit.skipLongTripPrompt=true;
  game.place='home';
  game.position=[home.x,home.z];
  game.story={...game.story,openingSeen:true,charged:true};
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:saveKey,raw:writeSave(game)});
  await page.goto(url);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.locator('#map-button').tap();
  await page.locator('[data-action=guide][data-value=office]').tap();
  await page.evaluate(()=>{
    const root=document.querySelector('#preview');
    const stats={started:null,finished:null,waitingSince:null,waitingMs:0,stops:0};
    window.routeTiming=stats;
    new MutationObserver(()=>{
      const {guidance}=root.dataset,now=performance.now();
      if(guidance&&stats.started===null)stats.started=now;
      if(guidance==='waiting'&&stats.waitingSince===null) {
        stats.waitingSince=now;stats.stops++;
      } else if(guidance!=='waiting'&&stats.waitingSince!==null) {
        stats.waitingMs+=now-stats.waitingSince;stats.waitingSince=null;
      }
      if(!guidance&&stats.started!==null&&stats.finished===null)stats.finished=now;
    }).observe(root,{attributes:true,attributeFilter:['data-guidance']});
  });
  await page.locator('[data-action=walk-guidance]').tap();
  await page.waitForFunction(()=>window.routeTiming.finished!==null,undefined,{timeout:155000});
  const result=await page.evaluate(({x,z})=>{
    const [lastX,lastZ]=document.querySelector('#preview').dataset.position.split(',').map(Number);
    const {started,finished,waitingMs,stops}=window.routeTiming;
    return {seconds:(finished-started)/1000,waitingSeconds:waitingMs/1000,stops,
      distanceToOffice:Math.hypot(lastX-x,lastZ-z)};
  },office);
  assert(result.distanceToOffice<.08,JSON.stringify(result));
  assert.equal(stage==='before'?result.stops>0:result.stops===0,true);
  const save=readSave(await page.evaluate(key=>localStorage.getItem(key),saveKey));
  assert.equal(save.mobility.crashes,0);
  assert.deepEqual(errors,[]);
  await writeFile(new URL(stage+'-timing.json',out),JSON.stringify(result,null,2)+'\n');
  console.log(stage,JSON.stringify(result));
  if(stage==='after')await page.screenshot({path:fileURLToPath(new URL('office-arrival.png',out))});
} finally {await browser.close();}
