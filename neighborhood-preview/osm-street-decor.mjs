import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block, clay, group, oval } from './model.mjs';
import { distance, onSegment, osm } from './osm-navigation.mjs';
import { batch, box, ellipsoid, polygon, ribbon, worldPoint } from './clay-mesh.mjs';
import { byPlace } from './town.mjs';
import { onStreetNetwork, rightLane } from './street-access.mjs';
import { registerFlowerbed } from './terrain.mjs';
import { crossingGates, yieldDistance } from './crossings.mjs';
import { crossingMarkings } from './crossing-markings.mjs';
import { followRoute, routeMeasure, trafficContact } from './street-motion.mjs';
import compiledTraffic from './traffic-compiled.mjs';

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
function flowerbed(buffer,x,z,nx,nz,seed,record) {
  const at=(a,y,b)=>[x+a*nz+b*nx,y,z-a*nx+b*nz];
  box(buffer,at,0,.125,0,1.08,.25,.49,'#af9277');
  const soil=[[-.54,-.245],[.54,-.245],[.54,.245],[-.54,.245]].map(([a,b])=>{
    const [px,,pz]=at(a,0,b);return [px,pz];
  });
  if(record)record.push(soil);else registerFlowerbed(soil);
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

export function campusFurniture(tileAt,clear) {
  for(const [id,offsets] of Object.entries({
    campus:[[5,-5],[-5,-7],[6,4]], hall:[[4,-5],[-5,-7],[6,5]], business:[[3,5],[-5,4]],
  }))for(const [index,[dx,dz]] of offsets.entries()) {
    const place=byPlace[id],x=place.doorX+dx,z=place.doorZ+dz;
    if([[x,z],[x+.85,z],[x-.85,z]].some(point=>!clear(point)||onStreetNetwork(...point)))continue;
    const decor=tileAt([x,z]).streetDecor;
    if(index===1) {rack(decor,x,z,0,1);continue;}
    for(const offset of [-.57,.57])box(decor,worldPoint,x+offset,.22,z,.11,.42,.40,dark);
    for(const offset of [-.14,0,.14])box(decor,worldPoint,x,.45,z+offset,1.45,.065,.12,'#aa775d');
    box(decor,worldPoint,x,.72,z-.18,1.45,.27,.075,'#b18b6f');
  }
}

export function greenVerge(tileAt,clear,instance=false) {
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
      if ([[x,z],...ring].some(p=>!clear(p)||onStreetNetwork(...p))) continue;
      const tile=tileAt([x,z]);
      polygon(tile.ground,ring,-.010,greens[i%greens.length]);
      if (i%13===3) flowerbed(tile.streetDecor,x,z,0,1,i,instance?tile.flowerbeds:null);
      else if (i%5<2) {
        ellipsoid(tile.streetDecor,x,.15,z,.29,.23,.26,greens[(i+1)%greens.length],true);
        ellipsoid(tile.streetDecor,x+.24,.10,z-.13,.21,.17,.18,greens[i%greens.length],true);
      }
    }
  }
}

export function decorAlongRoads(tileAt,clear,instance=false) {
  const occupied=new Set();
  for(const [id,[,width,,line]] of supported.entries()) {
    const route=routeMeasure(line);
    if(route.length<4.4)continue;
    for(let along=1.5+(id%4)*.91;along<route.length-1.0;along+=6.6) {
      const {x,z,dx,dz}=followRoute(route,along);
      for(const side of [-1,1]) {
        const nx=-dz*side,nz=dx*side, offset=width/2+.76;
        const at=[x+nx*offset,z+nz*offset];
        if(onStreetNetwork(...at)||!clear(at))continue;
        const key=Math.floor(at[0]/3.2)+'/'+Math.floor(at[1]/3.2);
        if(occupied.has(key))continue;
        const tile=tileAt(at);
        tile.decors??=0;
        if(tile.decors>=14)continue;
        occupied.add(key);tile.decors++;
        const seed=id+Math.floor(along)+side,b=tile.streetDecor;
        if(seed%5===0) flowerbed(b,...at,nx,nz,seed,instance?tile.flowerbeds:null);
        else if(seed%4===0) {
          if(instance)tile.instances.push([1,...at,Math.atan2(nx,nz),1]);
          else lamp(b,...at,nx,nz);
        } else if(instance)tile.instances.push([0,...at,seed*2.4,(1.45+seed%8*.105)/1.45]);
        else tree(b,...at,seed);
      }
    }
  }
  for (const {grade,center,polygons} of crossingMarkings) {
    const buffer=tileAt(center).ground;
    const y=grade>0?.139:.087;
    for(const stripe of polygons)polygon(buffer,stripe,y,'#f8eedc');
  }
  for(const id of ['campus','station','hall']) {
    const place=byPlace[id];
    const p=[place.doorX+Math.cos(place.angle)*1.75,place.doorZ-Math.sin(place.angle)*1.75];
    if(clear(p))rack(tileAt(p).streetDecor,...p,Math.sin(place.angle),Math.cos(place.angle));
  }
}

export function streetPrototypes() {
  const treeShape=batch(),lampShape=batch();
  tree(treeShape,0,0,0);
  lamp(lampShape,0,0,0,1);
  return [treeShape,lampShape];
}

const tire=clay('#625d59'), frame=clay('#d7c6b2'), glass=clay('#7d9292'), lampGlass=clay('#edd7a5');
const paintedVehicle=new T.MeshLambertMaterial({vertexColors:true});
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
  const parts=rig.children.map(part=>{
    part.updateMatrix();
    const geometry=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
    const colors=new Float32Array(geometry.getAttribute('position').count*3);
    for(let i=0;i<colors.length;i+=3)part.material.color.toArray(colors,i);
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    geometry.deleteAttribute('uv');
    return geometry.applyMatrix4(part.matrix);
  });
  const geometry=mergeGeometries(parts);
  for(const part of parts)part.dispose();
  if(geometry) {
    rig.clear();
    const mesh=new T.Mesh(geometry,paintedVehicle);
    mesh.castShadow=true;mesh.receiveShadow=true;rig.add(mesh);
  }
  return rig;
}
export function buildTrafficPrograms() {
  const presets=[
    ['home','#bd968d',false,.75],
    ['campus','#aabb9b',true,1.40],
    ['office','#a9bcc2',false,1.22],
    ['station','#8fa78c',true,1.15],
    ['underpass','#c9aa83',false,1.55],
  ];
  const roads=osm.roads.filter(([kind,,grade])=>(bigKinds.has(kind)||['residential','living_street'].includes(kind))&&grade<=0)
    .map(([kind,width,grade,line])=>({route:routeMeasure(line),width,grade,major:bigKinds.has(kind)}));
  const used=new Set();
  const vehicles=[];
  for(const [id,shade,bus,speed] of presets) {
    const site=byPlace[id],loc=id==='office'?[site.doorX-8.5,site.doorZ+3.9]:[site.doorX,site.doorZ];
    const candidates=roads.filter(road=>road.route.length>7.0&&!used.has(road)&&(id==='home'||road.major));
    let best=null,score=Infinity,phase=0;
    for(const road of candidates)for(const seg of road.route.segments) {
      const near=onSegment(loc,seg.from,seg.to),cost=distance(loc,near.point);
      if(cost<score){best=road;score=cost;phase=seg.start+near.t*seg.span;}
    }
    if(!best||score>32)continue;
    used.add(best);
    const halfWidth=bus ? .40 : .34;
    const laneGates=[1,-1].map(sign=>crossingGates(best.route,best.grade,at=>rightLane(at,.27*best.width,sign,halfWidth)));
    const nearbyGate=laneGates[0].find(gate=>Math.abs(gate.min-(phase-4.8))<3.4);
    const start=nearbyGate ? Math.min(phase-4.8,nearbyGate.min-3.9) : phase-4.8;
    vehicles.push({id,shade,bus,road:best,speed,halfWidth,halfLength:bus ? 1.19 : .80,
      distance:Math.max(0,start),direction:1,laneGates});
  }
  return vehicles;
}

export function traffic(scene) {
  const vehicles=(compiledTraffic??buildTrafficPrograms()).map(program=>({...program}));
  return (x,z,delta,occupied,pedestrian,rider)=>{
    let near=null,riderHit=null;
    let engineDistance=Infinity;
    const yielding=[],blocked=new Set();
    for(const unit of vehicles) {
      const {id,road,speed,halfWidth,halfLength,laneGates}=unit;
      const end=road.route.length;
      if (unit.distance<=.002&&unit.direction<0||unit.distance>=end-.002&&unit.direction>0) unit.direction*=-1;
      const before=followRoute(road.route,unit.distance);
      const lane=rightLane(before,.27*road.width,unit.direction,halfWidth)??before;
      const dx=x-lane.x,dz=z-lane.z;
      const ahead=(dx*before.dx+dz*before.dz)*unit.direction;
      const urgent=pedestrian?.grade===road.grade&&ahead>-.25&&ahead<4.4&&Math.abs(dx*before.dz-dz*before.dx)<1.4;
      const braking=urgent&&pedestrian.seconds<2.1;
      const throttle=braking ? 0 : urgent ? .47 : 1;
      const desired=Math.max(0,Math.min(end,unit.distance+unit.direction*speed*delta*throttle));
      const gates=laneGates[unit.direction>0 ? 0 : 1];
      unit.distance=yieldDistance(unit.distance,desired,gates,occupied,halfLength);
      for(const gate of gates) {
        if(unit.distance+halfLength>=gate.min&&unit.distance-halfLength<=gate.max)blocked.add(gate.id);
      }
      const waiting=Math.abs(desired-unit.distance)>.002;
      const p=followRoute(road.route,unit.distance);
      const car=rightLane(p,.27*road.width,unit.direction,halfWidth);
      if(!car) {if(unit.rig)unit.rig.visible=false;continue;}
      const separation=Math.hypot(x-car.x,z-car.z);
      engineDistance=Math.min(engineDistance,separation);
      const visible=separation<29;
      if(visible) {
        const rig=unit.rig??=vehicle(scene,clay(unit.shade),unit.bus);
        rig.visible=true;rig.position.set(car.x,.058,car.z);
        rig.rotation.y=Math.atan2(p.dx*unit.direction,p.dz*unit.direction);
        rig.rotation.x=braking ? .045 : 0;
        if(waiting)yielding.push(id);
      } else if(unit.rig)unit.rig.visible=false;
      if ((!waiting||braking)&&separation<5.2&&(!near||separation<near.distance)) near={...car,id,distance:separation,grade:road.grade,braking};
      if(rider&&rider.grade===road.grade&&separation<5&&!riderHit&&
        trafficContact(rider,lane,{...car,dx:p.dx,dz:p.dz},halfWidth,halfLength))riderHit=id;
    }
    return {near,yielding,riderHit,blocked,engineDistance};
  };
}
