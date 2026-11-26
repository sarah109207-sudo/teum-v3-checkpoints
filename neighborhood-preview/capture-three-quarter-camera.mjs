import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from './chapter.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const output=new URL('../reviews/three-quarter-camera/',import.meta.url);
const url=process.env.TEUM_PREVIEW_URL??new URL('./dist/index.html',import.meta.url).href;
const base=startChapter({seed:42,date:'2026-11-26'});
const errors=[];
await mkdir(output,{recursive:true});

async function open(position) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  page.setDefaultTimeout(15000);
  page.on('pageerror',error=>errors.push(error.message));
  const state={...base,place:'street',position,story:{...base.story,openingSeen:true,charged:true}};
  await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.v1',raw),writeSave(state));
  await page.goto(url);
  await page.locator('#preview[data-view="overhead"][data-player-model="projection"]').waitFor();
  await page.locator('#map-intro').waitFor({state:'hidden'});
  return page;
}
const snapshot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',output)),scale:'css',animations:'disabled'});
const stats=page=>page.locator('#preview').evaluate(({dataset:d})=>({
  zoom:Number(d.zoom),pitch:Number(d.cameraPitch),yaw:Number(d.cameraYaw),facing:Number(d.avatarFacing),
  avatar:[Number(d.avatarX),Number(d.avatarY),Number(d.avatarHeight)],
  faded:Number(d.occludedBuildings),position:d.position,walking:d.walking,
}));
async function pose(page,zoom,pitch,yaw=30) {
  await page.waitForFunction(({zoom,pitch,yaw})=>{
    const d=document.querySelector('#preview').dataset;
    return Number(d.zoom)===zoom&&Math.abs(Number(d.cameraPitch)-pitch)<.06&&Math.abs(Number(d.cameraYaw)-yaw)<.025;
  },{zoom,pitch,yaw});
  return stats(page);
}
function centered({avatar:[x,y,height]}) {
  assert(x>.44&&x<.56,'avatar center x '+x);
  assert(y>.53&&y<.68,'avatar center y '+y);
  assert(height>.09&&height<.46,'avatar height '+height);
}

async function walking(page,zoom,pitch,name) {
  const before=await stats(page);
  const session=await page.context().newCDPSession(page);
  await page.keyboard.down('s');
  try {
    await page.waitForFunction(start=>{
      const d=document.querySelector('#preview').dataset;
      const next=d.position.split(',').map(Number);
      return d.walking==='true'&&next[1]-start>.55;
    },Number(before.position.split(',')[1]));
    const moved=await pose(page,zoom,pitch);
    centered(moved);
    assert.notEqual(moved.position,before.position);
    assert.equal(moved.walking,'true');
    const {data}=await session.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(new URL(name+'.png',output),Buffer.from(data,'base64'));
    console.log(JSON.stringify({name,...moved}));
  } finally {await page.keyboard.up('s');}
  await session.detach();
}

try {
  const normal=await open([114,37]);
  const initial=await pose(normal,100,45);
  centered(initial);
  assert(Math.abs(initial.facing)<.05);
  await snapshot(normal,'01-100-standing');
  await walking(normal,100,45,'02-100-walking');
  await normal.locator('#zoom').tap();
  await pose(normal,150,40);
  await normal.locator('#zoom').tap();
  await pose(normal,200,35);
  await normal.locator('#zoom').tap();
  await pose(normal,50,55);
  await normal.locator('#zoom').tap();
  await pose(normal,100,45);

  const turned=await stats(normal);
  await normal.keyboard.down('w');
  try {
    await normal.waitForFunction(facing=>{
      const d=document.querySelector('#preview').dataset;
      return d.walking==='true'&&Math.abs(Number(d.avatarFacing)-facing)>100;
    },turned.facing);
    await pose(normal,100,45);
  } finally {await normal.keyboard.up('w');}
  await normal.mouse.move(85,370);
  await normal.mouse.down();
  await normal.mouse.move(277,370,{steps:10});
  await normal.mouse.up();
  await normal.waitForFunction(()=>Math.abs(Number(document.querySelector('#preview').dataset.cameraYaw)-30)>25);
  await normal.locator('#compass').tap();
  await pose(normal,100,45);
  await normal.close();

  const close=await open([114,37]);
  await close.locator('#zoom').tap();
  await close.locator('#zoom').tap();
  const near=await pose(close,200,35);
  centered(near);
  assert(near.avatar[2]>initial.avatar[2]*1.55);
  await snapshot(close,'03-200-standing');
  await walking(close,200,35,'04-200-walking');
  await close.close();

  const lane=await open([-26,-48]);
  await pose(lane,100,45);
  const cover=await lane.locator('#preview').evaluate(el=>Number(el.dataset.occludedBuildings));
  assert(cover>0,'foreground buildings should fade at the default orbit');
  await snapshot(lane,'05-alley-occlusion');
  console.log(JSON.stringify({initial,near,alley:await stats(lane)}));
  assert.deepEqual(errors,[]);
  console.log('All four rendered camera pitches, movement without orbit drift, drag/reset, framing, and alley occlusion passed.');
} finally {
  await browser.close();
}
