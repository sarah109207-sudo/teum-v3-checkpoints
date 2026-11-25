import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as T from 'three';
import { startChapter, writeSave } from './chapter.mjs';
import { advanceChapterTwo, startChapterTwo } from './chapter-two.mjs';
import { futureStory } from './story-state.mjs';
import { byPlace } from './town.mjs';
import { nearestOpen } from './terrain.mjs';
import { sidewalkPoint } from './street-access.mjs';
import { tutorialStart } from './tutorial.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const address=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const out=new URL('../reviews/refinement/',import.meta.url);
const errors=[];
const viewport={width:390,height:844};
const button=(page,action,value)=>page.locator(`[data-action="${action}"]${value===undefined?'':`[data-value="${value}"]`}`);
const click=(page,action,value)=>button(page,action,value).tap();
const topic=(page,value)=>click(page,'campus-topic',value);
const kind=(page,value)=>page.locator(`#overlays[data-kind="${value}"]`).waitFor();
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('teum.chapter1.v1')));
const shot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),animations:'disabled',scale:'css'});
const base=()=>startChapter({profile:{department:'business'},seed:19,date:'2026-11-26'});
function chapter(phase) {
  let game=base();game={...game,story:{...game.story,chapter2:true}};
  game=startChapterTwo(game,futureStory(game).meters);
  for(let step=0;step<4;step++)game=advanceChapterTwo(game,'opening');
  return {...game,chapterTwo:{...game.chapterTwo,phase}};
}
async function open(game,place,position,zoom=1) {
  game={...game,place,position:position??[byPlace[place].doorX,byPlace[place].doorZ],
    story:{...game.story,openingSeen:true,charged:true}};
  const page=await browser.newPage({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(16000);
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  page.on('console',message=>{if(message.type()==='error'&&message.text().includes('THREE.WebGLProgram'))errors.push(message.text());});
  await page.addInitScript(([data,amount])=>{
    if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',data);
    localStorage.setItem('teum.camera.zoom',String(amount));
  },[writeSave(game),zoom]);
  await page.goto(address);
  await page.locator('#preview[data-renderer="three-webgl"]').waitFor();
  return page;
}
function roomTap(page,x,y,z) {
  const aspect=viewport.width/viewport.height;
  const camera=new T.PerspectiveCamera(Math.max(55,Math.min(91,75*.46/aspect)),aspect,.06,120);
  camera.position.set(.33,4.40,5.02);camera.lookAt(0,.30,.72);camera.updateMatrixWorld(true);
  const point=new T.Vector3(x,y,z).project(camera);
  return page.touchscreen.tap((point.x+1)*viewport.width/2,(1-point.y)*viewport.height/2);
}

await mkdir(out,{recursive:true});
try {
  const settled=base();
  settled.status={...settled.status,q1:'completed',q4:'completed'};
  const room=await open(settled,'home');
  await room.locator('[data-chapter="depth-room"]').tap();
  await room.locator('[data-chapter="depth-decor"]').tap();
  await click(room,'depth-furniture','rug');
  await roomTap(room,0,0,.68);
  assert.deepEqual((await saved(room)).depth.room.items.find(item=>item.id==='rug'),{id:'rug',cell:7,rotation:0});
  await roomTap(room,0,.017,.68);
  await click(room,'depth-rotate');
  assert.equal((await saved(room)).depth.room.items.find(item=>item.id==='rug').rotation,1);
  await click(room,'depth-tray-tab','wall');
  await click(room,'depth-wall','sage');
  await click(room,'depth-tray-tab','floor');
  await click(room,'depth-floor','ash');
  await click(room,'depth-tray-tab','lamp');
  await click(room,'depth-lamp','day');
  await click(room,'depth-tray-tab','furniture');
  await roomTap(room,0,.017,.68);
  await shot(room,'01-room-tray');
  await click(room,'depth-remove');
  assert((await saved(room)).depth.room.stock.includes('rug'));
  await room.reload();
  assert.equal((await saved(room)).depth.room.wall,'sage');
  await room.close();
  console.log('Room placement, tap selection, rotation, removal and saved finishes passed.');

  const home=await open(base(),'home');
  await home.locator('#actions [data-value="landlord"]').tap();
  await click(home,'next-line');
  const hand=home.locator('.card-hand button');
  assert.equal(await hand.count(),3);
  await shot(home,'02-card-hand');
  await click(home,'depth-present','youth-rent');
  await home.getByText(/하하, 그건 다른 얘기지/).waitFor();
  assert.equal((await saved(home)).depth.presented.landlord,undefined);
  await click(home,'next-line');
  assert.equal(await hand.count(),3);
  await click(home,'depth-present','jeonip');
  assert((await saved(home)).depth.presented.landlord.positive);
  await home.close();
  const lesson=tutorialStart(base());
  lesson.depth.tutorial.step=5;
  const tutorial=await open(lesson,'home');
  await tutorial.locator('#actions [data-value="landlord"]').tap();
  await click(tutorial,'next-line');
  assert.equal(await tutorial.locator('.card-hand button').count(),2);
  await click(tutorial,'depth-present','youth-rent');
  await tutorial.getByText(/하하, 그건 다른 얘기지/).waitFor();
  assert.equal((await saved(tutorial)).depth.tutorial.step,5);
  await click(tutorial,'next-line');
  await click(tutorial,'depth-present','jeonip');
  assert.equal((await saved(tutorial)).depth.tutorial.step,6);
  await tutorial.close();
  console.log('Three-card hand and two-card tutorial both passed wrong answer, retry and correct answer.');

  const shop=await open(chapter('contract'),'cornerShop');
  await shop.locator('#actions [data-value="boss"]').tap();
  await click(shop,'depth-offer-card','boss');
  assert.equal(await shop.locator('.card-hand button').count(),3);
  await click(shop,'depth-present','work_experience');
  await shop.getByText(/하하, 지금은 일 시작 전에/).waitFor();
  assert.equal((await saved(shop)).chapterTwo.phase,'contract');
  await click(shop,'next-line');
  await click(shop,'depth-present','labor_contract');
  assert.equal((await saved(shop)).chapterTwo.contract,'signed');
  await shop.close();

  const campus=byPlace.campus;
  const x=campus.doorX+3.2,z=campus.doorZ+2.4;
  const spot=sidewalkPoint(x,z)??nearestOpen({x,z});
  const streetGame=base();
  streetGame.status={...streetGame.status,q1:'completed'};
  const street=await open(streetGame,'street',[spot.x,spot.z],2);
  await street.locator('#preview[data-player-model="projection"][data-zoom="200"]').waitFor();
  await street.locator('#map-intro').waitFor({state:'hidden'});
  await shot(street,'03-face-zoom-200');
  await street.close();
  const map=await open(streetGame,'street',[-49,-95],.5);
  await map.locator('#preview[data-zoom="50"] .zoom-destination:not([hidden])').waitFor();
  await map.locator('#map-intro').waitFor({state:'hidden'});
  await shot(map,'05-neighborhood-zoom-50');
  assert(await map.locator('#building-labels span:not([hidden]):not(.zoom-destination)').count()>=2);
  await map.locator('#quest-log').tap();
  await click(map,'depth-log-tab','side');
  assert(await map.getByText(/유리가 월세 지원은 언제든 된대/).isVisible());
  assert(await map.locator('.side-rewards').count()>2);
  await shot(map,'04-side-quests');
  await click(map,'close');
  await map.locator('#phone').tap();
  assert.equal(await button(map,'depth-risk').count(),0);
  await click(map,'phone-tab','messages');
  await click(map,'depth-developer');
  await click(map,'depth-risk');
  await kind(map,'depth-risk');
  await map.close();
  console.log('200% and 50% zoom, destination icon, side quests and developer menu passed.');

  const cafe=await open(chapter('party'),'cafe');
  await cafe.locator('#preview[data-place="cafe"]').waitFor();
  await cafe.waitForTimeout(850);
  await shot(cafe,'06-yuri-and-taeo');
  await cafe.locator('[data-chapter="campus-dating"]').tap();
  await click(cafe,'campus-date-start','start');
  await cafe.locator('#preview[data-table]').waitFor();
  await topic(cafe,'hobby');
  await shot(cafe,'07-cafe-table');
  await topic(cafe,'food');
  await topic(cafe,'music');
  assert.equal((await saved(cafe)).depth.campus.dating.round,3);
  await cafe.close();
  console.log('Cafe cast and all three rounds passed.');
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
