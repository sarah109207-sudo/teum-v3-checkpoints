import * as T from 'three';
import { block,clay,group,oval } from './model.mjs';

const paint=['#ce9b9b','#ded1b7','#c3c5bf','#b4c4aa','#abbec6','#d1b6a2'];
function lighting(scene) {
  const sun=new T.DirectionalLight('#fff0d8',2.35);
  sun.position.set(19,31,15);
  scene.add(sun,new T.HemisphereLight('#eff6ff','#aa8c73',1.85));
}

export function travelWindow(outfit) {
  const camera=new T.PerspectiveCamera(44,1,.035,85);
  const clips=new Map();
  return (renderer,aspect,kind,t,started,reduced)=>{
    if(!clips.has(kind))clips.set(kind,travelScene(kind,outfit));
    const {scene,landscape}=clips.get(kind);
    const seconds=reduced?0:Math.max(0,(t-started)*.001);
    for(const item of landscape)item.position.x=((item.userData.x+seconds*item.userData.speed+55)%110+110)%110-55;
    camera.position.set(.34,1.50,2.30);camera.lookAt(0,1.37,-1.45);
    camera.fov=aspect<.6?47:43;camera.aspect=aspect;camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  };
}

function travelScene(kind,outfit) {
  const scene=new T.Scene();scene.background=new T.Color(kind==='subway'?'#3b5359':'#b8d8d2');lighting(scene);
  const bus=kind==='bus'||kind==='transfer',subway=kind==='subway';
  const seat=clay(subway?'#668e84':bus?'#b28e72':'#598682');
  const wall=clay('#ead9be'),rubber=clay('#586666'),sill=clay('#c1aa91');
  for(const x of [-2.61,2.61])block(scene,wall,[3.0,3.1,.27],[x,1.56,-1.5],.08);
  block(scene,wall,[3.0,1.0,.30],[0,.55,-1.5],.08);
  block(scene,wall,[3.0,1.12,.30],[0,2.65,-1.5],.08);
  for(const x of [-1.09,1.09])block(scene,rubber,[.13,1.13,.19],[x,1.60,-1.34],.05);
  for(const y of [1.055,2.13])block(scene,rubber,[2.28,.11,.19],[0,y,-1.34],.04);
  block(scene,sill,[3.1,.09,.38],[0,.99,-1.30],.035);
  block(scene,seat,[.64,.94,.20],[-.50,.47,.74],.12);
  block(scene,seat,[.52,.30,.25],[-.50,1.01,.75],.085);
  block(scene,clay(outfit==='windbreaker'?'#697f8c':'#af946f'),[.30,.38,.18],[.53,.31,.87],.07);
  block(scene,clay(subway?'#6b8179':'#91a17b'),[132,.6,40],[0,.05,-8.3],.035);
  const landscape=[];
  for(let i=0;i<34;i++) {
    const x=i*3.42-54,z=-10-(i%4)*4,high=.54+((i*37)%14)*.29;
    const item=group(scene,x,0,z);
    item.userData={x,speed:subway?9:i%2?5.3:7.2};landscape.push(item);
    block(item,clay(subway?(i%2?'#79998d':'#546c69'):paint[i%paint.length]),[1.2+(i%4)*.22,high,1.5],[0,high*.5,0],.11);
    if(!subway)oval(item,clay('#8fa47a'),[.47,.79,.46],[-.8,.61,1.1]);
    else block(item,clay('#bfe5d4',{emissive:'#5f968b',emissiveIntensity:.45}),[.13,.84,.08],[0,1.3,.79],.025);
  }
  return {scene,landscape};
}
