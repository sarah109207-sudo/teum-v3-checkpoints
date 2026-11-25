import { distance, onSegment } from './osm-navigation.mjs';
import { streetAt } from './street-access.mjs';

export function routeMeasure(points) {
  const segments=[];
  let length=0;
  for(let i=1;i<points.length;i++) {
    const from=points[i-1],to=points[i],span=distance(from,to);
    if(span<.02)continue;
    segments.push({from,to,start:length,span});
    length+=span;
  }
  return {segments,length};
}

export function followRoute(route,travel) {
  const t=Math.max(0,Math.min(route.length,travel));
  const {from,to,start,span}=route.segments.find(s=>t<s.start+s.span)||route.segments.at(-1);
  const q=(t-start)/span, dx=(to[0]-from[0])/span,dz=(to[1]-from[1])/span;
  return {x:from[0]+(to[0]-from[0])*q,z:from[1]+(to[1]-from[1])*q,dx,dz};
}

// Relative movement through the vehicle's footprint detects contact between frames.
export function trafficContact(rider,previous,current,halfWidth,halfLength) {
  let enter=0,exit=1;
  for(const [dx,dz,radius] of [[current.dx,current.dz,halfLength+.17],[current.dz,-current.dx,halfWidth+.16]]){
    const a=(rider.from.x-previous.x)*dx+(rider.from.z-previous.z)*dz;
    const b=(rider.x-current.x)*dx+(rider.z-current.z)*dz, step=b-a;
    if(Math.abs(step)<1e-8) {
      if(Math.abs(a)>radius)return false;
      continue;
    }
    const low=(-radius-a)/step,high=(radius-a)/step;
    enter=Math.max(enter,Math.min(low,high));exit=Math.min(exit,Math.max(low,high));
    if(enter>exit)return false;
  }
  return true;
}

export const personGap=.70;
const point=({x,z})=>[x,z];
const allowed=(x,z)=>streetAt(x,z).pedestrian;

function farEnough(from,to,others) {
  const a=point(from),b=point(to);
  return others.every(item=>distance(point(item),onSegment(point(item),a,b).point)>=personGap);
}

function stepOnSidewalk(from,to) {
  return allowed(to.x,to.z)&&allowed((from.x+to.x)*.5,(from.z+to.z)*.5);
}

function poseAt(route,at,side,direction) {
  const {x,z,dx,dz}=followRoute(route,at);
  return {x:x-dz*side,z:z+dx*side,dx:dx*direction,dz:dz*direction};
}

export function initializeWalker(walker,ordinal) {
  if (!walker.route.length) return null;
  const {length}=walker.route;
  return {distance:(ordinal*3.79)%length,direction:ordinal%2 ? -1 : 1,side:0,pose:null,waiting:0,ordinal};
}

// Pedestrians share a small personal buffer across all active paths, including
// opposing traffic on a narrow sidewalk. If neither side fits, wait and turn.
export function moveWalkers(walkers,delta,fixed) {
  for (const walker of walkers) {
    const track=walker.track;
    if (!track) continue;
    const others=[...fixed,...walkers.filter(other=>other!==walker&&other.track?.pose).map(other=>other.track.pose)];
    if (!track.pose) {
      for (let i=0;i<14;i++) {
        const at=(track.distance+i*.88)%walker.route.length;
        const pose=poseAt(walker.route,at,0,track.direction);
        if (allowed(pose.x,pose.z)&&farEnough(pose,pose,others)) {
          track.pose=pose;track.distance=at;
          break;
        }
      }
      continue;
    }
    track.moving=false;
    if (!walker.visible||!delta||walker.paused) continue;
    const end=walker.route.length;
    if (track.distance<.015&&track.direction<0||track.distance>end-.015&&track.direction>0) track.direction*=-1;
    const next=Math.max(0,Math.min(end,track.distance+track.direction*walker.speed*delta));
    const side=track.direction*.23;
    for (const offset of new Set([track.side,side,-side,0])) {
      const pose=poseAt(walker.route,next,offset,track.direction);
      if (!stepOnSidewalk(track.pose,pose)||!farEnough(track.pose,pose,others)) continue;
      track.moving=distance(point(track.pose),point(pose))>.01;
      track.pose=pose;track.distance=next;track.side=offset;track.waiting=0;
      break;
    }
    if (track.moving) continue;
    track.waiting+=delta;
    if (track.waiting>1.10+(track.ordinal%4)*.18) {
      track.direction*=-1;track.waiting=0;
    }
  }
}
