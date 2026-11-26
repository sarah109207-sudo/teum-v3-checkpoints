import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from './chapter.mjs';
import { crossingMarkings } from './crossing-markings.mjs';
import { groundHeight } from './town.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const output=new URL('../reviews/street-markings-cutaway/',import.meta.url);
const url=process.env.TEUM_PREVIEW_URL??new URL('./dist/index.html',import.meta.url).href;
const errors=[];
await mkdir(output,{recursive:true});

async function open(position) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  page.setDefaultTimeout(18000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  const state=startChapter({seed:42,date:'2026-11-26'});
  state.place='street';state.position=position;
  state.story={...state.story,openingSeen:true,charged:true};
  await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.v1',raw),writeSave(state));
  await page.goto(url);
  await page.locator('#preview[data-camera-pitch="45.00"][data-camera-yaw="30.00"][data-player-model="projection"]').waitFor();
  await page.locator('#map-intro').waitFor({state:'hidden'});
  return page;
}

const snapshot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',output)),scale:'css',animations:'disabled'});

try {
  for(const [name,at] of [
    ['01-community-center',[124,44]], ['02-jochiwon-station',[85.8,101.2]], ['03-campus-gate',[21.7,-93.48]],
  ]) {
    const page=await open(at);
    await snapshot(page,name);
    const nearby=crossingMarkings.filter(({center})=>Math.hypot(center[0]-at[0],center[1]-at[1])<14);
    assert(nearby.length>0&&nearby.length<=6);
    console.log(name,nearby.length,'mapped groups within 14 scene units');
    await page.close();
  }

  const corner=[-26,-48];
  const alley=await open(corner);
  const cutHeight=(groundHeight(...corner)+2.105).toFixed(3);
  const preview=alley.locator(`#preview[data-cutaway-buildings="1"][data-cutaway-height="${cutHeight}"]`);
  await preview.waitFor();
  assert.equal(await preview.getAttribute('data-occluded-buildings'),'1');
  await snapshot(alley,'04-alley-cutaway');
  await alley.close();
  assert.deepEqual(errors,[]);
  console.log('All four 390px scenes rendered, including one wall section at the avatar height.');
} finally {
  await browser.close();
}
