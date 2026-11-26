import osm from './osm-data/jochiwon.json' with {type:'json'};
import { vehicleKind } from './street-layout.mjs';
import compiledNavigation from './navigation-compiled.mjs';

export {osm};
export const worldBounds={left:osm.bounds[0],back:osm.bounds[1],right:osm.bounds[2],front:osm.bounds[3]};
export const walkSpeed=8.2;
export const geoPoint=(lat,lon)=>[(lon-osm.origin[1])*osm.metersPerDegree[1],(osm.origin[0]-lat)*osm.metersPerDegree[0]];
export const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const gridSize=9;
const key=(x,z)=>x+'/'+z;
const cell=value=>Math.floor(value/gridSize);
const vehicleMode=1,footMode=2,scooterMode=4;
const edgeKey=(a,b,grade)=>[String(a),String(b)].sort().join('/')+'/'+grade;
function buildNavigationModes() {
  const streetLinks=new Map();
  for (const [kind,,grade,line,use] of osm.roads) {
    const mode=(vehicleKind(kind)?vehicleMode:0)|(use.walk?footMode:0)|(use.ride?scooterMode:0);
    for (let i=1;i<line.length;i++) {
      const k=edgeKey(line[i-1],line[i],grade);
      streetLinks.set(k,(streetLinks.get(k)??0)|mode);
    }
  }
  return osm.edges.map(([a,b,,grade])=>streetLinks.get(edgeKey(osm.nodes[a],osm.nodes[b],grade))??0).join('');
}

export function buildNavigationData() {
  const grid={};
  for(const [index,[i,j]] of osm.edges.entries()) {
    const a=osm.nodes[i],b=osm.nodes[j];
    for(let x=cell(Math.min(a[0],b[0])-2);x<=cell(Math.max(a[0],b[0])+2);x++) {
      for(let z=cell(Math.min(a[1],b[1])-2);z<=cell(Math.max(a[1],b[1])+2);z++) {
        (grid[key(x,z)]??=[]).push(index);
      }
    }
  }
  return {grid,modes:buildNavigationModes()};
}

let navigation=compiledNavigation;
const navigationData=()=>navigation??=buildNavigationData();
const edges=new Array(osm.edges.length);
function edgeAt(index) {
  if(edges[index])return edges[index];
  const [i,j,width,grade]=osm.edges[index],a=osm.nodes[i],b=osm.nodes[j],length=distance(a,b);
  return edges[index]={i,j,a,b,width,grade,length,cost:length*(width>=3.35?1.08:1)};
}

const linksByMode=new Map();
function routeLinks(mask) {
  if(linksByMode.has(mask))return linksByMode.get(mask);
  const links=osm.nodes.map(()=>[]),{modes}=navigationData();
  for(const [index,[i,j,width]] of osm.edges.entries()) {
    const mode=modes.charCodeAt(index)-48;
    if(mask&&!(mode&mask))continue;
    const length=distance(osm.nodes[i],osm.nodes[j]);
    const weight=!mask?length*(width>=3.35?1.08:1):mask===scooterMode&&(mode&vehicleMode)?length*1.13:length;
    links[i].push([j,weight]);
    links[j].push([i,weight]);
  }
  linksByMode.set(mask,links);
  return links;
}

export function onSegment(p,a,b) {
  const dx=b[0]-a[0], dz=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));
  return {point:[a[0]+dx*t,a[1]+dz*t],t};
}

function nearestEdge(p,radius,mask=0,permit) {
  let best=null, bestDistance=radius;
  const {grid,modes}=navigationData();
  const span=Math.ceil(radius/gridSize);
  const seen=new Set();
  for(let x=cell(p[0])-span;x<=cell(p[0])+span;x++) for(let z=cell(p[1])-span;z<=cell(p[1])+span;z++) {
    for(const index of grid[key(x,z)]??[]) {
      if(mask&&!(mask&(modes.charCodeAt(index)-48))||seen.has(index))continue;
      seen.add(index);
      const edge=edgeAt(index);
      const {point,t}=onSegment(p,edge.a,edge.b),d=distance(point,p);
      if(d<bestDistance&&(!permit||permit(edge.a,edge.b))){bestDistance=d;best={edge,point,t};}
    }
  }
  return best;
}

export function walkPoint(x,z,radius=20) {
  const result=nearestEdge([x,z],radius);
  return result ? {x:result.point[0],z:result.point[1]} : null;
}

export function isWalkable(x,z) {
  if(x<worldBounds.left||x>worldBounds.right||z<worldBounds.back||z>worldBounds.front) return false;
  const p=[x,z];
  const {grid}=navigationData();
  return (grid[key(cell(x),cell(z))]??[]).some(index=>{
    const edge=edgeAt(index);
    return distance(p,onSegment(p,edge.a,edge.b).point)<=Math.max(.55,edge.width/2+.21);
  });
}

function enqueue(queue,item) {
  let i=queue.length;
  queue.push(item);
  while(i>0) {
    const parent=Math.floor((i-1)/2);
    if(queue[parent][0]<=item[0])break;
    queue[i]=queue[parent];i=parent;
  }
  queue[i]=item;
}

function dequeue(queue) {
  const first=queue[0], last=queue.pop();
  if(!queue.length)return first;
  let i=0;
  for(let child=1;child<queue.length;child=i*2+1) {
    if(child+1<queue.length&&queue[child+1][0]<queue[child][0])child++;
    if(queue[child][0]>=last[0])break;
    queue[i]=queue[child];i=child;
  }
  queue[i]=last;
  return first;
}

// A short detour off the street graph, around an actual map obstacle.
export function localGroundPath(start,end,obstruction,spacing=.75,maxLength=36) {
  const a=[start.x,start.z], b=[end.x,end.z];
  if(!obstruction(a,b))return [end];
  const length=distance(a,b);
  if(length>maxLength)return [];
  const padding=Math.min(8,4+length*.19);
  const origin=[Math.min(a[0],b[0])-padding,Math.min(a[1],b[1])-padding];
  const cols=Math.ceil((Math.abs(a[0]-b[0])+2*padding)/spacing)+1;
  const rows=Math.ceil((Math.abs(a[1]-b[1])+2*padding)/spacing)+1;
  const startId=cols*rows, goal=startId+1;
  const point=id=>id===startId?a:id===goal?b:[origin[0]+id%cols*spacing,origin[1]+Math.floor(id/cols)*spacing];
  const costs=new Float64Array(goal+1).fill(Infinity), parents=new Int32Array(goal+1).fill(-1);
  const queue=[];
  const visit=(id,at,prior,cost)=>{
    const next=point(id), weight=cost+distance(at,next);
    if(weight>=costs[id]||obstruction(at,next))return;
    costs[id]=weight;parents[id]=prior;
    enqueue(queue,[weight+distance(next,b),id,weight]);
  };
  costs[startId]=0;enqueue(queue,[length,startId,0]);
  while(queue.length) {
    const [,id,cost]=dequeue(queue);
    if(cost!==costs[id])continue;
    if(id===goal) {
      const route=[];
      for(let node=id;node!==startId;node=parents[node])route.push(point(node));
      const ordered=route.reverse(), result=[];
      let at=a;
      for(let i=0;i<ordered.length;i++){
        while(i+1<ordered.length&&!obstruction(at,ordered[i+1]))i++;
        at=ordered[i];result.push({x:at[0],z:at[1]});
      }
      return result;
    }
    const at=point(id);
    if(distance(at,b)<4)visit(goal,at,id,cost);
    const x=Math.round((at[0]-origin[0])/spacing),z=Math.round((at[1]-origin[1])/spacing);
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++) {
      const nx=x+dx,nz=z+dz;
      if(nx>=0&&nx<cols&&nz>=0&&nz<rows)visit(nz*cols+nx,at,id,cost);
    }
  }
  return [];
}

export function vehiclePoint(x,z,permit) {
  const stop=nearestEdge([x,z],permit?12:6,vehicleMode,permit);
  return stop ? {x:stop.point[0],z:stop.point[1]} : null;
}

export function pathBetween(start,end,{vehicle=false,mode='all',radius=12,permit}={}) {
  const mask=vehicle?vehicleMode:mode==='foot'?footMode:mode==='scooter'?scooterMode:0;
  const from=nearestEdge([start.x,start.z],radius,mask,permit),to=nearestEdge([end.x,end.z],radius,mask,permit);
  if(!from||!to||(mode==='all'&&!vehicle&&!isWalkable(end.x,end.z)))return [];
  if(from.edge===to.edge) return [{x:from.point[0],z:from.point[1]},{x:to.point[0],z:to.point[1]},end];
  const links=routeLinks(mask);
  const goal=osm.nodes.length;
  const lengths=new Float64Array(goal+1).fill(Infinity);
  const prior=new Int32Array(goal+1).fill(-1);
  const costs=new Map([[to.edge.i,to.t*to.edge.cost],[to.edge.j,(1-to.t)*to.edge.cost]]);
  const queue=[];
  const invite=(id,cost,parent)=>{
    if(cost>=lengths[id])return;
    lengths[id]=cost;prior[id]=parent;
    enqueue(queue,[cost+(id===goal?0:distance(osm.nodes[id],to.point)),id,cost]);
  };
  invite(from.edge.i,from.t*from.edge.cost,-1);
  invite(from.edge.j,(1-from.t)*from.edge.cost,-1);
  while(queue.length) {
    const [,id,cost]=dequeue(queue);
    if(cost!==lengths[id])continue;
    if(id===goal) {
      const points=[to.point];
      for(let n=prior[goal];n!==-1;n=prior[n])points.push(osm.nodes[n]);
      points.push(from.point);
      return points.reverse().map(([x,z])=>({x,z})).concat(end);
    }
    if(costs.has(id))invite(goal,cost+costs.get(id),id);
    for(const [adj,len] of links[id])if(!permit||permit(osm.nodes[id],osm.nodes[adj]))invite(adj,cost+len,id);
  }
  return [];
}
