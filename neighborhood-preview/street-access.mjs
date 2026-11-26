import { distance, isWalkable, localGroundPath, onSegment, pathBetween, walkPoint, worldBounds } from './osm-navigation.mjs';
import { streetLayout } from './street-layout.mjs';
import { crossingsAt } from './crossings.mjs';
import { groundSurface, nearestOpen, obstructionBetween, terrainObstacle } from './terrain.mjs';

const cellSize=7;
const grid=new Map();
const cell=value=>Math.floor(value/cellSize);
const id=(x,z)=>x+'/'+z;
for (const way of streetLayout) {
  for (let i=1;i<way.line.length;i++) {
    const a=way.line[i-1],b=way.line[i];
    const length=distance(a,b),r=way.width/2+.10;
    if (length<.02) continue;
    const segment={way,a,b,length,r};
    for (let x=cell(Math.min(a[0],b[0])-r);x<=cell(Math.max(a[0],b[0])+r);x++) {
      for (let z=cell(Math.min(a[1],b[1])-r);z<=cell(Math.max(a[1],b[1])+r);z++) {
        const k=id(x,z);
        if (!grid.has(k)) grid.set(k,[]);
        grid.get(k).push(segment);
      }
    }
  }
}

function nearbySegments(x,z,radius) {
  const nearby=new Set();
  for (let i=cell(x-radius);i<=cell(x+radius);i++) for (let j=cell(z-radius);j<=cell(z+radius);j++) {
    for (const segment of grid.get(id(i,j))??[]) nearby.add(segment);
  }
  return nearby;
}

const between=({a,b},t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const coordinates=([x,z])=>({x,z});
const point=(value)=>[value.x,value.z];
const inBounds=(x,z)=>x>=worldBounds.left&&x<=worldBounds.right&&z>=worldBounds.back&&z<=worldBounds.front;

export function streetAt(x,z) {
  const p=[x,z], nearby=grid.get(id(cell(x),cell(z)))??[];
  let crossing, cycle, foot, road;
  for (const entry of nearby) {
    const {way,a,b,r}=entry;
    const d=distance(p,onSegment(p,a,b).point);
    if (d>r) continue;
    const near={way,d,r,a,b};
    if (way.surface==='crossing') {
      if (!crossing||d<crossing.d) crossing=near;
    } else if (way.surface==='cycle'||way.surface==='edge-cycle') {
      if (!cycle||d<cycle.d) cycle=near;
    } else if (way.surface==='road') {
      if (d>way.width/2+.035) continue;
      if (!road||d<road.d) road=near;
    } else if (!foot||d<foot.d) foot=near;
  }
  // The narrow centre of an underlying carriageway still belongs to motorists.
  // Explicit crossings and paths on a mapped bridge take precedence at overlaps.
  const protectedFoot=foot&&(foot.way.grade>0||!road||road.d>road.way.width*.40);
  const dedicatedCycle=cycle&&(!protectedFoot||cycle.d<foot.d)
    &&(cycle.way.grade>0||!road||road.d>road.way.width*.40);
  const walkway=protectedFoot&&!dedicatedCycle&&foot.way.walk;
  const ride=!!(dedicatedCycle ? cycle.way.ride : protectedFoot ? false : road?.way.ride||crossing?.way.ride);
  const sidewalk=!!(protectedFoot&&!dedicatedCycle || (crossing&&!road&&!crossing.way.ride) || (dedicatedCycle&&!cycle.way.ride&&cycle.way.walk));
  const carriageway=!!(road&&!protectedFoot&&!dedicatedCycle);
  const crossingAreas=crossingsAt(x,z,road?.way.grade??0);
  const onCrossing=!!(crossing?.way.walk||crossingAreas.length);
  const pedestrian=!!(onCrossing||walkway||dedicatedCycle&&cycle.way.walk);
  return {pedestrian,carriageway,ride,sidewalk,simulatedFoot:!!(protectedFoot&&foot.way.simulated),
    type:onCrossing ? 'crossing' : dedicatedCycle ? 'cycle' : protectedFoot ? 'sidewalk' : carriageway ? 'road' : 'outside',
    roadGrade:road?.way.grade??0,roadKind:road?.way.kind,road,
    mappedCrossing:crossingAreas.find(item=>!item.simulated)?.id??null};
}

export const clearWalking=(x,z)=>!terrainObstacle(x,z);
export const surfaceUnder=(x,z)=>{
  const street=streetAt(x,z);
  return groundSurface(x,z,street.type!=='outside'&&!street.simulatedFoot);
};
export const slowsScooter=surface=>surface==='grass'||surface==='flowerbed';

export function onStreetNetwork(x,z) {
  if (!inBounds(x,z)) return false;
  const street=streetAt(x,z);
  return street.pedestrian||street.ride||isWalkable(x,z);
}

export function scooterSurface(from,to) {
  const street=streetAt(...to);
  if(street.type!=='crossing'||!street.carriageway)return street.type;
  const crossings=crossingsAt(...to,street.roadGrade);
  if(!crossings.length)return street.type;
  const dx=to[0]-from[0],dz=to[1]-from[1];
  const across=crossings.some(({axis})=>Math.abs(dx*axis[0]+dz*axis[1])>=Math.hypot(dx,dz)*.58);
  return across?'crossing':'road';
}

function along(a,b,visit,spacing=.29) {
  const length=distance(a,b),steps=Math.max(1,Math.ceil(length/spacing));
  for (let i=0;i<=steps;i++) {
    if (!visit(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps)) return false;
  }
  return true;
}

export function safePedestrianRun(points) {
  return points.length>1&&points.slice(1).every((p,i)=>along(points[i],p,(x,z)=>streetAt(x,z).pedestrian));
}

export function sidewalkPoint(x,z,radius=5,ordinary=false) {
  let nearest=null,score=radius;
  const p=[x,z];
  for (const segment of nearbySegments(x,z,radius)) {
    if (!segment.way.walk) continue;
    const q=onSegment(p,segment.a,segment.b).point,d=distance(p,q);
    if (d>=score||!inBounds(...q)) continue;
    const ground=streetAt(...q);
    if (!ground.pedestrian||ordinary&&ground.type==='crossing') continue;
    nearest=coordinates(q);score=d;
  }
  return nearest;
}

export function pedestrianRun(start,end) {
  const a=sidewalkPoint(...start,8,true),b=sidewalkPoint(...end,8,true);
  if (a&&b) {
    const path=[point(a),...pathBetween(a,b,{mode:'foot',radius:1.3}).map(point)];
    if (safePedestrianRun(path)&&path.slice(1).reduce((len,p,i)=>len+distance(path[i],p),0)>1.6) return path;
  }
  // Parallel sidewalks can be mapped separately and therefore disconnected
  // from the station's main navigation graph. Walk a safe local section there.
  let best=[],score=Infinity;
  for (const segment of nearbySegments(...start,10)) {
    if (!segment.way.walk||segment.way.surface==='crossing'||segment.length<1.75) continue;
    const {t}=onSegment(start,segment.a,segment.b);
    const half=Math.min(.5,3.8/segment.length);
    const center=Math.max(half,Math.min(1-half,t));
    const run=[between(segment,center-half),between(segment,center+half)];
    const rank=distance(start,between(segment,center))+distance(end,between(segment,center))*.28;
    if (rank>=score||!inBounds(...run[0])||!inBounds(...run[1])||!safePedestrianRun(run)) continue;
    best=run;score=rank;
  }
  return best;
}

export function walkingRoute(start,end) {
  end=nearestOpen(end);
  if(!end)return [];
  const local=localGroundPath(start,end,obstructionBetween);
  if(local.length)return local;
  const from=walkPoint(start.x,start.z,34),to=walkPoint(end.x,end.z,34);
  if(!from||!to)return [];
  const path=pathBetween(from,to);
  if(!path.length)return [];
  const first=connectWalkSegments(start,[...path,end]);
  if(first.length)return first;
  const alternate=pathBetween(from,to,{permit:(a,b)=>!obstructionBetween(a,b)});
  return alternate.length ? connectWalkSegments(start,[...alternate,end]) : [];
}

function connectWalkSegments(start,path) {
  const result=[];
  let current=start;
  for(const node of path) {
    const next=nearestOpen(node);
    if(!next)return [];
    if(distance(point(current),point(next))<.02)continue;
    const detour=localGroundPath(current,next,obstructionBetween);
    if(!detour.length)return [];
    result.push(...detour);
    current=next;
  }
  return result;
}

export function scooterLaunch(x,z,radius=9) {
  if (streetAt(x,z).ride) return {x,z};
  const p=[x,z];
  let best=null,score=radius;
  for (const segment of nearbySegments(x,z,radius)) {
    const {a,b,length,way}=segment;
    if (!way.ride||way.surface==='crossing') continue;
    const {point:q}=onSegment(p,a,b);
    const sides=way.oneway ? [way.oneway] : [-1,1];
    for (const side of sides) {
      const lane=way.surface==='road'?way.width*.24*side:0;
      const at=[q[0]-(b[1]-a[1])/length*lane,q[1]+(b[0]-a[0])/length*lane];
      const d=distance(p,at);
      if (d>=score||!inBounds(...at)||!streetAt(...at).ride) continue;
      best=coordinates(at);score=d;
    }
  }
  return best;
}

export function scooterRoute(start,end) {
  const to=scooterLaunch(end.x,end.z);
  if (!to) return [];
  const route=pathBetween(start,to,{mode:'scooter',radius:1.25});
  const points=[start,...route];
  return points.slice(1).every((p,i)=>!obstructionBetween(point(points[i]),point(p))&&
    along(point(points[i]),point(p),(x,z)=>streetAt(x,z).ride)) ? route : [];
}

export function rightLane(at,offset,sign=1,halfWidth=.30) {
  const shift=lateral=>({x:at.x-at.dz*lateral*sign,z:at.z+at.dx*lateral*sign});
  let available=null;
  for (const lateral of [offset,offset*.56,0,-offset*.55,-offset,offset*1.28,-offset*1.28]) {
    const center=shift(lateral);
    if (!streetAt(center.x,center.z).carriageway) continue;
    available??=center;
    const left=shift(lateral-halfWidth),right=shift(lateral+halfWidth);
    if (streetAt(left.x,left.z).carriageway&&streetAt(right.x,right.z).carriageway) return center;
  }
  return available;
}
