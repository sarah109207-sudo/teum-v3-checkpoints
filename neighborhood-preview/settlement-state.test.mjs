import assert from 'node:assert/strict';
import test from 'node:test';
import { cardsFor,readSave,startChapter,writeSave } from './chapter.mjs';
import { diaryStage,activateDiary,restoreDiaryPage } from './diary-state.mjs';
import { finishDiaryQuest } from './diary-progression.mjs';
import { approval,firstMessage,freeQuestIds,leaseReportCardId,settlementScript } from './settlement-data.mjs';
import { createSettlementFlow,settlementEndingText,settlementLines } from './settlement-flow.mjs';
import { acceptFreeQuest,arriveAtContract,countdownText,elapseSettlement,settlementOf,settlementPatch,startSettlement } from './settlement-state.mjs';

const fresh=()=>startSettlement(activateDiary(startChapter({seed:37,date:'2026-11-27'})));

test('the game clock persists, clamps at zero and fixes the outcome when the player arrives',()=>{
  let state=settlementPatch(fresh(),{phase:'walk-contract',choice:'go'});
  assert.equal(countdownText(settlementOf(state).remaining),'2:00:00');
  assert.equal(arriveAtContract(elapseSettlement(state,599)).depth.settlement.late,false);
  assert.equal(arriveAtContract(elapseSettlement(state,600)).depth.settlement.phase,'late');
  state=readSave(writeSave(elapseSettlement(state,620)));
  assert.equal(countdownText(settlementOf(state).remaining),'0:00:00');
  assert.equal(settlementOf(arriveAtContract(state)).late,true);
});

test('only one board quest is open at a time and a completed quest cannot be retaken',()=>{
  const [loan,career]=freeQuestIds;
  const start=fresh();
  assert.equal(acceptFreeQuest(start,loan),start);
  assert.equal(restoreDiaryPage(start,loan),start);
  const free=settlementPatch(start,{phase:'done'});
  const accepted=restoreDiaryPage(acceptFreeQuest(free,loan),loan);
  assert.equal(diaryStage(accepted,career),'locked');
  assert.equal(acceptFreeQuest(accepted,career),accepted);
  const ready={...accepted,depth:{...accepted.depth,diary:{...accepted.depth.diary,rows:{[loan]:{
    open:true,rumor:true,clues:['person','board','search'],prepared:true,
  }}}}};
  const finished=finishDiaryQuest(ready,loan,'partial');
  assert.equal(settlementOf(finished).free,null);
  assert.equal(acceptFreeQuest(finished,loan),finished);
  assert.equal(settlementOf(acceptFreeQuest(finished,career)).free,career);
});

test('only the authored first message differs between homes',()=>{
  const [rent,dorm,commute]=['rent','dorm','commute'].map(firstMessage);
  assert.deepEqual(dorm.slice(1),rent.slice(1));
  assert.deepEqual(commute.slice(0,-1),rent);
  assert.match(dorm[0],/생활관/);
  assert.match(commute.at(-1),/역에서/);
});

test('both approved settlement beats are active and only the accepted clause changes the diary',()=>{
  assert.deepEqual(approval,{specialClause:true,leaseReport:true});
  for(const [value,phase] of [['yes','clause-response'],['no','sign']]) {
    let state=settlementPatch(fresh(),{phase:'rebut2-key',choice:'go',late:false});
    const flow=createSettlementFlow({get:()=>state,set:next=>{state=next;},scene(){},show(){}});
    flow.action('next');
    assert.equal(settlementOf(state).phase,'clause');
    flow.action('clause',value);
    assert.equal(settlementOf(state).phase,phase);
    const extra=settlementScript.s5_ending.shots.find(shot=>shot.type==='diary_rewrite').extra_if_clause;
    assert.equal(settlementEndingText(settlementOf(state)).includes(extra),value==='yes');
  }
});

test('the clerk shows the filing deadline, and the receipt adds the reporting card once',()=>{
  const rows=settlementLines({phase:'office'});
  assert(rows.some(row=>row.text.includes('전월세 신고도 같이')));
  assert(rows.some(row=>row.text.includes('30일 안에')));
  let state=settlementPatch(fresh(),{phase:'office',line:rows.length-1,choice:'go',late:false});
  let panel;
  const flow=createSettlementFlow({get:()=>state,set:next=>{state=next;},scene(){},show(next){panel=next;}});
  flow.action('next');
  assert.equal(settlementOf(state).phase,'receipt');
  state=readSave(writeSave(state));
  flow.resume();
  assert.deepEqual(state.cards.filter(id=>id===leaseReportCardId),[leaseReportCardId]);
  const card=cardsFor(state)[leaseReportCardId];
  assert.match(card.p,/계약서를 제출하고/);
  assert.deepEqual(card.src.slice(0,2),settlementScript.s4_center.lease_report.src);
  flow.action('lease-card');
  assert.equal(panel.id,leaseReportCardId);
  assert.equal(panel.back.kind,'settlement-scene');
});
