import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startChapter,writeSave } from '../neighborhood-preview/chapter.mjs';
import { activateDiary } from '../neighborhood-preview/diary-state.mjs';
import { settlementPatch,settlementStability,startSettlement } from '../neighborhood-preview/settlement-state.mjs';
import { rebuttalRounds,zeroTrustLine } from '../neighborhood-preview/settlement-rebuttal.mjs';
import { serveBuild } from './local-build-server.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.TEUM_PLAYWRIGHT??'playwright');
const app=await serveBuild(process.argv[2]??'dist');
const browser=await chromium.launch({executablePath:process.env.TEUM_CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const out=new URL('../reviews/settlement-v2/rebuttal/',import.meta.url);
const deckReview=process.env.TEUM_REBUTTAL_DECK_REVIEW==='1';
const polish=new URL(deckReview?'../reviews/settlement-v2/road-spots/':'../reviews/settlement-v2/rebuttal-polish/',import.meta.url);
const portraits=new URL('../../qa/rebuttal-polish/',import.meta.url);
const gameplayReview=process.env.TEUM_GAMEPLAY_REBUTTAL==='1';
const lockReview=process.env.TEUM_REBUTTAL_LOCK_REVIEW==='1';
const headerReview=process.env.TEUM_REBUTTAL_HEADER_REVIEW==='1';
const ux=new URL('../reviews/settlement-v2/'+(headerReview?'rebuttal-onboarding':lockReview?'rebuttal-lock':gameplayReview?'gameplay-ux':'rebuttal-ux')+'/',import.meta.url);
const key='teum.chapter1.test.v1';
const state=startSettlement(activateDiary(startChapter({seed:35,date:'2026-11-29',profile:{housing:'월세'}})));
const checkpoint=settlementPatch({...state,story:{...state.story,openingSeen:true,charged:true}},
  {phase:'registry',choice:'go',remaining:5819,late:false});
const timings={};
await mkdir(out,{recursive:true});
await mkdir(polish,{recursive:true});
await mkdir(portraits,{recursive:true});
await mkdir(ux,{recursive:true});
const uxShot=(page,name)=>page.screenshot({path:fileURLToPath(new URL(name+'.png',ux)),scale:'css'});

async function open(reducedMotion='no-preference') {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    reducedMotion,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({key,raw})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,raw);
    localStorage.setItem('teum.gameplay-help.test.v1',JSON.stringify(['rebuttal-coach']));
  },{key,raw:writeSave(checkpoint)});
  await page.goto(new URL('?test=1',app.url).href);
  await page.locator('#app-loading').waitFor({state:'hidden'});
  const tap=(action,value)=>page.locator(`#overlays [data-action="settlement-${action}"]${value===undefined?'':`[data-value="${value}"]`}`).tap();
  const act=(action,value)=>tap('rebuttal-'+action,value);
  const phase=expected=>page.locator(`#preview[data-settlement-phase="${expected}"]`).waitFor();
  const testOnly=process.env.TEUM_REBUTTAL_TEST_ONLY==='1';
  const snap=name=>testOnly||process.env.TEUM_REBUTTAL_ONLY_NEW==='1'?undefined:
    page.screenshot({path:fileURLToPath(new URL(name+'.png',out)),scale:'css'});
  const review=name=>testOnly||deckReview&&name!=='06-deck-direct-select'?undefined:
    page.screenshot({path:fileURLToPath(new URL(name+'.png',polish)),scale:'css'});
  const portrait=async(speaker,selector='.rebut-base')=>{
    const art=page.locator(`${selector} [data-speaker="${speaker}"][data-resolved-slot="default"]`);
    await art.waitFor();
    if(testOnly)return;
    const url=await art.locator('canvas').evaluate(canvas=>canvas.toDataURL());
    await writeFile(new URL(speaker+'.png',portraits),Buffer.from(url.split(',')[1],'base64'));
  };
  const saved=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  const now=()=>page.evaluate(()=>performance.now());
  const chooseCard=id=>page.locator(`.rebut-deck button[data-value="${id}"]`).tap();
  const statement=id=>act('statement',id);
  const reveal=()=>page.waitForFunction(()=>{
    const text=document.querySelector('.rebut-result');
    return text&&getComputedStyle(text).visibility==='visible'&&Number(getComputedStyle(text).opacity)>.97;
  });
  await tap('registry','loan');
  await tap('next');
  await phase('rebut-landlord');
  await page.waitForFunction(()=>{
    return document.querySelector('.rebut-base .dialogue-portrait:is([data-resolved-slot],[data-portrait-error])');
  });
  const error=await page.locator('.rebut-base .dialogue-portrait').getAttribute('data-portrait-error');
  assert.equal(error,null);
  return {page,errors,tap,act,phase,snap,review,portrait,saved,now,chooseCard,statement,reveal};
}

async function solve() {
  const {page,errors,tap,act,phase,snap,review,portrait,saved,now,chooseCard,statement,reveal}=await open();
  try {
    const landlord=await now();
    assert.equal(await page.locator('.rebut-statement').count(),3);
    assert.equal(await page.locator('.rebut-slot').count(),0);
    assert.equal(await page.locator('button.rebut-statement[data-weak]').count(),2);
    assert.equal(await page.locator('.rebut-statement[data-weak] span').first().evaluate(node=>getComputedStyle(node).textDecorationLine),'none');
    assert(await page.locator('#settlement-clock').isHidden());
    await portrait('landlord');
    await snap('01-landlord-testimony');
    await statement('s2');
    await page.getByRole('button',{name:'더 물어보기',exact:true}).waitFor();
    await page.getByRole('button',{name:'이 카드로 바로잡기',exact:true}).waitFor();
    await snap('02-testimony-actions');
    await act('press');
    await act('press-next');
    await act('press-next');
    await page.getByText('단서 획득 · 집주인 대출 계획',{exact:true}).waitFor();
    assert.equal((await saved()).depth.settlement.rebuttal.trust,3);
    await snap('03-loan-clue');
    await act('press-next');
    await statement('s3');
    await act('open-deck');
    assert.equal(await page.locator('.rebut-statement').count(),0);
    assert.equal(await page.locator('.rebut-lower blockquote').count(),1);
    assert.equal(await page.locator('.rebut-slot').count(),1);
    await page.getByText('증거 1장을 골라 말을 바로잡아 보세요 (0/1)',{exact:true}).waitFor();
    assert(await page.getByRole('button',{name:'1장 더 골라 주세요',exact:true}).isDisabled());
    await uxShot(page,'01-single-slot');
    await chooseCard('move_in_report');
    const stabilityBefore=settlementStability(await saved());
    await act('submit');
    assert.equal(await page.getByText(/^미래 안정도 \+\d+%$/).count(),0);
    assert(settlementStability(await saved())>stabilityBefore);
    if(headerReview)await uxShot(page,'08-score-notice-hidden');
    await reveal();
    assert.equal(await page.locator('[data-pane=broken]').count(),3);
    await snap('05-cracked-windows');
    await act('next');
    await phase('rebut-agent');
    assert.equal(await page.locator('.rebut-stage').textContent(),'허점 찾기 2/3');
    assert.equal(await page.locator('.rebut-hearts svg').count(),3);
    assert.equal(await page.locator('.rebut-gauge').isVisible(),false);
    assert.equal(await page.locator('#settlement-modal-stats').isVisible(),false);
    assert.equal(await page.locator('.rebut-trust>b').isVisible(),false);
    await portrait('broker');
    await review('01-broker-portrait');
    const agent=await now();
    timings.landlordMs=Math.round(agent-landlord);
    await statement('s3');
    await act('open-deck');
    assert.equal(await page.locator('.rebut-slot').count(),2);
    await page.getByText('증거 2장을 겹쳐 말을 바로잡아 보세요 (0/2)',{exact:true}).waitFor();
    if(!gameplayReview)await uxShot(page,'02-combo-slots');
    await chooseCard('fixed_date');
    assert(await page.getByRole('button',{name:'1장 더 골라 주세요',exact:true}).isDisabled());
    assert.equal((await saved()).depth.settlement.rebuttal.trust,3);
    await chooseCard('move_in_report');
    assert.equal(await page.locator('.rebut-slot.filled').count(),2);
    await snap('06-priority-combo');
    await act('submit');
    const upset=page.locator('.rebut-base [data-resolved-slot=flustered][data-source=reference-portrait]');
    const accepted=page.locator('.rebut-reaction [data-resolved-slot=accepted][data-source=reference-portrait]');
    await upset.waitFor({state:'attached'});
    await accepted.waitFor({state:'attached'});
    const change=await accepted.evaluate(node=>{
      const portrait=node.closest('.rebut-reaction');
      const effect=portrait.getAnimations().find(animation=>animation.animationName==='rebut-show');
      const {duration}=effect.effect.getTiming();
      effect.pause();effect.currentTime=165;
      const cracking=getComputedStyle(portrait).visibility;
      effect.finish();
      return {duration,cracking,passed:getComputedStyle(portrait).visibility};
    });
    assert.deepEqual(change,{duration:540,cracking:'hidden',passed:'visible'});
    await reveal();
    assert.equal(await page.locator('.rebut-sweat').count(),0);
    await review('02-broker-reaction');
    await act('next');
    await phase('rebut-pressure');
    assert.equal(await page.locator('.rebut-stage').textContent(),'허점 찾기 3/3');
    const pressure=await now();
    timings.agentP1Ms=Math.round(pressure-agent);
    await statement('s2');
    await act('open-deck');
    const deck=page.locator('.rebut-deck');
    assert.equal(await deck.locator('button').count(),4);
    assert.deepEqual(await deck.locator('[data-clue-card] .rebut-card-clue').allTextContents(),['단서','단서']);
    assert.match(await deck.locator('[data-value=clue_landlord_loan]').textContent(),/집주인 대출 계획/);
    assert.match(await deck.locator('[data-value=registry_mortgage_line]').textContent(),/등기부 을구 · 근저당/);
    if(headerReview)await uxShot(page,'06-two-stage-header');
    await review('04-broker-evidence-deck');
    await chooseCard('registry_mortgage_line');await chooseCard('clue_landlord_loan');
    assert.equal(await page.locator('.rebut-slot.filled').count(),2);
    await page.getByRole('button',{name:'등기부 을구 · 근저당 내려놓기'}).tap();
    assert.equal(await page.locator('.rebut-slot.filled').count(),1);
    await chooseCard('registry_mortgage_line');
    await review('06-deck-direct-select');
    const back=page.getByRole('button',{name:'← 다른 말 고르기'});
    assert((await back.boundingBox()).height>=44);
    await back.tap();
    assert.equal(await page.locator('button.rebut-statement').count(),rebuttalRounds['rebut-pressure'].statements.length);
    assert.equal(await page.locator('button.rebut-statement[aria-expanded="true"]').count(),0);
    assert.equal(await page.locator('.rebut-slot.filled').count(),0);
    assert.equal((await saved()).depth.settlement.rebuttal.trust,3);
    await statement('s2');await act('open-deck');
    await chooseCard('registry_mortgage_line');await chooseCard('clue_landlord_loan');
    await act('submit');
    await reveal();
    await act('next');
    await phase('clause');
    const clause=await now();
    timings.agentP2Ms=Math.round(clause-pressure);
    timings.agentMs=Math.round(clause-agent);
    await tap('clause','yes');
    while((await saved()).depth.settlement.phase==='clause-response')await tap('next');
    await phase('clause-key');
    await page.getByText('계약서 약속으로 보증금 지키기',{exact:true}).waitFor();
    await snap('08-special-clause');
    await tap('next');
    await phase('sign');
    timings.clauseMs=Math.round((await now())-clause);
    assert.equal((await saved()).depth.settlement.rebuttal.finisher,true);
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
}

async function recover() {
  const {page,errors,tap,act,phase,snap,review,portrait,saved,now,chooseCard,statement}=await open('reduce');
  try {
    await statement('s2');
    await act('open-deck');
    await chooseCard('move_in_report');
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    await act('submit');
    await page.locator('[data-heart=lost]').waitFor();
    const cutIn=page.locator('.rebut-cutin');
    await cutIn.getByText('야 그냥 좋은 게 좋은 거지…',{exact:true}).waitFor();
    assert.equal(await page.locator('.rebut-flying').isVisible(),false);
    await snap('07-trust-heart');
    await act('next');
    await statement('s3');
    await act('open-deck');
    await review('03-yuri-cutin-and-deck');
    const placement=await cutIn.getByRole('button').evaluate(button=>{
      const bubble=button.closest('.rebut-cutin');
      const yuri=bubble.querySelector('[data-speaker="yuri"][data-source="reference-portrait"][data-resolved-slot="flustered"]');
      const rect=bubble.getBoundingClientRect();
      const hearts=document.querySelector('.rebut-hearts').getBoundingClientRect();
      const deck=document.querySelector('.rebut-deck').getBoundingClientRect();
      button.click();
      return {checks:[!!yuri,rect.top>=hearts.bottom,rect.bottom<deck.top],
        positions:{cutIn:[rect.top,rect.bottom],hearts:hearts.bottom,deck:deck.top}};
    });
    assert.deepEqual(placement.checks,[true,true,true],JSON.stringify(placement.positions));
    await cutIn.waitFor({state:'detached'});
    await page.clock.resume();
    await act('close-deck');
    await page.getByText(/집주인이 그날 전입신고/).waitFor();
    await page.getByText('카드는 맞았어요! 형광펜 친 문장을 골라 보세요',{exact:true}).waitFor();
    assert.equal(await page.locator('[data-has-hint] .rebut-statement[data-weak] span').count(),2);
    assert.equal(await page.locator('.rebut-statement[data-weak] span').first().evaluate(node=>getComputedStyle(node).fontWeight),'850');
    if(!gameplayReview)await uxShot(page,'03-testimony-hint');
    await statement('s3');
    await act('open-deck');
    await chooseCard('fixed_date');
    await act('submit');
    assert.equal((await saved()).depth.settlement.rebuttal.trust,1);
    await cutIn.getByText('너 그냥 서명할래…?',{exact:true}).waitFor();
    const shown=await now();
    await cutIn.waitFor({state:'detached',timeout:3500});
    assert((await now())-shown>=2150);
    await act('next');
    assert.equal(await page.locator('.rebut-statement[aria-expanded=true]').count(),0);
    await statement('s3');
    await act('open-deck');
    await chooseCard('fixed_date');
    await act('submit');
    assert.equal((await saved()).depth.settlement.rebuttal.trust,0);
    await cutIn.getByText(zeroTrustLine,{exact:true}).waitFor();
    await page.reload();
    await page.locator('#app-loading').waitFor({state:'hidden'});
    await act('next');
    await phase('original-future');
    await page.locator('.original-future-lessons .policy-card-learning').first().waitFor();
    await tap('next');
    await phase('late');
    await tap('next');
    await phase('key-line');
    await tap('next');
    await phase('walk-office');
    assert.equal((await saved()).depth.settlement.late,true);
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
}

async function guidedCombo() {
  const {page,act,phase,saved,chooseCard,statement}=await open();
  try {
    await statement('s1');await act('open-deck');await chooseCard('move_in_report');await act('submit');await act('next');
    await phase('rebut-agent');
    await statement('s3');await act('open-deck');
    await chooseCard('fixed_date');await chooseCard('registry_mortgage_line');await act('submit');
    await page.getByText('1장은 맞았어요! 나머지 1장만 바꿔 보세요',{exact:true}).waitFor();
    await act('next');
    assert.equal(await page.locator('.rebut-slot[data-matched]').count(),1);
    assert.equal(await page.locator('.rebut-deck [data-value=fixed_date]').count(),0);
    assert.equal((await saved()).depth.settlement.rebuttal.trust,2);
    if(!gameplayReview&&!lockReview)await uxShot(page,'04-one-card-matches');
    await chooseCard('registry_mortgage_line');await act('submit');await act('next');
    await page.getByText('미래 폰 힌트',{exact:true}).waitFor();
    await page.locator('.rebut-direct').getByText(/확정일자는 안 받아도 돼요/).waitFor();
    assert.equal(await page.locator('.rebut-deck [data-value=fixed_date]').count(),0);
    assert.deepEqual(await page.locator('.rebut-deck [data-hint-card]').evaluateAll(nodes=>
      nodes.map(node=>[node.dataset.value,getComputedStyle(node).animationName])),[['move_in_report','rebut-card-glint']]);
    assert.deepEqual(await page.locator('.rebut-lower').evaluate(section=>{
      const rows=['.rebut-hint','.rebut-slots','.rebut-deck','.panel-buttons'].map(selector=>
        section.querySelector(selector).getBoundingClientRect());
      return rows.map((rect,index)=>rect.left>=0&&rect.right<=innerWidth&&rect.bottom<=innerHeight&&
        (!index||rows[index-1].bottom<=rect.top));
    }),[true,true,true,true]);
    await uxShot(page,headerReview?'07-combo-locked':lockReview?'01-broker-fixed-card':gameplayReview?'02-direct-hint':'05-exact-card-hint');
    await chooseCard('move_in_report');
    assert.equal(await page.locator('.rebut-deck [data-hint-card]').count(),0);
    await page.getByRole('button',{name:'이 카드로 바로잡기',exact:true}).tap();
    assert.equal((await saved()).depth.settlement.rebuttal.verdict,'correct');
    assert.equal((await saved()).depth.settlement.rebuttal.trust,1);
  } finally {await page.close();}
}

async function proceedWithoutLoanClue() {
  const {page,errors,tap,act,phase,review,saved,chooseCard,statement}=await open('reduce');
  try {
    await statement('s3');await act('open-deck');await chooseCard('move_in_report');await act('submit');
    const reaction=page.locator('.rebut-reaction [data-resolved-slot=accepted][data-source=reference-portrait]');
    await reaction.waitFor();
    assert.equal(await page.locator('.rebut-sweat').isVisible(),false);
    assert.equal(await page.locator('.rebut-flash').isVisible(),false);
    assert.deepEqual(await reaction.evaluate(node=>[getComputedStyle(node).transform,node.getAnimations().length]),['none',0]);
    await act('next');
    await phase('rebut-agent');
    await statement('s3');await act('open-deck');await chooseCard('move_in_report');
    await chooseCard('fixed_date');await act('submit');await act('next');
    await phase('rebut-pressure');
    assert.deepEqual((await saved()).depth.settlement.rebuttal.evidence,['registry_mortgage_line']);
    assert.equal(await page.locator('.rebut-deck').count(),0);
    assert.equal(await page.locator('button.rebut-statement').count(),0);
    await review('05-broker-without-loan-clue');
    await act('next');await phase('clause');await tap('clause','yes');
    while((await saved()).depth.settlement.phase==='clause-response')await tap('next');
    await page.getByText('특약을 계약서에 남겼어요',{exact:true}).waitFor();
    await tap('next');await phase('sign');
    assert.equal((await saved()).depth.settlement.rebuttal.finisher,false);
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
}

try {
  if(!lockReview)await solve();
  await guidedCombo();
  if(!lockReview){await recover();await proceedWithoutLoanClue();}
  console.log(JSON.stringify(timings));
} finally {await browser.close();app.close();}
