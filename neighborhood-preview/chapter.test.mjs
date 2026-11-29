import assert from 'node:assert/strict';
import test from 'node:test';
import { ageVerdict, alternateRoute, answerRentQuestion, cards, cardVerdict, chooseJob, cleared, complete, confirmRentNotice, defaultProfile, futureOf, level,
  nextRentQuestion, objective, questDecision, readSave, recruit, rentQuestAvailable, rentRetryFields, retryRentAnswer, roomOf, startChapter, trackedObjective, writeSave } from './chapter.mjs';
import rentCardSource from './teum-card-rent.json' with { type: 'json' };
import { byPlace, groundHeight, isWalkable, pathBetween, places, points, stationArrival, walkSpeed } from './town.mjs';
import { osm } from './osm-navigation.mjs';
import { doorApproach } from './guidance-controls.mjs';
import { requestWalkingData, walkingGridPlan } from './walking-grid.mjs';

test('new housing choices spawn in their room or at the station with a walkable route home and an outdoor landlord',async()=>{
  for(const [housing,place] of [['월세','home'],['기숙사','kusDorm'],['본가·통학','street']]) {
    const game=startChapter({profile:{housing},seed:42,date:'2026-11-25'});
    assert.equal(game.place,place);
    assert.deepEqual(game.position,place==='street'?[stationArrival.x,stationArrival.z]:[byPlace[place].doorX,byPlace[place].doorZ]);
    assert.equal(objective(game).point.place,'street');
    assert.equal(game.story.commuteSeen,false);
  }
  await requestWalkingData();
  assert(walkingGridPlan(stationArrival,doorApproach(byPlace.familyHome)).complete);
});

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

test('local finances preserve zero and unknown values, and only starting assets change the initial budget',()=>{
  const date='2026-11-25';
  const blank=startChapter({profile:{monthlyIncome:NaN,assets:-1},seed:42,date});
  const entered=startChapter({profile:{monthlyIncome:0,assets:250000},seed:42,date});
  assert.equal(blank.personal.monthlyIncome,null);
  assert.equal(blank.personal.assets,null);
  assert.deepEqual(readSave(writeSave(entered)).personal,entered.personal);
  assert.equal(entered.personal.monthlyIncome,0);
  assert.equal(entered.personal.assets,250000);
  assert.deepEqual(entered.brain,{...blank.brain,money:{...blank.brain.money,balance:250000}});
  assert.deepEqual(cardVerdict(blank,'scholar'),{outcome:'확인 필요',incomeMissing:true});
  assert.deepEqual(cardVerdict(entered,'scholar'),{outcome:'확인 필요',incomeMissing:false});
  assert.equal(cardVerdict(entered,'youth-rent').outcome,'확인 필요');
  assert.equal(cardVerdict(blank,'jeonip').outcome,'맞음');
});

test('existing chapter saves can discover the rent card without reopening the main story',()=>{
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
  assert.strictEqual(complete(state,'rent','landlord'),state);
  state=confirmRentNotice(state);
  assert.strictEqual(confirmRentNotice(state),state);
  assert.equal(nextRentQuestion(state),'age');
  state=answerRentQuestion(state,'age',null);
  state=answerRentQuestion(state,'separate','yes');
  state=answerRentQuestion(state,'parentsOver','unknown');
  state=complete(state,'rent','landlord');
  assert.equal(state.status.rent,'completed');
  assert(cleared(state));
  assert.equal(state.cards.at(-1),'youth-rent');
  assert.strictEqual(cards['youth-rent'],rentCardSource.rent);
  assert.equal(cardVerdict(state,'youth-rent').outcome,'확인 필요');
  assert.strictEqual(complete(readSave(writeSave(state)),'rent','landlord').exp,225);
});

test('rent conditions use the supplied boundaries and prioritize a known mismatch',()=>{
  for (const [profile,separate,parents,expected] of [
    [{age:19,monthlyIncome:2190000,assets:'9000000000000000000000'},'yes','no','맞음'],
    [{age:34,monthlyIncome:0},'yes','no','맞음'],
    [{age:18,monthlyIncome:null},'yes','unknown','지금은 아님'],
    [{age:35,monthlyIncome:0},'yes','no','지금은 아님'],
    [{age:23,monthlyIncome:2190001},'yes','no','지금은 아님'],
    [{age:23,monthlyIncome:'9000000000000000000000'},'yes','no','지금은 아님'],
    [{age:23,monthlyIncome:0,housing:'전세'},'yes','no','지금은 아님'],
    [{age:23,monthlyIncome:0},'no','unknown','지금은 아님'],
    [{age:23,monthlyIncome:0},'yes','yes','지금은 아님'],
    [{age:23,monthlyIncome:0},'yes','unknown','확인 필요'],
    [{age:23,monthlyIncome:null},'yes','no','확인 필요'],
    [{age:23,monthlyIncome:0,housing:'모름'},'yes','no','확인 필요'],
  ]) {
    let state=startChapter({profile,seed:42,date:'2026-11-25'});
    state=questDecision(questDecision(state,'q1','accepted'),'rent','accepted');
    state=confirmRentNotice(state);
    assert.equal(nextRentQuestion(state),'separate');
    state=answerRentQuestion(state,'separate',separate);
    assert.strictEqual(answerRentQuestion(state,'separate','no'),state);
    state=readSave(writeSave(state));
    assert.equal(nextRentQuestion(state),'parentsOver');
    state=answerRentQuestion(state,'parentsOver',parents);
    const verdict=cardVerdict(state,'youth-rent');
    assert.equal(verdict.outcome,expected);
    assert.match(verdict.timing,/5월 29일/);
    if (expected==='맞음') assert.equal(verdict.note,'정확한 소득 계산은 신청할 때 정해져요');
    else assert(verdict.line);
  }
});

test('a sample default age is never used as a rent answer',()=>{
  const start=startChapter({profile:{age:23,ageProvided:false,monthlyIncome:0},seed:42,date:'2026-11-25'});
  const accepted=confirmRentNotice(questDecision(questDecision(start,'q1','accepted'),'rent','accepted'));
  assert.equal(nextRentQuestion(accepted),'age');
  for (const [age,expected] of [[null,'확인 필요'],[22,'맞음'],[35,'지금은 아님']]) {
    let state=answerRentQuestion(accepted,'age',age);
    state=answerRentQuestion(state,'separate','yes');
    state=answerRentQuestion(state,'parentsOver','no');
    assert.equal(nextRentQuestion(state),undefined);
    assert.equal(cardVerdict(state,'youth-rent').outcome,expected);
  }
});

test('retry updates unknown rent inputs without repeating known answers or rewards',()=>{
  const start=startChapter({profile:{ageProvided:false,housing:'모름'},seed:42,date:'2026-11-25'});
  let state=confirmRentNotice(questDecision(questDecision(start,'q1','accepted'),'rent','accepted'));
  state=answerRentQuestion(state,'age',null);
  state=answerRentQuestion(state,'separate','yes');
  state=answerRentQuestion(state,'parentsOver','unknown');
  state=complete(state,'rent','landlord');
  assert.deepEqual(rentRetryFields(state),['age','housing','monthlyIncome','parentsOver']);
  assert.strictEqual(retryRentAnswer(state,'separate','no'),state);
  state=retryRentAnswer(state,'age',23);
  state=retryRentAnswer(state,'housing','월세');
  state=retryRentAnswer(state,'monthlyIncome','2190000');
  state=retryRentAnswer(state,'parentsOver','no');
  assert.deepEqual(rentRetryFields(state),[]);
  assert.equal(cardVerdict(state,'youth-rent').outcome,'맞음');
  assert.equal(state.rentCheck.answers.separate,'yes');
  assert.equal(state.exp,10);
  assert.deepEqual(state.cards,['youth-rent']);
  assert.deepEqual(readSave(writeSave(state)),state);
});

test('tracker follows the newest acceptance and returns to the earlier unfinished quest',()=>{
  let state=startChapter({profile:{},seed:42,date:'2026-11-25'});
  assert.equal(trackedObjective(state).q.id,'q1');
  state=questDecision(state,'q1','accepted');
  state=questDecision(state,'rent','accepted');
  assert.equal(trackedObjective(readSave(writeSave(state))).q.id,'rent');
  state=complete(state,'q1','clerk');
  assert.equal(trackedObjective(state).q.id,'rent');
  state=questDecision(state,'q4','accepted');
  assert.equal(trackedObjective(state).q.id,'q4');
  state=complete(state,'q4','prof');
  assert.equal(trackedObjective(state).q.id,'rent');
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

test('OSM chapter walking routes use the mapped railway underpass and fit within one minute',()=>{
  const entry=id=>id==='yuri'?{x:points.yuri.at[0],z:points.yuri.at[2]}:{x:byPlace[id].doorX,z:byPlace[id].doorZ};
  assert.equal(osm.scale,.2);
  assert.deepEqual(byPlace.station.visualDoor,osm.landmarks.station.point);
  assert.deepEqual(byPlace.stationBack.visualDoor,osm.landmarks.stationBack.point);
  assert(groundHeight(byPlace.footbridge.doorX,byPlace.footbridge.doorZ)>2.5);
  for(const [from,to] of [['campus','office'],['home','office'],['office','faculty'],['faculty','yuri'],['yuri','stop'],['stop','yuri'],['yuri','hall'],['hall','cafe'],['cafe','hall'],['office','station'],['station','stationBack']]) {
    const start=entry(from),end=entry(to),route=pathBetween(start,end);
    let length=0,previous=start;
    for(const point of route) { length+=Math.hypot(point.x-previous.x,point.z-previous.z);previous=point; }
    assert.deepEqual(route.at(-1),end);
    assert(length/walkSpeed<60,from+' → '+to);
    if(from==='campus'&&to==='office') {
      assert(route.some(p=>Math.hypot(p.x-49.29,p.z-52.29)<.4),'expected the OSM underpass opening');
      assert(!route.some(p=>Math.hypot(p.x-47.60,p.z+16.96)<.3),'excluded the untagged rail crossing');
    }
  }
});

test('older chapter progress is preserved when remapping its fictional coordinates',()=>{
  const stored=JSON.parse(writeSave(run()));
  delete stored.mapVersion;
  stored.place='office';stored.position=[.63,2];
  const state=readSave(JSON.stringify(stored));
  assert.deepEqual(state.position,[byPlace.office.doorX,byPlace.office.doorZ]);
  assert(cleared(state));
  assert.equal(state.exp,215);
});
