import assert from 'node:assert/strict';
import test from 'node:test';
import { chapterTwoPreview, cleared, readSave, startChapter, writeSave } from './chapter.mjs';
import { advanceChapterStreet, advanceChapterTwo, advanceCommute, answerChapterStreet,
  chapterTwo, chapterTwoCards, chapterTwoEndingNotice, chapterTwoObjective, chapterTwoVerdict,
  olderThanSixMonths, startChapterTwo, startCommuteAccident, streetEvents, wageAmounts } from './chapter-two.mjs';
import { futureStory } from './story-state.mjs';
import { treatmentCost } from './mobility.mjs';

const act=(state,...commands)=>commands.reduce((next,[action,value])=>advanceChapterTwo(next,action,value),state);
function start({license='2종 보통',helmet=true,region='세종',registered=true}={}) {
  const state=startChapter({profile:{license,region},date:'2026-11-25',seed:5});
  state.story={...state.story,chapter2:true,endingBeat:3,charged:true,openingSeen:true};
  state.status.q1=registered?'completed':'found';
  state.mobility.helmet=helmet;
  return startChapterTwo(state,futureStory(state).meters);
}
function job(state=start()) {
  return act(state,...chapterTwo.opening.beats.map(()=>['opening']));
}
function contract(signed=true,state=job()) {
  state=act(state,['job','accept'],['rumor']);
  return signed?act(state,['contract','ask'],['contract','tell']):act(state,['contract','skip']);
}
function wage(signed=true,state=job()) {
  state=act(contract(signed,state),['slip','hourly'],['slip','holiday'],['review-slip']);
  return signed?state:act(state,['evidence','transit'],['evidence','chat'],['submit-records']);
}
function travel({method='walk',road=false,helmet=true,license='2종 보통',region='세종',registered=true}={}) {
  const state=act(wage(true,job(start({helmet,license,region,registered}))),['leave-wage'],['commute-mode',method]);
  if(method!=='walk')state.mobility.ride={type:method,helmet};
  return startCommuteAccident(state,method,road);
}

test('the chapter unlocks only after chapter one and carries the original four meters and mobility records',()=>{
  const previous=startChapter({date:'2026-11-25',seed:6});
  assert.equal(startChapterTwo(previous,{}),previous);
  const state=start();
  assert.equal(startChapterTwo(state,{}),state);
  assert.equal(state.personal.license,'2종 보통');
  assert.equal(state.mobility.helmet,true);
  assert.equal(state.status.q1,'completed');
  assert.deepEqual(state.chapterTwo.baseline,futureStory({...state,chapterTwo:null}).meters);
  assert.deepEqual(readSave(writeSave(state)).chapterTwo,state.chapterTwo);
  assert.deepEqual(chapterTwo.opening.beats.map(item=>item.type),['future_notice','future_notice','dialogue','system']);
  assert.equal(chapterTwoObjective(job(state)).q.id,'c2_job');
  const preview=chapterTwoPreview('2026-11-25');
  assert(cleared(preview));
  assert(preview.story.chapter2&&preview.mobility.helmet);
});

test('refusing an interview leaves the job open and Taeo can be told only once a contract exists',()=>{
  const state=job(), refused=act(state,['job','wait']);
  assert.equal(refused,state);
  const choice=act(state,['job','accept'],['rumor']);
  assert.equal(act(choice,['contract','tell']),choice);
  const signed=act(choice,['contract','ask']);
  assert.equal(signed.chapterTwo.contract,'signed');
  const settled=act(signed,['contract','tell']);
  assert.equal(settled.chapterTwo.toldTaeo,true);
  assert(settled.cards.includes('labor_contract'));
  assert(futureStory(settled).notifications.find(item=>item.id==='taeo').text.includes('다 받았어'));
});

test('the payslip computes four weeks of holiday pay and credits wages/settlements exactly once',()=>{
  const original=job();
  const amounts=wageAmounts();
  assert.deepEqual([amounts.paid,amounts.holiday,amounts.required,amounts.shortage],[608000,132096,792576,184576]);
  assert.equal(wageAmounts({...chapterTwo.quests[2].numbers,weekly_hours:14}).holiday,0);
  const [s,m]=[wage(true,original),wage(false,original)];
  assert.equal(s.brain.money.balance-original.brain.money.balance,amounts.required);
  assert.equal(m.brain.money.balance-original.brain.money.balance,amounts.paid+amounts.shortage/2);
  assert(s.exp>m.exp);
  const loaded=readSave(writeSave(m));
  assert.equal(act(loaded,['review-slip'],['submit-records']),loaded);
  const slip=contract(true,original);
  assert.equal(act(slip,['review-slip']),slip);
  const once=act(slip,['slip','hourly']);
  assert.equal(act(once,['slip','hourly'],['slip','weeks']),once);
});

test('all commute variants match their scene, and the bus wrist injury only credits work travel insurance',()=>{
  const variants=[
    [{method:'bus'},'bus',['commute_injury','sejong_citizen_insurance'],12],
    [{method:'bus',registered:false},'bus',['commute_injury'],12],
    [{method:'bus',region:'서울'},'bus',['commute_injury'],12],
    [{method:'walk',road:true},'walk_road',['pedestrian'],12],
    [{method:'walk'},'walk_hitrun',['gov_guarantee'],12],
    [{method:'scooter'},'scooter_ok',['commute_injury'],12],
    [{method:'scooter',helmet:false},'scooter_bad',['commute_injury'],24],
    [{method:'scooter',license:'없음'},'scooter_bad',['none'],12],
    [{method:'scooter',license:'없음',helmet:false},'scooter_bad',['none'],24],
  ];
  for(const [input,id,required,hours] of variants) {
    const state=travel(input), item=state.chapterTwo.accident;
    assert.deepEqual([item.variant,item.required,item.hours],[id,required,hours]);
    assert.equal(state.mobility.ride,null);
    assert.equal(state.mobility.accidentHistory.at(-1).unlicensed,input.license==='없음');
    assert.equal(startCommuteAccident(state,item.method),state);
    const selected=act(state,...required.map(id=>['accident-card',id]),['submit-accident']);
    assert.equal(selected.chapterTwo.accident.correct,true);
    const expected=required.includes('none')?0:id==='walk_road'?treatmentCost/2:treatmentCost;
    assert.equal(selected.brain.money.balance-state.brain.money.balance,expected);
    assert.equal(act(selected,['submit-accident']),selected);
    assert.equal(chapterTwoVerdict(state,'sejong_citizen_insurance').outcome,item.registered?'맞음':'지금은 아님');
  }
  const current=travel({method:'bus'});
  const incomplete=act(current,['accident-card','commute_injury'],['submit-accident']);
  assert.equal(incomplete.chapterTwo.accident.paid,0);
  assert.equal(incomplete.chapterTwo.phase,'mystery');
});

test('commuting only counts the selected mode and triggers the accident once after time walking',()=>{
  const ready=act(wage(),['leave-wage'],['commute-mode','walk']);
  assert.equal(advanceCommute(ready,8,'bus'),ready);
  const outside=advanceCommute(ready,6,'walk',true);
  assert.equal(outside.chapterTwo.phase,'commute');
  const crashed=advanceCommute(outside,1,'walk');
  assert.equal(crashed.chapterTwo.accident.variant,'walk_road');
  assert.equal(advanceCommute(crashed,1,'walk'),crashed);
});

test('the mystery branches on safety, votes are neutral, and the fifth ending beat unlocks chapter three',()=>{
  const safe=act(travel(),['accident-card','gov_guarantee'],['submit-accident']);
  assert.equal(safe.chapterTwo.photo,'trip');
  const unsafe=act(travel({method:'scooter',helmet:false}),['accident-card','commute_injury'],['submit-accident']);
  assert.equal(unsafe.chapterTwo.photo,'gap');
  const arrived=act(safe,['mystery'],['mystery'],['mystery'],['enter-party']);
  const yes=act(arrived,['vote','yes']), no=act(arrived,['vote','no']);
  assert.notEqual(yes.chapterTwo.vote,no.chapterTwo.vote);
  assert.deepEqual(futureStory(yes),futureStory(no));
  assert.deepEqual(futureStory(yes).meters,futureStory(arrived).meters);
  assert(chapterTwoEndingNotice(yes).includes('다 받았어'));
  assert.equal(olderThanSixMonths(chapterTwoCards.pm_law_vote.asof,'2027-05-25'),false);
  assert.equal(olderThanSixMonths(chapterTwoCards.pm_law_vote.asof,'2027-05-26'),true);
  assert.equal(olderThanSixMonths('2026-08-31','2027-02-28'),false);
  const penultimate=act(yes,['ending'],['ending'],['ending'],['ending']);
  assert.equal(penultimate.chapterTwo.chapter3,false);
  const last=act(penultimate,['ending']);
  assert.equal(last.chapterTwo.chapter3,true);
  assert.equal(last.chapterTwo.ending,4);
  assert(futureStory(last).notifications.some(item=>item.id==='c2-minji'));
});

test('street cards are offered every 30–45 moving seconds with each ID at most once a day',()=>{
  let state=job(), expected=[];
  for(const row of streetEvents) {
    state=advanceChapterStreet(state,29);
    assert.equal(state.chapterTwo.street.pending,null);
    state=advanceChapterStreet(state,16,true);
    expected.push(row.id);
    assert.deepEqual(state.chapterTwo.street.seen,expected);
    assert.equal(state.chapterTwo.street.pending,row.id);
    state=answerChapterStreet(state,-1);
  }
  assert.equal(advanceChapterStreet(state,60),state);
  const nextDay=act(state,['job','accept']);
  assert.equal(advanceChapterStreet(nextDay,45).chapterTwo.street.pending,'se_flyer');
});
