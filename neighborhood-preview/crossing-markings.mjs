import nodes from './osm-data/crossing-nodes.json' with {type:'json'};

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const unit=vector=>{const span=Math.hypot(...vector);return vector.map(value=>value/span);};
const perpendicular=([x,z])=>[-z,x];
const at=(center,along,across,u,v)=>[center[0]+along[0]*u+across[0]*v,center[1]+along[1]*u+across[1]*v];

function rectangle(center,along,min,max,left,right) {
  const across=perpendicular(along);
  return [[min,left],[max,left],[max,right],[min,right]].map(([u,v])=>at(center,along,across,u,v));
}

export function area(ring) {
  return Math.abs(ring.reduce((sum,p,i)=>sum+cross(p,ring[(i+1)%ring.length]),0))/2;
}

// Intersect the paint with the actual modeled road strip, including at bends.
export function clipToRoad(ring,road) {
  for(let i=0;i<road.length&&ring.length;i++) {
    const a=road[i],edge=minus(road[(i+1)%road.length],a);
    const visible=[];
    for(let j=0;j<ring.length;j++) {
      const first=ring[j],next=ring[(j+1)%ring.length];
      const from=cross(edge,minus(first,a)),to=cross(edge,minus(next,a));
      if(from>=0)visible.push(first);
      if((from>=0)!==(to>=0)) {
        const t=from/(from-to);
        visible.push(first.map((value,k)=>value+(next[k]-value)*t));
      }
    }
    ring=visible;
  }
  return ring;
}

function candidate([id,center,grade,width,roadAxis,segments]) {
  const along=unit(roadAxis),depth=Math.min(.40,width*.27);
  const ownSpan=width*.5-.06;
  const roads=segments.map(([end,roadWidth])=>{
    const delta=minus(end,center),length=Math.hypot(...delta),axis=unit(delta),edge=roadWidth*.5-.035;
    // The rendered street ribbon has a 0.10-unit cap at adjoining segments.
    return rectangle(center,axis,-.085,length+.085,-edge,edge);
  });
  return {ids:[id],center,along,grade,depth,left:-ownSpan,right:ownSpan,roads,
    outline:rectangle(center,along,-depth,depth,-ownSpan,ownSpan)};
}

const overlapping=(a,b)=>a.grade===b.grade&&Math.hypot(...minus(a.center,b.center))<5
  &&area(clipToRoad(a.outline,b.outline))>.012;

function combine(target,source) {
  target.ids.push(...source.ids);
  // Multiple mapped nodes on adjacent carriageways can describe one crossing.
  // Continue the same bands across both roads and keep the island free of paint.
  if(Math.abs(dot(target.along,source.along))<.93
      ||Math.abs(dot(minus(target.center,source.center),target.along))>target.depth)return;
  const normal=perpendicular(target.along);
  const sides=source.outline.map(p=>dot(minus(p,target.center),normal));
  target.left=Math.min(target.left,...sides);
  target.right=Math.max(target.right,...sides);
  target.roads.push(...source.roads);
  target.outline=rectangle(target.center,target.along,-target.depth,target.depth,target.left,target.right);
}

export function buildCrossingMarkings(source) {
  const merged=[];
  for(const entry of source.map(candidate).sort((a,b)=>b.roads.length-a.roads.length)) {
    const existing=merged.find(marking=>overlapping(marking,entry));
    if(existing)combine(existing,entry);
    else merged.push(entry);
  }
  return merged.flatMap(marking=>{
    const {center,along,depth,left,right,roads}=marking;
    const width=right-left,count=Math.max(2,Math.round(width/.43));
    const pitch=width/count,polygons=[];
    for(let i=0;i<count;i++) {
      const start=left+(i+.22)*pitch;
      const stripe=rectangle(center,along,-depth,depth,start,start+pitch*.56);
      for(const road of roads) {
        const paint=clipToRoad(stripe,road);
        if(area(paint)>.008)polygons.push(paint);
      }
    }
    return polygons.length?[{...marking,polygons}]:[];
  });
}

export const crossingMarkings=buildCrossingMarkings(nodes);
