import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { byPlace } from '../neighborhood-preview/town.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/chapter-one-opening/',import.meta.url);
const key='teum.chapter1.test.v1', errors=[];
const url=new URL('?test=1',host.url).href;
const wait=(page,kind)=>page.locator(`#overlays[data-kind="${kind}"]`).waitFor();
const action=(page,name)=>page.locator(`#overlays [data-action="${name}"]`).tap();
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const capture=(page,file)=>page.screenshot({path:fileURLToPath(new URL(file,out)),scale:'css'});

async function open() {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(22000);
  page.on('pageerror',error=>errors.push(error.message));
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
      await capture(room,`opening-${String(n).padStart(2,'0')}.png`);
    }
    await action(room,'next-shot');
  }
  await room.locator('#preview[data-room=true]').waitFor();
  assert.equal(await room.locator('#mode').textContent(),'방 3인칭');
  assert((await saved(room)).story.openingSeen);
  await room.getByText('충전기 찾기',{exact:false}).first().waitFor();
  assert.equal(await room.locator('[data-value=landlord]').count(),0);
  await room.locator('#exit').tap();
  await room.locator('#preview[data-room=false][data-place=home]').waitFor();
  assert.equal(await room.locator('[data-value=landlord]').count(),0);
  await room.locator('#exit').tap();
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
  await dorm.getByRole('heading',{name:'호연학사 첫날'}).waitFor();
  await action(dorm,'skip-opening');
  await dorm.locator('#preview[data-room=true][data-place=kusDorm]').waitFor();
  await dorm.locator('#place').filter({hasText:'호연학사'}).waitFor();
  await dorm.waitForTimeout(700);
  await capture(dorm,'dorm-start.png');
  await dorm.close();

  const station=await open();
  await begin(station,'본가·통학');
  await wait(station,'commute');
  await station.getByRole('heading',{name:'조치원역 · 본가 통학'}).waitFor();
  const arrival=await saved(station);
  assert.equal(arrival.place,'street');
  assert(Math.hypot(arrival.position[0]-byPlace.station.doorX,arrival.position[1]-byPlace.station.doorZ)<3);
  await station.getByText('본가에서 충전기 찾기',{exact:true}).waitFor();
  assert((await saved(station)).story.commuteSeen);
  await station.reload();
  await station.locator('#app-loading').waitFor({state:'hidden'});
  await station.locator('#preview[data-view=overhead][data-place=street]').waitFor();
  assert.equal(await station.locator('#overlays[data-kind=commute]').count(),0);
  await station.waitForTimeout(3300);
  await capture(station,'commute-start.png');
  await station.locator('#tracker').tap();
  await wait(station,'map');
  await action(station,'walk-guidance');
  try { await station.locator('#actions [data-chapter=enter][data-value=familyHome]').tap(); }
  catch (error) {
    const trip=await station.evaluate(()=>{
      const root=document.querySelector('#preview'),overlay=document.querySelector('#overlays');
      return {world:{...root.dataset},kind:overlay.dataset.kind,overlay:overlay.innerText,
        actions:document.querySelector('#actions').innerText,hint:document.querySelector('#hint').innerText};
    });
    throw new Error(JSON.stringify({...trip,position:(await saved(station)).position}),{cause:error});
  }
  await wait(station,'opening');
  await action(station,'skip-opening');
  await station.locator('#preview[data-room=true][data-place=familyHome]').waitFor();
  await station.getByText('충전기 찾기',{exact:false}).first().waitFor();
  await station.close();
  assert.deepEqual(errors,[]);
  console.log('390px WebGL: 10 cuts, third-person handoff, outdoor landlord, dorm start, one-time commute and home charger lesson.');
} finally {
  await browser.close();host.close();
}
