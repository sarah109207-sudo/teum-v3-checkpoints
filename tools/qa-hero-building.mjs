import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { depthPatch } from '../neighborhood-preview/depth-state.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { contractEntry } from '../neighborhood-preview/settlement-route.mjs';
import { haedeunTextureBytes } from '../neighborhood-preview/hero-building.mjs';
import { serveBuild } from './local-build-server.mjs';

const review=new URL('../reviews/hero-building/',import.meta.url);
const key='teum.chapter1.test.v1';
const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(process.argv[2]??'dist');
const start=startSettlement(activateDiary(startChapter({seed:35,date:'2026-12-02',profile:{housing:'월세'}})));
const outside=settlementPatch({...start,place:'street',
  story:{...start.story,openingSeen:true,charged:true}},{phase:'walk-contract',remaining:5800,choice:'go'});
const shots={
  far:{at:[-18.5,2.3],turn:1.91,zoom:.95},
  near:{at:[-23.15,3.25],turn:2.18,zoom:1.36,pitch:36},
};

async function open(browser,detail,{at=shots.near.at,low=false,reduced=true,time=3}={}) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:low?1.25:3,
    isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:reduced?'reduce':'no-preference'});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  if(low) {
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    await cdp.send('Emulation.setHardwareConcurrencyOverride',{hardwareConcurrency:6});
    await page.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{get:()=>4}));
  }
  const raw=writeSave(depthPatch({...outside,position:at},{time}));
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key,raw});
  await page.goto(app.url+'?test=1'+(detail===null?'':'&detail='+detail));
  await page.waitForFunction(()=>window.portraitAudit?.villaFrame().settled);
  return {page,errors};
}

const frame=page=>page.evaluate(()=>window.portraitAudit.villaFrame());
const orient=(page,shot)=>page.evaluate(shot=>window.portraitAudit.villaCamera(shot),shot);
const snap=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',review)),scale:'css'});

async function performanceSample(page) {
  return page.evaluate(()=>new Promise(resolve=>{
    requestAnimationFrame(start=>{
      let previous=start,delay=[],stats=[];
      function sample(now) {
        delay.push(now-previous);previous=now;
        if(delay.length%8===1)stats.push(window.portraitAudit.villaFrame());
        if(now-start<6000){requestAnimationFrame(sample);return;}
        const sorted=[...delay].sort((a,b)=>a-b);
        const average=key=>Math.round(stats.reduce((sum,entry)=>sum+entry[key],0)/stats.length);
        resolve({fps:delay.length*1000/(now-start),p95FrameMs:sorted[Math.floor(sorted.length*.95)],
          slowestFps:1000/sorted.at(-1),calls:average('calls'),triangles:average('triangles'),
          textures:Math.max(...stats.map(sample=>sample.textures)),buffer:stats.at(-1).buffer,
          ratio:stats.at(-1).ratio,css:stats.at(-1).css,dpr:stats.at(-1).dpr,
          antialias:stats.at(-1).antialias,gpu:stats.at(-1).gpu,frames:delay.length});
      }
      requestAnimationFrame(sample);
    });
  }));
}

let browser;
try {
  browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
    args:process.env.TEUM_SOFTWARE==='1'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--enable-webgl','--ignore-gpu-blocklist']});
  await mkdir(review,{recursive:true});
  const captures={},stats={};
  for(const detail of [0,1]) {
    const {page,errors}=await open(browser,detail);
    for(const [distance,shot] of Object.entries(shots)) {
      await page.evaluate(([x,z])=>window.portraitAudit.guidancePosition({x,z}),shot.at);
      await orient(page,shot);
      await page.waitForFunction(show=>window.portraitAudit.villaFrame().detail===show,!!detail);
      await page.waitForTimeout(600);
      const info=await frame(page);
      assert.equal(info.approach,0,'reduced motion disables the approach camera');
      assert(info.ratio>=1.25&&info.ratio<=2);
      captures[distance]??=[];
      captures[distance].push(info);
      await snap(page,distance+'-detail-'+detail);
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
  for(const [distance,[before,after]] of Object.entries(captures)) {
    assert.deepEqual(before.eye,after.eye,distance+' camera');
    assert.equal(before.fov,after.fov);
    assert.deepEqual(before.position,after.position);
  }
  for(const detail of [0,1,1,0]) {
    const {page,errors}=await open(browser,detail,{low:true});
    await orient(page,shots.near);
    await page.waitForFunction(show=>window.portraitAudit.villaFrame().detail===show,!!detail);
    await page.waitForTimeout(800);
    const sample=await performanceSample(page);
    (stats[detail]??=[]).push(sample);
    console.log('detail='+detail,JSON.stringify(sample));
    assert.deepEqual(errors,[]);
    await page.close();
  }
  const beyondApproach=[-17.0,2.25];
  const motion=await open(browser,null,{at:beyondApproach,reduced:false,time:0});
  await orient(motion.page,shots.far);
  assert.equal((await frame(motion.page)).approach,0);
  assert((await frame(motion.page)).detail,'detailed exterior is the default');
  await motion.page.evaluate(([x,z])=>window.portraitAudit.guidancePosition({x,z}),shots.near.at);
  await motion.page.waitForFunction(()=>window.portraitAudit.villaFrame().approach>.96);
  const near=await frame(motion.page);
  await motion.page.evaluate(([x,z])=>window.portraitAudit.guidancePosition({x,z}),beyondApproach);
  await motion.page.waitForFunction(()=>window.portraitAudit.villaFrame().approach<.03);
  const far=await frame(motion.page);
  assert.equal(near.yaw,far.yaw,'approach does not rotate the camera');
  assert.deepEqual(motion.errors,[]);
  await writeFile(new URL('measurements.json',review),
    JSON.stringify({captures,stats,camera:{near,far},haedeunTextureBytes},null,2)+'\n');
  console.log('Four matched frames, DPR, default detail, vicinity camera and reduced motion checks passed.');
} finally {
  await browser?.close();app.close();
}
