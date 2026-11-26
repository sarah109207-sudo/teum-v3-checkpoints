import { byPlace, housingPlace, studentHall } from './town.mjs';
import { osm } from './osm-navigation.mjs';
import { diarySource } from './diary-state.mjs';
import { obstructionBetween, terrainObstacle } from './terrain.mjs';

const sceneKeys=['home','cornerShop','crossing','hall','station'];
export const lensScenes=diarySource.future_lens.map((row,i)=>({...row,id:sceneKeys[i],chapter:i===1||i===2||i===4?2:1}));
lensScenes.push({id:'desk',chapter:2,place:'내 방 책상',future_view:'책상 위에 똑같이 금이 간 폰이 하나 더 있다.',clue_for:'chapter3'});
export const lensScene=id=>lensScenes.find(item=>item.id===id);
const campus=byPlace.campus;
const crossing=osm.crosswalks.flat().sort((a,b)=>
  Math.hypot(a[0]-campus.doorX,a[1]-campus.doorZ)-Math.hypot(b[0]-campus.doorX,b[1]-campus.doorZ))[0];

export function lensLocation(state,id) {
  const scene=lensScene(id);
  if(!scene)return null;
  if(id==='crossing')return {x:crossing[0],z:crossing[1],label:scene.place,indoor:false};
  const key=id==='hall'?studentHall(state.personal):id==='desk'?housingPlace(state.personal):id;
  const place=byPlace[key];
  return {x:place.doorX,z:place.doorZ,anchor:place.visualDoor,angle:place.angle,label:scene.place,place:key,indoor:id==='hall'||id==='desk'};
}

export function lensVantage(site) {
  if(!site?.anchor||site.indoor)return null;
  const [x,z]=site.anchor;
  const straight=offset=>[x+Math.sin(site.angle)*offset,z+Math.cos(site.angle)*offset];
  const front=straight(.62);
  for(const range of [5.4,4.4,3.6])for(const sweep of [0,.32,-.32,.55,-.55,.85,-.85]) {
    const direction=site.angle+sweep;
    const point=[x+Math.sin(direction)*range,z+Math.cos(direction)*range];
    if(!terrainObstacle(...point)&&!obstructionBetween(point,front))return point;
  }
  return [site.x,site.z];
}

export function lensOverlay(state,panel,scene,seen,battery,{esc,button,depleted}) {
  if(!scene)return null;
  const ghost={
    home:'<span>임대 문의</span><i aria-hidden="true"></i>',
    cornerShop:'<span>바랜 대자보</span>',
    crossing:'<span>목격자를 찾습니다</span>',
    hall:'<span>신청 마감</span>',
    station:'<span>서울행 ○</span>',
    desk:'<span class="lens-twin" aria-hidden="true"></span>',
  }[scene.id];
  return `<div class="lens-viewfinder" data-focused="${!!panel.revealed}">
    <div class="lens-header"><div><small>3년 뒤 내 폰 · 카메라</small><h2 id="panel-title">${esc(scene.place)}</h2></div>
    <button class="close" type="button" data-action="close" aria-label="렌즈 닫기">×</button></div>
    <div class="lens-reticle" aria-hidden="true">${panel.revealed?`<div class="lens-ghost" data-scene="${scene.id}">${ghost}</div>`:'<i></i>'}</div>
    <div class="lens-controls"><small>${panel.revealed?'미래 단서 기록됨':seen?'복구한 장면':'3년 뒤의 흔적'}</small>
      ${panel.revealed||battery||seen?`<p>${esc(panel.revealed?scene.future_view:'장소의 윤곽에 초점을 맞춰요.')}</p>`:''}
      ${depleted}
      ${panel.revealed?button('일기 확인','future-tab','diary',true):
        battery||seen?button(seen?'흔적 다시 보기':'초점 맞추기 · 배터리 1','diary-focus',scene.id,true):button('폰으로 돌아가기','future-tab','lens')}</div>
    </div>`;
}
