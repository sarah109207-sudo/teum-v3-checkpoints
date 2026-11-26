import { localGroundPath,onSegment } from './osm-navigation.mjs';

const step=.40;
const WALK=1,ROAD=2,BLOCKED=3;
function inside(x,z,poly) {
  let contained=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const [a,b]=poly[i],[c,d]=poly[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)contained=!contained;
  }
  return contained;
}

export function seoulGrid({bounds,roads,buildings,terrain,sites}) {
  const [left,back,right,front]=bounds;
  const cols=Math.ceil((right-left)/step),rows=Math.ceil((front-back)/step);
  const cells=new Uint8Array(cols*rows).fill(WALK);
  const point=(col,row)=>[left+(col+.5)*step,back+(row+.5)*step];
  const visit=(minX,minZ,maxX,maxZ,paint)=>{
    const firstX=Math.max(0,Math.floor((minX-left)/step)),lastX=Math.min(cols-1,Math.floor((maxX-left)/step));
    const firstZ=Math.max(0,Math.floor((minZ-back)/step)),lastZ=Math.min(rows-1,Math.floor((maxZ-back)/step));
    for(let row=firstZ;row<=lastZ;row++)for(let col=firstX;col<=lastX;col++)paint(col+row*cols,...point(col,row));
  };
  for(const surface of ['road','foot','crossing'])for(const [,wide,kind,,line] of roads) {
    if(kind!==surface)continue;
    const width=wide/2;
    for(let i=1;i<line.length;i++) {
      const a=line[i-1],b=line[i];
      visit(Math.min(a[0],b[0])-width,Math.min(a[1],b[1])-width,Math.max(a[0],b[0])+width,Math.max(a[1],b[1])+width,(id,x,z)=>{
        const q=onSegment([x,z],a,b).point;
        if(Math.hypot(x-q[0],z-q[1])<width)cells[id]=surface==='road'?ROAD:WALK;
      });
    }
  }
  const polygons=[...buildings.map(row=>row[4]),...terrain.filter(([kind])=>kind==='water').map(row=>row[1])];
  for(const poly of polygons) {
    const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]),pad=.24;
    visit(Math.min(...xs)-pad,Math.min(...zs)-pad,Math.max(...xs)+pad,Math.max(...zs)+pad,(id,x,z)=>{
      if(inside(x,z,poly)||poly.some((p,i)=>{
        const q=onSegment([x,z],p,poly[(i+1)%poly.length]).point;
        return Math.hypot(x-q[0],z-q[1])<pad;
      }))cells[id]=BLOCKED;
    });
  }
  function at(x,z) {
    if(x<left||z<back||x>=right||z>=front)return BLOCKED;
    return cells[Math.floor((x-left)/step)+Math.floor((z-back)/step)*cols];
  }
  function nearest(x,z,foot=false) {
    x=Math.max(left+step,Math.min(right-step,x));
    z=Math.max(back+step,Math.min(front-step,z));
    if(foot?at(x,z)===WALK:at(x,z)!==BLOCKED)return {x,z};
    let best=null,length=Infinity;
    visit(x-10,z-10,x+10,z+10,(id,a,b)=>{
      if(foot?cells[id]!==WALK:cells[id]===BLOCKED)return;
      const dist=Math.hypot(a-x,b-z);
      if(dist<length){length=dist;best={x:a,z:b};}
    });
    return best;
  }
  const anchors=Object.fromEntries(Object.entries(sites).map(([id,site])=>[id,{...site,...nearest(site.x,site.z,true)}]));
  const blocked=(a,b,stayOffRoad=false)=>{
    const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(step*.46)));
    for(let i=0;i<=steps;i++) {
      const cell=at(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps);
      if(cell===BLOCKED||stayOffRoad&&cell===ROAD)return true;
    }
    return false;
  };
  function route(from,to) {
    const start=nearest(from.x,from.z),end=nearest(to.x,to.z);
    if(!start||!end)return [];
    if(at(start.x,start.z)!==ROAD&&at(end.x,end.z)!==ROAD) {
      const preferred=localGroundPath(start,end,(a,b)=>blocked(a,b,true),step,34);
      if(preferred.length)return preferred;
    }
    return localGroundPath(start,end,blocked,step,160);
  }
  return {anchors,nearest,route,blocked};
}
