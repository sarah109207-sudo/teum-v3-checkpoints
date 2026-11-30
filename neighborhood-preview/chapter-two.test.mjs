import assert from 'node:assert/strict';
import test from 'node:test';
import {cardsFor,chapterTwoPreview,readSave,startChapter,writeSave} from './chapter.mjs';
import {advanceSecondV2,secondGrade,secondPreview,secondViewRound,secondWages,startSecondV2} from './chapter-two-v2.mjs';
import {settlementAppLock,settlementRank,settlementStability} from './settlement-state.mjs';
import {diaryOf} from './diary-state.mjs';
import {seoulUnlocked} from './chapter-three.mjs';
import {advanceChapterStreet,wageAmounts} from './chapter-two.mjs';

const play=(state,...actions)=>actions.reduce((next,[action,value])=>advanceSecondV2(next,action,value),state);
const next=state=>play(state,['next']);
const scene=(state,id)=>{assert.equal(state.chapterTwo.scene,id);return state;};
const fresh=(flyer=true,date='2026-11-29')=>secondPreview(chapterTwoPreview(date),flyer);
const ask=(state,id)=>play(state,['rebuttal-statement',id],['rebuttal-press'],['rebuttal-press-next'],['rebuttal-press-next']);
const present=(state,id,...cards)=>play(state,['rebuttal-statement',id],['rebuttal-open-deck'],
  ...cards.map(card=>['rebuttal-card',card]),['rebuttal-submit']);
const result=state=>play(state,['rebuttal-next']);

function openStore(state) {
  state=play(state,['next'],['next'],['next'],['choose','go'],['next'],['next'],['next']);
  return scene(state,'store/wage');
}
function mentorChoice(state) {
  state=result(present(ask(openStore(state),'s2'),'s1','min_wage','clue_short_contract'));
  state=result(present(state,'s1','labor_contract'));
  return scene(next(next(next(state))),'mentor/choice');
}
function arrivePayday(state,method='walk') {
  state=play(state,['next'],['next'],['choose',method],['next']);
  return scene(state,'payday/receipt');
}
function finishPayday(state) {
  state=state.chapterTwo.wageFixed?state:play(state,['slip','hourly']);
  state=next(play(state,['slip','holiday']));
  return result(present(ask(state,'s2'),'s1','min_wage','clue_attendance'));
}

test('2장 시작은 1장 완료 뒤에만 열리고 기존 인계와 준비 쿼리 상태는 저장된다',()=>{
  const first=startChapter({date:'2026-11-28',seed:2});
  assert.equal(startSecondV2(first),first);
  const state=fresh(),previous={...state,chapterTwo:undefined};
  assert.equal(state.chapterTwo.hasFlyer,true);
  assert.equal(settlementStability(state),settlementStability(previous));
  assert.equal(settlementRank(state),settlementRank(previous));
  assert.equal(settlementAppLock(state,'lens'),settlementAppLock(previous,'lens'));
  assert.deepEqual(readSave(writeSave(state)).chapterTwo,state.chapterTwo);
  assert.equal(fresh(false).chapterTwo.hasFlyer,false);
});

test('수습 반박은 슬롯 두 개가 차야 제시할 수 있고 덜 고른 동안 하트를 차감하지 않는다',()=>{
  const state=present(ask(openStore(fresh()),'s2'),'s1','min_wage');
  assert.equal(state.chapterTwo.rebuttal.mode,'deck');
  assert.equal(state.chapterTwo.rebuttal.verdict,null);
  assert.equal(state.chapterTwo.rebuttal.trust,3);
  const combined=play(state,['rebuttal-card','clue_short_contract'],['rebuttal-submit']);
  assert.equal(combined.chapterTwo.rebuttal.verdict,'correct');
  assert.match(secondViewRound(combined).src[0][1],/law\.go\.kr/);
  assert.equal(result(combined).chapterTwo.wageFixed,true);
  const contract=result(combined);
  assert.equal(advanceChapterStreet(contract,80),contract);
});

test('수상한 전단지 보유·미보유 경로와 새로고침 뒤 카드 슬롯을 모두 판정한다',()=>{
  for(const hasFlyer of [true,false]) {
    const selected=play(mentorChoice(fresh(hasFlyer)),['choose','evidence']);
    const round=secondViewRound(selected);
    assert.equal(round.deck.includes('spot_store_flyer'),hasFlyer);
    const id=hasFlyer?'spot_store_flyer':'labor_contract';
    const deck=play(selected,['rebuttal-statement','s1'],['rebuttal-open-deck'],['rebuttal-card',id]);
    const loaded=readSave(writeSave(deck));
    assert.deepEqual(loaded.chapterTwo.rebuttal.hand,[id]);
    const won=play(loaded,['rebuttal-submit']);
    assert.equal(won.chapterTwo.rebuttal.verdict,'correct');
    assert.equal(result(won).chapterTwo.awards.includes('refuse'),true);
  }
});

test('법정 시급 날짜가 맞고 이미 고친 시급은 첫 명세서에 남는다',()=>{
  for(const [date,rate,holiday] of [['2026-11-29',10320,132096],['2027-01-01',10700,136960]]) {
    const state=arrivePayday(play(mentorChoice(fresh(true,date)),['choose','refuse']));
    const amount=secondWages(state);
    assert.equal(amount.minimum,rate);
    assert.equal(amount.offered,rate);
    assert.equal(amount.shortage,holiday);
    assert.equal(play(state,['next']),state);
    assert.equal(wageAmounts(undefined,rate).holiday,holiday);
  }
});

test('하트 소진과 위험 경로도 끝까지 이어지고 카드에 오류가 있는 실제 출처가 노출되지 않는다',()=>{
  let state=openStore(fresh(false));
  for(let i=0;i<3;i++)state=result(present(state,'s3','labor_contract','min_wage'));
  scene(state,'store/walk_out');
  assert.equal(state.chapterTwo.contractSigned,false);
  state=play(state,['next'],['next'],['next'],['choose','follow']);
  state=arrivePayday(state,'keep');
  assert.equal(state.chapterTwo.awards.includes('injury'),true);
  assert.equal(state.chapterTwo.awards.includes('follow'),true);
  state=next(play(state,['slip','holiday'],['slip','hourly']));
  for(let i=0;i<3;i++)state=result(present(state,'s3','labor_contract','min_wage'));
  scene(state,'payday/result');
  assert.equal(state.chapterTwo.paid,false);
  assert.equal(secondGrade(state.chapterTwo),'B');
  assert.equal(seoulUnlocked(state),false);
  assert.match(cardsFor(state).min_wage.src[0][1],/law\.go\.kr/);
  while(state.chapterTwo.phase!=='complete') {
    const before=state;state=next(state);assert.notEqual(state,before);
  }
  assert.equal(seoulUnlocked(state),true);
  assert.equal(diaryOf(state).fragments.includes(2),true);
  assert.equal(diaryOf(state).rows.d6_taeo_wage.result,'partial');
  assert.match(diaryOf(state).rows.d6_taeo_wage.authored,/못 받은 돈/);
  assert.equal(next(state),state);
});

test('정정 성공은 미래 일기를 바꾸고 원래 플레이어 잔액에는 태오 급여를 더하지 않는다',()=>{
  const initial=fresh(),start=arrivePayday(play(mentorChoice(initial),['choose','refuse']));
  let state=finishPayday(start);
  assert.equal(secondGrade(state.chapterTwo),'S');
  state=next(state);
  assert.match(diaryOf(state).rows.d6_taeo_wage.authored,/명세서/);
  assert.equal(state.brain.money.balance,initial.brain.money.balance);
  assert(state.chapterTwo.awards.includes('holiday'));
  assert(settlementStability(state)>settlementStability(initial));
});
