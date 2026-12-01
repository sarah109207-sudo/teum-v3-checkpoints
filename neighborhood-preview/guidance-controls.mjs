import { crossings, crossingsAt } from './crossings.mjs';
import { distance, onSegment, osm } from './osm-navigation.mjs';
import { sidewalkPoint, streetAt } from './street-access.mjs';
import { obstructionBetween, terrainObstacle } from './terrain.mjs';

const point=({x,z})=>[x,z];
const offset=(origin,axis,t)=>[origin[0]+axis[0]*t,origin[1]+axis[1]*t];
const coordinates=([x,z],extra)=>({x,z,...extra});

export function doorApproach(door) {
  const at=door.approach??{x:door.doorX,z:door.doorZ};
  if(!streetAt(at.x,at.z).carriageway)return at;
  const near=sidewalkPoint(...door.visualDoor,3.5,true)??sidewalkPoint(at.x,at.z,2.1,true);
  return near&&distance(point(at),point(near))<3.25&&!obstructionBetween(point(at),point(near))?near:at;
}

const deviationLimit=10*osm.scale;
export function offGuidedRoute(position,anchor,path) {
  if(!path.length)return false;
  const at=point(position);
  let previous=point(anchor);
  if(distance(at,previous)<deviationLimit)return false;
  for(const stop of path) {
    const next=point(stop);
    if(distance(at,onSegment(at,previous,next).point)<deviationLimit)return false;
    previous=next;
  }
  return true;
}

export function guidanceLeg(a,b,mode,grade=0) {
  const length=distance(a,b),steps=Math.max(1,Math.ceil(length/.16));
  let crossing=null;
  for(let i=0;i<=steps;i++) {
    const p=a.map((v,j)=>v+(b[j]-v)*i/steps),surface=streetAt(...p);
    if(surface.type==='crossing') {
      if(mode==='ride')return null;
      const here=crossingsAt(...p,grade,.10).find(item=>!item.simulated);
      if(here)crossing??=here.id;
    }
    if(mode==='ride'&&!surface.ride)return null;
    if(mode==='foot'&&surface.carriageway&&surface.mappedCrossing===null)return null;
  }
  if(obstructionBetween(a,b))return null;
  return {motion:mode,crossing,length};
}

// Manual dismount and guided walking use the same crossing strip.
export function manualCrossing(start,heading) {
  const a=point(start),grade=streetAt(...a).roadGrade;
  const options=[];
  for(const crossing of crossingsAt(...a,grade,1.35))for(const reverse of [false,true]) {
    const from=reverse?crossing.b:crossing.a,to=reverse?crossing.a:crossing.b;
    const axis=crossing.axis.map(v=>v*(reverse?-1:1));
    if(distance(a,from)>1.55||axis[0]*heading[0]+axis[1]*heading[1]<.20)continue;
    const outside=[.32,.60,.88,1.2].map(d=>offset(to,axis,d)).find(p=>{
      const at=streetAt(...p);return !at.carriageway&&at.type!=='crossing'&&!terrainObstacle(...p);
    });
    if(!outside||obstructionBetween(a,from)||!guidanceLeg(from,outside,'foot',grade))continue;
    if(!guidanceLeg(a,from,'foot',grade))continue;
    options.push({distance:distance(a,from),path:[coordinates(from,{motion:'foot',crossing:crossing.id}),
      coordinates(outside,{motion:'foot',crossing:crossing.id})]});
  }
  return options.sort((a,b)=>a.distance-b.distance)[0]?.path??[];
}

const crossingById=new Map(crossings.map(item=>[item.id,item]));
export function crossingWait(id,now,arrived) {
  const crossing=crossingById.get(id);
  if(!crossing)return false;
  if(crossing.signal<0)return now-arrived<.48;
  // Leave time to clear the crossing before the compressed signal changes.
  const step=(now+crossing.signal*.51)%7;
  return now-arrived<.48||step<3||step>5.9;
}

export function canGuideScooter(ride,license) {
  return ride?.type==='scooter'&&ride.helmet&&['원동기','2종 보통','1종 보통'].includes(license);
}
