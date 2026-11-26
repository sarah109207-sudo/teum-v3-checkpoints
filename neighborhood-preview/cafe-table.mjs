import * as T from 'three';
import { createProjectedCast } from './projected-cast.mjs';
import { block, clay, group, object } from './model.mjs';

const wood=clay('#9b6957'), latte=clay('#cf9e7e'), stool=clay('#93a388'), mug=clay('#faf0df');
const seats=[
  ['yuri',-.83,-.69,.25],['taeo',0,-.86,.05],['minji',.83,-.69,-.26],
  ['youngWoman',-1.18,.24,1.25],['youngMan',1.18,.18,-1.18],['classmate',.09,.96,2.86],
];

export function cafeTable() {
  const scene=new T.Scene();
  scene.background=new T.Color('#ded1b9');
  const sun=new T.DirectionalLight('#fff0d3',2.0);
  sun.position.set(-3,5,4);
  scene.add(sun,new T.HemisphereLight('#fff4db','#ab9394',2.05));
  block(scene,clay('#b99a80'),[5.7,.12,5.8],[0,-.07,.6],.034);
  block(scene,clay('#d2b19a'),[5.7,2.7,.12],[0,1.25,-2.25],.035);
  block(scene,wood,[2.42,1.07,.08],[-.36,1.83,-2.16],.035);
  block(scene,clay('#b3beb0'),[2.29,.94,.06],[-.36,1.83,-2.102],.025);
  for(const x of [-.98,.26])block(scene,wood,[.05,.99,.07],[x,1.83,-2.06],.009);
  block(scene,wood,[2.55,.13,.22],[-.36,1.29,-2.05],.028);
  block(scene,latte,[2.0,.11,.91],[0,.825,.035],.052);
  for(const x of [-.69,.69])block(scene,wood,[.17,.80,.31],[x,.4,.035],.025);
  const models=[];
  for(const [index,[id,x,z,angle]] of seats.entries()) {
    const chair=group(scene,x,0,z);
    chair.rotation.y=angle;
    block(chair,stool,[.46,.11,.43],[0,.443,0],.052);
    block(chair,stool,[.46,.35,.075],[0,.63,-.19],.036);
    for(const dx of [-.153,.153])for(const dz of [-.142,.142])block(chair,wood,[.052,.43,.052],[dx,.22,dz],.012);
    const model=createProjectedCast(scene,id, {seated:true,shadow:false});
    model.root.position.set(x,.50-(model.sitHeight??.78),z);
    model.root.rotation.y=angle;
    models.push(model);
    const cupX=(index%3-1)*.58,cupZ=index<3?-.23:.27;
    object(scene,new T.CylinderGeometry(.061,.046,.115,16),mug,cupX,.925,cupZ);
    object(scene,new T.CircleGeometry(.049,16),wood,cupX,.984,cupZ).rotation.x=-Math.PI/2;
  }
  models.forEach(model=>model.animate(0,0,false));
  scene.userData.actorCount=models.length;
  return scene;
}
