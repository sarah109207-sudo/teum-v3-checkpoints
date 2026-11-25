import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cards, cardVerdict, order } from './chapter.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT || 'playwright');
const out=new URL('../reviews/chapter-1-reinforcement/',import.meta.url);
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
async function guide(page,id) {
  await page.locator('#map-button').tap();
  await action(page,'guide',id);
  assert(await panel(page).locator('polyline').count());
  await action(page,'walk-guidance');
}
async function goIn(page,id) {
  await guide(page,id);
  const door=page.locator(`[data-chapter="enter"][data-value="${id}"]`);
  await door.waitFor({timeout:26000});
  await door.tap();
  assert.equal(await root(page).getAttribute('data-place'),id);
  assert.equal(await root(page).getAttribute('data-view'),'inside');
}
async function leave(page) { await page.locator('#exit').tap(); }

async function collect(page,id,recordKey=false) {
  await page.locator('.panel.key').waitFor();
  if(recordKey) {
    assert.equal(await page.locator('.panel.key h2').innerText(),'현실 열쇠 발견');
    assert(parseFloat(await page.locator('.panel.key h2').evaluate(el=>getComputedStyle(el).fontSize))>=30);
    await page.waitForFunction(()=>window.keyFeedback.froze);
    const feedback=await page.evaluate(()=>window.keyFeedback);
    assert(feedback.froze);
    assert.equal(feedback.tones,3);
    assert.deepEqual(feedback.vibration,[28,48,36]);
  }
  const paper=page.locator('.paper');
  await paper.waitFor();
  const card=cards[id];
  const verdict=cardVerdict(await game(page),id);
  assert.equal(await page.locator('.card h2').innerText(),card.t);
  assert((await paper.textContent()).includes(card.p));
  if(id!=='youth-rent') assert((await paper.textContent()).includes(card.vr));
  const next=id==='youth-rent' ? verdict.next : card.next;
  if (next) assert((await paper.textContent()).includes(next));
  assert.equal(await paper.locator('.verdict b').innerText(),verdict.outcome);
  if(id==='youth-rent') {
    assert.equal(await paper.locator('.official-sources summary').innerText(),'더보기 · 공식 출처');
    assert(await paper.locator('.card-timing').isVisible());
  }
  if(id==='scholar') assert.match(await paper.innerText(),/한 달 소득을 모르면/);
  for(const [text,url] of card.src) {
    const link=paper.getByText(text,{exact:true});
    assert.equal(await link.count(),1);
    if(url) assert.equal(await link.getAttribute('href'),url);
  }
  await action(page,'finish-card',id);
  if(await page.locator('.panel.level').count())await action(page,'after-level');
}

async function readableHud(page) {
  const fonts=await page.locator('.tracker b,.tracker small,.mini-title,.control:visible,.bottom button:visible').evaluateAll(nodes=>
    nodes.map(node=>parseFloat(getComputedStyle(node).fontSize)));
  assert(fonts.length&&fonts.every(size=>size>=13));
  await page.waitForFunction(()=>Number(document.querySelector('#minimap').dataset.labelCssPx)>=13&&Number(document.querySelector('#minimap').dataset.labelCount)>=2);
}

try {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  page.setDefaultTimeout(14000);
  page.on('pageerror',error=>errors.push(error.message));
  const requests=[];
  page.on('request',request=>requests.push([request.method(),request.url()]));
  await page.addInitScript(()=>{
    window.keyFeedback={froze:false,tones:0,vibration:[]};
    Object.defineProperty(navigator,'vibrate',{value:pattern=>{window.keyFeedback.vibration=pattern;return true;}});
    const create=AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator=function() {window.keyFeedback.tones++;return create.call(this);};
    document.addEventListener('DOMContentLoaded',()=>{
      new MutationObserver(()=>{
        if(document.querySelector('#preview').hasAttribute('data-frozen')) window.keyFeedback.froze=true;
      }).observe(document.querySelector('#preview'),{attributes:true,attributeFilter:['data-frozen']});
    },{once:true});
  });
  const started=performance.now();
  await page.goto(address);
  await page.locator('[data-renderer="three-webgl"]').waitFor();
  const income=page.getByLabel('한 달 소득 (만 원)',{exact:true});
  const assets=page.getByLabel('자산 (만 원)',{exact:true});
  assert.equal(await income.getAttribute('placeholder'),'모름');
  assert.equal(await assets.getAttribute('placeholder'),'모름');
  assert.equal(await page.getByLabel('나이',{exact:true}).inputValue(),'');
  assert.equal(await page.getByLabel('이름',{exact:true}).inputValue(),'');
  await income.fill('1,000');
  assert.equal(await page.locator('#monthlyIncome-preview').textContent(),'1,000만 원');
  assert(await page.locator('#monthlyIncome-warning').isVisible());
  await shot(page,'01-profile-finances');
  await income.fill('0');
  await assets.fill('25');
  await page.getByRole('button',{name:'원룸 복도에서 시작'}).tap();
  await page.locator('.quest-pin[data-value="landlord"]').waitFor();
  const firstSeconds=(performance.now()-started)/1000;
  assert(firstSeconds<30);
  const personal=(await game(page)).personal;
  assert.equal(personal.age,23);
  assert.equal(personal.name,'고세종');
  assert.equal(personal.assets,250000);
  assert.equal(await page.locator('.quest-pin').getAttribute('data-anchor'),'npc');
  await readableHud(page);
  await target(page,'landlord');await speak(page,1);
  await page.locator('.panel.quest').waitFor();
  await action(page,'defer','q1');
  assert.equal((await game(page)).status.q1,'deferred');
  await target(page,'landlord');await speak(page,0);await action(page,'accept','q1');
  assert.equal((await game(page)).status.q1,'accepted');
  const rent=page.locator('#actions [data-chapter="rent-quest"]');
  await rent.tap();await speak(page);
  assert.equal(await page.locator('.panel.quest h2').innerText(),'월세 부담을 줄일 길 찾기');
  await shot(page,'02-rent-quest');
  await action(page,'accept','rent');
  await rent.tap();await speak(page);
  await action(page,'rent-check');
  await page.locator('#rent-age input').fill('23');
  await page.getByRole('button',{name:'답하기'}).tap();
  await action(page,'rent-answer','yes');
  await action(page,'rent-answer','no');
  await collect(page,'youth-rent',true);
  assert.equal((await game(page)).status.rent,'completed');
  assert.equal((await game(page)).status.q1,'accepted');
  await page.reload();
  await page.locator('#tracker').waitFor();
  await page.locator('#phone').tap();await action(page,'edit-finances');
  assert.equal(await income.inputValue(),'0');
  assert.equal(await assets.inputValue(),'25');
  await income.fill('');await assets.fill('');
  await page.getByRole('button',{name:'저장',exact:true}).tap();
  assert.equal((await game(page)).personal.monthlyIncome,null);
  assert.equal((await game(page)).personal.assets,null);
  await action(page,'phone-tab','dex');
  await page.getByRole('button',{name:'청년월세 지원 (국토교통부) · 확인 필요'}).waitFor();
  await action(page,'close');
  await leave(page);
  await page.locator('#look').tap();
  await page.waitForFunction(()=>document.querySelector('#preview').dataset.measuredView==='shoulder');
  const area=Number(await root(page).getAttribute('data-avatar-area'));
  const avatarX=Number(await root(page).getAttribute('data-avatar-x'));
  assert(area<.25,`Shoulder avatar occupies ${area*100}%`);
  assert(avatarX>=.16&&avatarX<=.43,`Shoulder avatar center is ${avatarX*100}% from the left`);
  await page.locator('#look').tap();
  await page.waitForFunction(()=>document.querySelector('#preview').dataset.view==='overhead');
  await guide(page,'office');
  await page.waitForFunction(()=>document.querySelector('#preview').dataset.measuredView==='overhead'&&document.querySelector('#preview').dataset.walking==='true' && Number(document.querySelector('#preview').dataset.meters)>.24);
  const size=Number(await root(page).getAttribute('data-avatar-height'));
  assert(size>=.15&&size<=.18,`Overhead avatar is ${(size*100).toFixed(1)}% of screen height`);
  await shot(page,'03-street-camera');
  console.log('Finished profile, rent quest, and street captures. Checking main chapter progression.');
  await page.locator('[data-chapter="enter"][data-value="office"]').tap();
  await page.locator('.quest-pin[data-value="clerk"]').waitFor();
  await target(page,'clerk');await speak(page);await collect(page,'jeonip');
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
  await action(page,'close');
  await leave(page);await goIn(page,'hall');
  await target(page,'board');await speak(page);await collect(page,'supporters');
  assert.equal(await page.locator('.panel.clear h2').innerText(),'조치원에 자리를 잡았다');
  await action(page,'phone-tab','future');
  assert(await page.locator('.future-room .room-art').isVisible());
  assert.match(await panel(page).innerText(),/예상 잔액/);
  await action(page,'phone-tab','guild');
  assert.match(await panel(page).innerText(),/친구 초대 자리/);
  const complete=await game(page);
  assert(order.every(id=>complete.status[id]==='completed'));
  assert.equal(complete.cards.length,6);
  await page.reload();
  await page.locator('#tracker').waitFor();
  assert.equal((await game(page)).exp,225);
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
    await readableHud(page);
  }
  assert.deepEqual(errors,[]);
  assert(requests.every(([method,url])=>method==='GET'&&new URL(url).origin===new URL(address).origin));
  const result={firstSeconds:Number(firstSeconds.toFixed(2)),avatarHeightPct:Number((size*100).toFixed(1)),shoulderAvatarAreaPct:Number((area*100).toFixed(1)),mainQuests:5,sideQuests:1,cards:6,party:complete.party,viewport:[390,844],captures:3,minimumHudFont:13,financialInput:['zero','unknown','reload','local only'],keyFeedback:['freeze','chime','vibration','automatic card']};
  await writeFile(new URL('browser-check.json',out),`${JSON.stringify(result,null,2)}\n`);
  console.log(JSON.stringify(result));
} catch(error) {
  console.error(errors);
  throw error;
} finally { await browser.close(); }
