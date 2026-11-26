import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { questDecision,readSave,startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary,diaryOf,restoreDiaryPage } from '../neighborhood-preview/diary-state.mjs';
import { backupCode,backupText,saveVersion } from '../neighborhood-preview/save-format.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const url=new URL(process.env.TEUM_PREVIEW_URL??new URL('../neighborhood-preview/dist/index.html',import.meta.url));
url.searchParams.set('test','1');
const slot='teum.chapter1.test.v1',liveSlot='teum.chapter1.v1';
const target=new URL('../reviews/save-stability/',import.meta.url);
const errors=[];
const marker='저장 검증용 예외';

const fresh=activateDiary(startChapter({profile:{name:'테스트하나'},seed:7,date:'2026-11-26'}));
let middle=restoreDiaryPage(questDecision(fresh,'q1','accepted'),'d1_yuri_deposit');
middle={...middle,story:{...middle.story,openingSeen:true,charged:true},place:'street'};
const read=page=>page.evaluate(key=>localStorage.getItem(key),slot);
const tap=(page,id,value)=>page.locator(`#overlays [data-action=${id}]${value?`[data-value=${value}]`:''}`).tap();
const settings=async page=>{await page.locator('#phone').tap();await tap(page,'player-settings');};

async function open(raw) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  page.setDefaultTimeout(42000);
  page.on('pageerror',error=>{if(!error.message.includes(marker))errors.push(error.message);});
  await page.addInitScript(({slot,raw,liveSlot})=>{
    if(!sessionStorage.getItem('fixture-initialized')) {
      localStorage.setItem(slot,raw);
      localStorage.setItem(liveSlot,'기존 슬롯 보존 확인');
      sessionStorage.setItem('fixture-initialized','1');
    }
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.testClipboard=text;}}});
  },{slot,raw,liveSlot});
  await page.goto(url.href);
  await page.locator('#preview[data-renderer=three-webgl]').waitFor();
  return page;
}

try {
  await mkdir(target,{recursive:true});
  const active=await open(writeSave(middle));
  await active.locator('#phone').tap();
  await tap(active,'phone-tab','future');
  await tap(active,'future-tab','diary');
  await tap(active,'diary-restore','d2_loan');
  const playing=readSave(await read(active));
  assert(diaryOf(playing).rows.d2_loan.open);
  await active.reload();
  await active.locator('#preview[data-renderer=three-webgl]').waitFor();
  const resumed=readSave(await read(active));
  assert.equal(resumed.status.q1,'accepted');
  assert.equal(diaryOf(resumed).charge,diaryOf(playing).charge);
  assert(diaryOf(resumed).rows.d2_loan.open);
  await settings(active);
  await active.evaluate(marker=>{setTimeout(()=>{throw new Error(marker+' 테스트하나');},0);},marker);
  await active.waitForFunction(marker=>localStorage.getItem('teum.friend-test.v1')?.includes(marker),marker);
  await tap(active,'save-copy');
  const copied=await active.evaluate(()=>window.testClipboard);
  assert.equal(readSave(backupText(copied)).status.q1,'accepted');
  await tap(active,'friend-end');
  await active.getByRole('button',{name:'결과 복사'}).tap();
  const report=await active.evaluate(()=>window.testClipboard);
  assert.match(report,/설정 · .*저장 검증용 예외/);
  assert.doesNotMatch(report,/테스트하나/);
  await active.close();
  console.log('1장 실제 일기 복구 → 새로고침 → 배터리·퀘스트 보존, 백업 복사와 JS 오류 보고 확인.');

  const damaged=await open('{"version":1,broken');
  await damaged.getByRole('heading',{name:'저장을 복구할 수 없어요'}).waitFor();
  await damaged.screenshot({path:fileURLToPath(new URL('save-recovery.png',target)),scale:'css'});
  await tap(damaged,'save-import');
  await damaged.locator('#save-backup-code').fill('TEUM:bad!');
  await damaged.getByRole('button',{name:'불러오기',exact:true}).tap();
  await damaged.getByRole('alert').getByText('백업 코드를 읽을 수 없어요.',{exact:false}).waitFor();
  assert.equal(await read(damaged),'{"version":1,broken');
  await damaged.locator('#save-backup-code').fill(backupCode(writeSave(middle)));
  await Promise.all([damaged.waitForEvent('load'),damaged.getByRole('button',{name:'불러오기',exact:true}).tap()]);
  await damaged.locator('#preview[data-renderer=three-webgl]').waitFor();
  assert.equal(readSave(await read(damaged)).status.q1,'accepted');
  await settings(damaged);
  await damaged.screenshot({path:fileURLToPath(new URL('save-settings.png',target)),scale:'css'});
  await tap(damaged,'save-reset');
  await damaged.getByRole('heading',{name:'처음부터 다시 시작할까요?'}).waitFor();
  await tap(damaged,'save-reset-confirm');
  await damaged.getByRole('heading',{name:'나 확인하기'}).waitFor({timeout:60000});
  assert.equal(await read(damaged),null);
  assert.equal(await damaged.evaluate(key=>localStorage.getItem(key),liveSlot),'기존 슬롯 보존 확인');
  await damaged.close();
  console.log('깨진 저장 → 오류 안내, 잘못된 붙여넣기 보존, 백업 복구, 테스트 슬롯만 초기화 확인.');

  const old=JSON.parse(writeSave(middle));old.version=1;delete old.acceptedQuests;
  const legacy=await open(JSON.stringify(old));
  const upgraded=JSON.parse(await read(legacy));
  assert.equal(upgraded.version,saveVersion);
  assert.deepEqual(upgraded.acceptedQuests,['q1']);
  assert.equal(readSave(JSON.stringify(upgraded)).personal.name,'테스트하나');
  await legacy.close();
  assert.deepEqual(errors,[]);
  console.log('v1 저장 → v2 자동 변환 및 원본 진행 보존 확인.');
} finally {await browser.close();}
