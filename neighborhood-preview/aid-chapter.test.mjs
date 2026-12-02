import assert from 'node:assert/strict';
import test from 'node:test';
import {startChapter,cardsFor,readSave,writeSave} from './chapter.mjs';
import {startAidChapter,advanceAidChapter,aidRewardIds,validAidChapter} from './aid-state.mjs';
import {aidBands,aidBudget,aidBudgetData,aidChoiceBudget,aidHoursEquivalent} from './aid-budget.mjs';
import {aidClues,aidEvidence,aidStory} from './aid-data.mjs';
import {aidRoundAt,aidRounds} from './aid-rebuttal.mjs';
import {diaryAvailable,diaryOf} from './diary-state.mjs';
import {futureStory} from './story-state.mjs';
import {seoulUnlocked} from './chapter-three.mjs';

const step=(state,action='next',value)=>advanceAidChapter(state,action,value);
const stateOf=state=>state.chapterTwo;
const initial=()=>startChapter({seed:11,date:'2026-12-02',profile:{housing:'기숙사'}});
const fresh=()=>{
  const state=initial();
  return startAidChapter({...state,story:{...state.story,chapter2:true}});
};
const mark=(state,id)=>step(state,'mark',id);
const roundStart=()=>{
  let state=step(fresh());
  for(const id of aidClues.slice(0,-1))state=mark(state,id);
  return step(mark(step(state),'interest'));
};
const current=state=>aidRoundAt(stateOf(state).round);
const rebut=(state,verb,value)=>step(state,'rebuttal-'+verb,value);
const pick=state=>rebut(state,'statement',current(state).statements[0].id);
function present(state,id) {
  return rebut(rebut(rebut(pick(state),'open-deck'),'card',id),'submit');
}

test('1장 완료 플래그가 있어야 새 2장이 시작되고 태오 데이터는 새 일기에 나오지 않는다',()=>{
  const state=initial();
  assert.equal(startAidChapter(state),state);
  const active=fresh();
  assert.equal(stateOf(active).scene,'campus');
  assert.equal(diaryAvailable(active,'d6_taeo_wage'),false);
  assert.equal(seoulUnlocked(active),false);
  assert.equal(stateOf(readSave(writeSave(active))).version,aidStory.version);
});

test('공고의 세 조항과 공식 대출 안내를 각각 읽으며 단서가 중복 지급되지 않는다',()=>{
  const campus=fresh(),paper=step(campus);
  assert.equal(step(paper),paper);
  assert.equal(mark(paper,'semester'),paper);
  const first=mark(paper,'grades');
  assert.equal(mark(first,'grades'),first);
  assert.deepEqual(stateOf(step(first,'return')).clues,['grades']);
  const message=step(mark(mark(first,'window'),'consent'));
  assert.equal(stateOf(message).scene,'message');
  assert.equal(step(message),message);
  const round=step(mark(message,'interest'));
  assert.deepEqual(stateOf(round).clues,aidClues);
  assert.deepEqual(stateOf(round).rebuttal.evidence,aidClues.map(id=>'clue_'+id));
});

test('세 오해는 해당 단서로만 바로잡고 네 번째 맞는 말은 인정한다',()=>{
  let state=roundStart();
  assert.deepEqual(aidRounds.map(round=>round.statements[0].truth),[false,false,false,true]);
  for(const id of ['grades','window','interest']) {
    state=present(state,'clue_'+id);
    assert.equal(stateOf(state).rebuttal.verdict,'correct');
    assert.equal(current(state).big_line,aidEvidence[id].rule);
    for(const [,source] of current(state).src)assert.equal(new URL(source).hostname,'www.kosaf.go.kr');
    assert.equal(current(state).asof,'2026-12-02');
    state=rebut(state,'next');
  }
  const response=rebut(pick(state),'acknowledge');
  assert.equal(stateOf(response).rebuttal.verdict,'correct');
  assert.equal(stateOf(response).rebuttal.trust,3);
  state=rebut(readSave(writeSave(response)),'next');
  assert.equal(stateOf(state).scene,'choice');
});

test('틀린 말을 인정하거나 맞는 말에 카드를 내면 하트 하나가 차감된다',()=>{
  let state=rebut(pick(roundStart()),'acknowledge');
  assert.equal(stateOf(state).rebuttal.trust,2);
  assert.equal(stateOf(state).rebuttal.verdict,'statement');
  state=rebut(state,'next');
  for(const id of ['grades','window','interest'])state=rebut(present(state,'clue_'+id),'next');
  state=present(state,'clue_consent');
  assert.equal(stateOf(state).rebuttal.trust,1);
  assert.equal(stateOf(state).rebuttal.verdict,'statement');
});

test('하트가 0이면 공식 카드를 지급하고 저장을 이어 원래 미래에서 선택으로 돌아온다',()=>{
  let state=roundStart();
  for(let i=0;i<3;i++)state=rebut(rebut(pick(state),'acknowledge'),'next');
  assert.equal(stateOf(state).scene,'original');
  assert.deepEqual(state.failurePolicyCards,['v31_scholarship']);
  assert.equal(cardsFor(state).v31_scholarship.field,'교육·직업');
  const continued=step(readSave(writeSave(state)));
  assert.equal(stateOf(continued).scene,'choice');
  assert.equal(continued.cards.filter(id=>id==='v31_scholarship').length,1);
});

test('바이블 학기 장부의 370·190·180만 원과 확대 경로 현금 70만 원을 재현한다',()=>{
  const amounts=budget=>[budget.debt,budget.cash];
  assert.deepEqual(amounts(aidBudget('7-8',{awarded:false})),[3700000,0]);
  assert.deepEqual(amounts(aidBudget('7-8')),[1900000,0]);
  assert.deepEqual(amounts(aidBudget('7-8',{expanded:true})),[1800000,700000]);
  assert.deepEqual(amounts(aidChoiceBudget('7-8','follow')),[3600000,700000]);
  assert.equal(aidHoursEquivalent,174);
});

test('지원구간을 바꿔도 통장 계산이 교육용 표를 따르고 모름을 0원으로 단정하지 않는다',()=>{
  assert.deepEqual([...aidBands.values()].map(band=>band.grant),[3600000,3000000,2200000,1800000,500000,0,null]);
  assert.equal(aidBudget('base').debt,100000);
  assert.equal(aidBudget('4-6').debt,1500000);
  assert.equal(aidBudget('unknown').grant,null);
  assert.equal(aidBudget('10').grant,0);
  assert.equal(aidBudgetData.year,2026);
  assert.deepEqual(aidBudgetData.revision.labels,['가','나','다','라','마']);
});

for(const choice of Object.keys(aidStory.choices))test(`2장 ${choice} 경로는 카드 두 장을 한 번씩 얻고 저장된다`,()=>{
  let state=roundStart();
  for(const id of ['grades','window','interest'])state=rebut(present(state,'clue_'+id),'next');
  state=rebut(rebut(pick(state),'acknowledge'),'next');
  state=step(state,'choose',choice);
  assert.deepEqual(futureStory(state).notifications.slice(-aidStory.choices[choice].notices.length).map(row=>row.text),
    aidStory.choices[choice].notices.map(row=>row.text));
  state=readSave(writeSave(step(state)));
  assert.equal(stateOf(state).scene,'ending');
  const completed=step(state);
  assert(validAidChapter(stateOf(completed)));
  assert.equal(stateOf(completed).phase,'complete');
  assert.equal(stateOf(readSave(writeSave(completed))).choice,choice);
  assert(diaryOf(completed).fragments.includes(2));
  assert.deepEqual(completed.cards.filter(id=>aidRewardIds.includes(id)),aidRewardIds);
  assert.equal(cardsFor(completed).v31_student_loan.field,'금융');
  assert.equal(step(completed),completed);
  assert.equal(seoulUnlocked(completed),false);
});
