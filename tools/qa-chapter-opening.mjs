import {markIntroSeen} from './intro-fixture.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';
import { readSave,writeSave } from '../neighborhood-preview/chapter.mjs';
import { startChapterTwo } from '../neighborhood-preview/chapter-two.mjs';
import { diaryOf,diaryPatch } from '../neighborhood-preview/diary-state.mjs';
import { depthPatch } from '../neighborhood-preview/depth-state.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/chapter-one-opening/',import.meta.url);
const housingOut=new URL('../reviews/housing-starts/',import.meta.url);
const key='teum.chapter1.test.v1', errors=[];
const url=new URL('?test=1',host.url).href;
const wait=(page,kind)=>page.locator(`#overlays[data-kind="${kind}"]`).waitFor();
const action=(page,name)=>page.locator(`#overlays [data-action="${name}"]`).tap();
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const capture=(page,file)=>page.screenshot({path:fileURLToPath(new URL(file,out)),scale:'css'});
const housingCapture=(page,file)=>page.screenshot({path:fileURLToPath(new URL(file,housingOut)),animations:'disabled',scale:'css'});
const housingAction=(page,name,value)=>page.locator(`#overlays [data-action="housing-${name}"]${value===undefined?'':`[data-value="${value}"]`}`).tap();
async function reloadAt(page,game) {
  const text=writeSave(game);
  assert(readSave(text),'fixture reload must preserve valid state');
  await page.addInitScript(({key,text,stamp})=>{
    if(sessionStorage.getItem(stamp))return;
    localStorage.setItem(key,text);
    sessionStorage.setItem(stamp,'1');
  },{key,text,stamp:'qa-housing-'+page.url()+'-'+game.depth.day+'-'+Boolean(game.chapterTwo)});
  await page.reload();
  await page.locator('#app-loading').waitFor({state:'hidden'});
}
async function checkTasks(page,ids) {
  await wait(page,'housing-first');
  for(const id of ids) {
    await housingAction(page,'task',id);
    await housingAction(page,'check',id);
  }
  await housingAction(page,'finish');
  await wait(page,'diary-rewrite');
  assert.equal((await saved(page)).depth.diary.rows.d1_yuri_deposit.result,'after');
}

async function open() {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(22000);
  page.on('pageerror',error=>errors.push(error.message));
  await markIntroSeen(page);
  await page.goto(url);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await wait(page,'identity');
  return page;
}

async function begin(page,home) {
  await page.locator('#identity select[name=housing]').selectOption(home);
  await page.locator('#identity button[type=submit]').tap();
}

try {
  await mkdir(out,{recursive:true});
  await mkdir(housingOut,{recursive:true});
  const room=await open();
  const schools=await room.locator('#identity select[name=school] option').evaluateAll(options=>options.map(o=>[o.textContent.trim(),o.disabled]));
  assert.deepEqual(schools,[['고려대 세종캠퍼스',false],['홍익대 세종캠퍼스 · 준비 중',true],['그 외 · 준비 중',true]]);
  assert.deepEqual(await room.locator('#identity select[name=housing] option').allTextContents(),['원룸','기숙사','본가 통학']);
  await begin(room,'월세');
  await wait(room,'opening');
  assert.equal((await saved(room)).place,'home');
  const timings={3:1150,5:750,6:650,10:0};
  for(let n=1;n<=10;n++) {
    await room.locator(`.cut-view[data-shot="${n}"]`).waitFor();
    if(Object.hasOwn(timings,n)) {
      await room.locator('#overlays[data-opening-renderer=three]').waitFor();
      if(n===10)await room.locator('#overlays[data-opening-perspective=third]').waitFor();
      else await room.waitForTimeout(timings[n]);
      assert.equal(await room.locator('.cut-view').getAttribute('data-shot'),String(n));
      assert.equal(await room.locator('.cut-image').count(),0);
      if(process.env.TEUM_CAPTURE_PREVIOUS_OPENING==='1')await capture(room,`opening-${String(n).padStart(2,'0')}.png`);
    }
    await action(room,'next-shot');
  }
  await room.locator('#preview[data-room=true]').waitFor();
  assert.equal(await room.locator('#mode').textContent(),'방 3인칭');
  assert((await saved(room)).story.openingSeen);
  await room.getByText('충전기 찾기',{exact:false}).first().waitFor();
  await housingCapture(room,'01-rental-start.png');
  assert.equal(await room.locator('[data-value=landlord]').count(),0);
  const door=room.locator('#room-actions [data-room-action=door]');
  await door.waitFor();
  if(await door.getAttribute('aria-expanded')!=='true')await door.tap();
  await door.locator('span').waitFor();
  await door.tap();
  await room.locator('#preview[data-view=overhead][data-place=street]').waitFor();
  await room.locator('#actions [data-chapter=target][data-value=landlord]').tap();
  await wait(room,'dialogue');
  await room.getByText('새로 온 학생이지?',{exact:false}).waitFor();
  await action(room,'next-line');
  await room.getByText('전입신고는 하지 말고',{exact:false}).waitFor();
  await action(room,'next-line');
  await wait(room,'depth-present');
  assert((await saved(room)).story.landlordMet);
  await room.locator('[data-action=depth-present][data-value=jeonip]').tap();
  await wait(room,'dialogue');
  await action(room,'next-line');
  assert.equal(await room.getByText('새로 온 학생이지?',{exact:false}).count(),0);
  await room.close();

  const dorm=await open();
  await begin(dorm,'기숙사');
  assert.equal((await saved(dorm)).place,'kusDorm');
  await wait(dorm,'dialogue');await dorm.getByText('네 짐은 침대 옆에 뒀어.',{exact:false}).waitFor();
  await action(dorm,'next-line');
  await dorm.getByText('너 폰 두 개야?',{exact:false}).waitFor();
  await dorm.locator('#overlays [data-portrait-ready],#overlays [data-source=character-sheet]').first().waitFor();
  await housingCapture(dorm,'04-yuri-roommate.png');
  await action(dorm,'next-line');await action(dorm,'next-line');
  await dorm.getByRole('heading',{name:'호연학사 첫날'}).waitFor();
  await action(dorm,'skip-opening');
  await dorm.locator('#preview[data-room=true][data-place=kusDorm]').waitFor();
  await dorm.locator('#place').filter({hasText:'호연학사'}).waitFor();
  await dorm.waitForTimeout(700);
  await housingCapture(dorm,'02-dorm-start.png');
  await dorm.keyboard.down('d');
  const charger=dorm.locator('#actions [data-chapter=depth-plug]');
  try { await charger.waitFor({timeout:2200}); }
  finally { await dorm.keyboard.up('d'); }
  await charger.tap();await dorm.locator('#phone').tap();
  if(await dorm.locator('#overlays [data-value=diary][data-action=future-tab]').count())
    await dorm.locator('#overlays [data-value=diary][data-action=future-tab]').tap();
  await dorm.locator('[data-action=diary-restore][data-value=d1_yuri_deposit]').tap();
  await dorm.getByText('호연학사에서 나랑 방을 쓰던 유리',{exact:false}).waitFor();
  await dorm.locator('#overlays [data-action=diary-quest][data-value=d1_yuri_deposit]').tap();
  await checkTasks(dorm,['overnight','notice','storage']);
  let dormant=readSave(JSON.stringify(await saved(dorm)));
  assert(!dormant.cards.includes('jeonip'));
  const meters={money:1,home:1,school:1,people:1};
  dormant=startChapterTwo({...dormant,story:{...dormant.story,chapter2:true}},meters);
  dormant=diaryPatch({...dormant,chapterTwo:{...dormant.chapterTwo,phase:'party'}},
    {rows:{...diaryOf(dormant).rows,d8_vacation:{open:true,result:'after'}}});
  await reloadAt(dorm,dormant);
  try { await wait(dorm,'housing-checkout'); }
  catch(error) {
    const context=await dorm.locator('#overlays').evaluate(el=>({kind:el.dataset.kind,text:el.innerText}));
    throw new Error(JSON.stringify({context,errors,state:(await saved(dorm))?.housingStory}),{cause:error});
  }
  await housingCapture(dorm,'06-dorm-checkout.png');
  await housingAction(dorm,'storage','friend');
  assert(!(await saved(dorm)).cards.includes('jeonip'));
  await housingAction(dorm,'card','jeonip');await wait(dorm,'card');
  await dorm.getByRole('button',{name:'돌아가기',exact:true}).tap();
  await housingAction(dorm,'checkout-move');
  assert.equal((await saved(dorm)).personal.housing,'월세');
  assert.equal((await saved(dorm)).housingStory.origin,'dorm');
  await dorm.close();

  const station=await open();
  await begin(station,'본가·통학');
  await station.getByRole('heading',{name:'본가 · 현관'}).waitFor();
  await station.locator('#overlays[data-housing-renderer=three]').waitFor();
  await station.getByText('밥은 먹고 가.',{exact:true}).waitFor();
  await housingCapture(station,'05-home-entrance.png');
  await station.getByRole('button',{name:'역으로 출발',exact:true}).last().tap();
  await station.getByRole('heading',{name:'통학 · 기차 창가'}).waitFor();
  await station.getByRole('button',{name:'조치원역에서 내리기',exact:true}).last().tap();
  const arrival=await saved(station);
  assert.equal(arrival.place,'street');
  assert(Math.hypot(arrival.position[0]-byPlace.station.doorX,arrival.position[1]-byPlace.station.doorZ)<3);
  await station.locator('#tracker').tap();
  await station.locator('#thought-goal').filter({hasText:'통학비와 막차 확인하기'}).waitFor();
  assert((await saved(station)).story.commuteSeen);
  await station.reload();
  await station.locator('#app-loading').waitFor({state:'hidden'});
  await station.locator('#preview[data-view=overhead][data-place=street]').waitFor();
  assert.equal(await station.locator('#overlays[data-kind=housing-cut]').count(),0);
  await station.waitForTimeout(3300);
  await housingCapture(station,'03-commute-start.png');
  await station.locator('#thought-go').tap();
  await station.locator('[data-action=diary-restore][data-value=d1_yuri_deposit]').tap();
  await station.getByText('조치원역 막차를 기다리는데',{exact:false}).waitFor();
  await station.locator('#overlays [data-action=diary-quest][data-value=d1_yuri_deposit]').tap();
  await checkTasks(station,['transport','last-train']);
  const commuter=readSave(JSON.stringify(await saved(station)));
  assert(commuter.cards.includes('ieung_pass')&&commuter.cards.includes('kpass')&&!commuter.cards.includes('jeonip'));
  await reloadAt(station,depthPatch(commuter,{day:4}));
  const late=station.locator('#actions [data-chapter=housing-late]');
  if(await late.isVisible())await late.tap();
  else {
    await station.locator('[data-chapter=near-actions]').tap();
    await station.getByRole('button',{name:'늦게 끝난 날',exact:true}).tap();
  }
  const wallet=(await saved(station)).brain;
  await housingAction(station,'late','taxi');
  assert.equal(JSON.parse(wallet).money.balance-JSON.parse((await saved(station)).brain).money.balance,18000);
  assert.equal((await saved(station)).housingStory.late,'taxi');
  await station.locator('#thought-go').tap();
  await housingAction(station,'move','rent');
  assert.equal((await saved(station)).personal.housing,'월세');
  assert((await saved(station)).housingStory.leasePending);
  await station.locator('#thought-go').tap();
  await station.getByText('새로 온 학생이지?',{exact:false}).waitFor();
  await station.close();
  assert.deepEqual(errors,[]);
  console.log('390px WebGL: rental opening, dorm roommate and checklist, checkout and card, home and train cuts, transit cards, night taxi and move-in quest.');
} finally {
  await browser.close();host.close();
}
