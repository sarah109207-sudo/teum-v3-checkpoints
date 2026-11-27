import { distance, onSegment, osm } from './osm-navigation.mjs';
import railCrossingApproaches from './osm-data/rail-crossing-approaches.json' with {type:'json'};

export const waterWidth=1.35, railWidth=.84;
const cellSize=8;
const key=(x,z)=>Math.floor(x/cellSize)+'/'+Math.floor(z/cellSize);
const solids=new Map(), layers=new Map(), passages=new Map();

function insert(grid,shape) {
  const [minX,minZ,maxX,maxZ]=shape.bounds;
  for(let x=Math.floor(minX/cellSize);x<=Math.floor(maxX/cellSize);x++) {
    for(let z=Math.floor(minZ/cellSize);z<=Math.floor(maxZ/cellSize);z++) {
      const id=x+'/'+z;
      if(!grid.has(id))grid.set(id,[]);
      grid.get(id).push(shape);
    }
  }
}

function ringShape(kind,ring) {
  const xs=ring.map(p=>p[0]), zs=ring.map(p=>p[1]);
  return {kind,ring,bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]};
}

function addLine(grid,kind,line,width) {
  const radius=width/2;
  for(let i=1;i<line.length;i++) {
    const a=line[i-1],b=line[i];
    if(distance(a,b)<.001)continue;
    insert(grid,{kind,a,b,radius,bounds:[
      Math.min(a[0],b[0])-radius,Math.min(a[1],b[1])-radius,
      Math.max(a[0],b[0])+radius,Math.max(a[1],b[1])+radius,
    ]});
  }
}

function hasPoint(shape,x,z) {
  const [minX,minZ,maxX,maxZ]=shape.bounds;
  if(x<minX||x>maxX||z<minZ||z>maxZ)return false;
  if(!shape.ring) {
    const at=onSegment([x,z],shape.a,shape.b).point;
    return Math.hypot(at[0]-x,at[1]-z)<shape.radius;
  }
  let inside=false;
  const ring=shape.ring;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [ax,az]=ring[i], [bx,bz]=ring[j];
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
  }
  return inside;
}

for(const [,meters,,ring] of osm.buildings) {
  const roof=Math.max(.37,meters*.24);
  insert(solids,{...ringShape('wall',ring),cameraHeight:roof+.33});
}
for(const ring of osm.waterAreas)insert(solids,ringShape('water',ring));
for(const line of osm.waters)addLine(solids,'water',line,waterWidth);
for(const line of osm.rails)addLine(solids,'rail',line,railWidth);
for(const [,width,grade,line] of osm.roads)if(grade)addLine(passages,grade,line,width);
for(const [,width,line] of railCrossingApproaches)addLine(passages,0,line,width);
for(const [kind,ring] of osm.terrain??[])insert(layers,ringShape(kind,ring));

export function registerFlowerbed(ring) {
  insert(layers,ringShape('flowerbed',ring));
}

const surfacePriority={grass:0,dirt:1,field:2,parking:3,flowerbed:4};
export function groundSurface(x,z,paved=false) {
  let best=paved?'paved':'grass', rank=paved?3:0;
  for(const shape of layers.get(key(x,z))??[]) {
    const weight=surfacePriority[shape.kind];
    if(weight>rank&&hasPoint(shape,x,z)){best=shape.kind;rank=weight;}
  }
  return best;
}

function canCross(kind,x,z,near=passages.get(key(x,z))??[]) {
  return near.some(shape=>(kind==='rail'||shape.kind>0)&&hasPoint(shape,x,z));
}

export function terrainObstacle(x,z) {
  const nearby=solids.get(key(x,z))??[];
  for(const shape of nearby) {
    if(hasPoint(shape,x,z)&&(shape.kind==='wall'||!canCross(shape.kind,x,z)))return shape.kind;
  }
  return '';
}

export function cameraInsideBuilding(x,y,z,radius=.23) {
  const center=[x,z],rings=new Set();
  for(let a=Math.floor((x-radius)/cellSize);a<=Math.floor((x+radius)/cellSize);a++)
    for(let b=Math.floor((z-radius)/cellSize);b<=Math.floor((z+radius)/cellSize);b++)
      for(const shape of solids.get(a+'/'+b)??[])if(shape.kind==='wall'&&y<shape.cameraHeight)rings.add(shape);
  for(const shape of rings) {
    const [l,b,r,f]=shape.bounds;
    if(x<l-radius||x>r+radius||z<b-radius||z>f+radius)continue;
    if(hasPoint(shape,x,z))return true;
    const ring=shape.ring;
    for(let index=0;index<ring.length;index++) {
      const near=onSegment(center,ring[index],ring[(index+1)%ring.length]).point;
      if(Math.hypot(x-near[0],z-near[1])<radius)return true;
    }
  }
  return false;
}

function segmentWalls(a,b,local) {
  const vx=b[0]-a[0],vz=b[1]-a[1];
  for(const shape of local) {
    if(!shape.ring||shape.kind!=='wall')continue;
    if(hasPoint(shape,...a)||hasPoint(shape,...b))return true;
    for(let i=0;i<shape.ring.length;i++) {
      const [x,z]=shape.ring[i], [nx,nz]=shape.ring[(i+1)%shape.ring.length];
      const dx=nx-x,dz=nz-z, den=vx*dz-vz*dx;
      if(Math.abs(den)<1e-8)continue;
      const t=((x-a[0])*dz-(z-a[1])*dx)/den, s=((x-a[0])*vz-(z-a[1])*vx)/den;
      if(t>1e-7&&t<1&&s>=0&&s<=1)return true;
    }
  }
  return false;
}

function solidsBetween(a,b) {
  const shapes=new Set();
  for(let x=Math.floor(Math.min(a[0],b[0])/cellSize);x<=Math.floor(Math.max(a[0],b[0])/cellSize);x++) {
    for(let z=Math.floor(Math.min(a[1],b[1])/cellSize);z<=Math.floor(Math.max(a[1],b[1])/cellSize);z++) {
      for(const shape of solids.get(x+'/'+z)??[])shapes.add(shape);
    }
  }
  return shapes;
}

export function wallBetween(a,b) {
  return segmentWalls(a,b,solidsBetween(a,b));
}

export function obstructionBetween(a,b) {
  const len=distance(a,b);
  if(len<=cellSize) {
    const shapes=solidsBetween(a,b);
    if(!shapes.size)return '';
    if(segmentWalls(a,b,shapes))return 'wall';
  } else {
    const steps=Math.ceil(len/cellSize);
    for(let i=0;i<steps;i++) {
      const at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      const blocked=obstructionBetween(at(i/steps),at((i+1)/steps));
      if(blocked)return blocked;
    }
    return '';
  }
  const steps=Math.max(1,Math.ceil(len/.12));
  for(let i=0;i<=steps;i++) {
    const t=i/steps, blocked=terrainObstacle(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
    if(blocked)return blocked;
  }
  return '';
}

export function terrainStep(x,z,dx,dz) {
  const from=[x,z], to=[x+dx,z+dz], blocked=obstructionBetween(from,to);
  if(!blocked)return {x:to[0],z:to[1],blocked};
  const sideways=dx&&dz ? [[x+dx,z],[x,z+dz]].sort((a,b)=>distance(from,b)-distance(from,a)) : [];
  for(const point of sideways)if(!obstructionBetween(from,point))return {x:point[0],z:point[1],blocked};
  if(distance(from,to)<.002)return {x,z,blocked};
  let low=0,high=1;
  for(let i=0;i<12;i++) {
    const middle=(low+high)/2, point=[x+dx*middle,z+dz*middle];
    if(obstructionBetween(from,point))high=middle;
    else low=middle;
  }
  return {x:x+dx*low,z:z+dz*low,blocked};
}

export function nearestOpen(point) {
  if(!terrainObstacle(point.x,point.z))return point;
  for(let radius=.10;radius<=8;radius+=.14) {
    for(let i=0;i<24;i++) {
      const angle=i/24*Math.PI*2, x=point.x+Math.cos(angle)*radius,z=point.z+Math.sin(angle)*radius;
      if(!terrainObstacle(x,z))return {x,z};
    }
  }
  return null;
}
