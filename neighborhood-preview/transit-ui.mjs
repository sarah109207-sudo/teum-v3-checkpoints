import { mapHeight, mapPoint, mapWidth } from './osm-map.mjs';
import { allTransitLayers, bicycleStations, busFare, busItinerary, busStops, busWaitMinutes, gameBusLines,
  transitLayers, transitSite, transitSites } from './transit-map.mjs';
import { bikeAccess, ridePlan, transitOf, travelCost, travelLeft } from './transit-state.mjs';

export const timeLabel={walk:'1칸',bike:'½칸',bus:'¼칸'};
const methodLabel={walk:'걸어서 가기',bike:'어울링으로 가기',bus:'버스로 가기'};
const price=busFare.toLocaleString('ko-KR')+'원';
const shortBike=name=>name.replace(/^공공자전거 어울링 대여소_(?:\d+_)?(?:조치원_)?/,'').replaceAll('_',' ');
const nameOf=site=>site.layer==='bike'?shortBike(site.label):site.label;

function icon(layer) {
  const {drawing,ink}=transitLayers[layer];
  return `<svg viewBox="-2 -2 28 28" aria-hidden="true"><path d="${drawing}" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function travelFilters(selected=allTransitLayers) {
  return `<nav class="transport-filters" aria-label="교통 지도 필터">${allTransitLayers.map(layer=>`
    <button class="transport-chip" data-layer="${layer}" type="button" data-action="transport-filter" data-value="${layer}" aria-pressed="${selected.includes(layer)}">
      <i>${icon(layer)}</i>${transitLayers[layer].label}</button>`).join('')}</nav>`;
}

export function transportPins(selected,esc,labels) {
  const layers=selected??allTransitLayers, pins=[];
  const served=new Set(busStops.map(stop=>stop.id));
  const priority=item=>item.layer==='scooter'?3:item.layer==='bus'&&served.has(item.id)?2:item.layer==='bike'?1:0;
  const ordered=transitSites.toSorted((a,b)=>priority(b)-priority(a));
  for(const item of ordered) {
    if(!layers.includes(item.layer))continue;
    const [x,y]=mapPoint(item.mapX??item.x,item.mapZ??item.z);
    const primary=priority(item)>1;
    if(!primary&&pins.some(pin=>pin.layer===item.layer&&Math.hypot(pin.x-x,pin.y-y)<(layers.length>1?18:14)))continue;
    const fits=([px,py])=>px>10&&px<mapWidth-10&&py>10&&py<mapHeight-10&&
      !labels.some(box=>px+9>box.x&&px-9<box.x+box.w&&py+9>box.y&&py-9<box.y+box.h)&&
      !pins.some(pin=>Math.hypot(pin.x-px,pin.y-py)<18);
    const spots=[[x,y],[x-14,y-11],[x+14,y+11],[x,y+19],[x,y-19],[x-22,y],[x+22,y]];
    const spot=spots.find(fits)??(primary?[x,y]:null);
    if(spot)pins.push({...item,x:spot[0],y:spot[1]});
  }
  return `<div class="transport-pins">${pins.map(item=>`
    <button type="button" class="transport-pin" data-layer="${item.layer}" data-action="transport-pick" data-value="${item.key}"
      style="--pin-x:${item.x/mapWidth*100}%;--pin-y:${item.y/mapHeight*100}%" aria-label="${esc(transitLayers[item.layer].label+' '+nameOf(item)+(item.location_check?' · 위치 확인 필요':''))}">${icon(item.layer)}</button>`).join('')}</div>`;
}

function transitList(button) {
  return allTransitLayers.map(layer=>`<details class="map-more"><summary>${transitLayers[layer].label} 목록</summary><div class="map-options">${transitSites.filter(item=>item.layer===layer).map(item=>
    button(nameOf(item)+(item.location_check?' · 위치 확인 필요':''),'transport-pick',item.key)).join('')}</div></details>`).join('');
}

const minutesText=`게임 시간 약 ${busWaitMinutes}분 대기`;
const ticketText=state=>bikeAccess(state).replace('필요','발급').trim();
const linesText=gameBusLines.map(line=>`<p><b>${line.name}</b> ${line.stops.map(id=>busStops.find(stop=>stop.id===id).area).join(' ↔ ')}</p>`).join('');

export function transitOverlay(state,panel,map,{head,footer,button,esc}) {
  const {kind,id}=panel;
  if(kind==='transport-map')return `${head('동네 지도','정류장과 대여소')}${transitList(button)}`;
  if(kind==='transport-pick') {
    const target=transitSite(id);
    const modes=target.layer==='scooter'?['walk']:['bus','bike','walk'];
    const choices=modes.map(mode=>{
      const plan=ridePlan(state,target,map.position,mode);
      const note=mode==='bus'?`${price} · ${minutesText}`:mode==='bike'?ticketText(state):'교통비 없음';
      const endpoint=plan.to&&mode!=='walk'?nameOf({...plan.to,layer:mode}):null;
      return `<article class="transit-choice" data-mode="${mode}"><div><b>${methodLabel[mode]}</b><small>${timeLabel[mode]}</small></div>
        <p>${esc(note)}${endpoint?' · '+esc(endpoint):''}</p>
        ${plan.missing?`<p class="transit-locked">${esc(plan.missing)}</p>`:button('이동하기','transport-quick',mode,true)}</article>`;
    }).join('');
    return `${head('동네 지도 · 이동 선택',nameOf(target))}${target.location_check?'<p class="card-timing">위치 확인 필요 · 게임 속 대여소 후보</p>':''}
      <div class="transit-choices">${choices}</div>
      ${footer(button('길 안내만 켜기','guide',id),button('지도 보기','close'))}`;
  }
  if(kind==='bus-stop') {
    const here=busStops.find(stop=>stop.id===id);
    const enough=state.brain.money.balance>=busFare&&travelLeft(state)>=travelCost.bus;
    const stops=busStops.filter(stop=>busItinerary(id,stop.id).length)
      .sort((a,b)=>Number(b.id===panel.recommended)-Number(a.id===panel.recommended));
    return `${head('정류장 · 게임용 순환',here.label)}<div class="ride-fare"><span>교통비 <b>${price}</b></span><span>하루 시간 <b>${timeLabel.bus}</b></span></div>
      <p>${minutesText}</p>
      ${enough?`<div class="transport-picks">${stops.map(stop=>button(stop.label+'에서 내리기','board-bus',stop.id,stop.id===panel.recommended)).join('')}</div>`:'<p>교통비나 남은 시간을 확인해요.</p>'}
      <details class="details"><summary>게임용 순환 2개</summary>${linesText}</details>
      ${footer(button('이응패스 확인','transport-card','ieung_pass'),button('걸어가기','close'))}`;
  }
  if(kind==='bus-wait')return `${head('정류장 · '+(panel.quick?'빠른 이동':'탑승 준비'),'버스를 기다리는 중')}
    <div class="bus-wait-art">${icon('bus')}<div><b>${esc(panel.route)}</b><span>${esc(panel.label)} 방면</span></div></div><p>${minutesText} · 탑승 때 ${price}</p>`;
  if(kind==='bus-window')return `<div class="bus-window-frame" aria-hidden="true"><i></i></div>
    <div class="bus-window-controls"><div><small>창가 자리</small><h2 id="panel-title">${esc(panel.label)} 방면</h2></div>
    ${button('창밖 컷 건너뛰기','bus-window-skip')}</div>`;
  if(kind==='bike-rental') {
    const item=bicycleStations.find(station=>station.id===id);
    const usable=travelLeft(state)>=travelCost.bike;
    return `${head('공영자전거 · 대여',shortBike(item.label))}
      <div class="bike-scan" aria-label="게임 속 QR 스캔"><div class="bike-code">${qrArt()}</div><i></i></div>
      ${item.location_check?'<p class="card-timing">위치 확인 필요 · 게임 속 대여소 후보</p>':''}
      <div class="ride-fare"><span><b>${esc(ticketText(state))}</b></span><span>하루 시간 <b>${timeLabel.bike}</b></span></div>
      <p>횡단보도는 내려서 끌어요. 헬멧 착용을 권장해요.</p>
      ${footer(button('이용 안내','transport-card','eoulling'),usable?button('QR 읽고 빌리기','bike-confirm',id,true):button('오늘 남은 시간 부족','close'))}`;
  }
  return null;
}

function qrArt() {
  const modules=Array.from({length:169},(_,i)=>{
    const x=i%13,y=Math.floor(i/13);
    if(x<5&&y<5||x>7&&y<5||x<5&&y>7)return '';
    return (i*37^i>>2)%7<3?`<rect x="${x}" y="${y}" width="1" height="1"/>`:'';
  }).join('');
  return `<svg viewBox="-1 -1 15 15" aria-hidden="true"><path d="M.5 .5h4v4h-4zm8 0h4v4h-4zm-8 8h4v4h-4z" fill="none" stroke="currentColor"/>
    <path d="M1.5 1.5h2v2h-2zm8 0h2v2h-2zm-8 8h2v2h-2z"/>${modules}</svg>`;
}

export function transitCardControls(state,id,verdict,button) {
  if(id==='ieung_debate') {
    const vote=transitOf(state).vote;
    return `<div class="transit-vote">${button('찬성','ieung-vote','yes',vote==='yes')}${button('반대','ieung-vote','no',vote==='no')}</div>
      <p class="verdict-note" role="status">${vote?'이 기기에 의견을 기록했어요.':'마음에 드는 쪽을 골라요.'} 미래 칸은 바뀌지 않아요.</p>`;
  }
  if(id==='ieung_pass'&&verdict.outcome==='맞음')return transitOf(state).subscriber?
    '<p class="card-timing">기존 가입 · 어울링 무료 이용 표시 중</p>':button('이응패스에 가입 중이에요','ieung-subscriber');
  return '';
}
