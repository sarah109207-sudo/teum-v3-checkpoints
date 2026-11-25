import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter, writeSave } from './chapter.mjs';
import { acceptHelmetTask, collectHelmet, hireScooter } from './mobility.mjs';
import { streetAt } from './street-access.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const address=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const out=new URL('./dist/street-safety-check/',import.meta.url);
await mkdir(out,{recursive:true});
const errors=[];
const preview=page=>page.locator('#preview');
const shot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css',animations:'disabled'});

async function open(where,riding=false) {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(22000);
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  const initial=startChapter({profile:{license:'원동기'},seed:2,date:'2026-11-25'});
  let state={...initial,place:'street',position:where,story:{...initial.story,openingSeen:true,charged:true}};
  if (riding) state=hireScooter(collectHelmet(acceptHelmetTask(state)),true);
  await page.addInitScript(raw=>{
    if (!localStorage.getItem('teum.chapter1.v1')) localStorage.setItem('teum.chapter1.v1',raw);
    window.testHornStarts=0;
    const original=AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator=function() {
      const tone=original.call(this), start=tone.start;
      tone.start=function(...args) {
        if (tone.type==='triangle') window.testHornStarts++;
        return start.apply(this,args);
      };
      return tone;
    };
  },writeSave(state));
  await page.goto(address);
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.detailedBuildings)>0);
  await page.locator('#map-intro').waitFor({state:'hidden'});
  return page;
}

async function stopAt(page,key,attribute,value=null) {
  await page.evaluate(({key,attribute,value})=>{
    const root=document.querySelector('#preview');
    const observer=new MutationObserver(()=>{
      const match=value===null ? root.hasAttribute(attribute)
        : value===false ? !root.hasAttribute(attribute) : root.getAttribute(attribute)===value;
      if (!match) return;
      window.dispatchEvent(new KeyboardEvent('keyup',{key}));
      observer.disconnect();
    });
    observer.observe(root,{attributes:true,attributeFilter:[attribute]});
  },{key,attribute,value});
  await page.keyboard.down(key);
}

try {
  const walk=await open([18.5,-90.75]);
  assert.equal(await preview(walk).getAttribute('data-street-surface'),'sidewalk');
  assert.equal(await preview(walk).getAttribute('data-road-warning'),null);
  await stopAt(walk,'ArrowRight','data-road-warning');
  await walk.locator('#preview[data-road-warning]').waitFor();
  await walk.keyboard.up('ArrowRight');
  await walk.waitForFunction(()=>getComputedStyle(document.querySelector('#road-edge')).opacity==='1');
  await walk.waitForFunction(()=>Number(document.querySelector('#preview').dataset.hornCount)>0,{},{timeout:22000});
  const hornStarts=await walk.evaluate(()=>window.testHornStarts);
  assert.equal(hornStarts,2);
  await shot(walk,'01-road-warning');
  await stopAt(walk,'ArrowLeft','data-road-warning',false);
  await walk.locator('#preview:not([data-road-warning])').waitFor();
  await walk.keyboard.up('ArrowLeft');
  assert.equal(await preview(walk).getAttribute('data-road-warning'),null);
  await walk.close();

  const pm=await open([19.25,-90.75],true);
  assert.equal(await preview(pm).getAttribute('data-transport'),'scooter');
  await stopAt(pm,'ArrowLeft','data-street-surface','sidewalk');
  await pm.locator('#preview[data-street-surface="sidewalk"]').waitFor();
  await pm.keyboard.up('ArrowLeft');
  const [x,z]=(await preview(pm).getAttribute('data-position')).split(',').map(Number);
  assert.equal(streetAt(x,z).type,'sidewalk');
  assert.equal(await preview(pm).getAttribute('data-road-warning'),null);
  assert.equal(await preview(pm).getAttribute('data-transport'),'scooter');
  await shot(pm,'02-sidewalk-ride');
  assert.deepEqual(errors,[]);
  await writeFile(new URL('browser-check.json',out),JSON.stringify({width:390,hornStarts,rodeOnSidewalk:[x,z]},null,2)+'\n');
  console.log('390px: carriageway tint, two-note horn, returning to the sidewalk and riding over the curb passed.');
} finally {
  await browser.close();
}
