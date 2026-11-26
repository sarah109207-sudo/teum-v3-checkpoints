import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'../qa/quiet-hud-web');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const output=new URL('../reviews/quiet-hud/',import.meta.url),errors=[];
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
const invoke=(name,...args)=>page.evaluate(({name,args})=>window.portraitAudit[name](...args),{name,args});
const capture=file=>page.screenshot({path:fileURLToPath(new URL(file,output)),scale:'css',animations:'disabled'});
const action=(name,value)=>page.locator(`#overlays [data-action="${name}"]${value?`[data-value="${value}"]`:''}`).first().tap();
const pin=id=>page.locator(`[data-room-action="${id}"]`);
const expanded=page.locator('#room-actions [data-expanded]');
const key='teum.chapter1.test.v1';

try {
  await mkdir(output,{recursive:true});
  page.setDefaultTimeout(20000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(new URL('?test=1',host.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  const initial=startChapter({profile:{housing:'월세'},seed:2108,date:'2026-11-27'});
  const state=activateDiary({...initial,housingStory:{...initial.housingStory,intro:'done'},
    story:{...initial.story,charged:true,openingSeen:true}});
  await invoke('stage',writeSave(state),'home');
  await page.locator('#actions [data-chapter=depth-room]').tap();
  await page.locator('#room-actions[data-intro]').waitFor();
  assert.equal(await expanded.count(),6);
  await page.locator('#room-actions:not([data-intro])').waitFor();
  await page.waitForFunction(()=>window.portraitAudit.roomFrame().mode==='projection'&&document.querySelector('#map-intro').hidden);
  assert.equal(await expanded.count(),1);
  assert.equal(await pin('door').getAttribute('aria-expanded'),'true');
  assert.equal(await page.locator('#exit').isVisible(),false);
  assert.equal(await page.locator('#look-actions button:visible').count(),2);
  assert.equal((await page.locator('#look-actions').textContent()).trim(),'');
  assert.equal(await page.locator('#status-rail').evaluate(rail=>rail.parentElement.className),'location');
  assert.equal(await page.locator('#thought-goal').isVisible(),false);
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  await capture('02-room-after.png');

  await page.locator('#tracker').tap();
  assert.match(await page.locator('#thought-goal').textContent(),/미래 일기/);
  assert.equal(await page.locator('#thought-goal').isVisible(),true);
  await page.locator('#tracker').tap();
  await pin('desk').tap();
  await pin('desk').locator('span').waitFor();
  assert.equal(await expanded.count(),1);
  assert.equal(await page.locator('#overlays:empty').count(),1);
  await page.evaluate(()=>document.activeElement.blur());

  await page.keyboard.down('a');
  try {
    await page.locator('#thought[data-moving]').waitFor();
    assert.equal(await page.locator('#thought-go').isVisible(),false);
    await page.waitForTimeout(540);
  } finally {await page.keyboard.up('a');}
  await page.keyboard.down('w');
  try {await page.waitForTimeout(870);}
  finally {await page.keyboard.up('w');}
  await page.locator('#thought:not([data-moving])').waitFor();
  await pin('bed').locator('span').waitFor();
  assert.equal(await expanded.count(),1);
  await capture('03-near-furniture.png');
  await pin('bed').tap();
  await page.locator('#overlays[data-kind=room-action]').waitFor();
  await action('close');
  await page.locator('#look').tap();
  await page.locator('#street-notice').getByText('가까이',{exact:true}).waitFor();
  await pin('kitchen').waitFor({state:'hidden'});
  assert.equal(await page.locator('#room-actions button:visible').count(),1);
  await page.locator('#look').tap();
  await page.locator('#street-notice').getByText('방 시점',{exact:true}).waitFor();
  await pin('kitchen').waitFor();
  if(await pin('door').getAttribute('aria-expanded')==='false')await pin('door').tap();
  await pin('door').locator('span').waitFor();
  await pin('door').tap();
  await page.locator('#preview[data-room=false][data-view=overhead]:not([data-room-transition])').waitFor();
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  assert.deepEqual(saved.depth.roomHintsSeen,['home']);

  await invoke('stage',JSON.stringify(saved),'home');
  await page.locator('#actions [data-chapter=depth-room]').tap();
  await page.waitForFunction(()=>!document.querySelector('#room-actions').hidden);
  assert.equal(await expanded.count(),1);
  assert.equal(await page.locator('#room-actions[data-intro]').count(),0);
  await invoke('guidancePosition',{x:byPlace.hall.doorX-2,z:byPlace.hall.doorZ+3},'office');
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.visibleBuildings)>5);
  await page.locator('#street-notice').waitFor({state:'hidden'});
  const dots=page.locator('#building-labels .building-dot:visible');
  if(!await dots.count()) {
    for(let i=0;i<4&&await page.locator('#preview').getAttribute('data-zoom')!=='50';i++) {
      await page.locator('#zoom').tap();
      await page.waitForTimeout(160);
    }
  }
  await dots.first().waitFor();
  await page.locator('#street-notice').waitFor({state:'hidden'});
  assert((await page.locator('#building-labels span:not(.building-dot):visible').count())<=1);
  assert(Number(await page.locator('#minimap').getAttribute('data-label-count'))<=1);
  await capture('04-town.png');

  await page.locator('#map-button').tap();
  await page.locator('#overlays[data-kind=map]').waitFor();
  assert((await page.locator('.map-name').count())<=2);
  assert((await page.locator('.map-place-dot').count())>15);
  await page.getByText('걷는 길을 불러오는 중이에요.',{exact:true}).waitFor({state:'hidden'});
  await capture('05-town-map.png');
  await action('map-places');
  await action('guide','office');
  await page.locator('#overlays[data-kind=map]').waitFor();
  await action('walk-guidance');
  await page.waitForFunction(()=>document.querySelector('#preview').dataset.guidance==='moving'||document.querySelector('#overlays').dataset.kind==='guidance-long-trip');
  const dorm=startChapter({profile:{housing:'기숙사'},seed:2108,date:'2026-11-27'});
  const settled={...dorm,housingStory:{...dorm.housingStory,intro:'done',firstDone:true},
    story:{...dorm.story,openingSeen:true,charged:true},status:{...dorm.status,q1:'completed',q4:'completed'}};
  await invoke('stage',writeSave(settled),'kusDorm');
  await page.locator('#actions [data-chapter=depth-room]').tap();
  await page.locator('#room-actions:not([data-intro])').waitFor();
  await page.locator('#actions [data-chapter=near-actions]').tap();
  await page.getByRole('button',{name:'룸메이트 유리와 대화',exact:true}).tap();
  await page.locator('#overlays[data-kind=dialogue]').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Quiet HUD at 390×844 passed: room hints, proximity, touch, movement, actions and map route.');
} finally {
  await browser.close();host.close();
}
