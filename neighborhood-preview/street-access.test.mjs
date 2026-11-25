import assert from 'node:assert/strict';
import test from 'node:test';
import { osm } from './osm-navigation.mjs';
import { busRoute, busStops, scooterRacks } from './mobility.mjs';
import { checkScooterStep, pedestrianRun, rightLane, safePedestrianRun, scooterLaunch, scooterRoute, streetAt, walkingRoute } from './street-access.mjs';

const walkway={x:18.5,z:-90.75}, lane={x:19.25,z:-90.75};
const street=p=>streetAt(p.x,p.z);

test('campus keeps sidewalks separate from the adjacent lane and bicycle path',()=>{
  assert.equal(street(walkway).type,'sidewalk');
  assert.equal(street(walkway).pedestrian,true);
  assert.equal(street(walkway).ride,false);
  assert.equal(street(lane).carriageway,true);
  assert.equal(street(lane).pedestrian,false);
  const cycle=streetAt(58.41,-21.24);
  assert.equal(cycle.type,'cycle');
  assert.equal(cycle.ride,true);
});

test('mapped crossing ways allow walking and only markings make zebra stripes',()=>{
  const crossing=types=>osm.roads.find(([, ,grade,line,use])=>grade===0&&use.surface==='crossing'&&use.walk&&types(use)
    &&line.some(p=>streetAt(...p).type==='crossing'));
  const marked=crossing(use=>use.marked);
  const plain=crossing(use=>!use.marked);
  assert(marked&&plain);
  assert(marked[3].some(p=>streetAt(...p).pedestrian));
  assert.equal(osm.crosswalks.some(line=>JSON.stringify(line)===JSON.stringify(plain[3])),false);
});

test('a swept scooter move stops at the edge even when the input crosses the whole sidewalk',()=>{
  const stop=checkScooterStep(lane,walkway);
  assert.equal(stop.blocked,'sidewalk');
  assert(street(stop.position).ride);
  assert(stop.position.x>walkway.x);
  const fast=checkScooterStep(lane,{x:17.4,z:lane.z});
  assert.equal(fast.blocked,'sidewalk');
  assert(street(fast.position).ride);
  assert.equal(checkScooterStep(lane,{x:19.8,z:lane.z}).blocked,null);
});

test('racks still have a legal launch and campus has a walking-only resident loop',()=>{
  for (const rack of scooterRacks) {
    const start=scooterLaunch(rack.x,rack.z);
    assert(start&&street(start).ride);
    assert(walkingRoute(rack,start).length);
  }
  const campus=scooterRacks.find(rack=>rack.id==='campus'), station=scooterRacks.find(rack=>rack.id==='station');
  const run=pedestrianRun([campus.x,campus.z],[campus.x-3,campus.z-4]);
  assert(safePedestrianRun(run));
  assert(scooterRoute(scooterLaunch(campus.x,campus.z),station).length);
});

test('bus routes retain a motor lane at every transition near parallel paths',()=>{
  for (const from of busStops) for (const to of busStops) {
    const route=busRoute(from.id,to.id);
    for (let i=1;i<route.length;i++) {
      const a=route[i-1],b=route[i],dx=b.x-a.x,dz=b.z-a.z,span=Math.hypot(dx,dz);
      if (span<.01) continue;
      for (let d=0;d<span;d+=.20) {
        const p={x:a.x+dx*d/span,z:a.z+dz*d/span,dx:dx/span,dz:dz/span};
        const lane=rightLane(p,.44,1,.57);
        assert(lane&&street(lane).carriageway,from.id+' → '+to.id);
      }
    }
  }
});
