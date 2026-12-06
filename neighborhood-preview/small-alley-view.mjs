import { alleyBoundaryMessage,alleyBounds,alleyDistance,alleyDoorMs,alleyLockReason,alleyManual,alleyPlaces,alleyRoute,alleyStart,alleyWalk } from './small-alley.mjs';
import { createAlleyScene } from './small-alley-scene.mjs';
import { osmAlleys,osmAlleyRoute,osmAlleyStart,osmAlleyStep } from './osm-alley.mjs';
import { createOsmAlleyScene } from './osm-alley-scene.mjs';
import { bindSceneGestures,clampSceneZoom } from './scene-gestures.mjs';

const stickRadius=26,stickDeadZone=5;

export function smallAlleyController({sheet,settings,changePanel,haltMotion,world,hideTownActors,claimWalkHint,inspectOcclusion,usePlaceList}) {
  const moveKeys=new Set();
  let active,actors,travel=[],selected,arrived,door,heading=0,lastMarkup,labelSizes=[];
  let drag=null,physical=[0,0],draggedGround=false,atBoundary=false,backdropPainted=false;
  let zoom=1,inputMap,unbindInput;
  function prepare({episode,chapter,origin}) {
    if(actors?.episode!==episode||actors?.origin!==origin) {
      actors?.art.dispose();
      const area=world?osmAlleys[episode]:null;
      const places=area?.places??alleyPlaces[episode];
      actors={episode,origin,places,area,bounds:area??alleyBounds(places),
        art:area?createOsmAlleyScene(world,area,hideTownActors,inspectOcclusion):createAlleyScene(places,origin)};
    }
    if(actors.chapter!==chapter) {
      zoom=1;
      actors.chapter=chapter;
      actors.start=world?osmAlleyStart(episode,chapter,origin):alleyStart(episode,chapter,origin);
      actors.position=[...actors.start.door];
      heading=Math.sign(actors.position[0])*-Math.PI/2;
    }
  }
  function enterPlan(plan) {
    if(!usePlaceList())prepare(plan);
    active=plan;travel=[];selected=null;arrived=null;door=null;lastMarkup=null;resetInput();
    draggedGround=false;
    actors?.art.resetRoute?.();
    changePanel({kind:'episode-alley',mandatory:true,placeList:usePlaceList()});
  }
  function releaseStick() {
    const pointer=drag;
    drag=null;physical=[0,0];
    if(!pointer)return;
    pointer.stick.hidden=true;
    if(pointer.map.hasPointerCapture(pointer.id))pointer.map.releasePointerCapture(pointer.id);
  }
  function resetInput() {
    moveKeys.clear();
    releaseStick();
    showBoundary(false);
  }
  function syncGestures() {
    const map=sheet.querySelector('.alley-map');
    if(map===inputMap)return;
    unbindInput?.();
    inputMap=map;
    if(!map){unbindInput=null;return;}
    const adjust=factor=>{if(!door)zoom=clampSceneZoom(zoom*factor);};
    unbindInput=bindSceneGestures(map,{pinch:adjust,pinchStart:releaseStick,wheel:adjust,doubleTap:()=>{
      if(!door)zoom=zoom===1?2:1;
    }});
  }
  const spots=()=>usePlaceList()?alleyPlaces[active.episode]:actors.places;
  const lockReason=id=>active.lockReason?active.lockReason(id):alleyLockReason(active.episode,active.chapter,id);
  const available=id=>!lockReason(id);
  const occupant=()=>spots().find(site=>alleyDistance(site.door,actors.position)<.36);
  const notify=text=>{
    const line=sheet.querySelector('[data-alley-notice]');
    if(line&&line.textContent!==text)line.textContent=text;
  };
  function showBoundary(limited) {
    if(atBoundary===limited)return;
    atBoundary=limited;
    if(limited)notify(alleyBoundaryMessage);
    else {
      const line=sheet.querySelector('[data-alley-notice]');
      if(line?.textContent===alleyBoundaryMessage)line.textContent='';
    }
  }
  function place(id) {
    if(!active||door)return;
    const site=spots().find(item=>item.id===id);
    if(!site)return;
    hideWalkHint();
    if(!available(id)){notify(lockReason(id));return;}
    if(usePlaceList()){
      arrived=site;
      active.onWalk?.();
      active.enter(site);
      return;
    }
    selected=site;arrived=null;
    travel=world?osmAlleyRoute(actors.area,actors.position,site):alleyRoute(actors.position,site.door);
    actors.art.resetRoute?.();
    notify('');
    resetInput();
    active.onWalk?.();
  }
  function enter() {
    const site=arrived??occupant();
    if(!site||!available(site.id)||travel.length||door)return;
    door={site,start:performance.now(),duration:haltMotion()?0:alleyDoorMs};
    resetInput();
    notify('');
    syncStatus();
  }
  function key(id,down) {
    if(usePlaceList()||!settings()||!['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'].includes(id))return false;
    if(down&&!door) {
      if(!moveKeys.size)takeManualControl();
      moveKeys.add(id);
    }
    else moveKeys.delete(id);
    return true;
  }
  function hideWalkHint() {
    sheet.querySelector('[data-alley-walk-hint]')?.remove();
  }
  function takeManualControl() {
    if(selected||travel.length){
      selected=null;travel=[];
      actors.art.resetRoute?.();
    }
    hideWalkHint();
  }
  function stick(event) {
    if(event.type==='pointerdown') {
      const map=event.target;
      if(!event.isPrimary||event.button!==0||drag||!map.matches('.alley-map'))return;
      draggedGround=false;
      if(!settings()||door)return;
      const scene=map.closest('.small-alley'),bounds=scene.getBoundingClientRect();
      const stick=scene.querySelector('[data-alley-stick]');
      drag={id:event.pointerId,map,stick,x:event.clientX,y:event.clientY};
      stick.style.left=event.clientX-bounds.left+'px';
      stick.style.top=event.clientY-bounds.top+'px';
      map.setPointerCapture(event.pointerId);
      return;
    }
    if(drag?.id!==event.pointerId)return;
    if(event.type!=='pointermove'){releaseStick();return;}
    const x=event.clientX-drag.x,y=event.clientY-drag.y,radius=Math.hypot(x,y);
    if(radius>=stickDeadZone&&!draggedGround) {
      takeManualControl();
      draggedGround=true;
      drag.stick.hidden=false;
    }
    const scale=radius>=stickDeadZone?1/Math.max(stickRadius,radius):0;
    physical=[x*scale,y*scale];
    drag.stick.style.setProperty('--stick-x',physical[0]*18+'px');
    drag.stick.style.setProperty('--stick-y',physical[1]*18+'px');
  }
  function syncStatus() {
    const scene=sheet.querySelector('.small-alley');
    if(!scene)return;
    const manual=Boolean(draggedGround&&drag||moveKeys.size);
    const state=door?'door':travel.length?'walking':manual?'manual':arrived?'arrival':'idle';
    if(scene.dataset.alleyState!==state)scene.dataset.alleyState=state;
    scene.dataset.selected=selected?.id??'';
    scene.dataset.zoom=String(Math.round(zoom*100));
    const at=actors.position.map(value=>value.toFixed(2)).join(',');
    if(scene.dataset.position!==at)scene.dataset.position=at;
    const button=scene.querySelector('[data-action="alley-enter"]');
    button.hidden=!arrived||!available(arrived.id)||!!door||!!travel.length;
    const line=scene.querySelector('[data-alley-status]');
    const message=door?door.site.name+' 문을 여는 중…':travel.length?selected.name+'까지 걷는 중':
      arrived?arrived.name+' 문 앞이에요.':manual?'':'가고 싶은 장소를 눌러요.';
    if(line.textContent!==message)line.textContent=message;
  }
  function placeLabels(map,width,height) {
    if(lastMarkup!==map) {
      lastMarkup=map;
      const top=map.querySelector('.alley-top').getBoundingClientRect().bottom-map.getBoundingClientRect().top;
      labelSizes=[...map.querySelectorAll('[data-action="alley-place"]')].map(node=>({
        node,site:spots().find(item=>item.id===node.dataset.value),
        halfW:node.offsetWidth/2,halfH:node.offsetHeight/2,top,
      }));
    }
    const packed=[];
    if(world) {
      const [x,z]=actors.position;
      const [left,head]=actors.art.project(x,actors.art.playerHeight,z,width,height);
      const [right,foot]=actors.art.project(x,.08,z,width,height);
      packed.push({x:(left+right)/2,y:(head+foot)/2,w:Math.abs(right-left)/2+13,h:(foot-head)/2+4});
    }
    for(const {node,site,halfW,halfH,top} of labelSizes) {
      const [px,py]=actors.art.project(site.building[0],world?1.78:1.55,site.building[1],width,height);
      const x=Math.min(width-halfW-8,Math.max(halfW+8,px));
      const minY=top+halfH+9,maxY=height-115-halfH;
      let y=Math.min(maxY,Math.max(minY,py));
      if(world) {
        // Prefer the nearest uncluttered position over the same doorway.
        const choices=[y,...packed.flatMap(p=>[p.y-p.h-halfH-7,p.y+p.h+halfH+7])]
          .filter(test=>test>=minY&&test<=maxY)
          .sort((a,b)=>Math.abs(a-py)-Math.abs(b-py));
        y=choices.find(test=>packed.every(p=>Math.abs(x-p.x)>=halfW+p.w+6||
          Math.abs(test-p.y)>=halfH+p.h+5))??y;
      }
      packed.push({x,y,w:halfW,h:halfH});
      const left=x.toFixed(1)+'px',upper=y.toFixed(1)+'px';
      if(node.style.left!==left)node.style.left=left;
      if(node.style.top!==upper)node.style.top=upper;
    }
  }
  function render(renderer,width,height,time,delta) {
    const prev=actors.position;
    const pressed=(...keys)=>keys.some(id=>moveKeys.has(id));
    const dx=physical[0]+Number(pressed('d','arrowright'))-Number(pressed('a','arrowleft'));
    const dz=physical[1]+Number(pressed('s','arrowdown'))-Number(pressed('w','arrowup'));
    let limited=false;
    if(!door&&(dx||dz)) {
      const distance=Math.max(1,Math.hypot(dx,dz));
      const travelX=dx/distance*2.9*delta,travelZ=dz/distance*2.9*delta;
      const step=world?osmAlleyStep(actors.area,prev,travelX,travelZ):
        alleyManual(prev,travelX,travelZ,spots(),actors.bounds);
      actors.position=step.position;
      limited=step.limited;
    } else if(travel.length) {
      const step=alleyWalk(prev,travel,3.55*delta);
      actors.position=step.position;travel=step.remaining;
    }
    showBoundary(limited);
    const moving=alleyDistance(prev,actors.position)>.001;
    if(moving&&(draggedGround&&drag||moveKeys.size))active.onWalk?.();
    if(moving)heading=Math.atan2(actors.position[0]-prev[0],actors.position[1]-prev[1]);
    arrived=travel.length?null:occupant();
    const progress=door?door.duration?Math.min(1,(time-door.start)/door.duration):1:0;
    const goal=selected??spots().find(site=>site.id===active.target);
    const arrows=actors.art.draw(renderer,{position:actors.position,heading,walking:moving,route:travel,
      goal:door||arrived?.id===goal?.id?null:goal,
      door:door?.site.id,opening:progress,width,height,delta,elapsed:time/1000,reduced:haltMotion(),zoom});
    const map=sheet.querySelector('.small-alley');
    if(map) {
      placeLabels(map,width,height);
      if(world)map.dataset.guideArrows=arrows;
    }
    if(map&&door)map.style.setProperty('--door-progress',progress);
    syncStatus();
    if(door&&progress===1) {
      const entered=door.site;
      door=null;active.enter(entered);
    }
    return moving;
  }
  function markup(esc) {
    const named=active.episode==='housing'?'계약 골목':'검진 골목';
    if(usePlaceList())return `<div class="alley-list">
      <h2 id="panel-title">${named}</h2>
      <p>이 브라우저에서는 WebGL을 사용할 수 없어요. 장소 목록으로 이동할 수 있어요.</p>
      <ol>${active.tasks.map(line=>`<li>${esc(line)}</li>`).join('')}</ol>
      <button type="button" class="primary" data-action="alley-list" aria-controls="alley-list-options" aria-expanded="false">장소 목록</button>
      <div id="alley-list-options" data-alley-list-options hidden>
        ${spots().filter(site=>available(site.id)).map(site=>`<button type="button" data-action="alley-place" data-value="${site.id}"
          ${site.id===active.target?'data-alley-next':''}>${esc(site.name)} <small>${site.id===active.target?'다음 장소 · ':''}들어가기</small></button>`).join('')}
      </div>
    </div>`;
    const start=active.episode==='housing'&&active.chapter===1&&active.origin==='commute'?'통학 · ':active.episode==='housing'&&active.chapter===1&&active.origin==='dorm'?'기숙사 · ':'';
    const enabled=settings();
    return `<div class="small-alley" data-map-art="${world?'osm':'simple'}" data-episode="${active.episode}" data-chapter="${active.chapter}"
      ${enabled?'data-direct-walk':''}
      data-start="${actors.start.id}" data-first="${actors.bounds.first}" data-last="${actors.bounds.last}"
      data-goal="${active.target??''}" data-alley-state="idle">
      <header class="alley-top"><div><small>${active.chapter}장 · ${start}${esc(actors.start.name)} 앞 출발</small><h2 id="panel-title">${named}</h2>
        <b>${active.counter?'지금':'오늘'} 할 일</b>${active.counter?`<small class="alley-progress">${esc(active.counter)}</small>`:''}
        <ol>${active.tasks.map(line=>`<li>${esc(line)}</li>`).join('')}</ol></div>
        <div class="alley-tools">
          <button type="button" data-action="alley-phone" aria-label="미래 폰" title="미래 폰"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M11 18h2"/></svg></button>
          <button type="button" data-action="alley-settings" aria-label="설정" title="설정">⚙</button>
        </div>
      </header>
      <div class="alley-map" aria-label="골목 장소">
        ${spots().map(site=>{
          const locked=lockReason(site.id);
          return `<button type="button" class="alley-place" data-action="alley-place" data-value="${site.id}"
            ${site.id===active.target?'data-alley-next':''}${locked?' data-locked':''}>
            ${locked?'<span aria-hidden="true">🔒</span> ':''}<b>${esc(site.name)}</b>
            ${!locked&&site.id===active.target?'<small>다음에 갈 곳</small>':''}
            </button>`;
        }).join('')}
      </div>
      <footer class="alley-bottom"><p data-alley-status role="status"></p><p data-alley-notice role="status"></p>
        <button type="button" class="primary" data-action="alley-enter" hidden>들어가기</button></footer>
      ${enabled?'<div class="alley-stick" data-alley-stick aria-hidden="true" hidden><i></i></div>':''}
      ${enabled&&claimWalkHint()?`<div class="alley-walk-hint" data-alley-walk-hint role="status">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 13V5a1.5 1.5 0 0 1 3 0v6l1.3-.6a1.4 1.4 0 0 1 2 .9l1-.4a1.4 1.4 0 0 1 1.9 1.3l.5-.1a1.4 1.4 0 0 1 1.8 1.4v2.4a5.1 5.1 0 0 1-5.1 5.1h-2.2a4.2 4.2 0 0 1-3.2-1.5l-4.6-5a1.4 1.4 0 0 1 2-2l1.6 1.4ZM5 4H2m0 0 1.5-1.5M2 4l1.5 1.5M16 4h5m0 0-1.5-1.5M21 4l-1.5 1.5"/></svg>
        <span>끌어서 걷기</span></div>`:''}
      <div class="alley-door-transition" aria-hidden="true"></div>
      ${world?'<a class="osm-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>':''}
    </div>`;
  }
  function backdrop(renderer,width,height,time,area) {
    if(backdropPainted)return;
    prepare(area);
    actors.art.draw(renderer,{position:actors.position,heading,walking:false,goal:null,door:null,opening:0,
      width,height,delta:0,elapsed:time/1000});
    backdropPainted=true;
  }
  return {enterPlan,place,enter,key,stick,render,backdrop,markup,resetInput,syncGestures,
    invalidateBackdrop(){backdropPainted=false;},
    sizeChanged(){lastMarkup=null;backdropPainted=false;},get active(){return active;},get position(){return actors?.position;},
    get arriving(){return arrived?.id;},clear(){actors?.art.dispose();active=actors=null;resetInput();}};
}
