import assert from 'node:assert/strict';
import test from 'node:test';
import { readSave,startChapter,writeSave } from './chapter.mjs';
import { diaryStage,activateDiary,restoreDiaryPage } from './diary-state.mjs';
import { finishDiaryQuest } from './diary-progression.mjs';
import { approval,firstMessage,freeQuestIds } from './settlement-data.mjs';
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

test('only the authored first message differs between homes and both reserved beats stay off',()=>{
  const [rent,dorm,commute]=['rent','dorm','commute'].map(firstMessage);
  assert.deepEqual(dorm.slice(1),rent.slice(1));
  assert.deepEqual(commute.slice(0,-1),rent);
  assert.match(dorm[0],/생활관/);
  assert.match(commute.at(-1),/역에서/);
  assert.deepEqual(approval,{specialClause:false,leaseReport:false});
});
