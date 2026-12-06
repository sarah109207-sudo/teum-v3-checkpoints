import {markIntroSeen} from './intro-fixture.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'../qa/ch1-onboarding');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/chapter-one-guide/',import.meta.url),errors=[];
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
  reducedMotion:'reduce',serviceWorkers:'block'});
const root=page.locator('#preview'),key='teum.chapter1.test.v1';
const sheet=page.locator('#overlays'),panel=kind=>page.locator(`#overlays[data-kind="${kind}"]`);
const action=(name,value)=>page.locator(`#overlays [data-action="${name}"]${value===undefined?'':`[data-value="${value}"]`}`).first();
const tap=(name,value)=>action(name,value).tap();
const photo=name=>page.screenshot({path:fileURLToPath(new URL(name,out)),scale:'css',animations:'disabled'});
const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const street=()=>page.locator('#preview:not([data-view="inside"])').waitFor();
const follow=page.locator('#follow-route');
const diaryIds=['d1_yuri_deposit','d2_loan','d3_career'];
const searchNames=['전입신고 안 하면 보증금','국가장학금 마감 지나면','교수님 면담 예약'];

async function roomItem(id) {
  const item=page.locator(`#room-actions:not([data-intro]) [data-room-action="${id}"]`);
  await item.waitFor();
  if(await item.getAttribute('aria-expanded')!=='true')await item.tap();
  await page.locator(`#room-actions:not([data-intro]) [data-room-action="${id}"][data-expanded]`).tap();
}

async function diaryPhone() {
  if(!await panel('phone').count()) {
    if(await sheet.getAttribute('data-kind'))await tap('close');
    await page.locator('#phone').tap();
  }
  if(await action('phone-tab','future').count()&&!await action('future-tab','home').count()&&!await action('future-tab','diary').count())await tap('phone-tab','future');
  if(!await page.locator('.spine-diary-list').count())await tap('future-tab','diary');
}

async function diaryQuest(id) {
  await diaryPhone();
  const row=page.locator(`.spine-diary-row[data-entry="${id}"]`);
  if(!await row.count()) {await tap('future-tab','home');await tap('future-tab','diary');}
  if(await row.getAttribute('data-locked')==='true')await tap('diary-restore',id);
  await tap('diary-quest',id);
}

async function followGoal(retries=0) {
  if(await panel('guidance-help').count()) {await tap('guidance-help','go');return;}
  if(await follow.getAttribute('aria-pressed')!=='true')await follow.tap();
  const loading=page.locator('#overlays[data-kind=guidance-loading]');
  await loading.waitFor({state:'hidden',timeout:55000});
  const speed=page.locator('#follow-speed');
  if(await speed.isVisible())await speed.tap({timeout:1500}).catch(()=>{});
  try {
    await page.waitForFunction(()=>!document.querySelector('#follow-route').matches('[aria-pressed=true]')&&
      document.querySelector('#overlays').dataset.kind!=='guidance-loading',null,{timeout:65000});
  } catch(error) {
    console.error('route',await page.evaluate(()=>window.portraitAudit.guidanceTrip()));throw error;
  }
  if(await panel('guidance-help').count())await tap('guidance-help','go');
  if(retries<2&&await panel('guidance-alternative').count()&&await action('guidance-alternative','retry').count()) {
    await tap('guidance-alternative','retry');await followGoal(retries+1);return;
  }
  assert.equal(await panel('guidance-alternative').count(),0);
  assert.equal(await panel('map').count(),0);
}

async function travel(step,id) {
  console.log(`${id} ${step}`);
  await tap('diary-visit',step);
  if(await sheet.getAttribute('data-kind'))return;
  if(await follow.isVisible())await followGoal();
  if(step==='bed') {
    if(await root.getAttribute('data-room')!=='true') {
      const room=page.locator('#actions button[data-chapter=depth-room]:visible');
      if(!await room.count())await page.locator('#actions button[data-chapter=enter]:visible').tap();
      await room.tap();
    }
    return;
  }
  const target=page.locator(`button[data-chapter=diary-scene][data-value="${id}:${step}"]:visible`);
  if(!await target.count()) {
    await page.locator('#actions button[data-chapter=enter]:visible').tap();
    if(await panel('counter-ticket').count())await panel('counter-ticket').waitFor({state:'hidden'});
  }
  await target.tap();
}

async function dialogue() {
  for(let line=0;line<12&&await panel('dialogue').count();line++)await tap('next-line');
  assert.equal(await panel('dialogue').count(),0);
}

let checkpoint='identity';
try {
  await mkdir(out,{recursive:true});
  page.setDefaultTimeout(23000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    window.visitedTeum=[];
    window.teumTravelModes=[];
    const initialize=()=>{
      const overlay=document.querySelector('#overlays');
      new MutationObserver(()=>{if(overlay.dataset.kind)window.visitedTeum.push(overlay.dataset.kind);})
        .observe(overlay,{attributes:true,attributeFilter:['data-kind']});
      const world=document.querySelector('#preview');
      new MutationObserver(()=>window.teumTravelModes.push(world.dataset.transport))
        .observe(world,{attributes:true,attributeFilter:['data-transport']});
    };
    document.addEventListener('DOMContentLoaded',initialize,{once:true});
  });
  await markIntroSeen(page);
  await page.goto(new URL('?test=1',host.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.evaluate(()=>window.portraitAudit.guideRate(3));
  assert.equal(await state(),null);
  await page.locator('#identity button[type=submit]').tap();await tap('skip-opening');
  checkpoint='first diary';
  await roomItem('desk');
  await page.locator('#phone').tap();
  await tap('future-tab','diary');await tap('diary-restore',diaryIds[0]);
  assert.equal((await state()).depth.diary.charge,5);
  await tap('close');await roomItem('door');await street();
  const coach=page.locator('#coach [data-coach=skip]');
  if(await coach.isVisible())await coach.tap();
  assert.equal(await page.locator('#map-button').isVisible(),false);
  assert(await page.locator('#minimap').isVisible());
  assert.equal(await page.locator('#run').isVisible(),false);
  assert.equal(await page.locator('#status-rail [data-stat=energy]').isVisible(),false);
  await photo('01-chapter-one-locked.png');

  checkpoint='retreat and arrows';
  await diaryQuest(diaryIds[0]);
  await tap('diary-visit','rumor');
  if(await panel('dialogue').count())await dialogue();
  if(await panel('diary-quest').count())await tap('close');
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.groundArrows)>1);
  await photo('02-ground-arrows.png');
  await page.keyboard.down('a');
  try {
    await panel('guidance-help').waitFor();
  } finally {await page.keyboard.up('a');}
  await photo('03-go-direct.png');
  const before=await state();await tap('guidance-help','go');
  const after=await state();
  assert.deepEqual(after.brain.money,before.brain.money);assert.equal(after.depth.time,before.depth.time);
  assert.equal(after.depth.guidancePrompts.length,1);

  for(const [index,id] of diaryIds.entries()) {
    checkpoint=id+' rumor';
    await diaryQuest(id);
    if(!((await state()).depth.diary.rows[id]?.rumor)) {
      await travel('rumor',id);await dialogue();
    }
    for(const step of ['person','board']) {
      checkpoint=id+' '+step;
      await travel(step,id);await dialogue();
    }
    checkpoint=id+' search and card';
    await tap('diary-visit','search');
    const charge=(await state()).depth.diary.charge;
    await panel('phone').getByRole('button',{name:searchNames[index],exact:true}).tap();
    assert.equal((await state()).depth.diary.charge,charge);
    await tap('diary-quest',id);await tap('diary-collect',id);
    if(await panel('key').count())await panel('key').locator('button').last().tap();
    if(await panel('card').count()) {
      const finished=action('finish-card');
      if(await finished.count())await finished.tap();else await tap('close');
    }
    checkpoint=id+' sleep';
    if((await state()).depth.day<[3,5,7][index])await travel('bed',id);
    for(let day=(await state()).depth.day;day<[3,5,7][index];day++) {
      await roomItem('bed');await tap('room-sleep');
    }
    if(await root.getAttribute('data-room')==='true')await roomItem('door');
    checkpoint=id+' final';
    await diaryQuest(id);await travel('final',id);
    if(index===0)await tap('depth-present','jeonip');
    if(index===1){await tap('diary-paper','enrollment');await tap('diary-paper','consent');await tap('diary-answer','submit');}
    if(index===2)await tap('depth-pick-route','job');
    await dialogue();
    await panel('diary-rewrite').waitFor();await tap('diary-rewrite-next');
    assert.equal((await state()).depth.diary.rows[id].result,'after');
    console.log(id+' completed');
  }
  checkpoint='unlock';
  if(await root.getAttribute('data-view')==='inside') {await tap('close');await page.locator('#exit').tap();await diaryPhone();}
  if(!await action('diary-last-page').count()) {await tap('future-tab','home');await tap('future-tab','diary');}
  await tap('diary-last-page');await tap('diary-fragment','1');
  const forbidden=await page.evaluate(()=>window.visitedTeum.filter(kind=>kind==='map'||kind==='map-places'||kind==='transport-map'||kind==='bus-stop'||kind==='scooter'||kind==='bike-rental'));
  assert.deepEqual(forbidden,[]);
  assert.deepEqual(await page.evaluate(()=>[...new Set(window.teumTravelModes)]),['walk']);
  assert.equal((await state()).depth.energy,100);
  await page.reload();await page.locator('#app-loading').waitFor({state:'hidden'});
  await panel('diary-end').waitFor();
  assert.equal(await page.locator('#map-button').isVisible(),false);
  await tap('chapter-one-town');
  await page.getByText('이제 조치원을 자유롭게 돌아다닐 수 있어요',{exact:true}).waitFor();
  await photo('04-town-unlocked.png');
  await page.reload();await page.locator('#app-loading').waitFor({state:'hidden'});
  assert(await page.locator('#map-button').isVisible());await page.locator('#map-button').tap();await panel('map').waitFor();
  const metrics=await page.evaluate(()=>JSON.parse(localStorage.getItem('teum.friend-test.v1')).chapterOne);
  assert(metrics.total>0&&metrics.moving>0&&metrics.dialogue>0&&metrics.phone>0&&metrics.finished);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({checkpoint,metrics,forbidden}));
} catch(error) {
  const saved=await state().catch(()=>null);
  console.error(JSON.stringify({checkpoint,errors,panel:await sheet.getAttribute('data-kind').catch(()=>null),
    guidance:await page.evaluate(()=>window.portraitAudit?.guidanceStatus()).catch(()=>null),
    day:saved?.depth.day,rows:saved?.depth.diary?.rows,position:saved?.position,place:saved?.place}));
  throw error;
} finally {
  await browser.close();host.close();
}
