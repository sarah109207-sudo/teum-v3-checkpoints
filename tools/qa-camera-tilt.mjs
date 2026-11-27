import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { cameraInsideBuilding } from '../neighborhood-preview/terrain.mjs';
import { groundHeight } from '../neighborhood-preview/town.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'../qa/camera-tilt');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const output=new URL('../reviews/camera-tilt/',import.meta.url),errors=[];
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
const device=await page.context().newCDPSession(page);
const invoke=(name,...args)=>page.evaluate(({name,args})=>window.portraitAudit[name](...args),{name,args});
const capture=file=>page.screenshot({path:fileURLToPath(new URL(file,output)),scale:'css',animations:'disabled'});
const action=name=>page.locator(`#overlays [data-action="${name}"]`).first().tap();
const audit=()=>invoke('orbitFrame');
const state=activateDiary(startChapter({seed:53,date:'2026-11-27',profile:{housing:'월세'}}));
const game={...state,place:'street',position:[114,37],story:{...state.story,openingSeen:true,charged:true}};
const radians=value=>value*Math.PI/180;
const angleGap=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
let checkpoint='load';

const touch=(type,touchPoints,timestamp)=>device.send('Input.dispatchTouchEvent',{type,touchPoints,timestamp});
async function drag(x,y,endX,endY,steps=8) {
  await page.evaluate(()=>document.addEventListener('pointerup',()=>{
    window.teumBeforeRelease=window.portraitAudit.orbitFrame();
  },{once:true,capture:true}));
  const start=Date.now()/1000;
  await touch('touchStart',[{x,y,id:1}],start);
  for(let i=1;i<=steps;i++)await touch('touchMove',[{x:x+(endX-x)*i/steps,y:y+(endY-y)*i/steps,id:1}],start+i*.018);
  await touch('touchEnd',[],start+(steps+1)*.018);
  return page.evaluate(()=>window.teumBeforeRelease);
}

async function roomDrag(y,endY,dx=0) {
  const x=await page.evaluate(y=>[98,66,128,159,196,31].find(x=>document.elementFromPoint(x,y)?.closest('#world')),y);
  assert(Number.isFinite(x));
  return drag(x,y,x+dx,endY);
}

function angle(expected,view='overhead') {
  return page.waitForFunction(({expected,view})=>{
    const d=document.querySelector('#preview').dataset;
    return d.measuredView===view&&Math.abs(Number(d.cameraPitch)-expected)<.22;
  },{expected,view});
}

async function controls() {
  const {requestedPitch}=await audit();
  const yaw=await page.locator('#preview').getAttribute('data-camera-yaw');
  const joy=await page.locator('#joystick').boundingBox();
  await drag(joy.x+joy.width*.5,joy.y+joy.height*.5,joy.x+joy.width*.84,joy.y+joy.height*.26);
  const look=await page.locator('#look').boundingBox();
  await drag(look.x+look.width*.5,look.y+look.height*.5,240,540);
  assert.equal((await audit()).requestedPitch,requestedPitch);
  assert.equal(await page.locator('#preview').getAttribute('data-camera-yaw'),yaw);
  assert.equal((await audit()).mode,'overhead');
}

try {
  await mkdir(output,{recursive:true});
  page.setDefaultTimeout(17000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.test.v1',raw),writeSave(game));
  await page.goto(new URL('?test=1',host.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.locator('#map-intro').waitFor({state:'hidden'});
  await angle(45);await capture('02-town-45.png');
  checkpoint='town limits';
  await drag(96,591,96,308);await angle(25);await capture('01-town-25.png');
  await drag(108,300,108,640);await angle(80);await capture('03-town-80.png');
  assert.equal((await audit()).tiltVelocity,0);
  await controls();

  checkpoint='behind player reset and inertia';
  const heading=(await audit()).heading;
  await page.locator('#look').tap();await page.locator('#look').tap();
  await angle(45);
  const yaw=radians(Number(await page.locator('#preview').getAttribute('data-camera-yaw')));
  assert(angleGap(yaw,heading+Math.PI)<.03);
  const before=await drag(100,375,100,439,3);
  await page.waitForFunction(pitch=>window.portraitAudit.orbitFrame().requestedPitch>pitch+.005,before.requestedPitch);
  await page.waitForFunction(()=>window.portraitAudit.orbitFrame().tiltVelocity===0);
  const settled=await audit();
  assert(settled.requestedPitch-before.requestedPitch<.17);

  checkpoint='reduced motion';
  await page.locator('#phone').tap();await action('player-settings');
  await action('reduced-motion');await action('close');await action('close');
  const paused=await drag(103,480,103,432,3);
  await page.waitForTimeout(280);
  assert.equal((await audit()).requestedPitch,paused.requestedPitch);
  assert.equal((await audit()).tiltVelocity,0);

  checkpoint='foreground transparency';
  await invoke('guidancePosition',{x:-26,z:-48},'');
  await page.locator('#compass').tap();
  await drag(100,598,100,310);await angle(25);
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.fadedBuildings)>0);
  assert.equal(await page.locator('#preview').getAttribute('data-cutaway-buildings'),'0');
  assert((await audit()).safe);
  await capture('04-low-view-transparency.png');

  checkpoint='blocked eye';
  const [x,z]=[-6.75,61],span=Math.cos(radians(25))*15.9-1.85;
  const ideal=[x+Math.sin(radians(30))*span,groundHeight(x,z)+.74+15.9*Math.sin(radians(25)),z+Math.cos(radians(30))*span];
  assert(cameraInsideBuilding(...ideal));
  await invoke('guidancePosition',{x,z},'');
  await page.waitForFunction(expected=>{
    const camera=window.portraitAudit.orbitFrame(),p=document.querySelector('#preview').dataset.position;
    return p==='-6.75,61.00'&&camera.safe&&Math.hypot(...camera.eye.map((value,index)=>value-expected[index]))>.10;
  },ideal);
  await angle(25);

  checkpoint='room limits';
  await invoke('stage',writeSave({...game,place:'home'}),'home');
  await page.locator('#actions [data-chapter="depth-room"]').tap();
  await angle(45,'room');
  await page.locator('#room-actions:not([data-intro])').waitFor();
  await roomDrag(590,392);await angle(35,'room');
  assert((await audit()).safe);
  assert((await invoke('roomFrame')).rim.every(([x,y])=>Math.max(Math.abs(x),Math.abs(y))<.97));
  await capture('05-room-35.png');
  await roomDrag(320,612);await angle(70,'room');
  assert((await audit()).safe);
  assert((await invoke('roomFrame')).rim.every(([x,y])=>Math.max(Math.abs(x),Math.abs(y))<.97));
  await capture('06-room-70.png');
  const beforeRoomYaw=Number(await page.locator('#preview').getAttribute('data-camera-yaw'));
  await roomDrag(398,398,126);await angle(70,'room');
  await page.waitForFunction(yaw=>Math.abs(Number(document.querySelector('#preview').dataset.cameraYaw)-yaw)>25,beforeRoomYaw);

  assert.deepEqual(errors,[]);
  console.log('390×844 Chrome touch: all six screenshots, town and room angle limits, joystick and button exclusion, rear reset, inertia, reduced motion, faded building and safe eye.');
} catch(error) {
  console.error({checkpoint,errors,frame:await audit().catch(()=>null)});
  throw error;
} finally {
  await browser.close();host.close();
}
