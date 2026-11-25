import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readSave, startChapter, writeSave } from './chapter.mjs';
import { busFare, busStops, scooterRacks } from './mobility.mjs';
import { crossings } from './crossings.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const address=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const reviewCrossings=process.argv.includes('--crossings');
const out=new URL(reviewCrossings?'../reviews/chapter-1-crossing/':'../reviews/chapter-1-mobility/',import.meta.url);
await mkdir(out,{recursive:true});
const errors=[],results={};
const viewport={width:390,height:844};
const selector=(prefix,id,value)=>`[data-${prefix}="${id}"]${value?`[data-value="${value}"]`:''}`;
const action=(page,id,value)=>page.locator(id==='close'?'.panel-head .close':selector('action',id,value)).tap();
const world=(page,id)=>page.locator(selector('chapter',id)).tap();
const shot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css',animations:'disabled'});
const mobilityShot=(page,name)=>shot(page,reviewCrossings?String(Number(name.slice(0,2))+1).padStart(2,'0')+name.slice(2):name);
const saved=async page=>readSave(await page.evaluate(()=>localStorage.getItem('teum.chapter1.v1')));
const canvasReady=page=>page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.detailedBuildings)>0);

async function open(at,profile,seed=1) {
  const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.setDefaultTimeout(18000);
  page.on('pageerror',error=>{ errors.push(error.message);console.error(error); });
  if (at) {
    const state={...startChapter({profile,seed,date:'2026-11-25'}),place:'street',position:[at.x,at.z]};
    await page.addInitScript(value=>{
      if (!localStorage.getItem('teum.chapter1.v1')) localStorage.setItem('teum.chapter1.v1',value);
    },writeSave(state));
  }
  await page.goto(address);
  await page.locator('[data-renderer="three-webgl"]').waitFor();
  return page;
}

async function waitForRide(page,type) {
  await page.locator('#preview[data-transport="'+type+'"]').waitFor();
}

async function guideHome(page) {
  await page.locator('#map-button').tap();
  await page.locator('.map-more summary').tap();
  await action(page,'guide','home');
  await action(page,'walk-guidance');
}

async function checkCrossing() {
  const crossing=crossings.find(item=>item.marked&&Math.hypot(item.center[0]-24.16,item.center[1]+97.84)<.10);
  assert(crossing);
  const page=await open({x:crossing.a[0]+crossing.axis[0]*.63,z:crossing.a[1]+crossing.axis[1]*.63},{license:'원동기'});
  await canvasReady(page);
  await page.locator('#map-intro').waitFor({state:'hidden'});
  await page.locator('#preview[data-street-surface="crossing"][data-yielding~="campus"]').waitFor();
  assert.equal(await page.locator('#preview').getAttribute('data-road-warning'),null);
  await page.mouse.move(278,478);await page.mouse.down();await page.mouse.move(109,478,{steps:5});await page.mouse.up();
  await page.evaluate(()=>{
    const scene=document.querySelector('#preview');
    const observer=new MutationObserver(()=>{
      if (Number(scene.dataset.meters)<1.05) return;
      window.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight'}));
      observer.disconnect();
    });
    observer.observe(scene,{attributes:true,attributeFilter:['data-meters']});
  });
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.meters)>=1.05);
  await page.keyboard.up('ArrowRight');
  const state=page.locator('#preview');
  assert.equal(await state.getAttribute('data-street-surface'),'crossing');
  assert.equal(await state.getAttribute('data-road-warning'),null);
  assert.equal(await state.getAttribute('data-horn-count'),null);
  assert((await state.getAttribute('data-yielding')).split(' ').includes('campus'));
  await page.getByText(/걸은 거리 [1-9][0-9]*m/).waitFor();
  await shot(page,'01-crossing');
  results.crossing={safe:true,carYielded:true};
  await page.close();
  console.log('Crossing walked while the campus car yielded');
}

try {
  if (reviewCrossings) await checkCrossing();
  const profile=await open();
  assert.deepEqual(await profile.locator('select[name=license] option').allTextContents(),['없음','원동기','2종 보통','1종 보통','모름']);
  assert.equal(await profile.locator('select[name=license]').inputValue(),'모름');
  await profile.close();

  const campus=scooterRacks.find(rack=>rack.id==='campus');
  const page=await open(campus,{license:'모름'},2);
  await canvasReady(page);
  await page.locator('#map-intro').waitFor({state:'hidden'});
  await page.mouse.move(281,455);await page.mouse.down();await page.mouse.move(97,455,{steps:5});await page.mouse.up();
  await page.waitForFunction(()=>Number(document.querySelector('#preview').dataset.ambient)>=2);
  results.campusResidents=Number(await page.locator('#preview').getAttribute('data-ambient'));
  assert(results.campusResidents>=2&&results.campusResidents<=4);
  await mobilityShot(page,'01-campus');console.log('Campus, residents',results.campusResidents);
  await world(page,'rent-scooter');
  await page.getByRole('heading',{name:'면허 있어?'}).waitFor();
  await action(page,'pm-license','모름');
  assert(await page.getByText('확인 필요',{exact:true}).isVisible());
  assert.equal(await page.locator(selector('action','unsafe-intro')).count(),0);
  await action(page,'close');
  await page.locator('#phone').tap();
  await action(page,'edit-finances');
  await page.locator('select[name="license"]').selectOption('2종 보통');
  await page.locator('#edit-finances button[type="submit"]').tap();
  await action(page,'close');
  await world(page,'rent-scooter');
  assert(await page.getByText('맞음',{exact:true}).isVisible());
  assert.equal(await page.locator(selector('action','ride-helmet')).count(),0);
  await action(page,'helmet-task');
  await action(page,'helmet-read');
  await action(page,'helmet-get');
  await mobilityShot(page,'03-helmet');console.log('Helmet earned');
  await action(page,'ride-helmet');
  await waitForRide(page,'scooter');
  await guideHome(page);
  await page.locator('#preview[data-walking="true"]').waitFor();
  await mobilityShot(page,'02-scooter');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('teum.chapter1.v1')).mobility.ride?.distance>=8);
  await world(page,'leave-scooter');
  await page.getByRole('heading',{name:'헬멧까지 챙겼어요'}).waitFor();
  const safe=await saved(page);
  assert(safe.mobility.safeRewarded);
  assert.equal(safe.brain.money.balance,287400);
  results.safeExperience=safe.exp;
  await page.close();

  const home=scooterRacks.find(rack=>rack.id==='home');
  const patrol=await open(home,{license:'없음'},1);
  await canvasReady(patrol);
  await world(patrol,'rent-scooter');
  await action(patrol,'unsafe-intro');
  await action(patrol,'ride-unsafe');
  await waitForRide(patrol,'scooter');
  const mounted=await saved(patrol);
  assert.equal(mounted.mobility.notice,null);
  assert.equal(mounted.mobility.ride.distance,0);
  await patrol.keyboard.down('ArrowLeft');
  await patrol.locator('#overlays[data-kind="patrol"]').waitFor();
  await patrol.keyboard.up('ArrowLeft');
  const stopped=await saved(patrol);
  assert.equal(stopped.mobility.notice.total,120000);
  await mobilityShot(patrol,'04-patrol');console.log('Patrol deduction',stopped.mobility.notice.total);
  await patrol.reload();
  assert.equal((await saved(patrol)).brain.money.balance,stopped.brain.money.balance);
  await action(patrol,'patrol-read');
  assert(await patrol.getByText('지금은 아님',{exact:true}).isVisible());
  assert.equal(await patrol.locator('.official-sources[open]').count(),0);
  assert.equal(await patrol.locator('.official-sources a:visible').count(),0);
  results.patrolAmount=stopped.mobility.notice.total;
  await patrol.close();

  const station=busStops.find(stop=>stop.id==='station');
  const bus=await open(station,{license:'없음'});
  await canvasReady(bus);
  await bus.locator('#map-intro').waitFor({state:'hidden'});
  await world(bus,'bus-stop');
  await action(bus,'board-bus','town');
  await waitForRide(bus,'bus');
  await bus.getByText('세종중학교 · 가는 중').waitFor();
  await mobilityShot(bus,'05-bus');console.log('Bus aboard');
  await bus.reload();
  await waitForRide(bus,'bus');
  await bus.locator(selector('chapter','alight-bus')).waitFor({timeout:22000});
  await world(bus,'alight-bus');
  const arrived=await saved(bus);
  assert.equal(arrived.brain.money.balance,287400-busFare);
  assert.equal(arrived.mobility.ride,null);
  assert.deepEqual(arrived.position,((target)=>[target.x,target.z])(busStops.find(stop=>stop.id==='town')));
  assert.deepEqual(errors,[]);
  results.busFare=busFare;
  await writeFile(new URL('browser-check.json',out),JSON.stringify(results,null,2)+'\n');
  console.log('390px board, motion, reload, alight and penalty checks passed.');
} finally {
  await browser.close();
}
