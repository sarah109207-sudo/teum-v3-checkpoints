import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter, writeSave } from './chapter.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const address=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const output=new URL('../reviews/design-depth/',import.meta.url);
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
const errors=[];
page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
const active=(kind)=>page.locator(`#overlays[data-kind="${kind}"]`);
const scene=(type,value)=>page.locator(`#actions [data-chapter="${type}"]${value?`[data-value="${value}"]`:''}`);
const action=(type,value)=>page.locator(`[data-action="${type}"]${value===undefined?'':`[data-value="${value}"]`}`);
const capture=async file=>page.screenshot({path:fileURLToPath(new URL(file+'.png',output)),animations:'disabled',scale:'css'});
const record=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('teum.chapter1.v1')));
const state=startChapter({date:'2026-11-25',seed:21});
state.story={...state.story,openingSeen:true,charged:true};
state.status={...state.status,q1:'completed',q4:'completed'};
state.place='street';state.position=[-47,-86];
await mkdir(output,{recursive:true});
try {
  await page.addInitScript(raw=>{if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',raw);},writeSave(state));
  await page.goto(address);
  await page.locator('#preview[data-renderer="three-webgl"]').waitFor();
  await page.locator('#map-intro').waitFor({state:'hidden'});
  await page.locator('#compass').tap();
  for(let i=0;i<2;i++)await page.locator('#zoom').tap();
  await page.locator('#preview[data-zoom="200"]').waitFor();
  await page.waitForTimeout(450);
  await capture('01-zoom-200');
  await page.locator('#zoom').tap();
  await page.locator('#preview[data-zoom="50"]').waitFor();
  await page.waitForTimeout(450);
  await capture('01-zoom-50');
  for(let i=0;i<4;i++) {
    await page.mouse.move(52,330);await page.mouse.down();await page.mouse.move(340,330,{steps:9});await page.mouse.up();
  }
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.orbitTravel)>2*Math.PI,undefined,{timeout:8000});
  await page.locator('#compass').tap();
  await page.locator('#preview[data-orbit="30"][data-camera-yaw="30.00"]').waitFor();

  await page.locator('#map-button').tap();
  await page.locator('.map-more summary').last().tap();
  await action('guide','home').tap();
  await action('walk-guidance').tap();
  await scene('enter','home').tap({timeout:42000});
  await scene('depth-room').tap();
  await page.locator('#preview[data-room="true"]').waitFor();
  await scene('depth-decor').tap();
  await active('depth-decor').waitFor();
  await action('depth-furniture','rug').tap();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await action('depth-rotate','').tap();
  await action('depth-tray-tab','wall').tap();
  await action('depth-wall','mist').tap();
  const room=(await record()).depth.room;
  assert.equal(room.wall,'mist');
  assert.deepEqual(room.items.find(i=>i.id==='rug'),{id:'rug',cell:1,rotation:1});
  await capture('01-room-decoration');
  await action('close').tap();
  await page.locator('#phone').tap();
  await action('depth-internet','').tap();
  await active('depth-internet').waitFor();
  assert(await page.getByRole('heading',{name:'틈새'}).isVisible());
  await capture('01-gaps-board');
  await action('depth-internet-app','chat').tap();
  assert(await page.getByRole('heading',{name:'단톡방'}).isVisible());
  await page.reload();
  await page.locator('#preview[data-zoom="50"]').waitFor();
  assert.equal((await record()).depth.room.wall,'mist');
  assert.deepEqual(errors,[]);
  console.log('390px camera, room decoration, Internet and saved preferences passed.');
} finally {await browser.close();}
