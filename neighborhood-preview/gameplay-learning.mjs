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
  const heading='<header><div><small>30초 실습</small><h2>미래 폰 문자 반박</h2></div><button type="button" data-practice="skip">건너뛰기</button></header>';
  if(step==='clue')return heading+`<p class="practice-message">미래 문자 · “네 우산은 분실물함에 없어.”</p>
    <p>문자를 반박할 단서를 골라요.</p><div class="practice-clues">${clues.map(([id,label])=>
      `<button type="button" data-practice="${id}" aria-pressed="${selected===id}">${label}</button>`).join('')}</div>
    ${wrong?'<p role="status">문자 속 장소와 물건이 함께 나온 단서를 찾아봐요.</p>':''}
    <button class="primary" type="button" data-practice="present"${selected?'':' disabled'}>이 단서 내밀기</button>`;
  const changed=step==='done';
  return heading+`<div class="practice-diary" aria-live="polite"><small>미래 일기 · 실습</small>
    ${changed?'<del>우산을 못 찾았다.</del><strong>분실물함에서 우산을 찾았다.</strong>':
      '<p>우산을 못 찾았다.</p><p>사진에 우산이 있어요. 일기를 복구해 볼까요?</p>'}</div>
    <button class="primary" type="button" data-practice="${changed?'finish':'restore'}">${changed?'실습 끝내기':'일기 복구'}</button>`;
}

const rebuttalTips=[
  ['glass','.rebut-gauge','틈 유리창은 반박으로 깨뜨리는 칸이에요.'],
  ['trust','.rebut-trust','오답마다 하트 하나를 잃고, 모두 잃으면 부분 성공으로 이어져요.'],
];
const statusTips=[
  ['stability','#status-rail [data-stat="stability"], #settlement-modal-stats [data-modal-stability]','미래 안정도는 내 선택이 미래를 얼마나 바꿨는지 보여 줘요.'],
  ['money','#status-rail [data-stat="money"], #settlement-modal-stats [data-modal-money]','잔액은 게임 속에서 지금 쓸 수 있는 돈이에요.'],
];
const worldTips=[
  ...statusTips,
  ['map','.mini','미니맵의 점은 내 위치, 느낌표는 목적지예요.'],
  ['stick','#joystick','왼쪽 원을 밀면 내 캐릭터가 걸어요.'],
  ['direct','#go-direct','목적지까지 바로 움직여요. 도착한 뒤 직접 말을 걸어요.'],
  ['phone','#phone','폰에서 문자와 미래 일기를 확인해요.'],
  ['view','#look','둘러보기로 카메라 시점을 바꿔요.'],
  ['sound','#sound-toggle','스피커를 누르면 게임 소리를 켜거나 꺼요.'],
  ['energy','#status-rail [data-stat="energy"]','체력은 달리거나 활동할 때 줄어요.'],
  ['quest','#quest-log','퀘스트 목록에서 진행 중인 일을 확인해요.'],
];

export function gameplayLearning(root,storage,key) {
  const practice=root.querySelector('#rebuttal-practice'),tip=root.querySelector('#first-ui-tip');
  const seen=seenGameplayHelp(storage,key);
  let state,active,nextTipAt=0;
  const hidePractice=()=>{practice.hidden=true;practice.replaceChildren();state=null;};
  const hideTip=now=>{tip.hidden=true;active=null;nextTipAt=now+1400;};
  const visible=node=>node.getClientRects().length>0&&getComputedStyle(node).visibility==='visible';
  function paintPractice() {practice.innerHTML=practiceContent(state);}
  function showPractice() {
    if(!umbrellaPracticeEnabled||!seen.claim('practice'))return;
    hideTip(performance.now());
    state=freshPractice();paintPractice();practice.hidden=false;
  }
  function dismissOutside(event) {
    if(event.target instanceof Element&&(practice.contains(event.target)||tip.contains(event.target)))return;
    if(state)hidePractice();
    if(active)hideTip(performance.now());
  }
  practice.addEventListener('click',event=>{
    const action=event.target.closest('[data-practice]')?.dataset.practice;
    if(!action)return;
    if(action==='finish'||action==='skip'){hidePractice();nextTipAt=performance.now()+850;return;}
    const next=advancePractice(state,action);
    if(next===state)return;
    state=next;paintPractice();
    practice.querySelector(`[data-practice="${state.step==='diary'?'restore':state.step==='done'?'finish':action}"]`)?.focus({preventScroll:true});
  });
  tip.addEventListener('click',()=>hideTip(performance.now()));
  root.addEventListener('pointerdown',dismissOutside,true);
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&state){event.preventDefault();hidePractice();}
    else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(event.key))dismissOutside(event);
  },true);
  return {showPractice,sync(now,context) {
    if(state) {
      if(context==='world')return;
      hidePractice();
    }
    if(active) {
      if(context===active.context&&visible(active.anchor)&&now<active.until)return;
      hideTip(now);
    }
    if(!context||now<nextTipAt||root.querySelector('[data-label-visible]'))return;
    const rows=context==='rebuttal'?[...rebuttalTips,...statusTips]:worldTips;
    for(const [id,selector,line] of rows) {
      if(seen.seen(id))continue;
      const anchor=[...root.querySelectorAll(selector)].find(visible);
      if(!anchor||!seen.claim(id))continue;
      active={anchor,context,until:now+7800};
      tip.dataset.uiTip=id;
      tip.firstElementChild.textContent=line;
      tip.hidden=false;
      const frame=root.getBoundingClientRect(),at=anchor.getBoundingClientRect(),box=tip.getBoundingClientRect();
      const lower=at.top-frame.top>frame.height*.57;
      const left=Math.max(13,Math.min(frame.width-box.width-13,at.left-frame.left+at.width/2-box.width/2));
      const top=context==='rebuttal'?Math.min(145,Math.max(106,at.bottom-frame.top+8)):
        lower?Math.min(frame.height-195,at.top-frame.top-box.height-10):Math.max(184,at.bottom-frame.top+10);
      tip.style.left=left+'px';tip.style.top=Math.max(10,top)+'px';
      break;
    }
  }};
}
