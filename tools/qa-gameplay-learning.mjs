import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementStarts } from '../neighborhood-preview/settlement-route.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/settlement-v2/rebuttal-onboarding/',import.meta.url);
await mkdir(out,{recursive:true});
const key='teum.chapter1.test.v1',seenKey='teum.gameplay-help.test.v1',url=new URL('?test=1',host.url).href;
const base=startSettlement(activateDiary(startChapter({seed:35,date:'2026-12-01',profile:{housing:'월세'}})));
const checkpoint=phase=>settlementPatch({...base,story:{...base.story,openingSeen:true,charged:true},
  place:'street',position:[settlementStarts.rent.x,settlementStarts.rent.z]},{phase,choice:'go'});
const errors=[];
async function open(phase) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    serviceWorkers:'block',reducedMotion:'reduce'});
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},
    {key,raw:writeSave(checkpoint(phase))});
  await page.goto(url);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  return page;
}
const reread=(page,key)=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const next=page=>page.locator('#overlays [data-action=settlement-next]').tap();
const shot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
const inFrame=locator=>locator.evaluate(el=>{
  const r=el.getBoundingClientRect();
  return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;
});

try {
  const page=await open('reply');
  const old=await reread(page,key);
  await next(page);
  const coach=page.locator('#town-coach');
  await coach.waitFor();
  assert(await page.locator('#rebuttal-practice').isHidden());
  assert.deepEqual(await coach.locator('[data-coach-anchor]').allTextContents(),
    ['끌어서 걷기','눌러서 바로 이동','단서·카드 보관함','바뀐 미래 점수']);
  assert.equal(await coach.locator('svg g[stroke] ellipse').count(),4);
  const labels=await coach.locator('[data-coach-anchor]').all();
  for(const label of labels)assert(await inFrame(label));
  const boxes=await Promise.all(labels.map(label=>label.boundingBox()));
  for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1)){
    assert(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y);
  }
  await shot(page,'01-town-coach');
  await page.touchscreen.tap(12,380);
  await coach.waitFor({state:'hidden'});
  const after=await reread(page,key);
  assert.equal(after.depth.settlement.phase,'walk-mentor');
  assert.deepEqual(after.depth.diary,old.depth.diary);
  assert.deepEqual(after.position,old.position);
  await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key,raw:writeSave(checkpoint('reply'))});
  await page.reload();
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await next(page);
  await page.locator('#go-direct').waitFor();
  assert(await coach.isHidden()&&await page.locator('#rebuttal-practice').isHidden());
  assert((await reread(page,seenKey)).includes('town-coach'));
  await page.close();
  const tips=await open('registry-result');
  await next(tips);
  const glass=tips.locator('#first-ui-tip[data-ui-tip=glass]');
  await glass.waitFor();
  assert(await inFrame(glass));
  await shot(tips,'05-first-ui-tip');
  await glass.tap();
  await glass.waitFor({state:'hidden'});
  const trust=tips.locator('#first-ui-tip[data-ui-tip=trust]');
  await trust.waitFor();
  await trust.tap();
  await tips.reload();await tips.locator('#app-loading').waitFor({state:'hidden'});
  await tips.locator('#first-ui-tip[data-ui-tip=stability]').waitFor();
  assert(await glass.isHidden()&&await trust.isHidden());
  assert((await reread(tips,seenKey)).includes('glass')&&(await reread(tips,seenKey)).includes('trust'));
  assert.deepEqual(errors,[]);
  console.log('390px practice, skip, restored diary preview, single-show guide and reloaded HUD passed.');
} finally {await browser.close();host.close();}
