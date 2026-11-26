import { walkingData } from './walking-grid-data.mjs';
export { requestWalkingData,walkingData } from './walking-grid-data.mjs';
import { distance,localGroundPath } from './osm-navigation.mjs';
import { streetAt } from './street-access.mjs';
import { terrainObstacle } from './terrain.mjs';
import { back,cellAt,columns,inBounds,left,offsets,offsetsById,pointAt,rows,size,step,tile,unpackGrid,walkable,walkLine,weights } from './walking-grid-map.mjs';

const directionCost=[1,Math.SQRT2,1,Math.SQRT2,1,Math.SQRT2,1,Math.SQRT2].map(n=>n*step);
const point=({x,z})=>[x,z];
const xy=([x,z])=>({x,z});
const snapRadius=25*step; // 50 uncompressed OSM meters.
let grid;
function walkingGrid() {
  if(grid)return grid;
  const data=walkingData();
  const portals=new Map();
  const invite=(from,entry)=>{
    if(!portals.has(from))portals.set(from,[]);
    portals.get(from).push(entry);
  };
  for(const [index,[from,to,mark,x,z,endX,endZ]] of data.links.entries()) {
    const a=[x,z],b=[endX,endZ];
    const price=distance(a,b)*(mark<0?weights[tile.road]:1)+distance(pointAt(from),a)+distance(pointAt(to),b);
    const crossing=mark<0?-index-1:mark;
    invite(from,{to,a,b,price,crossing});
    invite(to,{to:from,a:b,b:a,price,crossing});
  }
  return grid={cells:unpackGrid(data.cells),edges:unpackGrid(data.edges),portals,
    expanded:new Uint16Array(size),
    stamp:new Uint32Array(size),score:new Float32Array(size),previous:new Int32Array(size),run:0};
}

export function walkingGridView() {
  const {cells}=walkingGrid();
  return {columns,rows,left,back,step,cells};
}

export function walkingOrigin(start) {
  const at=point(start);
  if(inBounds(at)&&!terrainObstacle(...at))return {point:start,snapped:false};
  const [x,z]=at;
  const firstColumn=Math.max(0,Math.floor((x-snapRadius-left)/step));
  const lastColumn=Math.min(columns-1,Math.floor((x+snapRadius-left)/step));
  const firstRow=Math.max(0,Math.floor((z-snapRadius-back)/step));
  const lastRow=Math.min(rows-1,Math.floor((z+snapRadius-back)/step));
  let best=null,limit=snapRadius;
  for(let row=firstRow;row<=lastRow;row++)for(let column=firstColumn;column<=lastColumn;column++) {
    const candidate=pointAt(row*columns+column),gap=distance(at,candidate);
    if(gap>limit||!inBounds(candidate)||terrainObstacle(...candidate))continue;
    best=candidate;limit=gap;
  }
  return best?{point:xy(best),snapped:true}:null;
}

function push(queue,item) {
  let i=queue.length;
  queue.push(item);
  while(i) {
    const parent=(i-1)>>1;
    if(queue[parent].priority<=item.priority)break;
    queue[i]=queue[parent];i=parent;
  }
  queue[i]=item;
}

function pop(queue) {
  const first=queue[0],last=queue.pop();
  if(!queue.length)return first;
  let i=0;
  while(i*2+1<queue.length) {
    let child=i*2+1;
    if(queue[child+1]?.priority<queue[child].priority)child++;
    if(queue[child].priority>=last.priority)break;
    queue[i]=queue[child];i=child;
  }
  queue[i]=last;
  return first;
}

function endpointLinks(at,cells,edges,{departure=false,relaxed=false}={}) {
  const cell=cellAt(...at),column=cell%columns,row=Math.floor(cell/columns);
  const line=(a,b)=>walkLine(a,b,{crossing:relaxed?-1:null});
  const open=(a,b)=>!Number.isFinite(line(a,b));
  const result=new Map();
  const nearby=radius=>{
    const points=[];
    for(let z=Math.max(0,row-radius);z<Math.min(rows,row+radius+1);z++)for(let x=Math.max(0,column-radius);x<Math.min(columns,column+radius+1);x++) {
      const id=x+z*columns;
      if(relaxed?!cells[id]:!walkable(cells[id])||!edges[id])continue;
      const p=pointAt(id);
      points.push({id,p,dist:distance(at,p)});
    }
    return points.sort((a,b)=>a.dist-b.dist);
  };
  const street=streetAt(...at);
  if(!relaxed&&departure&&street.carriageway&&street.mappedCrossing===null) {
    for(const {id,p} of nearby(12)) {
      const price=walkLine(at,p,{crossing:-1});
      if(Number.isFinite(price)) {
        result.set(id,{path:[p],price,crossing:-walkingData().links.length-1});
        break;
      }
    }
    return result;
  }
  for(const {id,p} of nearby(4)) {
    const price=line(at,p);
    if(Number.isFinite(price))result.set(id,{path:[p],price});
    if(result.size===10)break;
  }
  if(result.size)return result;
  // Exact-position connectors cover gaps between building outlines that are
  // too narrow to contain the center of a full two-meter cell.
  const attempted=[];
  for(const {id,p,dist} of nearby(14)) {
    if(attempted.some(q=>distance(q,p)<.76))continue;
    attempted.push(p);
    const route=localGroundPath(xy(at),xy(p),open,dist<3?.08:.16).map(point);
    if(route.length) {
      let prior=at,price=0;
      for(const next of route){price+=line(prior,next);prior=next;}
      result.set(id,{path:route,price});
    }
    if(result.size>=3||attempted.length>=8)break;
  }
  return result;
}

function crossingAt(a,b,relaxed) {
  const count=Math.max(1,Math.ceil(distance(a,b)/.15));
  let mapped=null;
  for(let i=0;i<=count;i++) {
    const street=streetAt(a[0]+(b[0]-a[0])*i/count,a[1]+(b[1]-a[1])*i/count);
    if(!street.carriageway)continue;
    if(relaxed&&street.mappedCrossing===null)return -1;
    mapped??=street.mappedCrossing;
    if(!relaxed&&mapped!==null)return mapped;
  }
  return mapped;
}

function smoothRun(points,path,{joining=false,relaxed=false}={}) {
  const costs=points.map((p,i)=>i?walkLine(points[i-1],p,{crossing:relaxed?-1:null}):0);
  const crossing=points.map((p,i)=>i?crossingAt(points[i-1],p,relaxed):null);
  for(let i=0;i+1<points.length;) {
    let last=i+1;
    if(crossing[last]===null) {
      let price=costs[last],end=last;
      while(end+1<points.length&&end<i+24&&crossing[end+1]===null)price+=costs[++end];
      for(let j=end;j>last;j--) {
        const direct=walkLine(points[i],points[j]);
        if(direct<=price*1.05+.04&&crossingAt(points[i],points[j])===null){last=j;break;}
        price-=costs[j];
      }
    }
    path.push({...xy(points[last]),motion:'foot',crossing:crossing[last],joining});
    i=last;
  }
}

export function walkingGridPlan(start,end) {
  const a=point(start),b=point(end);
  if(!walkingData()||!inBounds(a)||!inBounds(b)||terrainObstacle(...a))return {complete:false,path:[]};
  const preferred=planGrid(a,b,false);
  if(preferred.complete||terrainObstacle(...b))return preferred;
  // Some open plots meet the road but have no connection in OSM's pedestrian
  // network. Reuse the physical grid, with a high cost for carriageway cells.
  const fallback=planGrid(a,b,true);
  const gap=({path})=>distance(path.length?point(path.at(-1)):a,b);
  return fallback.complete||gap(fallback)<gap(preferred)?fallback:preferred;
}

function expandedEdges(id,at,cells,edges,cache) {
  if(cache[id])return cache[id]&255;
  let mask=edges[id];
  const column=id%columns;
  for(let i=0;i<offsets.length;i++) {
    if(mask&(1<<i))continue;
    const x=column+offsets[i][0],next=id+offsetsById[i];
    if(x<0||x>=columns||!cells[next])continue;
    if(Number.isFinite(walkLine(at,pointAt(next),{crossing:-1})))mask|=1<<i;
  }
  cache[id]=256|mask;
  return mask;
}

function planGrid(a,b,relaxed) {
  const empty={complete:false,path:[]};
  const {cells,edges,portals,stamp,score,previous}=walkingGrid();
  const sources=endpointLinks(a,cells,edges,{departure:true,relaxed});
  if(!sources.size)return empty;
  const targets=terrainObstacle(...b)?new Map():endpointLinks(b,cells,edges,{relaxed});
  const version=++grid.run,queue=[],transitions=new Map();
  const goal=size;
  let endScore=Infinity,endParent=-1;
  const enter=(id,price,parent,crossing)=>{
    const cost=Math.fround(price);
    if(id===goal) {
      if(cost>=endScore)return;
      endScore=cost;endParent=parent;
      push(queue,{id,cost,priority:cost});
      return;
    }
    if(stamp[id]===version&&cost>=score[id])return;
    stamp[id]=version;score[id]=cost;previous[id]=parent;
    if(crossing)transitions.set(id,crossing);else transitions.delete(id);
    const x=left+(id%columns+.5)*step,z=back+(Math.floor(id/columns)+.5)*step;
    push(queue,{id,cost,priority:cost+Math.hypot(b[0]-x,b[1]-z)});
  };
  for(const [id,link] of sources)enter(id,link.price,-1);
  let closest=-1,gap=distance(a,b)-.35;
  let complete=false;
  while(queue.length) {
    const {id,cost}=pop(queue);
    if(id===goal){complete=true;break;}
    if(cost!==score[id])continue;
    const p=pointAt(id),remaining=distance(p,b);
    if(remaining<gap){gap=remaining;closest=id;}
    if(targets.has(id))enter(goal,cost+targets.get(id).price,id);
    const baseMask=edges[id],mask=relaxed?expandedEdges(id,p,cells,edges,grid.expanded):baseMask;
    const weight=weights[cells[id]];
    for(let k=0;k<8;k++)if(mask&(1<<k)) {
      const next=id+offsetsById[k];
      const price=baseMask&(1<<k)?directionCost[k]*(weight+weights[cells[next]])*.5:
        walkLine(p,pointAt(next),{crossing:-1});
      enter(next,cost+price,id);
    }
    for(const crossing of portals.get(id)??[])enter(crossing.to,cost+crossing.price,id,crossing);
  }
  const last=complete?endParent:closest;
  if(last<0)return empty;
  const order=[];
  for(let id=last;id!==-1;id=previous[id])order.push(id);
  order.reverse();
  const path=[];
  const entry=sources.get(order[0]);
  if(entry.crossing)path.push({...xy(entry.path[0]),motion:'foot',crossing:entry.crossing});
  else smoothRun([a,...entry.path],path,{joining:streetAt(...a).type==='outside',relaxed});
  let section=[pointAt(order[0])];
  for(const id of order.slice(1)) {
    const portal=transitions.get(id);
    if(portal) {
      smoothRun([...section,portal.a],path,{relaxed});
      path.push({...xy(portal.b),motion:'foot',crossing:portal.crossing});
      section=[portal.b];
    }
    section.push(pointAt(id));
  }
  if(complete)section.push(...targets.get(last).path.toReversed().slice(1),b);
  smoothRun(section,path,{relaxed});
  return {complete,path};
}
