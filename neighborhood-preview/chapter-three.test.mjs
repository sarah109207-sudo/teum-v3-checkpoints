import assert from 'node:assert/strict';
import test from 'node:test';
import { addCard,depthOf } from './depth-state.mjs';
import { cardsFor,chapterTwoPreview,readSave,writeSave } from './chapter.mjs';
import { activateDiary,diaryOf,diaryPage,diaryPatch,findDiaryClue,hearDiaryRumor,prepareDiary } from './diary-state.mjs';
import { startChapterTwo } from './chapter-two.mjs';
import { budgetId,finalId,internId,leaseId,openSeoulDiary,savingsId,scenes,seoulAdvance,seoulDayNumber,seoulFinale,
  seoulMeters,seoulPatch,seoulResolve,seoulTravel,startSeoul,tickets } from './chapter-three.mjs';
import { seoulGrid } from './seoul-grid.mjs';
import zones from './osm-data/seoul.json' with {type:'json'};

const before={money:1,home:1,school:1,people:1};
const second=()=>startChapterTwo(chapterTwoPreview('2026-11-27'),before);
const completeSecond=()=>{
  const state=second();
  return {...state,chapterTwo:{...state.chapterTwo,chapter3:true,phase:'complete',ending:4}};
};
const begun=()=>startSeoul(completeSecond(),before);
function inSeoul(ticket='itx') {
  let state=seoulTravel(seoulTravel(begun(),'begin'),'ticket',ticket);
  while(state.chapterThree.phase!=='world')state=seoulTravel(state,'next');
  return seoulTravel(state,'meet');
}
function prepared(state,id) {
  state=hearDiaryRumor(openSeoulDiary(state,id),id);
  for(const clue of ['person','board','search'])state=findDiaryClue(state,id,clue);
  return prepareDiary(state,id);
}

test('3장 해금과 서울행 비용은 한 번만 저장된다',()=>{
  const locked=second();
  assert.equal(startSeoul(locked,before),locked);
  assert.equal(cardsFor(locked).jeonse_check,undefined);
  assert(startSeoul(diaryPatch(activateDiary(locked),{fragments:[1,2]}),before).chapterThree);
  for(const id of Object.keys(tickets)) {
    const start=begun();
    assert.equal(seoulDayNumber(start),1);
    assert(cardsFor(start).jeonse_check);
    const travel=seoulTravel(start,'begin'),bought=seoulTravel(travel,'ticket',id);
    assert.equal(travel.brain.money.balance-bought.brain.money.balance,tickets[id].fare);
    assert.equal(depthOf(bought).time,1);
    assert.equal(bought.chapterThree.phase,id==='ktx'?'transfer':'window');
    const loaded=readSave(writeSave(bought));
    assert(loaded);
    assert.equal(seoulTravel(loaded,'ticket',id),loaded);
    assert.equal(inSeoul(id).chapterThree.area,'sillim');
  }
});

test('전세와 인턴은 D-day와 이전 장 카드가 필요하고 네 칸을 서로 다르게 바꾼다',()=>{
  let state=prepared(inSeoul(),leaseId);
  assert.equal(seoulResolve(state,leaseId,'walk'),state);
  state=seoulAdvance(state,5);
  state=seoulPatch(state,{documents:Object.fromEntries(scenes.lease.map(row=>[row.id,row.flags]))});
  assert.equal(seoulResolve(state,leaseId,'walk'),state);
  state=seoulResolve(seoulPatch(addCard(state,'jeonip'),{leaseCard:'jeonip'}),leaseId,'walk');
  assert.equal(diaryPage(state,leaseId).result,'after');
  state=seoulAdvance(prepared(state,internId),7);
  state=seoulPatch(addCard(state,'labor_contract'),{intern:['wage','overtime'],internCard:'labor_contract'});
  const signed=seoulResolve(state,internId,'sign'),asked=seoulResolve(state,internId,'ask');
  assert.equal(diaryPage(asked,internId).result,'after');
  assert.deepEqual(seoulMeters(asked),{money:1,home:2,school:2,people:2});
  assert.equal(seoulMeters(signed).school,0);
});

test('가계부와 저축은 반복 보상을 막으며 일기를 놓쳐도 14일차 반전과 공유가 열린다',()=>{
  let state=prepared(prepared(inSeoul(),budgetId),savingsId);
  assert.equal(seoulResolve(state,budgetId,'move'),state);
  state=seoulResolve(seoulPatch(state,{budgetChecked:true}),budgetId,'move');
  assert(state.chapterThree.registered);
  const balance=state.brain.money.balance;
  state=seoulResolve(state,savingsId,'save');
  assert.equal(balance-state.brain.money.balance,state.chapterThree.saved);
  assert.equal(seoulResolve(state,savingsId,'save'),state);
  assert.equal(openSeoulDiary(state,finalId),state);
  state=seoulAdvance(state,14);
  assert.equal(diaryPage(state,leaseId).result,'missed');
  assert.equal(diaryPage(state,internId).result,'missed');
  assert(diaryOf(state).charge>0);
  state=openSeoulDiary(state,finalId);
  assert.equal(diaryPage(state,finalId).result,'after');
  assert.equal(seoulFinale(state,scenes.last_lines[0]).chapterThree.phase,'ending');
});

test('두 서울 지도의 역에서 주요 장소로 가는 보행 경로는 벽을 가로지르지 않는다',()=>{
  for(const [area,zone] of Object.entries(zones)) {
    assert(zone.buildings.length>=80&&zone.roads.length>=45,area);
    const grid=seoulGrid(zone);
    const start=grid.anchors.station;
    for(const [id,end] of Object.entries(grid.anchors)) {
      const path=grid.route(start,end);
      assert(path.length,area+' '+id);
      let before=[start.x,start.z];
      for(const next of path) {
        const at=[next.x,next.z];assert(!grid.blocked(before,at));before=at;
      }
    }
  }
});
