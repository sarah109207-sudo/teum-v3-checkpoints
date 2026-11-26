import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveBuild } from './local-build-server.mjs';
import { chapterTwoPreview,writeSave } from '../neighborhood-preview/chapter.mjs';
import { startChapterTwo } from '../neighborhood-preview/chapter-two.mjs';
import { seoulBudget } from '../neighborhood-preview/chapter-three.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const uri=new URL('../reviews/chapter-three-seoul/',import.meta.url);
const save='teum.chapter1.test.v1',issues=[];
const baseline={money:1,home:1,school:1,people:1};
const second=startChapterTwo(chapterTwoPreview('2026-11-27'),baseline);
const fixture=writeSave({...second,chapterTwo:{...second.chapterTwo,phase:'complete',ending:4,chapter3:true}});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
page.setDefaultTimeout(43000);
page.on('pageerror',error=>issues.push(error.message));
page.on('console',message=>{if(message.type()==='error')issues.push(message.text());});
const panel=kind=>page.locator(`#overlays[data-kind="c3-${kind}"]`);
const action=(name,value)=>page.locator(`#overlays [data-action="c3-${name}"]${value===undefined?'':`[data-value="${value}"]`}`);
const tap=(name,value)=>action(name,value).first().tap();
const stored=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),save);
const snap=name=>process.env.TEUM_CAPTURE_SEOUL!=='0'&&page.screenshot({path:fileURLToPath(new URL(name+'.png',uri)),scale:'css',animations:'disabled'});
const heading=text=>page.getByRole('heading',{name:text,exact:true}).waitFor();

async function record(clue) {
  await tap('visit',clue);
  if(await panel('world').count())await tap('site');
  await tap('record-clue',clue);
}
async function gather(searchText) {
  await record('person');await record('board');
  await tap('phone','search');
  await panel('phone').getByRole('button',{name:searchText,exact:true}).tap();
  await tap('collect');
}
async function openEntry(id) {
  await phoneDiary();
  await tap('entry',id);await tap('restore',id);
}
async function phoneDiary() {
  if(await action('phone','diary').count())await tap('phone','diary');
  else {
    await tap('phone');
    if(!await action('entry').count())await tap('phone','diary');
  }
}

try {
  await mkdir(uri,{recursive:true});
  await page.addInitScript(({save,fixture})=>{if(!localStorage.getItem(save))localStorage.setItem(save,fixture);},{save,fixture});
  await page.goto(new URL('?test=1',app.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  await page.locator('#thought-go').tap();
  await tap('start');await tap('travel-begin');
  await heading('서울까지 어떻게 갈까?');
  assert.equal(await action('ticket').count(),4);
  assert.equal(await panel('transition').getByText('기차비 환급',{exact:false}).count(),0);
  await snap('01-travel');
  await tap('ticket','itx');await heading('일반 기차 창가');await tap('travel-next');
  await heading('서울역');await tap('travel-next');
  await heading('신림역에서 내리기');await tap('travel-next');
  await panel('world').locator('.seoul-minimap svg').waitFor();
  await tap('meet');
  await heading('민지');
  await tap('world');await panel('world').locator('.seoul-minimap svg').waitFor();
  await panel('world').locator('.seoul-minimap').tap();
  assert((await panel('map').locator('.seoul-large-map text').count())<=2);
  await panel('map').getByRole('button',{name:'돌아가기'}).tap();
  await snap('02-sillim');

  await openEntry('d9_minji_jeonse');
  await tap('visit','rumor');await tap('site','villa');await tap('record-clue','rumor');
  await gather('등기부등본 보는 법 근저당');
  await tap('rest');await tap('sleep-ahead');
  await tap('visit','final');await panel('lease').waitFor();
  await snap('03-lease');
  await tap('document-line','owner');await tap('document-line','mortgage');await tap('document-check');
  await tap('document-line','illegal');await tap('document-check');
  await tap('document-line','delinquency');await tap('document-check');
  await tap('weapon','d9_minji_jeonse');
  await tap('present','hug_guarantee');
  await panel('weapon').getByText('이 자리에서 필요한 카드를 다시 골라요.',{exact:false}).waitFor();
  await tap('present','jeonip');await heading('보증보험 가입 불가');await tap('resolve','walk');
  assert.equal((await stored()).depth.diary.rows.d9_minji_jeonse.result,'after');

  await openEntry('d10_intern_contract');
  await tap('visit','rumor');await panel('station').waitFor();
  await tap('metro');await tap('site','station');await tap('metro');await tap('travel-next');
  await heading('여의도역 일대');
  await tap('site','office');await tap('record-clue','rumor');
  await gather('인턴 수습 월급 70% 합법');
  await tap('rest');await tap('sleep-ahead');
  await tap('visit','final');
  await heading('계약서의 이상한 줄');await snap('04-intern');
  await tap('intern-line','wage');await tap('intern-line','overtime');
  await tap('weapon','d10_intern_contract');await tap('present','labor_contract');
  await tap('resolve','ask');
  assert.equal((await stored()).depth.diary.rows.d10_intern_contract.result,'after');

  await openEntry('d11_seoul_money');
  await tap('visit','rumor');await panel('station').waitFor();
  await tap('metro');await tap('site','station');await tap('metro');await tap('travel-next');
  await heading('신림역 일대');
  await tap('site','room');await tap('record-clue','rumor');
  await gather('서울 이사 청년 지원');
  await tap('visit','final');await heading('서울의 첫 달');
  const ledger=seoulBudget(await stored());
  await tap('budget-answer',ledger.choices.find(n=>n!==ledger.residual));
  await panel('budget').getByText('월세·생활비·교통비를 한 번 더 빼 봐요.').waitFor();
  await tap('budget-answer',ledger.residual);await tap('resolve','move');
  assert((await stored()).chapterThree.registered);

  await openEntry('d12_first_savings');
  await record('rumor');await gather('청년도약계좌 신규 가입');
  await tap('visit','final');await heading('얼마를 남길까?');
  await tap('resolve','save');assert((await stored()).chapterThree.saved>0);

  await phoneDiary();await tap('entry','d_final');
  await tap('rest');await tap('sleep-ahead');await tap('restore','d_final');
  await heading('이 폰을 받는 너에게');
  await panel('final').getByText('이 폰을 받은 너는 이미 내가 아니야.',{exact:false}).waitFor();
  await snap('05-final-diary');
  await tap('finale','0');await heading('3년 뒤의 나');await snap('06-ending-share');
  await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.seoulSharedPhone=data;}}));
  await page.getByRole('button',{name:'이 폰을 친구에게 넘기기'}).tap();
  const shared=await page.evaluate(()=>window.seoulSharedPhone);
  assert.equal(shared.url,page.url());
  assert.equal(shared.text,'나중에 하지 말고, 지금.');
  await page.reload();
  await heading('3년 뒤의 나');
  assert.equal((await stored()).chapterThree.phase,'ending');
  await page.getByRole('button',{name:'이 폰을 친구에게 넘기기'}).waitFor();
  assert.deepEqual(issues,[]);
  console.log('390px Chrome: travel, both districts, both D-day puzzles, budget, savings, final diary, sharing and reload');
} finally {
  await browser.close();app.close();
}
