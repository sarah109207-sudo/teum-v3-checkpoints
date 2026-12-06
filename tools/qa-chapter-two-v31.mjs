import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {startChapter,writeSave} from '../neighborhood-preview/chapter.mjs';
import {activateDiary} from '../neighborhood-preview/diary-state.mjs';
import {ending,leaseReportCardId} from '../neighborhood-preview/settlement-data.mjs';
import {settlementPatch,startSettlement} from '../neighborhood-preview/settlement-state.mjs';
import {aidRoundAt} from '../neighborhood-preview/aid-rebuttal.mjs';
import {aidJournalLine} from '../neighborhood-preview/aid-state.mjs';
import {serveBuild} from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const host=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--enable-webgl','--ignore-gpu-blocklist']});
const out=new URL('../reviews/story-v31-ch2/',import.meta.url);
const errors=[];
const launch=async()=>{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(18000);
  page.on('pageerror',error=>errors.push(error.message));
  return page;
};
const snapshot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
const goto=async(page,url)=>{
  await page.goto(new URL(url,host.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
};

async function play(choice) {
  const page=await launch();
  const key='teum.chapter1.test.v1';
  const sheet=page.locator('#overlays');
  const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  const heading=name=>sheet.getByRole('heading',{name,exact:true}).waitFor();
  const tap=(action,value)=>sheet.locator(`[data-action="${action}"]${value?'[data-value="'+value+'"]':''}`).first().tap();
  const step=()=>tap('aid-next');
  const rebut=(action,value)=>tap('settlement-rebuttal-'+action,value);
  const impact=()=>sheet.locator('.rebut-result');
  const affirm=()=>rebut('acknowledge');
  const select=(id)=>rebut('statement',id);
  const present=async id=>{await rebut('open-deck');await rebut('card',id);await rebut('submit');};
  try {
    const profile={housing:'기숙사'};
    const main=startSettlement(activateDiary(startChapter({seed:32,date:'2026-12-02',profile})));
    const save=settlementPatch({...main,cards:[leaseReportCardId]},{phase:'ending',shot:ending.length-1,late:false,choice:'go'});
    await page.addInitScript(([key,raw])=>!localStorage.getItem(key)&&localStorage.setItem(key,raw),[key,writeSave(save)]);
    await goto(page,'?test=1');
    await heading('동네가 열렸어요');
    await tap('settlement-start-two');
    await heading('캠퍼스');
    await sheet.getByText('2학기 국가장학금 1차 마감 하루 전',{exact:true}).waitFor();
    assert.equal((await read()).chapterTwo.version,3);
    if(choice==='apply')assert((await read()).cards.includes(leaseReportCardId));
    await step();
    await heading('국가장학금 1차 신청 공고');
    const row=which=>sheet.locator(`[data-paper-line="${which}"]`);
    await row('semester').tap();
    await sheet.getByText('평범한 문장이야',{exact:true}).waitFor();
    assert.deepEqual((await read()).chapterTwo.clues,[]);
    await row('grades').tap();
    assert.equal(await row('grades').getAttribute('aria-pressed'),'true');
    if(choice==='apply')await snapshot(page,'01-scholarship-paper');
    await row('window').tap();await row('consent').tap();
    await step();
    await heading('꿀팁 선배');
    await sheet.getByText('학생 비상금 대출',{exact:true}).waitFor();
    await tap('aid-mark','interest');await step();
    for(const [i,id] of ['grades','window','interest'].entries()) {
      const round=aidRoundAt(i);
      await sheet.locator(`.rebuttal[data-round="${round.id}"]`).waitFor();
      await select(round.statements[0].id);
      if(choice==='follow'&&i===0) {
        await affirm();
        assert.equal((await read()).chapterTwo.rebuttal.trust,2);
        await rebut('next');
        await select(round.statements[0].id);
      }
      await present('clue_'+id);
      assert.equal(await impact().locator('.rebut-full-explanation').textContent(),round.big_line);
      assert.match(await impact().locator('.rebut-big-line').textContent(),/^.+ = .+/);
      assert.equal(await impact().locator('del').count(),1);
      assert.equal(await impact().locator('time').textContent(),'2026-12-02 확인');
      if(choice==='apply'&&i===0)await snapshot(page,'02-correcting-the-claim');
      await rebut('next');
    }
    await select('s4');
    if(choice==='apply')await snapshot(page,'03-acknowledge');
    if(choice==='follow') {
      await present('clue_consent');
      assert.equal((await read()).chapterTwo.rebuttal.trust,1);
      await rebut('next');await select('s4');
    }
    const before=(await read()).chapterTwo.rebuttal.trust;
    await affirm();
    await impact().getByText('맞는 말을 인정했어요',{exact:true}).waitFor();
    assert.equal((await read()).chapterTwo.rebuttal.trust,before);
    if(choice==='apply')await snapshot(page,'03b-acknowledged');
    await rebut('next');
    await heading('이번 학기, 어떻게 할까?');
    const band=sheet.locator('#aid-band');
    const compare=sheet.locator('.aid-scenarios');
    const sum=selector=>sheet.locator(selector).allTextContents();
    await compare.locator('summary').tap();
    assert.deepEqual(await sum('.aid-scenarios td'),['3,700,000원','0원','1,900,000원','0원','1,800,000원','700,000원']);
    await band.selectOption('unknown');
    await sheet.getByText('신청해야 구간이 나와요.',{exact:true}).waitFor();
    await band.selectOption('base');
    await sheet.getByText('2026년 Ⅰ유형 · 등록금 전액',{exact:true}).waitFor();
    await band.selectOption('4-6');
    assert.equal(await compare.getAttribute('open'),'');
    await sheet.getByText('2026년 Ⅰ유형 · 학기 2,200,000원',{exact:true}).waitFor();
    assert.equal(await sheet.locator('.aid-choice-stack article').first().locator('dd').first().textContent(),'1,500,000원');
    if(choice==='apply') {
      await compare.locator('summary').tap();
      await snapshot(page,'04-income-band-selection');
    }
    await band.selectOption('7-8');
    await tap('aid-choose',choice);
    await heading(choice==='apply'?'달라진 미래 폰':'원래 미래');
    const expected=choice==='apply'?['1,900,000원','0원']:['3,600,000원','700,000원'];
    assert.deepEqual(await sum('[data-aid-bank] dd'),expected);
    const notices=await sum('.aid-forecast-notices .phone-notice-text');
    assert.deepEqual(notices,choice==='apply'?['가구원 동의 부탁하고 1차 신청']:['대출 연체','추심 문자']);
    assert.equal(await sheet.locator('.aid-calendar li').count(),choice==='apply'?4:2);
    if(choice==='follow')assert((await read()).failurePolicyCards.includes('v31_scholarship'));
    await snapshot(page,'05-future-bank-'+choice);
    await step();
    await sheet.getByText(aidJournalLine,{exact:true}).waitFor();
    await sheet.getByText('알바 늘리려면 주 15시간 넘겨. 그래야 주휴수당 나와.',{exact:true}).waitFor();
    await tap('open-my-cards');
    await sheet.locator('[data-value=v31_scholarship]').getByText('교육·직업',{exact:true}).waitFor();
    await sheet.locator('[data-value=v31_student_loan]').getByText('금융',{exact:true}).waitFor();
    if(choice==='apply')await snapshot(page,'06-my-cards');
    await tap('close');
    await step();
    await page.reload();
    await page.locator('#app-loading').waitFor({state:'hidden'});
    assert.equal((await read()).chapterTwo.phase,'complete');
    await page.locator('#phone').tap();
    await tap('phone-tab','future');
    await tap('future-tab','bank');
    await sheet.locator('[data-aid-bank]').waitFor();
    assert.deepEqual(await sum('[data-aid-bank] dd'),expected);
    console.log(choice+' · 390px complete · '+expected.join(' / '));
  } finally {
    await page.close();
  }
}

try {
  await mkdir(out,{recursive:true});
  for(const choice of ['apply','follow'])await play(choice);
  const quick=await launch();
  await goto(quick,'?test=1&chapter=2');
  await quick.getByRole('heading',{name:'캠퍼스',exact:true}).waitFor();
  await quick.close();
  const legacy=await launch();
  await goto(legacy,'?test=1&chapter=2&chapter2_version=2');
  await legacy.getByRole('heading',{name:'태오의 첫 월급',exact:true}).waitFor();
  await legacy.close();
  assert.deepEqual(errors,[]);
  console.log('Both choices, acknowledgement and penalties, official evidence, retained bank, reward fields and legacy flag passed.');
} finally {
  await browser.close();
  host.close();
}
