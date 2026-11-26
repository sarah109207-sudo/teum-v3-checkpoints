import { osm, distance, walkPoint } from './osm-navigation.mjs';
import { byPlace, places, campusBuildings, raisedPaths, raisedHeight } from './town.mjs';
import { batch as makeBatch, contains, midpoint, polygon as flatPolygon, quad, ribbon } from './clay-mesh.mjs';
import { describeBuilding, drawDetailed, drawFarWindows, drawShell, drawWallSection } from './clay-buildings.mjs';
import { campusFurniture, decorAlongRoads, greenVerge } from './osm-street-decor.mjs';
import { streetLayout } from './street-layout.mjs';
import { centerlines } from './street-markings.mjs';
import { railWidth, waterWidth } from './terrain.mjs';

export const tileSize=16;
const railHeight=z=>.17+2.9*Math.max(0,Math.min(1,(32-Math.abs(z-51))/15));
export const sectorSize=tileSize*2;
export const tileKey=(x,z,size=tileSize)=>Math.floor(x/size)+'/'+Math.floor(z/size);
export const mainPlaces=new Map([...(osm.publicNames??[]).map(([id,title])=>[id,{id:'public',title}]),...[...places,...campusBuildings].map(p=>[p.osmId,p])]);
export function createWorldGeometry(instance=false) {
  const tiles=new Map(),ground=[];
  function tileAt([x,z]) {
    const a=Math.floor(x/tileSize),b=Math.floor(z/tileSize),key=a+'/'+b;
    if(!tiles.has(key))tiles.set(key,{x:(a+.5)*tileSize,z:(b+.5)*tileSize,ground:makeBatch(),streetDecor:makeBatch(),
      records:[],details:[],signs:[],instances:[],flowerbeds:[]});
    return tiles.get(key);
  }
  function pieces(line,draw) {
    for(let i=1;i<line.length;i++) {
      const a=line[i-1],b=line[i],num=Math.max(1,Math.ceil(distance(a,b)/(tileSize*.72)));
      for(let j=0;j<num;j++) {
        const p=[a[0]+(b[0]-a[0])*j/num,a[1]+(b[1]-a[1])*j/num];
        const q=[a[0]+(b[0]-a[0])*(j+1)/num,a[1]+(b[1]-a[1])*(j+1)/num];
        draw(tileAt(midpoint(p,q)).ground,p,q);
      }
    }
  }
  const campusLand=[osm.landmarks.campus.outline,osm.landmarks.hongikCampus.outline];
  for(const ring of [...campusLand,...osm.waterAreas]) {
    const base=makeBatch();
    flatPolygon(base,ring,-.021,campusLand.includes(ring)?'#adc09e':'#9ebecc');
    ground.push(base);
  }
  const terrainColors={grass:'#a8bd8a',dirt:'#c7ae90',field:'#bba286',parking:'#b9b2a7',flowerbed:'#b69379'};
  const groundPatches=makeBatch();
  for(const [kind,ring] of osm.terrain??[])flatPolygon(groundPatches,ring,-.017,terrainColors[kind]);
  if(groundPatches.xyz.length)ground.push(groundPatches);
  for(const line of osm.waters)pieces(line,(batch,a,b)=>ribbon(batch,a,b,waterWidth,-.006,-.006,'#89aaa8',.10));
  for(const {kind,width,grade,line,surface} of streetLayout) {
    const arterial=['primary','secondary','tertiary'].includes(kind);
    const road=surface==='road';
    const bike=surface==='cycle'||surface==='edge-cycle';
    const pavement=surface==='sidewalk'||surface==='footpath';
    const y=grade>0 ? .13 : road ? .052 : surface==='crossing' ? .054 : bike ? .063 : .073;
    pieces(line,(batch,a,b)=>{
      const roadColor=arterial?'#969592':'#aba29c';
      if(road)ribbon(batch,a,b,width+.13,y-.019,y-.019,'#aaa297',.10);
      if(pavement)ribbon(batch,a,b,width+.14,y-.009,y-.009,'#c0ad91',.10);
      if(surface!=='crossing') ribbon(batch,a,b,width,y,y,
        bike?'#8da995':pavement?'#e3d0b4':roadColor,.10);
      // Line widths are scaled for play. At mapped overlaps the central
      // carriageway is visible above the edges of parallel paths.
      if(road&&grade===0) ribbon(batch,a,b,width*.80,.077,.077,roadColor,.09);
      const len=distance(a,b);
      if(len<.018)return;
      const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
      const campus=Math.hypot(a[0]-byPlace.campus.doorX,a[1]-byPlace.campus.doorZ)<42;
      if(grade===0&&(surface==='sidewalk'||(campus&&pavement)||bike)) {
        const p=(t,offset)=>[a[0]+dx*t-dz*offset,a[1]+dz*t+dx*offset];
        if(bike) {
          for(const side of [-1,1]) ribbon(batch,p(0,width*.44*side),p(len,width*.44*side),
            .035,y+.002,y+.002,'#c7d3aa',0);
        } else {
          for(let t=.4;t<len-.12;t+=.63) ribbon(batch,p(t,-width*.48),p(t,width*.48),.03,y+.002,y+.002,'#bea98e',0);
          if (width>1.04) ribbon(batch,p(0,.12),p(len,.12),.025,y+.002,y+.002,'#c2ae91',0);
        }
      }
    });
  }
  for (const {line,grade} of centerlines) {
    const y=grade>0 ? .135 : grade===0 ? .082 : .057;
    pieces(line,(buffer,a,b)=>ribbon(buffer,a,b,.052,y,y,'#d9bc87',.012));
  }
  for(const line of osm.rails)pieces(line,(batch,a,b)=>{
    const y=railHeight(a[1]),Y=railHeight(b[1]);
    ribbon(batch,a,b,railWidth,y-.08,Y-.08,'#a59683');
    const len=distance(a,b);
    if(!len)return;
    const [nx,nz]=[-(b[1]-a[1])/len,(b[0]-a[0])/len];
    for(const offset of [-.145,.145]) {
      ribbon(batch,[a[0]+nx*offset,a[1]+nz*offset],[b[0]+nx*offset,b[1]+nz*offset],.067,y+.062,Y+.062,'#4e5654');
    }
    for(let f=.22;f<len;f+=.54) {
      const t=f/len,u=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],h=y+(Y-y)*t;
      ribbon(batch,[u[0]-nx*.33,u[1]-nz*.33],[u[0]+nx*.33,u[1]+nz*.33],.09,h+.018,h+.018,'#786655',0);
    }
  });
  for(const {line,height,width} of raisedPaths) {
    const start=line[0],end=line.at(-1),len=distance(start,end),nx=-(end[1]-start[1])/len,nz=(end[0]-start[0])/len;
    for(let t=0;t<len;t+=.95) {
      const pt=s=>[start[0]+(end[0]-start[0])*s/len,start[1]+(end[1]-start[1])*s/len];
      const a=pt(t),b=pt(Math.min(len,t+.95)),ya=raisedHeight(a,line,height)+.073,yb=raisedHeight(b,line,height)+.073;
      const batch=tileAt(midpoint(a,b)).ground;
      ribbon(batch,a,b,width,ya,yb,'#d2bea0',.015);
      for(const side of [-1,1]) {
        const shift=.5*width*side;
        const ap=[a[0]+nx*shift,a[1]+nz*shift],bp=[b[0]+nx*shift,b[1]+nz*shift];
        quad(batch,[ap[0],ya-.11,ap[1]],[bp[0],yb-.11,bp[1]],[bp[0],yb+.72,bp[1]],[ap[0],ya+.72,ap[1]],'#b5a18b');
        ribbon(batch,ap,bp,.13,ya+.729,yb+.729,'#e0cbb0',.015);
      }
    }
  }
  const footprints=new Map();
  for(const record of osm.buildings) {
    const outline=record[3],p=outline[0];
    tileAt(p).records.push(record);
    const xs=outline.map(p=>p[0]),zs=outline.map(p=>p[1]);
    for(let x=Math.floor((Math.min(...xs)-.35)/8);x<=Math.floor((Math.max(...xs)+.35)/8);x++)
      for(let z=Math.floor((Math.min(...zs)-.35)/8);z<=Math.floor((Math.max(...zs)+.35)/8);z++) {
        const key=x+'/'+z;
        if(!footprints.has(key))footprints.set(key,[]);
        footprints.get(key).push(outline);
      }
  }
  const open=p=>!(footprints.get(Math.floor(p[0]/8)+'/'+Math.floor(p[1]/8))||[]).some(outline=>contains(p,outline));
  decorAlongRoads(tileAt,open,instance);
  campusFurniture(tileAt,open);
  greenVerge(tileAt,open,instance);
  return {tiles,ground,tileAt};
}

export function geometryBatch(tile,drawer) {
  const buffer=makeBatch(),ranges=[],signs=[];
  for(const building of tile.buildings) {
    const first=buffer.xyz.length/3,result=drawer(buffer,building),count=buffer.xyz.length/3-first;
    if(count)ranges.push({id:building.id,first,count});
    if(result&&building.name)signs.push({...result,id:building.id,name:building.name,family:building.family});
  }
  return {buffer,ranges,signs};
}

export function buildingGeometry(tile) {
  tile.buildings=tile.records.map(record=>describeBuilding(record,mainPlaces.get(record[0]),walkPoint));
  const details=geometryBatch(tile,drawDetailed),shadows=makeBatch();
  for(const building of tile.buildings)flatPolygon(shadows,building.outline.map(([x,z])=>[
    x+Math.min(.96,building.height*.28),z-Math.min(.95,building.height*.24),
  ]),.080,'#ffffff');
  return {buildings:tile.buildings.map(({id,height,box,outline})=>({id,height,box,outline})),shadows,
    shell:geometryBatch(tile,drawShell),windows:geometryBatch(tile,drawFarWindows),details,section:geometryBatch(tile,drawWallSection)};
}
