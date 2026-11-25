import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chance } from '../simulation/rules.mjs';
import { startChapter, writeSave } from './chapter.mjs';
import { terrainObstacle } from './terrain.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const url=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const out=new URL('../reviews/chapter-1-ground-walk/',import.meta.url);
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const duration=30_000;
const errors=[];

async function roam(name,center,seed) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  page.on('pageerror',error=>errors.push(error.message));
  const initialized=startChapter({date:'2026-11-25',seed});
  const state={...initialized,place:'street',position:center,story:{...initialized.story,openingSeen:true,charged:true}};
  await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.v1',raw),writeSave(state));
  await page.goto(url);
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.detailedBuildings)>0);
  await page.locator('#map-intro').waitFor({state:'hidden'});
  const b=await page.locator('#joystick').boundingBox();
  const client=await page.context().newCDPSession(page);
  const send=(type,angle)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[
    {x:b.x+b.width/2+Math.cos(angle)*25,y:b.y+b.height/2+Math.sin(angle)*25,id:1},
  ]});
  await page.evaluate(()=>{
    const root=document.querySelector('#preview');
    window.walkFrames=[];
    window.recordWalk=true;
    const sample=t=>{
      if(!window.recordWalk)return;
      const {position,meters,ground,walking,moveBlock}=root.dataset;
      window.walkFrames.push({t,position,meters,ground,walking,moveBlock,panel:document.querySelector('#overlays').dataset.kind||''});
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await send('touchStart',Math.PI*.63);
  let angle=Math.PI*.63, step=0;
  const start=performance.now();
  while(performance.now()-start<duration) {
    const left=duration-(performance.now()-start);
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,Math.min(left,510+chance(seed,'duration/'+step)*420))));
    if(performance.now()-start>=duration)break;
    const [x,z]=(await page.locator('#preview').getAttribute('data-position')).split(',').map(Number);
    const blocked=await page.locator('#preview').getAttribute('data-move-block');
    const fromCenter=Math.hypot(x-center[0],z-center[1]);
    angle=fromCenter>17 ? Math.atan2(center[1]-z,center[0]-x)-.37
      : blocked ? angle+1.72+chance(seed,'turn/'+step)*.65 : chance(seed,'direction/'+step)*2*Math.PI;
    step++;
    await send('touchMove',angle);
  }
  const seconds=(performance.now()-start)/1000;
  await send('touchEnd',0);
  const frames=await page.evaluate(()=>{
    window.recordWalk=false;
    return window.walkFrames;
  });
  assert(frames.length>65,`${name} needs at least 65 rendered samples`);
  const timeline=frames.slice(0,-1).filter(frame=>frame.t>frames[0].t+260&&frame.t<frames.at(-1).t-150);
  const unexpectedStops=[], obstacles={}, surfaces=new Set();
  let blockedRun=false;
  for(const frame of timeline) {
    assert(!frame.panel,`${name} interrupted by ${frame.panel}`);
    const coordinates=frame.position.split(',').map(Number);
    const obstacle=terrainObstacle(...coordinates);
    if(obstacle) {
      // The HUD publishes coordinates rounded to centimetres.
      const hasFreeNeighbor=[-.009,0,.009].some(dx=>[-.009,0,.009].some(dz=>!terrainObstacle(coordinates[0]+dx,coordinates[1]+dz)));
      assert(hasFreeNeighbor,`${name} passed into ${obstacle} at ${frame.position}`);
    }
    if(frame.walking==='true')surfaces.add(frame.ground);
    if(!frame.moveBlock&&frame.walking!=='true')unexpectedStops.push(frame.position);
    if(frame.moveBlock&&!blockedRun)obstacles[frame.moveBlock]=(obstacles[frame.moveBlock]??0)+1;
    blockedRun=Boolean(frame.moveBlock);
  }
  const meters=Number(frames.at(-1).meters)-Number(frames[0].meters);
  assert.equal(unexpectedStops.length,0,`${name} unexpected stops: ${unexpectedStops.join(' | ')}`);
  assert(meters>65&&surfaces.has('grass')&&surfaces.has('paved'),`${name} did not cover grass and paved ground`);
  const result={area:name,seconds:+seconds.toFixed(2),meters:+meters.toFixed(2),
    frames:timeline.length,surfaces:[...surfaces].sort(),actualObstacleContacts:obstacles,unexpectedStops:unexpectedStops.length};
  console.log(JSON.stringify(result));
  await page.close();
  return result;
}

try {
  const routes=[
    await roam('고려대 세종캠퍼스',[12.1,-92.4],41),
    await roam('모과빛 원룸 골목',[-29.5,-48.0],179),
  ];
  assert.deepEqual(errors,[]);
  await mkdir(out,{recursive:true});
  await writeFile(new URL('browser-check.json',out),JSON.stringify(routes,null,2)+'\n');
}finally{
  await browser.close();
}
