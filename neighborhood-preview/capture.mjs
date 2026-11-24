import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cards } from './chapter.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT || 'playwright');
const out=new URL('../reviews/chapter-1/',import.meta.url);
const address=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const errors=[];
await mkdir(out,{recursive:true});
const shot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(`${name}.png`,out)),scale:'css',animations:'disabled'});
const panel=page=>page.locator('.panel');
const root=page=>page.locator('#preview');
const game=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('teum.chapter1.v1')));

async function action(page,id,value) {
  const target=page.locator(`[data-action="${id}"]${value===undefined?'':`[data-value="${value}"]`}`).first();
  await target.tap();
}
async function target(page,id) {
  await page.locator(`#actions [data-chapter="target"][data-value="${id}"]`).waitFor({timeout:30000});
  await page.locator(`#actions [data-chapter="target"][data-value="${id}"]`).tap();
}
async function speak(page,pick=0) {
  for(let i=0;i<12 && await page.locator('.dialogue').count();i++) {
    assert(Array.from(await page.locator('.dialogue-line').innerText()).length<=40);
    if(await page.locator('[data-action="choice"]').count()) await action(page,'choice',String(pick));
    else await action(page,'next-line');
  }
  assert.equal(await page.locator('.dialogue').count(),0);
}
async function guide(page,id,capture) {
  await page.locator('#map-button').tap();
  await action(page,'guide',id);
  if(capture) {
    assert(await panel(page).locator('polyline').count());
    await shot(page,capture);
  }
  await action(page,'walk-guidance');
}
async function goIn(page,id,capture) {
  await guide(page,id,capture);
  const door=page.locator(`[data-chapter="enter"][data-value="${id}"]`);
  await door.waitFor({timeout:26000});
  await door.tap();
  assert.equal(await root(page).getAttribute('data-place'),id);
  assert.equal(await root(page).getAttribute('data-view'),'inside');
}
async function leave(page) { await page.locator('#exit').tap(); }

async function collect(page,id,recordKey=false) {
  await page.locator('.panel.key').waitFor();
  if(recordKey)await shot(page,'07-reality-key');
  await action(page,'reveal',id);
  const paper=page.locator('.paper');
  const card=cards[id];
  assert.equal(await page.locator('.card h2').innerText(),card.t);
  assert((await paper.textContent()).includes(card.p));
  assert((await paper.textContent()).includes(card.vr));
  assert((await paper.textContent()).includes(card.next));
  assert.equal(await paper.locator('.verdict b').innerText(),card.v);
  for(const [text,url] of card.src) {
    const link=paper.getByText(text,{exact:true});
    assert.equal(await link.count(),1);
    if(url) assert.equal(await link.getAttribute('href'),url);
  }
  await action(page,'finish-card',id);
  if(await page.locator('.panel.level').count())await action(page,'after-level');
}

try {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1.5,isMobile:true,hasTouch:true});
  page.setDefaultTimeout(14000);
  page.on('pageerror',error=>errors.push(error.message));
  const started=performance.now();
  await page.goto(address);
  await page.locator('[data-renderer="three-webgl"]').waitFor();
  await page.getByRole('button',{name:'원룸 복도에서 시작'}).tap();
  await page.locator('.quest-pin[data-value="landlord"]').waitFor();
  const firstSeconds=(performance.now()-started)/1000;
  assert(firstSeconds<30);
  assert.equal(await page.locator('.quest-pin').getAttribute('data-anchor'),'npc');
  await shot(page,'01-start');
  await target(page,'landlord');await speak(page,1);
  await page.locator('.panel.quest').waitFor();
  await shot(page,'06-quest-window');
  await action(page,'defer','q1');
  assert.equal((await game(page)).status.q1,'deferred');
  await target(page,'landlord');await speak(page,0);await action(page,'accept','q1');
  assert.equal((await game(page)).status.q1,'accepted');
  await leave(page);
  await page.locator('#look').tap();
  await page.waitForFunction(()=>document.querySelector('#preview').dataset.measuredView==='shoulder');
  const area=Number(await root(page).getAttribute('data-avatar-area'));
  const avatarX=Number(await root(page).getAttribute('data-avatar-x'));
  assert(area<.25,`Shoulder avatar occupies ${area*100}%`);
  assert(avatarX>=.16&&avatarX<=.43,`Shoulder avatar center is ${avatarX*100}% from the left`);
  await page.waitForTimeout(220);
  await shot(page,'04-shoulder');
  await page.locator('#look').tap();
  await page.waitForFunction(()=>document.querySelector('#preview').dataset.view==='overhead');
  await guide(page,'office','03-map');
  await page.waitForFunction(()=>document.querySelector('#preview').dataset.measuredView==='overhead'&&document.querySelector('#preview').dataset.walking==='true' && Number(document.querySelector('#preview').dataset.meters)>.24);
  const size=Number(await root(page).getAttribute('data-avatar-height'));
  assert(size>=.15&&size<=.18,`Overhead avatar is ${(size*100).toFixed(1)}% of screen height`);
  await shot(page,'02-walking');
  await page.locator('[data-chapter="enter"][data-value="office"]').tap();
  await page.locator('.quest-pin[data-value="clerk"]').waitFor();
  await shot(page,'05-interior');
  await target(page,'clerk');await speak(page);await collect(page,'jeonip',true);
  await speak(page);await action(page,'accept','q4');
  assert.equal((await game(page)).status.q4,'accepted');

  await leave(page);await goIn(page,'faculty');
  await target(page,'prof');await speak(page);await collect(page,'scholar');
  await leave(page);await guide(page,'objective');
  await target(page,'yuri');await speak(page,0);await action(page,'accept','q2');
  await guide(page,'stop');await target(page,'bus');
  assert.equal(await page.locator('.quest-pin').getAttribute('data-anchor'),'object');
  await speak(page);await collect(page,'kpass');
  await guide(page,'objective');await target(page,'yuri');await speak(page,1);await action(page,'accept','q3');
  await goIn(page,'hall');await target(page,'cboard');await speak(page);await collect(page,'culture');
  await target(page,'board');await speak(page);await action(page,'accept','q5');
  await leave(page);await goIn(page,'cafe');
  await target(page,'minji');await speak(page);
  await target(page,'taeo');await speak(page);
  assert.deepEqual((await game(page)).party,['minji','taeo']);
  await shot(page,'08-party');await action(page,'close');
  await leave(page);await goIn(page,'hall');
  await target(page,'board');await speak(page);await collect(page,'supporters');
  assert.equal(await page.locator('.panel.clear h2').innerText(),'조치원에 자리를 잡았다');
  await shot(page,'09-chapter-clear');
  await action(page,'phone-tab','future');
  assert(await page.locator('.future-room .room-art').isVisible());
  assert.match(await panel(page).innerText(),/예상 잔액/);
  await action(page,'phone-tab','guild');
  assert.match(await panel(page).innerText(),/친구 초대 자리/);
  const complete=await game(page);
  assert.deepEqual(Object.values(complete.status),Array(5).fill('completed'));
  assert.equal(complete.cards.length,5);
  await page.reload();
  await page.locator('#tracker').waitFor();
  assert.equal((await game(page)).exp,215);
  await leave(page);await goIn(page,'home');
  await page.getByRole('button',{name:'내 방 보기'}).tap();
  assert(await page.locator('.old-room .room-art').isVisible());
  assert(await page.getByRole('button',{name:'시험 촬영 사진'}).isVisible());
  await action(page,'close');
  await leave(page);
  const distance=Number((await game(page)).meters);
  const joy=await page.locator('#joystick').boundingBox();
  await page.mouse.move(joy.x+joy.width*.88,joy.y+joy.height*.50);
  await page.mouse.down();
  await page.waitForFunction(value=>Number(document.querySelector('#preview').dataset.meters)>value+.18,distance);
  await page.mouse.up();
  const fromKeyboard=Number(await root(page).getAttribute('data-meters'));
  await page.keyboard.down('d');
  await page.waitForFunction(value=>Number(document.querySelector('#preview').dataset.meters)>value+.18,fromKeyboard);
  await page.keyboard.up('d');
  const fromTap=Number(await root(page).getAttribute('data-meters'));
  await page.touchscreen.tap(212,676);
  await page.waitForFunction(value=>Number(document.querySelector('#preview').dataset.meters)>value+.08,fromTap);
  for(const width of [320,360,430]) {
    await page.setViewportSize({width,height:812});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert(await page.locator('#map-button').isVisible());
  }
  assert.deepEqual(errors,[]);
  const result={firstSeconds:Number(firstSeconds.toFixed(2)),avatarHeightPct:Number((size*100).toFixed(1)),shoulderAvatarAreaPct:Number((area*100).toFixed(1)),quests:5,cards:5,party:complete.party,viewport:[390,844],captures:9};
  await writeFile(new URL('browser-check.json',out),`${JSON.stringify(result,null,2)}\n`);
  console.log(JSON.stringify(result));
} catch(error) {
  console.error(errors);
  throw error;
} finally { await browser.close(); }
