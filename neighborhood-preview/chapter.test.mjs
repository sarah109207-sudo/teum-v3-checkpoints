import assert from 'node:assert/strict';
import test from 'node:test';
import { ageVerdict, alternateRoute, cards, cardVerdict, chooseJob, cleared, complete, defaultProfile, futureOf, level, objective, questDecision, readSave,
  recruit, rentQuestAvailable, roomOf, startChapter, writeSave } from './chapter.mjs';
import { isWalkable, pathBetween, places } from './town.mjs';

function run(profile = {}, option = 0) {
  let state = startChapter({ profile, seed:42, date:'2026-11-25' });
  assert.equal(futureOf(state),null);
  assert.strictEqual(complete(state,'q1','clerk'),state);
  state=questDecision(chooseJob(state,'q1',option),'q1','deferred');
  assert.equal(objective(state).target,'landlord');
  state=questDecision(state,'q1','accepted');
  assert.equal(objective(state).target,'clerk');
  state=complete(state,'q1','clerk');
  assert.equal(state.status.q4,'found');
  assert.strictEqual(complete(state,'q1','clerk'),state);
  for (const [id,target] of [['q4','prof'],['q2','bus'],['q3','cboard']]) {
    state=complete(questDecision(chooseJob(state,id,option),id,'accepted'),id,target);
  }
  state=questDecision(state,'q5','accepted');
  assert.strictEqual(complete(state,'q5','board'),state);
  state=recruit(state,'minji');
  assert.strictEqual(recruit(state,'minji'),state);
  assert.strictEqual(complete(state,'q5','board'),state);
  state=recruit(state,'taeo');
  assert.equal(objective(state).target,'board');
  return complete(state,'q5','board');
}

test('awards the five original quests once, saves and unlocks the calculated future',()=>{
  const state=run();
  assert(cleared(state));
  assert.equal(state.exp,215);
  assert.equal(level(state),3);
  assert.equal(state.cards.length,5);
  assert.equal(state.brain.journal.filter(entry=>entry.action==='quest-complete').length,5);
  assert(futureOf(state).keptLearning);
  assert.deepEqual(state,readSave(writeSave(state)));
  assert(roomOf(state).objects.includes('prints'));
  assert.notDeepEqual(futureOf(state).months,futureOf(run({},1)).months);
});

test('culture card age and alternate route use declared input',()=>{
  const profile=defaultProfile();
  assert.equal(alternateRoute(profile),false);
  assert.equal(alternateRoute({...profile,region:'서울'}),true);
  for (const [age, verdict] of [[23,'지금은 아님'],[19,'맞음'],[20,'맞음'],[null,'확인 필요']]) {
    const state=startChapter({profile:{age},seed:42,date:'2026-11-25'});
    assert.equal(ageVerdict(state,'culture').outcome,verdict);
  }
});

test('local finances preserve zero, handle unknown values, and do not alter the simulated budget',()=>{
  const date='2026-11-25';
  const blank=startChapter({profile:{monthlyIncome:NaN,assets:-1},seed:42,date});
  const entered=startChapter({profile:{monthlyIncome:0,assets:250000},seed:42,date});
  assert.equal(blank.personal.monthlyIncome,null);
  assert.equal(blank.personal.assets,null);
  assert.deepEqual(readSave(writeSave(entered)).personal,entered.personal);
  assert.equal(entered.personal.monthlyIncome,0);
  assert.equal(entered.personal.assets,250000);
  assert.deepEqual(blank.brain,entered.brain);
  assert.deepEqual(cardVerdict(blank,'scholar'),{outcome:'확인 필요',incomeMissing:true});
  assert.deepEqual(cardVerdict(entered,'scholar'),{outcome:'확인 필요',incomeMissing:false});
  assert.equal(cardVerdict(entered,'youth-rent').outcome,'확인 필요');
  assert.equal(cardVerdict(blank,'jeonip').outcome,'맞음');
});

test('existing chapter saves can discover the rent placeholder without reopening the main story',()=>{
  const stored=JSON.parse(writeSave(run()));
  delete stored.status.rent;
  delete stored.personal.monthlyIncome;
  delete stored.personal.assets;
  let state=readSave(JSON.stringify(stored));
  assert(cleared(state));
  assert.equal(state.personal.monthlyIncome,null);
  assert.equal(state.personal.assets,null);
  assert(rentQuestAvailable(state));
  assert.equal(objective(state,'rent').target,'landlord');
  assert.strictEqual(complete(state,'rent','landlord'),state);
  state=questDecision(state,'rent','deferred');
  assert.equal(state.status.rent,'deferred');
  state=questDecision(state,'rent','accepted');
  assert.strictEqual(complete(state,'rent','clerk'),state);
  state=complete(state,'rent','landlord');
  assert.equal(state.status.rent,'completed');
  assert(cleared(state));
  assert.equal(state.cards.at(-1),'youth-rent');
  assert.deepEqual(cards['youth-rent'].src,[]);
  assert.equal(cards['youth-rent'].asof,'');
  assert.equal(cards['youth-rent'].p,'[현실 카드 필요: 청년월세]');
  assert.strictEqual(complete(readSave(writeSave(state)),'rent','landlord').exp,225);
});

test('navigation can reach every pair of doorways without crossing buildings',()=>{
  for (const a of places) for (const b of places) {
    const start={x:a.doorX,z:a.doorZ},end={x:b.doorX,z:b.doorZ};
    const path=pathBetween(start,end);
    assert.deepEqual(path.at(-1),end);
    let prior=start;
    for (const next of path) {
      for (let i=0;i<=15;i++) assert(isWalkable(prior.x+(next.x-prior.x)*i/15,prior.z+(next.z-prior.z)*i/15));
      prior=next;
    }
  }
});
