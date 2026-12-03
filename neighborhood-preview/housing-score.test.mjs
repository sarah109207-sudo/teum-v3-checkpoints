import assert from 'node:assert/strict';
import test from 'node:test';
import { housingAlerts,housingContractResult,housingMovedIn,housingResult,housingScore } from './housing-score.mjs';

test('each changed notice is independent and 0, 1–2, and 3 changes yield distinct results',()=>{
  for(const deposit of [false,true])for(const applied of [false,true])for(const posted of [false,true]) {
    const state={episodes:{decisions:{'first-room/contract':{result:deposit?'kept':'partial'}}},
      housingRent:{choice:applied?'now':'later',note:posted?'다시 확인할 길이 있었으면 좋겠어.':null}};
    const alerts=housingAlerts(state);
    assert.deepEqual(alerts.map(item=>!!item.resolved),[deposit,applied,posted]);
    const score=Number(deposit)+Number(applied)+Number(posted);
    assert.equal(housingScore(state),score);
    assert.equal(housingResult(score),['missed','partial','partial','kept'][score]);
    if(posted)assert.equal(alerts[2].text,'이의신청 준비 · 다른 제도 알아보기');
  }
});

test('an on-time protected contract still needs the recorded move-in decision',()=>{
  assert.equal(housingContractResult({late:false,clause:true,moveIn:'now'}),'kept');
  assert.equal(housingContractResult({late:false,clause:true,moveIn:'later'}),'partial');
  assert.equal(housingContractResult({late:true,clause:false,failureReason:'late',moveIn:'now'}),'missed');
  assert.equal(housingMovedIn({depth:{settlement:{moveIn:'later'}}}),false);
  assert.equal(housingMovedIn({depth:{settlement:{}},episodes:{decisions:{'first-room/contract':{choice:'now'}}}}),true);
});
