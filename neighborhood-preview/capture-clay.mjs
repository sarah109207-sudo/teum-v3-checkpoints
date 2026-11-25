import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter, questDecision, writeSave } from './chapter.mjs';
import { byPlace, walkPoint } from './town.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const address=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const out=new URL('../reviews/chapter-1-clay/',import.meta.url);
const errors=[],metrics={};
await mkdir(out,{recursive:true});
const phone={viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true};
const root=page=>page.locator('#preview');
const action=(page,id,value)=>page.locator('[data-action="'+id+'"]'+(value?'[data-value="'+value+'"]':'')).tap();
const shot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css',animations:'disabled'});
const state=questDecision(startChapter({profile:{},seed:42,date:'2026-11-25'}),'q1','accepted');

async function open(save) {
  const page=await browser.newPage(phone);
  page.setDefaultTimeout(16000);
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  await page.addInitScript(raw=>{
    if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',raw);
  },writeSave(save));
  await page.goto(address);
  await page.locator('[data-renderer="three-webgl"]').waitFor();
  return page;
}
async function guide(page,id,walk=false) {
  await page.locator('#map-button').tap();
  if(!await page.locator('[data-action="guide"][data-value="'+id+'"]').isVisible())await page.locator('.map-more summary').tap();
  await action(page,'guide',id);
  assert(await page.locator('.map-footnote').isVisible());
  await action(page,walk?'walk-guidance':'close');
}
async function dismissIntro(page) {await page.locator('#map-intro').waitFor({state:'hidden',timeout:8500});}
async function cameraStats(page,label) {
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.detailedBuildings)>0);
  const data=await root(page).evaluate(el=>({faded:Number(el.dataset.occludedBuildings),built:Number(el.dataset.visibleBuildings),
    detailed:Number(el.dataset.detailedBuildings),ambient:Number(el.dataset.ambient),frameMs:Number(el.dataset.frameMs),
    avatar:Number(el.dataset.avatarHeight)}));
  assert(data.built>data.detailed&&data.detailed>0);metrics[label]=data;
  console.log(label,JSON.stringify(data));
}
function nearby(x,z) {
  const p=walkPoint(x,z,10);
  assert(p,'expected a reachable road');
  return {...state,place:'street',position:[p.x,p.z]};
}

try {
  const page=await open(state);
  assert.equal(await page.locator('#map-intro').isVisible(),false);
  assert.equal(await page.locator('#fps-readout').isVisible(),false);
  const time=performance.now();
  await page.locator('#exit').tap();await page.locator('#map-intro').waitFor();
  await dismissIntro(page);const intro=performance.now()-time;
  assert(intro>=2650&&intro<7400);
  console.log('Map notice dismissed in '+Math.round(intro)+' ms');
  await page.locator('#phone').tap();
  const toggle=page.getByRole('button',{name:/개발용 FPS 표시/});
  assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  await toggle.tap();assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  await action(page,'close');
  await page.waitForFunction(()=>/^[0-9]+ FPS$/.test(document.querySelector('#fps-readout').textContent));
  metrics.fps=await page.locator('#fps-readout').innerText();
  console.log('FPS readout',metrics.fps);
  await page.reload();await dismissIntro(page);
  assert(await page.locator('#fps-readout').isVisible());
  assert.equal(await root(page).getAttribute('data-view'),'overhead');
  await page.locator('#phone').tap();await toggle.tap();
  assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  await action(page,'close');assert.equal(await page.locator('#fps-readout').isVisible(),false);
  await guide(page,'office',true);
  await page.waitForFunction(()=>document.querySelector('#preview').dataset.walking==='true'&&Number(document.querySelector('#preview').dataset.meters)>1);
  await cameraStats(page,'walking');
  await shot(page,'01-walking');
  assert.equal(await page.getByRole('link',{name:'© OpenStreetMap contributors'}).getAttribute('href'),'https://www.openstreetmap.org/copyright');
  await page.close();

  const city=await open(nearby(100.1,36.8));
  await dismissIntro(city);await cameraStats(city,'city');
  await shot(city,'02-city-avenue');await city.close();

  const campus=await open(nearby(byPlace.campus.doorX,byPlace.campus.doorZ));
  await dismissIntro(campus);
  await campus.mouse.move(281,455);await campus.mouse.down();await campus.mouse.move(97,455,{steps:5});await campus.mouse.up();
  await cameraStats(campus,'campus');await shot(campus,'03-campus-front');await campus.close();

  const rail=await open(nearby(74,48.6));
  await dismissIntro(rail);await guide(rail,'underpass');await rail.locator('#look').tap();
  await rail.waitForFunction(()=>document.querySelector('#preview').dataset.measuredView==='shoulder');
  await shot(rail,'04-underpass');await rail.close();
  assert.deepEqual(errors,[]);
  metrics.introMs=Math.round(intro);
  assert(metrics.walking.faded+metrics.city.faded+metrics.campus.faded>0);
  await writeFile(new URL('browser-check.json',out),JSON.stringify(metrics,null,2)+'\n');
  console.log('All 390px captures, casing, fade, FPS toggle, and intro passed.');
} finally {await browser.close();}
