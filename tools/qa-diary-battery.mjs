import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary,diaryPatch,hearDiaryRumor,restoreDiaryPage } from '../neighborhood-preview/diary-state.mjs';
import { sleepThroughDiaryDay } from '../neighborhood-preview/diary-progression.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const url=new URL('/play/jochiwon?test=1',process.env.TEUM_PREVIEW_URL??'http://127.0.0.1:4481/').href;
const output=new URL('../reviews/diary-battery/',import.meta.url);
const key='teum.chapter1.test.v1';
const errors=[];
const day1=activateDiary(startChapter({seed:42,date:'2026-11-26'}));
day1.story={...day1.story,openingSeen:true,charged:true};

async function open(state) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({key,raw})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,raw);
  },{key,raw:writeSave(state)});
  assert.equal((await page.goto(url)).status(),200);
  await futurePhone(page);
  return page;
}

async function futurePhone(page) {
  await page.locator('#phone').tap();
  await page.getByRole('button',{name:'3년 뒤',exact:true}).tap();
}

const screenshot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name,output)),scale:'css',animations:'disabled'});

try {
  await mkdir(output,{recursive:true});
  const tutorial=await open(day1);
  assert.equal(await tutorial.locator('.spine-battery strong').textContent(),'5 / 5');
  await screenshot(tutorial,'01-tutorial-five-390.png');
  await tutorial.close();

  const day3=sleepThroughDiaryDay(sleepThroughDiaryDay(day1));
  const pages=['d1_yuri_deposit','d2_loan','d5_culture'].reduce((state,id)=>restoreDiaryPage(state,id),day3);
  const prepared=diaryPatch(hearDiaryRumor(pages,'d5_culture'),{charge:1});
  const phone=await open(prepared);
  await phone.getByRole('button',{name:'일기',exact:true}).tap();
  await phone.locator('[data-action="diary-restore"][data-value="d3_career"]').tap();
  assert.equal(await phone.locator('.spine-battery strong').textContent(),'1 / 3');
  await phone.getByRole('button',{name:'‹ 폰 홈',exact:true}).tap();
  await phone.getByRole('button',{name:'검색 기록',exact:true}).tap();
  await phone.getByRole('button',{name:'문화패스 내 나이',exact:true}).tap();
  assert.equal(await phone.locator('.spine-battery strong').textContent(),'0 / 3');
  const note=phone.getByRole('region',{name:'배터리와 다음 할 일'});
  await note.getByText('내일 아침 충전돼요',{exact:true}).waitFor();
  assert.equal(await note.getByRole('button').count(),1);
  await screenshot(phone,'02-depleted-suggestion-390.png');
  await note.getByRole('button',{name:'내 방 계약 확인하기'}).tap();
  const lead=phone.locator('#overlays[data-kind="diary-quest"] [data-action="diary-visit"][data-value="rumor"]');
  await lead.waitFor();
  assert.equal(await lead.textContent(),'말 걸러 가기');
  await phone.reload();
  await futurePhone(phone);
  assert.equal(await phone.locator('.spine-battery strong').textContent(),'0 / 3');
  await phone.getByText('내일 아침 충전돼요',{exact:true}).waitFor();
  await phone.close();
  assert.deepEqual(errors,[]);
  console.log('390px Chrome: 5/5 on day one, main entry stays free, optional search uses the last charge, one reachable quest, depleted save persists.');
} finally {
  await browser.close();
}
