import * as T from 'three';
import { block, clay, group, oval } from './model.mjs';
import { distance, onSegment, osm } from './osm-navigation.mjs';
import { box, ellipsoid, midpoint, polygon, ribbon, worldPoint } from './clay-mesh.mjs';
import { byPlace } from './town.mjs';
import { clearWalking, rightLane } from './street-access.mjs';

const bigKinds=new Set(['primary','secondary','tertiary']);
const canopy=['#8ca575','#93ac7c','#a5b37d','#819f77','#a5aa70'];
const dark='#72857c', sand='#dac6a8', blossom='#ce9a8d';
const supported=osm.roads.filter(([kind,,grade])=>bigKinds.has(kind)&&grade===0);
function tree(buffer,x,z,seed) {
  const [a,b]=[canopy[seed%canopy.length],canopy[(seed+1)%canopy.length]];
  const height=1.45+(seed%8)*.105;
  box(buffer,worldPoint,x,height*.38,z,.17,height*.76,.18,'#947b60');
  ellipsoid(buffer,x,height*.78,z,.53,height*.35,.52,a);
  ellipsoid(buffer,x-.31,height*.76,z-.08,.40,height*.28,.35,b);
  ellipsoid(buffer,x+.24,height*.87,z+.12,.41,height*.30,.43,a);
}
function lamp(buffer,x,z,nx,nz) {
  const at=(a,y,b)=>[x+a*nz+b*nx,y,z-a*nx+b*nz];
  box(buffer,at,0,.09,0,.24,.18,.24,'#ad9c82');
  box(buffer,at,0,1.01,0,.06,1.90,.07,dark);
  box(buffer,at,0,1.965,-.14,.055,.055,.34,dark);
  box(buffer,at,0,1.92,-.31,.19,.125,.21,'#dad0ab');
  box(buffer,at,0,1.87,-.31,.12,.03,.16,'#f5e0a8');
}
function flowerbed(buffer,x,z,nx,nz,seed) {
  const at=(a,y,b)=>[x+a*nz+b*nx,y,z-a*nx+b*nz];
  box(buffer,at,0,.125,0,1.08,.25,.49,'#af9277');
  for(let i=0;i<5;i++) {
    const [px,,pz]=at((i-2)*.19,0,seed%2 ? .038 : -.038);
    ellipsoid(buffer,px,.27,pz,.15,.13,.17,canopy[i],true);
    if(i%2===seed%2)ellipsoid(buffer,px,.386,pz,.088,.08,.087,seed%3?blossom:'#d8b971',true);
  }
}
function rack(buffer,x,z,nx,nz) {
  const at=(a,y,b)=>[x+a*nz+b*nx,y,z-a*nx+b*nz];
  box(buffer,at,0,.042,0,1.08,.052,.47,sand);
  for(let i=-2;i<=2;i++){
    box(buffer,at,i*.195,.25,-.12,.045,.45,.061,dark);
    box(buffer,at,i*.195,.25,.12,.045,.45,.061,dark);
    box(buffer,at,i*.195,.472,0,.048,.06,.27,dark);
  }
}

export function greenVerge(tileAt,clear) {
  const zones=[
    [byPlace.campus,24,2.1],[byPlace.home,12,2.5],[byPlace.office,14,2.7],
    [byPlace.station,13,2.8],
  ];
  const greens=['#9fb57d','#a9be87','#abc08b','#91ab79'];
  for (const [place,radius,step] of zones) {
    let seed=0;
    for (let dz=-radius;dz<=radius;dz+=step) for (let dx=-radius;dx<=radius;dx+=step) {
      const i=++seed;
      if (Math.hypot(dx,dz)>radius||i%7===2) continue;
      const x=place.doorX+dx+Math.sin(i*11)*.63,z=place.doorZ+dz+Math.sin(i*19)*.57;
      if (Math.hypot(x-place.doorX,z-place.doorZ)<1.95) continue;
      const rw=.8+(i%5)*.18,rd=.67+(i%4)*.19;
      const ring=Array.from({length:7},(_,j)=>{
        const a=j/7*Math.PI*2+i, scale=1+Math.sin(j*3+i)*.16;
        return [x+Math.cos(a)*rw*scale,z+Math.sin(a)*rd*scale];
      });
      if ([[x,z],...ring].some(p=>!clear(p)||clearWalking(...p))) continue;
      const tile=tileAt([x,z]);
      polygon(tile.ground,ring,-.010,greens[i%greens.length]);
      if (i%13===3) flowerbed(tile.streetDecor,x,z,0,1,i);
      else if (i%5<2) {
        ellipsoid(tile.streetDecor,x,.15,z,.29,.23,.26,greens[(i+1)%greens.length],true);
        ellipsoid(tile.streetDecor,x+.24,.10,z-.13,.21,.17,.18,greens[i%greens.length],true);
      }
    }
  }
}

export function routeMeasure(points) {
  const segments=[];
  let length=0;
  for(let i=1;i<points.length;i++) {
    const from=points[i-1],to=points[i],span=distance(from,to);
    if(span<.02)continue;
    segments.push({from,to,start:length,span});
    length+=span;
  }
  return {segments,length};
}
export function followRoute(route,travel) {
  const t=Math.max(0,Math.min(route.length,travel));
  const {from,to,start,span}=route.segments.find(s=>t<s.start+s.span)||route.segments.at(-1);
  const q=(t-start)/span, dx=(to[0]-from[0])/span,dz=(to[1]-from[1])/span;
  return {x:from[0]+(to[0]-from[0])*q,z:from[1]+(to[1]-from[1])*q,dx,dz};
}
export function decorAlongRoads(tileAt,clear) {
  const occupied=new Set();
  for(const [id,[,width,,line]] of supported.entries()) {
    const route=routeMeasure(line);
    if(route.length<4.4)continue;
    for(let along=1.5+(id%4)*.91;along<route.length-1.0;along+=6.6) {
      const {x,z,dx,dz}=followRoute(route,along);
      for(const side of [-1,1]) {
        const nx=-dz*side,nz=dx*side, offset=width/2+.76;
        const at=[x+nx*offset,z+nz*offset];
        if(clearWalking(...at)||!clear(at))continue;
        const key=Math.floor(at[0]/3.2)+'/'+Math.floor(at[1]/3.2);
        if(occupied.has(key))continue;
        const tile=tileAt(at);
        tile.decors??=0;
        if(tile.decors>=14)continue;
        occupied.add(key);tile.decors++;
        const seed=id+Math.floor(along)+side,b=tile.streetDecor;
        if(seed%5===0) flowerbed(b,...at,nx,nz,seed);
        else if(seed%4===0) lamp(b,...at,nx,nz);
        else tree(b,...at,seed);
      }
    }
  }
  const crosswalkCells=new Set();
  for(const points of osm.crosswalks) {
    const a=points[0],b=points.at(-1),length=distance(a,b);
    if(length<.62||length>5.7)continue;
    const mid=midpoint(a,b),id=Math.round(mid[0]/1.6)+'/'+Math.round(mid[1]/1.6);
    if(crosswalkCells.has(id))continue;
    crosswalkCells.add(id);
    const buffer=tileAt(mid).ground,dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length;
    for(let t=.17;t<length-.12;t+=.35) {
      const p=[a[0]+t*dx,a[1]+t*dz];
      ribbon(buffer,[p[0]-dz*.39,p[1]+dx*.39],[p[0]+dz*.39,p[1]-dx*.39],.16,.081,.081,'#f4ebd7',.018);
    }
  }
  for(const id of ['campus','station','hall']) {
    const place=byPlace[id];
    const p=[place.doorX+Math.cos(place.angle)*1.75,place.doorZ-Math.sin(place.angle)*1.75];
    if(clear(p))rack(tileAt(p).streetDecor,...p,Math.sin(place.angle),Math.cos(place.angle));
  }
}

const tire=clay('#625d59'), frame=clay('#d7c6b2'), glass=clay('#7d9292'), lampGlass=clay('#edd7a5');
export function vehicle(scene,paint,isBus) {
  const rig=group(scene), length=isBus?2.36:1.55, width=isBus ? .85 : .72;
  block(rig,paint,[width,.38,length],[0,.29,0],.084);
  block(rig,isBus?frame:paint,[width*.88,isBus ? .34 : .28,length*.69],[0,isBus ? .60 : .52,-length*.055],.075);
  const row=isBus?[-.57,-.19,.19,.57]:[-.27,.18];
  for(const side of [-1,1]) {
    for(const z of row)block(rig,glass,[.028,.17,.30],[side*width*.445,isBus ? .60 : .53,z],.026);
    for(const z of [-length*.31,length*.31])oval(rig,tire,[.078,.126,.129],[side*width*.51,.157,z]);
  }
  block(rig,glass,[width*.73,.17,.034],[0,isBus ? .60 : .53,length*.28],.031);
  for(const x of [-width*.29,width*.29])block(rig,lampGlass,[.14,.081,.040],[x,.269,length*.503],.032);
  return rig;
}
export function traffic(scene) {
  const presets=[
    ['home','#bd968d',false,1.35],
    ['campus','#aabb9b',true,1.40],
    ['office','#a9bcc2',false,1.22],
    ['station','#8fa78c',true,1.15],
    ['underpass','#c9aa83',false,1.55],
  ];
  const roads=osm.roads.filter(([kind,,grade])=>bigKinds.has(kind)&&grade<=0)
    .map(([kind,width,grade,line])=>({route:routeMeasure(line),width,grade}));
  const used=new Set();
  const vehicles=[];
  for(const [id,shade,bus,speed] of presets) {
    const site=byPlace[id],loc=id==='office'?[site.doorX-8.5,site.doorZ+3.9]:[site.doorX,site.doorZ];
    const candidates=roads.filter(road=>road.route.length>7.0&&!used.has(road));
    let best=null,score=Infinity,phase=0;
    for(const road of candidates)for(const seg of road.route.segments) {
      const near=onSegment(loc,seg.from,seg.to),cost=distance(loc,near.point);
      if(cost<score){best=road;score=cost;phase=seg.start+near.t*seg.span;}
    }
    if(!best||score>32)continue;
    used.add(best);
    vehicles.push({rig:vehicle(scene,clay(shade),bus),road:best,speed,halfWidth:bus ? .40 : .34,phase:Math.max(0,phase-4.8)});
  }
  return (x,z,elapsed)=>{
    let near=null;
    for(const {rig,road,speed,phase,halfWidth} of vehicles) {
      const l=road.route.length,advance=(elapsed*speed+phase)%(l*2),sign=advance>l?-1:1;
      const at=sign<0?l*2-advance:advance;
      const p=followRoute(road.route,at);
      const car=rightLane(p,.27*road.width,sign,halfWidth);
      if (!car) {rig.visible=false;continue;}
      const separation=Math.hypot(x-car.x,z-car.z);
      rig.visible=separation<29;
      rig.position.set(car.x,.058,car.z);
      rig.rotation.y=Math.atan2(p.dx*sign,p.dz*sign);
      if (separation<5.2&&(!near||separation<near.distance)) near={...car,distance:separation,grade:road.grade};
    }
    return near;
  };
}
