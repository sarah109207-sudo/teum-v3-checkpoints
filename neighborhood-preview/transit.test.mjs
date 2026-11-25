import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSave, startChapter, writeSave } from './chapter.mjs';
import { advanceRoom, depthOf, spendTime } from './depth-state.mjs';
import { alightBus, boardBus } from './mobility.mjs';
import { futureStory } from './story-state.mjs';
import { bicycleStations, busFare, busItinerary, busStops, transitSite } from './transit-map.mjs';
import { beginBike, bikeAccess, ieungEnded, markSubscription, returnBike, ridePlan, spendQuickRide,
  spendTravel, transitOf, transitVerdict, travelLeft, voteOnIeung } from './transit-state.mjs';

const start=()=>startChapter({seed:197,date:'2026-11-26'});
const reload=game=>readSave(writeSave(game));
const at=new Date('2026-11-25T21:00:00Z');

test('Sejong registration, Korean calendar rollover and a vote leave the future unchanged',()=>{
  let state=start();
  assert.equal(transitVerdict(state,'ieung_pass',at).line,'세종 주소가 아니라 못 써요');
  assert.equal(markSubscription(state,at),state);
  state={...state,status:{...state.status,q1:'completed'}};
  assert.equal(transitVerdict(state,'ieung_pass',at).outcome,'맞음');
  const other={...state,personal:{...state.personal,region:'서울'}};
  assert.equal(transitVerdict(other,'ieung_pass',at).outcome,'지금은 아님');
  assert.equal(ieungEnded(new Date('2026-12-31T14:59:59Z')),false);
  const cutoff=new Date('2026-12-31T15:00:00Z');
  assert.equal(transitVerdict(state,'ieung_pass',cutoff).ended,true);
  assert.equal(markSubscription(state,cutoff),state);
  const subscribed=reload(markSubscription(state,at));
  assert.equal(bikeAccess(subscribed),'이응패스 가입 · 무료');
  assert.deepEqual(futureStory(subscribed),futureStory(voteOnIeung(subscribed,'no')));
});

test('both loop corridors serve nearby destinations and dock records are unique',()=>{
  assert.deepEqual(busItinerary('station','hongik'),['station','home','campus','hongik']);
  assert.deepEqual(busItinerary('home','market'),['home','station','town','market']);
  assert(bicycleStations.every(item=>item.osmId&&!item.location_check));
  assert.equal(new Set(bicycleStations.map(item=>item.mapX+':'+item.mapZ)).size,bicycleStations.length);
});

test('fast transit opens after local use and a trip charges the fare and time once',()=>{
  const from=busStops.find(item=>item.id==='campus'), target=transitSite('bus:station');
  const state=start();
  assert.match(ridePlan(state,target,from,'bus').missing,/첫 이용/);
  const bus=boardBus(state,'campus','town');
  assert.equal(transitOf(alightBus(bus,false)).busUsed,undefined);
  const arrived=reload(alightBus(bus));
  assert.equal(ridePlan(arrived,target,from,'bus').missing,'');
  const fast=spendQuickRide(arrived,ridePlan(arrived,target,from,'bus'),'bus');
  assert.equal(fast.brain.money.balance,state.brain.money.balance-2*busFare);
  assert.equal(depthOf(fast).travelTicks,2);
  assert.equal(fast.mobility.hours,8/60);
});

test('bikes return at any dock, tickets renew by day and travel fits the four slots',()=>{
  const [from,to]=bicycleStations;
  const initial=start();
  const borrowed=reload(beginBike(initial,from.id));
  assert.equal(beginBike(borrowed,from.id),borrowed);
  assert.equal(bikeAccess(borrowed),'어울링 1일권 · 사용 중');
  assert.equal(borrowed.brain.money.balance,initial.brain.money.balance);
  assert.equal(transitOf(returnBike(borrowed,from.id)).bikeUsed,false);
  borrowed.mobility.ride.distance=1;
  const returned=reload(returnBike(borrowed,to.id));
  assert.equal(transitOf(returned).bikeUsed,true);
  assert.equal(ridePlan(returned,transitSite('bike:'+to.id),from,'bike').missing,'');
  const walked=spendTravel(returned,'walk');
  let busy=spendTime(spendTime(walked,'a'),'b');
  assert.equal(travelLeft(busy),2);
  assert.equal(spendTime(busy,'c'),busy);
  busy=spendTravel(busy,'bike');
  assert.equal(travelLeft(busy),0);
  assert.equal(spendTravel(busy,'bus'),busy);
  const morning=advanceRoom(busy,'sleep');
  assert.equal(travelLeft(morning),16);
  assert.equal(bikeAccess(morning),'어울링 1일권 필요');
});
