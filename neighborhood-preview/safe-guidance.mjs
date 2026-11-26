import { crossings, crossingsAt } from './crossings.mjs';
import { distance, osm, worldBounds } from './osm-navigation.mjs';
import { sidewalkPoint, streetAt } from './street-access.mjs';
import { guidanceShoulders, streetLayout } from './street-layout.mjs';
import { obstructionBetween, terrainObstacle } from './terrain.mjs';
import { walkingGridPlan, walkingOrigin } from './walking-grid.mjs';

const cellSize=2;
const sidewalkGap=15*osm.scale;
const cell=value=>Math.floor(value/cellSize);
const key=(x,z)=>x+'/'+z;
const point=({x,z})=>[x,z];
const offset=(origin,axis,t)=>[origin[0]+axis[0]*t,origin[1]+axis[1]*t];
const coordinates=([x,z],extra)=>({x,z,...extra});
const inBounds=([x,z])=>x>=worldBounds.left&&x<=worldBounds.right&&z>=worldBounds.back&&z<=worldBounds.front;
const tile=(p,r,index)=>{
  const values=[];
  for(let x=cell(p[0]-r);x<=cell(p[0]+r);x++)for(let z=cell(p[1]-r);z<=cell(p[1]+r);z++) {
    values.push(...(index.get(key(x,z))??[]));
  }
  return values;
};
let mountedGraph;
export function doorApproach(door) {
  const at={x:door.doorX,z:door.doorZ};
  if(!streetAt(at.x,at.z).carriageway)return at;
  const near=sidewalkPoint(...door.visualDoor,3.5,true)??sidewalkPoint(at.x,at.z,2.1,true);
  return near&&distance(point(at),point(near))<3.25&&!obstructionBetween(point(at),point(near))?near:at;
}

export function scooterPullOver(start) {
  if(!streetAt(start.x,start.z).carriageway)return start;
  const curb=sidewalkPoint(start.x,start.z,1.5,true);
  return curb&&!obstructionBetween(point(start),point(curb))?curb:start;
}

function buildMountedGraph() {
  const nodes=[],index=new Map(),unique=new Set();
  const add=(p,grade,heading)=>{
    if(!inBounds(p)||terrainObstacle(...p))return;
    const identity=p.map(v=>v.toFixed(2)).join('/')+'/'+grade+'/'+(heading?.map(v=>v.toFixed(2)).join('/')??'foot');
    if(unique.has(identity))return;
    unique.add(identity);
    const node={id:nodes.length,p,grade,heading};
    const id=key(cell(p[0]),cell(p[1]));
    if(!index.has(id))index.set(id,[]);
    index.get(id).push(node);nodes.push(node);
  };
  for(const way of [...streetLayout,...guidanceShoulders]) {
    if(!way.walk&&!way.ride)continue;
    for(let i=1;i<way.line.length;i++) {
      const a=way.line[i-1],b=way.line[i],span=distance(a,b);
      if(span<.015)continue;
      const axis=b.map((v,j)=>(v-a[j])/span),normal=[-axis[1],axis[0]];
      const count=Math.ceil(span/.78);
      for(let step=0;step<=count;step++) {
        const p=offset(a,axis,span*step/count);
        if(way.walk&&walkSurface(streetAt(...p)))add(p,way.grade);
        if(!way.ride||way.surface==='crossing')continue;
        for(const side of way.oneway?[way.oneway]:[-1,1]) {
          const lane=way.surface==='road'?offset(p,normal,way.width*.28*side):p;
          const at=streetAt(...lane);
          if(at.ride&&at.type!=='crossing')add(lane,way.grade,axis.map(v=>v*side));
        }
      }
    }
  }
  for(const crossing of crossings) {
    if(crossing.simulated)continue;
    const count=Math.ceil(crossing.length/.58);
    for(let step=0;step<=count;step++)add(offset(crossing.a,crossing.axis,crossing.length*step/count),crossing.grade);
  }
  return {nodes,index};
}

const walkSurface=surface=>!surface.carriageway||surface.type==='crossing';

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

function rideEdges(node,index) {
  if(node.rideEdges)return node.rideEdges;
  const result=[];
  const reach=node.heading?1.85:sidewalkGap;
  const nearby=tile(node.p,reach,index).flatMap(next=>{
    if(next===node||Math.abs(next.grade-node.grade)>1)return [];
    const dist=distance(node.p,next.p);
    return dist<=(next.heading?1.85:reach)&&(node.grade===next.grade||dist<=.64)?[{next,dist}]:[];
  }).sort((a,b)=>a.dist-b.dist);
  const shortcuts=new Set();
  for(const {next,dist} of nearby) {
    const motion=node.heading&&next.heading?'ride':'foot';
    const direction=motion==='foot'&&!node.heading&&!next.heading?
      Math.round(8*Math.atan2(next.p[1]-node.p[1],next.p[0]-node.p[0])/Math.PI)+'/'+next.grade:null;
    if(direction!==null&&shortcuts.has(direction))continue;
    if(motion==='ride') {
      if(dist<.01)continue;
      const direction=next.p.map((v,i)=>(v-node.p[i])/dist);
      if([node.heading,next.heading].some(heading=>heading[0]*direction[0]+heading[1]*direction[1]<.12))continue;
    }
    let leg=guidanceLeg(node.p,next.p,motion,node.grade);
    if(!leg&&motion==='foot'&&Boolean(node.heading)!==Boolean(next.heading)&&dist<1.05) {
      // A mounted lane may be reached by pushing from the adjacent curb.
      const rider=node.heading?node:next,walker=node.heading?next:node;
      const at=streetAt(...rider.p);
      if(at.type!=='crossing'&&streetAt(...walker.p).pedestrian&&at.ride&&
         (rider.p[0]-walker.p[0])*rider.heading[1]-(rider.p[1]-walker.p[1])*rider.heading[0]>.04&&
         !obstructionBetween(walker.p,rider.p))leg={motion:'transfer',crossing:null,length:dist};
    }
    if(leg) {
      if(direction!==null)shortcuts.add(direction);
      result.push({node:next,...leg});
    }
  }
  return node.rideEdges=result;
}

function push(queue,item) {
  let child=queue.length;
  queue.push(item);
  while(child>0) {
    const parent=(child-1)>>1;
    if(queue[parent].total<=item.total)break;
    queue[child]=queue[parent];child=parent;
  }
  queue[child]=item;
}

function pop(queue) {
  const first=queue[0],last=queue.pop();
  if(!queue.length)return first;
  let parent=0;
  while(parent*2+1<queue.length) {
    let child=parent*2+1;
    if(queue[child+1]?.total<queue[child].total)child++;
    if(queue[child].total>=last.total)break;
    queue[parent]=queue[child];parent=child;
  }
  queue[parent]=last;
  return first;
}

function mountedConnectors(at,depart,index) {
  return tile(at,6,index).flatMap(node=>{
    const span=distance(at,node.p);
    if(span>6||node.heading&&span>2)return [];
    const from=depart?at:node.p,to=depart?node.p:at;
    const leg=guidanceLeg(from,to,node.heading?'ride':'foot',node.grade);
    return leg?[{node,...leg}]:[];
  });
}

export function safeGuidancePlan(start,end,mode='walk') {
  const origin=walkingOrigin(start);
  if(!origin)return {complete:false,path:[],needsCenter:true};
  const plan=planFromOpenPoint(origin.point,end,mode);
  return origin.snapped?{...plan,start:origin.point}:plan;
}

function planFromOpenPoint(start,end,mode) {
  if(mode==='walk')return walkingGridPlan(start,end);
  const empty={complete:false,path:[]};
  const a=point(start),b=point(end);
  if(!inBounds(a)||!inBounds(b)||terrainObstacle(...a))return empty;
  const surface=streetAt(...a);
  const direct=distance(a,b)<2.4&&guidanceLeg(a,b,'foot',surface.roadGrade);
  if(direct)return walkingGridPlan(start,end);
  const {nodes,index}=mountedGraph??=buildMountedGraph();
  const destinations=terrainObstacle(...b)?[]:mountedConnectors(b,false,index);
  const sources=mountedConnectors(a,true,index);
  if(!sources.length||!destinations.length)return walkingGridPlan(start,end);
  const goal=nodes.length,arrivals=new Map(destinations.map(leg=>[leg.node.id,leg]));
  const cost=new Float64Array(goal+1).fill(Infinity),prior=new Array(goal+1),queue=[];
  const price=leg=>leg.length*(leg.motion==='ride'?.56:1)+(leg.motion==='transfer'?1.25:0);
  const put=(id,length,parent,leg)=>{
    const remaining=id===goal?0:distance(nodes[id].p,b)*.56;
    if(length>=cost[id])return;
    cost[id]=length;prior[id]={parent,leg};
    push(queue,{id,length,total:length+remaining});
  };
  function pathTo(id) {
    const path=[];
    for(let i=id;i!==-1;i=prior[i].parent) {
      const {motion,crossing,length}=prior[i].leg;
      if(length>.015||i===goal)path.push(coordinates(i===goal?b:nodes[i].p,{motion,crossing}));
    }
    return path.reverse();
  }
  for(const leg of sources)put(leg.node.id,price(leg),-1,leg);
  while(queue.length) {
    const {id,length}=pop(queue);
    if(length!==cost[id])continue;
    if(id===goal)return {complete:true,path:pathTo(goal)};
    const finish=arrivals.get(id);
    if(finish)put(goal,length+price(finish),id,finish);
    for(const leg of rideEdges(nodes[id],index)) {
      put(leg.node.id,length+price(leg),id,leg);
    }
  }
  return walkingGridPlan(start,end);
}

export function safeGuidanceRoute(start,end,mode='walk') {
  const plan=safeGuidancePlan(start,end,mode);
  return plan.complete?plan.path:[];
}

// Only offer a manual dismount at one of the two curb ends. The displayed
// crossing and the guided walk use the same OSM strip.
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
    const leg=guidanceLeg(a,from,'foot',grade);
    if(!leg)continue;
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
  // The compressed neighborhood uses a short game signal cycle. Do not enter
  // late in the pedestrian phase when there is no time left to clear it.
  const step=(now+crossing.signal*.51)%7;
  return now-arrived<.48||step<3||step>5.9;
}

export function canGuideScooter(ride,license) {
  return ride?.type==='scooter'&&ride.helmet&&['원동기','2종 보통','1종 보통'].includes(license);
}
