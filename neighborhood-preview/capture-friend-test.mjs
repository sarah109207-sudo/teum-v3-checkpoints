import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { completeDiaryQuest, writeSave, startChapter, readSave } from './chapter.mjs';
import { endingTitles, nameEnding, predict } from '../simulation/forecast.mjs';
import { endingName } from './ending-view.mjs';
import { depthPatch } from './depth-state.mjs';
import { activateDiary, diaryEntries, findDiaryClue, hearDiaryRumor, prepareDiary,
  recoverDiaryFragment, restoreDiaryPage, rewriteDiary } from './diary-state.mjs';
import { tutorialRecord, tutorialStart } from './tutorial.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const base=process.env.TEUM_PREVIEW_URL??new URL('./dist/index.html',import.meta.url).href;
const testUrl=new URL(base);testUrl.searchParams.set('test','1');
const out=new URL('../reviews/friend-test/',import.meta.url);await mkdir(out,{recursive:true});
const errors=[],testKey='teum.chapter1.test.v1',logKey='teum.friend-test.v1';
const id='d1_yuri_deposit';
const selector=(page,name,value)=>page.locator(`#overlays [data-action="${name}"]${value===undefined?'':`[data-value="${value}"]`}`);
const tap=(page,name,value)=>selector(page,name,value).tap();
const read=(page,key)=>page.evaluate(key=>localStorage.getItem(key),key);
const log=async page=>JSON.parse(await read(page,logKey));
const sheet=(page,kind)=>page.locator(`#overlays[data-kind="${kind}"]`);
const capture=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css',animations:'disabled'});
const seed=()=>activateDiary(startChapter({date:'2026-11-26',seed:37,profile:{name:'비공개검증닉',monthlyIncome:592370000,assets:949240000,age:24}}));
const ready=state=>{
  let game=restoreDiaryPage(state,id);
  game=hearDiaryRumor(game,id);
  for(const source of ['person','board','search'])game=findDiaryClue(game,id,source);
  return prepareDiary(game,id);
};
const setup=game=>({...game,place:'home',status:{...game.status,q1:'completed'},story:{...game.story,openingSeen:true,charged:true,scholarship:'yes'}});
async function open(state=null,{test=true,clock=false}={}) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(27000);page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
  if(clock)await page.clock.install({time:new Date('2026-11-26T02:00:00Z')});
  if(state)await page.addInitScript(({key,raw})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,raw);
  },{key:test?testKey:'teum.chapter1.v1',raw:writeSave(state)});
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined});
  });
  await page.goto(test?testUrl.href:base);
  await page.locator('#preview[data-renderer="three-webgl"]').waitFor();
  return page;
}

async function endingFixture(outcome) {
  let game=setup(seed());
  const primary={money:'d2_loan',people:id,path:'d3_career'};
  for(const row of diaryEntries.filter(row=>row.chapter===1&&row.main)) {
    const result=primary[outcome]===row.id?'after':outcome==='retry'?'missed':'partial';
    game=rewriteDiary(game,row.id,result);
    if(result==='after')game=completeDiaryQuest(game,row.id);
  }
  game=recoverDiaryFragment(game,1);
  const profiles={ordinary:{balance:470000,extra:21000},money:{balance:2400000,extra:37000},
    people:{balance:1400000,extra:37000,relation:100},path:{balance:1500000,extra:37000,dream:98},retry:{balance:-5,extra:35000}};
  const config=profiles[outcome];
  let brain={...game.brain,flags:outcome==='people'?['kept-in-touch']:[],mind:100,dream:config.dream??26,
    relations:{...game.brain.relations,yuri:config.relation??32,mom:35},
    money:{...game.brain.money,balance:config.balance,income:game.brain.money.fixed+config.extra}};
  if(outcome==='path')brain={...brain,journal:[{action:'quest-complete',label:'연습',practice:true},{action:'quest-complete',label:'촬영',practice:true}]};
  if(outcome==='ordinary') {
    for(let extra=9000;extra<33000;extra+=1500) {
      brain={...brain,money:{...brain.money,income:brain.money.fixed+extra}};
      if(nameEnding(predict(brain))===endingTitles[0])break;
    }
  }
  return {...game,brain};
}
try {
  const plain=await open(null,{test:false});assert.equal(await read(plain,logKey),null);await plain.close();
  const early=await open();
  await tap(early,'friend-settings');await tap(early,'friend-end');
  await early.getByRole('button',{name:'결과 복사'}).waitFor();
  assert.equal((await log(early)).last.screen,'나 확인하기');
  await early.close();
  const newcomer=await open();
  assert.equal(await newcomer.locator('#identity input[name=preset]').count(),13);
  await newcomer.locator('.preset-tile').filter({hasText:'검정 재킷'}).tap();
  await newcomer.locator('.preset-picker').scrollIntoViewIfNeeded();
  await capture(newcomer,'01-character-presets');
  await newcomer.getByRole('button',{name:'내 집에서 시작'}).tap();
  await tap(newcomer,'skip-opening');
  await newcomer.locator('#preview[data-player-preset=m6][data-player-model=sheet]').waitFor();
  assert.equal(await read(newcomer,'teum.chapter1.v1'),null);
  assert.equal(readSave(await read(newcomer,testKey)).personal.preset,'m6');
  assert((await log(newcomer)).tutorial.desk.start>0);
  await newcomer.close();
  console.log('Test save isolation and live character-sheet preset checked.');

  const active=await open(setup({...ready(depthPatch(seed(),{day:3})),cards:['national_scholarship']}),{clock:true});
  await active.locator('#phone').tap();
  await tap(active,'phone-tab','dex');
  await tap(active,'view-card','national_scholarship');
  await active.evaluate(()=>document.addEventListener('click',event=>{
    if(event.target.closest('.official-sources a'))event.preventDefault();
  }));
  await active.locator('.official-sources summary').tap();
  await active.locator('[data-test-today]').tap();
  await active.locator('.official-sources a:not([data-test-today])').first().tap();
  await active.clock.fastForward(16200);
  assert.equal((await log(active)).idle.length,1);
  assert.deepEqual((await log(active)).clicks.map(row=>row.kind),['more','today','source']);
  await active.locator('#overlays .close').tap();
  if(!await selector(active,'phone-tab','future').isVisible())await active.locator('#phone').tap();
  await tap(active,'phone-tab','future');await tap(active,'future-tab','diary');await tap(active,'diary-quest',id);
  await tap(active,'diary-visit','final');
  await tap(active,'depth-present','jeonip');
  await tap(active,'next-line');
  await sheet(active,'diary-rewrite').waitFor();
  assert.equal((await log(active)).quests[id].status,'done');
  const measured=(await log(active)).quests[id];assert(measured.start&&measured.end>=measured.start);
  await tap(active,'diary-rewrite-next');
  await tap(active,'phone-tab','messages');await tap(active,'player-settings');await tap(active,'friend-end');
  const form=active.locator('#friend-survey');
  await form.getByText('응',{exact:true}).tap();
  await form.locator('[name=fun]').fill('카드 내밀고 기록 바뀌는 순간');
  await form.locator('[name=friction]').fill('지도 방향을 잠깐 헷갈렸어');
  await active.evaluate(()=>{document.execCommand=()=>false;});
  await form.getByRole('button',{name:'결과 복사'}).tap();
  const report=await active.locator('.friend-copy-text').inputValue();
  assert.match(report,/현실의 너도 오늘 할 수 있어 1회/);
  assert.match(report,/15초 이상 멈춤 1회/);
  assert.match(report,/다음 일기 열어 보고 싶어\? 응/);
  assert.doesNotMatch(report,/비공개검증닉|592370000|949240000/);
  await capture(active,'04-survey-and-copy');
  await active.close();
  console.log('Idle, source clicks, quest timestamps, local survey, and privacy-filtered report checked.');

  const images=[];
  for(const [index,kind] of ['ordinary','money','people','path','retry'].entries()) {
    const game=await endingFixture(kind);
    assert.equal(nameEnding(predict(game.brain)),endingTitles[index]);
    const page=await open(game);
    await page.locator('#tracker').tap();await sheet(page,'diary-end').waitFor();
    await page.getByRole('heading',{name:'3년 뒤의 나'}).waitFor();
    await page.getByText(endingName(endingTitles[index]),{exact:false}).waitFor();
    assert(await selector(page,'share-ending').isVisible());
    assert((await log(page)).endedAt);
    const panel=page.locator('#overlays .panel');
    const shot=await panel.screenshot({animations:'disabled',scale:'css'});
    images.push('data:image/png;base64,'+shot.toString('base64'));
    if(index===3) {
      await capture(page,'02-ending-share');
      await tap(page,'share-ending');await sheet(page,'ending-share').waitFor();
      await page.evaluate(()=>{document.execCommand=()=>false;});
      await tap(page,'share-link-copy');
      if(testUrl.protocol.startsWith('http'))assert((await page.locator('.friend-copy-text').inputValue()).includes('?test=1'));
      else await page.getByText('웹 주소에서 열면 공유 링크를 복사할 수 있어요.').waitFor();
    }
    await page.close();
  }
  const gallery=await browser.newPage({viewport:{width:1190,height:1700},deviceScaleFactor:1});
  await gallery.setContent(`<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;padding:24px;background:#ded2bf;color:#403529;font:800 25px Malgun Gothic,sans-serif}
    h1{font-size:27px;margin:0 0 14px}main{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;align-items:start}
    img{width:100%;display:block;border-radius:16px;box-shadow:0 3px 16px #46352035}</style>
    <h1>틈 · 3년 뒤의 나</h1><main>${images.map(src=>`<img src="${src}">`).join('')}</main>`);
  await gallery.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  await gallery.locator('body').screenshot({path:fileURLToPath(new URL('03-five-endings.png',out)),scale:'css'});
  assert.deepEqual(errors,[]);
  console.log('Five ending variants, chapter-one survey, and share link checked.');
} finally {await browser.close();}
