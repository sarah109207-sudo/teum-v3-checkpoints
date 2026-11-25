import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { readSave, startChapter, writeSave } from './chapter.mjs';
import { acceptHelmetTask, collectHelmet, hireScooter, treatmentCost } from './mobility.mjs';
import { groundHeight } from './town.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const url=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const out=new URL('../reviews/chapter-1-patrol/',import.meta.url);
const errors=[];
const start=[27,-91],finish=-112;
const read=page=>page.evaluate(()=>localStorage.getItem('teum.chapter1.v1')).then(readSave);

async function mounted(seed,position,license='원동기',helmet=false) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  const original=startChapter({date:'2026-11-25',seed,profile:{license}});
  const prepared=helmet?collectHelmet(acceptHelmetTask(original)):original;
  const state=hireScooter({...prepared,place:'street',position,
    story:{...prepared.story,openingSeen:true,charged:true}},helmet);
  await page.addInitScript(raw=>{
    if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',raw);
  },writeSave(state));
  await page.goto(url);
  await page.locator('#preview[data-renderer="three-webgl"]').waitFor();
  return {page,original};
}

async function ride(seed) {
  const {page,original}=await mounted(seed,start);
  await page.waitForFunction(()=>!!document.querySelector('#preview').dataset.position);
  if(!await page.locator('#overlays[data-kind="patrol"]').count()) {
    // Face the camera along the straight route so the finish can be tapped on the map itself.
    await page.mouse.move(260,500);await page.mouse.down();await page.mouse.move(198,500);await page.mouse.up();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const yaw=-.37+62*.006, distance=14.65, y=groundHeight(...start);
    const aim=new Vector3(start[0]-Math.tan(yaw)*1.86+.13,.85+y,start[1]-1.86);
    const camera=new PerspectiveCamera(42,390/844,.06,65);
    camera.position.copy(aim).add(new Vector3(Math.sin(yaw)*distance,distance*Math.tan(MathUtils.degToRad(29)),Math.cos(yaw)*distance));
    camera.lookAt(aim);camera.updateMatrixWorld();
    const end=new Vector3(start[0],0,finish).project(camera);
    if(!await page.locator('#overlays[data-kind="patrol"]').count())await page.locator('#world').tap({
      position:{x:(end.x+1)*195,y:(1-end.y)*422},
    });
  }
  await page.waitForFunction(finish=>{
    const root=document.querySelector('#preview'),overlay=document.querySelector('#overlays');
    return !!overlay.dataset.kind||Number(root.dataset.position?.split(',')[1])<=finish+.24&&root.dataset.walking==='false';
  },finish,{timeout:22000});
  const panel=await page.locator('#overlays').getAttribute('data-kind');
  assert([null,'','patrol'].includes(panel),`Unexpected interruption on ride ${seed}: ${panel}`);
  const [x,z]=(await page.locator('#preview').getAttribute('data-position')).split(',').map(Number);
  assert(Math.abs(x-start[0])<.16,`Ride ${seed} drifted left or right to ${x}`);
  const saved=await read(page);
  const notice=saved.mobility.notice;
  const result={run:seed,stops:Number(Boolean(notice)),officer:notice?.officer?.id??null,
    fine:notice?.total??0};
  if(panel==='patrol'){
    assert(z>=finish-.24,`Ride ${seed} was stopped after the test endpoint`);
    result.atDistance=+Math.max(0,start[1]-z).toFixed(2);
    assert.equal(saved.mobility.ride,null);
    assert.equal(saved.brain.money.balance,original.brain.money.balance-notice.total);
    assert(notice.items.some(item=>item.label==='안전모 미착용'));
    assert(await page.getByText('면허 확인 · 원동기',{exact:true}).isVisible());
    await page.keyboard.press('Escape');
    assert(await page.locator('#overlays[data-kind="patrol"]').isVisible());
    await page.reload();
    assert.equal((await read(page)).brain.money.balance,saved.brain.money.balance);
  } else {
    assert(Math.abs(z-finish)<.24);
    assert.equal(saved.brain.money.balance,original.brain.money.balance);
  }
  console.log(JSON.stringify(result));
  await page.close();
  return result;
}

async function crash(helmet,license) {
  // This point is on the home traffic car's lane, past its starting position.
  const {page,original}=await mounted(17,[-30.794543,-50.201040],license,helmet);
  await page.locator('#overlays[data-kind="hospital"]').waitFor({timeout:20000});
  const saved=await read(page),record=saved.mobility.accidentHistory.at(-1);
  assert.equal(record.kind,'scooter-traffic');
  assert.equal(record.unlicensed,license==='없음');
  assert.equal(record.helmet,helmet);
  assert.equal(record.hours,helmet?12:24);
  assert.equal(saved.mobility.hospital.hours,record.hours);
  assert.equal(saved.mobility.notice,null);
  assert.equal(saved.brain.money.balance,original.brain.money.balance-treatmentCost);
  await page.reload();
  assert.deepEqual((await read(page)).mobility.accidentHistory,[record]);
  await page.close();
  console.log(JSON.stringify({accident:record}));
  return record;
}

try{
  const results=[];
  for(const seed of [1,2,4,6,9])results.push(await ride(seed));
  assert.deepEqual([...new Set(results.map(row=>row.stops))].sort(),[0,1]);
  const accidents=[await crash(true,'원동기'),await crash(false,'없음')];
  const unlicensed=await mounted(21,[17.5,-89],'없음');
  await unlicensed.page.locator('#overlays[data-kind="patrol"]').waitFor();
  const stopped=await read(unlicensed.page);
  assert.equal(stopped.mobility.notice.total,120000);
  assert.deepEqual(stopped.mobility.notice.items.map(item=>item.amount),[20000,100000]);
  await unlicensed.page.close();
  assert.deepEqual(errors,[]);
  await mkdir(out,{recursive:true});
  await writeFile(new URL('browser-check.json',out),JSON.stringify({area:'고려대 세종캠퍼스 정문 앞',
    from:start,to:[start[0],finish],helmet:false,width:390,rides:results.map(({run,...row},index)=>({run:index+1,seed:run,...row})),
    accidents,unlicensedFine:stopped.mobility.notice.total},null,2)+'\n');
}finally{await browser.close();}
