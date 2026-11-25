import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { complete, questDecision, quests, readSave, recruit, startChapter, writeSave } from './chapter.mjs';
import { acceptHelmetTask, collectHelmet, hireScooter, treatmentCost } from './mobility.mjs';
import { campusBuildings, walkPoint } from './town.mjs';
import { futureStory, recordScholarship, storyUpdate, threeYearsLater } from './story-state.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const url=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const out=new URL('../reviews/chapter-1-future-phone/',import.meta.url);
await mkdir(out,{recursive:true});
const errors=[],results={};
const press=(page,id,value)=>page.locator(`[data-action="${id}"]${value?`[data-value="${value}"]`:''}`).first().tap();
const world=(page,id)=>page.locator(`#actions [data-chapter="${id}"]`).first().tap();
const state=(place,position,seed=2,profile={})=>{
  const game=startChapter({date:'2026-11-25',seed,profile});
  return {...game,place,position:position??game.position,story:{...game.story,openingSeen:true,charged:true}};
};
const saved=async page=>readSave(await page.evaluate(()=>localStorage.getItem('teum.chapter1.v1')));

async function open(game) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  page.setDefaultTimeout(19000);
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  if(game)await page.addInitScript(raw=>{
    if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',raw);
  },writeSave(game));
  await page.goto(url);
  await page.locator('[data-renderer="three-webgl"]').waitFor();
  return page;
}
const shot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css',animations:'disabled'});
async function cityReady(page) {
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.detailedBuildings)>0);
  await page.locator('#map-intro').waitFor({state:'hidden'});
}
async function advanceLines(page,id) {
  const dialogue=page.locator('.dialogue-line');
  for(const [,line] of quests[id].done) {
    await dialogue.filter({hasText:line}).waitFor();
    await press(page,'next-line');
  }
}

try {
  const intro=await open();
  await intro.locator('#identity button[type="submit"]').tap();
  assert.equal(await intro.locator('#phone').isVisible(),false);
  await intro.locator('.cut-view[data-shot="1"]').waitFor();
  await press(intro,'next-shot');await press(intro,'next-shot');
  await intro.getByText('…어라?',{exact:true}).waitFor();
  await shot(intro,'01-what');
  for(let i=0;i<3;i++)await press(intro,'next-shot');
  const futureDate=await intro.locator('.cut-view .future-date').innerText();
  assert.equal(futureDate,threeYearsLater((await saved(intro)).brain.date).replaceAll('-','.'));
  await shot(intro,'02-lock');
  for(let i=0;i<5;i++)await press(intro,'next-shot');
  await intro.getByRole('heading',{name:'충전기 찾기'}).waitFor();
  await press(intro,'plug-phone');
  await intro.getByRole('heading',{name:'3년 뒤 내 폰'}).waitFor();
  assert.equal(await intro.locator('#phone').isVisible(),true);
  await press(intro,'future-tab','gallery');
  await intro.getByText('기록이 없는 계절').waitFor();
  await intro.close();results.opening={futureDate,charged:true};console.log('Opening, date, charging and mystery checked');

  for(const [name,file,dx,dz] of [['학술정보원','03-library',-4,11],['석원경상관','04-business',-4,10]]) {
    const building=campusBuildings.find(entry=>entry.name===name);
    const point=walkPoint(building.x+dx,building.z+dz);
    const city=await open(state('street',[point.x,point.z]));
    await cityReady(city);
    const label=city.locator('#building-labels span').filter({hasText:name});
    await label.waitFor();
    await shot(city,file);
    await city.locator('#map-button').tap();
    await city.locator('summary').filter({hasText:'캠퍼스 건물'}).tap();
    assert(await city.getByRole('button',{name,exact:true}).isVisible());
    await city.getByRole('button',{name,exact:true}).tap();
    assert(await city.locator('.map-shell svg text').filter({hasText:name}).isVisible());
    await city.close();
  }
  results.namedBuildings=['학술정보원','석원경상관']; console.log('Campus names checked on scene and map');

  const equipped=collectHelmet(acceptHelmetTask(state('street',[-33.95,-51.674761783],1,{license:'원동기'})));
  const patrol=await open(hireScooter(equipped,true));
  await cityReady(patrol);
  assert.equal(await patrol.locator('#preview').getAttribute('data-street-surface'),'road');
  await patrol.keyboard.down('ArrowRight');
  await patrol.locator('#overlays[data-kind="patrol"]').waitFor();
  await patrol.keyboard.up('ArrowRight');
  const stopped=await saved(patrol);
  assert.equal(stopped.mobility.notice.total,30000);
  assert.equal(stopped.mobility.notice.zone,'sidewalk');
  await shot(patrol,'05-pavement-fine');await patrol.close();
  results.pavementFine=stopped.mobility.notice.total;console.log('Scooter traversed the curb and the actual patrol applied the pavement fine');

  const road=await open(state('street',[21.259213178,-101.656462952],10));
  await road.locator('#overlays[data-kind="hospital"]').waitFor({timeout:28000});
  const injured=await saved(road);
  assert.equal(injured.mobility.hours,12);
  assert.equal(injured.brain.money.balance,287400-treatmentCost);
  await shot(road,'06-hospital');
  await road.reload();
  assert.equal((await saved(road)).brain.money.balance,injured.brain.money.balance);
  await press(road,'leave-hospital');
  await road.locator('#overlays[data-kind="glitch"]').waitFor();
  await road.getByRole('heading',{name:'3년 뒤 내 폰'}).waitFor();
  await road.getByText('치료를 받은 날의 기록이 바뀌었어요.').waitFor();
  await road.close();
  results.roadAccident={hours:injured.mobility.hours,cost:treatmentCost,reloadsSafely:true};
  console.log('Real traffic exposure triggered an accident, the saved hospital and the resulting phone record');

  const clerk=await open(questDecision(state('office'),'q1','accepted'));
  await world(clerk,'target');
  await clerk.locator('#overlays[data-kind="dialogue"]').waitFor();
  const activeGlitch=clerk.locator('#overlays[data-kind="glitch"]');
  const freezeGlitch=activeGlitch.waitFor().then(async()=>{
    await activeGlitch.evaluate(overlay=>{
      for(const animation of overlay.getAnimations({subtree:true})) {
        if(!['signal-replace','signal-delete'].includes(animation.animationName))continue;
        animation.pause();
        animation.currentTime=520;
      }
    });
    await clerk.screenshot({path:fileURLToPath(new URL('07-quest-glitch.png',out)),scale:'css'});
  });
  try {
    await Promise.all([advanceLines(clerk,'q1'),freezeGlitch]);
  } catch(error) {
    console.error('Quest state', (await saved(clerk)).status, await clerk.locator('#overlays').innerText());
    throw error;
  }
  await clerk.locator('#overlays[data-kind="card"]').waitFor();
  assert.equal(futureStory(await saved(clerk)).meters.home,1);
  await clerk.close();
  results.questGlitch=true;console.log('Quest completion applied the changed future notification');

  let final=state('hall');
  for(const [id,target] of [['q1','clerk'],['q4','prof'],['q2','bus'],['q3','cboard']]) {
    final=complete(questDecision(final,id,'accepted'),id,target);
  }
  final=recordScholarship(final,'yes');
  final={...final,story:storyUpdate({...final.story,deposit:true},'yuri_deposit')};
  final=recruit(recruit(questDecision(final,'q5','accepted'),'minji'),'taeo');
  const ending=await open(final);
  await world(ending,'target');await advanceLines(ending,'q5');
  await ending.locator('#overlays[data-kind="card"]').waitFor();
  await press(ending,'finish-card');
  if(await ending.locator('[data-action="after-level"]').isVisible())await press(ending,'after-level');
  await ending.getByText('1장 전후 비교').waitFor();
  assert.equal(await ending.locator('.meter-old').count(),4);
  await shot(ending,'08-ending');
  for(let i=0;i<3;i++)await press(ending,'ending-next');
  assert.equal((await saved(ending)).story.chapter2,true);
  assert(await ending.getByText('2장 \'종강\'이 해금됩니다.').isVisible());
  results.ending=futureStory(await saved(ending)).meters;
  await press(ending,'phone-tab','future');
  await ending.getByText('사장님 연락 안 받음. 석 달치 알바비 못 받았어…').waitFor();
  await press(ending,'future-tab','memo');
  await ending.getByText('고마워. 근데 아직 하나 남았어').waitFor();
  await ending.close();
  assert.deepEqual(errors,[]);
  await writeFile(new URL('browser-check.json',out),JSON.stringify(results,null,2)+'\n');
  console.log('390px captures and game checks passed');
} finally {
  await browser.close();
}
