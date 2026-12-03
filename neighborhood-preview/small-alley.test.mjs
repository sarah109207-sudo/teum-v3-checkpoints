import assert from 'node:assert/strict';
import test from 'node:test';
import { alleyBounds,alleyDistance,alleyDoorMs,alleyLockReason,alleyManual,alleyPlaces,alleyRoute,alleyStart,alleyWalk,
  healthAlleyTarget,housingAlleyTarget } from './small-alley.mjs';

test('two bounded alley layouts include only the chapter landmarks',()=>{
  assert.deepEqual(alleyPlaces.housing.map(site=>site.id),['villa','office','center','cafe','gate']);
  assert.equal(alleyPlaces.health.length,4);
  for(const id of Object.values(housingAlleyTarget))assert.equal(alleyLockReason('housing',1,id),null);
  for(const id of Object.values(healthAlleyTarget))assert.equal(alleyLockReason('health',1,id),null);
  assert.match(alleyLockReason('housing',1,'cafe'),/4월/);
  assert.equal(alleyLockReason('housing',2,'cafe'),null);
  assert.equal(alleyLockReason('housing',3,'villa'),null);
  assert(alleyLockReason('housing',1,'gate'));
  assert(alleyLockReason('health',1,'cafe'));
});

test('every housing start and every pair of doors are linked by the pedestrian strip',()=>{
  for(const [episode,places] of Object.entries(alleyPlaces)) {
    const origins=episode==='housing'?['rent','dorm','commute']:[undefined];
    const starts=[...origins.map(origin=>alleyStart(episode,1,origin).door),...places.map(site=>site.door)];
    for(const initial of starts)for(const site of places) {
      let position=initial,remaining=alleyRoute(position,site.door);
      for(let frame=0;remaining.length&&frame<200;frame++) {
        ({position,remaining}=alleyWalk(position,remaining,.1));
        assert.equal(alleyManual(position,0,0,places).limited,false,episode+'/'+site.id);
      }
      assert(alleyDistance(position,site.door)<.036,episode+'/'+site.id);
    }
  }
});

test('changing destinations uses the current location and a door can be revisited at the same point',()=>{
  const [villa,office,center]=alleyPlaces.housing;
  const start=alleyStart('housing',1,'rent').door;
  const underway=alleyWalk(start,alleyRoute(start,office.door),3);
  assert(underway.remaining.length>0);
  const diverted=alleyWalk(underway.position,alleyRoute(underway.position,villa.door),50);
  assert.deepEqual(diverted.position,villa.door);
  assert.deepEqual(alleyRoute(villa.door,villa.door),[]);
  const onward=alleyWalk(diverted.position,alleyRoute(diverted.position,center.door),50);
  assert.deepEqual(onward.position,center.door);
  assert(alleyDoorMs>=500&&alleyDoorMs<=1000);
});

test('manual walking stops at the road ends and the buildings, and allows a door step',()=>{
  for(const places of Object.values(alleyPlaces)) {
    const {first,last}=alleyBounds(places);
    assert.deepEqual(alleyManual([0,last-.01],0,.1,places),{position:[0,last],limited:true});
    assert.deepEqual(alleyManual([0,first+.01],0,-.1,places),{position:[0,first],limited:true});
    assert.equal(alleyManual([1.89,0],.01,0,places).limited,false);
    assert.equal(alleyManual([-1.9,last],-.2,0,places).limited,false);
    assert.equal(alleyManual([1.9,last],.2,0,places).limited,true);
    assert.equal(alleyManual(places[0].door,-.1,0,places).limited,false);
    assert.equal(alleyManual(places[0].door,-.3,0,places).limited,true);
  }
});

test('each chapter and housing origin uses a real entrance and neither episode has a road tail',()=>{
  for(const [chapter,origin,id] of [[1,'rent','villa'],[1,'dorm','gate'],[1,'commute','villa'],[2,'dorm','villa'],[3,'commute','villa']])
    assert.equal(alleyStart('housing',chapter,origin).id,id);
  assert.equal(alleyStart('health',1).id,'room');
  for(const places of Object.values(alleyPlaces)) {
    const {first,last}=alleyBounds(places);
    assert(last-Math.max(...places.map(site=>site.door[1]))<.65);
    assert(Math.min(...places.map(site=>site.door[1]))-first<.65);
  }
});
