import assert from 'node:assert/strict';
import test from 'node:test';
import { crossings } from './crossings.mjs';
import { canGuideScooter, crossingWait, doorApproach, guidanceLeg, manualCrossing, safeGuidancePlan, safeGuidanceRoute } from './safe-guidance.mjs';
import { byPlace } from './town.mjs';
import { streetAt } from './street-access.mjs';
import { terrainObstacle } from './terrain.mjs';
import { walkLine } from './walking-grid-map.mjs';

const point=({x,z})=>[x,z];
const origin=doorApproach(byPlace.home), campus=doorApproach(byPlace.campus);
const office=doorApproach(byPlace.office);
const facing=([x,z])=>({x,z});

test('automatic walking goes from the apartment to campus without cutting across a carriageway',()=>{
  const route=safeGuidanceRoute(origin,campus);
  assert(route.length>1);
  assert.deepEqual(point(route.at(-1)),point(campus));
  let from=origin;
  for(const next of route) {
    assert.equal(next.motion,'foot');
    assert(Number.isFinite(walkLine(point(from),point(next),{crossing:next.crossing})));
    from=next;
  }
});

test('walking from the grass beside the tracks joins the network without teleporting',()=>{
  const grass={x:82.41,z:167.6};
  assert.equal(streetAt(grass.x,grass.z).type,'outside');
  const {complete,path}=safeGuidancePlan(grass,office);
  assert(complete);
  assert(path[0].joining);
  assert(path.some(step=>!step.joining));
  let last=grass;
  for(const step of path) {
    if(!step.joining)break;
    assert(Math.hypot(step.x-last.x,step.z-last.z)<=1.21);
    assert(guidanceLeg(point(last),point(step),'foot'));
    last=step;
  }
  assert.deepEqual(point(path.at(-1)),point(office));
  assert.deepEqual(point(safeGuidanceRoute(campus,office).at(-1)),point(office));
});

test('a blocked destination still offers a walk to a reachable point',()=>{
  const from=doorApproach(byPlace.office),wall={x:byPlace.office.x,z:byPlace.office.z};
  assert.equal(terrainObstacle(wall.x,wall.z),'wall');
  const {complete,path}=safeGuidancePlan(from,wall);
  assert(!complete);
  assert(path.length>1);
  const last=path.at(-1);
  assert(Math.hypot(last.x-wall.x,last.z-wall.z)<Math.hypot(from.x-wall.x,from.z-wall.z));
});

test('both automatic ride modes push where the route uses a crosswalk',()=>{
  for(const mode of ['scooter','bike']) {
    const route=safeGuidanceRoute(origin,campus,mode);
    assert(route.some(step=>step.motion==='ride'));
    assert(route.some(step=>step.crossing!==null));
    assert(route.filter(step=>step.crossing!==null).every(step=>step.motion==='foot'));
  }
});

test('only an appropriate license plus a worn helmet enables scooter guidance',()=>{
  for(const license of ['원동기','2종 보통','1종 보통']) {
    assert(canGuideScooter({type:'scooter',helmet:true},license));
    assert(!canGuideScooter({type:'scooter',helmet:false},license));
  }
  assert(!canGuideScooter({type:'scooter',helmet:true},'없음'));
  assert(!canGuideScooter({type:'scooter',helmet:true},'모름'));
});

test('a manual crossing offer faces from one edge to the other and waits for the pedestrian phase',()=>{
  const candidates=crossings.filter(c=>c.signal>=0).map(c=>({
    crossing:c,start:facing(c.a.map((v,i)=>v-c.axis[i]*.14)),
  }));
  const manual=candidates.find(({crossing,start})=>manualCrossing(start,crossing.axis).some(step=>step.crossing===crossing.id));
  assert(manual);
  const {crossing,start}=manual;
  const path=manualCrossing(start,crossing.axis);
  assert(path.every(next=>next.motion==='foot'&&next.crossing===crossing.id));
  assert(!manualCrossing(start,crossing.axis.map(v=>-v)).some(step=>step.crossing===crossing.id));
  assert(!guidanceLeg(crossing.a,crossing.b,'ride',crossing.grade));
  const red=7-crossing.signal*.51+1, green=7-crossing.signal*.51+3.5;
  assert(crossingWait(crossing.id,red,red-1));
  assert(crossingWait(crossing.id,green,green-.1));
  assert(!crossingWait(crossing.id,green,green-1));
});
