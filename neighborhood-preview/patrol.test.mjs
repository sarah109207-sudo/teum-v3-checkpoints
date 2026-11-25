import assert from 'node:assert/strict';
import test from 'node:test';
import { startChapter } from './chapter.mjs';
import { encounterPatrol, hireScooter } from './mobility.mjs';
import { advancePatrols, createPatrols, patrolCanSee, patrolSnapshot } from './patrol.mjs';
import { trafficContact } from './street-motion.mjs';
import { scooterSurface, streetAt } from './street-access.mjs';
import { groundHeight, walkSpeed } from './town.mjs';

const office={id:'test',kind:'car',x:4,z:-96,y:.083,grade:0,dx:1,dz:0};
const lookAt=(x,z)=>({x,z,y:groundHeight(x,z),grade:streetAt(x,z).roadGrade});

test('a blue-light car starts no stop behind, beyond 15m, on another grade, or through a wall',()=>{
  assert(patrolCanSee(office, lookAt(18.9,-96)));
  assert(!patrolCanSee(office, lookAt(19.1,-96)));
  assert(!patrolCanSee(office, lookAt(3,-96)));
  assert(!patrolCanSee(office, lookAt(4,-82)));
  assert(!patrolCanSee(office, {...lookAt(7,-96),grade:1}));
  const acrossHouse={...office,x:-31.86,z:-57.3,dx:0,dz:1};
  assert(!patrolCanSee(acrossHouse,lookAt(-31.86,-51.7)));
});

test('the two cars and the walking officer preserve their scheduled positions on save',()=>{
  const patrols=createPatrols(12);
  assert.deepEqual(patrols.map(p=>p.pose.kind),['car','car','foot']);
  for(let i=0;i<180;i++)advancePatrols(patrols,.10,new Set());
  assert.deepEqual(createPatrols(12,patrolSnapshot(patrols)).map(p=>p.pose),patrols.map(p=>p.pose));
  assert.notDeepEqual(createPatrols(13).map(p=>p.pose),createPatrols(12).map(p=>p.pose));
  const waits=new Map();
  for(let i=0;i<5600;i++) {
    advancePatrols(patrols,.10,new Set());
    const gate=patrols[0];
    if(!gate.pose.moving&&Math.hypot(gate.pose.x-21.0187,gate.pose.z+93.1081)<1.6) {
      const key=`${gate.cycle}/${gate.index}`;
      waits.set(key,(waits.get(key)??0)+1);
    }
  }
  assert(new Set(waits.values()).size>1);
});

test('the same helmetless campus path has both stopped rides and rides with no sighting',()=>{
  const counts=[];
  for(const seed of [1,2,3,4,5]){
    const patrols=createPatrols(seed);
    let state=hireScooter(startChapter({seed,date:'2026-11-25',profile:{license:'원동기'}}),false);
    let before=[27,-91];
    for(let traveled=0;traveled<21;traveled+=walkSpeed*.025) {
      const target=lookAt(27,-91-traveled);
      const to=[target.x,target.z];
      state=encounterPatrol(state,patrols,target,scooterSurface(before,to));
      if(state.mobility.notice)break;
      before=to;advancePatrols(patrols,.025,new Set());
    }
    counts.push(Number(Boolean(state.mobility.notice)));
  }
  assert.deepEqual([...new Set(counts)].sort(),[0,1]);
});

test('an actual swept vehicle collision separates a lane impact from a near miss',()=>{
  const car={x:0,z:2,dx:0,dz:1}, previous={x:0,z:0};
  assert(trafficContact({from:{x:-3,z:1},x:3,z:1},previous,car,.34,.8));
  assert(!trafficContact({from:{x:-3,z:1},x:-.60,z:1},previous,car,.34,.8));
});
