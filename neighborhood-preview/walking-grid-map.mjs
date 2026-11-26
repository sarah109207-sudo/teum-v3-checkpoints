import { crossings,crossingsAt } from './crossings.mjs';
import { distance,onSegment,osm,worldBounds } from './osm-navigation.mjs';
import { streetAt } from './street-access.mjs';
import { streetLayout } from './street-layout.mjs';
import { groundSurface,obstructionBetween,terrainObstacle } from './terrain.mjs';

export const tile={blocked:0,foot:1,ground:2,grass:3,crossing:4,road:5};
export const weights=[Infinity,1,2,3,1,50];
export const walkable=kind=>kind>0&&kind!==tile.road;
export const step=2*osm.scale;
export const {left,back,right,front}=worldBounds;
export const columns=Math.ceil((right-left)/step),rows=Math.ceil((front-back)/step),size=columns*rows;
export const cellAt=(x,z)=>Math.floor((z-back)/step)*columns+Math.floor((x-left)/step);
export const pointAt=i=>[left+(i%columns+.5)*step,back+(Math.floor(i/columns)+.5)*step];
export const inBounds=([x,z])=>x>=left&&x<right&&z>=back&&z<front;
export const offsets=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
const tileOffset=offsets.map(([x,z])=>x+z*columns);
export const offsetsById=tileOffset;

function classify(x,z,street) {
  if(street.mappedCrossing!==null)return tile.crossing;
  if(street.carriageway)return tile.road;
  if(street.sidewalk||street.pedestrian&&street.type!=='crossing')return tile.foot;
  const ground=groundSurface(x,z,street.type!=='outside');
  return ground==='grass'||ground==='flowerbed'?tile.grass:tile.ground;
}

export function walkLine(a,b,{crossing=null}={}) {
  if(!inBounds(a)||!inBounds(b)||obstructionBetween(a,b))return Infinity;
  const span=distance(a,b),n=Math.max(1,Math.ceil(span/.17));
  let weight=0;
  for(let i=0;i<=n;i++) {
    const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n,street=streetAt(x,z);
    const type=classify(x,z,street);
    if(type===tile.road&&(crossing===null||crossing>=0&&
        !crossingsAt(x,z,street.roadGrade,.42).some(item=>item.id===crossing)))return Infinity;
    weight+=weights[type];
  }
  return span*weight/(n+1);
}

// Propagate each mapped crossing along the same road. Shared endpoints join
// OSM ways with the same road class and level across the compressed map.
const roadKey=(way,p)=>`${way.grade}/${way.kind}/${p[0]}/${p[1]}`;
const segmentKey=(a,b)=>`${a[0]},${a[1]}/${b[0]},${b[1]}`;
const sameWay=(a,b)=>a===b||a.grade===b.grade&&a.kind===b.kind&&
  (a.line[0]===b.line[0]||a.line[0]===b.line.at(-1)||a.line.at(-1)===b.line[0]||a.line.at(-1)===b.line.at(-1));

function crossingDistances(ways) {
  const ends=new Map(),segments=new Map(),links=[],nearest=[],queues=Array.from({length:202},()=>[]);
  const limit=100*osm.scale;
  function put(key,cost) {
    if(cost>limit||cost>=(nearest[key]??Infinity))return;
    nearest[key]=cost;
    queues[Math.floor(cost*10)].push([key,cost]);
  }
  for(const way of ways) {
    const pieces=new Map();segments.set(way,pieces);
    for(let i=1;i<way.line.length;i++) {
      const a=way.line[i-1],b=way.line[i],weight=distance(a,b);
      if(weight<.015)continue;
      const ka=links.length,kb=ka+1;
      links.push([[kb,weight]],[[ka,weight]]);
      const unit=[(b[0]-a[0])/weight,(b[1]-a[1])/weight];
      for(const [p,id,dx,dz] of [[a,ka,...unit],[b,kb,-unit[0],-unit[1]]]) {
        const key=roadKey(way,p);
        if(!ends.has(key))ends.set(key,[]);
        const joined=ends.get(key);
        for(const prior of joined)if(prior.way===way||dx*prior.dx+dz*prior.dz<-.62) {
          links[id].push([prior.id,0]);links[prior.id].push([id,0]);
        }
        joined.push({id,way,dx,dz});
      }
      pieces.set(segmentKey(a,b),{ka,kb,mapped:[]});
    }
  }
  for(const crossing of crossings) {
    if(crossing.simulated)continue;
    const road=streetAt(...crossing.center).road;
    if(!road||road.way.grade!==crossing.grade)continue;
    const {way,a,b}=road,span=distance(a,b);
    if(Math.abs((b[0]-a[0])*crossing.axis[0]+(b[1]-a[1])*crossing.axis[1])>span*.68)continue;
    const center=onSegment(crossing.center,a,b).point;
    const segment=segments.get(way)?.get(segmentKey(a,b));
    if(!segment)continue;
    segment.mapped.push(center);
    put(segment.ka,distance(center,a));put(segment.kb,distance(center,b));
  }
  for(const queue of queues)for(const [node,dist] of queue) {
    if(dist!==nearest[node])continue;
    for(const [next,length] of links[node])put(next,dist+length);
  }
  return (way,a,b,p)=>{
    const s=segments.get(way)?.get(segmentKey(a,b));
    return s&&((nearest[s.ka]??Infinity)+distance(a,p)<=limit||(nearest[s.kb]??Infinity)+distance(b,p)<=limit||
      s.mapped.some(center=>distance(center,p)<=limit));
  };
}

export function buildCrossingLinks(cells) {
  const roads=streetLayout.filter(way=>way.surface==='road');
  const hasNearbyCrossing=crossingDistances(roads),links=new Map();
  function add(center,axis,road,crossing) {
    if(!road||!inBounds(center)||terrainObstacle(...center))return;
    const across=t=>[center[0]+axis[0]*t,center[1]+axis[1]*t];
    function approach(side) {
      const reach=road.way.width*.58+1.8;
      for(let d=.14;d<=reach;d+=.14) {
        const p=across(d*side),at=streetAt(...p);
        if(!inBounds(p)||terrainObstacle(...p))return null;
        if(at.carriageway&&at.road&&crossing<0&&!sameWay(at.road.way,road.way))return null;
        if(at.carriageway)continue;
        const cell=cellAt(...p);
        if(!walkable(cells[cell]))continue;
        if(!Number.isFinite(walkLine(pointAt(cell),p)))continue;
        return {cell,p};
      }
      return null;
    }
    const from=approach(-1),to=approach(1);
    if(!from||!to||from.cell===to.cell||!Number.isFinite(walkLine(from.p,to.p,{crossing})))return;
    const geometricLength=distance(from.p,to.p);
    if(crossing<0&&geometricLength>road.way.width+.85)return;
    const key=[from.cell,to.cell].sort((a,b)=>a-b).join('/');
    if(!links.has(key)||links.get(key)[2]<0&&crossing>=0)links.set(key,[from.cell,to.cell,crossing,...from.p,...to.p]);
  }
  for(const crossing of crossings) {
    if(crossing.simulated)continue;
    const road=streetAt(...crossing.center).road;
    if(road?.way.grade===crossing.grade)add(crossing.center,crossing.axis,road,crossing.id);
  }
  for(const way of roads)for(let i=1;i<way.line.length;i++) {
    const a=way.line[i-1],b=way.line[i],span=distance(a,b);
    const count=Math.ceil(span/1.05);
    const axis=[(a[1]-b[1])/span,(b[0]-a[0])/span];
    for(let j=0;j<count;j++) {
      const t=(j+.5)/count,center=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      if(!inBounds(center)||hasNearbyCrossing(way,a,b,center))continue;
      const at=streetAt(...center);
      if(at.road?.way!==way||!at.carriageway)continue;
      add(center,axis,at.road,-1);
    }
  }
  return [...links.values()];
}

export function buildWalkingGrid() {
  const cells=new Uint8Array(size),edges=new Uint8Array(size);
  for(let id=0;id<size;id++) {
    const p=pointAt(id);
    if(inBounds(p)&&!terrainObstacle(...p))cells[id]=classify(...p,streetAt(...p));
  }
  for(let id=0;id<size;id++) {
    if(!walkable(cells[id]))continue;
    const a=pointAt(id),column=id%columns;
    for(let direction=0;direction<4;direction++) {
      const x=column+offsets[direction][0],next=id+tileOffset[direction];
      if(x<0||x>=columns||!walkable(cells[next]))continue;
      const b=pointAt(next);
      if(!Number.isFinite(walkLine(a,b)))continue;
      edges[id]|=1<<direction;
      edges[next]|=1<<(direction+4);
    }
  }
  return {cells,edges,links:buildCrossingLinks(cells)};
}

export function packGrid(values) {
  const bytes=[];
  for(let start=0;start<values.length;) {
    const value=values[start];
    let end=start+1;
    while(values[end]===value)end++;
    let span=end-start;
    while(span>127){bytes.push((span&127)|128);span>>>=7;}
    bytes.push(span,value);
    start=end;
  }
  return Uint8Array.from(bytes);
}

export function unpackGrid(packed) {
  const bytes=atob(packed),values=new Uint8Array(size);
  let n=0;
  for(let i=0;i<bytes.length;) {
    let count=0,shift=0,value;
    do {value=bytes.charCodeAt(i++);count|=(value&127)<<shift;shift+=7;}while(value&128);
    values.fill(bytes.charCodeAt(i++),n,n+count);
    n+=count;
  }
  if(n!==size)throw new Error('Invalid walking grid');
  return values;
}
