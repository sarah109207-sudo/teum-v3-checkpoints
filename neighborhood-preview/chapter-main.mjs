import * as T from 'three';
import { createAvatar } from './avatar.mjs';
import { chapterInterior, contact } from './scenes.mjs';
import { osmStreetScene } from './osm-scene.mjs';
import { followRoute, routeMeasure } from './osm-street-decor.mjs';
import { drawBase } from './osm-map.mjs';
import { byPlace, districtOf, groundHeight, insidePlaces, isWalkable, pathBetween, places, points, walkPoint, walkSpeed, worldBounds } from './town.mjs';
import { answerRentQuestion, cards, choiceDialogue, chooseJob, cleared, coats, complete, confirmRentNotice, currentQuest, defaultProfile, level,
  nextRentQuestion, npcName, objective, normalizeProfile, questDecision, quests, readSave, recruit, rentCheckContent, rentQuestAvailable,
  rentRetryFields, retryRentAnswer, startChapter, trackedObjective, writeSave } from './chapter.mjs';
import { dialogueLines, esc, overlayContent, readFinanceAmount, readFinances, readProfile, refreshFinanceInput, refreshIdentity } from './interface.mjs';

const $ = selector => document.querySelector(selector);
const root = $('#preview'), surface = $('#world'), markerLayer = $('#markers'), sheet = $('#overlays');
const map = $('#minimap'), context = map.getContext('2d'), joystick = $('#joystick');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const key = 'teum.chapter1.v1';
const fpsKey='teum.dev.fps';
let fpsEnabled=false;
try {fpsEnabled=localStorage.getItem(fpsKey)==='1';} catch { /* Storage can be disabled. */ }
const fpsReadout=$('#fps-readout');
fpsReadout.hidden=!fpsEnabled;
let fpsOrigin=0,fpsFrames=0,mapIntroSeen=false;
const keyboard = new Set(), stick = new T.Vector2(), pointer = new T.Vector2();
const camera = new T.PerspectiveCamera(39,1,.06,65);
const street = osmStreetScene(), interiors = new Map();
const avatars = new Map();
const playerShadow = contact(street,1.28,.92,0,0,.76);
const position = new T.Vector3(byPlace.home.doorX,0,byPlace.home.doorZ);
const direction = new T.Vector3(), ray = new T.Raycaster(), floor = new T.Plane(new T.Vector3(0,1,0),0);
const eye = new T.Vector3(), aim = new T.Vector3(), focus = new T.Vector3(), projected = new T.Vector3();
const routeMaterial = new T.LineDashedMaterial({ color:'#b2ede0',dashSize:.21,gapSize:.13,transparent:true,opacity:.95,depthTest:false });
const glow = new T.Mesh(new T.CylinderGeometry(.077,.25,2.85,18,1,true),new T.MeshBasicMaterial({color:'#dff4b9',transparent:true,opacity:.35,depthWrite:false,side:T.DoubleSide}));
const ring = new T.Mesh(new T.RingGeometry(.37,.49,32),new T.MeshBasicMaterial({color:'#dff0ae',side:T.DoubleSide,transparent:true,opacity:.82}));
ring.rotation.x=-Math.PI/2;
const targetLight = new T.Group();
glow.position.y=1.43;
targetLight.add(glow,ring);
street.add(targetLight);
const ambient = [
  { model:createAvatar(street,{coat:'#b89981',hair:'parted',shape:'long',garment:'shirt',gear:'backpack',trousers:'#747f84'}), place:byPlace.home, offset:[-7,-2], speed:1.04 },
  { model:createAvatar(street,{coat:'#9aaab3',hair:'bob',shape:'round',garment:'sweatshirt',trousers:'#656272'}), place:byPlace.office, offset:[2,10], speed:.94 },
  { model:createAvatar(street,{coat:'#b6a1af',hair:'long',face:'glasses',shape:'slim',garment:'cardigan',trousers:'#756b5c'}), place:byPlace.station, offset:[9,4], speed:.89 },
  { model:createAvatar(street,{coat:'#a9b7c0',hair:'bob',shape:'slim',garment:'shirt',gear:'backpack',trousers:'#7b737f'}), place:byPlace.campus, offset:[-5,11], speed:.88 },
  { model:createAvatar(street,{coat:'#c8ad92',hair:'perm',shape:'round',mature:true,garment:'cardigan',trousers:'#7e7768'}), place:byPlace.office, offset:[-9,4], speed:.81 },
  { model:createAvatar(street,{coat:'#a9b798',hair:'parted',shape:'long',garment:'shirt',gear:'backpack',trousers:'#767982'}), place:byPlace.hall, offset:[7,10], speed:1.16 },
  { model:createAvatar(street,{coat:'#b5a7b6',hair:'silver',shape:'round',mature:true,garment:'cardigan',trousers:'#706e67'}), place:byPlace.home, offset:[12,6], speed:.70 },
];
for (const [index, actor] of ambient.entries()) {
  const start={x:actor.place.doorX,z:actor.place.doorZ};
  const end=walkPoint(start.x+actor.offset[0],start.z+actor.offset[1]);
  actor.route=routeMeasure([start,...(end ? pathBetween(start,end) : [])].map(({x,z})=>[x,z]));
  actor.model.root.scale.setScalar(index ? .83 : .87);
}

let game, renderer, player;
let view='inside', place='home', outsideView='overhead', panel=null, pendingLevel=false, guide='', routeLine;
let width=1, height=1, yaw=-.37, shoulder=0, angleSnap=true, walkPath=[], meters=0, gesture, stickId;
let lastTime=0, nextMap=0, nextMeasure=0, isMoving=false, priorNear='', returnFocus=null, previousMarker='';
let keyTimer, freezeUntil=0, audioContext;
let routeCache, fpsAverage=17, qualityRadius=51, reducedDetail=false, nextQuality=0, nextShadow=0, lastScene;
const markerControls=new Map();
const mapBase=document.createElement('canvas');mapBase.width=map.width;mapBase.height=map.height;
const minimapPoint=drawBase(mapBase.getContext('2d'),map.width,map.height);

function actor(id, scene) {
  const point=points[id];
  const model=createAvatar(scene,point);
  model.root.position.set(...point.at);
  if (id==='landlord') model.root.scale.set(.99,.96,.99);
  if (id==='yuri') model.root.rotation.y=-.26;
  avatars.set(id,model);
}
actor('yuri',street);

function sceneFor(id) {
  if (!interiors.has(id)) {
    const scene=chapterInterior(id);
    for (const [name,point] of Object.entries(points)) if (point.place===id && point.type==='npc') actor(name,scene);
    interiors.set(id,scene);
  }
  return interiors.get(id);
}

function addPlayer(profile) {
  if (player) street.remove(player.root);
  player=createAvatar(street,{face:profile.face,coat:coats[profile.coat]});
  player.root.rotation.y=-.22;
  player.root.position.copy(position);
}

try {
  const raw=localStorage.getItem(key);
  if (raw) game=readSave(raw);
} catch { /* Unreadable or disabled storage can start a new session. */ }
if (game) {
  position.set(game.position[0],groundHeight(...game.position),game.position[1]);
  place=insidePlaces.some(item=>item.id===game.place) ? game.place : '';
  view=place?'inside':'overhead';
  meters=Number(game.meters)||0;
}
addPlayer(game?.personal || defaultProfile());
sceneFor(place || 'home');

try {
  renderer=new T.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.NeutralToneMapping;
  renderer.toneMappingExposure=.98;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.domElement.setAttribute('aria-hidden','true');
  surface.append(renderer.domElement);
  root.dataset.renderer='three-webgl';
} catch (error) {
  $('#unavailable').hidden=false;
  console.error(error);
}

function resize() {
  const rect=surface.getBoundingClientRect();
  width=rect.width; height=rect.height;
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  renderer?.setPixelRatio(Math.min(devicePixelRatio||1,reducedDetail ? 1 : 1.32));
  renderer?.setSize(width,height,false);
  angleSnap=true;
}

function showMapIntro() {
  if(mapIntroSeen)return;
  mapIntroSeen=true;
  const notice=$('#map-intro');
  notice.hidden=false;
  setTimeout(()=>{notice.hidden=true;},3000);
}

function toggleFPS() {
  fpsEnabled=!fpsEnabled;
  try {localStorage.setItem(fpsKey,fpsEnabled?'1':'0');} catch { /* The toggle works for the current page. */ }
  fpsFrames=0;fpsOrigin=0;
  fpsReadout.hidden=!fpsEnabled;
  fpsReadout.textContent='– FPS';
  setPanel(panel);
  sheet.querySelector('[data-action="toggle-fps"]')?.focus({preventScroll:true});
}

function save() {
  if (!game) return;
  game={...game,place:place || 'street',position:[position.x,position.z],meters};
  try { localStorage.setItem(key,writeSave(game)); } catch { /* Privacy modes may disallow storage. */ }
}

function destinationFor(target) {
  const point=points[target];
  if (!point) return null;
  if (point.place==='street') return {x:point.at[0],z:point.at[2]};
  const named=byPlace[point.place];
  return {x:named.doorX,z:named.doorZ};
}

const where = (point,x,z) => Math.hypot((point.x ?? point.doorX)-x,(point.z ?? point.doorZ)-z);
const nearbyDoor = () => view==='inside' ? null : insidePlaces.find(item=>Math.hypot(item.doorX-position.x,item.doorZ-position.z)<1.1);

function closeTarget(questId) {
  if (!game) return null;
  const goal=objective(game,questId);
  if (!goal?.point) return null;
  if (view==='inside') return goal.point.place===place ? goal : null;
  const point=goal.point;
  if (!['street','stop'].includes(point.place)) return null;
  const spot=destinationFor(goal.target);
  return where(spot,position.x,position.z)<1.08 ? goal : null;
}

function mapState(refresh=false) {
  const goal=game&&trackedObjective(game);
  const target=goal?.point ? {...destinationFor(goal.target),mark:goal.mark} : null;
  const selected=guide==='objective' ? target : guide ? {x:byPlace[guide].doorX,z:byPlace[guide].doorZ} : null;
  if(selected&&(refresh||!routeCache||routeCache.x!==selected.x||routeCache.z!==selected.z||Math.hypot(routeCache.fromX-position.x,routeCache.fromZ-position.z)>10)) {
    routeCache={...selected,fromX:position.x,fromZ:position.z,path:pathBetween(position,selected)};
  }
  return {position,guide,target,selected,walkEnabled:view!=='inside',path:selected ? routeCache.path : []};
}

function paintMap() {
  const {target,path}=mapState(), w=map.width,h=map.height;
  const X=x=>minimapPoint(x,0)[0], Z=z=>minimapPoint(0,z)[1];
  const rect=(x,y,wide,high,color,r=6)=>{context.fillStyle=color;context.beginPath();context.roundRect(x,y,wide,high,r);context.fill();};
  context.drawImage(mapBase,0,0);
  context.textAlign='center'; context.textBaseline='middle';
  if (path.length) {
    context.strokeStyle='#487166';context.lineWidth=4;context.setLineDash([5,5]);context.beginPath();context.moveTo(X(position.x),Z(position.z));
    for (const p of path) context.lineTo(X(p.x),Z(p.z));
    context.stroke();context.setLineDash([]);
  }
  const unit = w / Math.max(1,map.clientWidth);
  const textHeight = 16*unit;
  const named = places.toSorted((a,b)=>Math.hypot(a.x-position.x,a.z-position.z)-Math.hypot(b.x-position.x,b.z-position.z));
  const occupied = [{x:X(position.x)-11,y:Z(position.z)-11,width:22,height:22}];
  if (target) occupied.push({x:X(target.x)-11,y:Z(target.z)-11,width:22,height:22});
  context.font=`800 ${13*unit}px Malgun Gothic, sans-serif`;
  let drawn=0;
  for (const item of named) {
    const boxWidth=context.measureText(item.short).width+8*unit;
    const x=T.MathUtils.clamp(X(item.x)-boxWidth/2,4,w-boxWidth-4);
    const options=[-1,-.5,.72,-1.72].map(offset=>({x,y:Z(item.z)+offset*textHeight,width:boxWidth,height:textHeight}));
    const label=options.find(box=>box.y>2&&box.y+box.height<h-2&&!occupied.some(other=>
      box.x<other.x+other.width+3&&box.x+box.width+3>other.x&&box.y<other.y+other.height+3&&box.y+box.height+3>other.y));
    if (!label) continue;
    rect(label.x,label.y,label.width,label.height,'#fbf2e3',6);
    context.fillStyle='#253b34';
    context.fillText(item.short,label.x+label.width/2,label.y+label.height*.54);
    occupied.push(label);
    if (++drawn===3) break;
  }
  map.dataset.labelCount=String(drawn);
  map.dataset.labelCssPx=(13*unit*map.clientWidth/w).toFixed(1);
  if (target) {
    rect(X(target.x)-9,Z(target.z)-9,18,18,'#8c503d',5);
    context.fillStyle='#fff2d1';context.font='900 14px sans-serif';context.fillText(target.mark,X(target.x),Z(target.z)+1);
    const a=Math.atan2(Z(target.z)-Z(position.z),X(target.x)-X(position.x));
    context.save();context.translate(X(position.x),Z(position.z));context.rotate(a);
    context.fillStyle='#4b7469';context.beginPath();context.moveTo(20,0);context.lineTo(11,-4);context.lineTo(11,4);context.closePath();context.fill();context.restore();
  }
  context.beginPath();context.arc(X(position.x),Z(position.z),6.2,0,Math.PI*2);context.fillStyle='#4f7b70';context.fill();context.strokeStyle='#fcf7ea';context.lineWidth=2.8;context.stroke();
}

function updateGuide() {
  if (routeLine) { street.remove(routeLine);routeLine.geometry.dispose();routeLine=null; }
  const map=mapState(true);
  const target=map.selected || map.target;
  targetLight.visible=!!target;
  if (target) targetLight.position.set(target.x,groundHeight(target.x,target.z)+.06,target.z);
  if (map.path.length) {
    const nodes=[position,...map.path].map(p=>new T.Vector3(p.x,groundHeight(p.x,p.z)+.055,p.z));
    routeLine=new T.Line(new T.BufferGeometry().setFromPoints(nodes),routeMaterial);
    routeLine.renderOrder=4;routeLine.computeLineDistances();street.add(routeLine);
  }
  paintMap();
}

function button(text, action, value='') { return `<button type="button" class="primary" data-chapter="${action}" data-value="${esc(value)}">${esc(text)}</button>`; }

function hud() {
  const indoor=view==='inside', quest=game&&trackedObjective(game), door=nearbyDoor(), near=closeTarget();
  root.dataset.view=view;root.dataset.place=place||'street';root.dataset.quest=quest?.q.id||'';
  $('#district').textContent='세종 · 조치원';
  $('#place').textContent=indoor ? byPlace[place].title : districtOf(position.x,position.z);
  $('#look').hidden=indoor;$('#look').setAttribute('aria-pressed',String(view==='shoulder'));
  $('#exit').hidden=!indoor;joystick.hidden=indoor;
  $('#mode').textContent=indoor?'1인칭':view==='shoulder'?'어깨 너머':'위에서 보기';
  $('#hint').hidden=indoor;
  if (!indoor) $('#hint').textContent=`걸은 거리 ${Math.floor(meters)}m`;
  const tracker=$('#tracker');tracker.hidden=!game;
  if (game) tracker.innerHTML=quest ? `<b>${esc(quest.q.title)}</b><small>${game.status[quest.q.id]==='accepted'?'진행 중':'다음'} · ${quest.member ? `${esc(npcName(quest.member))} (${game.party.length}/2)` : esc(quest.point?.name || '학과 공지')} · Lv ${level(game)}</small>` : `<b>1장 클리어</b><small>1년 뒤 폰 · Lv ${level(game)}</small>`;
  $('#actions').innerHTML=near ? button(near.point.type==='npc'?`${npcName(near.target)}${near.target==='landlord'?'에게 말 걸기':''}`:`${near.point.name} 보기`,'target',near.target)
    : door ? button(`${door.title} 들어가기`,'enter',door.id) : '';
  if (indoor && place==='home') {
    if (game && rentQuestAvailable(game)) {
      const label=game.status.rent==='accepted' ? '월세 지원 물어보기' : '월세 이야기 듣기';
      $('#actions').insertAdjacentHTML('beforeend',button(label,'rent-quest'));
    }
    $('#actions').insertAdjacentHTML('beforeend',button('내 방 보기','room'));
  }
  const routeMark=quest?.point && (indoor ? quest.point.place===place : ['street','stop'].includes(quest.point.place));
  const markerKey=routeMark ? `${quest.q.id}/${quest.target}/${quest.mark}` : '';
  if (markerKey!==previousMarker) {
    markerLayer.replaceChildren();markerControls.clear();previousMarker=markerKey;
    if (routeMark) {
      const action=document.createElement('button');
      action.type='button'; action.className=`quest-pin ${quest.mark==='?'?'question':''}`;
      action.dataset.chapter=quest.q.id==='rent'?'rent-quest':'target';action.dataset.value=quest.target;action.dataset.anchor=quest.point.type;
      action.setAttribute('aria-label',`${quest.point.name} ${quest.mark==='?'?'완료':'퀘스트'}`);action.textContent=quest.mark;
      markerLayer.append(action);markerControls.set(quest.target,action);
    }
  }
}

function placeMarkers() {
  for (const [id, el] of markerControls) {
    const point=points[id], model=avatars.get(id);
    if (point.type==='npc') projected.copy(model.root.position).addScaledVector(T.Object3D.DEFAULT_UP,2.01*model.root.scale.y);
    else projected.set(...point.at);
    projected.project(camera);
    el.hidden=projected.z< -1 || projected.z>1 || Math.abs(projected.x)>.97 || Math.abs(projected.y)>.97;
    if (!el.hidden) {el.style.left=`${(projected.x+1)*width/2}px`;el.style.top=`${(1-projected.y)*height/2}px`;}
  }
}

function setPanel(next) {
  clearTimeout(keyTimer);
  if (next?.kind!=='key') freezeUntil=0;
  const open=!!panel;
  if (!open && next) returnFocus=document.activeElement;
  panel=next;
  if (panel) { keyboard.clear();stick.set(0,0);walkPath=[]; }
  sheet.dataset.kind=panel?.kind||'';
  sheet.innerHTML=panel ? `<section class="panel ${panel.kind}" role="dialog" aria-modal="true" aria-labelledby="panel-title" tabindex="-1">${overlayContent(game,{...panel,fpsEnabled},mapState())}</section>` : '';
  if (panel) sheet.querySelector('.panel').focus({preventScroll:true});
  else if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
}

function playKeySound() {
  const Audio=window.AudioContext||window.webkitAudioContext;
  if (!Audio) return;
  try {
    audioContext ||= new Audio();
    audioContext.resume().catch(()=>{});
    const now=audioContext.currentTime;
    for (const [index,hz] of [523.25,659.25,880].entries()) {
      const oscillator=audioContext.createOscillator(), gain=audioContext.createGain();
      const at=now+index*.072;
      oscillator.type='sine';
      oscillator.frequency.value=hz;
      gain.gain.setValueAtTime(.001,at);
      gain.gain.exponentialRampToValueAtTime(.045,at+.012);
      gain.gain.exponentialRampToValueAtTime(.001,at+.19);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(at);
      oscillator.stop(at+.21);
    }
  } catch { /* The visuals remain available when browser audio is disabled. */ }
}

function revealKey(id) {
  setPanel({kind:'key',id});
  freezeUntil=performance.now()+300;
  playKeySound();
  try { navigator.vibrate?.([28,48,36]); } catch { /* Haptics depend on the device. */ }
  keyTimer=setTimeout(()=>{
    if (panel?.kind==='key'&&panel.id===id) setPanel({kind:'card',id,found:true});
  },1450);
}

function say(lines, finish, choices) {
  setPanel({kind:'dialogue',lines:dialogueLines(lines,game.personal),index:0,finish,choices});
}

function offer(q) {
  say(q.offer,index=>{
    if (index!==undefined) game=chooseJob(game,q.id,index);
    save();
    const next=()=>setPanel({kind:'quest',q});
    const follow=q.after?.[index??0];
    if (follow) say(follow,next);else next();
  },q.choices);
}

function afterReward() {
  if (cleared(game)) { setPanel({kind:'clear'});return; }
  const q=currentQuest(game);
  if (q.giver==='sys'&&game.status[q.id]==='found') offer(q);
  else setPanel(null);
}

function finishQuest(q, target) {
  const prior=level(game);
  const settled=complete(game,q.id,target);
  if (settled===game) return;
  game=settled;
  if (q.id!=='rent') guide='objective';
  pendingLevel=level(game)>prior;
  save();hud();updateGuide();revealKey(q.card);
}

function showRentRumor() {
  say([rentCheckContent.reversal.rumor],()=>{
    const checked=confirmRentNotice(game);
    const newHabit=checked!==game;
    if (newHabit) { game=checked;save(); }
    setPanel({kind:'rent-notice',newHabit});
  });
}

function continueRentCheck() {
  const field=nextRentQuestion(game);
  if (field) setPanel({kind:'rent-question',field});
  else if (game.status.rent==='completed') setPanel({kind:'card',id:quests.rent.card});
  else finishQuest(quests.rent,quests.rent.target);
}

function answerRent(value) {
  if (panel.retry) {
    const {card,remaining}=panel.retry;
    const next=retryRentAnswer(game,panel.field,value);
    if (next===game) return;
    game=next;save();showRentRetry(card,remaining);
    return;
  }
  const next=answerRentQuestion(game,panel.field,value);
  if (next===game) return;
  game=next;save();continueRentCheck();
}

function showRentRetry(card, fields) {
  const [field,...remaining]=fields;
  setPanel(field ? {kind:'rent-question',field,retry:{card,remaining}} : card);
}

function interactWith(id, questId) {
  const goal=objective(game,questId);
  if (goal?.target!==id) return;
  const close=closeTarget(questId);
  if (!close) {
    if (view!=='inside') beginWalk(destinationFor(id));
    return;
  }
  const q=goal.q;
  if (game.status[q.id]!=='accepted') { offer(q);return; }
  if (q.id==='rent') {
    if (game.rentCheck.noticeRead) continueRentCheck();
    else say(q.done,showRentRumor);
    return;
  }
  if (goal.member) {
    say(q.party_lines[id],()=>{
      game=recruit(game,id);save();hud();updateGuide();
      setPanel(game.party.length===q.party.length ? {kind:'party'} : null);
    });
    return;
  }
  say(choiceDialogue(game,q),()=>finishQuest(q,id));
}

function enter(id) {
  if (nearbyDoor()?.id!==id) return;
  outsideView=view;view='inside';place=id;walkPath=[];keyboard.clear();
  position.set(byPlace[id].doorX,0,byPlace[id].doorZ);
  sceneFor(id);angleSnap=true;priorNear='';save();hud();updateGuide();
}

function leave() {
  if (view!=='inside') return;
  const origin=byPlace[place];
  position.set(origin.doorX,groundHeight(origin.doorX,origin.doorZ),origin.doorZ);
  player.root.rotation.y=origin.angle;
  place='';view=outsideView;angleSnap=true;priorNear='';
  if (view==='shoulder') shoulder=Math.PI;
  showMapIntro();
  save();hud();updateGuide();
}

function toggleLook() {
  if (view==='inside') return;
  view=view==='shoulder'?'overhead':'shoulder';angleSnap=true;
  if (view==='shoulder') {
    const state=mapState(),target=state.selected||state.target;
    const point=target && where(target,position.x,position.z)>1.5 ? target : {x:position.x+3,z:position.z-.48};
    shoulder=Math.atan2(point.x-position.x,point.z-position.z);
    player.root.rotation.y=shoulder;
  }
  hud();
}

function beginWalk(to) {
  if (view==='inside'||!to) return;
  walkPath=pathBetween(position,to);
}

function faceCamera(delta) {
  if (view==='inside') {
    const active=closeTarget();const at=active?.point.at;
    eye.set(0,1.62,2.68);
    aim.set(at ? at[0]*.60 : .05,1.41,-1.59);
    camera.fov=66;
  } else if (view==='shoulder') {
    direction.set(Math.sin(shoulder),0,Math.cos(shoulder));
    eye.copy(position).addScaledVector(direction,-3.98);
    eye.x-=direction.z*.76;eye.z+=direction.x*.76;eye.y=1.68+position.y;
    aim.copy(position).addScaledVector(direction,4.38);aim.y=1.44+position.y;
    camera.fov=53;
  } else {
    const z=position.z-1.86;
    const distance=13.6, pitch=T.MathUtils.degToRad(36);
    aim.set(position.x-Math.tan(yaw)*(position.z-z)+.13,.85+position.y,z);
    eye.set(aim.x+Math.sin(yaw)*distance,aim.y+distance*Math.tan(pitch),aim.z+Math.cos(yaw)*distance);
    camera.fov=41;
  }
  const ease=angleSnap||reduced.matches?1:1-Math.exp(-delta*10);
  camera.position.lerp(eye,ease);focus.lerp(aim,ease);camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld();angleSnap=false;
}

function stride(delta) {
  if (view==='inside'||panel) return false;
  let dx=Number(keyboard.has('d')||keyboard.has('arrowright'))-Number(keyboard.has('a')||keyboard.has('arrowleft'));
  let dz=Number(keyboard.has('s')||keyboard.has('arrowdown'))-Number(keyboard.has('w')||keyboard.has('arrowup'));
  const angle=view==='shoulder' ? shoulder+Math.PI : yaw;
  if (stick.lengthSq()>.012) {
    dx+=stick.x*Math.cos(angle)+stick.y*Math.sin(angle);
    dz+=stick.y*Math.cos(angle)-stick.x*Math.sin(angle);
  }
  const speed=walkSpeed*delta;
  if (dx||dz) {
    walkPath=[];
    const magnitude=Math.max(Math.hypot(dx,dz),1);dx*=speed/magnitude;dz*=speed/magnitude;
  } else if (walkPath.length) {
    while(walkPath.length&&where(walkPath[0],position.x,position.z)<.08)walkPath.shift();
    if(walkPath.length) {
      const next=walkPath[0];dx=next.x-position.x;dz=next.z-position.z;
      const scale=Math.min(1,speed/Math.hypot(dx,dz));dx*=scale;dz*=scale;
    }
  }
  let x=position.x+dx,z=position.z+dz;
  if(!isWalkable(x,z)) {
    x=isWalkable(x,position.z)?x:position.x;
    z=isWalkable(x,z)?z:position.z;
  }
  const moved=Math.hypot(x-position.x,z-position.z);
  if (moved>.0001) {
    const facing=Math.atan2(x-position.x,z-position.z);
    const previous=player.root.rotation.y;
    player.root.rotation.y=previous+Math.atan2(Math.sin(facing-previous),Math.cos(facing-previous))*Math.min(delta*14,1);
    if (view==='shoulder') shoulder+=Math.atan2(Math.sin(facing-shoulder),Math.cos(facing-shoulder))*Math.min(delta*2.8,1);
    position.set(x,groundHeight(x,z),z);meters+=moved;
  }
  const spot=closeTarget()?.target || nearbyDoor()?.id || '';
  if (spot!==priorNear) {priorNear=spot;hud();}
  return moved>.0001;
}

function tick(t) {
  const elapsed=t/1000, frame=lastTime?t-lastTime:17, delta=Math.min(.36,frame/1000);
  lastTime=t;
  if(fpsEnabled&&!document.hidden) {
    if(fpsOrigin)fpsFrames++;
    else fpsOrigin=t;
    if(t-fpsOrigin>=730) {
      fpsReadout.textContent=`${Math.round(1000*fpsFrames/(t-fpsOrigin))} FPS`;
      fpsOrigin=t;fpsFrames=0;
    }
  }
  const frozen=t<freezeUntil;
  root.toggleAttribute('data-frozen',frozen);
  if (frozen) { requestAnimationFrame(tick); return; }
  // Keep walking on time when rendering stalls, with short steps for wall collisions.
  const steps=Math.max(1,Math.ceil(delta/.05));
  let moving=false;
  for (let step=0;step<steps;step++) moving=stride(delta/steps)||moving;
  if (isMoving&&!moving) {save();if(guide)updateGuide();}
  isMoving=moving;
  const scene=view==='inside'?sceneFor(place):street;
  if (view!=='inside') {
    fpsAverage=fpsAverage*.95+Math.min(frame,240)*.05;
    if(t>nextQuality) {
      const narrow=fpsAverage>46||(reducedDetail&&fpsAverage>32);
      if(narrow!==reducedDetail) {
        reducedDetail=narrow;
        renderer.setPixelRatio(Math.min(devicePixelRatio||1,reducedDetail ? 1 : 1.32));
        renderer.setSize(width,height,false);
      }
      qualityRadius=reducedDetail?34:48;
      nextQuality=t+1500;
    }
    street.userData.update(position.x,position.z,qualityRadius,elapsed);
    player.root.position.copy(position);
    playerShadow.position.set(position.x,position.y+.019,position.z);
    player.animate(delta,elapsed,moving);
    let shown=0;
    for (const [index,person] of ambient.entries()) {
      const {length}=person.route;
      person.model.root.visible=length>0&&shown<(reducedDetail?2:3)&&where({x:person.place.doorX,z:person.place.doorZ},position.x,position.z)<26;
      if(!person.model.root.visible)continue;
      const phase=(elapsed*person.speed+index*4.1)%(2*length),back=phase>length;
      const at=followRoute(person.route,back?2*length-phase:phase);
      person.model.root.position.set(at.x,groundHeight(at.x,at.z),at.z);
      person.model.root.rotation.y=Math.atan2(at.dx,at.dz)+(back?Math.PI:0);
      person.model.animate(delta,elapsed,true);shown++;
    }
    root.dataset.ambient=String(shown);
    glow.material.opacity=.21+Math.sin(elapsed*2.3)*.055;
  }
  for (const [id, model] of avatars) if (points[id].place===(place||'street')) {
    model.animate(delta,elapsed,false,panel?.kind==='dialogue'&&panel.lines[panel.index][0]===id);
  }
  if(lastScene!==scene||t>nextShadow) {renderer.shadowMap.needsUpdate=true;nextShadow=t+150;lastScene=scene;}
  faceCamera(delta);
  if(view!=='inside') {
    const visible=street.userData.occlusion(camera,position,view,t);
    if(visible) {
      root.dataset.occludedBuildings=String(visible.faded);
      root.dataset.visibleBuildings=String(visible.drawn);
      root.dataset.detailedBuildings=String(visible.detailed);
    }
  }
  renderer.render(scene,camera);placeMarkers();
  if (view!=='inside'&&t>nextMeasure) {
    const bounds=player.projectedBounds(camera);
    root.dataset.avatarHeight=bounds.height.toFixed(3);
    root.dataset.avatarX=bounds.x.toFixed(3);
    root.dataset.avatarArea=(bounds.width*bounds.height).toFixed(3);
    root.dataset.measuredView=view;
    nextMeasure=t+135;
  }
  if (t>nextMap) { paintMap(); if (view!=='inside') {$('#hint').textContent=`걸은 거리 ${Math.floor(meters)}m`;$('#place').textContent=districtOf(position.x,position.z);}nextMap=t+210; }
  root.dataset.walking=String(moving);root.dataset.position=`${position.x.toFixed(2)},${position.z.toFixed(2)}`;
  root.dataset.meters=meters.toFixed(2);
  root.dataset.frameMs=fpsAverage.toFixed(1);
  requestAnimationFrame(tick);
}

$('#map-button').addEventListener('click',()=>game&&setPanel({kind:'map'}));
$('#look').addEventListener('click',toggleLook);
$('#exit').addEventListener('click',leave);
$('#phone').addEventListener('click',()=>game&&setPanel({kind:'phone',tab:'messages'}));
$('#tracker').addEventListener('click',()=>{
  const q=trackedObjective(game);
  if (!q) setPanel({kind:'clear'});
  else if (q.q.giver==='sys'&&game.status[q.q.id]!=='accepted') offer(q.q);
  else if (closeTarget(q.q.id)) interactWith(q.target,q.q.id);
  else {guide='objective';updateGuide();setPanel({kind:'map'});}
});

root.addEventListener('click',event=>{
  const button=event.target.closest('[data-chapter]');
  if (!button || !game || panel) return;
  const {chapter,value}=button.dataset;
  if (chapter==='enter') enter(value);
  else if (chapter==='target') interactWith(value);
  else if (chapter==='rent-quest'&&view==='inside'&&place==='home') interactWith('landlord','rent');
  else if (chapter==='room') setPanel({kind:'room'});
});

sheet.addEventListener('click',event=>{
  const action=event.target.closest('[data-action]');if(!action||!panel) return;
  const {action:name,value}=action.dataset;
  if (name==='close') { if (panel.kind==='card'&&panel.found) finishCard();else setPanel(panel.retry?.card ?? null); }
  else if (name==='next-line') {
    if (panel.index+1<panel.lines.length) setPanel({...panel,index:panel.index+1});
    else panel.finish?.();
  } else if (name==='choice') panel.finish?.(Number(value));
  else if (name==='accept'||name==='defer') {
    game=questDecision(game,value,name==='accept'?'accepted':'deferred');
    guide='objective';
    save();hud();updateGuide();setPanel(null);
  } else if (name==='guide') {guide=value;updateGuide();setPanel({kind:'map'});}
  else if (name==='walk-guidance') {const spot=mapState().selected;setPanel(null);beginWalk(spot);}
  else if (name==='reveal') setPanel({kind:'card',id:value,found:true});
  else if (name==='finish-card') finishCard();
  else if (name==='after-level') afterReward();
  else if (name==='phone-tab') setPanel({kind:'phone',tab:value});
  else if (name==='toggle-fps') toggleFPS();
  else if (name==='edit-finances') setPanel({kind:'finances'});
  else if (name==='rent-check') continueRentCheck();
  else if (name==='rent-retry') showRentRetry(panel,rentRetryFields(game));
  else if (name==='rent-answer') answerRent(['age','monthlyIncome'].includes(panel.field) ? null : value);
  else if (name==='view-card') {
    if (value!==quests.rent.card) setPanel({kind:'card',id:value});
    else if (game.rentCheck.noticeRead) continueRentCheck();
    else showRentRumor();
  }
  else if (name==='memento') setPanel({kind:'room',memory:({notice:'입주할 때 챙기던 종이가 남았다.',prints:'상담을 마치고 다시 꺼내 본 시험 촬영 사진.',frame:'영화 약속을 하던 날의 웃음.',sticker:'셋이서 다음 기수를 기다리기로 했다.'})[value]});
});

function finishCard() {
  if (pendingLevel) { pendingLevel=false;setPanel({kind:'level'}); }
  else afterReward();
}

sheet.addEventListener('input',event=>{
  if (event.target.matches('[data-finance]')) refreshFinanceInput(event.target);
  else if (event.target.form?.id==='identity') refreshIdentity(event.target.form);
});
sheet.addEventListener('submit',event=>{
  if(event.target.id==='rent-income') {
    event.preventDefault();
    answerRent(readFinanceAmount(event.target.elements.monthlyIncome));return;
  }
  if(event.target.id==='rent-age') {
    event.preventDefault();
    const age=event.target.elements.age.valueAsNumber;
    answerRent(Number.isNaN(age) ? null : age);return;
  }
  if(event.target.id==='edit-finances') {
    event.preventDefault();
    game={...game,personal:normalizeProfile({...game.personal,...readFinances(event.target,game.personal)})};
    save();setPanel({kind:'phone',tab:'messages'});return;
  }
  if(event.target.id!=='identity')return;
  event.preventDefault();
  const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format();
  game=startChapter({profile:readProfile(event.target),seed:crypto.getRandomValues(new Uint32Array(1))[0],date});
  addPlayer(game.personal);save();hud();updateGuide();setPanel(null);
});

surface.addEventListener('pointerdown',event=>{
  if(view==='inside'||panel||!event.isPrimary)return;
  gesture={id:event.pointerId,x:event.clientX,y:event.clientY,last:event.clientX,drag:false};surface.setPointerCapture(event.pointerId);
});
surface.addEventListener('pointermove',event=>{
  if(gesture?.id!==event.pointerId)return;
  gesture.drag||=Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>9;
  if(gesture.drag){const delta=(event.clientX-gesture.last)*.006;gesture.last=event.clientX;if(view==='shoulder')shoulder-=delta;else yaw=T.MathUtils.clamp(yaw-delta,-.83,.83);}
});
surface.addEventListener('pointerup',event=>{
  if(gesture?.id!==event.pointerId)return;
  const drag=gesture.drag;gesture=null;if(drag||view==='inside'||panel)return;
  const b=surface.getBoundingClientRect();pointer.set((event.clientX-b.left)/width*2-1,1-(event.clientY-b.top)/height*2);
  ray.setFromCamera(pointer,camera);
  const clicked=ray.ray.intersectPlane(floor,new T.Vector3());
  if(clicked){
    clicked.x=T.MathUtils.clamp(clicked.x,worldBounds.left,worldBounds.right);clicked.z=T.MathUtils.clamp(clicked.z,worldBounds.back,worldBounds.front);
    const to=walkPoint(clicked.x,clicked.z,9);
    if(to)beginWalk(to);
  }
});
surface.addEventListener('pointercancel',()=>{gesture=null;});
function setStick(event) {
  const b=joystick.getBoundingClientRect();stick.set((event.clientX-b.left-b.width/2)/22,(event.clientY-b.top-b.height/2)/22).clampLength(0,1);
  joystick.firstElementChild.style.transform=`translate(${stick.x*20}px,${stick.y*20}px)`;
}
joystick.addEventListener('pointerdown',event=>{if(panel||view==='inside'||stickId!==undefined)return;stickId=event.pointerId;joystick.setPointerCapture(stickId);setStick(event);});
joystick.addEventListener('pointermove',event=>{if(event.pointerId===stickId)setStick(event);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(type,event=>{if(event.pointerId===stickId){stickId=undefined;stick.set(0,0);joystick.firstElementChild.style.transform='';}});

window.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  const id=event.key.toLowerCase();
  if(panel){
    if(id==='escape'&&panel.kind!=='identity') { if(panel.kind==='card'&&panel.found)finishCard();else if(panel.kind==='level')afterReward();else if(panel.kind!=='key')setPanel(panel.retry?.card ?? null); }
    if(id==='tab') {
      const focusable=[...sheet.querySelectorAll('button,select,input,summary,a')].filter(item=>item.getClientRects().length);
      const edge=event.shiftKey?focusable[0]:focusable.at(-1);
      if (document.activeElement===edge) {event.preventDefault();(event.shiftKey?focusable.at(-1):focusable[0])?.focus();}
    }
    return;
  }
  if(event.target instanceof HTMLButtonElement&&(id===' '||id==='enter'))return;
  if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'].includes(id)){if(view!=='inside')keyboard.add(id);}
  else if(id===' '||id==='enter'){const close=closeTarget();if(close)interactWith(close.target);else {const door=nearbyDoor();if(door)enter(door.id);}}
  else if(id==='escape'&&view==='inside')leave();else return;
  event.preventDefault();
});
window.addEventListener('keyup',event=>keyboard.delete(event.key.toLowerCase()));
window.addEventListener('blur',()=>keyboard.clear());window.addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{fpsOrigin=0;fpsFrames=0;});
new ResizeObserver(resize).observe(surface);hud();updateGuide();
if (renderer) {
  resize();requestAnimationFrame(tick);
  if (!game) setPanel({kind:'identity'});
  else {
    if(view!=='inside')showMapIntro();
    if(currentQuest(game)?.giver==='sys'&&game.status[currentQuest(game).id]==='found')offer(currentQuest(game));
  }
}
