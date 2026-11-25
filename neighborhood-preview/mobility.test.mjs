import assert from 'node:assert/strict';
import test from 'node:test';
import { cards, cardVerdict, readSave, startChapter, writeSave } from './chapter.mjs';
import source from './teum-card-pm.json' with {type:'json'};
import { acceptHelmetTask, acknowledgePatrol, alightBus, boardBus, busFare, busRoute, busStops, collectHelmet,
  encounterPatrol, hireScooter, leaveScooter, safeRideExp, setLicense } from './mobility.mjs';

const start=(license,seed=1)=>startChapter({date:'2026-11-25',seed,profile:{license}});
const reload=state=>readSave(writeSave(state));

test('old saves default to unknown, every licence verdict is local, and only the live card is visible',()=>{
  const old=JSON.parse(writeSave(start('원동기')));
  delete old.personal.license;
  delete old.mobility;
  const state=readSave(JSON.stringify(old));
  assert.equal(state.personal.license,'모름');
  assert.equal(cardVerdict(state,'pm').outcome,'확인 필요');
  assert.equal(hireScooter(state,false),state);
  for (const license of ['원동기','2종 보통','1종 보통']) assert.equal(cardVerdict(start(license),'pm').outcome,'맞음');
  assert.equal(cardVerdict(start('없음'),'pm').outcome,'지금은 아님');
  assert.deepEqual(cards.pm,source.pm);
  assert(!Object.hasOwn(cards,'pm_law_vote'));
  assert(reload(setLicense(state,'모름')).mobility.licenseAsked);
});

test('helmet task and safe experience each award once, and safe riders are always passed',()=>{
  let state=start('원동기');
  assert.equal(hireScooter(state,true),state);
  assert.equal(collectHelmet(state),state);
  state=reload(collectHelmet(acceptHelmetTask(state)));
  assert.equal(collectHelmet(state),state);
  const initial=state;
  state=hireScooter(state,true);
  assert.equal(encounterPatrol(state,'campus'),state);
  state.mobility.ride.distance=12;
  state=reload(leaveScooter(state));
  assert.equal(state.exp,initial.exp+safeRideExp);
  state=hireScooter(state,true);
  state.mobility.ride.distance=12;
  assert.equal(leaveScooter(state).exp,initial.exp+safeRideExp);
});

test('violations charge the data amounts once, including after a reload',()=>{
  for (const [license,helmet,expected] of [
    ['2종 보통',false,source.단속_범칙금.안전모_미착용],
    ['없음',true,source.단속_범칙금.무면허],
    ['없음',false,source.단속_범칙금.무면허+source.단속_범칙금.안전모_미착용],
  ]) {
    const state=collectHelmet(acceptHelmetTask(start(license)));
    const stopped=reload(encounterPatrol(hireScooter(state,helmet),'home'));
    assert.equal(stopped.mobility.notice.total,expected);
    assert.equal(stopped.brain.money.balance,state.brain.money.balance-expected);
    assert.equal(encounterPatrol(stopped,'home'),stopped);
    assert.equal(hireScooter(stopped,false),stopped);
    assert.equal(acknowledgePatrol(stopped).mobility.notice,null);
  }
  const passed=encounterPatrol(hireScooter(start('없음',2),false),'home');
  assert.equal(passed.mobility.notice,null);
  assert.equal(encounterPatrol(passed,'home'),passed);
});

test('each stop pair connects and bus fare is charged at boarding only',()=>{
  for (const from of busStops) for (const to of busStops) {
    if (from===to) assert.deepEqual(busRoute(from.id,to.id),[]);
    else assert(busRoute(from.id,to.id).length>2);
  }
  const state=start('없음');
  const trip=reload(boardBus(state,'campus','station'));
  assert.equal(boardBus(trip,'campus','town'),trip);
  assert.equal(trip.brain.money.balance,state.brain.money.balance-busFare);
  assert.equal(reload(alightBus(trip)).brain.money.balance,trip.brain.money.balance);
  const poor={...state,brain:{...state.brain,money:{...state.brain.money,balance:busFare-1}}};
  assert.equal(boardBus(poor,'campus','station'),poor);
});
