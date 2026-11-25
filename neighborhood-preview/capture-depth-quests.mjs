import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chance } from '../simulation/rules.mjs';
import { complete, questDecision, startChapter, writeSave } from './chapter.mjs';
import { byPlace } from './town.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const address=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const output=new URL('../reviews/design-depth/',import.meta.url);
await mkdir(output,{recursive:true});
const act=(page,name,value='')=>page.locator(`[data-action="${name}"][data-value="${value}"]`);
const kind=(page,name)=>page.locator(`#overlays[data-kind="${name}"]`).waitFor();
const capture=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',output)),scale:'css'});
const errors=[];

async function open(game) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  page.setDefaultTimeout(17000);
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  game={...game,story:{...game.story,openingSeen:true,charged:true}};
  await page.addInitScript(raw=>localStorage.setItem('teum.chapter1.v1',raw),writeSave(game));
  await page.goto(address);
  return page;
}

try {
  let professor=startChapter({profile:{department:'business'},date:'2026-11-25',seed:21});
  professor=complete(questDecision(professor,'q1','accepted'),'q1','clerk');
  professor=questDecision(professor,'q4','accepted');
  professor={...professor,place:'business',position:[byPlace.business.doorX,byPlace.business.doorZ]};
  const page=await open(professor);
  await page.locator('#actions [data-value="prof"]').tap();
  await kind(page,'depth-route');
  await capture(page,'02-career-route');
  await act(page,'depth-pick-route','grad').tap();
  await kind(page,'dialogue');
  await page.locator('[data-action="close"]').tap();
  await page.locator('#phone').tap();
  await act(page,'depth-log').tap();
  await kind(page,'depth-log');
  await capture(page,'02-quest-main');
  await act(page,'depth-log-tab','side').tap();
  await capture(page,'02-quest-side');
  await page.locator('[data-action="close"]').tap();
  await act(page,'depth-day').tap();
  await capture(page,'02-day-slots');
  await page.locator('[data-action="close"]').tap();
  await act(page,'phone-tab','messages').tap();
  await act(page,'depth-developer').tap();
  await act(page,'depth-risk').tap();
  await capture(page,'02-risk-table');
  await page.close();

  const seed=Array.from({length:50},(_,i)=>i+1).find(x=>chance(x,'accident/0')<.08&&chance(x,'impact/1')>.065);
  const state=startChapter({date:'2026-11-25',seed});
  const lane=await open({...state,place:'street',position:[byPlace.campus.doorX+3,byPlace.campus.doorZ+1]});
  await lane.evaluate(()=>new Promise((resolve,reject)=>{
    const root=document.querySelector('#preview');
    const deadline=setTimeout(()=>{observer.disconnect();reject(new Error('No collision on the seeded lane.'));},14000);
    const ready=()=>{clearTimeout(deadline);observer.disconnect();resolve();};
    const observer=new MutationObserver(()=>{
      if(root.dataset.impact==='ragdoll')ready();
    });
    if(root.dataset.impact==='ragdoll')ready();
    else observer.observe(root,{attributes:true,attributeFilter:['data-impact']});
  }));
  await lane.waitForTimeout(230);
  await capture(lane,'02-ragdoll');
  await kind(lane,'hospital');
  await lane.close();
  assert.deepEqual(errors,[]);
  console.log('390px quest log, professor choice, day counter, risk table and traffic recovery captured.');
} finally{await browser.close();}
