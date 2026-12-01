import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary,diaryPatch } from '../neighborhood-preview/diary-state.mjs';
import { settlementPatch,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { doorApproach } from '../neighborhood-preview/safe-guidance.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';

const [directory='dist',label='after',runs='2']=process.argv.slice(2);
assert(['before','after'].includes(label));
const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const backend=process.env.TEUM_RENDER_GPU??'hardware';
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,args:backend==='hardware'?
  ['--enable-webgl']:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const host=await serveBuild(directory);
const output=new URL('../reviews/mobile-render-clarity/',import.meta.url);
await mkdir(output,{recursive:true});
const {x,z}=doorApproach(byPlace.office);
const chapter=startSettlement(activateDiary(startChapter({seed:24,date:'2026-11-29'})));
const state=settlementPatch(diaryPatch({...chapter,place:'street',position:[x,z],
  story:{...chapter.story,openingSeen:true,charged:true}},{fragments:[1]}),{phase:'done'});
const cases=[];

const canvasDetails=()=>{
  const cvs=document.querySelector('#world canvas'),rect=cvs.getBoundingClientRect();
  const gl=cvs.getContext('webgl2'),gpu=gl.getExtension('WEBGL_debug_renderer_info');
  const d=document.querySelector('#preview').dataset;
  return {css:[rect.width,rect.height],canvas:[cvs.width,cvs.height],drawingBuffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
    dpr:devicePixelRatio,ratio:d.renderRatio?Number(d.renderRatio):cvs.width/rect.width,
    locked:d.renderCalibrated==='true',antialias:gl.getContextAttributes().antialias,samples:gl.getParameter(gl.SAMPLES),
    gpu:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),imageRendering:getComputedStyle(cvs).imageRendering,
    position:d.position,yaw:Number(d.orbit),pitch:d.cameraPitch};
};

try {
  for(const [mode,cores,ram,cpuRate] of [['chrome',12,8,1],['low',6,4,4]]) {
    for(let i=0;i<Number(runs);i++) {
      const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,
        isMobile:true,hasTouch:true,serviceWorkers:'block'});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpuRate});
      await cdp.send('Emulation.setHardwareConcurrencyOverride',{hardwareConcurrency:cores});
      await page.addInitScript(({raw,ram})=>{
        Object.defineProperty(navigator,'deviceMemory',{value:ram});
        localStorage.setItem('teum.chapter1.test.v1',raw);
        localStorage.setItem('teum.sound.v1','{"enabled":false}');
      },{raw:writeSave(state),ram});
      await page.goto(new URL('?test=1',host.url).href);
      await page.locator('#app-loading').waitFor({state:'hidden',timeout:60000});
      await page.locator('#preview[data-position][data-camera-yaw]').waitFor();
      const first=await page.evaluate(canvasDetails);
      if(backend==='hardware')assert(!/swiftshader|software/i.test(first.gpu),'use the same hardware WebGL in both builds');
      await page.waitForTimeout(4400);
      const initial=await page.evaluate(canvasDetails);
      assert.deepEqual(initial.css,[390,844]);
      if(!i)await page.screenshot({path:fileURLToPath(new URL(`${mode}-${label}.png`,output)),scale:'device'});

      await page.locator('#map-button').tap();
      await page.locator('[data-action=map-places]').tap();
      await page.locator('button[data-action=guide][data-value=station]').tap();
      await page.locator('[data-action=walk-guidance]').tap();
      await page.waitForFunction(()=>{
        const {guidance,walking,meters}=document.querySelector('#preview').dataset;
        return guidance==='moving'&&walking==='true'&&Number(meters)>1;
      },{},{timeout:25000});
      const motion=await page.evaluate(()=>new Promise(resolve=>{
        const root=document.querySelector('#preview'),canvas=document.querySelector('#world canvas');
        const gaps=[],widths=new Set(),turns=new Set(),start=Number(root.dataset.meters);
        const span=9000;
        let began,previous;
        function frame(now) {
          began??=now;
          if(previous!==undefined)gaps.push(now-previous);
          previous=now;
          widths.add(canvas.width);
          turns.add(root.dataset.orbit);
          if(now-began<span){requestAnimationFrame(frame);return;}
          const sorted=[...gaps].sort((a,b)=>a-b);
          resolve({fps:gaps.length*1000/(now-began),p95:sorted[Math.ceil(gaps.length*.95)-1],max:sorted.at(-1),
            gapsOver50:gaps.filter(ms=>ms>50).length,gapsOver100:gaps.filter(ms=>ms>100).length,frames:gaps.length,
            widths:[...widths],turns:[...turns],meters:Number(root.dataset.meters)-start});
        }
        requestAnimationFrame(frame);
      }));
      const after=await page.evaluate(canvasDetails);
      assert(motion.meters>3,`${mode}: actual walking frames required`);
      assert.equal(motion.turns.length,1,'walking should leave camera orbit unchanged');
      assert.deepEqual(errors,[]);
      if(label==='after') {
        assert(initial.locked&&after.locked,'the rendering budget settles after initial gameplay');
        assert(initial.ratio>=1.25&&initial.ratio<=2);
        assert(initial.antialias&&initial.samples>0);
        assert.deepEqual(motion.widths,[initial.canvas[0]],'the canvas must not change size while walking');
      }
      const sample={mode,cpuRate,cores,ram,first,initial,motion,after};
      cases.push(sample);
      console.log(JSON.stringify(sample));
      await page.close();
    }
  }
  await writeFile(new URL(`${label}.json`,output),JSON.stringify(cases,null,2)+'\n');
} finally {
  await browser.close();host.close();
}
