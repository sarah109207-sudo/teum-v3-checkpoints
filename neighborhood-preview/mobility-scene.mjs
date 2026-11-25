import * as T from 'three';
import { block, clay, group, object, oval } from './model.mjs';
import { scooterRacks } from './mobility.mjs';
import { groundHeight, isWalkable } from './town.mjs';
import { vehicle } from './osm-street-decor.mjs';

const mint=clay('#769e91'), cream=clay('#e9dbbe'), graphite=clay('#535c5a'), coral=clay('#c0876f');
const wheelGeometry=new T.CylinderGeometry(.125,.125,.081,16);
wheelGeometry.rotateZ(Math.PI/2);

export function scooter(parent,paint=mint) {
  const frame=group(parent);
  block(frame,paint,[.206,.062,.67],[0,.15,-.12],.032);
  block(frame,graphite,[.165,.022,.42],[0,.185,-.16],.009);
  for (const z of [-.48,.38]) {
    object(frame,wheelGeometry,graphite,0,.12,z);
    oval(frame,cream,[.05,.069,.069],[0,.12,z]);
  }
  const stem=block(frame,paint,[.056,.89,.071],[0,.57,.30],.027);
  stem.rotation.x=.15;
  block(frame,graphite,[.41,.049,.07],[0,1.00,.238],.025);
  block(frame,cream,[.09,.05,.053],[0,.999,.285],.019);
  block(frame,coral,[.093,.047,.044],[0,.17,-.49],.015);
  return frame;
}

export function createMobilityProps(street) {
  const parked=scooterRacks.map((rack,index)=>{
    const stand=group(street);
    let dx=Math.sin(rack.orientation+.85)*1.62,dz=Math.cos(rack.orientation+.85)*1.62;
    if (isWalkable(rack.x+dx,rack.z+dz)) {dx*=-1;dz*=-1;}
    if (rack.id==='campus') {dx=-3.27;dz=-2.92;}
    const x=rack.x+dx,z=rack.z+dz;
    stand.position.set(x,groundHeight(x,z)-.044,z);
    stand.rotation.y=rack.id==='campus' ? Math.PI/2 : rack.orientation+.32;
    block(stand,cream,[1.08,.082,.99],[0,.01,0],.05);
    block(stand,mint,[1.13,.085,.12],[0,.28,-.49],.033);
    for (const side of [-1,1]) {
      block(stand,mint,[.099,.30,.105],[side*.47,.155,-.49],.035);
      const model=scooter(stand,index%2 ? cream : mint);
      model.position.x=side*.28;
      model.scale.setScalar(.89);
    }
    return stand;
  });
  const bus=vehicle(street,clay('#7e9e83'),true);
  for (const side of [-1,1]) {
    const face=side*.425;
    block(bus,cream,[.050,.45,.38],[face,.458,.36],.024);
    for (const z of [.277,.447]) block(bus,graphite,[.020,.27,.134],[face+side*.027,.509,z],.010);
    block(bus,cream,[.023,.047,.55],[face+side*.015,.33,-.37],.012);
  }
  block(bus,graphite,[.37,.085,.048],[0,.69,1.185],.02);
  block(bus,cream,[.27,.026,.018],[0,.695,1.214],.008);
  bus.scale.set(1.55,1.74,1.60);
  bus.visible=false;
  return {
    bus,
    nearby(x,z) {
      for (const rack of parked) rack.visible=Math.hypot(rack.position.x-x,rack.position.z-z)<22;
    }
  };
}
