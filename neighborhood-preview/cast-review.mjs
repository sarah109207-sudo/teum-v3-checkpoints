import * as T from 'three';
import { createAvatar } from './avatar.mjs';
import { points } from './town.mjs';
import { contact } from './scenes.mjs';

const cast = [
  ['landlord','파마머리 · 앞치마','#ead8ce'],
  ['clerk','단정한 셔츠 · 목걸이 명찰','#dce5e2'],
  ['yuri','긴 머리 · 알바 앞치마','#e5e5d5'],
  ['prof','흰머리 · 카디건','#e6dbcd'],
  ['minji','단발 · 큰 헤드폰','#e5ddec'],
  ['taeo','모자 · 카메라 가방','#dce5db'],
];

const renderer=new T.WebGLRenderer({ antialias:true, preserveDrawingBuffer:true });
renderer.setSize(560,590,false);
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.NeutralToneMapping;
renderer.toneMappingExposure=1;

const gallery=document.querySelector('#cast');
const camera=new T.OrthographicCamera(-1.18,1.18,1.244,-1.244,.1,12);
camera.position.set(.11,1.46,5);
camera.lookAt(0,1.02,0);

cast.forEach(([id,details,back],i)=>{
  const scene=new T.Scene();
  scene.background=new T.Color(back);
  scene.add(new T.HemisphereLight('#fffbef','#bcaa95',2.15));
  const daylight=new T.DirectionalLight('#fff1df',2.28);
  daylight.position.set(-3,5,4);
  scene.add(daylight);
  contact(scene,1.25,.88,0,0,.56);
  const avatar=createAvatar(scene,points[id]);
  avatar.root.rotation.y=[-.12,-.16,.27,-.17,.20,.18][i];
  avatar.animate(.016,1,false);
  renderer.render(scene,camera);
  const tile=document.createElement('article');
  tile.dataset.npc=id;
  const portrait=document.createElement('img');
  portrait.src=renderer.domElement.toDataURL('image/png');
  portrait.alt=points[id].name;
  const caption=document.createElement('div');
  const name=document.createElement('h2');
  name.textContent=points[id].name;
  const notes=document.createElement('p');
  notes.textContent=details;
  caption.append(name,notes);
  tile.append(portrait,caption);
  gallery.append(tile);
});

await Promise.all([...gallery.querySelectorAll('img')].map(image=>image.decode()));
renderer.dispose();
document.documentElement.dataset.ready='true';
