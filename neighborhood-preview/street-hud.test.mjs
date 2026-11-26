import assert from 'node:assert/strict';
import test from 'node:test';
import { thoughtTiming } from './inner-thought.mjs';
import { characterGap,personalStep,separateSpawn } from './personal-space.mjs';

test('a thought opens for four seconds and only once per ten-second idle period',()=>{
  const timer=thoughtTiming();
  timer.goal('quest');
  assert(timer.tick(0));
  assert(timer.tick(3999));
  assert(!timer.tick(4000));
  assert(!timer.tick(9999));
  assert(timer.tick(10000));
  assert(!timer.tick(14000));
  assert(!timer.tick(22000));
  assert(!timer.tick(22100,{moving:true}));
  assert(!timer.tick(22200));
  assert(!timer.tick(32199));
  assert(timer.tick(32200));
});

test('movement closes a thought and a completed event waits for the overlay to close',()=>{
  const timer=thoughtTiming();
  timer.goal('quest');
  assert(timer.tick(0));
  assert(!timer.tick(200,{moving:true}));
  timer.open(201,true);
  assert(timer.tick(220,{moving:true}));
  assert(!timer.tick(600,{obscured:true}));
  timer.event();
  assert(!timer.tick(1800,{obscured:true}));
  assert(timer.tick(2000));
  timer.goal('another quest');
  assert(timer.tick(6100));
});

test('a pedestrian slides past an NPC and a spawned overlap can be separated',()=>{
  const other={x:0,z:0};
  const position={x:-.62,z:0};
  const step=(dx,dz)=>({x:position.x+dx,z:position.z+dz});
  const next=personalStep(position,step(.12,0),[other],step);
  assert(Math.hypot(next.x,next.z)>=characterGap);
  assert.notEqual(next.z,0);
  const spawn=separateSpawn(other,[other],(x,z)=>({x,z}));
  assert(Math.hypot(spawn.x,spawn.z)>=characterGap);
  const wall=(x,z)=>z<0?position:step(x,z);
  assert(personalStep(position,step(.12,0),[other],wall).z>=0);
});
