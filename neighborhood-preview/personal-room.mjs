import * as T from 'three';
import { block, clay, group, object, oval } from './model.mjs';
import { roomFinishes } from './depth-state.mjs';

export const roomSpots={
  desk:[1.27,0,-1.03],bed:[-1.30,0,-.86],seat:[0,0,-.28],
};
const wood=clay('#a88066'),cream=clay('#f4e9d7'),lilac=clay('#a39dbb'),green=clay('#789b84'),dark=clay('#324951');
const top=()=>new T.PlaneGeometry(6,6);
const color=(type,id)=>roomFinishes[type].find(row=>row[0]===id)?.[2]??roomFinishes[type][0][2];
const gridAt=cell=>[(cell%5-2)*.57,.19+Math.floor(cell/5)*.49];

function cardLabel(title) {
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=216;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#f9eed9';ctx.fillRect(0,0,384,216);
  ctx.strokeStyle='#b97c58';ctx.lineWidth=5;ctx.setLineDash([7,5]);ctx.strokeRect(14,14,356,188);
  ctx.fillStyle='#486c61';ctx.font='800 30px sans-serif';ctx.fillText('현실 열쇠',32,72);
  ctx.fillStyle='#292e39';ctx.font='800 27px sans-serif';ctx.fillText(title.slice(0,15),32,136,320);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map});
}

function furniture(scene,{id,cell,rotation}) {
  const [x,z]=gridAt(cell),rig=group(scene,x,0,z);
  rig.rotation.y=rotation*Math.PI/2;
  if(id==='rug') {
    const rug=object(rig,new T.CylinderGeometry(.33,.33,.024,24),lilac,0,.017,0);rug.scale.z=.72;
  } else if(id==='plant') {
    object(rig,new T.CylinderGeometry(.123,.080,.20,14),wood,0,.10,0);
    for(const [x,y,z] of [[-.07,.27,0],[.07,.33,.026],[0,.40,0]])oval(rig,green,[.09,.13,.07],[x,y,z]);
  } else if(id==='shelf') {
    for(const side of [-1,1])block(rig,wood,[.052,.52,.31],[side*.25,.26,0],.015);
    for(const h of [.082,.29,.52])block(rig,wood,[.56,.05,.34],[0,h,0],.018);
    for(let i=0;i<4;i++)block(rig,[cream,lilac,green][i%3],[.046,.18,.143],[-.19+i*.102,.41,-.07],.01);
  } else {
    block(rig,wood,[.46,.072,.44],[0,.40,0],.025);
    block(rig,green,[.46,.29,.08],[0,.65,-.18],.035);
    for(const x of [-.17,.17])for(const z of [-.15,.15])block(rig,wood,[.056,.40,.055],[x,.20,z],.012);
  }
}

export function personalRoom(sceneState,poster) {
  const scene=new T.Scene();scene.background=new T.Color('#cbbfad');
  const wall=clay(color('wall',sceneState.wall)),floor=clay(color('floor',sceneState.floor));
  const lamp=new T.PointLight(color('lamp',sceneState.lamp),14,12,1.3);lamp.position.set(.64,2.45,.89);
  scene.add(lamp,new T.HemisphereLight('#fff8eb','#bba99b',1.85));
  const base=object(scene,top(),floor,0,-.04,0);base.rotation.x=-Math.PI/2;
  block(scene,wall,[4.53,2.75,.13],[0,1.36,-2.04],.026);
  for(const s of [-1,1])block(scene,wall,[.14,2.75,4.37],[s*2.24,1.36,.10],.026);
  const window=group(scene,.11,1.70,-1.95);
  block(window,dark,[1.16,.88,.06],[0,0,0],.035);
  block(window,clay('#a2c8d0'),[1.04,.76,.07],[0,0,.032],.028);
  block(window,cream,[.037,.76,.035],[0,0,.082],.009);
  block(window,cream,[1.19,.082,.22],[0,-.44,.095],.022);
  const bed=group(scene,-1.32,0,-1.0);
  block(bed,wood,[1.10,.24,1.70],[0,.18,.16],.045);
  block(bed,cream,[1.04,.21,1.65],[0,.38,.16],.066);
  block(bed,green,[1.05,.097,1.16],[0,.50,.37],.037);
  block(bed,cream,[.76,.14,.34],[0,.52,-.47],.062);
  const desk=group(scene,1.34,0,-1.36);
  block(desk,wood,[1.23,.092,.65],[0,.83,0],.033);
  for(const x of [-.53,.53])block(desk,wood,[.11,.83,.59],[x,.41,0],.023);
  block(desk,dark,[.54,.37,.045],[.11,1.11,-.14],.033);
  block(desk,clay('#9fcbc2'),[.47,.30,.03],[.11,1.11,-.106],.017);
  block(desk,cream,[.35,.035,.14],[.12,.894,.16],.014);
  block(desk,lilac,[.13,.05,.19],[-.39,.902,.13],.014);
  if(poster) {
    block(scene,wood,[.67,.44,.08],[-1.23,1.55,-1.94],.026);
    object(scene,new T.PlaneGeometry(.60,.37),cardLabel(poster),-1.23,1.55,-1.891);
  }
  for(const item of sceneState.items)furniture(scene,item);
  return scene;
}
