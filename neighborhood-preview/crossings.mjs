import { distance, onSegment } from './osm-navigation.mjs';
import { streetLayout } from './street-layout.mjs';
import { crossingMarkings } from './crossing-markings.mjs';
import signals from './osm-data/signals.json' with {type:'json'};

const cellSize=6;
const index=new Map();
const crossingWays=streetLayout.filter(way=>way.surface==='crossing'&&way.walk);
const offset=(origin,axis,t)=>[origin[0]+axis[0]*t,origin[1]+axis[1]*t];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const subtract=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const cell=value=>Math.floor(value/cellSize);
const key=(x,z)=>x+'/'+z;

function projection(crossing,p) {
  const delta=subtract(p,crossing.a);
  return [dot(delta,crossing.axis),dot(delta,crossing.normal)];
}

function spanOf(way) {
  const a=way.line[0],b=way.line.at(-1),length=distance(a,b);
  if (length<.24) return null;
  const axis=subtract(b,a).map(value=>value/length);
  return {a,b,axis,normal:[-axis[1],axis[0]],length,grade:way.grade,marked:way.marked,width:way.width,simulated:!!way.simulated};
}

function includesFragment(crossing,fragment) {
  if (fragment.grade!==crossing.grade||Math.abs(dot(fragment.axis,crossing.axis))<.93) return false;
  const [x,y]=projection(crossing,fragment.a),[end,edge]=projection(crossing,fragment.b);
  if (Math.max(Math.abs(y),Math.abs(edge))>.48) return false;
  return Math.max(x,end)>=crossing.start-.65&&Math.min(x,end)<=crossing.end+.65;
}

// One OSM crossing can be split where the mapped carriageway or cycleway
// meets it. Fit one strip through the aligned parts and index that same strip
// for player warnings, foot traffic and vehicle yielding.
const groups=[],groupBins=new Map();
function binsOf(a,b) {
  const keys=[];
  for(let x=cell(Math.min(a[0],b[0])-1);x<=cell(Math.max(a[0],b[0])+1);x++) {
    for(let z=cell(Math.min(a[1],b[1])-1);z<=cell(Math.max(a[1],b[1])+1);z++)keys.push(key(x,z));
  }
  return keys;
}
function indexGroup(group,id) {
  const keys=binsOf(offset(group.a,group.axis,group.start),offset(group.a,group.axis,group.end));
  for(const tag of keys) {
    if(!groupBins.has(tag))groupBins.set(tag,new Set());
    groupBins.get(tag).add(id);
  }
}
for (const item of crossingWays.map(spanOf).filter(Boolean).sort((a,b)=>b.length-a.length)) {
  const candidates=new Set();
  for(const tag of binsOf(item.a,item.b))for(const id of groupBins.get(tag)??[])candidates.add(id);
  const groupId=[...candidates].sort((a,b)=>a-b).find(id=>includesFragment(groups[id],item));
  if (groupId===undefined) {
    groups.push({...item,start:0,end:item.length});
    indexGroup(groups.at(-1),groups.length-1);
    continue;
  }
  const group=groups[groupId];
  const [u]=projection(group,item.a),[v]=projection(group,item.b);
  group.start=Math.min(group.start,u,v);
  group.end=Math.max(group.end,u,v);
  group.width=Math.max(group.width,item.width);
  group.marked ||= item.marked;
  group.simulated &&= item.simulated;
  indexGroup(group,groupId);
}

function registerCrossing(value) {
  const {corners}=value;
  const xs=corners.map(p=>p[0]),zs=corners.map(p=>p[1]);
  for (let x=cell(Math.min(...xs)-.28);x<=cell(Math.max(...xs)+.28);x++) {
    for (let z=cell(Math.min(...zs)-.28);z<=cell(Math.max(...zs)+.28);z++) {
      const k=key(x,z);
      if (!index.has(k)) index.set(k,[]);
      index.get(k).push(value);
    }
  }
  return value;
}

export const crossings=groups.map((group,id)=>{
  const a=offset(group.a,group.axis,group.start-.13),b=offset(group.a,group.axis,group.end+.13);
  const length=distance(a,b),halfWidth=Math.max(.44,Math.min(.67,group.width*.56));
  const corners=[offset(a,group.normal,halfWidth),offset(b,group.normal,halfWidth),
    offset(b,group.normal,-halfWidth),offset(a,group.normal,-halfWidth)];
  const signal=!group.simulated&&group.grade===0?signals.findIndex(p=>distance(p,onSegment(p,a,b).point)<2.1):-1;
  return registerCrossing({id,a,b,length,halfWidth,axis:group.axis,normal:group.normal,grade:group.grade,signal,
    marked:group.marked&&length>=.85,simulated:group.simulated,corners,center:offset(a,group.axis,length/2)});
});

// Some mapped crossing points have no crossing way. The paint still gets
// protection and yields at the same grade in the game.
for(const marking of crossingMarkings) {
  const {center,along,left,right,grade,depth,outline:corners}=marking;
  const axis=[-along[1],along[0]],a=offset(center,axis,left),b=offset(center,axis,right);
  if(crossingsAt(...center,grade,depth).some(crossing=>
    Math.abs(dot(crossing.axis,axis))>=.90&&corners.every(point=>{
      const [u,v]=projection(crossing,point);
      return u>=0&&u<=crossing.length&&Math.abs(v)<=crossing.halfWidth;
    })))continue;
  const signal=grade===0?signals.findIndex(p=>distance(p,onSegment(p,a,b).point)<2.1):-1;
  crossings.push(registerCrossing({id:crossings.length,a,b,length:right-left,halfWidth:depth,axis,
    normal:along,grade,signal,marked:true,simulated:false,corners,center:offset(a,axis,(right-left)/2)}));
}

export function crossingsAt(x,z,grade=0,margin=0) {
  const p=[x,z];
  return (index.get(key(cell(x),cell(z)))??[]).filter(crossing=>{
    if (grade!==crossing.grade) return false;
    const [u,v]=projection(crossing,p);
    return u>=-margin&&u<=crossing.length+margin&&Math.abs(v)<=crossing.halfWidth+margin;
  });
}

function laneSegments(route,project) {
  if (!project) return route.segments;
  const result=[];
  for (const {from,to,start,span} of route.segments) {
    const dx=(to[0]-from[0])/span,dz=(to[1]-from[1])/span;
    const steps=Math.ceil(span/.48),step=span/steps;
    const position=d=>{
      const at={x:from[0]+dx*d,z:from[1]+dz*d,dx,dz};
      const lane=project(at)??at;
      return [lane.x,lane.z];
    };
    let last=position(0);
    for (let i=1;i<=steps;i++) {
      const next=position(i*step);
      result.push({from:last,to:next,start:start+(i-1)*step,span:step});
      last=next;
    }
  }
  return result;
}

export function crossingGates(route,grade=0,project) {
  const gates=[];
  for (const {from,to,start,span} of laneSegments(route,project)) {
    const seen=new Set();
    for(let x=cell(Math.min(from[0],to[0]));x<=cell(Math.max(from[0],to[0]));x++) {
      for(let z=cell(Math.min(from[1],to[1]));z<=cell(Math.max(from[1],to[1]));z++) {
        for (const crossing of index.get(key(x,z))??[]) {
          if (seen.has(crossing.id)||crossing.grade!==grade) continue;
          seen.add(crossing.id);
          const gate=crossingInterval(crossing,from,to);
          if (gate) gates.push({id:crossing.id,min:start+gate[0]*span,max:start+gate[1]*span});
        }
      }
    }
  }
  // Consecutive road segments can cut through the same crossing strip.
  const union=[];
  for (const gate of gates.sort((a,b)=>a.min-b.min)) {
    const prior=union.findLast(entry=>entry.id===gate.id&&gate.min<=entry.max+.025);
    if (prior) prior.max=Math.max(prior.max,gate.max);
    else union.push(gate);
  }
  return union;
}

function crossingInterval(crossing,from,to) {
  const a=projection(crossing,from),b=projection(crossing,to);
  let enter=0,exit=1;
  const bounds=[[0,crossing.length],[-crossing.halfWidth,crossing.halfWidth]];
  for (const [i,[lower,upper]] of bounds.entries()) {
    const v=b[i]-a[i];
    if (Math.abs(v)<1e-7) {
      if (a[i]<lower||a[i]>upper) return null;
      continue;
    }
    const p=(lower-a[i])/v,q=(upper-a[i])/v;
    enter=Math.max(enter,Math.min(p,q));
    exit=Math.min(exit,Math.max(p,q));
    if (enter>=exit) return null;
  }
  return [enter,exit];
}

export function occupiedCrossings(people) {
  const result=new Set();
  for (const {x,z,grade=0} of people) for (const crossing of crossingsAt(x,z,grade)) result.add(crossing.id);
  return result;
}

export function yieldDistance(current,desired,gates,occupied,halfLength) {
  const direction=Math.sign(desired-current);
  if (!direction||!occupied.size) return desired;
  let stop=Infinity;
  const here=current*direction;
  for (const gate of gates) {
    if (!occupied.has(gate.id)) continue;
    const entry=direction>0 ? gate.min : -gate.max;
    if (here+halfLength>entry+.02) continue;
    const limit=entry-halfLength-.32;
    stop=Math.min(stop,Math.max(here,limit));
  }
  if (Number.isFinite(stop)) {
    // Leave the previous crosswalk clear if there is too little room to wait
    // between two adjacent crossings at the junction.
    const ordered=direction>0 ? gates.toReversed() : gates;
    for (const gate of ordered) {
      const entry=direction>0 ? gate.min : -gate.max;
      const exit=direction>0 ? gate.max : -gate.min;
      if (here+halfLength>entry+.02||stop+halfLength<=entry+.02||stop-halfLength>=exit-.02) continue;
      stop=Math.max(here,entry-halfLength-.32);
    }
  }
  return Math.min(desired*direction,stop)*direction;
}
