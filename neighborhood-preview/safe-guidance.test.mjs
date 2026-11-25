import assert from 'node:assert/strict';
import test from 'node:test';
import { crossings } from './crossings.mjs';
import { canGuideScooter, crossingWait, doorApproach, guidanceLeg, manualCrossing, safeGuidanceRoute } from './safe-guidance.mjs';
import { byPlace } from './town.mjs';
import { streetAt } from './street-access.mjs';

const point=({x,z})=>[x,z];
const origin=doorApproach(byPlace.home), campus=doorApproach(byPlace.campus);
const facing=([x,z])=>({x,z});

test('automatic walking goes from the apartment to campus without cutting across a carriageway',()=>{
  const route=safeGuidanceRoute(origin,campus);
  assert(route.length>1);
  assert.deepEqual(point(route.at(-1)),point(campus));
  let from=origin;
  for(const next of route) {
    assert.equal(next.motion,'foot');
    assert(guidanceLeg(point(from),point(next),'foot',streetAt(from.x,from.z).roadGrade));
    from=next;
  }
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
