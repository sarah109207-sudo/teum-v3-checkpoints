import assert from 'node:assert/strict';
import test from 'node:test';
import { startChapter, readSave,writeSave } from './chapter.mjs';
import { activateDiary,diaryBefore,diaryCardIds,diaryEntry,diaryFragment,diaryPatch,diaryPage,findDiaryClue,hearDiaryRumor,
  prepareDiary,recoverDiaryFragment,restoreDiaryPage,rewriteDiary } from './diary-state.mjs';
import { finishDiaryQuest,sleepThroughDiaryDay,submitDiaryLoan } from './diary-progression.mjs';
import { depthPatch,roomLabel } from './depth-state.mjs';
import { byPlace } from './town.mjs';
import { advanceHousingIntro,checkHousingTask,checkoutDue,firstHousingDiary,firstHousingQuest,gameTaxiFare,
  hasSejongRegistration,housingKind,housingPatch,housingTasks,lastTrainDue,leaveDormForRoom,moveFromCommute,
  rentalOptionDue,resolveLastTrain,sealHousingQuest,storeDormLuggage,vacationDiary } from './housing-story.mjs';

const start=housing=>activateDiary(startChapter({profile:{housing},seed:21,date:'2026-11-27'}));
test('생활관 이름은 지도·실내·이전 저장에서 각각 같은 기준을 따른다',()=>{
  const dorm=start('기숙사');
  const saved=JSON.parse(writeSave(dorm));
  assert.equal(saved.residenceName,'호연학사');
  assert.equal(byPlace.kusDorm.name,byPlace.kusDorm.short);
  assert.equal(byPlace.kusDorm.title,saved.residenceName);
  assert.equal(roomLabel(dorm.personal),'호연학사 미래관 · 내 방');
  saved.residenceName='호연학사 체험 방';
  const restored=readSave(JSON.stringify(saved));
  assert.equal(restored.residenceName,'호연학사');
  assert.equal(restored.place,'kusDorm');
  const moved=writeSave({...restored,personal:{...restored.personal,housing:'월세'}});
  assert.equal(JSON.parse(moved).residenceName,byPlace.home.title);
});
const finished=housing=>{
  const state=start(housing),kind=housingKind(state.personal);
  const progressed=housingTasks[kind].reduce((current,id)=>checkHousingTask(current,id),state);
  return rewriteDiary(sealHousingQuest(progressed),firstHousingDiary);
};

test('각 거주지의 오프닝과 첫 퀘스트는 한 번씩 기록되고 미래 폰으로 이어진다',()=>{
  const rent=start('월세'),dorm=start('기숙사'),commute=start('본가·통학');
  assert.equal(rent.housingStory.intro,'done');
  assert.equal(dorm.housingStory.intro,'roommate');
  assert.equal(commute.housingStory.intro,'mom');
  assert.equal(advanceHousingIntro(commute).housingStory.intro,'train');
  const arrived=advanceHousingIntro(advanceHousingIntro(commute));
  assert(arrived.story.charged&&arrived.story.commuteSeen);
  assert.equal(advanceHousingIntro(arrived),arrived);
  assert.equal(firstHousingQuest(rent),null);
  assert.equal(sealHousingQuest(dorm),dorm);
  for(const housing of ['기숙사','본가·통학']) {
    const done=finished(housing);
    assert.equal(firstHousingQuest(done),null);
    assert.equal(diaryPage(done,firstHousingDiary).result,'after');
    assert.equal(done.status.q4,'found');
    assert.equal(sealHousingQuest(done),done);
    assert.equal(hasSejongRegistration(done),false);
    assert(!done.cards.includes('jeonip'));
  }
});

test('d1과 d2 시작만 거주 형태별로 바뀌고 나머지 일기와 출발 회상은 공통이다',()=>{
  for(const id of [firstHousingDiary,'d2_loan','d3_career','d6_taeo_wage']) {
    const row=diaryEntry(id);
    assert.equal(diaryBefore(start('월세'),row),row.before);
    for(const housing of ['기숙사','본가·통학']) {
      const before=diaryBefore(start(housing),row);
      if(id===firstHousingDiary||id==='d2_loan') {
        assert.notEqual(before,row.before);
        assert(before.endsWith(row.before.slice(row.before.indexOf('. ')+2)));
      } else assert.equal(before,row.before);
    }
  }
  assert.deepEqual(diaryCardIds(start('기숙사'),diaryEntry(firstHousingDiary)),[]);
  assert.deepEqual(diaryCardIds(start('본가·통학'),diaryEntry(firstHousingDiary)),['kpass','ieung_pass']);
});

test('막차는 한 번만 처리하고, 통학에서 이사한 뒤 원룸 계약만으로 주소를 확인한다',()=>{
  let state=depthPatch(finished('본가·통학'),{day:4});
  assert(rentalOptionDue(state)&&lastTrainDue(state));
  const paid=resolveLastTrain(state,'taxi');
  assert.equal(state.brain.money.balance-paid.brain.money.balance,gameTaxiFare);
  assert.equal(resolveLastTrain(paid,'taxi'),paid);
  assert.equal(resolveLastTrain(state,'friend').brain.money.balance,state.brain.money.balance);
  const stay=moveFromCommute(paid,'stay');
  assert.equal(stay.personal.housing,'본가·통학');
  assert.equal(rentalOptionDue(stay),false);
  state=moveFromCommute(paid,'rent');
  assert.equal(state.personal.housing,'월세');
  assert.equal(state.status.q1,'found');
  assert(state.housingStory.leasePending);
  assert.equal(hasSejongRegistration(state),false);
  assert.equal(hasSejongRegistration(housingPatch({...state,status:{...state.status,q1:'completed'}},{leasePending:false})),true);
  assert.equal(readSave(writeSave(state)).housingStory.origin,'commute');
});

test('기숙사 퇴사 때 짐을 맡긴 뒤 집 계약 카드를 얻고 원룸으로 이사한다',()=>{
  let state=finished('기숙사');
  assert.equal(checkoutDue(state),false);
  state=diaryPatch({...state,chapterTwo:{phase:'party'}},{rows:{[vacationDiary]:{result:'after'}}});
  assert(checkoutDue(state));
  assert.equal(leaveDormForRoom(state),state);
  state=storeDormLuggage(state,'home');
  assert.equal(state.housingStory.storage,'home');
  assert(!state.cards.includes('jeonip'));
  const moved=leaveDormForRoom(state);
  assert.equal(moved.personal.housing,'월세');
  assert(moved.cards.includes('jeonip'));
  assert.equal(moved.housingStory.origin,'dorm');
  assert.equal(checkoutDue(moved),false);
  assert.equal(hasSejongRegistration(moved),false);
});

test('두 대안의 첫 퀘스트 뒤에도 공통 장학금과 진로를 거쳐 같은 1장 끝을 연다',()=>{
  const endings=[];
  for(const housing of ['기숙사','본가·통학']) {
    let state=finished(housing);
    for(const [id,deadline] of [['d2_loan',5],['d3_career',7]]) {
      state=hearDiaryRumor(restoreDiaryPage(state,id),id);
      for(const clue of ['person','board','search'])state=findDiaryClue(state,id,clue);
      state=prepareDiary(state,id);
      while(state.depth.day<deadline)state=sleepThroughDiaryDay(state);
      state=id==='d2_loan'?submitDiaryLoan(state,['enrollment','consent']):
        finishDiaryQuest(depthPatch(state,{route:'job'}),id);
      assert.equal(diaryPage(state,id).result,'after');
    }
    endings.push(diaryFragment(recoverDiaryFragment(state,1),1));
  }
  assert(endings[0].includes('태오'));
  assert.equal(endings[0],endings[1]);
});

test('이전 저장은 원룸으로 옮기고 플레이 진행과 잔액을 보존한다',()=>{
  for(const housing of ['기숙사','본가·통학']) {
    const state=start(housing),old=JSON.parse(writeSave(state));
    delete old.housingStory;
    old.version=2;
    old.exp=56;old.cards=['eoulling'];old.status.q4='accepted';
    const loaded=readSave(JSON.stringify(old));
    assert.equal(loaded.personal.housing,'월세');
    assert.equal(loaded.place,'home');
    assert.equal(loaded.housingStory.origin,'rent');
    assert.equal(loaded.exp,56);
    assert.deepEqual(loaded.cards,['eoulling']);
    assert.equal(loaded.status.q4,'accepted');
    assert.equal(loaded.brain.money.balance,state.brain.money.balance);
  }
});
