import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { readSave, startChapter, writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary, findDiaryClue, hearDiaryRumor, restoreDiaryPage } from '../neighborhood-preview/diary-state.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';
import { doorApproach } from '../neighborhood-preview/guidance-controls.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'../qa/game-feel-web');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
const review=new URL('../reviews/game-feel/',import.meta.url);
const errors=[];
const key='teum.chapter1.test.v1';
const rawSave=async()=>readSave(await page.evaluate(key=>localStorage.getItem(key),key));
const phase=name=>page.locator(`#preview[data-impact="${name}"]`).waitFor();
async function roomTap(id) {
  const pin=page.locator(`[data-room-action="${id}"]`);
  if(await pin.getAttribute('aria-expanded')!=='true')await pin.tap();
  await pin.locator('span').waitFor();
  await pin.tap();
}
const action=(name,value)=>page.locator(`#overlays [data-action="${name}"]${value?`[data-value="${value}"]`:''}`).first().tap();
const invoke=(name,...args)=>page.evaluate(({name,args})=>window.portraitAudit[name](...args),{name,args});
const shot=file=>page.screenshot({path:fileURLToPath(new URL(file,review)),scale:'css'});
const withoutPanel=()=>page.locator('#overlays:empty').waitFor({state:'attached'});
const kind=name=>page.locator(`#overlays[data-kind="${name}"]`).waitFor();

try {
  await mkdir(review,{recursive:true});
  page.setDefaultTimeout(22000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    window.haptics=[];
    Object.defineProperty(navigator,'vibrate',{value:value=>window.haptics.push(value)});
  });
  await page.goto(new URL('?test=1',host.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  let state=startChapter({profile:{name:'김하나',housing:'월세'},seed:2108,date:'2026-11-27'});
  state={...state,story:{...state.story,charged:true,openingSeen:true},housingStory:{...state.housingStory,intro:'done'}};
  await invoke('stage',writeSave(state),'street');
  await invoke('guidancePosition',{x:byPlace.home.doorX+1.5,z:byPlace.home.doorZ+3},'office');
  await invoke('save',{quietFeedback:true});
  await page.locator('#thought-go').waitFor();
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.visibleBuildings)>5);
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  await shot('04-thought.png');
  await page.locator('#thought-go').tap();
  await page.waitForFunction(()=>document.querySelector('#preview').dataset.guidance==='moving');
  await page.locator('#follow-route').tap();
  await invoke('guidancePosition',{x:byPlace.office.doorX+1.2,z:byPlace.office.doorZ+4},'');
  await invoke('save',{quietFeedback:true});
  const before=await rawSave();
  await invoke('impactAt',.279);
  await phase('down');
  assert.equal(await page.locator('#impact-speech').textContent(),'으악..!');
  await shot('01-impact-fall.png');
  await invoke('impactAt',.45);
  await page.locator('#street-notice[data-type="crash"]').waitFor();
  assert.match(await page.locator('#street-notice').textContent(),/병원비 28,000원.*횡단보도/);
  assert.equal((await rawSave()).brain.money.balance,before.brain.money.balance-28000);
  await shot('02-impact-notice.png');
  await invoke('impactAt',2.1);
  await phase('standing');
  assert.equal(await page.locator('#impact-speech').isVisible(),false);
  await shot('03-impact-stand.png');
  await withoutPanel();
  const after=await rawSave();
  assert.equal(after.mobility.crashes,before.mobility.crashes+1);
  assert.equal(after.mobility.hospital,null);
  assert.deepEqual(await page.evaluate(()=>window.haptics),[60]);
  await page.locator('#street-notice').waitFor({state:'hidden'});

  await invoke('stage',writeSave(state),'home');
  await invoke('room');
  await page.locator('#room-actions').waitFor();
  await shot('05-room-actions.png');
  const furniture=page.locator('#room-actions button:visible');
  assert.equal(await furniture.count(),6);
  const rects=await furniture.evaluateAll(buttons=>buttons.map(button=>button.getBoundingClientRect().toJSON()));
  for(const [i,a] of rects.entries()) {
    assert(a.width>=44&&a.height>=44);
    for(const b of rects.slice(i+1))assert(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top);
  }
  await roomTap('papers');
  await kind('room-action');
  assert.match(await page.locator('#panel-title').textContent(),/계약서/);
  await action('close');
  await roomTap('bed');
  await kind('room-action');
  await action('room-rest');
  await withoutPanel();
  await invoke('holdRoomExit',.53);
  await roomTap('door');
  await page.locator('#preview[data-room-transition="blend"]').waitFor();
  await shot('06-room-exit.png');
  await invoke('holdRoomExit',null);
  await page.locator('#preview:not([data-room-transition])').waitFor();
  assert.equal(await page.locator('#preview').getAttribute('data-view'),'overhead');

  const id='d2_loan';
  let diary=restoreDiaryPage(activateDiary(state),id);
  diary=hearDiaryRumor(diary,id);
  for(const clue of ['person','board','search'])diary=findDiaryClue(diary,id,clue);
  await invoke('stage',writeSave(diary),'street');
  await invoke('panel',{kind:'diary-quest',id});
  await action('diary-collect');
  await kind('key');
  await page.locator('.key-stamp').waitFor();
  await page.locator('.key-stamp').evaluate(stamp=>Promise.all(stamp.getAnimations().map(animation=>animation.finished)).then(()=>null));
  await shot('07-card-stamp.png');
  await action('reveal');
  await kind('card');
  await action('finish-card');
  await kind('diary-quest');
  assert.equal(new Set((await rawSave()).cards).size,(await rawSave()).cards.length);

  await page.emulateMedia({reducedMotion:'reduce'});
  await invoke('stage',writeSave(state),'street');
  await invoke('guidancePosition',doorApproach(byPlace.office),'');
  const officeTicket=await page.evaluate(()=>{
    window.portraitAudit.enter('office');
    const number=document.querySelector('.counter-slip')?.textContent;
    document.querySelector('[data-action=ticket-next]')?.click();
    return number;
  });
  assert.match(officeTicket,/0127.*2번 창구/);
  await withoutPanel();
  await invoke('save',{quietFeedback:true});
  const message={...state,messages:[['유리','잠깐 얘기할 수 있어?']]};
  await invoke('stage',writeSave(message),'home');
  await invoke('room');
  await invoke('save');
  await page.locator('#phone').tap();
  await kind('phone');
  assert.match(await page.locator('.phone-incoming').textContent(),/유리.*잠깐/);
  assert.equal(await page.locator('.panel.phone').evaluate(el=>getComputedStyle(el).animationName),'none');
  await action('phone-tab','future');
  const bankTicket=await page.locator('[data-action=future-tab][data-value=bank]').evaluate(button=>{
    button.click();
    const number=document.querySelector('.counter-slip')?.textContent;
    document.querySelector('[data-action=ticket-next]')?.click();
    return number;
  });
  assert.match(bankTicket,/0127.*2번 창구/);
  await kind('phone');
  await action('close');
  await roomTap('door');
  await page.locator('#preview[data-view="overhead"]:not([data-room-transition])').waitFor();
  await invoke('impactAt',.45,'severe');
  await page.locator('#street-notice[data-type="crash"]').waitFor();
  assert.equal(await page.locator('[data-stat=money]').getAttribute('data-delta'),null);
  await invoke('impactAt',2.1,'severe');
  await kind('hospital');
  assert.deepEqual(errors,[]);
  console.log('390×844: walk guidance, three collision phases, one charge and vibration, six room actions, room exit, card stamp, counter tickets, phone notice and reduced motion passed.');
} finally {
  await browser.close();host.close();
}
