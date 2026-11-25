import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter, writeSave } from './chapter.mjs';
import { advanceChapterTwo, startChapterTwo } from './chapter-two.mjs';
import { futureStory } from './story-state.mjs';
import { byPlace } from './town.mjs';
import { nearestOpen } from './terrain.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const address=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const output=new URL('../reviews/design-depth/',import.meta.url);
await mkdir(output,{recursive:true});
const errors=[];
const action=(page,id,value='')=>page.locator(`[data-action="${id}"][data-value="${value}"]`);
const capture=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',output)),scale:'css',animations:'disabled'});
const status=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('teum.chapter1.v1')));
const base=school=>startChapter({profile:{school},date:'2026-11-25',seed:18});
const later=school=>{
  let game=base(school);game={...game,story:{...game.story,chapter2:true}};
  game=startChapterTwo(game,futureStory(game).meters);
  for(let i=0;i<4;i++)game=advanceChapterTwo(game,'opening');
  return game;
};
async function open(game,place,location,zoom=1) {
  game={...game,place,position:location,story:{...game.story,openingSeen:true,charged:true}};
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(16500);
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  await page.addInitScript(([raw,amount])=>{
    localStorage.setItem('teum.chapter1.v1',raw);localStorage.setItem('teum.camera.zoom',String(amount));
  },[writeSave(game),zoom]);
  await page.goto(address);
  await page.locator('#preview[data-renderer="three-webgl"]').waitFor();
  return page;
}

try {
  for(const [school,id,dx,dz] of [
    ['고려대 세종캠퍼스','newGate',.4,2.6],['홍익대 세종캠퍼스','hongikCampus',3.7,.28],
  ]) {
    const place=byPlace[id],where=nearestOpen({x:place.x+dx,z:place.z+dz});
    const page=await open(base(school),'street',[where.x,where.z],id==='newGate'?.67:.78);
    await page.locator('#map-intro').waitFor({state:'hidden'});
    await page.locator('#compass').tap();
    if(id==='hongikCampus') {
      await page.mouse.move(264,357);await page.mouse.down();await page.mouse.move(156,357,{steps:10});await page.mouse.up();
      await page.waitForTimeout(500);
    }
    assert(await page.locator('.osm-credit').isVisible());
    await capture(page,id==='newGate'?'03-kus-new-gate':'03-hongik-gate');
    await page.close();
  }
  const hall=byPlace['hongik-G'];
  const fair=await open(later('홍익대 세종캠퍼스'),hall.id,[hall.doorX,hall.doorZ]);
  await fair.locator('[data-chapter="campus-board"]').tap();
  await action(fair,'campus-fair').tap();
  await capture(fair,'03-club-fair');
  await action(fair,'campus-join','help').tap();
  await action(fair,'campus-attend').tap();
  assert.equal((await status(fair)).depth.campus.club,'help');
  assert.equal((await status(fair)).depth.time,1);
  await action(fair,'campus-attend').tap();
  assert.equal((await status(fair)).depth.time,1);
  await fair.close();

  const party=later('고려대 세종캠퍼스');
  party.chapterTwo={...party.chapterTwo,phase:'party'};
  const dating=await open(party,'cafe',[byPlace.cafe.doorX,byPlace.cafe.doorZ]);
  await dating.locator('[data-chapter="campus-dating"]').tap();
  await action(dating,'campus-date-start','start').tap();
  await action(dating,'campus-topic','hobby').tap();
  await capture(dating,'03-dating');
  await action(dating,'campus-topic','food').tap();
  await action(dating,'campus-topic','music').tap();
  assert(await dating.getByText('새 친구가 생겼어요. 다음에 또 같이 놀기로 했어요.').isVisible());
  await dating.close();
  assert.deepEqual(errors,[]);
  console.log('390px captured both gates, Hongik club fair, and a full three-round cafe mini-game.');
} finally {await browser.close();}
