import assert from 'node:assert/strict';
import test from 'node:test';
import { cardsFor,lockedSeoulCards,readSave,startChapter,writeSave } from './chapter.mjs';
import { activateDiary } from './diary-state.mjs';
import { learnFromFailure } from './depth-state.mjs';
import { contractReason,firstMessage,opening,settlementSpots } from './settlement-data.mjs';
import { createSettlementFlow } from './settlement-flow.mjs';
import { canAcknowledge,rebuttalCards,rebuttalRounds,startRebuttal,updateRebuttal,validRebuttal } from './settlement-rebuttal.mjs';
import { settlementOf,settlementPatch,startSettlement } from './settlement-state.mjs';
import { fieldsCollected,journalLines,policyFields } from './story-v31.mjs';

const phase='rebut-landlord';
const baseRound=rebuttalRounds[phase];
const round={...baseRound,chapter:2,allowAcknowledgement:true,statements:[
  ...baseRound.statements,{id:'s4',truth:true,text:'맞는 말'},]};
const fresh=()=>startSettlement(activateDiary(startChapter({seed:32,date:'2026-12-02'})));
const act=(state,action,value,active=round)=>updateRebuttal(phase,state,action,value,active);
const pick=(id)=>act(startRebuttal(),'statement',id);

test('세 거주 루트가 공통 계약 메시지와 같은 오프닝을 사용하고 다른 이유를 표시한다',()=>{
  const reasons=['rent','dorm','commute'].map(contractReason);
  assert.equal(new Set(reasons).size,3);
  assert.deepEqual(reasons,['첫 자취방을 구했다. 오늘이 내 방 계약 날이다.',
    '2학기 생활관 선발 탈락으로 방을 구했다.','통학이 너무 멀어서 자취를 결심했다.']);
  for(const home of ['rent','dorm','commute'])assert.deepEqual(firstMessage(home),firstMessage());
  assert.equal(opening.countdown.text,'내 계약까지');
  assert.deepEqual(opening.lockscreen.notifications.map(row=>row.app),['틈새은행','캘린더','집주인']);
  assert.equal(settlementSpots.spot_center_flyer.text,'가계약금 먼저 입금하면 우선 계약 ※ 선착순 마감 ※');
  assert.equal(Object.keys(journalLines).length,3);
});

test('인정은 2장 이후 활성화된 라운드에서만 표시하고 참은 하트를 차감하지 않는다',()=>{
  assert.equal(canAcknowledge({...round,chapter:1}),false);
  assert.equal(canAcknowledge({...round,allowAcknowledgement:false}),false);
  const selected=pick('s4');
  assert.equal(act(selected,'acknowledge',null,{...round,chapter:1}),selected);
  const accepted=act(selected,'acknowledge');
  assert.equal(accepted.verdict,'correct');
  assert.equal(accepted.trust,3);
  assert(validRebuttal(accepted,phase,round,rebuttalCards));
  assert(!validRebuttal(accepted,phase,{...round,chapter:1},rebuttalCards));
  assert.equal(canAcknowledge(round),true);
  assert.equal(accepted.response,'acknowledge');
  assert.deepEqual(accepted.hand,[]);
});

test('틀린 말을 인정하거나 맞는 말에 카드를 쓰면 각각 하트 하나를 잃고 다시 고른다',()=>{
  const falseAccepted=act(pick('s3'),'acknowledge');
  assert.equal(falseAccepted.verdict,'statement');
  assert.equal(falseAccepted.trust,2);
  assert(validRebuttal(falseAccepted,phase,round,rebuttalCards));
  const retry=act(falseAccepted,'retry');
  assert.equal(retry.mode,'testimony');
  assert.equal(retry.response,undefined);
  const submitted=act(act(act(pick('s4'),'open-deck'),'card','move_in_report'),'submit');
  assert.equal(submitted.verdict,'statement');
  assert.equal(submitted.trust,2);
  assert.equal(submitted.rightCardsWrongStatement,false);
});

test('계약 시각을 놓치면 원래 미래와 카드가 저장되고 기존 부분 성공 흐름으로 간다',async()=>{
  let state=settlementPatch(fresh(),{phase:'walk-contract',remaining:0,choice:'go'});
  const flow=createSettlementFlow({get:()=>state,set:next=>{state=next;},near:()=>true,scene(){},show(){}});
  await flow.arrive();
  assert.equal(settlementOf(state).phase,'original-future');
  assert.deepEqual(state.failurePolicyCards,['jeonip','fixed_date']);
  assert(state.failurePolicyCards.every(id=>state.cards.includes(id)));
  assert.equal(learnFromFailure(state,state.failurePolicyCards),state);
  state=readSave(writeSave(state));
  flow.resume();
  assert.equal(settlementOf(state).failureReason,'late');
  flow.action('next');
  assert.equal(settlementOf(state).phase,'late');
  flow.action('next');
  assert.equal(settlementOf(state).phase,'rebut1-trap');
});

test('청년월세 복선이 나온 시점부터 내 카드에서 한 번만 보인다',()=>{
  let state=settlementPatch(fresh(),{phase:'receipt',late:false,choice:'go'});
  const flow=createSettlementFlow({get:()=>state,set:next=>{state=next;},scene(){},show(){},panel(){return {};}});
  assert(!state.cards.includes('youth-rent'));
  flow.action('next');
  assert.equal(settlementOf(state).phase,'ending');
  assert.equal(cardsFor(state)['youth-rent'].field,'주거');
  assert(!state.failurePolicyCards?.includes('youth-rent'));
  state=readSave(writeSave(state));
  flow.resume();
  assert.equal(state.cards.filter(id=>id==='youth-rent').length,1);
  // Advance away from the timed page so the test leaves no pending timer.
  state=settlementPatch(state,{phase:'done'});
  flow.resume();
});

test('모든 정책 카드에 일곱 분야 중 하나가 붙고 분야는 중복 카드와 별도로 센다',()=>{
  const state={...fresh(),cards:['jeonip','fixed_date','culture','tempt_lend_account','tempt_no_doc_loan']};
  const catalog=cardsFor({...state,chapterTwo:{version:2},chapterThree:{version:2}});
  for(const card of Object.values({...catalog,...lockedSeoulCards}))assert(policyFields.includes(card.field),card.t);
  assert.deepEqual([...fieldsCollected(state,catalog)].sort(),['금융','문화','주거']);
  assert.equal(policyFields.length,7);
  const other=cardsFor({...state,personal:{...state.personal,school:'홍익대 세종캠퍼스'}});
  assert.equal(other.hongik_grade.field,'교육·직업');
});
