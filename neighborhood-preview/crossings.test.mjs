import assert from 'node:assert/strict';
import test from 'node:test';
import { crossingGates, crossings, crossingsAt, occupiedCrossings, yieldDistance } from './crossings.mjs';
import { centerlines } from './street-markings.mjs';
import { initializeWalker, moveWalkers, personGap, routeMeasure } from './street-motion.mjs';
import { streetAt } from './street-access.mjs';

const campus=crossings.find(item=>item.marked&&Math.hypot(item.center[0]-24.16,item.center[1]+97.84)<.10);

test('the entire painted campus crossing is walkable at the same grade',()=>{
  assert(campus.marked);
  for (let t=.016;t<1;t+=.035) for (const side of [-.90,0,.90]) {
    const x=campus.a[0]+campus.axis[0]*t*campus.length+campus.normal[0]*campus.halfWidth*side;
    const z=campus.a[1]+campus.axis[1]*t*campus.length+campus.normal[1]*campus.halfWidth*side;
    assert(crossingsAt(x,z).includes(campus));
    assert.equal(streetAt(x,z).type,'crossing');
  }
  assert(!occupiedCrossings([{x:campus.center[0],z:campus.center[1],grade:1}]).has(campus.id));
});

test('a car stops before the occupied crossing in both directions and resumes when it clears',()=>{
  const a=campus.center.map((value,i)=>value-campus.normal[i]*5);
  const b=campus.center.map((value,i)=>value+campus.normal[i]*5);
  const gates=crossingGates(routeMeasure([a,b])).filter(gate=>gate.id===campus.id);
  assert.equal(gates.length,1);
  const [gate]=gates;
  const occupied=occupiedCrossings([{x:campus.center[0],z:campus.center[1]}]);
  const forward=yieldDistance(0,8,gates,occupied,1);
  const reverse=yieldDistance(10,2,gates,occupied,1);
  assert(Math.abs(forward+1.32-gate.min)<1e-7);
  assert(Math.abs(reverse-1.32-gate.max)<1e-7);
  assert.equal(yieldDistance(forward,8,gates,occupied,1),forward);
  assert.equal(yieldDistance(forward,8,gates,new Set(),1),8);
  assert.equal(yieldDistance(gate.min,8,gates,occupied,1),8);
});

test('yielding follows the vehicle lane and leaves an adjacent stripe clear',()=>{
  const route=routeMeasure([campus.center.map((v,i)=>v-campus.normal[i]*5+campus.axis[i]*6),
    campus.center.map((v,i)=>v+campus.normal[i]*5+campus.axis[i]*6)]);
  const moveIntoLane=at=>({x:at.x-campus.axis[0]*6,z:at.z-campus.axis[1]*6});
  assert(!crossingGates(route).some(gate=>gate.id===campus.id));
  assert(crossingGates(route,0,moveIntoLane).some(gate=>gate.id===campus.id));
  const close=[{id:1,min:4,max:5},{id:2,min:6,max:7}];
  assert.equal(yieldDistance(0,9,close,new Set([2]),1),4-1-.32);
  let at=0;
  for (let i=0;i<100;i++) at=yieldDistance(at,at+.08,close,new Set([2]),1);
  assert.equal(at,4-1-.32);
});

test('road center lines leave the painted crossing clear',()=>{
  assert(centerlines.length>50);
  assert(centerlines.every(({line,grade})=>line.length>=3&&line.every(p=>crossingsAt(...p,grade).length===0)));
});

test('pedestrians keep their spacing when walking toward each other',()=>{
  const route=routeMeasure([campus.a,campus.b]);
  const walkers=[1,2,3,4].map((_,i)=>{
    const walker={route,speed:.8+i*.12,visible:true};
    return {...walker,track:initializeWalker(walker,i)};
  });
  let movement=0;
  for (let t=0;t<600;t++) {
    moveWalkers(walkers,.046,[]);
    const positions=walkers.map(walker=>walker.track.pose).filter(Boolean);
    assert.equal(positions.length,4);
    for (const [i,a] of positions.entries()) for (const b of positions.slice(i+1)) {
      assert(Math.hypot(a.x-b.x,a.z-b.z)>=personGap-1e-7);
    }
    movement+=walkers.filter(walker=>walker.track.moving).length;
  }
  assert(movement>300);
});
