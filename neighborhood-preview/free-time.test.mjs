import assert from 'node:assert/strict';
import test from 'node:test';
import { cardsFor,chapterTwoPreview,readSave,startChapter,writeSave } from './chapter.mjs';
import { advanceRoom } from './depth-state.mjs';
import { allHiddenPagesRestored,diaryOf,diaryPatch,hiddenEndingPages } from './diary-state.mjs';
import { dueTemptation,enterFreeTime,freeChapter,immunityTitle,noteFreeActivity,resolveTemptation,temptationMeterDelta } from './free-time.mjs';
import { advanceSecondV2,completeSecondV2,secondPreview } from './chapter-two-v2.mjs';
import { advanceThirdV2,startThirdV2 } from './chapter-three-v2.mjs';
import { settlementPatch,settlementStability } from './settlement-state.mjs';
import { calculateWages,savedWageInputs } from './wage-calculator.mjs';

const date='2026-11-29';
const start=profile=>startChapter({seed:9,date,profile});
const roundTrip=state=>readSave(writeSave(state));
const sample=()=>secondPreview(chapterTwoPreview(date),true);
const afterFirst=()=>{const {chapterTwo, ...state}=sample();return state;};
const secondEnd=(state,choice='refuse',scene='ending/message')=>{
  const second=sample().chapterTwo;
  return {...state,chapterTwo:{...second,scene,choice,paid:true}};
};
const near=(a,b)=>assert(Math.abs(a-b)<1e-10,`${a} != ${b}`);

test('free time starts only between chapters and waits for 40 seconds or a completed action',()=>{
  const state=afterFirst();
  assert.equal(freeChapter(start()),null);
  assert.equal(dueTemptation(state,50_000),null);
  const free=enterFreeTime(state,1000);
  assert.equal(dueTemptation(free,40_999),null);
  assert.equal(dueTemptation(roundTrip(free),41_000),1);
  assert.equal(enterFreeTime(free,20_000),free);
  const accepted=settlementPatch(free,{free:'d2_loan'});
  assert.equal(noteFreeActivity(accepted),accepted);
  const rested=noteFreeActivity(advanceRoom(free,'rest'));
  assert.equal(dueTemptation(rested,1001),1);
  const diary=diaryOf(accepted);
  const completed=diaryPatch(accepted,{rows:{...diary.rows,d2_loan:{open:true,result:'after'}}});
  assert.equal(dueTemptation(noteFreeActivity(completed),1001),1);
});

test('each temptation is resolved once, gives a sourced report card and changes future stability',()=>{
  const free=enterFreeTime(afterFirst(),1000);
  const accepted=resolveTemptation(free,1,'follow',41_000);
  assert.equal(temptationMeterDelta(accepted),-5);
  near(settlementStability(accepted),settlementStability(free)-5);
  assert.equal(accepted.brain.money.balance,free.brain.money.balance);
  assert.deepEqual(cardsFor(accepted).tempt_lend_account.report,[['경찰','112'],['금융감독원','1332']]);
  assert(cardsFor(accepted).tempt_lend_account.src.every(([,href])=>href.startsWith('https://')));
  assert.equal(dueTemptation(roundTrip(accepted),100_000),null);
  assert.equal(resolveTemptation(accepted,1,'refuse',100_000),accepted);
  const refused=resolveTemptation(free,1,'refuse',41_000);
  near(settlementStability(refused),settlementStability(free)+3);
  for(const choice of ['refuse','evidence','follow']) {
    const pause=enterFreeTime(completeSecondV2(secondEnd(refused,choice)),50_000);
    assert.equal(dueTemptation(pause,89_999),null);
    const stop=resolveTemptation(pause,2,'refuse',90_000);
    assert.equal(temptationMeterDelta(stop),6);
    assert.equal(stop.titles.includes(immunityTitle),choice!=='follow');
    assert(cardsFor(stop).tempt_no_doc_loan.report.some(([,number])=>number==='1397'));
    assert.deepEqual(roundTrip(stop).titles,stop.titles);
  }
  const mixed=resolveTemptation(enterFreeTime(completeSecondV2(secondEnd(refused)),55_000),2,'follow',95_000);
  assert.equal(temptationMeterDelta(mixed),-2);
  assert(!mixed.titles.includes(immunityTitle));
});

test('the second ending combines the bank-to-ending transition and preserves the third chapter gate',()=>{
  const bank=secondEnd(afterFirst(),'refuse','ending/bank');
  assert.equal(completeSecondV2(bank),bank);
  const end=advanceSecondV2(bank,'next');
  assert.equal(end.chapterTwo.scene,'ending/message');
  const done=completeSecondV2(end);
  assert.equal(done.chapterTwo.phase,'complete');
  assert(diaryOf(done).fragments.includes(2));
  assert.equal(completeSecondV2(done),done);
  assert.equal(freeChapter(roundTrip(done)),2);
  assert.equal(freeChapter(startThirdV2(done,{})),null);
});

test('wage calculator rejects invalid inputs and rounds the three outputs',()=>{
  for(const hours of ['',0,-1,169,'NaN'])assert(calculateWages(10320,hours).error);
  for(const wage of ['',0,-5,Infinity,'1e5','9'.repeat(100)])assert(calculateWages(wage,15).error);
  assert.deepEqual(calculateWages(10000,14),{week:140000,holiday:0,month:608300,belowMinimum:true,under15:true});
  assert.deepEqual(calculateWages(10320,15),{week:154800,holiday:30960,month:807127,belowMinimum:false,under15:false});
  assert.equal(calculateWages(10500,40).holiday,84000);
  assert.equal(calculateWages(10500,60).holiday,84000);
  assert.equal(calculateWages(10500,168).week,1764000);
  assert.equal(calculateWages(10500,14.99).holiday,0);
  assert.deepEqual(savedWageInputs({getItem:()=>JSON.stringify({wage:'10100',hours:'15.5'})}),{wage:'10100',hours:'15.5'});
  assert.deepEqual(savedWageInputs({getItem:()=>'{'}),{wage:'',hours:''});
});

test('only new games use clamped assets as the starting balance',()=>{
  for(const [assets,balance] of [[null,287400],[0,50000],[49999,50000],[770000,770000],[9000000,3000000],['900000000000000000000000',3000000]]) {
    assert.equal(start({assets}).brain.money.balance,balance);
  }
  const old=start();
  const existing={...old,personal:{...old.personal,assets:2000000},brain:{...old.brain,money:{...old.brain.money,balance:185320}}};
  assert.equal(roundTrip(existing).brain.money.balance,185320);
});

test('hidden ending opens from the last date only after every playable diary page is recovered',()=>{
  const start=completeSecondV2(secondEnd(afterFirst()));
  const third=startThirdV2(start,{});
  const partial={...third,chapterThree:{...third.chapterThree,scene:'ending/breadcrumb',phase:'ending',
    path:'job',ticket:'itx',received:date}};
  assert.equal(advanceThirdV2(partial,'read-hidden'),partial);
  const rows=Object.fromEntries(hiddenEndingPages.map(({id})=>[id,{open:true}]));
  const filled=diaryPatch(partial,{rows});
  assert(allHiddenPagesRestored(filled));
  const early={...filled,chapterThree:{...filled.chapterThree,scene:'ending/photo'}};
  assert.equal(advanceThirdV2(early,'read-hidden'),early);
  const read=advanceThirdV2(filled,'read-hidden');
  assert.equal(roundTrip(read).chapterThree.hiddenRead,true);
  assert.equal(advanceThirdV2(read,'next').chapterThree.scene,'ending/grade_card');
});