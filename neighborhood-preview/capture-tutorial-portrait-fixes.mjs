import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter, writeSave, readSave } from './chapter.mjs';
import { activateDiary } from './diary-state.mjs';
import { tutorialStart, tutorialRecord } from './tutorial.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const local=new URL('./dist/index.html',import.meta.url);
const out=new URL('../reviews/tutorial-portrait-fixes/',import.meta.url);
await mkdir(out,{recursive:true});
const errors=[];
const watch=page=>page.on('pageerror',error=>errors.push(error.message));
const screenshot=(page,name,options={})=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css',animations:'disabled',...options});
const coach=page=>page.locator('#coach');
const act=(page,name,value)=>page.locator(`#overlays [data-action="${name}"]${value?`[data-value="${value}"]`:''}`);
const overlay=(page,name)=>page.locator(`#overlays[data-kind="${name}"]`);
const hide=page=>coach(page).waitFor({state:'hidden'});
const show=(page,step)=>page.locator(`#coach[data-lesson="${step}"]`).waitFor();
const save=page=>page.evaluate(()=>localStorage.getItem('teum.chapter1.v1')).then(readSave);

try {
  let initial=activateDiary(startChapter({date:'2026-11-26',seed:17}));
  initial=tutorialStart(initial);
  for(const event of ['desk','diary-restored','door'])initial=tutorialRecord(initial,event);
  initial={...initial,place:'street',story:{...initial.story,openingSeen:true,charged:true}};
  const game=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  game.setDefaultTimeout(24000);watch(game);
  await game.addInitScript(raw=>localStorage.setItem('teum.chapter1.v1',raw),writeSave(initial));
  await game.goto(process.env.TEUM_PREVIEW_URL??local.href);
  await show(game,'orbit');
  await game.locator('#actions [data-chapter="target"][data-value="landlord"]').tap();
  await overlay(game,'dialogue').waitFor();await hide(game);
  const portrait=game.locator('.dialogue-portrait[data-model="ProjectedCast:landlord"][data-speaker="landlord"]');
  await portrait.waitFor();
  await portrait.locator('canvas').evaluate(canvas=>new Promise(resolve=>{
    const ready=()=>{
      const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      const foreground=pixels[4*(116*canvas.width+112)];
      if(pixels[3]>0&&foreground!==pixels[0])resolve();
      else requestAnimationFrame(ready);
    };
    ready();
  }));
  assert.deepEqual((await save(game)).depth.tutorial.skippedLessons,['orbit']);
  await screenshot(game,'01-landlord-dialogue');
  await act(game,'next-line').tap();
  await overlay(game,'depth-present').waitFor();await hide(game);
  await game.keyboard.press('Escape');
  await show(game,'card');
  await game.locator('#map-button').tap();
  await overlay(game,'map').waitFor();await hide(game);
  await game.locator('#overlays .close').tap();
  await show(game,'map');
  assert.deepEqual((await save(game)).depth.tutorial.skippedLessons,['orbit','card','log']);
  await game.close();

  const gallery=await browser.newPage({viewport:{width:858,height:1220},deviceScaleFactor:1});
  gallery.setDefaultTimeout(24000);watch(gallery);
  await gallery.goto(new URL('cast-review.html',local).href);
  await gallery.locator('html[data-ready="true"]').waitFor();
  const stats=await gallery.locator('#cast article').evaluateAll(tiles=>tiles.map(tile=>{
    const canvas=tile.querySelector('canvas'), context=canvas.getContext('2d');
    const {width,height}=canvas,{data}=context.getImageData(0,0,width,height);
    const background=[...data.slice(0,4)].join(',');
    let changed=0;
    for(let i=0;i<data.length;i+=4) {
      if(data[i]!==data[0]||data[i+1]!==data[1]||data[i+2]!==data[2])changed++;
    }
    return {id:tile.dataset.npc,model:tile.querySelector('.dialogue-portrait').dataset.model,background,
      topClean:Array.from({length:width*12},(_,i)=>i*4).every(i=>
        data[i]===data[0]&&data[i+1]===data[1]&&data[i+2]===data[2]&&data[i+3]===data[3]),
      fill:changed/(width*height),frame:canvas.toDataURL()};
  }));
  assert.equal(stats.length,16);
  assert.equal(new Set(stats.map(item=>item.frame)).size,16);
  for(const item of stats) {
    assert(item.topClean,item.id+' has stray geometry above the head');
    assert(Number(item.background.split(',').at(-1))===255,item.id);
    assert(item.fill>.08&&item.fill<.86,item.id+': '+item.fill);
  }
  assert(stats.every(item=>item.model.startsWith('ProjectedCast:')));
  await screenshot(gallery,'02-npc-portraits',{fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('390px landlord scene: orbit bypass, modal visibility, card and map return checked.');
  console.log('16 distinct portraits: shared game renderer, isolated subject, solid background checked.');
} finally {await browser.close();}
