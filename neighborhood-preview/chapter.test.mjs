import assert from 'node:assert/strict';
import test from 'node:test';
import { ageVerdict, alternateRoute, chooseJob, cleared, complete, defaultProfile, futureOf, level, objective, questDecision, readSave,
  recruit, roomOf, startChapter, writeSave } from './chapter.mjs';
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
