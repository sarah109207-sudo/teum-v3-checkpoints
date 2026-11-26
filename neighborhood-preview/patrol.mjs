import { chance } from '../simulation/rules.mjs';
import { crossingGates, yieldDistance } from './crossings.mjs';
import { pathBetween, vehiclePoint } from './osm-navigation.mjs';
import { pedestrianRun, rightLane, streetAt } from './street-access.mjs';
import { followRoute, routeMeasure } from './street-motion.mjs';
import { wallBetween } from './terrain.mjs';
import { byPlace, groundHeight } from './town.mjs';
import compiled from './patrol-compiled.mjs';

export const patrolSight=15;
const forward=.64;
const fixedSpecs=[
  {id:'campus-car',kind:'car',speed:4.8,home:[20,-128],stop:[byPlace.campus.doorX,byPlace.campus.doorZ],
    standard:[20,-60],alternate:[31,-73]},
  {id:'station-car',kind:'car',speed:4.1,home:[98,102],stop:[byPlace.stop.doorX,byPlace.stop.doorZ],
    standard:[91,126],alternate:[120,98]},
  {id:'station-foot',kind:'foot',speed:1.18,home:[byPlace.stop.doorX,byPlace.stop.doorZ],
    standard:[92,102],alternate:[99,104]},
];
const quietLane=at=>rightLane(at,.40,1,.34);

function carLeg(a,b,dwell) {
  const from=vehiclePoint(...a),to=vehiclePoint(...b);
  if(!from||!to)throw new Error('Patrol anchor has no road.');
  const route=routeMeasure([from,...pathBetween(from,to,{vehicle:true})].map(p=>[p.x,p.z]));
  if(!route.length)throw new Error('Patrol route is disconnected.');
  return {route,dwell,gates:crossingGates(route,0,quietLane)};
}

function circuit(spec,alternate) {
  if(spec.kind==='car') {
    const order=alternate?[spec.home,spec.stop,spec.alternate,spec.home]
      : [spec.home,spec.stop,spec.standard,spec.stop,spec.home];
    return order.slice(1).map((b,i)=>carLeg(order[i],b,b===spec.stop));
  }
  const line=pedestrianRun(spec.home,alternate?spec.alternate:spec.standard);
  const out=routeMeasure(line),back=routeMeasure([...line].reverse());
  if(!out.length||!back.length)throw new Error('Patrol officer has no sidewalk.');
  return [{route:out,dwell:false},{route:back,dwell:true}];
}

export function buildPatrolPrograms() {
  return fixedSpecs.map(spec=>({...spec,circuits:[circuit(spec,false),circuit(spec,true)]}));
}
let programs=compiled;
const random=(patrol,tag)=>chance(patrol.seed,`police/${patrol.spec.id}/${tag}`);
const legs=patrol=>patrol.spec.circuits[patrol.cycle>0&&random(patrol,'route/'+patrol.cycle)<.28?1:0];
const leg=patrol=>legs(patrol)[patrol.index];
function dwellTime(patrol,entry=leg(patrol),index=patrol.index) {
  return entry.dwell ? 1.3+random(patrol,`stop/${patrol.cycle}/${index}`)*4.4 : 0;
}

function pose(patrol,progress=patrol.time) {
  const route=leg(patrol).route;
  const traveling=progress<route.length/patrol.spec.speed;
  const at=followRoute(route,progress*patrol.spec.speed);
  const spot=patrol.spec.kind==='car'?quietLane(at)??at:at;
  return {id:patrol.spec.id,kind:patrol.spec.kind,x:spot.x,z:spot.z,y:groundHeight(spot.x,spot.z),
    dx:at.dx,dz:at.dz,grade:streetAt(spot.x,spot.z).roadGrade,moving:traveling};
}

export function createPatrols(seed,saved={}) {
  programs??=buildPatrolPrograms();
  return programs.map(spec=>{
    const savedClock=saved?.[spec.id];
    const patrol={spec,seed,cycle:0,index:0,time:0};
    if(savedClock&&Number.isInteger(savedClock.cycle)&&savedClock.cycle>=0) {
      patrol.cycle=savedClock.cycle;
      if(Number.isInteger(savedClock.index)&&legs(patrol)[savedClock.index])patrol.index=savedClock.index;
      if(Number.isFinite(savedClock.time))patrol.time=Math.max(0,Math.min(savedClock.time,leg(patrol).route.length/spec.speed+dwellTime(patrol)));
    } else {
      const durations=legs(patrol).map((entry,index)=>entry.route.length/spec.speed+dwellTime(patrol,entry,index));
      let phase=random(patrol,'start')*durations.reduce((total,value)=>total+value,0);
      while(phase>durations[patrol.index])phase-=durations[patrol.index++];
      patrol.time=phase;
    }
    patrol.pose=pose(patrol);
    return patrol;
  });
}

export function patrolSnapshot(patrols) {
  return Object.fromEntries(patrols.map(({spec,cycle,index,time})=>[spec.id,{cycle,index,time}]));
}

export function advancePatrols(patrols,delta,occupied,pedestrians=[]) {
  for(const patrol of patrols) {
    const entry=leg(patrol),travel=entry.route.length/patrol.spec.speed, end=travel+dwellTime(patrol);
    let desired=patrol.time+delta;
    if(patrol.time<travel&&patrol.spec.kind==='car'&&occupied?.size) {
      const speed=patrol.spec.speed;
      const safe=yieldDistance(patrol.time*speed,Math.min(travel,desired)*speed,entry.gates,occupied,.80);
      if(safe<Math.min(travel,desired)*speed-.0001)desired=safe/speed;
    }
    if(desired>=end) {
      patrol.time=0;
      if(++patrol.index===legs(patrol).length){patrol.index=0;patrol.cycle++;}
    } else if(patrol.spec.kind==='foot'&&patrol.time<travel&&pedestrians.length) {
      const next=pose(patrol,desired);
      const crowded=pedestrians.some(person=>Math.hypot(person.x-next.x,person.z-next.z)<.68);
      if(!crowded)patrol.time=desired;
    } else patrol.time=desired;
    patrol.pose=pose(patrol);
  }
}

export function patrolCanSee(officer,target) {
  if(officer.grade!==target.grade||Math.abs(officer.y-target.y)>2.6)return false;
  const dx=target.x-officer.x,dz=target.z-officer.z, range=Math.hypot(dx,dz);
  if(range>patrolSight||dx*officer.dx+dz*officer.dz<range*forward)return false;
  return !wallBetween([officer.x,officer.z],[target.x,target.z]);
}

export function observingPatrol(patrols,target) {
  const visible=patrols.map(patrol=>patrol.pose).filter(officer=>patrolCanSee(officer,target));
  return visible.sort((a,b)=>Math.hypot(a.x-target.x,a.z-target.z)-Math.hypot(b.x-target.x,b.z-target.z))[0];
}
