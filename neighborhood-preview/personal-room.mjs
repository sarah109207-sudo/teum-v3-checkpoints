import * as T from 'three';
import { block, clay, group, object, oval } from './model.mjs';
import { roomFinishes } from './depth-state.mjs';

export const roomSpots={
  desk:[1.27,0,-1.03],bed:[-1.30,0,-.86],seat:[0,0,-.28],
};
export const roomActions={
  bed:{label:'쉬기',anchor:[-1.32,.78,-.70]},
  desk:{label:'검색',anchor:[1.45,1.33,-1.45]},
  kitchen:{label:'밥 해 먹기',anchor:[-1.88,1.10,1.08]},
  phone:{label:'전화',anchor:[-.37,1.16,-1.63]},
  papers:{label:'계약서·고지서',anchor:[.87,.84,.38]},
  door:{label:'나가기',anchor:[.04,.37,2.15]},
};
const wood=clay('#a88066'),cream=clay('#f4e9d7'),lilac=clay('#a39dbb'),green=clay('#789b84'),dark=clay('#324951');
const roomFloor=new T.PlaneGeometry(4.42,4.40);
const color=(type,id)=>roomFinishes[type].find(row=>row[0]===id)?.[2]??roomFinishes[type][0][2];
const floors=new Map();
const wallBase=clay('#cbb79d');
const gridAt=cell=>[(cell%5-2)*.57,.19+Math.floor(cell/5)*.49];
const cellTile=new T.PlaneGeometry(.527,.447);
const cellFill=new T.MeshBasicMaterial({color:'#dff0d5',transparent:true,opacity:.29,depthWrite:false});
const cellFocus=new T.MeshBasicMaterial({color:'#e3f7c9',transparent:true,opacity:.78,depthWrite:false});

export function cellUnder(x,z) {
  const column=Math.round(x/.57)+2,row=Math.round((z-.19)/.49);
  return column>=0&&column<5&&row>=0&&row<3 ? row*5+column : null;
}

export function updateRoomEdit(scene,{shown=false,placing=false,cell=null,selected}={}) {
  const {tiles,items}=scene.userData;
  tiles.forEach((tile,i)=>{
    tile.visible=shown&&placing;
    tile.material=i===cell?cellFocus:cellFill;
  });
  for(const item of items) {
    item.userData.rim.visible=shown&&item.userData.furniture===selected&&!placing;
  }
}

function floorMaterial(style) {
  if(floors.has(style))return floors.get(style);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=384;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=color('floor',style);ctx.fillRect(0,0,384,384);
  for(let row=0;row<14;row++) {
    const y=row*27.45;
    ctx.fillStyle=row%3===0?'#33282212':'#fff4df0d';ctx.fillRect(0,y,384,27.45);
    ctx.fillStyle='#41332726';ctx.fillRect(0,y,384,1);
    ctx.fillRect((row*45)%138+22,y,1,27.45);ctx.fillRect((row*45)%138+195,y,1,27.45);
    for(let i=0;i<4;i++){
      const start=(row*41+i*87)%378,spread=28+(row*7+i*3)%49;
      ctx.fillStyle=i%2?'#5a48300b':'#ffeece20';ctx.fillRect(start,y+4+i*5,spread,1);
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const material=clay('#ffffff',{map});
  floors.set(style,material);
  return material;
}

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
  rig.userData.furniture=id;
  const rim=new T.Mesh(cellTile,cellFocus);
  rim.position.y=.006;rim.rotation.x=-Math.PI/2;rim.visible=false;
  rig.add(rim);rig.userData.rim=rim;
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
  return rig;
}

export function personalRoom(sceneState,poster,{dorm=false}={}) {
  const scene=new T.Scene();scene.background=new T.Color('#cbbfad');
  const wall=clay(color('wall',sceneState.wall)),floor=floorMaterial(sceneState.floor);
  const lamp=new T.PointLight(color('lamp',sceneState.lamp),14,12,1.3);lamp.position.set(.64,2.45,.89);
  scene.add(lamp,new T.HemisphereLight('#fff8eb','#bba99b',1.85));
  const base=object(scene,roomFloor,floor,0,-.04,.13);base.rotation.x=-Math.PI/2;
  block(scene,wall,[4.53,2.75,.13],[0,1.36,-2.04],.026);
  block(scene,wallBase,[4.34,.095,.035],[0,.045,-1.962],.018);
  block(scene,wall,[.14,2.75,4.37],[-2.24,1.36,.10],.026);
  block(scene,wallBase,[.037,.095,4.26],[-2.15,.045,.14],.018);
  const front=group(scene),right=group(scene);
  front.visible=right.visible=false;
  const door=group(front,.05,0,2.32);
  block(right,wall,[.14,2.66,4.37],[2.24,1.42,.10],.026);
  for(const x of [-1.37,1.42])block(front,wall,[1.62,2.66,.13],[x,1.42,2.34],.026);
  block(front,wall,[1.12,.61,.13],[.04,2.44,2.34],.026);
  block(door,wood,[.87,2.04,.10],[0,1.11,.005],.025);
  block(door,cream,[.075,.055,.04],[.32,1.07,-.06],.016);
  block(scene,wallBase,[.14,.13,4.37],[2.24,.033,.10],.026);
  for(const x of [-1.37,1.42])block(scene,wallBase,[1.62,.13,.13],[x,.033,2.34],.026);
  block(scene,cream,[.91,.065,.18],[.05,.014,2.27],.018);
  scene.userData.cutWalls=[front,right];
  const window=group(scene,.11,1.70,-1.95);
  block(window,dark,[1.16,.88,.06],[0,0,0],.035);
  block(window,clay('#a2c8d0'),[1.04,.76,.07],[0,0,.032],.028);
  block(window,cream,[.037,.76,.035],[0,0,.082],.009);
  block(window,cream,[1.19,.082,.22],[0,-.44,.095],.022);
  for(const x of [-.47,.47]) {
    const curtain=clay('#e8d7bd');
    for(let i=0;i<4;i++)block(window,curtain,[.067,.90-.011*i,.038],[x+(i-1.5)*.061,.02,.105+(i%2)*.016],.020);
  }
  const bed=group(scene,-1.32,0,-1.0);
  block(bed,wood,[1.10,.24,1.70],[0,.18,.16],.045);
  block(bed,cream,[1.04,.21,1.65],[0,.38,.16],.066);
  block(bed,green,[1.05,.097,1.16],[0,.50,.37],.037);
  block(bed,cream,[.76,.14,.34],[0,.52,-.47],.062);
  if(dorm) {
    const second=group(scene,1.45,0,.70);
    block(second,wood,[.99,.22,1.49],[0,.17,0],.043);
    block(second,cream,[.92,.20,1.42],[0,.36,0],.060);
    block(second,lilac,[.92,.091,.98],[0,.48,.20],.04);
    block(second,cream,[.68,.14,.33],[0,.48,-.48],.055);
    block(scene,wood,[.30,.25,.34],[-.66,.16,1.12],.036);
  }
  const desk=group(scene,1.34,0,-1.36);
  block(desk,wood,[1.23,.092,.65],[0,.83,0],.033);
  for(const x of [-.53,.53])block(desk,wood,[.11,.83,.59],[x,.41,0],.023);
  block(desk,dark,[.54,.37,.045],[.11,1.11,-.14],.033);
  block(desk,clay('#9fcbc2'),[.47,.30,.03],[.11,1.11,-.106],.017);
  block(desk,cream,[.35,.035,.14],[.12,.894,.16],.014);
  block(desk,lilac,[.13,.05,.19],[-.39,.902,.13],.014);
  block(desk,cream,[.18,.032,.24],[-.38,.938,.135],.014);
  block(desk,wood,[.048,.26,.048],[.43,1.004,-.12],.020);
  object(desk,new T.ConeGeometry(.105,.16,20,1,true),cream,.43,1.16,-.12);
  if(sceneState.lamp!=='day') {
    const glow=new T.PointLight(color('lamp',sceneState.lamp),1.7,1.9,1.8);
    glow.position.set(.43,1.09,-.12);desk.add(glow);
  }
  const kitchen=group(scene,-1.85,0,1.25);
  block(kitchen,green,[.59,.77,1.06],[0,.40,0],.034);
  block(kitchen,cream,[.63,.09,1.10],[0,.82,0],.025);
  block(kitchen,dark,[.40,.022,.43],[0,.88,.20],.029);
  oval(kitchen,wood,[.127,.043,.127],[0,.918,.20]);
  block(kitchen,clay('#b7c0b4'),[.29,.02,.27],[0,.879,-.27],.035);
  block(kitchen,cream,[.06,.12,.05],[-.155,.928,-.29],.015);
  const phoneTable=group(scene,-.37,0,-1.69);
  block(phoneTable,wood,[.43,.67,.40],[0,.35,0],.040);
  block(phoneTable,dark,[.128,.031,.24],[.02,.715,.054],.021);
  block(phoneTable,clay('#a8c2c3'),[.104,.01,.201],[.02,.735,.054],.011);
  const drawer=group(scene,.86,0,.36);
  block(drawer,wood,[.64,.66,.46],[0,.34,0],.035);
  for(const y of [.24,.47]) {
    block(drawer,cream,[.56,.17,.035],[0,y,.232],.018);
    block(drawer,wood,[.17,.036,.034],[0,y,.263],.012);
  }
  block(drawer,clay('#e5bb91'),[.30,.023,.25],[.04,.681,-.025],.015);
  block(drawer,cream,[.24,.020,.18],[.035,.701,-.02],.011);
  if(poster) {
    block(scene,wood,[.67,.44,.08],[-1.23,1.55,-1.94],.026);
    object(scene,new T.PlaneGeometry(.60,.37),cardLabel(poster),-1.23,1.55,-1.891);
  }
  scene.userData.tiles=Array.from({length:15},(_,cell)=>{
    const [x,z]=gridAt(cell),tile=new T.Mesh(cellTile,cellFill);
    tile.position.set(x,.005,z);tile.rotation.x=-Math.PI/2;tile.visible=false;
    scene.add(tile);
    return tile;
  });
  scene.userData.items=sceneState.items.map(item=>furniture(scene,item));
  return scene;
}
