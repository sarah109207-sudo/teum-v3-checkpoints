import { alleyBoundaryMessage,alleyDistance,alleyDoorMs,alleyLockReason,alleyManual,alleyPlaces,alleyRoute,alleyStart,alleyWalk } from './small-alley.mjs';
import { createAlleyScene } from './small-alley-scene.mjs';

export function smallAlleyController({sheet,settings,profile,changePanel,announce,haltMotion}) {
  let active,actors,travel=[],selected,arrived,door,heading=0,lastMarkup,moveKeys=new Set();
  let drag=null,physical=[0,0],limitAt=-Infinity;
  function enterPlan(plan) {
    if(actors?.episode!==plan.episode||actors?.preset!==profile()?.preset) {
      actors?.art.dispose();
      actors={episode:plan.episode,preset:profile()?.preset,position:[...alleyStart(plan.episode==='health'?'health':plan.origin)],
        art:createAlleyScene(alleyPlaces[plan.episode],profile(),plan.origin)};
    }
    active=plan;travel=[];selected=null;arrived=null;door=null;lastMarkup=null;resetInput();
    changePanel({kind:'episode-alley',mandatory:true});
  }
  const resetInput=()=>{moveKeys.clear();physical=[0,0];drag=null;};
  const spots=()=>alleyPlaces[active.episode];
  const available=id=>!alleyLockReason(active.episode,active.chapter,id);
  const occupant=()=>spots().find(site=>available(site.id)&&alleyDistance(site.door,actors.position)<.36);
  const notify=text=>{
    const line=sheet.querySelector('[data-alley-notice]');
    if(line)line.textContent=text;
    announce?.(text);
  };
  function place(id) {
    if(!active||door)return;
    const site=spots().find(item=>item.id===id);
    if(!site)return;
    if(!available(id)){notify(alleyLockReason(active.episode,active.chapter,id));return;}
    selected=site;arrived=null;
    travel=alleyRoute(actors.position,site.door);
    resetInput();
  }
  function enter() {
    const site=arrived??occupant();
    if(!site||travel.length||door)return;
    door={site,start:performance.now(),duration:haltMotion()?0:alleyDoorMs};
    resetInput();
    syncStatus();
  }
  function key(id,down) {
    if(!settings()||!['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'].includes(id))return false;
    if(down)moveKeys.add(id);
    else moveKeys.delete(id);
    return true;
  }
  function stick(event) {
    const target=event.target.closest('[data-alley-stick]');
    if(event.type==='pointerdown'&&target&&settings()) {
      drag=event.pointerId;target.setPointerCapture(drag);
    }
    if(drag!==event.pointerId)return;
    const area=sheet.querySelector('[data-alley-stick]');
    if(!area)return;
    if(event.type==='pointerup'||event.type==='pointercancel'||event.type==='lostpointercapture'){drag=null;physical=[0,0];}
    else {
      const box=area.getBoundingClientRect();
      physical=[Math.max(-1,Math.min(1,(event.clientX-box.left-box.width/2)/26)),
        Math.max(-1,Math.min(1,(event.clientY-box.top-box.height/2)/26))];
    }
    area.style.setProperty('--stick-x',physical[0]*16+'px');area.style.setProperty('--stick-y',physical[1]*16+'px');
  }
  function syncStatus() {
    const scene=sheet.querySelector('.small-alley');
    if(!scene)return;
    const state=door?'door':travel.length?'walking':arrived?'arrival':'idle';
    if(scene.dataset.alleyState!==state)scene.dataset.alleyState=state;
    scene.dataset.selected=selected?.id??'';
    const at=actors.position.map(value=>value.toFixed(2)).join(',');
    if(scene.dataset.position!==at)scene.dataset.position=at;
    const button=scene.querySelector('[data-action="alley-enter"]');
    button.hidden=!arrived||!!door||!!travel.length;
    const line=scene.querySelector('[data-alley-status]');
    const message=door?door.site.name+' 문을 여는 중…':travel.length?selected.name+'까지 걷는 중':
      arrived?arrived.name+' 문 앞에 도착했어요.':'가고 싶은 장소를 눌러요.';
    if(line.textContent!==message)line.textContent=message;
  }
  function render(renderer,width,height,time,delta) {
    const prev=actors.position;
    const pressed=(...keys)=>keys.some(id=>moveKeys.has(id));
    const dx=physical[0]+Number(pressed('d','arrowright'))-Number(pressed('a','arrowleft'));
    const dz=physical[1]+Number(pressed('s','arrowdown'))-Number(pressed('w','arrowup'));
    if(!door&&(dx||dz)) {
      selected=null;travel=[];
      const distance=Math.max(1,Math.hypot(dx,dz));
      const step=alleyManual(prev,dx/distance*2.9*delta,dz/distance*2.9*delta,spots());
      actors.position=step.position;
      if(step.limited&&time>=limitAt){limitAt=time+1400;notify(alleyBoundaryMessage);}
    } else if(travel.length) {
      const step=alleyWalk(prev,travel,3.55*delta);
      actors.position=step.position;travel=step.remaining;
    }
    const moving=alleyDistance(prev,actors.position)>.001;
    if(moving)heading=Math.atan2(actors.position[0]-prev[0],actors.position[1]-prev[1]);
    arrived=travel.length?null:occupant();
    const progress=door?door.duration?Math.min(1,(time-door.start)/door.duration):1:0;
    const goal=selected??spots().find(site=>site.id===active.target);
    actors.art.draw(renderer,{position:actors.position,heading,walking:moving,goal:door||arrived?.id===goal?.id?null:goal,
      door:door?.site.id,opening:progress,width,height,delta,elapsed:time/1000});
    const map=sheet.querySelector('.small-alley');
    if(map&&lastMarkup!==map) {
      lastMarkup=map;
      for(const node of map.querySelectorAll('[data-action="alley-place"]')) {
        const site=spots().find(item=>item.id===node.dataset.value);
        const [x,y]=actors.art.project(site.building[0],2.75,site.building[1],width,height);
        node.style.left=x+'px';node.style.top=y+'px';
      }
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
    return `<div class="small-alley" data-episode="${active.episode}" data-goal="${active.target}" data-alley-state="idle">
      <header class="alley-top"><div><small>${active.chapter}장 · ${active.target==='villa'&&active.origin==='dorm'?'기숙사에서 출발':
        active.target==='villa'&&active.origin==='commute'?'버스에서 내려 출발':'걸어서 둘러보기'}</small><h2 id="panel-title">${named}</h2>
        <b>오늘 할 일</b><ol>${active.tasks.map(line=>`<li>${esc(line)}</li>`).join('')}</ol></div>
        <div class="alley-tools">
          <button type="button" data-action="alley-phone" aria-label="미래 폰" title="미래 폰"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M11 18h2"/></svg></button>
          <button type="button" data-action="alley-settings" aria-label="설정" title="설정">⚙</button>
        </div>
      </header>
      <div class="alley-map" aria-label="골목 장소">
        ${spots().map(site=>{
          const locked=alleyLockReason(active.episode,active.chapter,site.id);
          return `<button type="button" class="alley-place" data-action="alley-place" data-value="${site.id}"
            ${site.id===active.target?'data-alley-next':''}${locked?' data-locked':''}>
            ${locked?'<span aria-hidden="true">🔒</span> ':''}<b>${esc(site.name)}</b>
            ${locked?`<small>${esc(locked)}</small>`:site.id===active.target?'<small>다음에 갈 곳</small>':''}
            </button>`;
        }).join('')}
      </div>
      <footer class="alley-bottom"><p data-alley-status role="status"></p><p data-alley-notice role="status"></p>
        <button type="button" class="primary" data-action="alley-enter" hidden>들어가기</button></footer>
      ${settings()?'<div class="alley-stick" data-alley-stick aria-label="조이스틱"><i></i></div>':''}
      <div class="alley-door-transition" aria-hidden="true"></div>
    </div>`;
  }
  function ground(x,y,width,height) {
    const point=actors.art.ground(x,y,width,height);
    if(point&&alleyManual(point,0,0,spots()).limited)notify(alleyBoundaryMessage);
  }
  return {enterPlan,place,enter,key,stick,render,markup,resetInput,ground,
    sizeChanged(){lastMarkup=null;},get active(){return active;},get position(){return actors?.position;},
    get arriving(){return arrived?.id;},clear(){actors?.art.dispose();active=actors=null;resetInput();}};
}
