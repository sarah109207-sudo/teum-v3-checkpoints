import * as T from 'three';
import { filteredCanvasTexture } from './scene-texture.mjs';
import { block, clay, group, object, oval, tube } from './model.mjs';
import { scooterRacks } from './mobility.mjs';
import { bicycleStations } from './transit-map.mjs';
import { groundHeight } from './town.mjs';
import { vehicle } from './osm-street-decor.mjs';

const mint=clay('#769e91'), cream=clay('#e9dbbe'), graphite=clay('#535c5a'), coral=clay('#c0876f');
const wheelGeometry=new T.CylinderGeometry(.125,.125,.081,16);
wheelGeometry.rotateZ(Math.PI/2);
const ochre=clay('#d8a840'),spoke=clay('#d9cabc');
const tire=new T.TorusGeometry(.265,.037,8,32),rim=new T.TorusGeometry(.233,.019,6,30);
tire.rotateY(Math.PI/2);rim.rotateY(Math.PI/2);

export function bicycle(parent) {
  const frame=group(parent);
  for(const z of [-.54,.53]) {
    object(frame,tire,graphite,0,.303,z);
    object(frame,rim,spoke,0,.303,z);
    for(let i=0;i<4;i++) {
      const bar=block(frame,spoke,[.018,.445,.014],[0,.303,z],.005);
      bar.rotation.x=i*Math.PI/4;
    }
  }
  tube(frame,ochre,[[0,.30,-.54],[0,.68,-.33],[0,.46,-.05],[0,.72,.35],[0,.30,.53]],.038);
  tube(frame,ochre,[[0,.29,-.54],[0,.32,-.05],[0,.46,-.05]],.024);
  tube(frame,graphite,[[0,.70,.35],[0,.89,.26],[0,1.08,.24]],.023);
  block(frame,graphite,[.37,.05,.064],[0,1.079,.235],.022);
  block(frame,graphite,[.18,.055,.19],[0,.735,-.36],.031);
  block(frame,ochre,[.25,.13,.21],[0,.89,.43],.023);
  block(frame,graphite,[.225,.052,.069],[0,.34,-.06],.012);
  return frame;
}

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
  const racks=scooterRacks.map((site,index)=>({site,create:()=>makeRack(site,index)}));
  const bikeDocks=bicycleStations.map((site,index)=>({site,create:()=>makeDock(site,index)}));
  const stands=[...racks,...bikeDocks],rentals={};
  let bus,bikeSign;

  function makeRack(rack,index) {
    const stand=group(street);
    const {mapX:x,mapZ:z}=rack;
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
  }

  function makeDock(dock,index) {
    const stand=group(street,dock.mapX,groundHeight(dock.mapX,dock.mapZ),dock.mapZ);
    stand.rotation.y=index%2?.30:-.48;
    block(stand,ochre,[.080,1.02,.080],[.40,.51,0],.018);
    const sign=block(stand,ochre,[.43,.29,.055],[.40,1.12,0],.04);
    if(!bikeSign) {
      const panel=document.createElement('canvas');panel.width=150;panel.height=88;
      const ctx=panel.getContext('2d');
      ctx.fillStyle='#f0c667';ctx.fillRect(0,0,150,88);
      ctx.font='800 27px sans-serif';ctx.textAlign='center';ctx.fillStyle='#473723';ctx.fillText('어울링',75,54);
      const map=filteredCanvasTexture(panel);
      bikeSign=new T.MeshBasicMaterial({map});
    }
    object(stand,new T.PlaneGeometry(.38,.24),bikeSign,.40,1.12,.03).castShadow=false;
    sign.castShadow=false;
    for(const offset of [-.42,-.04]) {
      tube(stand,mint,[[offset,.02,-.26],[offset,.32,-.26],[offset,.41,0],[offset,.32,.26],[offset,.02,.26]],.027);
    }
    return stand;
  }

  function makeBus() {
    const model=vehicle(street,clay('#7e9e83'),true);
    for (const side of [-1,1]) {
      const face=side*.425;
      block(model,cream,[.050,.45,.38],[face,.458,.36],.024);
      for (const z of [.277,.447]) block(model,graphite,[.020,.27,.134],[face+side*.027,.509,z],.010);
      block(model,cream,[.023,.047,.55],[face+side*.015,.33,-.37],.012);
    }
    block(model,graphite,[.37,.085,.048],[0,.69,1.185],.02);
    block(model,cream,[.27,.026,.018],[0,.695,1.214],.008);
    model.scale.set(1.55,1.74,1.60);
    model.visible=false;
    return model;
  }

  return {
    get bus() { return bus??=makeBus(); },
    hide() {
      const shown=[bus,...stands.map(stand=>stand.model),...Object.values(rentals)].filter(model=>model?.visible);
      for(const model of shown)model.visible=false;
      return ()=>{for(const model of shown)model.visible=true;};
    },
    showBus(visible) {
      if(visible)bus??=makeBus();
      if(bus)bus.visible=visible;
    },
    nearby(x,z,parked) {
      for(const stand of stands) {
        const visible=Math.hypot(stand.site.mapX-x,stand.site.mapZ-z)<22;
        if(visible)stand.model??=stand.create();
        if(stand.model)stand.model.visible=visible;
      }
      for(const type of ['bike','scooter']) {
        const saved=parked?.[type];
        const visible=!!saved&&Math.hypot(saved.x-x,saved.z-z)<22;
        if(visible)rentals[type]??=type==='bike'?bicycle(street):scooter(street);
        const model=rentals[type];
        if(!model)continue;
        model.visible=visible;
        if(visible) {
          model.position.set(saved.x,groundHeight(saved.x,saved.z),saved.z);
          model.rotation.y=saved.yaw;
        }
      }
    }
  };
}
