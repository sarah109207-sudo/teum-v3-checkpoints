import { rebuttalCoach,townCoach } from './coach-spotlight.mjs';
import { sceneCoach } from './scene-coach.mjs';

export function seenGameplayHelp(storage,key) {
  const seen=new Set();
  function refresh() {
    try {
      const values=JSON.parse(storage?.getItem(key)??'[]');
      if(Array.isArray(values))for(const value of values)if(typeof value==='string')seen.add(value);
    } catch { /* Keep the in-memory record. */ }
  }
  refresh();
  return {
    seen:id=>seen.has(id),
    claim(id) {
      refresh();
      if(seen.has(id))return false;
      seen.add(id);
      try {storage?.setItem(key,JSON.stringify([...seen]));} catch { /* Keep the in-memory record. */ }
      return true;
    },
  };
}

const clues=[['photo','분실물 사진 · 초록 우산'],['hours','도서관 운영 시간']];
export const umbrellaPracticeEnabled=false;
export const freshPractice=()=>({step:'clue',selected:null,wrong:false});
export function advancePractice(state,action) {
  if(state.step==='clue') {
    if(clues.some(([id])=>id===action))return {...state,selected:state.selected===action?null:action,wrong:false};
    if(action==='present'&&state.selected)
      return state.selected==='photo'?{...state,step:'diary'}:{...state,wrong:true};
  }
  if(state.step==='diary'&&action==='restore')return {...state,step:'done'};
  return state;
}

// The practice uses fictional evidence. It never writes to the player's diary or balance.
function practiceContent(state) {
  const {step,selected,wrong}=state;
  const heading='<header><div><small>30초 실습</small><h2>미래 폰 문자에서 허점 찾기</h2></div><button type="button" data-practice="skip">건너뛰기</button></header>';
  if(step==='clue')return heading+`<p class="practice-message">미래 문자 · “네 우산은 분실물함에 없어.”</p>
    <p>문자 내용을 바로잡을 단서를 골라요.</p><div class="practice-clues">${clues.map(([id,label])=>
      `<button type="button" data-practice="${id}" aria-pressed="${selected===id}">${label}</button>`).join('')}</div>
    ${wrong?'<p role="status">문자 속 장소와 물건이 함께 나온 단서를 찾아봐요.</p>':''}
    <button class="primary" type="button" data-practice="present"${selected?'':' disabled'}>이 카드로 바로잡기</button>`;
  const changed=step==='done';
  return heading+`<div class="practice-diary" aria-live="polite"><small>미래 일기 · 실습</small>
    ${changed?'<del>우산을 못 찾았다.</del><strong>분실물함에서 우산을 찾았다.</strong>':
      '<p>우산을 못 찾았다.</p><p>사진에 우산이 있어요. 일기를 복구해 볼까요?</p>'}</div>
    <button class="primary" type="button" data-practice="${changed?'finish':'restore'}">${changed?'실습 끝내기':'일기 복구'}</button>`;
}

export function gameplayLearning(root,storage,key,impactMs) {
  const practice=root.querySelector('#rebuttal-practice');
  const seen=seenGameplayHelp(storage,key);
  const town=townCoach(root,seen);
  const rebuttal=rebuttalCoach(root,seen,impactMs);
  const scene=sceneCoach(root,seen);
  let state;
  const hidePractice=()=>{practice.hidden=true;practice.replaceChildren();state=null;};
  function paintPractice() {practice.innerHTML=practiceContent(state);}
  function showPractice() {
    if(!umbrellaPracticeEnabled||!seen.claim('practice'))return;
    state=freshPractice();paintPractice();practice.hidden=false;
  }
  function dismissOutside(event) {
    if(event.target instanceof Element&&practice.contains(event.target))return;
    if(state)hidePractice();
  }
  practice.addEventListener('click',event=>{
    const action=event.target.closest('[data-practice]')?.dataset.practice;
    if(!action)return;
    if(action==='finish'||action==='skip'){hidePractice();return;}
    const next=advancePractice(state,action);
    if(next===state)return;
    state=next;paintPractice();
    practice.querySelector(`[data-practice="${state.step==='diary'?'restore':state.step==='done'?'finish':action}"]`)?.focus({preventScroll:true});
  });
  root.addEventListener('pointerdown',dismissOutside,true);
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&state){event.preventDefault();hidePractice();}
    else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(event.key))dismissOutside(event);
  },true);
  return {showPractice,armTown:town.arm,townVisible:town.visible,rebuttal,scene,sync(world,outdoors) {
    town.sync(world&&outdoors&&!state);
    if(state&&!world)hidePractice();
  }};
}
