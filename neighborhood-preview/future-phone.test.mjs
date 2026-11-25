import assert from 'node:assert/strict';
import test from 'node:test';
import { complete, objective, questDecision, readSave, startChapter, writeSave } from './chapter.mjs';
import { acceptHelmetTask, checkRoadRisk, collectHelmet, encounterPatrol, hireScooter, leaveHospital,
  roadAccident, scooterContact, settleIncident, settlementCost, treatmentCost } from './mobility.mjs';
import { futureStory, recordScholarship, scholarshipOpen, scholarshipVerdict, threeYearsLater } from './story-state.mjs';
import { campusBuildings, campusLocations, professorPlace } from './town.mjs';
import { chance } from '../simulation/rules.mjs';
import { crossings } from './crossings.mjs';
import { scooterSurface, streetAt } from './street-access.mjs';

const start=(seed=2,profile={})=>startChapter({date:'2026-11-25',seed,profile});
const passed=state=>readSave(writeSave(state));

test('the date advances by three calendar years and quest updates persist',()=>{
  assert.equal(threeYearsLater('2026-11-25'),'2029-11-25');
  assert.equal(threeYearsLater('2024-02-29'),'2027-02-28');
  let state=start(2,{department:'policy'});
  assert.deepEqual(futureStory(state).meters,{money:0,home:0,school:0,people:0});
  state=passed(complete(questDecision(state,'q1','accepted'),'q1','clerk'));
  assert.equal(futureStory(state).meters.home,1);
  state=questDecision(state,'q4','accepted');
  assert.equal(objective(state).point.place,'policy');
  assert(campusBuildings.some(b=>b.osmId==='434756113'&&b.name==='공공정책관'));
  assert(campusLocations.some(b=>b.name==='호연학사'&&b.location_check));
  assert.equal(professorPlace({department:'sports'}),'faculty');
});

test('scholarship discoverability separates the verified application window from eligibility',()=>{
  assert(scholarshipOpen(Date.parse('2026-11-24T09:00:00+09:00')));
  assert(!scholarshipOpen(Date.parse('2027-01-07T18:00:01+09:00')));
  const pending=recordScholarship(start(),'unknown');
  assert.equal(scholarshipVerdict(pending).outcome,'확인 필요');
  assert.equal(futureStory(pending).meters.money,0);
  const attending=passed(recordScholarship(pending,'yes'));
  assert.equal(futureStory(attending).meters.money,1);
  assert.equal(futureStory(recordScholarship(attending,'leave')).meters.money,0);
});

test('a licensed, helmeted rider can still be assessed 30,000 on either pedestrian surface',()=>{
  for (const surface of ['sidewalk','crossing']) {
    const seed=Array.from({length:80},(_,i)=>i).find(i=>chance(i,'patrol/home/'+surface+'/0')<.38);
    const state=hireScooter(collectHelmet(acceptHelmetTask(start(seed,{license:'원동기'}))),true);
    assert.equal(encounterPatrol(state,'home','road'),state);
    const stopped=passed(encounterPatrol(state,'home',surface));
    assert.equal(stopped.mobility.notice.total,30000);
    assert.equal(stopped.mobility.notice.zone,surface);
    assert.equal(stopped.brain.money.balance,state.brain.money.balance-30000);
    assert.equal(encounterPatrol(stopped,'home',surface),stopped);
  }
});

test('the crossing fine applies along the zebra crossing and skips through traffic in the lane',()=>{
  const {center,axis,normal}=crossings.find(item=>item.marked&&streetAt(...item.center).carriageway);
  const before=direction=>center.map((value,index)=>value-direction[index]*.3);
  assert.equal(scooterSurface(before(axis),center),'crossing');
  assert.equal(scooterSurface(before(normal),center),'road');
});

test('road exposure increases on an arterial, hospital time and treatment survive reload',()=>{
  let high=0,low=0,first=0;
  for(let i=0;i<300;i++){
    const state=start(i);
    if(checkRoadRisk(state,9,true).accident)high++;
    if(checkRoadRisk(state,9,false).accident)low++;
    if(checkRoadRisk(state,2,true).accident)first++;
    assert.equal(checkRoadRisk(state,1.3,true).accident,false);
  }
  assert(high>first&&first>low);
  const original=start();
  const hospital=passed(roadAccident(original,[4,5]));
  assert.equal(hospital.mobility.hours,12);
  assert.equal(hospital.brain.money.balance,original.brain.money.balance-treatmentCost);
  assert.equal(roadAccident(hospital,[4,5]),hospital);
  assert.equal(leaveHospital(hospital).mobility.hospital,null);
  assert(futureStory(hospital).notifications.some(item=>item.id==='accident'));
});

test('the short contact story lets the player apologize or settle once',()=>{
  const riding=hireScooter(start(2,{license:'원동기'}),false);
  const incident=passed(scooterContact(riding));
  assert.equal(incident.mobility.ride,null);
  assert.equal(settleIncident(incident,false).brain.money.balance,riding.brain.money.balance);
  const settled=passed(settleIncident(incident,true));
  assert.equal(settled.brain.money.balance,riding.brain.money.balance-settlementCost);
  assert.equal(settleIncident(settled,true),settled);
});
