import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {serveBuild} from './local-build-server.mjs';
import {finalReview,feelReview,playThirdV2,playFinal,storyControls} from './qa-v2-story-steps.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const results=[];
await mkdir(finalReview,{recursive:true});
const captureFeel=process.env.TEUM_FINISH_FEEL==='1';
if(captureFeel)await mkdir(feelReview,{recursive:true});
try {
  for(const mode of ['flyer','none','ending']) {
    const page=await browser.newPage({viewport:{width:390,height:mode==='ending'&&captureFeel?650:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
      serviceWorkers:'block',reducedMotion:captureFeel&&mode==='none'?'reduce':'no-preference'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(25000);
    try {
      await page.addInitScript(mode=>{
        if(mode==='flyer')Object.defineProperty(navigator,'share',{value:async data=>{window.sharedPhone=data;}});
        if(mode==='ending')Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.sharedPhone=text;}}});
      },mode);
      const chapter=mode==='ending'?'ending':'3';
      const key='teum.chapter3.test.v2.'+chapter+(mode==='none'?'.no-flyer':'');
      const access='abcdefhi0987654321';
      await page.goto(new URL('?test=1&chapter='+chapter+(mode==='none'?'&no_flyer=1':'')+
        (mode==='ending'?'#share='+access:''),app.url).href);
      await page.locator('#app-loading').waitFor({state:'hidden'});
      const result=mode==='ending'?await playFinal(page,{key,copy:true,expectedUrl:new URL('/?_vercel_share='+access+'#share='+access,app.url).href}):
        await playThirdV2(page,{key,withFlyer:mode==='flyer',career:mode==='none'?'grad':'job',capture:mode==='flyer'&&!captureFeel,reload:mode==='none',
          feel:mode==='flyer'&&captureFeel,reduceMotion:mode==='none'&&captureFeel});
      await page.reload();
      await storyControls(page).heading('다음 사람에게');
      assert.equal(await page.getByRole('button',{name:'볼래',exact:true}).count(),0);
      results.push({mode,...result});
    } finally {
      if(errors.length)console.error(errors);
      assert.deepEqual(errors,[]);
      await page.close();
    }
  }
  console.log(JSON.stringify(results));
} finally {await browser.close();await app.close();}