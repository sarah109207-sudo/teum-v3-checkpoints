import * as T from 'three';
import { createAvatar } from './avatar.mjs';
import { createReviewAvatar, looks } from './avatar-look-mockup.mjs';
import { osmStreetScene } from './osm-scene.mjs';
import { groundHeight } from './town.mjs';
import { drawBase } from './osm-map.mjs';
import { contact } from './scenes.mjs';

const compare=document.querySelector('#comparison'), dialogue=document.querySelector('#dialogues');
const dialogueMode=new URLSearchParams(location.search).has('dialogue');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.NeutralToneMapping;
renderer.toneMappingExposure=.98;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.shadowMap.enabled=true;

const references=[{id:'current',name:'지금 캐릭터',detail:'현재 적용된 얼굴·카메라'},...looks];
const states=[
  {id:'neutral',label:'기본',line:'유리야, 오늘 수업 끝났어?'},
  {id:'smile',label:'웃음',line:'좋아. 사진 골랐어. 이따 보여 줄게.'},
  {id:'startled',label:'당황',line:'잠깐, 폰 날짜가 3년 뒤로 떠.'},
];

function frame(canvas,scene,camera) {
  if(renderer.domElement.width!==canvas.width||renderer.domElement.height!==canvas.height) {
    renderer.setSize(canvas.width,canvas.height,false);
  }
  renderer.render(scene,camera);
  canvas.getContext('2d').drawImage(renderer.domElement,0,0);
}

function studio(lightRim=true, background='#e3e5d9') {
  const scene=new T.Scene();
  scene.background=new T.Color(background);
  scene.add(new T.HemisphereLight('#fffaf4','#b7afaa',1.90));
  const key=new T.DirectionalLight('#fff8ef',2.28);
  key.position.set(-3,4,5);scene.add(key);
  if(lightRim) {
    const rim=new T.DirectionalLight('#ffebcf',2.60);
    rim.position.set(4,2,-5);scene.add(rim);
  }
  return scene;
}

function portraitCamera(aspect,torso=false) {
  const high=torso?1.24:.92;
  const camera=new T.OrthographicCamera(-high*aspect/2,high*aspect/2,high/2,-high/2,.1,14);
  camera.position.set(torso?.40:0,1.70,5.0);
  camera.lookAt(0,torso?1.43:1.635,0);
  return camera;
}

const x=-30.75,z=-51, position=new T.Vector3(x,groundHeight(x,z),z);
const street=osmStreetScene();
street.userData.update(x,z,47,0,new Set());
const rim=new T.DirectionalLight('#fff0dc',1.72);
rim.position.set(x+4,4,z-6);rim.target.position.copy(position);street.add(rim,rim.target);
contact(street,1.24,.83,x,z,.72);

function overhead(current) {
  const camera=new T.PerspectiveCamera(current?41:40,390/844,.06,65);
  const yaw=-.37, distance=current?13.6:13.1, pitch=T.MathUtils.degToRad(current?36:29);
  const focus=new T.Vector3(x-Math.tan(yaw)*1.86+.13,position.y+.85,z-1.86);
  camera.position.copy(focus).add(new T.Vector3(Math.sin(yaw)*distance,distance*Math.tan(pitch),Math.cos(yaw)*distance));
  camera.lookAt(focus);camera.updateMatrixWorld();
  return camera;
}

function addModel(scene, option) {
  return option.id==='current'
    ? createAvatar(scene,{coat:'#638582',face:'basic'})
    : createReviewAvatar(scene,option);
}

function gameFrame(canvas,option) {
  const current=option.id==='current',camera=overhead(current);
  const avatar=addModel(street,option);
  avatar.root.position.copy(position);
  avatar.root.rotation.y=current?-.22:.13;
  rim.visible=!current;
  if(current)avatar.animate(.016,1,false);
  else avatar.pose(1,{turn:-Math.PI/6,lift:.20});
  street.userData.occlusion(camera,position,'overhead',performance.now()+10000+lookIndex(option)*100);
  frame(canvas,street,camera);
  street.remove(avatar.root);
}
const lookIndex=option=>references.indexOf(option);

function mapIn(tile) {
  const map=tile.querySelector('.map canvas');
  const toPixel=drawBase(map.getContext('2d'),map.width,map.height);
  const [px,pz]=toPixel(x,z);
  const context=map.getContext('2d');
  context.fillStyle='#3b796b';context.strokeStyle='#fff5df';context.lineWidth=2.8;
  context.beginPath();context.arc(px,pz,6.8,0,Math.PI*2);context.fill();context.stroke();
}

const gameHUD=`<div class="phone-ui" aria-hidden="true"><div class="area"><small>조치원 · 1장</small>서창리 골목</div><div class="map">동네 지도<canvas width="175" height="110"></canvas></div><span class="phone-button">폰</span></div><a class="osm-credit" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>`;

let timer=0;
function live(paint,canvas) {
  cancelAnimationFrame(timer);
  if(reduced.matches) {paint(0);return;}
  const start=performance.now();
  let last=-Infinity;
  const advance=now=>{
    const elapsed=(now-start)/1000;
    if(now-last>=42){paint(elapsed);last=now;}
    if(elapsed<5&&canvas.isConnected)timer=requestAnimationFrame(advance);
    else paint(0);
  };
  timer=requestAnimationFrame(advance);
}

function compareLook(option,index) {
  const card=document.createElement('article');
  const current=index===0;
  card.className=current?'sample original':'sample';
  card.dataset.look=option.id;
  card.innerHTML=`<div class="sample-head"><span class="tag">${current?'기존':['A','B','C'][index-1]}</span><div><h2>${option.name}</h2><p>${option.detail}</p></div></div>
    <button class="portrait" type="button" aria-label="${option.name} 눈 깜빡임 보기"><canvas width="488" height="408" aria-label="${option.name} 정면"></canvas></button>
    <div class="game"><canvas width="390" height="844" aria-label="${option.name} 게임 카메라"></canvas>${gameHUD}</div>`;
  compare.append(card);
  const portrait=card.querySelector('.portrait canvas'),scene=studio(!current);
  const avatar=addModel(scene,option),camera=portraitCamera(portrait.width/portrait.height);
  const paint=elapsed=>{
    if(current)avatar.animate(.016,elapsed,false);
    else avatar.pose(elapsed);
    portrait.dataset.blink=String(current?elapsed%4.25>4.08:elapsed%4.1>3.93);
    frame(portrait,scene,camera);
  };
  paint(0);
  card.querySelector('button').addEventListener('click',()=>live(paint,portrait));
  gameFrame(card.querySelector('.game > canvas'),option);mapIn(card);
}

function talkCard(state,baseFrame) {
  const option=looks[0],tile=document.createElement('article');
  tile.className='dialogue-demo';
  tile.innerHTML=`<div class="dialog-back"><canvas width="390" height="844" aria-hidden="true"></canvas></div>${gameHUD}
    <div class="dialogue-stack"><div class="actor"><canvas width="306" height="438" aria-label="고세종 상반신"></canvas><span class="tag"></span></div><div class="speech"><p class="speaker">고세종</p><p class="dialogue-text"></p><button class="continue">계속</button></div></div>`;
  dialogue.append(tile);
  tile.querySelector('.dialog-back canvas').getContext('2d').drawImage(baseFrame,0,0);
  mapIn(tile);
  const portrait=tile.querySelector('.actor canvas'),scene=studio(true,'#dbe6d7'),avatar=addModel(scene,option);
  const camera=portraitCamera(portrait.width/portrait.height,true);
  avatar.root.rotation.y=.21;
  let selected=state;
  const paint=elapsed=>{
    avatar.pose(elapsed,{expression:selected.id,turn:-.09,lift:.035,speaking:true});
    frame(portrait,scene,camera);
  };
  const say=()=>{
    tile.dataset.expression=selected.id;
    tile.querySelector('.tag').textContent=selected.label;
    tile.querySelector('.dialogue-text').textContent=selected.line;
    paint(0);
  };
  say();
  tile.querySelector('.continue').addEventListener('click',()=>{
    selected=states[(states.indexOf(selected)+1)%states.length];say();live(paint,portrait);
  });
}

if(dialogueMode) {
  compare.hidden=true;dialogue.hidden=false;
  document.querySelector('#title').textContent='대화창 상반신 초상화';
  document.querySelector('#subtitle').textContent='A · 같은 3D 모델의 기본 · 웃음 · 당황';
  const baseFrame=document.createElement('canvas');
  baseFrame.width=390;baseFrame.height=844;
  gameFrame(baseFrame,looks[0]);
  for(const state of states)talkCard(state,baseFrame);
} else {
  for(const [index,option] of references.entries())compareLook(option,index);
}
document.documentElement.dataset.ready='true';
