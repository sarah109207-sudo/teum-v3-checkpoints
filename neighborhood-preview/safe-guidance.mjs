import { crossings, crossingsAt } from './crossings.mjs';
import { distance, localGroundPath, osm, worldBounds } from './osm-navigation.mjs';
import { sidewalkPoint, streetAt } from './street-access.mjs';
import { guidanceShoulders, streetLayout } from './street-layout.mjs';
import { obstructionBetween, terrainObstacle } from './terrain.mjs';
import walkingNetwork from './osm-data/walking-network.json' with {type:'json'};
import { decodeWalkingNetwork } from './walking-network-codec.mjs';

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
let network,walkingGraph;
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

function buildGraph(withLanes) {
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
        if(!withLanes||!way.ride||way.surface==='crossing')continue;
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
      const here=crossingsAt(...p,grade,.10)[0];
      if(here)crossing??=here.id;
    }
    if(mode==='ride'&&!surface.ride)return null;
    if(mode==='foot'&&!walkSurface(surface))return null;
  }
  if(obstructionBetween(a,b))return null;
  return {motion:mode,crossing,length};
}

function edgesFor(node,index,mounted) {
  const slot=mounted?'rideEdges':'footEdges';
  if(node[slot])return node[slot];
  const result=[];
  const reach=node.heading?1.85:sidewalkGap;
  const nearby=tile(node.p,reach,index).flatMap(next=>{
    if(next===node||!mounted&&next.heading||Math.abs(next.grade-node.grade)>1)return [];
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
  return node[slot]=result;
}

export function buildWalkingNetwork() {
  const {nodes,index}=buildGraph(false);
  return nodes.map(node=>[...node.p.map(value=>Math.round(value*1e6)/1e6),node.grade,edgesFor(node,index,false)
    .flatMap(({node:next,crossing})=>[next.id,crossing??-1])]);
}

function graph(mounted) {
  if(mounted)return network??=buildGraph(true);
  if(walkingGraph)return walkingGraph;
  const index=new Map();
  const nodes=decodeWalkingNetwork(walkingNetwork).map(([x,z,grade,links],id)=>{
    const node={id,p:[x,z],grade,links,component:id},k=key(cell(x),cell(z));
    if(!index.has(k))index.set(k,[]);
    index.get(k).push(node);
    return node;
  });
  const root=node=>{
    while(node.component!==node.id) {
      node.component=nodes[node.component].component;
      node=nodes[node.component];
    }
    return node;
  };
  for(const node of nodes)for(let i=0;i<node.links.length;i+=2) {
    const other=nodes[node.links[i]];
    const a=root(node),b=root(other);
    if(a!==b)b.component=a.id;
    if(!other.links.some((id,i)=>!(i%2)&&id===node.id))other.links.push(node.id,node.links[i+1]);
  }
  for(const node of nodes)node.component=root(node).id;
  return walkingGraph={nodes,index};
}

function outgoing(node,network,mounted) {
  if(mounted)return edgesFor(node,network.index,true);
  if(!node.footEdges) {
    node.footEdges=[];
    for(let i=0;i<node.links.length;i+=2) {
      const next=network.nodes[node.links[i]],id=node.links[i+1];
      node.footEdges.push({node:next,motion:'foot',crossing:id<0?null:id,length:distance(node.p,next.p)});
    }
  }
  return node.footEdges;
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

const joins=new Map();

function splitJoin(points,grade,joining) {
  const steps=[];
  let length=0;
  for(let i=1;i<points.length;i++) {
    const from=points[i-1],to=points[i],span=distance(from,to);
    const count=Math.max(1,Math.ceil(span/1.2));
    for(let j=1;j<=count;j++) {
      const p=t=>offset(from,[to[0]-from[0],to[1]-from[1]],t);
      const end=p(j/count);
      const leg=guidanceLeg(p((j-1)/count),end,'foot',grade);
      if(!leg)return null;
      steps.push(coordinates(end,{motion:'foot',crossing:leg.crossing,joining}));
      length+=leg.length;
    }
  }
  return {motion:'foot',crossing:null,length,path:steps};
}

function groundAttachment(at,index,accept,grade,nearby,grid=2,maxWork=6800) {
  // Outside the street network, search only traversable ground for a way
  // around walls or water to a usable sidewalk. There is no position jump.
  const queue=[],history=new Map();
  const hints=nearby.slice(0,300).reduce((sites,{node})=>{
    if(sites.length<9&&!sites.some(site=>distance(site,node.p)<9))sites.push(node.p);
    return sites;
  },[]);
  if(!hints.length)return null;
  const remaining=p=>Math.min(...hints.map(hint=>distance(p,hint)));
  const center={p:at,x:0,z:0,length:0,prior:null,total:remaining(at)*.45};
  history.set(key(0,0),center);push(queue,center);
  for(let work=0;queue.length&&work<maxWork;work++) {
    const current=pop(queue);
    if(history.get(key(current.x,current.z))!==current)continue;
    const reach=2.4;
    const hits=tile(current.p,reach,index).filter(node=>!node.heading&&node.grade===grade&&accept(node)
      &&distance(node.p,current.p)<=reach).sort((a,b)=>distance(a.p,current.p)-distance(b.p,current.p));
    const node=hits.find(target=>guidanceLeg(current.p,target.p,'foot',grade));
    if(node) {
      const backwards=[node.p];
      for(let step=current;step;step=step.prior)backwards.push(step.p);
      const raw=backwards.reverse(),points=[at];
      for(let i=1;i<raw.length;i++) {
        while(i+1<raw.length&&distance(points.at(-1),raw[i+1])<18&&guidanceLeg(points.at(-1),raw[i+1],'foot',grade))i++;
        points.push(raw[i]);
      }
      const route=splitJoin(points,grade,true);
      if(route)return {node,...route};
    }
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++) {
      if(!dx&&!dz)continue;
      const x=current.x+dx,z=current.z+dz,id=key(x,z),p=[at[0]+x*grid,at[1]+z*grid];
      const length=current.length+grid*Math.hypot(dx,dz);
      if(length>=(history.get(id)?.length??Infinity)||!inBounds(p)||!guidanceLeg(current.p,p,'foot',grade))continue;
      const next={p,x,z,length,total:length+remaining(p)*.45,prior:current};
      history.set(id,next);push(queue,next);
    }
  }
  return null;
}

function connectors(at,depart,mounted,index,components=null) {
  const cacheKey=at.join('/')+'/'+depart+'/'+mounted+'/'+(components?[...components].sort().join(','):'');
  if(joins.has(cacheKey))return joins.get(cacheKey);
  const surface=streetAt(...at);
  const accept=node=>!components||components.has(node.component);
  const byDistance=radius=>tile(at,radius,index).flatMap(node=>{
    const span=distance(at,node.p);
    if(span>radius||!accept(node)||(!mounted&&node.heading)||(node.heading&&span>2))return [];
    return [{node,span}];
  }).sort((a,b)=>a.span-b.span);
  const fit=(node,span)=>{
    const from=depart?at:node.p,to=depart?node.p:at;
    if(span>6&&!node.heading) {
      const probes=Math.ceil(span/.85);
      for(let i=1;i<probes;i++) {
        const p=offset(from,[to[0]-from[0],to[1]-from[1]],i/probes);
        if(!walkSurface(streetAt(...p))||terrainObstacle(...p))return null;
      }
    }
    const leg=guidanceLeg(from,to,node.heading?'ride':'foot',node.grade);
    if(!leg)return null;
    if(!node.heading&&(span>2.4||surface.type==='outside')) {
      if(node.grade!==surface.roadGrade&&span>.7)return null;
      const join=splitJoin([from,to],node.grade,depart&&surface.type==='outside');
      return join&&{node,...join};
    }
    return {node,...leg};
  };
  let result=byDistance(6).flatMap(({node,span})=>fit(node,span)??[]);
  if(!result.length&&walkSurface(surface)) {
    const tried=new Set();
    let past=6;
    for(const radius of [18,40,85,150]) {
      for(const {node,span} of byDistance(radius)) {
        if(node.heading||node.grade!==surface.roadGrade||span<=past)continue;
        const target=key(Math.floor(node.p[0]/3),Math.floor(node.p[1]/3));
        if(tried.has(target))continue;
        tried.add(target);
        const leg=fit(node,span);
        if(leg)result.push(leg);
        if(result.length>=5)break;
      }
      if(result.length)break;
      past=radius;
    }
  }
  if(!result.length&&walkSurface(surface)) {
    const visited=[];
    for(const {node,span} of byDistance(27)) {
      if(node.heading||node.grade!==surface.roadGrade||visited.some(p=>distance(p,node.p)<2))continue;
      visited.push(node.p);
      const from=depart?at:node.p,to=depart?node.p:at;
      const route=localGroundPath(coordinates(from),coordinates(to),(a,b)=>!inBounds(b)||!guidanceLeg(a,b,'foot',node.grade),span<9?.34:.65);
      const join=route.length&&splitJoin([from,...route.map(point)],node.grade,depart&&surface.type==='outside');
      if(join){result.push({node,...join});break;}
      if(visited.length>=7)break;
    }
  }
  if(!result.length&&depart&&walkSurface(surface)) {
    const nearby=byDistance(220);
    const attached=groundAttachment(at,index,accept,surface.roadGrade,nearby)
      ??groundAttachment(at,index,accept,surface.roadGrade,nearby,.65,3600)
      ??groundAttachment(at,index,accept,surface.roadGrade,nearby,.08,4800);
    if(attached)result.push(attached);
  }
  if(joins.size>=72)joins.delete(joins.keys().next().value);
  joins.set(cacheKey,result);
  return result;
}

export function safeGuidancePlan(start,end,mode='walk') {
  const empty={complete:false,path:[]};
  const a=point(start),b=point(end);
  if(!inBounds(a)||!inBounds(b)||terrainObstacle(...a))return empty;
  const mounted=mode==='scooter'||mode==='bike';
  const surface=streetAt(...a);
  const direct=distance(a,b)<2.4&&splitJoin([a,b],surface.roadGrade,surface.type==='outside');
  if(direct)return {complete:true,path:direct.path};
  const network=graph(mounted), {nodes,index}=network;
  const destinations=terrainObstacle(...b)?[]:connectors(b,false,mounted,index);
  const components=!mounted&&destinations.length?new Set(destinations.map(({node})=>node.component)):null;
  let sources=connectors(a,true,mounted,index,components);
  if(!sources.length&&components)sources=connectors(a,true,mounted,index);
  if(!sources.length)return empty;
  const goal=nodes.length,arrivals=new Map(destinations.map(leg=>[leg.node.id,leg]));
  const cost=new Float64Array(goal+1).fill(Infinity),prior=new Array(goal+1),queue=[];
  const price=leg=>leg.length*(leg.motion==='ride'?.56:1)+(leg.motion==='transfer'?1.25:0);
  const put=(id,length,parent,leg)=>{
    const remaining=id===goal?0:distance(nodes[id].p,b)*(mounted?.56:1);
    if(length>=cost[id])return;
    cost[id]=length;prior[id]={parent,leg};
    push(queue,{id,length,total:length+remaining});
  };
  function pathTo(id) {
    const legs=[];
    for(let i=id;i!==-1;i=prior[i].parent) {
      const {motion,crossing,length,path}=prior[i].leg;
      if(path)legs.push(path);
      else if(length>.015||i===goal)legs.push([coordinates(i===goal?b:nodes[i].p,{motion,crossing})]);
    }
    return legs.reverse().flat();
  }
  for(const leg of sources)put(leg.node.id,price(leg),-1,leg);
  let closest=-1,gap=distance(a,b)-.8;
  while(queue.length) {
    const {id,length}=pop(queue);
    if(length!==cost[id])continue;
    if(id===goal)return {complete:true,path:pathTo(goal)};
    const remaining=distance(nodes[id].p,b);
    if(remaining<gap&&!nodes[id].heading) {gap=remaining;closest=id;}
    const finish=arrivals.get(id);
    if(finish)put(goal,length+price(finish),id,finish);
    for(const leg of outgoing(nodes[id],network,mounted)) {
      put(leg.node.id,length+price(leg),id,leg);
    }
  }
  return closest<0?empty:{complete:false,path:pathTo(closest)};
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
