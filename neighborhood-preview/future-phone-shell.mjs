const clockFormat=new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const phoneTime=()=>clockFormat.format(new Date());

export function storyPhoneMode(panel,{healthPhase,settlementPhase,endingPage,aidScene,wallScene,rentScene,rentPaper,secondScene,thirdScene,chapterV2}={}) {
  if(panel.kind==='housing-ch2-demo')return panel.demo.view==='start'?'present':
    ['calendar','diary'].includes(panel.demo.view)?'future':null;
  if(panel.kind==='health-episode') {
    if(['lock','message','journal','photo','handoff'].includes(healthPhase))return 'future';
    if(['notice','interruption'].includes(healthPhase))return 'present';
    return null;
  }
  if(panel.kind==='wall-story')return ['rent-message','portal'].includes(wallScene)?'present':null;
  if(panel.kind==='housing-rent-story')return ['missed','work-calendar'].includes(rentScene)?'future':
    ['chapter-two','notice'].includes(rentScene)||rentScene==='document'&&['rent_public','rent_income'].includes(rentPaper)?'present':null;
  if(panel.kind==='aid-story')return aidScene==='original'?'future':aidScene==='message'?'present':null;
  if(panel.kind==='settlement-info')return 'future';
  if(!['settlement-intro','settlement-scene'].includes(panel.kind))return null;
  if(panel.chapter===2)return ['lockscreen','diary','diary_rewrite','photo','bank','unknown_sender'].includes(secondScene)?'future':secondScene==='message'?'present':null;
  if(panel.chapter===3)return ['lockscreen','diary','diary_rewrite','photo','bank','unknown_sender'].includes(thirdScene)?'future':thirdScene==='message'?'present':null;
  if(chapterV2&&['reply','ending'].includes(settlementPhase))return 'future';
  if(['portal','message','reply'].includes(settlementPhase))return 'present';
  if(['lock','diary','original-future'].includes(settlementPhase)||settlementPhase==='ending'&&endingPage<3)return 'future';
  return null;
}

export function phoneMode(panel,storyMode=()=>null) {
  if(!panel)return null;
  if(panel.kind==='housing-phone-lesson')return panel.opened?panel.mode:null;
  if(panel.kind==='c3-phone')return 'future';
  if(panel.kind==='phone')return panel.tab==='future'?'future':panel.tab==='dex'?phoneMode(panel.back,storyMode)??'present':'present';
  if(['health-episode','wall-story','aid-story','housing-rent-story','housing-ch2-demo'].includes(panel.kind)||panel.kind.startsWith('settlement-'))return storyMode(panel);
  return phoneMode(panel.back,storyMode);
}

export function phoneOrigin(panel,storyMode) {
  for(let current=panel.back;current;current=current.back) {
    if(!phoneMode(current,storyMode)||storyMode(current)&&current.kind!=='settlement-info')return current;
  }
  return null;
}

export function futurePhoneStatus({charge,capacity,storyClock,mode='future',switchable=false}) {
  const future=mode==='future';
  const fullness=future?3:charge/capacity*100;
  const battery=future?'3%':`${charge}/${capacity}`;
  const batteryLabel=future?battery:`${capacity}칸 중 ${charge}칸`;
  return `<header class="future-phone-status" data-future-phone-grip>
    <time${storyClock?'':' data-future-phone-time'} aria-label="폰 시각">${storyClock??phoneTime()}</time>
    <b id="future-phone-title">${future?'3년 뒤 내 폰':'지금 내 폰'}</b>
    <div class="future-phone-tools"><span class="future-phone-battery" aria-label="배터리 ${batteryLabel}">
      <i aria-hidden="true" style="--charge:${fullness}%"></i><span>${battery}</span>
    </span><button type="button" data-action="future-phone-close">닫기</button></div>
  </header>${switchable?`<nav class="housing-phone-switch" aria-label="폰 전환">
    <button type="button" data-action="housing-phone-switch" data-value="present" aria-pressed="${mode==='present'}">지금 폰</button>
    <button type="button" data-action="housing-phone-switch" data-value="future" aria-pressed="${mode==='future'}">3년 뒤 폰</button>
  </nav>`:''}`;
}

export function refreshFuturePhoneClock(root) {
  const time=root.querySelector('[data-future-phone-time]');
  if(time)time.textContent=phoneTime();
}

export function isPhoneDismissSwipe(dx,dy) {
  return dy>=66&&dy>Math.abs(dx)*1.25;
}

export function bindFuturePhoneDismiss(sheet,close) {
  const delta=(start,end)=>[end.clientX-start.x,end.clientY-start.y];
  const point=(event,area)=>({x:event.clientX,y:event.clientY,id:event.pointerId??event.identifier,area});
  let drag,touch;

  sheet.addEventListener('pointerdown',event=>{
    const grip=event.target.closest('[data-future-phone-grip]');
    if(!grip||!event.isPrimary||event.button!==0||event.target.closest('button'))return;
    drag=point(event,grip);
    grip.setPointerCapture(event.pointerId);
  });
  sheet.addEventListener('pointerup',event=>{
    if(drag?.id!==event.pointerId)return;
    const start=drag;drag=null;
    if(start.area.isConnected&&isPhoneDismissSwipe(...delta(start,event))) {
      event.preventDefault();close();
    }
  });
  sheet.addEventListener('pointercancel',()=>{drag=null;});

  // Downward pulls from the top can close the phone while regular list scrolling stays native.
  sheet.addEventListener('touchstart',event=>{
    touch=null;
    const screen=event.target.closest('.future-phone-content');
    if(event.touches.length!==1||!screen||event.target.closest('input,textarea,select,[data-phone-unlock]'))return;
    for(let node=event.target;node&&node!==screen.parentElement;node=node.parentElement) {
      if(node.scrollTop>1)return;
    }
    touch=point(event.touches[0],screen);
  },{passive:true});
  sheet.addEventListener('touchmove',event=>{
    if(!touch)return;
    const finger=Array.from(event.touches).find(item=>item.identifier===touch.id);
    if(!finger||event.touches.length!==1){touch=null;return;}
    const [dx,dy]=delta(touch,finger);
    if(Math.abs(dx)>16&&Math.abs(dx)>dy||dy< -9){touch=null;return;}
    if(dy>9&&event.cancelable)event.preventDefault();
  },{passive:false});
  sheet.addEventListener('touchend',event=>{
    const start=touch;touch=null;
    const finger=start&&Array.from(event.changedTouches).find(item=>item.identifier===start.id);
    if(finger&&start.area.isConnected&&isPhoneDismissSwipe(...delta(start,finger))) {
      if(event.cancelable)event.preventDefault();
      close();
    }
  },{passive:false});
  sheet.addEventListener('touchcancel',()=>{touch=null;});
}
