import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSave, startChapter, writeSave } from './chapter.mjs';
import { advanceRoom, depthOf, spendTime } from './depth-state.mjs';
import { alightBus, boardBus, hireScooter, nearestRentalSite, parkRental, resumeRental, returnRental, scooterRacks, scooterTravelPace } from './mobility.mjs';
import { futureStory } from './story-state.mjs';
import { bicycleStations, busFare, busItinerary, busStops, transitSite } from './transit-map.mjs';
import { beginBike, bikeAccess, guidanceDistance, ieungEnded, longGuidanceDistance, markSubscription, returnBike, ridePlan, setLongTripPrompt, spendQuickRide,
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

test('long guided walks use waypoints for the threshold and preserve the prompt preference',()=>{
  const from={x:0,z:0},target={x:240,z:0};
  const plan={complete:true,path:[{x:0,z:30},{x:240,z:30},target]};
  assert.equal(guidanceDistance(from,target,plan),longGuidanceDistance);
  assert(guidanceDistance(from,target,{...plan,complete:false})<longGuidanceDistance);
  const dismissed=reload(setLongTripPrompt(start(),false));
  assert.equal(transitOf(dismissed).skipLongTripPrompt,true);
  assert.equal(transitOf(reload(setLongTripPrompt(dismissed,true))).skipLongTripPrompt,false);
});

test('the long-route bus option can be a first ride but requires fare, time and a connecting stop',()=>{
  const state=start();
  const from=busStops.find(item=>item.id==='home'),target=transitSite('bus:town');
  const direct=ridePlan(state,target,from,'bus',{direct:true});
  assert.equal(direct.missing,'');
  const arrived=reload(spendQuickRide(state,direct,'bus'));
  assert.equal(arrived.brain.money.balance,state.brain.money.balance-busFare);
  assert.equal(depthOf(arrived).travelTicks,1);
  assert.equal(arrived.mobility.ride,null);
  assert.match(ridePlan(arrived,target,from,'bus').missing,/첫 이용/);
  const noCash={...state,brain:{...state.brain,money:{...state.brain.money,balance:busFare-1}}};
  const noTime={...state,depth:{...depthOf(state),time:4}};
  assert.match(ridePlan(noCash,target,from,'bus',{direct:true}).missing,/교통비/);
  assert.match(ridePlan(noTime,target,from,'bus',{direct:true}).missing,/남은 시간/);
  assert.match(ridePlan(state,transitSite('bus:home'),from,'bus',{direct:true}).missing,/같아요/);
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

test('a parked bike keeps its rental and position across a save and returns only inside a dock radius',()=>{
  const [from,to]=bicycleStations;
  const initial=start(),borrowed=beginBike(initial,from.id);
  const outside={x:from.x+20,z:from.z+15};
  assert(!nearestRentalSite('bike',outside).near);
  assert.equal(parkRental(borrowed,from,0),borrowed);
  assert.equal(returnRental(borrowed,to.id,outside),borrowed);
  borrowed.mobility.ride.distance=8;
  const stopped=reload(parkRental(borrowed,outside,.62));
  assert.equal(stopped.mobility.ride,null);
  assert.equal(stopped.mobility.parked.bike.yaw,.62);
  assert.equal(beginBike(stopped,to.id),stopped);
  assert.equal(resumeRental(stopped,'bike',from),stopped);
  const resumed=resumeRental(stopped,'bike',outside);
  assert.equal(resumed.mobility.ride.distance,8);
  assert.equal(travelLeft(resumed),travelLeft(borrowed));
  const returned=returnRental(resumed,to.id,to);
  assert.equal(returned.mobility.ride,null);
  assert.deepEqual(returned.mobility.parked,{});
  assert(transitOf(returned).bikeUsed);
});

test('a scooter returns immediately at an undocked position, without fees or duplicate safe ride rewards',()=>{
  const rack=scooterRacks[0], away={x:rack.x+14,z:rack.z+14};
  assert(!nearestRentalSite('scooter',away).near);
  const initial=startChapter({seed:19,date:'2026-11-26',profile:{license:'2종 보통'}});
  const equipped={...initial,mobility:{...initial.mobility,helmet:true}};
  const rented=hireScooter(equipped,true);
  rented.mobility.ride.distance=15;
  assert.equal(parkRental(rented,away,1),rented);
  const returned=returnRental(rented,undefined,away);
  assert.equal(returned.brain.money.balance,rented.brain.money.balance);
  assert.equal(returned.mobility.ride,null);
  assert.deepEqual(returned.mobility.parked,{});
  assert(returned.exp>equipped.exp);
  const restored=reload(returned);
  assert.equal(returnRental(restored),restored);
  assert(hireScooter(restored,true).mobility.ride);
});

test('a scooter parked under an older save can still be resumed and returned',()=>{
  const initial=startChapter({seed:19,date:'2026-11-26',profile:{license:'2종 보통'}});
  const rented=hireScooter(initial,false);
  const point={x:10,z:30};
  const oldSave={...rented,mobility:{...rented.mobility,ride:null,parked:{scooter:{...point,yaw:1,ride:rented.mobility.ride}}}};
  const restored=reload(oldSave);
  assert.equal(hireScooter(restored,false),restored);
  const resumed=resumeRental(restored,'scooter',point);
  assert.equal(resumed.mobility.ride.helmet,false);
  assert.deepEqual(returnRental(resumed).mobility.parked,{});
});

test('scooter pace caps at 20 km/h even with route acceleration and slows on soft ground',()=>{
  assert.equal(scooterTravelPace(1,false),20);
  assert.equal(scooterTravelPace(1.5,false),20);
  assert.equal(scooterTravelPace(2,false),20);
  assert.equal(scooterTravelPace(1,true),10);
  assert.equal(scooterTravelPace(2,true),10);
});
