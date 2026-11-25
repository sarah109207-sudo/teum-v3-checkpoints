import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readSave, startChapter, writeSave } from './chapter.mjs';
import { advanceChapterTwo, startChapterTwo } from './chapter-two.mjs';
import { futureStory } from './story-state.mjs';
import { depthPatch } from './depth-state.mjs';
import { activateDiary, diaryByDeadline, diaryDeadline, diaryEntry, diaryOf, diaryPage, expireDiary,
  findDiaryClue, hearDiaryRumor, prepareDiary, restoreDiaryPage, rewriteDiary } from './diary-state.mjs';
import { byPlace } from './town.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const address=process.env.TEUM_PREVIEW_URL||new URL('./dist/index.html',import.meta.url).href;
const out=new URL('../reviews/story-spine/',import.meta.url);
const errors=[];
const entry='d1_yuri_deposit', accident='d7_accident';
const action=(page,id,value)=>page.locator(`#overlays [data-action="${id}"]${value===undefined?'':`[data-value="${value}"]`}`);
const click=(page,id,value)=>id==='close'&&value===undefined?page.locator('#overlays .close').tap():action(page,id,value).tap();
const step=(page,id)=>page.locator(`#coach[data-lesson="${id}"]`).waitFor();
const panel=(page,kind)=>page.locator(`#overlays[data-kind="${kind}"]`).waitFor();
const saved=async page=>readSave(await page.evaluate(()=>localStorage.getItem('teum.chapter1.v1')));
const shot=(page,name,animations='disabled')=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),animations,scale:'css'});
const wait=(page,ms)=>page.waitForTimeout(ms);
const base=()=>activateDiary(startChapter({profile:{department:'business'},date:'2026-11-26',seed:37}));
const charged=game=>({...game,story:{...game.story,openingSeen:true,charged:true}});

async function open(game,{place='home',position,reduced='reduce'}={}) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:reduced});
  page.setDefaultTimeout(18000);
  page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
  page.on('console',msg=>{if(msg.type()==='error'&&msg.text().includes('THREE.WebGLProgram'))errors.push(msg.text());});
  await page.clock.setFixedTime(new Date('2026-11-26T03:30:00Z'));
  if(game) {
    const here=byPlace[place]??byPlace.home;
    const state={...charged(game),place,position:position??[here.doorX,here.doorZ]};
    await page.addInitScript(raw=>{if(!localStorage.getItem('teum.chapter1.v1'))localStorage.setItem('teum.chapter1.v1',raw);},writeSave(state));
  }
  await page.goto(address);
  await page.locator('#preview[data-renderer="three-webgl"]').waitFor();
  return page;
}

async function phone(page,app) {
  await page.locator('#phone').tap();
  if(!await action(page,'future-tab',app).isVisible())await click(page,'phone-tab','future');
  await click(page,'future-tab',app);
}
async function quest(page,id) {
  await phone(page,'diary');await click(page,'diary-quest',id);await panel(page,'diary-quest');
}
async function throughDialogue(page,target) {
  for(let line=0;line<8&&await page.locator('#overlays[data-kind="dialogue"]').isVisible();line++)await click(page,'next-line');
  await panel(page,target);
}
function prepared(game,id) {
  if(!diaryPage(game,id).open)game=restoreDiaryPage(game,id);
  if(!diaryPage(game,id).rumor)game=hearDiaryRumor(game,id);
  for(const source of ['person','board','search'])game=findDiaryClue(game,id,source);
  return prepareDiary(game,id);
}
function later(game) {
  let state=startChapterTwo({...game,story:{...game.story,chapter2:true}},futureStory(game).meters);
  for(let i=0;i<4;i++)state=advanceChapterTwo(state,'opening');
  return state;
}

async function captureLens(state) {
  const guide=byPlace.home;
  const lens=await open(state,{place:'street',position:[guide.doorX,guide.doorZ]});
  await phone(lens,'lens');
  await click(lens,'diary-lens','home');await panel(lens,'diary-lens');
  await click(lens,'diary-focus','home');
  await lens.locator('.lens-viewfinder[data-focused="true"]').waitFor();
  await shot(lens,'05-yuri-home-future-lens');
  assert.equal(diaryOf(await saved(lens)).lens.home,entry);
  await lens.close();
}

async function verifyOtherCrisisScenes(includeEarlier) {
  if(includeEarlier) {
  const residence=await open(restoreDiaryPage(base(),entry));
  await residence.locator('#actions [data-chapter="depth-room"]').tap();
  await residence.keyboard.down('w');await wait(residence,1150);await residence.keyboard.up('w');
  await residence.keyboard.down('a');await wait(residence,650);await residence.keyboard.up('a');
  await residence.locator('#actions [data-chapter="depth-sleep"]').tap();
  const morning=await saved(residence);
  assert.equal(morning.depth.day,2);
  assert.equal(diaryOf(morning).charge,3);
  await residence.close();

  const loan='d2_loan';
  const registry=await open(prepared(depthPatch(base(),{day:5}),loan),{place:'hall'});
  await quest(registry,loan);await click(registry,'diary-visit','final');
  await click(registry,'diary-paper','enrollment');await click(registry,'diary-paper','consent');
  await click(registry,'diary-answer','submit');await panel(registry,'diary-rewrite');
  assert.equal(diaryPage(await saved(registry),loan).result,'after');
  assert.equal((await saved(registry)).depth.national,'applied');
  await registry.close();

  const career='d3_career';
  const professor=await open(prepared(depthPatch(base(),{day:7}),career),{place:'business'});
  await quest(professor,career);await click(professor,'diary-visit','final');
  await click(professor,'depth-pick-route','grad');
  for(let line=0;line<3;line++)await click(professor,'next-line');
  await panel(professor,'diary-rewrite');
  assert(await professor.getByText(/연구실 첫 출근/).isVisible());
  await professor.close();
  console.log('Bedtime recharge, scholarship papers and graduate-school counseling passed at 390px.');
  }

  const wages='d6_taeo_wage';
  let state=prepared(later(depthPatch(base(),{day:7})),wages);
  state=depthPatch(state,{day:diaryDeadline(state,diaryEntry(wages))});
  const shop=await open(state,{place:'cornerShop'});
  await quest(shop,wages);await click(shop,'diary-visit','final');
  await throughDialogue(shop,'c2-job');await click(shop,'c2-job','accept');
  await shop.locator('#overlays:empty').waitFor({state:'attached'});
  await shop.locator('#actions [data-value="boss"]').tap();
  await throughDialogue(shop,'c2-contract');
  await click(shop,'depth-offer-card','boss');
  await click(shop,'depth-present','labor_contract');
  await throughDialogue(shop,'c2-contract');
  await click(shop,'c2-contract','tell');
  await click(shop,'c2-slip','hourly');
  await click(shop,'c2-slip','holiday');
  await click(shop,'depth-offer-card','wage');
  await click(shop,'depth-present','min_wage');
  await panel(shop,'diary-rewrite');
  assert.equal(diaryPage(await saved(shop),wages).result,'after');
  await shop.close();
  console.log('Interview, written contract, hourly pay, holiday pay and the D-day wage diary passed at 390px.');
}

await mkdir(out,{recursive:true});
try {
  if(process.argv.includes('--cases')||process.argv.includes('--wages')) {
    await verifyOtherCrisisScenes(!process.argv.includes('--wages'));
    assert.deepEqual(errors,[]);
    process.exitCode=0;
  } else if(process.argv.includes('--lens')) {
    await captureLens(restoreDiaryPage(base(),entry));
    assert.deepEqual(errors,[]);
  } else {
  const first=await open(null,{reduced:'no-preference'});
  await first.getByRole('button',{name:'내 집에서 시작'}).tap();
  await click(first,'skip-opening');
  await step(first,'desk');
  await first.keyboard.down('w');await wait(first,1450);await first.keyboard.up('w');
  await first.keyboard.down('d');await wait(first,1020);await first.keyboard.up('d');
  await step(first,'phone');
  await first.locator('#actions [data-chapter="depth-plug"]').tap();
  await first.locator('#phone').tap();
  await first.getByRole('heading',{name:'3년 뒤 내 폰'}).waitFor();
  assert.equal(await first.locator('.spine-app').count(),7);
  await shot(first,'01-future-phone-home');
  await click(first,'future-tab','diary');
  assert(await first.getByText('20■■.■■.■■ 유■가 울면서 전화■ ■■').isVisible());
  await click(first,'diary-restore',entry);
  await step(first,'door');
  await first.locator('.spine-page-copy').evaluate(el=>{for(const animation of el.getAnimations()){animation.pause();animation.currentTime=620;}});
  await shot(first,'02-diary-recovery','allow');
  assert.equal(diaryOf(await saved(first)).charge,2);
  await click(first,'future-tab','calendar');
  assert(await first.getByText('2026.11.28',{exact:true}).isVisible());
  await shot(first,'03-dday-calendar');
  await click(first,'close');
  await first.locator('#exit').tap();
  await step(first,'orbit');
  await first.locator('#zoom').tap();
  for(let i=0;i<5&&await first.locator('#coach[data-lesson="orbit"]').isVisible();i++) {
    await first.mouse.move(53,384);await first.mouse.down();await first.mouse.move(347,384,{steps:8});await first.mouse.up();
  }
  await step(first,'npc');
  await first.locator('#actions [data-chapter="target"][data-value="landlord"]').tap();
  await step(first,'card');
  await click(first,'next-line');
  await click(first,'depth-present','jeonip');
  await click(first,'next-line');
  await step(first,'log');
  await first.locator('#quest-log').tap();await step(first,'map');await click(first,'close');
  await first.locator('#map-button').tap();await click(first,'guide','office');
  const tutorialState=await saved(first);
  assert.equal(tutorialState.depth.tutorial.step,8);
  assert(!tutorialState.cards.includes('jeonip'));
  await first.close();
  console.log('Fresh 390px onboarding: home, diary restore, D-day and eight steps passed.');

  const clues=await open(tutorialState);
  await quest(clues,entry);
  await click(clues,'diary-visit','rumor');
  await panel(clues,'dialogue');await click(clues,'next-line');
  await click(clues,'diary-visit','search');
  await click(clues,'diary-search','0');
  assert(diaryPage(await saved(clues),entry).clues.includes('search'));
  await shot(clues,'04-search-history');
  const learned=await saved(clues);
  await clues.close();

  await captureLens(learned);

  const contract=await open(prepared(depthPatch(learned,{day:3}),entry),{reduced:'no-preference'});
  await quest(contract,entry);
  await click(contract,'diary-visit','final');
  await panel(contract,'depth-present');
  assert.equal(await contract.locator('.card-hand button').count(),3);
  await shot(contract,'06-dday-card');
  await click(contract,'depth-present','youth-rent');await click(contract,'next-line');
  await click(contract,'depth-present','jeonip');await click(contract,'next-line');
  await panel(contract,'diary-rewrite');
  await contract.locator('.spine-rewrite').evaluate(el=>{for(const animation of el.getAnimations({subtree:true})){animation.pause();animation.currentTime=1150;}});
  await shot(contract,'07-diary-rewrite','allow');
  assert.equal(diaryPage(await saved(contract),entry).result,'after');
  await contract.close();
  console.log('Rumor, search clue, live lens, wrong-card retry and D-day rewrite passed.');

  let second=later(depthPatch(base(),{day:7}));
  second=prepared(second,accident);
  second=depthPatch(second,{day:diaryDeadline(second,diaryEntry(accident))});
  assert(diaryByDeadline(second,accident));
  const commute=await open(second);
  await quest(commute,accident);await click(commute,'diary-visit','final');
  await panel(commute,'diary-choice');await click(commute,'diary-answer','bus');
  await click(commute,'diary-rewrite-next');
  await commute.getByText('다시 채워진 계절',{exact:true}).waitFor();
  await shot(commute,'08-accident-avoided-album');
  const after=await saved(commute);
  assert.equal(after.mobility.crashes,0);
  assert.equal(diaryPage(after,accident).result,'avoided');
  await commute.close();
  console.log('D-day bus avoidance filled the future photo album.');

  const ended=expireDiary(depthPatch(rewriteDiary(second,accident,'avoided'),{day:25}));
  const ending=await open({...ended,chapterTwo:{...ended.chapterTwo,phase:'party'}});
  await ending.locator('#tracker').tap();await panel(ending,'diary-end');
  await click(ending,'diary-fragment','2');
  assert(await ending.getByText('다음 장 · 잠김',{exact:true}).isVisible());
  assert.deepEqual(diaryOf(await saved(ending)).fragments,[2]);
  await ending.close();
  assert.deepEqual(errors,[]);
  console.log('Final page reveal and chapter-three lock verified.');
  }
} finally { await browser.close(); }
