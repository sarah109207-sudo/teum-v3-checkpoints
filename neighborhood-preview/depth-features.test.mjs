import assert from 'node:assert/strict';
import test from 'node:test';
import { addCard, advanceRoom, depthOf, depthPatch, decideRumor, findClue, finishFriend, finishHidden,
  presentCard, spendTime, strengthen } from './depth-state.mjs';
import { mainCleared, cleared, complete, questDecision, startChapter, readSave, writeSave } from './chapter.mjs';
import { cardFreshness, schoolCards, schoolVerdict } from './school-cards.mjs';
import { encounterRisk, impactSeverity, trafficPose } from './incident-motion.mjs';
import { checkRoadRisk, roadAccident } from './mobility.mjs';
import { startChapterTwo, advanceChapterTwo, startCommuteAccident } from './chapter-two.mjs';
import { futureStory } from './story-state.mjs';
import { campusAction, campusLife } from './campus-life.mjs';
import { byPlace, gamePoint, housingPlace, professorPlace, studentHall } from './town.mjs';
import { walkingRoute } from './street-access.mjs';
import { available, currentLesson, tutorialRecord, tutorialStart } from './tutorial.mjs';

const start=()=>startChapter({date:'2026-11-25',seed:21});

test('four actions, room edits and rest are saved without double charging',()=>{
  let game=start();
  for(let i=1;i<=4;i++)game=spendTime(game,'task-'+i);
  assert.equal(game.depth.time,4);
  assert.equal(game.depth.energy,60);
  assert.equal(spendTime(game,'fifth'),game);
  game=advanceRoom(game,'sleep');
  assert.deepEqual([game.depth.day,game.depth.time,game.depth.energy],[2,0,100]);
  game=advanceRoom(game,'buy','shelf');
  assert.equal(advanceRoom(game,'buy','shelf'),game);
  game=advanceRoom(game,'place',5,'shelf');
  game=advanceRoom(game,'rotate',null,'shelf');
  assert.deepEqual(readSave(writeSave(game)).depth.room,game.depth.room);
});

test('the main route unlocks the next chapter independently of the optional three quests',()=>{
  let game=start();
  game=depthPatch(game,{route:'grad'});
  game=complete(questDecision(game,'q1','accepted'),'q1','clerk');
  game=complete(questDecision(game,'q4','accepted'),'q4','prof');
  assert(mainCleared(game)&&cleared(game));
  assert.notEqual(game.status.q2,'completed');
  assert(futureStory(game).notifications.some(item=>item.text.includes('연구실')));
});

test('card presentation, investigation, trust and hidden discovery grant each result once',()=>{
  let game=addCard(start(),'jeonip');
  assert.equal(presentCard(game,'landlord','missing','jeonip'),game);
  game=presentCard(game,'landlord','jeonip','jeonip');
  assert(game.depth.presented.landlord.positive);
  assert.equal(presentCard(game,'landlord','jeonip','jeonip'),game);
  game=findClue(game,'rent','talk');
  assert.equal(decideRumor(game,'rent','rumor'),game);
  game=findClue(findClue(game,'rent','board'),'rent','internet');
  game=decideRumor(game,'rent','true');
  assert(game.cards.includes('youth-rent'));
  assert.equal(game.depth.failures.length,1);
  assert.equal(finishHidden(game,'shop'),game);
  game=finishHidden(depthPatch(game,{time:3}),'shop');
  assert.equal(finishHidden(game,'shop'),game);
  game=strengthen(game,'taeo',5);
  assert.equal(depthOf(game).trust.taeo,5);
  game=finishFriend(game,'taeo');
  assert.deepEqual(game.depth.friendDone,['taeo']);
});

test('the scholarship chain and policy freshness follow the supplied Seoul dates',()=>{
  const at=new Date('2026-11-25T01:30:00Z');
  const end=new Date('2026-12-04T07:00:00Z');
  assert(cardFreshness('kus_teaching',schoolCards.kus_teaching,at).active);
  assert(cardFreshness('kus_teaching',schoolCards.kus_teaching,end).ended);
  assert.equal(schoolVerdict(depthPatch(start(),{national:'missed'}),'kus_dream',at).outcome,'이번 학기 불가');
  assert.equal(schoolVerdict(depthPatch(start(),{national:'applied'}),'kus_dream',at).outcome,'확인 필요');
  assert(cardFreshness('labor_contract',{},new Date('2027-05-26T04:00:00Z')).stale);
});

test('one exposure reuses its ticket and severe outcomes remain rare and non-graphic',()=>{
  assert.equal(encounterRisk(1.99,true),0);
  assert(encounterRisk(5,true)>=.1&&encounterRisk(5,true)<=.2);
  assert.equal(encounterRisk(80,false),.01);
  const first=checkRoadRisk(start(),3,true);
  assert.equal(checkRoadRisk(first.state,6,true,first.ticket).state,first.state);
  assert.equal(impactSeverity(.002,{major:true,fast:true,scooter:true,helmet:false}),'fatal');
  assert.equal(impactSeverity(.002,{major:true,fast:true,scooter:true,helmet:true}),'severe');
  assert.equal(impactSeverity(.002,{major:false,fast:true,scooter:true,helmet:false}),'minor');
  assert.equal(trafficPose(.079).phase,'hitstop');
  assert.deepEqual(trafficPose(.28),{phase:'down',roll:1.52,charge:false});
  assert.equal(trafficPose(.30).charge,true);
  assert.equal(trafficPose(1.90).phase,'rise');
  assert.deepEqual(trafficPose(2.02),{phase:'standing',roll:0,charge:true});
  assert.deepEqual(trafficPose(0,true),{phase:'down',roll:1.52,charge:true});
  const injured=roadAccident(start(),[0,0],'severe');
  assert.equal(injured.mobility.hospital.hours,720);
  assert.equal(futureStory(injured).meters.school,0);
});

test('skipping the job still reaches the mystery without treating school as a commute to work',()=>{
  let game=start();
  game={...game,story:{...game.story,chapter2:true}};
  game=startChapterTwo(game,futureStory(game).meters);
  for(let i=0;i<4;i++)game=advanceChapterTwo(game,'opening');
  game=advanceChapterTwo(game,'school-commute','school');
  game=advanceChapterTwo(game,'commute-mode','walk');
  game=startCommuteAccident(game,'walk');
  assert(game.chapterTwo.accident.school);
  game=advanceChapterTwo(game,'accident-card','gov_guarantee');
  game=advanceChapterTwo(game,'submit-accident');
  assert.equal(game.chapterTwo.phase,'mystery');
});

test('Hongik has a distinct starting point, named rooms and a connected OSM route',()=>{
  const personal={school:'홍익대 세종캠퍼스',housing:'기숙사'};
  const game=startChapter({profile:personal,date:'2026-11-25',seed:1});
  assert.equal(game.place,'hongikDorm');
  assert.equal(housingPlace(personal),'hongikDorm');
  assert.equal(professorPlace(personal),'hongik-B');
  assert.equal(studentHall(personal),'hongik-G');
  assert.equal(gamePoint('board',personal).place,'hongik-G');
  const a=byPlace.campus,b=byPlace.hongikCampus;
  assert(walkingRoute({x:a.doorX,z:a.doorZ},{x:b.doorX,z:b.doorZ}).length>2);
  assert(byPlace.newGate.location_check);
});

test('club attendance is weekly, and declining a group date costs neither trust nor time',()=>{
  const initial=start();
  const game={...initial,chapterTwo:{phase:'party',chapter3:false}};
  const joined=campusAction(game,'join','help');
  const attended=campusAction(joined,'attend');
  assert(attended.cards.includes('kus_volunteer'));
  assert.equal(campusAction(attended,'attend'),attended);
  assert.equal(campusLife(attended).week,0);
  const declined=campusAction(game,'dating','skip');
  assert.deepEqual(declined.depth.trust,game.depth.trust);
  assert.equal(declined.depth.time,game.depth.time);
});

test('tutorial observations advance in order, support skip and gate systems by chapter',()=>{
  let state=tutorialStart(start());
  assert.equal(currentLesson(state).id,'desk');
  assert.equal(available(state,'day'),false);
  assert.equal(tutorialRecord(state,'turned'),state);
  for(const event of ['desk','phone-open','phone-close','door','zoomed','turned','npc','card','log','map']) {
    state=tutorialRecord(state,event);
  }
  assert.equal(currentLesson(state),null);
  assert.equal(state.depth.tutorial.step,8);
  state=tutorialRecord(tutorialStart(state,true),'skip');
  assert.equal(currentLesson(state),null);
  assert.equal(state.depth.tutorial.skipped,true);
  assert.equal(available({...state,status:{...state.status,q1:'completed',q4:'completed'}},'day'),true);
  assert.equal(available({...state,chapterTwo:{phase:'job'}},'fullInternet'),true);
});

test('speaking to the landlord before orbiting skips just the orbit lesson',()=>{
  let state=tutorialStart(start());
  for(const event of ['desk','diary-restored','door','zoomed','npc'])state=tutorialRecord(state,event);
  assert.equal(currentLesson(state).id,'card');
  assert.deepEqual(state.depth.tutorial.skippedLessons,['orbit']);
  assert.equal(tutorialRecord(state,'turned'),state);
  state=tutorialRecord(state,'card');
  assert.equal(currentLesson(state).id,'log');
  state=tutorialRecord(state,'log');
  assert.equal(currentLesson(state).name,'바닥 화살표 따라가기');
  assert.deepEqual(state.depth.tutorial.skippedLessons,['orbit']);
  assert.equal(currentLesson(tutorialRecord(state,'arrow-followed')),null);
});
