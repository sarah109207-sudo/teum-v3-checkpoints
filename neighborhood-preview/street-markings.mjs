import { crossingsAt } from './crossings.mjs';
import { distance, onSegment } from './osm-navigation.mjs';
import { streetLayout } from './street-layout.mjs';

const arterial=new Set(['primary','secondary','tertiary']);
const cellSize=6;
const cells=new Map();
const key=(x,z)=>Math.floor(x/cellSize)+'/'+Math.floor(z/cellSize);
const direction=(a,b,length)=>[(b[0]-a[0])/length,(b[1]-a[1])/length];
const move=(a,[x,z],distance)=>[a[0]+x*distance,a[1]+z*distance];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];

const ways=streetLayout.filter(way=>way.surface==='road').map(way=>{
  const segments=way.line.slice(1).flatMap((b,i)=>{
    const a=way.line[i],length=distance(a,b);
    return length>.02 ? [{a,b,length,dir:direction(a,b,length)}] : [];
  });
  return {...way,segments,length:segments.reduce((sum,item)=>sum+item.length,0)};
}).sort((a,b)=>b.length-a.length);

for (const [rank,way] of ways.entries()) {
  for (const segment of way.segments) {
    const {a,b}=segment;
    for(let x=Math.floor((Math.min(a[0],b[0])-2.5)/cellSize);x<=Math.floor((Math.max(a[0],b[0])+2.5)/cellSize);x++) {
      for(let z=Math.floor((Math.min(a[1],b[1])-2.5)/cellSize);z<=Math.floor((Math.max(a[1],b[1])+2.5)/cellSize);z++) {
        const k=x+'/'+z;
        if (!cells.has(k)) cells.set(k,[]);
        cells.get(k).push({way,segment,rank});
      }
    }
  }
}

function paintedPoint(p,dir,way,rank) {
  if (crossingsAt(...p,way.grade,.26).length) return null;
  let parallel=null;
  for (const other of cells.get(key(...p))??[]) {
    if (other.way===way||other.way.grade!==way.grade) continue;
    const {point:q,t}=onSegment(p,other.segment.a,other.segment.b);
    const d=distance(p,q),alignment=dot(dir,other.segment.dir);
    if (d<Math.min(1.04,other.way.width*.35+.12)&&Math.abs(alignment)<.79) return null;
    const divided=way.oneway&&other.way.oneway&&alignment*way.oneway*other.way.oneway<-.96;
    if (!divided||other.way.link||!arterial.has(other.way.kind)||t<=0||t>=1||d>Math.min(2.36,way.width*.65)) continue;
    if (other.rank<rank) return null;
    if (!parallel||d<parallel.d) parallel={q,d};
  }
  const center=parallel ? [(p[0]+parallel.q[0])*.5,(p[1]+parallel.q[1])*.5] : p;
  return crossingsAt(...center,way.grade,.26).length ? null : center;
}

export const centerlines=ways.flatMap((way,rank)=>{
  if (!arterial.has(way.kind)||way.link||way.length<10) return [];
  const runs=[];
  let points=[],length=0;
  const finish=()=>{
    if (points.length>1&&length>=2.2) runs.push({line:points,grade:way.grade});
    points=[];length=0;
  };
  for (const {a,dir,length:span} of way.segments) {
    const count=Math.max(1,Math.ceil(span/.42));
    for (let step=0;step<=count;step++) {
      const p=paintedPoint(move(a,dir,step/count*span),dir,way,rank);
      if (!p) {finish();continue;}
      const previous=points.at(-1),gap=previous ? distance(previous,p) : 0;
      if (gap>.80) finish();
      if (!points.length||gap>.02) {
        if (points.length) length+=gap;
        points.push(p);
      }
    }
  }
  finish();
  return runs;
});
