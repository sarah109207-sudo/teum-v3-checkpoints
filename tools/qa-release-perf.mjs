import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { serveBuild } from './local-build-server.mjs';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';

const [directory,label]=process.argv.slice(2);
assert(directory&&['before','after'].includes(label),'Usage: node tools/qa-release-perf.mjs BUILD_DIRECTORY before|after');
const host=await serveBuild(directory);
const {url}=host;
const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const cases=[];
try {
  for(let i=0;i<2;i++) {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,
      serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200_000,
      uploadThroughput:93_750,connectionType:'cellular4g'});
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    await cdp.send('Emulation.setHardwareConcurrencyOverride',{hardwareConcurrency:6});
    let game=startChapter({seed:42,date:'2026-11-26'});
    game={...game,place:'street',story:{...game.story,openingSeen:true,charged:true}};
    await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.v1',raw),writeSave(game));
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:100000});
    await page.locator('#preview[data-renderer=three-webgl][data-frame-ms][data-player-model=unified-clay]').waitFor({timeout:110000});
    await page.locator('#app-loading').waitFor({state:'hidden',timeout:15000});
    const measure=()=>page.evaluate(()=>{
      const navigation=performance.getEntriesByType('navigation')[0];
      const bytes=navigation.encodedBodySize+performance.getEntriesByType('resource').reduce((total,entry)=>total+entry.encodedBodySize,0);
      return {seconds:performance.now()/1000,bytes};
    });
    const first=await measure();
    if(label==='after')await page.waitForFunction(()=>performance.getEntriesByType('resource')
      .some(entry=>/\/assets\/atlas-web-/.test(entry.name)),{},{timeout:45000});
    await page.waitForTimeout(2500);
    const {bytes:settledBytes}=await measure();
    await page.keyboard.down('ArrowUp');
    const fps=await page.evaluate(()=>new Promise(resolve=>{
      let start=null,frames=0;
      function frame(time) {
        start??=time;
        frames++;
        const elapsed=time-start;
        if(elapsed>=5000)resolve((frames-1)*1000/elapsed);
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }));
    await page.keyboard.up('ArrowUp');
    assert.deepEqual(errors,[]);
    cases.push({...first,settledBytes,fps});
    console.log(label,i+1,JSON.stringify(cases.at(-1)));
    await page.close();
  }
  const output=new URL('../reviews/release-prep/',import.meta.url);
  await mkdir(output,{recursive:true});
  await writeFile(new URL(label+'.json',output),JSON.stringify(cases,null,2)+'\n');
} finally {await browser.close();host.close();}
