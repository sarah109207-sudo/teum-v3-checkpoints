import assert from 'node:assert/strict';
import test from 'node:test';
import { secondRound } from './chapter-two-script.mjs';
import { thirdRound } from './chapter-three-script.mjs';
import { matchesStatement,rebuttalDeck,rebuttalHint,rebuttalRounds,requiredEvidence,startRebuttal,updateRebuttal,
  validRebuttal } from './settlement-rebuttal.mjs';

const cases=[
  ['rebut-landlord',rebuttalRounds['rebut-landlord'],['s1','s3']],
  ['rebut-agent',rebuttalRounds['rebut-agent'],['s3']],
  ['rebut-pressure',rebuttalRounds['rebut-pressure'],['s2']],
  ['store/wage',secondRound('boss_owner.p1'),['s1']],
  ['store/contract',secondRound('boss_owner.p2'),['s1','s2']],
  ['mentor/cash_offer',secondRound('boss_kkultip.p1',true),['s1']],
  ['mentor/cash_offer',secondRound('boss_kkultip.p1',false),['s1']],
  ['payday/holiday',secondRound('boss_payday.p1'),['s1']],
  ['house/deposit_rebuttal',thirdRound('boss_proxy.p1',true),['s2']],
  ['house/deposit_rebuttal',thirdRound('boss_proxy.p1',false),['s2']],
  ['house/priority_rebuttal',thirdRound('boss_proxy.p2'),['s1']],
  ['intern/intern_rebuttal',thirdRound('boss_hr.p1'),['s2']],
];
const act=(phase,round,progress,...actions)=>actions.reduce((state,[action,value])=>
  updateRebuttal(phase,state,action,value,round),progress);
const open=id=>[['statement',id],['open-deck']];
const submit=(...ids)=>[...ids.map(id=>['card',id]),['submit']];

test('1~3장 실제 반박에서 관련 증언만 동일한 증거로 인정한다',()=>{
  for(const [phase,round,correct] of cases) {
    const initial=startRebuttal(undefined,round.answer.cards);
    assert.deepEqual(round.statements.filter(row=>matchesStatement(round,row.id)).map(row=>row.id),correct);
    for(const {id} of round.statements) {
      const next=act(phase,round,initial,...open(id),...submit(...round.answer.cards));
      assert.equal(next.verdict,correct.includes(id)?'correct':'statement',phase+'/'+id);
      assert.equal(next.trust,correct.includes(id)?3:2);
    }
  }
});

test('덜 채운 콤보는 제출되지 않고 예전 부분 판정 저장은 이어갈 수 있다',()=>{
  const phase='rebut-agent',round=rebuttalRounds[phase];
  const deck=act(phase,round,startRebuttal(),...open('s3'),['card','fixed_date']);
  assert.equal(requiredEvidence(round),2);
  assert.equal(act(phase,round,deck,['submit']),deck);
  const {roundMistakes,matchedCard,...old}=deck;
  const legacy={...old,mode:'result',verdict:'partial',partial:true};
  assert(validRebuttal(legacy,phase));
  const retry=act(phase,round,legacy,['retry']);
  assert.deepEqual(retry.hand,['fixed_date']);
  assert.equal(act(phase,round,retry,...submit('move_in_report')).verdict,'correct');
});

test('한 장만 맞으면 고정하고, 두 번째 오답 후 안내된 카드로 세 번째에 통과한다',()=>{
  const phase='rebut-agent',round=rebuttalRounds[phase];
  const first=act(phase,round,startRebuttal(),...open('s3'),...submit('fixed_date','registry_mortgage_line'));
  assert.equal(first.trust,2);
  assert.equal(first.roundMistakes,1);
  assert.equal(rebuttalHint(phase,first,round).direct,false);
  const retry=act(phase,round,first,['retry']);
  assert.deepEqual(retry.hand,['fixed_date']);
  assert.equal(act(phase,round,retry,['card','fixed_date']),retry);
  const second=act(phase,round,retry,...submit('registry_mortgage_line'),['retry']);
  assert.equal(second.trust,1);
  assert.equal(rebuttalHint(phase,second,round).direct,true);
  const won=act(phase,round,second,...submit('move_in_report'));
  assert.equal(won.verdict,'correct');
  assert.equal(won.trust,1);
});

test('1~3장 모든 콤보에서 고정 카드를 슬롯에만 두고 안 고른 정답 카드만 빛낸다',()=>{
  for(const [phase,round] of cases.filter(([,round])=>requiredEvidence(round)===2)) {
    const initial=startRebuttal(undefined,round.answer.cards);
    for(const matched of round.answer.cards) {
      const remaining=round.answer.cards.find(id=>id!==matched);
      const progress={...initial,mode:'deck',selected:round.answer.statement,
        hand:[matched],matchedCard:matched,roundMistakes:2,mistakes:2,trust:1};
      const render=rebuttal=>rebuttalDeck(rebuttal,round,round.answer.cards);
      const deck=render(progress);
      assert(!deck.some(({id})=>id===matched),`${phase}/${matched}`);
      assert.deepEqual(deck.filter(card=>card.hinted).map(card=>card.id),[remaining],phase);
      const filled=act(phase,round,progress,['card',remaining]);
      assert(!render(filled).some(card=>card.hinted),phase);
      assert.equal(act(phase,round,filled,['submit']).verdict,'correct',phase);
    }
  }
});

test('정답 단서가 없으면 얻을 증언을 안내하고 캐묻기에는 하트를 쓰지 않는다',()=>{
  const phase='house/deposit_rebuttal',round=thirdRound('boss_proxy.p1',false);
  const start=startRebuttal(undefined,[]);
  const attempt=state=>act(phase,round,state,...open('s2'),...submit('fixed_date','jeonse_check'),['retry']);
  const second=attempt(attempt(start));
  const hint=rebuttalHint(phase,second,round);
  assert.equal(hint.direct,true);
  assert.equal(hint.clueStatement,'s1');
  const pressed=act(phase,round,second,['statement','s1'],['press'],['press-next'],['press-next']);
  assert.equal(pressed.trust,1);
  assert.equal(pressed.mode,'testimony');
  assert(pressed.evidence.includes('clue_proxy_photo'));
  assert.equal(rebuttalHint(phase,pressed,round).clueStatement,undefined);
  const result=act(phase,round,pressed,...open('s2'),...submit('clue_proxy_photo','registry_owner_check'));
  assert.equal(result.verdict,'correct');
});

test('카드는 맞고 문장만 틀린 경우를 구별하고 두 번째 오답 뒤에는 맞는 문장도 안내한다',()=>{
  const phase='rebut-landlord',round=rebuttalRounds[phase];
  const miss=state=>act(phase,round,state,...open('s2'),...submit('move_in_report'));
  const first=miss(startRebuttal());
  assert.equal(first.verdict,'statement');
  assert.equal(first.rightCardsWrongStatement,true);
  assert.equal(first.trust,2);
  const retry=act(phase,round,first,['retry']);
  assert.equal(retry.rightCardsWrongStatement,true);
  assert.equal(rebuttalHint(phase,retry,round).statement,null);
  const second=miss(retry);
  assert.equal(second.trust,1);
  assert.equal(rebuttalHint(phase,second,round).statement,'s3');
  const wrongCards=act(phase,round,startRebuttal(),...open('s2'),...submit('fixed_date'));
  assert.equal(wrongCards.rightCardsWrongStatement,false);
});

test('앞 반박에서 하트를 하나만 남겼으면 다음 오답 전에 직접 힌트를 보여 준다',()=>{
  const phase='rebut-agent',round=rebuttalRounds[phase];
  const next=startRebuttal({trust:1,mistakes:2,evidence:['registry_mortgage_line']});
  assert.equal(next.roundMistakes,0);
  assert.equal(rebuttalHint(phase,next,round).direct,true);
});
